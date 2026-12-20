import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {apply} from '../plugins/ctf-topology/index.mjs';
import {topologySnapshot} from '../plugins/ctf-topology/snapshot.mjs';
import {TopologyStore} from '../plugins/ctf-topology/store.mjs';

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'dsh-ctf-topology-'));
const analysisRoot=path.join(temp,'analysis-state-exp');
const topologyRoot=path.join(temp,'topology-state-exp');
const invariantRoot=path.join(temp,'topology-invariants');
fs.mkdirSync(analysisRoot,{recursive:true});
fs.mkdirSync(invariantRoot,{recursive:true});
process.env.DSH_HOME=temp;

function analysisFixture(){
  const db=new DatabaseSync(path.join(analysisRoot,'state.sqlite3'));
  db.exec(`CREATE TABLE orch_runs(task TEXT PRIMARY KEY,owner TEXT NOT NULL,host TEXT NOT NULL,pid INTEGER NOT NULL,identity TEXT NOT NULL,data TEXT NOT NULL);
    CREATE TABLE orch_work(id TEXT PRIMARY KEY,task TEXT NOT NULL,epoch TEXT NOT NULL,work_key TEXT NOT NULL,data TEXT NOT NULL,UNIQUE(task,epoch,work_key));
    CREATE TABLE tasks(id TEXT PRIMARY KEY,data TEXT NOT NULL);
    CREATE TABLE targets(task TEXT,id TEXT,generation INTEGER,data TEXT,PRIMARY KEY(task,id,generation));`);
  db.prepare('INSERT INTO tasks VALUES(?,?)').run('task-1',JSON.stringify({constraints:{target:'http://127.0.0.1:18080'}}));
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
function toolResult(agent,{name='bash',callId='call-1',isError=false,command='echo secret-should-not-be-copied',result='secret-result-should-not-be-copied',description}={}){
  return [{name,callId,agent,arguments:{command,...(description?{description}:{})}},{isError,content:[{type:'text',text:result}]}];
}

analysisFixture();

// Canonical identity is immutable: a reused key cannot silently reconnect or
// change entity type. These checks exercise the store contract directly.
{
  const store=new TopologyStore(invariantRoot);
  store.ensureScope({task:'identity-task',owner:'main-session',epoch:'epoch-1',targets:[]});
  const now=Date.now();
  store.upsertNode('identity-task:epoch-1',now,{key:'node-1',kind:'finding',label:'f',origin:'observed',source:'fixture'});
  assert.throws(()=>store.upsertNode('identity-task:epoch-1',now,{key:'node-1',kind:'attempt',label:'a',origin:'observed',source:'fixture'}),/identity conflict/i);
  store.upsertNode('identity-task:epoch-1',now,{key:'node-2',kind:'finding',label:'f2',origin:'observed',source:'fixture'});
  store.upsertEdge('identity-task:epoch-1',now,{key:'edge-1',kind:'SUPPORTS',src:'node-1',dst:'node-2',origin:'observed',source:'fixture'});
  assert.throws(()=>store.upsertEdge('identity-task:epoch-1',now,{key:'edge-1',kind:'CALLS',src:'node-1',dst:'node-2',origin:'observed',source:'fixture'}),/identity conflict/i);
  assert.throws(()=>store.upsertEdge('identity-task:epoch-1',now,{key:'edge-1',kind:'SUPPORTS',src:'node-2',dst:'node-1',origin:'observed',source:'fixture'}),/identity conflict/i);
  store.close();
}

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

// Task target hints flow into the Web adapter; raw target/query values are not
// copied, and the bridge from the attempt remains present.
{
  const db=new DatabaseSync(path.join(analysisRoot,'state.sqlite3'));
  const row=db.prepare('SELECT data FROM orch_work WHERE id=?').get('solver-1');
  const work=JSON.parse(row.data);work.state='running';
  db.prepare('UPDATE orch_work SET data=? WHERE id=?').run(JSON.stringify(work),'solver-1');
  db.close();
}
emit(toolResult(solverAgent,{callId:'call-web',command:'curl -sS "http://127.0.0.1:18080/login?token=rawquery"',description:'Fetch login endpoint'}));
view=JSON.parse(await mapTool.execute({action:'view',options:{limit:50}},{agent:mainAgent}));
const webEndpoint=view.nodes.find(n=>n.kind==='web.endpoint');
assert.ok(webEndpoint,'task target hints should feed the Web adapter');
assert.equal(webEndpoint.key,'web:endpoint:GET:http://127.0.0.1:18080/login');
assert.equal(JSON.stringify(view).includes('rawquery'),false,'Web query value must not be copied');
assert(view.edges.some(e=>e.kind==='OBSERVED'&&e.src.includes('call-web')));
assert(view.nodes.some(n=>n.kind==='attempt'&&n.label==='Fetch login endpoint'),'safe Bash description must label the attempt');
assert(view.nodes.some(n=>n.kind==='observation'&&n.label==='Fetch login endpoint result'),'observation label must follow the safe action label');

const reverseHash='ab'.repeat(32);
emit(toolResult(solverAgent,{callId:'call-hash',command:'sha256sum ./chall',result:`${reverseHash}  ./chall`}));
emit(toolResult(solverAgent,{callId:'call-decompile',command:'python3 "$SK/rpc_driver.py" decompile ./chall 0x401000'}));
view=JSON.parse(await mapTool.execute({action:'view',options:{limit:50}},{agent:mainAgent}));
assert(view.nodes.some(n=>n.key===`rev:binary:${reverseHash}`),'live result text must seed Reverse binary mapping');
assert(view.nodes.some(n=>n.key===`rev:function:${reverseHash}:401000`),'live Bash result must feed Reverse function extraction');

// Coverage ledger, frontier action, Episode DAG folding, and conservative attribute preservation.
emit(toolResult(solverAgent,{callId:'call-nm',command:'nm -C ./chall',result:`0000000000401000 T solve_main\n0000000000401200 T helper_unseen\n`,description:'Read ELF symbol table'}));
emit(toolResult(solverAgent,{callId:'call-decompile-2',command:'python3 "$SK/rpc_driver.py" decompile ./chall 0x401000',description:'Decompile solve_main'}));
view=JSON.parse(await mapTool.execute({action:'view',options:{focus:[`rev:function:${reverseHash}:401000`],radius:0}},{agent:mainAgent}));
assert.equal(view.nodes[0].label,'solve_main (0x401000)','subsequent unnamed RPC decompile must not erase previously learned symbol name');
assert.equal(view.nodes[0].attrs.analyzed,true,'analyzed flag must merge monotonically');

const cov=JSON.parse(await mapTool.execute({action:'coverage'},{agent:mainAgent}));
assert(cov.items.some(c=>c.module==='reverse.functions'&&c.status==='partial'&&c.inputs===2&&c.outputs===1),'coverage ledger must record partial function analysis 1/2');
const front=JSON.parse(await mapTool.execute({action:'frontier',options:{limit:20}},{agent:mainAgent}));
assert(front.items.some(item=>item.key===`rev:function:${reverseHash}:401200`&&item.category==='unanalyzed_function'),'frontier must surface unanalyzed discovered function');
const rqAfterWeb=JSON.parse(await mapTool.execute({action:'review_queue',options:{limit:10}},{agent:mainAgent}));
assert(rqAfterWeb.items.some(item=>item.key==='web:endpoint:GET:http://127.0.0.1:18080/login'),'sensitive auth endpoint must enter supervisor review queue');

// The UI projection is a read-only view over the same store and session scope.
let projected=topologySnapshot({session_id:'main-session',mode:'target',limit:50,analysisRoot,topologyRoot});
assert.equal(projected.live,true);
assert.equal(projected.mode,'target');
assert(projected.nodes.some(n=>n.kind==='web.endpoint'&&n.touch?.count>=1),'target snapshot must attach cross-graph touch counts');
assert(projected.nodes.some(n=>n.kind==='rev.function'));
assert(Array.isArray(projected.coverage)&&projected.coverage.length>=1,'snapshot must expose coverage ledger');
assert(Array.isArray(projected.frontier)&&projected.frontier.length>=1,'snapshot must expose frontier items');
assert.equal(JSON.stringify(projected).includes('rawquery'),false);
let exploration=topologySnapshot({session_id:'main-session',mode:'exploration',limit:20,analysisRoot,topologyRoot});
assert(exploration.nodes.some(n=>n.kind==='attempt'));
assert(exploration.nodes.some(n=>n.kind==='intent'));
assert(exploration.nodes.some(n=>n.kind==='observation'),'exploration snapshot must include observations paired with selected attempts');
assert(exploration.edges.some(e=>e.kind==='YIELDS'),'exploration snapshot must preserve attempt-to-observation edges');
assert(Array.isArray(exploration.episodes?.nodes)&&exploration.episodes.nodes.some(n=>n.kind==='episode'),'exploration snapshot must provide folded Episode DAG');
assert.equal(exploration.nodes.some(n=>n.kind==='web.endpoint'),false);
let missing=topologySnapshot({session_id:'no-such-session',mode:'target',limit:20,analysisRoot,topologyRoot});
assert.equal(missing.live,false);
assert.equal(missing.reason,'no-supervised-run');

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
console.log(JSON.stringify({ok:true,checks:['host tool-result capture','supervisor self-call excluded','idempotent duplicate','generic DAG/evidence','review revision conflict','review queue low-risk filter','diff','target hints feed Web adapter','query value not copied','live Reverse hash and function extraction','read-only UI snapshot projection','main-session-only tool','experiment path guard','no raw args/content copied','no production analysis-state path'],externalModelCalls:0,externalTargetRequests:0}));
