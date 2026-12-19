import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {apply} from '../plugins/ctf-topology/index.mjs';

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'dsh-ctf-topology-'));
const analysisRoot=path.join(temp,'analysis-state-exp');
const topologyRoot=path.join(temp,'topology-state-exp');
fs.mkdirSync(analysisRoot,{recursive:true});
process.env.DSH_HOME=temp;

function analysisFixture(){
  const db=new DatabaseSync(path.join(analysisRoot,'state.sqlite3'));
  db.exec(`CREATE TABLE orch_runs(task TEXT PRIMARY KEY,owner TEXT NOT NULL,host TEXT NOT NULL,pid INTEGER NOT NULL,identity TEXT NOT NULL,data TEXT NOT NULL);
    CREATE TABLE orch_work(id TEXT PRIMARY KEY,task TEXT NOT NULL,epoch TEXT NOT NULL,work_key TEXT NOT NULL,data TEXT NOT NULL,UNIQUE(task,epoch,work_key));`);
  const run={epoch:'epoch-1',state:'enabled',targets:[{id:'service',generation:1}]};
  db.prepare('INSERT INTO orch_runs VALUES(?,?,?,?,?,?)').run('task-1','main-session','fixture',1,'fixture',JSON.stringify(run));
  const work={id:'solver-1',task:'task-1',epoch:'epoch-1',key:'s1',role:'solver',assignment_kind:'primary',state:'running',child:'solver-session'};
  db.prepare('INSERT INTO orch_work VALUES(?,?,?,?,?)').run('solver-1','task-1','epoch-1','s1',JSON.stringify(work));
  db.close();
}

function fakeContext(){
  const handlers=new Map(),tools=[],effects=[],warnings=[];
  return {ctx:{logger:{warn(...args){warnings.push(args);}},on(event,fn){if(!handlers.has(event))handlers.set(event,[]);handlers.get(event).push(fn);},tools:{register(tool){tools.push(tool);return ()=>{};}},effect(fn){const dispose=fn();if(typeof dispose==='function')effects.push(dispose);}},handlers,tools,effects,warnings};
}

const mainAgent={session:{header:{id:'main-session',cwd:'/fixture'}}};
const solverAgent={session:{header:{id:'solver-session',origin:'subagent',parentSession:'main-session',cwd:'/fixture'}}};
function toolResult(agent,{name='bash',callId='call-1',isError=false}={}){
  return [{name,callId,agent,arguments:{command:'echo secret-should-not-be-copied'}},{isError,content:[{type:'text',text:'secret-result-should-not-be-copied'}]}];
}

analysisFixture();
const fake=fakeContext();
await apply(fake.ctx,{enabled:true,analysisStateRoot:analysisRoot,stateRoot:topologyRoot});
const mapTool=fake.tools.find(t=>t.name==='dsh_ctf_topology');
assert.ok(mapTool,'topology tool must be registered');
assert.equal(fake.tools.length,1,'only the main-session topology tool is registered by this plugin');
const emit=(event)=>{for(const handler of fake.handlers.get('tools/result')??[])handler(...event);};

// Emit a Solver tool result. The listener must not reject it as a non-Solver event.
emit(toolResult(solverAgent));
let result=JSON.parse(await mapTool.execute({action:'overview'},{agent:mainAgent}));
assert.equal(result.counts.nodes,3);
assert.equal(result.counts.edges,2);
assert.equal(result.counts.events,1);
assert.equal(result.scope.task,'task-1');
assert.equal(result.latest_events[0].payload.tool_name,'bash');

// The Supervisor's own tool calls are not target exploration events.
emit(toolResult(mainAgent,{callId:'main-call'}));
result=JSON.parse(await mapTool.execute({action:'overview'},{agent:mainAgent}));
assert.equal(result.counts.events,1);

// Duplicate delivery is idempotent.
emit(toolResult(solverAgent));
result=JSON.parse(await mapTool.execute({action:'overview'},{agent:mainAgent}));
assert.equal(result.counts.events,1);
assert.equal(result.counts.nodes,3);

let view=JSON.parse(await mapTool.execute({action:'view',options:{limit:10}},{agent:mainAgent}));
assert.deepEqual(view.nodes.map(n=>n.kind).sort(),['attempt','intent','observation']);
assert.ok(view.nodes.every(n=>n.origin==='observed'));
assert.ok(view.nodes.every(n=>n.evidence_refs.length>0));
assert.deepEqual(view.edges.map(e=>e.kind).sort(),['SPAWNS','YIELDS']);
assert.equal(JSON.stringify(view).includes('secret-should-not-be-copied'),false,'raw tool args/content must not be copied into the map store');

// Review state is a receipt, not acceptance; no memory or target is updated.
const observation=view.nodes.find(n=>n.kind==='observation');
let reviewed=JSON.parse(await mapTool.execute({action:'review',options:{key:observation.key,expected_revision:observation.revision,verdict:'reviewed',reason:'Phase 0 synthetic review'}},{agent:mainAgent}));
assert.equal(reviewed.node.review_state,'reviewed');
await assert.rejects(()=>mapTool.execute({action:'review',options:{key:observation.key,expected_revision:observation.revision,verdict:'rejected',reason:'stale revision'}},{agent:mainAgent}),/revision conflict/i);
let queue=JSON.parse(await mapTool.execute({action:'review_queue',options:{limit:10}},{agent:mainAgent}));
assert.equal(queue.total,0,'generic low-risk attempts are not put in the review queue automatically');
let diff=JSON.parse(await mapTool.execute({action:'diff',options:{after_seq:0,limit:10}},{agent:mainAgent}));
assert.equal(diff.events.length,1);

// The event context is captured when the tool result fires; a later Solver
// state transition before the asynchronous projection must not erase it.
emit(toolResult(solverAgent,{callId:'call-2'}));
{
  const db=new DatabaseSync(path.join(analysisRoot,'state.sqlite3'));
  const row=db.prepare('SELECT data FROM orch_work WHERE id=?').get('solver-1');
  const work=JSON.parse(row.data);work.state='returned';
  db.prepare('UPDATE orch_work SET data=? WHERE id=?').run(JSON.stringify(work),'solver-1');
  db.close();
}
result=JSON.parse(await mapTool.execute({action:'overview'},{agent:mainAgent}));
assert.equal(result.counts.events,2,'captured event survives a later Solver state transition');
assert.equal(result.counts.nodes,5);
assert.equal(result.counts.edges,4);

// Subagents cannot call the Supervisor map tool.
await assert.rejects(()=>mapTool.execute({action:'overview'},{agent:solverAgent}),/main-session supervisor/i);

// No topology state may be placed inside or named like production analysis-state.
const bad=await import('../plugins/ctf-topology/index.mjs');
const fakeBad=fakeContext();
await assert.rejects(()=>bad.apply(fakeBad.ctx,{enabled:true,analysisStateRoot:path.join(temp,'analysis-state'),stateRoot:path.join(temp,'bad-topology')}),/experiment isolation/i);

// The topology store does not create or alter production analysis state outside its fixture.
assert.equal(fs.existsSync(path.join(analysisRoot,'state.sqlite3')),true);
assert.equal(fs.existsSync(path.join(topologyRoot,'topology.sqlite3')),true);
assert.equal(fs.existsSync(path.join(temp,'analysis-state')),false);

for(const dispose of fake.effects)await dispose();
fs.rmSync(temp,{recursive:true,force:true});
console.log(JSON.stringify({ok:true,checks:['host tool-result capture','supervisor self-call excluded','idempotent duplicate','generic DAG/evidence','review revision conflict','review queue low-risk filter','diff','main-session-only tool','experiment path guard','no raw args/content copied','no production analysis-state path'],externalModelCalls:0,externalTargetRequests:0}));
