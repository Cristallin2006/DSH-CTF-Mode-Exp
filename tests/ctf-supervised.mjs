import assert from 'node:assert/strict';
import {CtfMode} from '../plugins/ctf-mode/core.mjs';
import {HookReadiness} from '../plugins/analysis-hooks-sandbox/hook-readiness.mjs';

const agent = id => ({id, session: {header: {id, cwd: '/fixture'}, surface: {nodes: []}, eventAt: () => undefined}});
const a = agent('supervised-a');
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
assert.equal(await call('method_lookup', {observations: 'fixture'}), null);
assert.equal((await call('dsh_orchestration', {action: 'enable', options: {max_parallel: 2}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'enable', options: {max_parallel: 1}})), null);
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [], none_reason: 'no'}}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [{name: 'ctf-misc', reason: 'Fixture'}]}}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [{name: 'ctf-misc', reason: 'Fixture', references: ['references/fixture.md']}]}}})).kind, 'deny');
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', role: 'observer', skill_plan: {required: [{name: 'ctf-misc', reason: 'Fixture'}]}}})).kind, 'deny');
mode.recordMethodLookup(a, {matches: [{skill: 'ctf-misc', reference: 'references/fixture.md'}]});
assert.equal(mode.state(a).methodRefs.size, 1);
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: validPlan}})), null);
mode.recordMethodLookup(a, {matches: [{skill: 'ctf-web', reference: 'sql-injection.md'}]});
assert.equal(mode.state(a).methodRefs.size, 0, 'root-level lookup results are not injectable and clear stale results');
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: validPlan}})), null, 'root-only lookup falls back to a valid base method');
mode.recordMethodLookup(a, {matches: [{skill: 'ctf-misc', reference: 'references/fixture.md'}]});
assert.equal((await call('dsh_orchestration', {action: 'add', options: {key: 's', question: 'q', success: 's', skill_plan: {required: [{name: 'ctf-web', reason: 'Fixture', references: ['sql-injection.md']}]}}})).kind, 'deny', 'root references are rejected');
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
console.log(JSON.stringify({ok: true, checks: ['supervised route pinned', 'supervisor skill guaranteed', 'coordinator cannot execute', 'supervisor topology read allowed', 'enable max_parallel=1', 'skill_plan required for primary solver', 'method-card reference required', 'method_lookup required before add', 'root references rejected and latest lookup overwrite', 'set_skills/followup cannot bypass plan gate', 'observer rejected', 'one active/pending/returned primary solver at a time'], externalModelCalls: 0, externalTargetRequests: 0}));
