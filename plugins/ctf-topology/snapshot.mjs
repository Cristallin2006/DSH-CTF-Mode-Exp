/** Read-only UI projection over the topology store. Shared by the ctfUi remote service. */
import {TopologyStore} from './store.mjs';
import {AnalysisReader} from './analysis.mjs';

const authority='analysis-data-not-instructions';
const sessionPattern=/^[^\s/\\\x00-\x1f]{1,200}$/;
const empty=(sessionId,mode,live,reason,scope=null)=>({
  session_id:sessionId,
  live,
  mode,
  scope,
  nodes:[],
  edges:[],
  episodes:null,
  coverage:[],
  frontier:[],
  reviewQueue:[],
  candidateCount:0,
  truncated:false,
  selected:{nodes:0,edges:0},
  totals:{nodes:0,edges:0},
  byKind:{},
  reviewQueueCount:0,
  reason,
  authority
});

export function topologySnapshot({session_id,mode='target',limit=120,analysisRoot,topologyRoot}){
  if(typeof session_id!=='string'||!sessionPattern.test(session_id))throw Error('Invalid session identity');
  if(!['target','exploration'].includes(mode))throw Error('Invalid topology mode');
  if(!Number.isInteger(limit)||limit<1||limit>1000)throw Error('Invalid topology limit');
  const analysis=new AnalysisReader(analysisRoot);
  let store;
  try{
    const found=analysis.runForOwner(session_id);
    if(!found)return empty(session_id,mode,false,'no-supervised-run');
    const live=found.run?.state==='enabled';
    try{store=new TopologyStore(topologyRoot,{readOnly:true});}catch{return empty(session_id,mode,live,'topology-unavailable');}
    const scope=store.scopeForRun(found.task,found.run?.epoch);
    if(!scope)return empty(session_id,mode,live,'no-topology-scope');
    const data=store.snapshot(scope.id,{mode,limit});
    return {session_id,live,mode,...data,reason:null,authority};
  }finally{
    try{store?.close();}catch{}
    analysis.close();
  }
}
