import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {CtfMode} from '../plugins/ctf-mode/core.mjs';
import {searchMethods, currentCatalogHash} from '../plugins/ctf-mode/method-library.mjs';
import {HookReadiness} from '../plugins/analysis-hooks-sandbox/hook-readiness.mjs';
import {Engine} from '../plugins/analysis-orchestration/engine.mjs';

const checks = [];

// 1. Coordinator deadlock break: Engine.preTool must allow dsh_ctf when a run is enabled or paused.
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-deadlock-fix-'));
  const db = new DatabaseSync(path.join(root, 'state.sqlite3'));
  db.exec('CREATE TABLE tasks(id TEXT,data TEXT);CREATE TABLE sessions(id TEXT,task TEXT);CREATE TABLE targets(task TEXT,id TEXT,generation INTEGER,data TEXT);CREATE TABLE mem_owners(task TEXT,actor TEXT);');
  db.prepare('INSERT INTO tasks VALUES(?,?)').run('t1', JSON.stringify({status: 'running', goal: 'Deadlock check', constraints: {}}));
  db.prepare('INSERT INTO sessions VALUES(?,?)').run('main-1', 't1');
  db.prepare('INSERT INTO mem_owners VALUES(?,?)').run('t1', 'main-1');
  db.close();
  const parent = {session: {header: {id: 'main-1'}}, options: {}, ctx: {systemPrompt: {context: () => () => {}}}, inbox: {remove() {}}, steer() {}};
  const engine = new Engine({tools: {get: () => ({})}, agents: {get: () => undefined}}, root, text => ({id: randomUUID(), content: [{type: 'text', text}]}));
  try {
    await engine.command({action: 'enable', task: 't1', options: {max_parallel: 1}}, {agent: parent, signal: new AbortController().signal});
    let calledNext = false;
    const resEnabled = await engine.preTool({agent: parent, name: 'dsh_ctf', arguments: {action: 'select', mode: 'supervised'}}, async () => {
      calledNext = true;
      return null;
    });
    assert.equal(resEnabled, null);
    assert.equal(calledNext, true, 'dsh_ctf must pass through Engine.preTool when run is enabled');

    await engine.command({action: 'pause', task: 't1', options: {reason: 'host restart simulation'}}, {agent: parent, signal: new AbortController().signal});
    calledNext = false;
    const resPaused = await engine.preTool({agent: parent, name: 'dsh_ctf', arguments: {action: 'select', mode: 'supervised'}}, async () => {
      calledNext = true;
      return null;
    });
    assert.equal(resPaused, null);
    assert.equal(calledNext, true, 'dsh_ctf must pass through Engine.preTool when run is paused');

    const resBash = await engine.preTool({agent: parent, name: 'bash', arguments: {command: 'id'}}, async () => null);
    assert.equal(resBash?.kind, 'deny', 'execution tools remain blocked on coordinator');
    checks.push('Engine.preTool allows dsh_ctf across enabled and paused runs, breaking the restart route/coordinator deadlock');
  } finally {
    await engine.close();
  }
}

// 2. Route & lookup receipt persistence across host restart + merge_prior multi-domain union.
{
  const receiptRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-route-persist-'));
  const hook = new HookReadiness();
  const surfaceEvents = [];
  const makeAgent = id => ({
    id,
    session: {
      header: {id, cwd: '/fixture'},
      surface: {get nodes() { return surfaceEvents.map((_, idx) => idx); }},
      eventAt: idx => surfaceEvents[idx],
    },
  });
  const a = makeAgent('session-persist-1');
  hook.record({session_id: a.id, hook_event_name: 'SessionStart'}, true);
  const bodies = new Map(['ctf-mode', 'analysis-session', 'analysis-orchestration', 'ctf-supervisor', 'ctf-web', 'pwn-exploit'].map(name => [name, 'Body ' + name]));
  const ctx = {
    logger: {warn() {}},
    tools: {get: name => ['skill', 'dsh_ctf'].includes(name) ? {} : null},
    skills: {
      list: async () => [...bodies.keys()].map(name => ({name, invocation: {modelInvocable: true}})),
      get: async name => ({name, content: bodies.get(name), invocation: {modelInvocable: true}, resourceBase: {kind: 'directory', path: '/fixture/' + name}}),
    },
  };
  const makeMode = () => new CtfMode(ctx, {
    mode: 'supervised',
    presetId: 'ctf-exp',
    receiptRoot,
    renderSkillContent: skill => skill.content,
    createUserMessage: ({content, source}) => ({id: 'msg-' + randomUUID(), role: 'user', content, source}),
    health: async who => ({ok: true, hook_session: hook.get(who.session.header.id)}),
    orchestrationHealth: async () => ({ok: true, current_run: null}),
    policy: async (_skill, selected) => ({references: [...new Set(selected)]}),
    read: async (_root, relative) => ({content: 'Ref ' + relative, sha256: 'sha', bytes: 32}),
  });

  const mode1 = makeMode();
  await mode1.select(a, {mode: 'supervised', reason: 'Initial route', validate: true, skill_plan: {required: [], none_reason: 'Supervisor only'}});
  const step1 = await mode1.enterStep(a, {kind: 'continue', messages: []}, new AbortController().signal);
  for (const m of step1.messages) surfaceEvents.push({type: 'user/message', data: m});

  // First domain lookup (Web), then second domain lookup (Pwn) with mergePrior=true
  mode1.recordMethodLookup(a, {query: 'web kdf cookie', catalog_hash: 'h1', matches: [{skill: 'ctf-web', reference: 'references/signed-cookie-kdf-recovery.md'}]});
  mode1.recordMethodLookup(a, {query: 'pwn heap fsop', catalog_hash: 'h1', matches: [{skill: 'pwn-exploit', reference: 'references/heap-fsop.md'}]}, {mergePrior: true});
  assert.deepEqual([...mode1.state(a).methodRefs].sort(), [
    'ctf-web:references/signed-cookie-kdf-recovery.md',
    'pwn-exploit:references/heap-fsop.md',
  ]);

  // Simulate host restart (new CtfMode instance, empty in-memory sessions Map)
  const mode2 = makeMode();
  assert.equal(mode2.status(a).mode, 'supervised', 'persisted route mode is restored automatically after host restart');
  assert.equal(mode2.status(a).verified, true, 'verified delivery is restored when surface retains matching preset bundle');
  const gateAfterRestart = await mode2.preTool({
    agent: a,
    name: 'dsh_orchestration',
    arguments: {
      action: 'add',
      options: {
        key: 'combo',
        question: 'Web + Pwn chain',
        success: 'Verify both stages',
        skill_plan: {
          required: [
            {name: 'ctf-web', reason: 'Stage 1', references: ['references/signed-cookie-kdf-recovery.md']},
            {name: 'pwn-exploit', reason: 'Stage 2', references: ['references/heap-fsop.md']},
          ],
        },
      },
    },
  });
  assert.equal(gateAfterRestart, null, 'merged multi-domain lookup receipt survives host restart and authorizes combined skill_plan');
  checks.push('CtfMode persists route and merged method-lookup receipts across host restarts and idle agent disposal');
}

// 3. Method-index hot-reload without host restart + 2-char word-boundary protection.
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-method-hotreload-'));
  const idxFile = path.join(tmpDir, 'method-index.json');
  const v1 = {
    methods: [
      {
        id: 'ctf-web/references/alpha-card',
        title: 'Alpha Authentication Check',
        skill: 'ctf-web',
        reference: 'references/alpha-card.md',
        tags: ['alpha', 'auth'],
        summary: 'Validates acid properties in database storage',
        text: '# Alpha\nValidates acid properties and guide text.',
        injectable: true,
      },
    ],
  };
  fs.writeFileSync(idxFile, JSON.stringify(v1));
  const h1 = currentCatalogHash(idxFile);
  const boundaryCheck = searchMethods({observations: 'id ue', indexPath: idxFile});
  assert.equal(boundaryCheck.matches.length, 0, '2-char ASCII tokens (id, ue) must not false-match inside "acid" or "guide"');

  // Modify index on disk (bump mtime + size by adding a new card) and verify automatic hot-reload.
  const v2 = {
    methods: [
      ...v1.methods,
      {
        id: 'ctf-web/references/hot-reloaded-kdf',
        title: 'Hot Reloaded KDF Recovery',
        skill: 'ctf-web',
        reference: 'references/hot-reloaded-kdf.md',
        tags: ['kdf', 'hot-reload-sentinel'],
        summary: 'Live reloaded method card without restarting host',
        text: '# Hot Reloaded KDF\nOffline three-slot HMAC structure coverage.',
        injectable: true,
      },
    ],
  };
  const nextTime = new Date(Date.now() + 2000);
  fs.writeFileSync(idxFile, JSON.stringify(v2, null, 2));
  fs.utimesSync(idxFile, nextTime, nextTime);
  const res2 = searchMethods({observations: 'hot-reload-sentinel KDF', indexPath: idxFile});
  assert.notEqual(res2.catalog_hash, h1, 'catalog_hash updates automatically when method-index.json changes');
  assert.equal(res2.matches[0]?.id, 'ctf-web/references/hot-reloaded-kdf', 'newly added card is immediately searchable without process restart');
  checks.push('method-library hot-reloads changed method-index.json on disk and enforces 2-char ASCII word boundaries');
}

console.log(JSON.stringify({ok: true, checks, externalModelCalls: 0, externalTargetRequests: 0}));
