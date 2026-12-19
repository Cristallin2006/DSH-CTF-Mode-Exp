import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// A hook harness renders the header component without a browser. It validates the
// component's data path and SVG shape; it does not claim native browser rendering.
let stateValues=[true,'target',{live:true,mode:'target',nodes:[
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
assert(entry&&entry.component,'topology header registration must capture a component');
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
assert(serialized.includes('ctf-topology-graph'),'topology dialog must render the SVG graph');
assert(serialized.includes('ctf-topology-node'),'topology graph must render canonical nodes');
assert(serialized.includes('"line"'),'topology graph must render canonical edges');
assert(text.includes('拓扑'),'topology entry must be labelled');
assert(text.includes('目标图'),'target mode tab must be visible');
assert(text.includes('/login'),'small graphs must label endpoints');
stateValues=[true,'exploration',{live:true,mode:'exploration',nodes:[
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
stateValues=[true,'exploration',{live:true,mode:'exploration',nodes:heavyNodes,edges:heavyEdges,candidateCount:heavyNodes.length,truncated:false,selected:{nodes:heavyNodes.length,edges:heavyEdges.length},totals:{nodes:617,edges:676},reviewQueueCount:0},'',null,'auto'];
stateIndex=0;
const heavyOutput=expand(entry.component({sessionId:'fixture',useSessions:()=> 'ctf-exp',remote})),heavyText=[];
(function walk(node){
  if(node==null)return;
  if(typeof node==='string'||typeof node==='number'){heavyText.push(String(node));return;}
  if(Array.isArray(node)){node.forEach(walk);return;}
  for(const child of node.children??[])walk(child);
})(heavyOutput);
const heavySerialized=JSON.stringify(heavyOutput);
assert(heavySerialized.includes('ctf-topology-timeline'),'large exploration graphs must default to the timeline view');
assert.equal(heavySerialized.includes('ctf-topology-graph'),false,'large exploration graphs must not default to the radial graph');
assert(heavyText.includes('Inspect fixture item 1')&&heavyText.includes('Inspect fixture item 41'),'timeline must show readable action labels for every attempt');
assert(heavyText.some(line=>line.includes('节点 83/617')),'view meta must show selected/total counts');
stateIndex=0;
assert.equal(entry.component({sessionId:'fixture',useSessions:()=> 'standard',remote}),null,'non-experimental sessions must not see the topology entry');
console.log(JSON.stringify({ok:true,checks:['ctf-exp topology header renders target graph with canonical nodes and an edge','exploration renders ordered attempt/observation pairs with directed edges','large exploration graphs default to a readable action timeline with selected/total counts','non-experimental preset renders no topology entry','hook harness only; no browser claim'],externalModelCalls:0}));
