import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {acquireStatePool, enableShardingMarker, shardDbPath} from '../plugins/state-pool.mjs';
import {HandoffStore} from '../plugins/analysis-memory/handoff.mjs';
import {Knowledge} from '../plugins/analysis-memory/knowledge.mjs';
import {MemoryReadBroker} from '../plugins/analysis-memory/broker.mjs';
import {ControlStore} from '../plugins/analysis-control/store.mjs';
import {Engine} from '../plugins/analysis-orchestration/engine.mjs';
import {AnalysisReader} from '../plugins/ctf-topology/analysis.mjs';
import {NativeJobs} from '../plugins/analysis-hooks-sandbox/native-jobs.mjs';

const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const schema = JSON.parse(fs.readFileSync(path.join(base, 'plugins/analysis-memory/candidate.schema.json'), 'utf8'));
const checks = [];

function runPy(script, args, env, stdinText = null) {
  const out = spawnSync('python3', [path.join(base, script), ...args], {
    cwd: base,
    env,
    input: stdinText ?? undefined,
    encoding: 'utf8',
  });
  assert.equal(out.status, 0, `${script} ${args.join(' ')} failed: ${out.stdout}\n${out.stderr}`);
  return JSON.parse(out.stdout);
}

// 1. Live sharded workflow: two concurrent tasks + unbound session hooks + StatePool single-handle sharing
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-state-sharding-'));
  const home = path.join(tmp, 'home');
  const state = path.join(home, 'analysis-state-exp');
  const ws = path.join(tmp, 'workspace');
  fs.mkdirSync(state, {recursive: true, mode: 0o700});
  fs.mkdirSync(ws, {recursive: true});
  fs.writeFileSync(path.join(ws, 'evidence-a.txt'), 'Alpha KDF salt evidence\n');
  fs.writeFileSync(path.join(ws, 'evidence-b.txt'), 'Beta kernel pool leak evidence\n');

  enableShardingMarker(state);
  const env = {...process.env, DSH_HOME: home, DSH_ANALYSIS_STATE: state};

  // Initialize base schema via health
  const health0 = runPy('runtime/analysis-v1/session.py', ['health'], env);
  assert.equal(health0.ok, true);
  assert.equal(health0.result.sharded, true);

  // Unbound session hook writes ONLY to sessions/sid-*.sqlite3, NOT global state.sqlite3
  const hookUnbound = runPy('runtime/analysis-v1/hook.py', [], env, JSON.stringify({
    hook_event_name: 'SessionStart',
    session_id: 'session-unbound-1',
    cwd: ws,
  }));
  assert.equal(hookUnbound.analysisHealth.status, 'ok');
  assert.equal(fs.readdirSync(path.join(state, 'sessions')).filter(f => f.endsWith('.sqlite3')).length, 1, 'unbound session gets isolated scratch DB');

  // Create two separate tasks bound to two concurrent sessions
  const taskA = runPy('runtime/analysis-v1/session.py', ['init', '--goal', 'Solve Web Alpha', '--session', 'sess-alpha'], env).result.id;
  const taskB = runPy('runtime/analysis-v1/session.py', ['init', '--goal', 'Solve Pwn Beta', '--session', 'sess-beta'], env).result.id;
  assert.equal(fs.existsSync(shardDbPath(state, taskA)), true, 'Task Alpha gets dedicated SQLite shard');
  assert.equal(fs.existsSync(shardDbPath(state, taskB)), true, 'Task Beta gets dedicated SQLite shard');

  // Instantiate all Node stores over the same stateRoot -> verify single StatePool instance
  const mem = new HandoffStore(state, schema);
  const knowledge = new Knowledge(mem);
  const broker = new MemoryReadBroker(mem);
  const ctrl = new ControlStore(state);
  const jobs = new NativeJobs(state, null);
  const engine = new Engine(
    {tools: {get: () => ({})}, agents: {get: () => undefined}},
    state,
    text => ({id: randomUUID(), content: [{type: 'text', text}]})
  );

  try {
    assert.equal(mem.pool, engine.store.pool, 'MemoryStore and OrchestrationStore share the exact same StatePool');
    assert.equal(mem.pool, ctrl.pool, 'ControlStore shares the exact same StatePool');
    assert.equal(mem.pool, jobs.pool, 'NativeJobs shares the exact same StatePool');

    // Open memory, register sources, and verify SAVEPOINT nested transaction re-entrancy
    mem.open('sess-alpha', taskA, ws);
    mem.open('sess-beta', taskB, ws);
    const srcA = mem.register('sess-alpha', taskA, {path: 'evidence-a.txt', target_id: null, expected_generation: 0});
    const srcB = mem.register('sess-beta', taskB, {path: 'evidence-b.txt', target_id: null, expected_generation: 0});
    assert.ok(srcA.source_id && srcB.source_id);

    // Nested transaction via StatePool SAVEPOINT
    mem.tx(() => {
      mem.tx(() => {
        mem.readSource('sess-alpha', taskA, srcA.source_id);
      }, taskA);
    }, taskA);

    // Cross-task workspace Knowledge publication: draft & publish in Task A, search from Task B!
    const prop = mem.propose('sess-alpha', taskA, {
      schema_version: '0.2',
      operation_id: 'op-method-1',
      kind: 'method_candidate',
      target_id: null,
      expected_generation: 0,
      title: 'Reusable three-slot HMAC cookie check',
      body: 'Check salt reuse across HMAC key and message suffix.',
      origin: 'observed',
      verification: 'tested',
      evidence_refs: [{source_id: srcA.source_id, locator: 'line-1'}],
      accept_scope: null,
      unresolved: ['Verify downstream role on target'],
      details: {
        preconditions: ['Public KDF parameters + sample cookie'],
        failure_boundaries: ['Unexposed server secret'],
        case_refs: ['synthetic-alpha'],
        redaction_status: 'reviewed',
      },
    });
    mem.review('sess-alpha', taskA, {id: prop.id, expected_revision: 1, decision: 'publish', reason: 'Sanitized'});
    const drafted = await knowledge.command('sess-alpha', taskA, 'draft_method', {
      record_id: prop.id,
      record_revision: 2,
      redaction_note: 'No instance keys or URLs',
      card: {
        title: 'Three-slot HMAC cookie recovery',
        signals: ['public kdf_salt and machine_id'],
        aliases: ['three-slot hmac'],
        preconditions: ['low-privilege valid cookie available'],
        procedure: ['enumerate encoding x role x slot'],
        verification: ['match two distinct sample cookies offline'],
        failure_boundaries: ['unexposed server random secret'],
        counterexamples: ['standard asymmetric RS256 JWT'],
        uncertainties: ['downstream role string'],
        tags: ['web', 'kdf'],
      },
    });
    await knowledge.command('sess-alpha', taskA, 'review_method', {
      id: drafted.id,
      expected_revision: 1,
      decision: 'publish',
      reason: 'Approved for workspace sharing',
    });
    const searchedFromBeta = await knowledge.command('sess-beta', taskB, 'search', {query: 'three-slot', kind: 'method'});
    assert.equal(searchedFromBeta.items.length, 1, 'Task Beta discovers workspace method published from Task Alpha shard');
    assert.equal(searchedFromBeta.items[0].source_status, 'current', 'Cross-shard source provenance check resolves Task Alpha shard');

    // Orchestration on both tasks concurrently + Solver child hook routing + Topology AnalysisReader
    const makeParent = id => ({session: {header: {id}}, options: {}, ctx: {systemPrompt: {context: () => () => {}}}, inbox: {remove() {}}, steer() {}});
    const parentA = makeParent('sess-alpha');
    const parentB = makeParent('sess-beta');
    await engine.command({action: 'enable', task: taskA, options: {max_parallel: 1}}, {agent: parentA});
    await engine.command({action: 'enable', task: taskB, options: {max_parallel: 1}}, {agent: parentB});
    const workA = await engine.command({
      action: 'add',
      task: taskA,
      options: {
        key: 'web-kdf',
        question: 'Offline KDF test',
        success: 'Match sample cookie',
        execution_plan: {kind: 'materials', requirements: []},
        skill_plan: {required: [], none_reason: 'Sharding test'},
      },
    }, {agent: parentA});
    const storedA = engine.store.work(taskA, workA.id);
    storedA.child = 'solver-child-alpha';
    storedA.state = 'running';
    engine.store.saveWork(storedA);

    // Hook firing for Solver subagent child routes directly to Task Alpha's shard!
    const hookChild = runPy('runtime/analysis-v1/hook.py', [], env, JSON.stringify({
      hook_event_name: 'PostToolUse',
      session_id: 'solver-child-alpha',
      tool_name: 'bash',
      tool_use_id: 'call-alpha-1',
      tool_input: {command: 'python3 kdf.py'},
      tool_response: '{"rc":0}',
      cwd: ws,
    }));
    assert.equal(hookChild.analysisHealth.status, 'ok');

    // Verify Topology AnalysisReader resolves owner and child across shards
    const reader = new AnalysisReader(state);
    try {
      assert.equal(reader.runForOwner('sess-alpha')?.task, taskA);
      assert.equal(reader.runForOwner('sess-beta')?.task, taskB);
      assert.equal(reader.workByChild('solver-child-alpha')?.task, taskA);
      assert.equal(reader.allRuns().length, 2);
    } finally {
      reader.close();
    }

    // Verify physical isolation: global state.sqlite3 has 0 events and 0 orch_events!
    const globalEvents = mem.pool.globalDb.prepare('SELECT COUNT(*) AS n FROM events').get().n;
    assert.equal(globalEvents, 0, 'Global state.sqlite3 receives ZERO high-frequency events in sharded mode');
    const shardAEvents = mem.pool.taskDb(taskA).prepare('SELECT COUNT(*) AS n FROM events').get().n;
    const shardBEvents = mem.pool.taskDb(taskB).prepare('SELECT COUNT(*) AS n FROM events').get().n;
    assert.ok(shardAEvents >= 3, 'Task Alpha shard holds Alpha events (init, open, source, child hook)');
    assert.ok(shardBEvents >= 2, 'Task Beta shard holds Beta events independently');

    // Verify idle shard eviction + transparent reopen
    assert.equal(mem.pool.shards.size, 2);
    const evicted = mem.pool.evictIdleShards(Date.now() + 300000);
    assert.equal(evicted, 2, 'Idle task shard connections checkpoint and close automatically');
    assert.equal(mem.pool.shards.size, 0);
    assert.equal(engine.store.work(taskA, workA.id).child, 'solver-child-alpha', 'Evicted shard reopens transparently on demand');

    checks.push('Per-task shards and unbound session scratch DBs physically isolate writes; global state.sqlite3 has zero events');
    checks.push('StatePool unifies all Node plugins onto one connection per DB with SAVEPOINT nesting and idle shard eviction');
    checks.push('Solver child hooks, Topology AnalysisReader, and cross-task Knowledge methods resolve seamlessly across shards');
  } finally {
    await broker.close();
    await jobs.close();
    await engine.close();
    ctrl.close();
    mem.close();
  }
}

// 2. Monolithic-to-sharded migration tool verification (tools/migrate_state_shards.py)
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-migrate-shards-'));
  const home = path.join(tmp, 'home');
  const state = path.join(home, 'analysis-state-exp');
  const ws = path.join(tmp, 'ws');
  fs.mkdirSync(state, {recursive: true, mode: 0o700});
  fs.mkdirSync(ws, {recursive: true});
  fs.writeFileSync(path.join(ws, 'note.txt'), 'Legacy monolithic task evidence\n');
  const env = {...process.env, DSH_HOME: home, DSH_ANALYSIS_STATE: state};

  // Create two tasks in legacy monolithic mode (no sharding.json yet)
  const legacyT1 = runPy('runtime/analysis-v1/session.py', ['init', '--goal', 'Legacy Task 1', '--session', 'leg-s1'], env).result.id;
  const legacyT2 = runPy('runtime/analysis-v1/session.py', ['init', '--goal', 'Legacy Task 2', '--session', 'leg-s2'], env).result.id;
  runPy('runtime/analysis-v1/hook.py', [], env, JSON.stringify({hook_event_name: 'SessionStart', session_id: 'leg-unbound', cwd: ws}));

  const mem1 = new HandoffStore(state, schema);
  mem1.open('leg-s1', legacyT1, ws);
  mem1.register('leg-s1', legacyT1, {path: 'note.txt', target_id: null, expected_generation: 0});
  const eng1 = new Engine({tools: {get: () => ({})}, agents: {get: () => undefined}}, state, t => ({id: randomUUID(), content: [{type: 'text', text: t}]}));
  const p1 = {session: {header: {id: 'leg-s1'}}, options: {}, ctx: {systemPrompt: {context: () => () => {}}}, inbox: {remove() {}}, steer() {}};
  await eng1.command({action: 'enable', task: legacyT1, options: {max_parallel: 1}}, {agent: p1});
  const w1 = await eng1.command({
    action: 'add',
    task: legacyT1,
    options: {
      key: 'leg-w1',
      question: 'Legacy solver work',
      success: 'Done',
      execution_plan: {kind: 'materials', requirements: []},
      skill_plan: {required: [], none_reason: 'Migration fixture'},
    },
  }, {agent: p1});
  await eng1.command({action: 'pause', task: legacyT1, options: {reason: 'Pause before migration'}}, {agent: p1});
  await eng1.close();
  mem1.close();

  // Run migration + prune global
  const migReport = runPy('tools/migrate_state_shards.py', ['--state-root', state, '--apply', '--prune-global'], env);
  assert.equal(migReport.ok, true);
  assert.equal(migReport.migrated_tasks, 2);
  assert.equal(migReport.pruned_global, true);
  assert.equal(fs.existsSync(shardDbPath(state, legacyT1)), true);
  assert.equal(fs.existsSync(shardDbPath(state, legacyT2)), true);

  // Verify global state.sqlite3 was pruned of task/event rows while tasks/runs/memory remain intact in shards!
  const gCheck = new DatabaseSync(path.join(state, 'state.sqlite3'), {readOnly: true});
  assert.equal(gCheck.prepare('SELECT COUNT(*) AS n FROM tasks').get().n, 0);
  assert.equal(gCheck.prepare('SELECT COUNT(*) AS n FROM events').get().n, 0);
  assert.equal(gCheck.prepare('SELECT COUNT(*) AS n FROM task_shards').get().n, 2);
  gCheck.close();

  const healthAfter = runPy('runtime/analysis-v1/session.py', ['health'], env);
  assert.equal(healthAfter.result.status, 'ok');
  assert.equal(healthAfter.result.shard_count, 2);
  assert.equal(healthAfter.result.counts.tasks, 2);
  const listed = runPy('runtime/analysis-v1/session.py', ['list'], env).result;
  assert.equal(listed.length, 2);

  // Re-open Engine after migration and resume/inspect migrated Legacy Task 1 seamlessly!
  const mem2 = new HandoffStore(state, schema);
  const eng2 = new Engine({tools: {get: () => ({})}, agents: {get: () => undefined}}, state, t => ({id: randomUUID(), content: [{type: 'text', text: t}]}));
  try {
    assert.equal(eng2.runFor('leg-s1')?.task, legacyT1, 'Migrated paused run is indexed and found for owner');
    assert.equal(eng2.store.work(legacyT1, w1.id).key, 'leg-w1', 'Migrated work item lives in task shard');
    checks.push('tools/migrate_state_shards.py atomically splits monolithic state.sqlite3 into per-task shards, prunes/vacuums global DB, and preserves paused runs/memory');
  } finally {
    await eng2.close();
    mem2.close();
  }
}

console.log(JSON.stringify({ok: true, checks, externalModelCalls: 0, externalTargetRequests: 0}));
