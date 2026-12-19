#!/usr/bin/env node
/** Local replay evaluator: old solving sessions -> topology store stability/accuracy checks. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {TopologyStore} from '../plugins/ctf-topology/store.mjs';
import {DomainAdapters} from '../plugins/ctf-topology/adapters.mjs';
import {AnalysisReader} from '../plugins/ctf-topology/analysis.mjs';
import {targetHintsFromJson,mergeHints} from '../plugins/ctf-topology/hints.mjs';
import {actionSummary} from '../plugins/ctf-topology/labels.mjs';

const excludedTools=new Set(['dsh_ctf','analysis_session','skill','method_lookup','dsh_memory_read','dsh_memory_write','dsh_handoff','dsh_knowledge','dsh_orchestration','dsh_target_map','dsh_ctf_topology','dsh_solver_feedback','dsh_solver_memory','get_goal','create_goal','ask_user_question','present','office_render','web_search']);
const baseDefault='/root/.dsh/sessions';

function argsParser(argv){
  const out={base:baseDefault,analysisRoot:null,sessions:[],expect:null,json:false};
  for(let i=0;i<argv.length;i++){
    const arg=argv[i];
    if(arg==='--base')out.base=argv[++i];
    else if(arg==='--analysis-root')out.analysisRoot=argv[++i];
    else if(arg==='--expect')out.expect=argv[++i];
    else if(arg==='--json')out.json=true;
    else if(arg.startsWith('--'))throw Error('Unknown option '+arg);
    else out.sessions.push(arg);
  }
  if(!out.sessions.length)throw Error('Pass one or more session IDs or session log paths');
  return out;
}
function findSession(input,base){
  if(fs.existsSync(input)&&fs.statSync(input).isFile())return path.resolve(input);
  const projects=fs.readdirSync(base,{withFileTypes:true}).filter(entry=>entry.isDirectory());
  const candidates=[input,input.startsWith('session-')?input.slice(8):`session-${input}`];
  for(const project of projects){
    for(const cand of candidates){
      const dir=path.join(base,project.name,cand);
      if(!fs.existsSync(dir))continue;
      for(const name of ['session.v4.jsonl.zstd','session.v4.jsonl','session.v3.jsonl.zstd','session.v3.jsonl']){
        const file=path.join(dir,name);if(fs.existsSync(file))return file;
      }
    }
  }
  throw Error('Session not found: '+input);
}
function readEvents(file){
  const buffer=fs.readFileSync(file);let text;
  try{text=zlib.zstdDecompressSync(buffer).toString('utf8');}catch{text=buffer.toString('utf8');}
  const events=[];for(const line of text.split('\n')){if(!line.trim())continue;try{events.push(JSON.parse(line));}catch{}}
  return events;
}
function collectContent(value,out){
  if(!Array.isArray(value))return;
  for(const block of value){
    if(block?.type==='text'&&typeof block.text==='string')out.text.push(block.text);
    if(block?.isError===true)out.isError=true;
    if(Array.isArray(block?.content))collectContent(block.content,out);
  }
}
function contentText(value){
  const out={text:[],isError:false};collectContent(value,out);return out.text.join('\n');
}
function contentError(value){
  const out={text:[],isError:false};collectContent(value,out);return out.isError;
}
function parseSession(file){
  const events=readEvents(file);
  const header=events.find(event=>event.type==='session');
  const titles=events.filter(event=>event.type==='session/title').map(event=>event.data?.title).filter(Boolean);
  const calls=new Map(),results=new Map();
  for(const event of events){
    if(event.type==='tool/call'){
      let args={};
      try{args=JSON.parse(event.data.arguments??'{}');}catch{args={raw:event.data.arguments};}
      calls.set(event.data.callId,{callId:event.data.callId,name:event.data.name,args,seq:event.seq});
    }else if(event.type==='tool/result'){
      const data=event.data??{},message=data.message??data;
      const callId=message?.source?.callId??message?.toolCallId??data.callId;
      if(!callId)continue;
      const content=message?.content??data.content;
      results.set(callId,{text:contentText(content),isError:message?.isError===true||data.isError===true||contentError(content),seq:event.seq});
    }
  }
  let hints={origins:[],hosts:[],hostnames:[],files:[],workspaces:[],services:[]};
  for(const call of calls.values())if(call.name==='analysis_session'&&call.args?.options?.data)hints=mergeHints(hints,targetHintsFromJson(call.args.options.data));
  return {events,header,titles,calls,results,hints};
}
function replayGraph(session,extraHints,structured=null){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'dsh-topology-replay-'));
  const store=new TopologyStore(root);
  const adapters=new DomainAdapters({allowDisk:true});
  const solverSession='replay-solver-'+session.header?.id,owner='replay-main-'+session.header?.id,task='replay-task-'+session.header?.id,epoch='replay-epoch-'+session.header?.id;
  const work={id:'replay-work',key:'replay',role:'solver',assignment_kind:'primary',state:'running',child:solverSession};
  const hints=mergeHints(session.hints,extraHints);
  let calls=0,skipped=0,step=0;
  const baseTs=1797600000000;
  for(const call of session.calls.values()){
    if(excludedTools.has(call.name))continue;
    const result=session.results.get(call.callId);if(!result){skipped++;continue;}
    step++;
    const attemptKey=`attempt:${solverSession}:${call.callId}`,evidenceRef=`tool:${solverSession}:${call.callId}`;
    let derived={nodes:[],edges:[]};
    try{derived=adapters.extract({toolName:call.name,args:call.args,resultText:result.text,hints,evidenceRef,attemptKey});}catch{}
    store.recordToolResult({task,owner,epoch,targets:[{id:'replay',generation:1}],work,sessionId:solverSession,callId:call.callId,toolName:call.name,isError:result.isError,derived,actionLabel:actionSummary(call.name,call.args),at:baseTs+step});
    calls++;
  }
  if(structured){
    store.syncStructuredState({task,owner,epoch,targets:[{id:'replay',generation:1}],state:'finished',structured:{...structured,hints,works:[{work}]}});
  }
  const nodes=store.all('SELECT key,kind,label,attrs,origin,review_state,risk,source,evidence_refs,memory_refs,revision FROM topo_nodes ORDER BY key');
  const edges=store.all('SELECT key,kind,src,dst,origin,review_state,risk,source,evidence_refs,memory_refs,revision FROM topo_edges ORDER BY key');
  const events=store.all('SELECT event_id,kind,payload FROM topo_events ORDER BY seq');
  const digest=createHash('sha256').update(JSON.stringify({nodes,edges})).digest('hex');
  const scope=store.all('SELECT id FROM topo_scopes ORDER BY rowid LIMIT 1')[0]?.id;
  const snapshots=scope?{
    target:store.snapshot(scope,{mode:'target',limit:1000}),
    exploration:store.snapshot(scope,{mode:'exploration',limit:1000})
  }:null;
  const labelSamples=snapshots?[...new Set(snapshots.exploration.nodes.filter(row=>row.kind==='attempt').map(row=>row.label))].slice(0,8):[];
  const summary={
    calls,skipped,nodes:nodes.length,edges:edges.length,events:events.length,digest,
    nodeKeys:nodes.map(row=>row.key),edgeKeys:edges.map(row=>row.key),
    nodeKinds:Object.fromEntries([...new Set(nodes.map(row=>row.kind))].sort().map(kind=>[kind,nodes.filter(row=>row.kind===kind).length])),
    edgeKinds:Object.fromEntries([...new Set(edges.map(row=>row.kind))].sort().map(kind=>[kind,edges.filter(row=>row.kind===kind).length])),
    episodesCount:snapshots?.exploration?.episodes?.nodes?.length??0,
    coverage:snapshots?.target?.coverage??[],
    frontierCount:snapshots?.target?.frontier?.length??0,
    labelSamples,
    snapshots:snapshots?{
      target:{selected:snapshots.target.selected,nodes:snapshots.target.nodes.length,truncated:snapshots.target.truncated},
      exploration:{selected:snapshots.exploration.selected,nodes:snapshots.exploration.nodes.length,truncated:snapshots.exploration.truncated}
    }:null
  };
  store.close();fs.rmSync(root,{recursive:true,force:true});
  return summary;
}
function main(argv){
  const opts=argsParser(argv);
  const expectations=opts.expect?JSON.parse(fs.readFileSync(opts.expect,'utf8')):{};
  const analysis=opts.analysisRoot?new AnalysisReader(path.resolve(opts.analysisRoot)):null;
  const sessions=[];
  let ok=true;
  try{
    for(const input of opts.sessions){
      const file=findSession(input,opts.base),session=parseSession(file),id=session.header?.id??path.basename(path.dirname(file));
      const expected=expectations[id]??{};
      let analysisHints=null,structured=null;
      if(analysis){
        const found=analysis.workByChild(id);
        if(found){
          analysisHints=analysis.taskHints(found.task);
          structured=analysis.taskStructuredState(found.task,found.epoch);
        }
      }
      const combinedHints=mergeHints(analysisHints,expected.hints);
      const first=replayGraph(session,combinedHints,structured),second=replayGraph(session,combinedHints,structured);
      const stable=first.digest===second.digest&&first.nodes===second.nodes&&first.edges===second.edges&&first.events===second.events;
      const requiredNodes=expected.requiredNodes??[],requiredEdges=expected.requiredEdges??[],forbiddenNodes=expected.forbiddenNodes??[];
      const missingNodes=requiredNodes.filter(key=>!first.nodeKeys.includes(key));
      const missingEdges=requiredEdges.filter(key=>!first.edgeKeys.includes(key));
      const forbidden=forbiddenNodes.filter(key=>first.nodeKeys.includes(key));
      if(!stable||missingNodes.length||missingEdges.length||forbidden.length)ok=false;
      sessions.push({id,preset:session.header?.agentPreset??null,title:session.titles.at(-1)??'',file,stable,summary:first,accuracy:{requiredNodes:requiredNodes.length,missingNodes,requiredEdges:requiredEdges.length,missingEdges,forbiddenNodes:forbidden},hints:mergeHints(session.hints,combinedHints)});
    }
  }finally{
    analysis?.close();
  }
  const output={ok,sessions};
  console.log(JSON.stringify(output,null,2));
  if(!ok)process.exitCode=1;
}
try{main(process.argv.slice(2));}catch(error){console.error(String(error?.stack??error));process.exit(1);}
