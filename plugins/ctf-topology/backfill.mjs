/** Idempotent backfill from experimental analysis-state + local Solver session logs. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {DomainAdapters} from './adapters.mjs';
import {actionSummary} from './labels.mjs';
import {mergeHints,targetHintsFromJson} from './hints.mjs';

const excludedTools=new Set(['dsh_ctf','analysis_session','skill','method_lookup','dsh_memory_read','dsh_memory_write','dsh_handoff','dsh_knowledge','dsh_orchestration','dsh_target_map','dsh_ctf_topology','dsh_solver_feedback','dsh_solver_memory','get_goal','create_goal','ask_user_question','present','office_render','web_search']);

export function findSessionLog(sessionId,sessionsBase){
  if(!sessionId||typeof sessionsBase!=='string'||!fs.existsSync(sessionsBase))return null;
  let projects;
  try{projects=fs.readdirSync(sessionsBase,{withFileTypes:true}).filter(e=>e.isDirectory());}
  catch{return null;}
  const candidates=[sessionId,sessionId.startsWith('session-')?sessionId.slice(8):`session-${sessionId}`];
  for(const project of projects){
    for(const cand of candidates){
      const dir=path.join(sessionsBase,project.name,cand);
      if(!fs.existsSync(dir))continue;
      for(const name of ['session.v4.jsonl.zstd','session.v4.jsonl','session.v3.jsonl.zstd','session.v3.jsonl']){
        const file=path.join(dir,name);
        if(fs.existsSync(file))return file;
      }
    }
  }
  return null;
}

function collectContent(value,out){
  if(!Array.isArray(value))return;
  for(const block of value){
    if(block?.type==='text'&&typeof block.text==='string')out.text.push(block.text);
    if(block?.isError===true)out.isError=true;
    if(Array.isArray(block?.content))collectContent(block.content,out);
  }
}

export function parseSessionLog(file){
  const buffer=fs.readFileSync(file);
  let text;
  try{text=zlib.zstdDecompressSync(buffer).toString('utf8');}
  catch{text=buffer.toString('utf8');}
  const calls=new Map(),results=new Map();
  let header=null;
  let baseTime=Date.now();
  for(const line of text.split('\n')){
    if(!line.trim())continue;
    let event;
    try{event=JSON.parse(line);}catch{continue;}
    if(event.type==='session'&&!header){
      header=event;
      if(Number.isInteger(event.ts))baseTime=event.ts;
    }else if(event.type==='tool/call'){
      let args={};
      try{args=JSON.parse(event.data?.arguments??'{}');}catch{args={};}
      calls.set(event.data.callId,{
        callId:event.data.callId,
        name:event.data.name,
        args,
        seq:event.seq??calls.size,
        ts:Number.isInteger(event.ts)?event.ts:(baseTime+calls.size)
      });
    }else if(event.type==='tool/result'){
      const data=event.data??{},message=data.message??data;
      const callId=message?.source?.callId??message?.toolCallId??data.callId;
      if(!callId)continue;
      const out={text:[],isError:false};
      collectContent(message?.content??data.content,out);
      results.set(callId,{
        text:out.text.join('\n'),
        isError:message?.isError===true||data.isError===true||out.isError
      });
    }
  }
  let sessionHints={origins:[],hosts:[],hostnames:[],files:[],workspaces:[],services:[]};
  for(const call of calls.values()){
    if(call.name==='analysis_session'&&call.args?.options?.data){
      sessionHints=mergeHints(sessionHints,targetHintsFromJson(call.args.options.data));
    }
  }
  return {header,calls,results,hints:sessionHints};
}

export function backfillTask({store,analysis,task,sessionsBase,rebuild=false}){
  const runInfo=analysis.runByTask(task);
  if(!runInfo?.run?.epoch)return {task,backfilled:false,reason:'no-run'};
  const epoch=runInfo.run.epoch;
  const scopeId=`${task}:${epoch}`;
  if(rebuild){
    store.tx(()=>{
      for(const tbl of ['topo_events','topo_nodes','topo_edges','topo_coverage','topo_reviews']){
        store.run(`DELETE FROM ${tbl} WHERE scope=?`,scopeId);
      }
      store.run('DELETE FROM topo_scopes WHERE id=?',scopeId);
    });
  }
  const structured=analysis.taskStructuredState(task,epoch);
  const adapters=new DomainAdapters({allowDisk:true});
  let hints=structured?.hints??analysis.taskHints(task);
  let replayedCalls=0;

  for(const item of structured?.works??[]){
    const work=item.work;
    if(!work?.id||!work?.child)continue;
    if(work.role==='observer'||(work.assignment_kind&&work.assignment_kind!=='primary'))continue;
    const logFile=findSessionLog(work.child,sessionsBase);
    if(!logFile)continue;
    const parsed=parseSessionLog(logFile);
    hints=mergeHints(hints,parsed.hints);
    let stepOffset=0;
    for(const call of parsed.calls.values()){
      if(excludedTools.has(call.name))continue;
      const res=parsed.results.get(call.callId);
      if(!res)continue;
      stepOffset++;
      const attemptKey=`attempt:${work.child}:${call.callId}`;
      const evidenceRef=`tool:${work.child}:${call.callId}`;
      let derived={nodes:[],edges:[]};
      try{
        derived=adapters.extract({
          toolName:call.name,
          args:call.args,
          resultText:res.text,
          hints,
          evidenceRef,
          attemptKey
        });
      }catch{}
      store.recordToolResult({
        task,
        owner:runInfo.owner,
        epoch,
        targets:runInfo.run.targets??[],
        work,
        sessionId:work.child,
        callId:call.callId,
        toolName:call.name,
        isError:res.isError,
        derived,
        actionLabel:actionSummary(call.name,call.args),
        runState:runInfo.run.state??'running',
        at:Number.isInteger(call.ts)?call.ts:(Date.now()+stepOffset)
      });
      replayedCalls++;
    }
  }

  // Always sync structured state (targets, artifacts, records, work intent, scope state)
  if(structured){
    store.syncStructuredState({
      task,
      owner:runInfo.owner,
      epoch,
      targets:runInfo.run.targets??[],
      state:runInfo.run.state??'running',
      structured:{...structured,hints}
    });
  }
  return {task,scope:scopeId,backfilled:true,replayedCalls};
}

export function backfillAllTasks({store,analysis,sessionsBase,rebuild=false}){
  const runs=analysis.allRuns();
  const results=[];
  for(const runInfo of runs){
    const scope=store.scopeForRun(runInfo.task,runInfo.run?.epoch);
    const hasEvents=scope?store.q('SELECT COUNT(*) AS n FROM topo_events WHERE scope=?',scope.id).n>0:false;
    if(!rebuild&&scope&&hasEvents){
      const structured=analysis.taskStructuredState(runInfo.task,runInfo.run.epoch);
      if(structured){
        store.syncStructuredState({
          task:runInfo.task,
          owner:runInfo.owner,
          epoch:runInfo.run.epoch,
          targets:runInfo.run.targets??[],
          state:runInfo.run.state??'running',
          structured
        });
      }
      results.push({task:runInfo.task,scope:scope.id,backfilled:false,synced:true});
      continue;
    }
    results.push(backfillTask({store,analysis,task:runInfo.task,sessionsBase,rebuild}));
  }
  return results;
}
