import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// A hook harness renders the header component without a browser. It validates the
// component's data path and SVG shape; it does not claim native browser rendering.
const stateValues=[true,'target',{live:true,mode:'target',nodes:[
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
stateIndex=0;
assert.equal(entry.component({sessionId:'fixture',useSessions:()=> 'standard',remote}),null,'non-experimental sessions must not see the topology entry');
console.log(JSON.stringify({ok:true,checks:['ctf-exp topology header renders target graph with canonical nodes and an edge','non-experimental preset renders no topology entry','hook harness only; no browser claim'],externalModelCalls:0}));
