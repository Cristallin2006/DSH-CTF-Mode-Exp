/** Deterministic Episode folding & cross-graph bridge summarization (no LLM calls). */
import {translateStepLabel} from './translate.mjs';

const PHASE_LABELS={
  triage:'盘点与解包',
  static:'静态结构分析',
  network:'目标服务交互',
  solve:'建模与脚本求解',
  verify:'验证与产物整理',
  explore:'命令探索'
};

function classifyAttempt(attempt,touchedTargets){
  const label=String(attempt.label??'').toLowerCase();
  const tool=String(attempt.attrs?.tool_name??'').toLowerCase();
  const kinds=new Set(touchedTargets.map(t=>t.kind));

  if(kinds.has('web.endpoint')||kinds.has('net.service')||tool==='web_fetch'||/\b(?:curl|http|request|login|endpoint|remote|socket)\b/.test(label)){
    return 'network';
  }
  if(/\b(?:verify|round-trip|cross-validate|deliverable|report\.md|analysis\.md|transcript|final verification)\b/.test(label)){
    return 'verify';
  }
  if((tool==='write'||tool==='edit')&&/\.(?:md|txt)$/i.test(label)){
    return 'verify';
  }
  if((tool==='write'||tool==='edit')||/\b(?:implement|solver|recover|invert|brute|weights|formula|model|exploit|payload)\b/.test(label)){
    return 'solve';
  }
  if(tool==='read'||tool==='glob'||tool==='grep'||kinds.has('rev.function')||kinds.has('artifact.member')||/\b(?:disassemble|decompile|symbol|readelf|objdump|nm|strings|xref|call graph|xml|worksheet|header|init)\b/.test(label)){
    return 'static';
  }
  if(kinds.has('artifact.file')||kinds.has('rev.binary')||/\b(?:metadata|hash|sha256|zip|archive|extract|unpack|list workspace|identify sample|triage)\b/.test(label)){
    return 'triage';
  }
  return 'explore';
}

export function summarizeCrossGraph(allNodes,allEdges){
  const nodeByKey=new Map(allNodes.map(n=>[n.key,n]));
  const touchesByTarget=new Map();
  const targetsByAttempt=new Map();

  for(const edge of allEdges){
    if(edge.kind!=='OBSERVED')continue;
    const attempt=nodeByKey.get(edge.src);
    const target=nodeByKey.get(edge.dst);
    if(!attempt||!target||attempt.kind!=='attempt')continue;
    const isErr=!!attempt.attrs?.is_error;

    if(!targetsByAttempt.has(attempt.key))targetsByAttempt.set(attempt.key,[]);
    targetsByAttempt.get(attempt.key).push({key:target.key,kind:target.kind,label:target.label});

    let entry=touchesByTarget.get(target.key);
    if(!entry){
      entry={count:0,errorCount:0,lastAt:0,attemptKeys:[],sampleAttempts:[]};
      touchesByTarget.set(target.key,entry);
    }
    entry.count++;
    if(isErr)entry.errorCount++;
    entry.lastAt=Math.max(entry.lastAt,Number(attempt.last_seen??attempt.first_seen??0));
    entry.attemptKeys.push(attempt.key);
    if(entry.sampleAttempts.length<5)entry.sampleAttempts.push({key:attempt.key,label:attempt.label,label_zh:translateStepLabel(attempt.label),is_error:isErr});
  }

  return {touchesByTarget,targetsByAttempt};
}

export function buildEpisodeGraph(allNodes,allEdges){
  const {targetsByAttempt}=summarizeCrossGraph(allNodes,allEdges);
  const intents=allNodes.filter(n=>n.kind==='intent').sort((a,b)=>(a.first_seen-b.first_seen)||a.key.localeCompare(b.key));
  const attempts=allNodes.filter(n=>n.kind==='attempt').sort((a,b)=>(a.first_seen-b.first_seen)||a.key.localeCompare(b.key));
  const findings=allNodes.filter(n=>n.kind==='finding').sort((a,b)=>(a.first_seen-b.first_seen)||a.key.localeCompare(b.key));
  const obsByAttempt=new Map();
  const nodeByKey=new Map(allNodes.map(n=>[n.key,n]));
  for(const e of allEdges){
    if(e.kind==='YIELDS'&&nodeByKey.has(e.dst))obsByAttempt.set(e.src,nodeByKey.get(e.dst));
  }

  const epNodes=[],epEdges=[];
  for(const intent of intents){
    epNodes.push({
      key:intent.key,
      kind:'intent',
      label:intent.label,
      label_zh:translateStepLabel(intent.label),
      origin:intent.origin,
      review_state:intent.review_state,
      attrs:intent.attrs,
      evidence_refs:intent.evidence_refs,
      first_seen:intent.first_seen,
      last_seen:intent.last_seen
    });
  }

  const groups=[];
  for(let idx=0;idx<attempts.length;idx++){
    const att=attempts[idx];
    const obs=obsByAttempt.get(att.key);
    const isErr=!!(obs?.attrs?.is_error??att.attrs?.is_error);
    const touched=targetsByAttempt.get(att.key)??[];
    const rawPhase=classifyAttempt(att,touched);
    const workId=att.attrs?.work_id??intents[0]?.attrs?.work_id??'default';
    const prev=groups.at(-1);
    const phase=(rawPhase==='explore'&&prev&&prev.workId===workId&&!isErr&&!prev.isError)?prev.phase:rawPhase;
    if(prev&&prev.workId===workId&&prev.phase===phase&&prev.isError===isErr&&prev.items.length<8){
      prev.items.push({att,obs,touched,step:idx+1});
      prev.last_seen=Math.max(prev.last_seen,att.last_seen??att.first_seen??0);
    }else{
      groups.push({
        workId,
        phase,
        isError:isErr,
        first_seen:att.first_seen??0,
        last_seen:att.last_seen??att.first_seen??0,
        items:[{att,obs,touched,step:idx+1}]
      });
    }
  }

  let prevMainByWork=new Map();
  groups.forEach((g,gIdx)=>{
    const num=String(gIdx+1).padStart(2,'0');
    const key=`episode:${num}`;
    const kind=g.isError?'tried_miss':'episode';
    const count=g.items.length;
    const stepStart=g.items[0].step,stepEnd=g.items.at(-1).step;
    const phaseTitle=PHASE_LABELS[g.phase]??PHASE_LABELS.explore;
    const singleLabel=count===1?String(g.items[0].att.label??phaseTitle).slice(0,38):null;
    const singleLabelZh=count===1?translateStepLabel(String(g.items[0].att.label??phaseTitle)).slice(0,38):null;
    const label=g.isError
      ?`${num} 失败/受阻 · ${singleLabel??phaseTitle}${count>1?` (×${count})`:''}`
      :`${num} ${singleLabel??phaseTitle}${count>1?` (×${count})`:''}`;
    const label_zh=g.isError
      ?`${num} 失败/受阻 · ${singleLabelZh??phaseTitle}${count>1?` (×${count})`:''}`
      :`${num} ${singleLabelZh??phaseTitle}${count>1?` (×${count})`:''}`;

    const touchMap=new Map();
    const evidenceSet=new Set();
    for(const item of g.items){
      for(const ref of item.att.evidence_refs??[])evidenceSet.add(ref);
      for(const t of item.touched)if(!touchMap.has(t.key))touchMap.set(t.key,t);
    }

    epNodes.push({
      key,
      kind,
      label,
      label_zh,
      origin:'observed',
      review_state:'unreviewed',
      stale:false,
      conflict:false,
      first_seen:g.first_seen,
      last_seen:g.last_seen,
      evidence_refs:[...evidenceSet].slice(0,16),
      attrs:{
        phase:g.phase,
        phase_title:phaseTitle,
        step_range:stepStart===stepEnd?`#${stepStart}`:`#${stepStart}-#${stepEnd}`,
        attempt_count:count,
        is_error:g.isError,
        attempt_keys:g.items.map(i=>i.att.key),
        sample_actions:g.items.slice(0,6).map(i=>`#${i.step} ${i.att.label}`),
        sample_actions_zh:g.items.slice(0,6).map(i=>`#${i.step} ${translateStepLabel(i.att.label)}`),
        target_touches:[...touchMap.values()].slice(0,12)
      }
    });

    const intentKey=intents.find(i=>i.attrs?.work_id===g.workId)?.key??intents[0]?.key??null;
    const prevMain=prevMainByWork.get(g.workId);
    if(!prevMain){
      if(intentKey)epEdges.push({key:`ep-edge:${intentKey}>SPAWNS>${key}`,kind:'SPAWNS',src:intentKey,dst:key});
      if(!g.isError)prevMainByWork.set(g.workId,key);
      else if(intentKey)prevMainByWork.set(g.workId,intentKey);
    }else if(g.isError){
      epEdges.push({key:`ep-edge:${prevMain}>TRIED_MISS>${key}`,kind:'TRIED_MISS',src:prevMain,dst:key});
    }else{
      epEdges.push({key:`ep-edge:${prevMain}>NEXT>${key}`,kind:'NEXT',src:prevMain,dst:key});
      prevMainByWork.set(g.workId,key);
    }
  });

  const tailKey=[...prevMainByWork.values()].at(-1)??intents.at(-1)?.key??null;
  for(const finding of findings){
    epNodes.push(finding);
    if(tailKey){
      epEdges.push({key:`ep-edge:${tailKey}>YIELDS>${finding.key}`,kind:'YIELDS',src:tailKey,dst:finding.key});
    }
  }
  for(const e of allEdges){
    if(e.kind==='SUPPORTS'&&findings.some(f=>f.key===e.src)&&findings.some(f=>f.key===e.dst)){
      epEdges.push({key:e.key,kind:e.kind,src:e.src,dst:e.dst});
    }
  }

  return {nodes:epNodes,edges:epEdges};
}
