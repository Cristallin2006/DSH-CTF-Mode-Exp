import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// A hook harness renders the header component without a browser. It validates the
// component's data path and SVG shape; it does not claim native browser rendering.
let stateValues=[true,'target',{live:true,mode:'target',nodes:[
  {key:'web:origin:http://127.0.0.1:18080',kind:'web.origin',label:'target origin',attrs:{},evidence_refs:[]},
  {key:'web:endpoint:GET:http://127.0.0.1:18080/login',kind:'web.endpoint',label:'/login',attrs:{},evidence_refs:[]}
],edges:[{key:'edge-1',kind:'HAS_ENDPOINT',src:'web:origin:http://127.0.0.1:18080',dst:'web:endpoint:GET:http://127.0.0.1:18080/login'}],candidateCount:2,truncated:false,selected:{nodes:2,edges:1},totals:{nodes:2,edges:1},reviewQueueCount:0},'',null];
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
],candidateCount:3,truncated:false,selected:{nodes:3,edges:2},totals:{nodes:41,edges:40},reviewQueueCount:0},'',null];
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
stateIndex=0;
assert.equal(entry.component({sessionId:'fixture',useSessions:()=> 'standard',remote}),null,'non-experimental sessions must not see the topology entry');
console.log(JSON.stringify({ok:true,checks:['ctf-exp topology header renders target graph with canonical nodes and an edge','exploration renders ordered attempt/observation pairs with directed edges','non-experimental preset renders no topology entry','hook harness only; no browser claim'],externalModelCalls:0}));
