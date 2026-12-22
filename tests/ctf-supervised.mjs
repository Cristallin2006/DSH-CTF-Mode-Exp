import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {CtfMode} from '../plugins/ctf-mode/core.mjs';
import {HookReadiness} from '../plugins/analysis-hooks-sandbox/hook-readiness.mjs';

const agent = id => ({id, session: {header: {id, cwd: '/fixture'}, surface: {nodes: []}, eventAt: () => undefined}});
const a = agent('supervised-a');
const receiptRoot = fs.mkdtempSync(path.join(os.tmpdir(),'dsh-ctf-receipt-'));
const hook = new HookReadiness();
hook.record({session_id: a.id, hook_event_name: 'SessionStart'}, true);
const bodies = new Map(['ctf-mode', 'analysis-session', 'analysis-orchestration', 'ctf-supervisor', 'ctf-misc'].map(name => [name, 'Complete body ' + name]));
const ctx = {logger: {warn() {}}, tools: {get: name => ['skill', 'dsh_ctf'].includes(name) ? {} : null}, skills: {
  list: async () => [...bodies.keys()].map(name => ({name, invocation: {modelInvocable: true}})),
  get: async (name, lookup) => ({name, content: bodies.get(name), invocation: {modelInvocable: true}, resourceBase: {kind: 'directory', path: '/fixture/' + name}}),
}};
let run = null;
let sequence = 0;
const createUserMessage = ({content, source}) => ({id: 'fixture-user-' + (++sequence), role: 'user', content, source});
const mode = new CtfMode(ctx, {
  mode: 'supervised',
  receiptRoot,
  renderSkillContent: skill => skill.content,
  createUserMessage,
  health: async who => ({ok: true, hook_session: hook.get(who.session.header.id)}),
  orchestrationHealth: async () => ({ok: true, current_run: run}),
  policy: async (skill, selected) => ({references: [...new Set(selected)]}),
  read: async (root, relative) => ({content: 'Complete reference ' + relative, sha256: 'fixture', bytes: 80}),
});
const call = (name, args = {}) => mode.preTool({agent: a, name, arguments: args});
const validPlan = {required: [{name: 'ctf-misc', reason: 'Fixture', references: ['references/fixture.md']}]};
await mode.prepare(a, new AbortController().signal);
const select = () => mode.select(a, {mode: 'supervised', reason: 'Supervisor mode fixture', skill_plan: {required: [{name: 'ctf-misc', reason: 'Fixture subject', references: ['references/extra.md']}]}});
await select();
await mode.enterStep(a, {kind: 'continue', messages: []}, new AbortController().signal);
const prepared = mode.state(a).prepared;
assert.equal(prepared.state, 'delivered');
assert.match(prepared.text, /Complete body ctf-supervisor/);
assert.match(prepared.text, /Complete body analysis-orchestration/);
assert.equal((await call('bash', {command: 'id'})).kind, 'deny');
assert.equal((await call('subagent', {})).kind, 'deny');
assert.equal(await call('dsh_ctf_topology', {action: 'overview'}), null, 'supervisor may read the topology map');
assert.equal(await call('read_image', {file_path: '/fixture/image.png'}), null, 'supervisor may inspect local evidence images');
assert.equal(await call('present', {files: []}), null, 'supervisor may present final deliverables');
assert.equal(await call('method_lookup', {observations: 'fixture'}), null);
assert.equal((await call('dsh_orchestration', {action: 'enable', options: {max_parallel: 2}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'enable', options: {max_parallel: 1}})), null);
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [], none_reason: 'no'}}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [{name: 'ctf-misc', reason: 'Fixture'}]}}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [{name: 'ctf-misc', reason: 'Fixture', references: ['references/fixture.md']}]}}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', role: 'observer', skill_plan: {required: [{name: 'ctf-misc', reason: 'Fixture'}]}}})).kind, 'deny');
mode.recordMethodLookup(a, {matches: [{skill: 'ctf-misc', reference: 'references/fixture.md'}]});
assert.equal(mode.state(a).methodRefs.size, 1);
const receiptFile = path.join(receiptRoot,'method-receipts',encodeURIComponent(a.id)+'.json');
assert.equal(fs.existsSync(receiptFile),true,'method lookup must persist an auditable receipt');
assert.deepEqual(JSON.parse(fs.readFileSync(receiptFile,'utf8')).refs,['ctf-misc:references/fixture.md']);
assert.equal(JSON.parse(fs.readFileSync(receiptFile,'utf8')).route_revision,mode.state(a).revision);
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: validPlan}})), null);
mode.recordMethodLookup(a, {matches: [{skill: 'ctf-web', reference: 'sql-injection.md'}]});
assert.equal(mode.state(a).methodRefs.size, 0, 'root-level lookup results are not injectable and clear stale results');
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: validPlan}})).kind, 'deny', 'root-only lookup cannot authorize a stale or arbitrary method plan');
mode.recordMethodLookup(a, {matches: []});
const zeroHit=await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: validPlan}});
assert.equal(zeroHit.kind, 'deny', 'zero-hit lookup explicitly blocks dispatch instead of allowing an arbitrary plan');
assert.match(zeroHit.reason, /no injectable method-card references/i);
mode.recordMethodLookup(a, {matches: [{skill: 'ctf-misc', reference: 'references/fixture.md'}]});
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [{name: 'ctf-web', reason: 'Fixture', references: ['sql-injection.md']}]}}})).kind, 'deny', 'root references are rejected');
mode.recordMethodLookup(a, {matches: [
  {skill: 'ctf-misc', reference: 'references/fixture.md'},
  {skill: 'ctf-web', reference: 'references/web.md'},
]});
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [
  {name: 'ctf-misc', reason: 'Fixture', references: ['references/fixture.md']},
  {name: 'ctf-web', reason: 'Fixture', references: ['references/web.md', 'references/not-returned.md']},
]}}})).kind, 'deny', 'every declared method reference must be grounded in the current lookup receipt');
const receipt=mode.state(a).lookupReceipt;
mode.state(a).lookupReceipt={...receipt,route_revision:receipt.route_revision+1};
const stale=await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: validPlan}});
assert.equal(stale.kind, 'deny', 'a lookup receipt from another route revision cannot authorize a plan');
assert.match(stale.reason, /active CTF route revision/i);
mode.state(a).lookupReceipt=receipt;
assert.equal((await call('dsh_orchestration', {action: 'set_skills', options: {work: 'w', skill_plan: {required: [], none_reason: 'no'}}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'followup', options: {work: 'w', message: 'm', skill_plan: {required: [], none_reason: 'no'}}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'set_skills', options: {work: 'w', skill_plan: validPlan}})), null);
assert.equal((await call('dsh_orchestration', {action: 'followup', options: {work: 'w', message: 'm', skill_plan: validPlan}})), null);
assert.equal((await call('dsh_orchestration', {action: 'followup', options: {work: 'w', message: 'm'}})), null);
run = {task: 'fixture-task', state: 'enabled', unsettled: false, primary_unreviewed: 1};
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: validPlan}})).kind, 'deny');
run = {task: 'fixture-task', state: 'running', unsettled: true};
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [{name: 'ctf-misc', reason: 'Fixture', references: ['references/fixture.md']}]}}})).kind, 'deny');
run = null;
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [{name: 'ctf-misc', reason: 'Fixture', references: ['references/fixture.md']}]}}})), null);

// Base 4 supervisor skills (~32 KiB) do not starve the 128 KiB specialist budget,
// and validated dsh_ctf select rejects oversized/invalid plans as recoverable tool errors without bricking enterStep.
bodies.set('ctf-mode', 'm'.repeat(4000));
bodies.set('analysis-session', 's'.repeat(12000));
bodies.set('analysis-orchestration', 'o'.repeat(11000));
bodies.set('ctf-supervisor', 'v'.repeat(5500));
bodies.set('ctf-misc', 'x'.repeat(48000));
await mode.select(a, {mode: 'supervised', reason: 'Multi-domain benchmark triage', validate: true, skill_plan: {required: [{name: 'ctf-misc', reason: 'Triage', references: ['references/extra.md']}]}});
await mode.enterStep(a, {kind: 'continue', messages: []}, new AbortController().signal);
assert.equal(mode.status(a).verified, true, '32.5 KiB base + 48 KiB specialist fits within 128 KiB specialist / 256 KiB total budget');

const revBefore = mode.status(a).revision;
const savedTotalLimit = process.env.DSH_CTF_TOTAL_LIMIT_BYTES;
try {
  process.env.DSH_CTF_TOTAL_LIMIT_BYTES = '70000';
  await assert.rejects(
    mode.select(a, {mode: 'supervised', reason: 'Total material cap fixture', validate: true, skill_plan: {required: [{name: 'ctf-misc', reason: 'Triage'}]}}),
    /total cap/,
    'DSH_CTF_TOTAL_LIMIT_BYTES must be enforced for the whole CTF material bundle'
  );
} finally {
  if (savedTotalLimit === undefined) delete process.env.DSH_CTF_TOTAL_LIMIT_BYTES;
  else process.env.DSH_CTF_TOTAL_LIMIT_BYTES = savedTotalLimit;
}
assert.equal(mode.status(a).revision, revBefore, 'rejected total-cap select must not advance revision');
bodies.set('ctf-misc', 'x'.repeat(140000));
await assert.rejects(
  mode.select(a, {mode: 'supervised', reason: 'Too broad specialist selection', validate: true, skill_plan: {required: [{name: 'ctf-misc', reason: 'All domains'}]}}),
  /exceeds 128 KiB/,
  'validated dsh_ctf select must reject oversized specialist selection directly at tool call time'
);
assert.equal(mode.status(a).revision, revBefore, 'failed validated select must not advance revision or brick session state');
assert.equal(mode.status(a).verified, true, 'prior delivered admission remains valid after rejected select');
await mode.enterStep(a, {kind: 'continue', messages: []}, new AbortController().signal);
await mode.select(a, {mode: 'supervised', reason: 'Benchmark coordinator delegates domain loading to Solver', validate: true, skill_plan: {required: [], none_reason: 'Untriaged multi-challenge benchmark; specialist skills load on Solver'}});
await mode.enterStep(a, {kind: 'continue', messages: []}, new AbortController().signal);
assert.equal(mode.status(a).verified, true, 'empty supervisor skill_plan with none_reason recovers cleanly');

console.log(JSON.stringify({ok: true, checks: ['supervised route pinned', 'supervisor skill guaranteed', 'coordinator cannot execute', 'supervisor topology read allowed', 'enable max_parallel=1', 'skill_plan required for primary solver', 'method-card reference required', 'method_lookup required before add', 'root references rejected and latest lookup overwrite', 'method lookup receipts persist and gate every planned reference', 'zero-hit and stale-route lookup receipts deny new plans', 'set_skills/followup cannot bypass plan gate', 'observer rejected', 'one active/pending/returned primary solver at a time', '32 KiB base skills decoupled from 128 KiB specialist budget', 'DSH_CTF_TOTAL_LIMIT_BYTES enforced for total bundle', 'validated dsh_ctf select rejects oversized plans atomically without bricking enterStep'], externalModelCalls: 0, externalTargetRequests: 0}));
