import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// A hook harness renders the conversation.view component without a browser. It validates
// the tab slot registration, two-column layout, SVG shape, Episode DAG, and inspector card.
let stateValues=['target',{live:true,mode:'target',nodes:[
  {key:'web:origin:http://127.0.0.1:18080',kind:'web.origin',label:'target origin',attrs:{},evidence_refs:[]},
  {key:'web:endpoint:GET:http://127.0.0.1:18080/login',kind:'web.endpoint',label:'/login',attrs:{},evidence_refs:[]}
],edges:[{key:'edge-1',kind:'HAS_ENDPOINT',src:'web:origin:http://127.0.0.1:18080',dst:'web:endpoint:GET:http://127.0.0.1:18080/login'}],candidateCount:2,truncated:false,selected:{nodes:2,edges:1},totals:{nodes:2,edges:1},reviewQueueCount:0},'',null,'auto'];
let stateIndex=0;
const React={
  createElement(type,props,...children){return {type,props:props??{},children:children.flat()};},
  Fragment:'#fragment',
  useState(){return [stateValues[stateIndex++],()=>{}];},
  useRef(initial){return {current:initial};},
  useCallback(fn){return fn;},
  useEffect(){},
  useId(){return 'fixture-id';},
  useMemo(fn){return fn();}
};
let client;
const window={__ModuleLoader__:{load:entry=>{client=entry.factory(name=>{if(name==='react')return React;throw Error('unexpected module '+name);});}}};
vm.runInNewContext(fs.readFileSync(new URL('../plugins/ctf-ui/client.js',import.meta.url),'utf8'),{window});
const slots=[], remote={$mount:async()=>(async()=>{})};
const scope={remote,slots:{inject:(_name,fn)=>fn(),register:(spec,component)=>{slots.push({spec,component});return ()=>{};}}};
await client.apply({remote,effect(){},inject:(keys,fn)=>{assert.deepEqual(Array.from(keys),['remote.ctfUi']);fn(scope);}});
const entry=slots.find(slot=>slot.spec.id==='ctf-topology');
assert(entry&&entry.component,'topology view registration must capture a component');
assert.equal(entry.spec.name,'conversation.view','topology must register in the native conversation.view tab ring');
assert.equal(entry.spec.label(),'拓扑','conversation.view tab must be labelled 拓扑');

stateIndex=0;
const tree=entry.component({sessionId:'fixture',useSessions:()=> 'ctf-exp',remote});
function expand(node){
  if(node==null||typeof node==='string'||typeof node==='number')return node;
  if(Array.isArray(node))return node.map(expand);
  if(typeof node.type==='function')return expand(node.type({...node.props,children:node.children}));
  if(node.type==='#fragment')return node.children.map(expand);
  return {type:node.type,props:node.props,children:(node.children??[]).map(expand)};
}
const output=expand(tree),text=[];
(function walk(node){
  if(node==null)return;
  if(typeof node==='string'||typeof node==='number'){text.push(String(node));return;}
  if(Array.isArray(node)){node.forEach(walk);return;}
  for(const child of node.children??[])walk(child);
})(output);
const serialized=JSON.stringify(output);
assert(serialized.includes('ctf-topo-page')&&serialized.includes('ctf-topo-split'),'topology tab must render full-page two-column workspace');
assert(serialized.includes('ctf-topology-graph'),'topology tab must render the SVG graph');
assert(serialized.includes('ctf-topology-node')&&serialized.includes('ctf-node-box'),'topology graph must render rounded card nodes');
assert(serialized.includes('ctf-topology-edge')&&serialized.includes('C '),'topology graph must render smooth Cubic Bezier edges');
assert(serialized.includes('ctf-topo-dots'),'topology canvas must include dot-grid background pattern');
assert(text.includes('目标图'),'target mode tab must be visible');
assert(text.includes('/login'),'card nodes must label endpoints');

stateValues=['exploration',{live:true,mode:'exploration',nodes:[
  {key:'intent:1',kind:'intent',label:'Intent demo',first_seen:1,last_seen:1},
  {key:'attempt:1',kind:'attempt',label:'bash',first_seen:2,last_seen:2},
  {key:'observation:1',kind:'observation',label:'bash result',first_seen:2,last_seen:2}
],edges:[
  {key:'spawn-1',kind:'SPAWNS',src:'intent:1',dst:'attempt:1'},
  {key:'yield-1',kind:'YIELDS',src:'attempt:1',dst:'observation:1'}
],candidateCount:3,truncated:false,selected:{nodes:3,edges:2},totals:{nodes:41,edges:40},reviewQueueCount:0},'',null,'auto'];
stateIndex=0;
const explorationTree=entry.component({sessionId:'fixture',useSessions:()=> 'ctf-exp',remote});
const explorationOutput=expand(explorationTree),explorationText=[];
(function walk(node){
  if(node==null)return;
  if(typeof node==='string'||typeof node==='number'){explorationText.push(String(node));return;}
  if(Array.isArray(node)){node.forEach(walk);return;}
  for(const child of node.children??[])walk(child);
})(explorationOutput);
const explorationSerialized=JSON.stringify(explorationOutput);
assert(explorationSerialized.includes('ctf-topology-arrow'),'exploration edges must show direction arrows');
assert(explorationText.includes('1. bash'),'attempts must be ordered by time');
assert(explorationText.includes('1. bash result'),'observations must be ordered with their parent attempt');
assert(explorationText.some(line=>line.includes('观察')),'exploration legend must expose observation nodes');
assert(explorationText.some(line=>line.includes('工具结果')),'exploration mode must state that observations are tool results');

const heavyNodes=[{key:'intent:heavy',kind:'intent',label:'Intent heavy-fixture',first_seen:0,last_seen:0}],heavyEdges=[];
for(let i=1;i<=41;i++){
  const a=`attempt:${i}`,o=`observation:${i}`;
  heavyNodes.push({key:a,kind:'attempt',label:`Inspect fixture item ${i}`,attrs:{tool_name:'bash',is_error:false},first_seen:i,last_seen:i});
  heavyNodes.push({key:o,kind:'observation',label:`result ${i}`,attrs:{tool_name:'bash',is_error:false},first_seen:i,last_seen:i});
  heavyEdges.push({key:`spawn-${i}`,kind:'SPAWNS',src:'intent:heavy',dst:a},{key:`yield-${i}`,kind:'YIELDS',src:a,dst:o});
}
stateValues=['exploration',{live:true,mode:'exploration',nodes:heavyNodes,edges:heavyEdges,candidateCount:heavyNodes.length,truncated:false,selected:{nodes:heavyNodes.length,edges:heavyEdges.length},totals:{nodes:617,edges:676},reviewQueueCount:0},'',null,'auto'];
stateIndex=0;
const heavyOutput=expand(entry.component({sessionId:'fixture',useSessions:()=> 'ctf-exp',remote})),heavyText=[];
(function walk(node){
  if(node==null)return;
  if(typeof node==='string'||typeof node==='number'){heavyText.push(String(node));return;}
  if(Array.isArray(node)){node.forEach(walk);return;}
  for(const child of node.children??[])walk(child);
})(heavyOutput);
const heavySerialized=JSON.stringify(heavyOutput);
assert(heavySerialized.includes('ctf-topology-timeline'),'large raw exploration graphs must fall back to the timeline view');
assert.equal(heavySerialized.includes('ctf-topology-graph'),false,'large raw exploration graphs must not render an 80+ node SVG hairball');
assert(heavyText.includes('Inspect fixture item 1')&&heavyText.includes('Inspect fixture item 41'),'timeline must show readable action labels for every attempt');
assert(heavyText.some(line=>line.includes('节点 83/617')),'view meta must show selected/total counts');

// Folded Episode DAG & Coverage/Frontier ledger rendering
stateValues=['exploration',{
  live:false,mode:'exploration',
  nodes:heavyNodes,edges:heavyEdges,
  episodes:{
    nodes:[
      {key:'intent:heavy',kind:'intent',label:'Intent heavy-fixture',label_zh:'解题任务：heavy-fixture',first_seen:0,last_seen:0},
      {key:'episode:01',kind:'episode',label:'01 盘点与解包 (×3)',label_zh:'01 盘点与解包 (×3)',first_seen:1,last_seen:3,evidence_refs:['tool:1','tool:2'],attrs:{phase_title:'盘点与解包',step_range:'#1-#3',attempt_count:3,is_error:false,sample_actions_zh:['#1 校验附件哈希','#2 列出压缩包成员'],target_touches:[{key:'artifact:file:1',kind:'artifact.file',label:'ExceLLM.xlsx'}]}},
      {key:'episode:02',kind:'tried_miss',label:'02 失败/受阻 · M0=0x01',first_seen:4,last_seen:4,attrs:{}}
    ],
    edges:[
      {key:'e1',kind:'SPAWNS',src:'intent:heavy',dst:'episode:01'},
      {key:'e2',kind:'TRIED_MISS',src:'episode:01',dst:'episode:02'}
    ]
  },
  coverage:[{surface:'artifact:file:1',module:'archive.members',status:'partial',reason:'ExceLLM.xlsx: 已检查 8/13 个归档成员',inputs:13,outputs:8}],
  frontier:[{key:'artifact:file:1',category:'uninspected_archive_members',label:'ExceLLM.xlsx',detail:'尚有 5 个归档成员未直接查看'}],
  reviewQueue:[],
  candidateCount:heavyNodes.length,truncated:false,selected:{nodes:heavyNodes.length,edges:heavyEdges.length},totals:{nodes:617,edges:676},reviewQueueCount:0
},'','episode:01','auto'];
stateIndex=0;
const episodeOutput=expand(entry.component({sessionId:'fixture',useSessions:()=> 'ctf-exp',remote})),episodeText=[];
(function walk(node){
  if(node==null)return;
  if(typeof node==='string'||typeof node==='number'){episodeText.push(String(node));return;}
  if(Array.isArray(node)){node.forEach(walk);return;}
  for(const child of node.children??[])walk(child);
})(episodeOutput);
const episodeSerialized=JSON.stringify(episodeOutput);
assert(episodeSerialized.includes('ctf-topology-graph'),'when folded episodes exist, auto exploration view must render Episode DAG');
assert(episodeText.some(t=>t.includes('01 盘点与解包')),'Episode DAG must render folded episode labels');
assert(episodeText.some(t=>t.includes('ExceLLM.xlsx')),'selecting an episode must display cross-graph target touch chips');
assert(episodeText.some(t=>t.includes('覆盖与前沿 (1/1)')),'Coverage/Frontier tab must show live counts');
assert(episodeSerialized.includes('ctf-topology-card'),'selected node must render a human-friendly inspector card instead of bare JSON');
assert(episodeText.some(t=>t.includes('#1-#3（共 3 步操作）'))&&episodeText.some(t=>t.includes('#1 校验附件哈希')),'inspector card must translate episode range and concrete steps into plain Chinese');
assert(episodeSerialized.includes('"details"'),'raw technical JSON must be tucked inside a collapsed <details> element');

// Non-experimental preset renders a calm static notice without graph or polling
stateValues=['target',null,'',null,'auto'];
stateIndex=0;
const standardOutput=expand(entry.component({sessionId:'fixture',useSessions:()=> 'standard',remote}));
const standardSerialized=JSON.stringify(standardOutput);
assert(standardSerialized.includes('ctf-topo-inactive'),'non-experimental sessions must render static inactive notice');
assert.equal(standardSerialized.includes('ctf-topology-graph'),false,'non-experimental sessions must not render topology graph');

console.log(JSON.stringify({ok:true,checks:['conversation.view tab registers as 拓扑 with two-column full-page workspace','exploration renders ordered attempt/observation pairs with directed edges','raw large exploration without episodes falls back to readable timeline','folded Episode DAG renders phase clusters, tried-miss branches and side-by-side Chinese inspector card','coverage and frontier counts appear in toolbar tabs','non-experimental preset renders static inactive notice without polling','hook harness only; no browser claim'],externalModelCalls:0}));
