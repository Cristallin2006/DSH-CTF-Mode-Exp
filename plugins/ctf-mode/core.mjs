/** Opt-in main-session CTF admission. Routes are model decisions, not keyword guesses. */
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {skillPlan} from '../analysis-orchestration/materials.mjs';
import {referencePolicy,readMaterial,referencePath} from '../analysis-orchestration/reference-policy.mjs';
import {skillBundleLimitBytes,ctfTotalLimitBytes,formatKib} from '../analysis-orchestration/limits.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
const text=m=>(m?.content??[]).filter(b=>b.type==='text').map(b=>b.text).join('\n');
const delivery=m=>m?.source?.kind==='ctf-mode';
// parentSession records ancestry (including human GUI forks), not execution role.
// Every main fork starts its own route/delivery state; only native subagents opt out.
export const isMain=agent=>!!agent?.session?.header?.id&&agent.session.header.origin!=='subagent';
const coordination=new Set(['dsh_ctf','skill','analysis_session','dsh_memory_read','dsh_memory_write','dsh_handoff','dsh_knowledge','dsh_orchestration','dsh_target_map','dsh_ctf_topology','method_lookup','read_file','Read','read','glob','Glob','grep','Grep','ls','LS','list_directory','read_image','present']);
const dispatch=/^(?:subagent|agent_|task$|workflow$|ralph$)/i;

function atomicWriteJson(file, payload) {
  if (!file) return;
  fs.mkdirSync(path.dirname(file), {recursive: true, mode: 0o700});
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(payload) + '\n', {mode: 0o600});
  fs.renameSync(tmp, file);
}

function latestDeliveredText(agent) {
  const nodes = agent?.session?.surface?.nodes ?? [];
  for (let i = nodes.length - 1; i >= 0; i--) {
    const event = agent.session.eventAt?.(nodes[i]);
    if (event?.type === 'user/message' && delivery(event.data)) {
      return text(event.data);
    }
  }
  return null;
}

export class CtfMode {
  constructor(ctx,{renderSkillContent,createUserMessage,health,orchestrationHealth,mode='auto',defaultPreference=()=>mode,policy=referencePolicy,read=readMaterial,presetId='ctf',receiptRoot=null}={}){
    if(!['auto','solo','orchestrated','supervised'].includes(mode))throw Error('CTF mode must be auto, solo, orchestrated or supervised');
    this.ctx=ctx;this.render=renderSkillContent;this.createUserMessage=createUserMessage;this.health=health;this.orchestrationHealth=orchestrationHealth;this.presetId=presetId;
    this.mode=mode;this.defaultPreference=defaultPreference;this.policy=policy;this.read=read;this.receiptRoot=receiptRoot;this.sessions=new Map();
  }
  receiptPath(agent){if(!this.receiptRoot)return null;return path.join(this.receiptRoot,'method-receipts',encodeURIComponent(agent.session.header.id)+'.json');}
  routeReceiptPath(agent){if(!this.receiptRoot)return null;return path.join(this.receiptRoot,'route-receipts',encodeURIComponent(agent.session.header.id)+'.json');}
  saveReceipt(agent,receipt){atomicWriteJson(this.receiptPath(agent),receipt);}
  saveRouteReceipt(agent,s){
    const file=this.routeReceiptPath(agent);
    if(!file)return;
    const delivered=s.prepared?.state==='delivered'&&typeof s.prepared?.text==='string';
    atomicWriteJson(file,{
      session_id:agent.session.header.id,
      preset:this.presetId,
      mode:s.mode,
      preference:s.preference,
      reason:s.reason,
      plan:s.plan,
      revision:s.revision,
      verified:s.verified,
      delivered_sha256:delivered?hash(s.prepared.text):null,
      materials:s.prepared?.materials??[],
      updated_at:Date.now(),
    });
  }
  loadPersistedState(agent){
    const base={mode:null,preference:this.mode==='auto'?this.defaultPreference():this.mode,reason:null,plan:null,revision:0,verified:null,prepared:null,error:null,methodLookupCalled:false,methodRefs:new Set(),lookupReceipt:null};
    const routeFile=this.routeReceiptPath(agent);
    if(!routeFile||!fs.existsSync(routeFile))return base;
    try{
      const saved=JSON.parse(fs.readFileSync(routeFile,'utf8'));
      const id=agent.session.header.id;
      if(!saved||saved.session_id!==id||saved.preset&&saved.preset!==this.presetId)return base;
      if(saved.mode!==null&&!['solo','orchestrated','supervised'].includes(saved.mode))return base;
      if(this.mode!=='auto'&&saved.mode!==null&&saved.mode!==this.mode)return base;
      if(!Number.isSafeInteger(saved.revision)||saved.revision<0)return base;
      const plan=saved.plan?skillPlan(saved.plan):null;
      const restored={
        ...base,
        mode:saved.mode,
        preference:this.mode==='auto'&&['auto','solo','orchestrated','supervised'].includes(saved.preference)?saved.preference:base.preference,
        reason:typeof saved.reason==='string'?saved.reason:null,
        plan,
        revision:saved.revision,
      };
      if(saved.verified===saved.revision&&typeof saved.delivered_sha256==='string'){
        const surfaceText=latestDeliveredText(agent);
        if(surfaceText&&hash(surfaceText)===saved.delivered_sha256){
          restored.verified=saved.revision;
          restored.prepared={state:'delivered',text:surfaceText,materials:Array.isArray(saved.materials)?saved.materials:[],revision:saved.revision};
        }
      }
      const lookupFile=this.receiptPath(agent);
      if(lookupFile&&fs.existsSync(lookupFile)){
        const receipt=JSON.parse(fs.readFileSync(lookupFile,'utf8'));
        if(receipt&&receipt.session_id===id&&receipt.route_revision===restored.revision&&Array.isArray(receipt.refs)){
          const validRefs=receipt.refs.filter(r=>typeof r==='string'&&r.includes(':')&&referencePath(r.slice(r.indexOf(':')+1)));
          restored.methodLookupCalled=true;
          restored.methodRefs=new Set(validRefs);
          restored.lookupReceipt={...receipt,refs:validRefs};
        }
      }
      return restored;
    }catch{
      return base;
    }
  }
  state(agent){
    if(!isMain(agent))throw Error('CTF route selection belongs to the main session');
    const id=agent.session.header.id;
    if(!this.sessions.has(id))this.sessions.set(id,this.loadPersistedState(agent));
    return this.sessions.get(id);
  }
  status(agent){
    const s=this.state(agent);
    return {preset:this.presetId,preference:s.preference,locked_mode:this.mode==='auto'?null:this.mode,mode:s.mode??'selection_required',reason:s.reason,revision:s.revision,
      delivery:s.prepared?.state??'pending',verified:s.verified===s.revision&&s.prepared?.state==='delivered',
      skills:s.prepared?.materials??[],error:s.error,authority:'delivery is not understanding, tool permission or target acceptance'};
  }
  async checkHooks(agent){
    const health=await this.health(agent);
    if(health?.ok!==true||health.hook_session?.session_id!==agent.session.header.id||health.hook_session?.ready!==true)
      throw Error('This session has no successful startup/current hook receipt; check analysis_session health and the CTF profile');
    return health;
  }
  async select(agent,input){
    const s=this.state(agent),revision=s.revision;
    if(input?.expected_revision!==undefined&&input.expected_revision!==revision)throw Error('CTF state changed; refresh and retry');
    if(!input||!['solo','orchestrated','supervised'].includes(input.mode)||typeof input.reason!=='string'||!input.reason.trim()||input.reason.length>2000)
      throw Error('Select solo, orchestrated or supervised and give a task-specific reason');
    if(this.mode!=='auto'&&input.mode!==this.mode)throw Error('This profile pins '+this.mode+'; use an auto preset or change the explicit profile preference');
    const plan=skillPlan(input.skill_plan);
    await this.checkHooks(agent);
    const orchestration=await this.orchestrationHealth(agent);
    if(['orchestrated','supervised'].includes(input.mode)&&orchestration?.ok!==true)throw Error('Orchestration runtime unavailable; no dispatch was started');
    if(input.mode==='solo'&&orchestration?.current_run)throw Error('Disable/drain the existing orchestration run before selecting solo; CTF mode never cancels work implicitly');
    if(s.revision!==revision)throw Error('CTF state changed; refresh and retry');
    input.signal?.throwIfAborted();
    let prepared=null;
    if(input.validate){
      const candidate=await this.assemble(agent,{...s,mode:input.mode,reason:input.reason,plan},revision+1,input.signal);
      if(s.revision!==revision)throw Error('CTF state changed; refresh and retry');
      input.signal?.throwIfAborted();
      prepared={state:'prepared',...candidate};
    }
    s.mode=input.mode;s.reason=input.reason;s.plan=plan;s.revision++;s.verified=null;s.prepared=prepared;s.error=null;s.methodLookupCalled=false;s.methodRefs=new Set();s.lookupReceipt=null;
    this.saveRouteReceipt(agent,s);
    return this.status(agent);
  }
  setPreference(agent,preference,expectedRevision){
    const s=this.state(agent);
    if(!['auto','solo','orchestrated','supervised'].includes(preference))throw Error('Invalid CTF preference');
    if(s.revision!==expectedRevision)throw Error('CTF state changed; refresh and retry');
    if(this.mode!=='auto'&&preference!==this.mode)throw Error('This profile pins '+this.mode);
    s.preference=preference;s.revision++;s.verified=null;s.prepared=null;
    this.saveRouteReceipt(agent,s);
    return this.status(agent);
  }
  async assemble(agent,s,revision,signal){
    await this.checkHooks(agent);signal?.throwIfAborted();
    if(!this.ctx.skills||typeof this.render!=='function'||!this.ctx.tools.get('skill',agent)||!this.ctx.tools.get('dsh_ctf',agent))
      throw Error('CTF preset needs the native scoped skill loader and route tool');
    const baseNames=new Set(['ctf-mode','analysis-session']);
    const required=[{name:'ctf-mode',reason:'CTF routing and evidence boundaries',references:[]},
                    {name:'analysis-session',reason:'Hook/state interface and evidence continuity',references:[]}];
    if(['orchestrated','supervised'].includes(s.mode)){required.push({name:'analysis-orchestration',reason:'Selected coordinator role',references:[]});baseNames.add('analysis-orchestration');}
    if(s.mode==='supervised'){required.push({name:'ctf-supervisor',reason:'Supervisor role and host-enforced skill loading',references:[]});baseNames.add('ctf-supervisor');}
    for(const item of s.plan?.required??[]){
      const prior=required.find(p=>p.name===item.name);
      if(prior)prior.references=[...new Set([...prior.references,...item.references])];else required.push(item);
    }
    const lookup={cwd:agent.session.header.cwd,scope:agent,signal};
    const catalog=await this.ctx.skills.list(lookup),blocks=[],materials=[];let specialistBytes=0;
    const specialistLimit=skillBundleLimitBytes(),totalLimit=ctfTotalLimitBytes();
    for(const request of required){
      signal?.throwIfAborted();
      if(!catalog.find(v=>v.name===request.name)?.invocation?.modelInvocable)throw Error('Required CTF skill unavailable: '+request.name);
      const skill=await this.ctx.skills.get(request.name,lookup);
      if(skill?.name!==request.name||!skill.invocation?.modelInvocable||typeof skill.content!=='string')throw Error('Required CTF skill unavailable: '+request.name);
      const body=this.render(skill);blocks.push(body);
      const isBase=baseNames.has(request.name);
      if(!isBase)specialistBytes+=Buffer.byteLength(body);
      const resolved=await this.policy(skill,request.references),metadata={name:request.name,body_sha256:hash(skill.content),references:[]};
      for(const reference of resolved.references){
        const data=await this.read(skill.resourceBase.path,reference);
        blocks.push('[Required reference '+request.name+'/'+reference+']\n'+data.content);
        if(!isBase||request.references.includes(reference))specialistBytes+=data.bytes;
        metadata.references.push({path:reference,sha256:data.sha256});
      }
      materials.push(metadata);
      if(specialistBytes>specialistLimit)throw Error('CTF material bundle exceeds '+formatKib(specialistLimit)+' ('+specialistBytes+' B > '+specialistLimit+' B; DSH_SKILL_BUNDLE_LIMIT_BYTES); narrow specialist selection (in supervised mode use skill_plan={required:[],none_reason:"..."} or 1-2 triage skills in dsh_ctf select, and assign specialist skills to the Solver in dsh_orchestration add)');
    }
    const routing={preference:s.preference,locked_mode:this.mode==='auto'?null:this.mode,mode:s.mode??'selection_required',reason:s.reason,revision,none_reason:s.plan?.none_reason??null};
    const bundle='[DSH CTF preset '+hash(JSON.stringify({routing,materials}))+']\n'+
      'Host-loaded complete skill bodies and required references; current user constraints and native tool permissions remain authoritative. Delivery does not prove understanding. Select a route with dsh_ctf before execution.\n'+JSON.stringify(routing)+'\n\n'+blocks.join('\n\n');
    if(Buffer.byteLength(bundle)>totalLimit)throw Error('CTF material bundle exceeds '+formatKib(specialistLimit)+' specialist / '+formatKib(totalLimit)+' total cap (DSH_CTF_TOTAL_LIMIT_BYTES); narrow specialist selection');
    return {text:bundle,materials,revision};
  }
  async prepare(agent,signal){
    const s=this.state(agent),revision=s.revision;
    s.verified=null;
    try{
      const candidate=await this.assemble(agent,s,revision,signal);
      signal?.throwIfAborted();
      if(s.revision!==revision)throw Error('CTF selection changed during assembly; assemble the current revision');
      s.prepared={state:'prepared',...candidate};s.error=null;
    }catch(error){
      signal?.throwIfAborted();
      s.prepared={state:'blocked',revision};s.error=String(error.message).slice(0,500);
      this.ctx.logger?.warn?.('[CTF preset blocked] '+s.error);
    }
  }
  async enterStep(agent,decision,signal){
    if(!isMain(agent)||decision.kind==='reject')return decision;
    signal?.throwIfAborted();
    const s=this.state(agent);
    if(!s.prepared||s.prepared.revision!==s.revision||s.prepared.state==='blocked')await this.prepare(agent,signal);
    signal?.throwIfAborted();
    const p=s.prepared;
    if(!p?.text||p.revision!==s.revision||p.state==='blocked'){
      s.verified=null;s.error=s.error??'Complete CTF materials are not visible in current runtime context';
      // Surface admission failures as turn errors, instead of silently rejecting
      // the claimed user message before the first model request.
      throw Error('[CTF preset blocked] '+s.error);
    }
    const messages=[...(decision.messages??[])];
    let latest=messages.filter(delivery).at(-1);
    if(!latest){
      const latestText=latestDeliveredText(agent);
      if(latestText!==null)latest={content:[{type:'text',text:latestText}],source:{kind:'ctf-mode'}};
    }
    // The loop commits this identified, immutable user message with the step.
    // Only the latest surviving delivery counts: route A -> B -> A must
    // re-deliver A even when an older matching bundle remains in history.
    if(!latest||text(latest)!==p.text){
      messages.push(this.createUserMessage({content:[{type:'text',text:p.text}],source:{kind:'ctf-mode'}}));
    }
    const changedState=p.state!=='delivered'||s.verified!==s.revision;
    p.state='delivered';s.verified=s.revision;
    if(changedState&&s.mode)this.saveRouteReceipt(agent,s);
    return {...decision,messages};
  }
  async supervisionGate(exec){
    if(exec.name!=='dsh_orchestration')return null;
    let args=exec.arguments??{};
    if(typeof args==='string'){try{args=JSON.parse(args);}catch{return {kind:'deny',reason:'Malformed orchestration arguments'};}}
    if(!args||typeof args!=='object')return {kind:'deny',reason:'Malformed orchestration arguments'};
    const options=args.options&&typeof args.options==='object'?args.options:{};
    if(args.action==='enable'){
      if(options.max_parallel!==1)return {kind:'deny',reason:'Supervised mode requires dsh_orchestration enable with options.max_parallel=1'};
      return null;
    }
    if(args.action==='add'){
      if(options.role==='observer')return {kind:'deny',reason:'Supervised mode permits one primary Solver, not an observer'};
      const denied=this.skillPlanGate(exec,options.skill_plan,'the primary Solver');
      if(denied)return denied;
      let health;
      try{health=await this.orchestrationHealth(exec.agent);}catch(error){return {kind:'deny',reason:'Orchestration health unavailable: '+String(error.message).slice(0,200)};}
      if(health?.current_run?.unsettled)return {kind:'deny',reason:'A primary Solver is still running; steer or follow up it instead of adding another'};
      if(health?.current_run?.primary_unreviewed)return {kind:'deny',reason:'A primary Solver is pending or returned; dispatch, review or follow it up instead of adding another'};
      return null;
    }
    if(args.action==='set_skills')return this.skillPlanGate(exec,options.skill_plan,'set_skills');
    if(args.action==='followup'&&options.skill_plan!==undefined)return this.skillPlanGate(exec,options.skill_plan,'followup');
    return null;
  }
  skillPlanGate(exec,plan,label){
    const required=Array.isArray(plan?.required)?plan.required.filter(v=>v&&typeof v.name==='string'&&v.name):[];
    if(!required.length)return {kind:'deny',reason:`Supervised mode requires a non-empty skill_plan.required for ${label}`};
    const declared=required.flatMap(v=>v.references===undefined?[]:Array.isArray(v.references)?v.references:[null]);
    const references=declared.filter(v=>typeof v==='string'&&v.trim());
    if(!references.length)return {kind:'deny',reason:`Supervised mode requires at least one method-card reference for ${label}`};
    if(references.length!==declared.length||references.some(reference=>!referencePath(reference)))
      return {kind:'deny',reason:'Solver skill_plan references must be injectable references/*.md paths; root-level method files cannot be injected'};
    const s=this.state(exec.agent);
    if(!s.methodLookupCalled)return {kind:'deny',reason:'Call method_lookup with current observations before dispatching a new or changed skill_plan'};
    const planned=required.flatMap(v=>Array.isArray(v.references)?v.references.map(reference=>`${v.name}:${reference}`):[]);
    // A method-card reference is an authorization receipt, not a hint.  Do not
    // silently fall back when lookup returned no injectable result, and do not
    // accept a partially grounded plan: every declared reference must be tied
    // to the current (latest or explicitly merged) lookup receipt.
    if(!s.methodRefs.size)
      return {kind:'deny',reason:'Current method_lookup returned no injectable method-card references; adjust observations or skills and call method_lookup again before dispatching'};
    if(!s.lookupReceipt||s.lookupReceipt.route_revision!==s.revision)
      return {kind:'deny',reason:'Current method_lookup receipt does not match the active CTF route revision'};
    const missing=planned.filter(key=>!s.methodRefs.has(key));
    if(missing.length)
      return {kind:'deny',reason:'Every Solver method-card reference must come from the current method_lookup results (missing '+missing.join(', ')+')'};
    return null;
  }
  async preTool(exec){
    if(!isMain(exec.agent))return null;
    if(exec.name==='dsh_ctf'||exec.name==='skill')return null;
    if(['analysis_session','dsh_orchestration'].includes(exec.name)&&['health','schema'].includes(exec.arguments?.action))return null;
    try{await this.checkHooks(exec.agent);}catch(error){return {kind:'deny',reason:String(error.message)};}
    const s=this.state(exec.agent);
    if(!s.mode)return {kind:'deny',reason:this.mode==='supervised'
      ?'CTF route selection required: call dsh_ctf select with mode="supervised", reason and skill_plan (use {required:[],none_reason:"..."} before triage; Solver skills are assigned later in dsh_orchestration add)'
      :'CTF route selection required: call dsh_ctf select with a mode, reason and skill_plan'};
    if(s.verified!==s.revision||s.prepared?.state!=='delivered')return {kind:'deny',reason:'Current CTF skill selection must be host-delivered before execution; wait for the next model step'};
    if(['orchestrated','supervised'].includes(s.mode)&&!coordination.has(exec.name))return {kind:'deny',reason:'CTF coordinator delegates execution through dsh_orchestration; it does not run execution tools directly'};
    if(s.mode==='supervised'){
      const denied=await this.supervisionGate(exec);
      if(denied)return denied;
    }
    if(s.mode==='solo'&&(dispatch.test(exec.name)||exec.name==='dsh_orchestration'&&['enable','resume','dispatch','followup'].includes(exec.arguments?.action)))
      return {kind:'deny',reason:'Select orchestrated mode before dispatching children'};
    return null;
  }
  forget(agent){this.sessions.delete(agent?.session?.header?.id);}
  close(){this.sessions.clear();}
  recordMethodLookup(agent,result,{mergePrior=false}={}){
    if(!isMain(agent))return;
    const s=this.state(agent);
    s.methodLookupCalled=true;
    const freshRefs=new Set();
    for(const match of Array.isArray(result?.matches)?result.matches:[]){
      if(typeof match?.skill==='string'&&referencePath(match?.reference))freshRefs.add(`${match.skill}:${match.reference}`);
    }
    const canMerge=mergePrior===true&&freshRefs.size>0&&s.lookupReceipt?.route_revision===s.revision&&s.methodRefs.size>0;
    const priorQueries=canMerge?(Array.isArray(s.lookupReceipt?.merged_queries)?s.lookupReceipt.merged_queries:[s.lookupReceipt?.query].filter(Boolean)).slice(-2):[];
    s.methodRefs=canMerge?new Set([...[...s.methodRefs].slice(-24),...freshRefs]):freshRefs;
    const query=typeof result?.query==='string'?result.query:null;
    const mergedQueries=canMerge?[...priorQueries,...(query?[query]:[])]:undefined;
    const receipt={
      session_id:agent.session.header.id,
      route_revision:s.revision,
      catalog_hash:typeof result?.catalog_hash==='string'?result.catalog_hash:null,
      query,
      ...(mergedQueries?{merged_queries:mergedQueries}:{}),
      refs:[...s.methodRefs].sort(),
      result_sha256:hash(JSON.stringify(result??{})),
      at:Date.now(),
    };
    s.lookupReceipt=receipt;
    this.saveReceipt(agent,receipt);
  }
}
