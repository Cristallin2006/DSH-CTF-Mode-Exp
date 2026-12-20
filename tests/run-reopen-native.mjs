/** Real DSH check: a Solver delivered, the run finished/reopened, then the same child wakes for stage two. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),native=process.env.DSH_NATIVE_PACKAGE_ROOT,req=createRequire(native+'/package.json');
const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'dsh-run-reopen-native-')),home=fixture+'/home',state=home+'/analysis-state',workspace=fixture+'/work';
for(const dir of [state,workspace])fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(fixture+'/cordis.yml','[]\n');fs.writeFileSync(fixture+'/empty-hooks.json','{"hooks":{}}\n');
const {boot,loadOverlayPatches}=await import(pathToFileURL(req.resolve('@deepseek-ai/dsh-app-boot')).href);
const {LlmAdapter}=await import(pathToFileURL(req.resolve('@deepseek-ai/dsh-llm')).href);
let ctx,handle,firstCalls=0,secondCalls=0,firstChild=null;
function* emit(block,kind){yield {type:'block-start',index:0,blockType:block.type};if(block.type==='text')yield {type:'text-delta',index:0,text:block.text};else yield {type:'tool-call-delta',index:0,id:block.id,name:block.name,argumentsDelta:block.arguments};yield {type:'block-end',index:0,block};yield {type:'finish',reason:{kind}};}
class Local extends LlmAdapter{
  async *stream(o){try{
    const texts=(o.messages??[]).flatMap(m=>(m.content??[]).filter(b=>b.type==='text').map(b=>b.text));
    const assignment=texts.find(b=>b.startsWith('{"task"')),followup=texts.find(b=>b.includes('Phase 2: online target'));
    if(followup){
      secondCalls++;
      assert(texts.some(b=>b.includes('Stage 1 delivered')),'The second stage must resume the original child history, not a fresh child');
      yield* emit({type:'text',text:'Stage 2 delivered'},'stop');return;
    }
    if(assignment){
      firstCalls++;
      const data=JSON.parse(assignment);
      assert.equal(data.question,'Two stage native assignment');
      yield* emit({type:'text',text:'Stage 1 delivered'},'stop');return;
    }
    yield* emit({type:'text',text:'Local coordinator notification'},'stop');
  }catch(error){console.error('LOCAL_ADAPTER_ERROR',error);throw error;}}
}
const checks=[];
try{
  const patches=[...loadOverlayPatches('run-reopen-native',native+'/node_modules/@deepseek-ai/dsh-base/cordis.patch.yml'),{id:'session-title-llm',disabled:true},{id:'session-telemetry-otel',disabled:true},{insert:[
    {id:'state-adapter',name:pathToFileURL(base+'/plugins/analysis-hooks-sandbox/index.mjs').href,config:{dshHome:home,pluginRoot:base+'/dsh-hooks',configPath:fixture+'/empty-hooks.json',selfTest:false}},
    {id:'analysis-memory',name:pathToFileURL(base+'/plugins/analysis-memory/index.mjs').href,config:{enabled:true,stateRoot:state}},
    {id:'analysis-orchestration',name:pathToFileURL(base+'/plugins/analysis-orchestration/index.mjs').href,config:{enabled:true,stateRoot:state,tickMs:50}}
  ]}];
  ctx=await boot('run-reopen-native',fixture+'/cordis.yml',patches,undefined,pathToFileURL(native+'/').href);
  ctx.on('agent/error',({agent,turn,step,error})=>console.error('AGENT_ERROR',agent.session.header.id,turn,step,error?.stack??error));
  ctx.llm.registerAdapter(['run-reopen-local'],new Local());
  handle=await ctx.agents.create({sessionId:'run-reopen-main-'+randomUUID(),meta:{cwd:workspace},agentOptions:{provider:'run-reopen-local',model:'local'}});await handle.agent.whenIdle();
  const tool=async(name,args)=>{const batch=await ctx.tools.execute({calls:[{id:randomUUID(),name,arguments:JSON.stringify(args)}],agent:handle.agent,signal:new AbortController().signal});const r=batch.results[0]?.result;assert(r&&!r.isError,JSON.stringify(r??batch));return JSON.parse(r.content.filter(b=>b.type==='text').map(b=>b.text).join(''));};
  const task=(await tool('analysis_session',{action:'init',options:{goal:'Two-stage native Solver continuation'}})).result.id;await tool('dsh_memory_write',{action:'open',task});
  const orch=(action,options={})=>tool('dsh_orchestration',{action,task,options});
  await orch('enable',{max_parallel:1});
  const added=await orch('add',{key:'two-stage',objective_ref:'native:two-stage',question:'Two stage native assignment',success:'Deliver stage 1, then stage 2',execution_plan:{kind:'materials',requirements:[]},skill_plan:{required:[],none_reason:'Synthetic native lifecycle test'}});
  await orch('dispatch',{work:[added.id]});
  const wait=async(revision)=>{for(let i=0;i<300;i++){const w=await orch('result',{work:added.id,view:'detail'});if(w.state==='returned'&&(w.result_revision??0)>=revision)return w;await new Promise(resolve=>setTimeout(resolve,30));}throw Error('Native work did not return');};
  const first=await wait(1);firstChild=first.child;
  await orch('review',{work:added.id,decision:'adopted',reason:'Stage 1 delivered and reviewed'});
  const epoch=first.epoch;
  await orch('finish',{reason:'Stage 1 delivery complete'});
  assert.equal((await orch('status',{view:'detail'})).state,'finished');
  await tool('analysis_session',{action:'target',task,options:{id:'web',data:{endpoint:'http://127.0.0.1:18080'}}});
  const reopened=await orch('reopen',{reason:'Stage 2 online target recorded'});
  assert.equal(reopened.state,'enabled');
  const detail=await orch('status',{view:'detail'});
  assert.equal(detail.epoch,epoch,'reopen keeps the same epoch');
  assert.deepEqual(detail.targets,[{id:'web',generation:1}],'reopen refreshes the target generation in the same run');
  assert.equal((await orch('route',{objective_ref:'native:two-stage'})).work,added.id,'objective mapping survives the target refresh');
  const followed=await orch('followup',{work:added.id,message:'Phase 2: online target https://example.invalid is now available; continue the same task.'});
  assert.equal(followed.delivered,true);
  const second=await wait(2);
  assert.equal(second.child,firstChild,'the original native child identity is preserved');
  assert.equal(second.result_revision,2,'stage 2 produced a new result revision');
  assert.equal(firstCalls,1,'one first-stage child activation');
  assert.equal(secondCalls,1,'one resumed second-stage activation on the same child history');
  checks.push('Real DSH: finish closes stage 1; reopen with a new target generation restores the same epoch; followup wakes the original continuable child with its history and produces result_revision 2');
  await orch('review',{work:added.id,decision:'adopted',reason:'Stage 2 delivered and reviewed'});
  await orch('finish',{reason:'Two stages complete'});
  console.log(JSON.stringify({ok:true,checks,firstCalls,secondCalls,externalModelCalls:0,externalTargetRequests:0,fixture}));
}finally{
  if(handle)await handle.dispose();if(ctx)await ctx.fiber.dispose();
}
