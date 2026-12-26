import {dshImport} from '../native-deps.mjs';
import {CtfMode,isMain} from './core.mjs';
import {searchMethods} from './method-library.mjs';
import {skillBundleLimitBytes,formatKib} from '../analysis-orchestration/limits.mjs';
export const name='ctf-mode';
export const inject=['tools','skills','systemPrompt'];
export async function apply(ctx,config={}){
  if(config.enabled!==true)return;
  const {renderSkillContent}=await dshImport('@deepseek-ai/dsh-skill');
  const {createUserMessage}=await dshImport('@deepseek-ai/dsh-llm');
  const invoke=async(name,agent)=>{
    const tool=ctx.tools.get(name,agent);if(!tool)throw Error('CTF runtime prerequisite missing: '+name);
    return JSON.parse(await tool.execute({action:'health'},{agent}));
  };
  const mode=new CtfMode(ctx,{renderSkillContent,createUserMessage,mode:config.mode??'auto',presetId:config.presetId??'ctf',receiptRoot:config.receiptRoot??null,defaultPreference:()=>ctx.get('ctfUi')?.controller?.defaultPreference?.()??'auto',
    health:agent=>invoke('analysis_session',agent),orchestrationHealth:agent=>invoke('dsh_orchestration',agent)});
  if(config.presetId)ctx.inject(['ctfUi'],scope=>scope.effect(()=>scope.get('ctfUi').controller.register(mode,config.presetId),'ctf-mode: UI route controller'));
  ctx.on('agent/pre-step',async({agent,signal},next)=>mode.enterStep(agent,await next(),signal));
  ctx.on('tools/pre-execute',async(exec,next)=>(await mode.preTool(exec))??next());
  ctx.on('agent/disposed',({agent})=>mode.forget(agent));
  ctx.effect(()=>()=>mode.close(),'ctf-mode: release session-local routes');
  const string={type:'string'},strings={type:'array',items:string};
  const tool={name:'dsh_ctf',description:'CTF preset status and explicit route selection. select mode=solo|orchestrated|supervised, task-specific reason, skill_plan={required:[{name,reason,references?:[]}]} or {required:[],none_reason}. dsh_ctf select loads skill_plan into the main session ('+formatKib(skillBundleLimitBytes())+' specialist cap; DSH_SKILL_BUNDLE_LIMIT_BYTES). In supervised mode the host already auto-loads ctf-mode, analysis-session, analysis-orchestration and ctf-supervisor into the main supervisor: pass skill_plan={required:[],none_reason:"Supervisor coordinates; specialist skills load on Solver"} (or 1-2 narrow triage skills) when challenges/domains are untriaged, and pass the non-empty Solver skill_plan with references/*.md later to dsh_orchestration add after method_lookup. Host loads complete selected bodies before the next model step. Does not start workers, change permissions or cancel existing work.',
    parameters:{type:'object',properties:{action:{enum:['status','select']},mode:{enum:['solo','orchestrated','supervised']},reason:string,
      skill_plan:{type:'object',properties:{required:{type:'array',maxItems:8,items:{type:'object',properties:{name:string,reason:string,references:strings},required:['name','reason'],additionalProperties:false}},none_reason:string},required:['required'],additionalProperties:false}},required:['action'],additionalProperties:false},
    output:{schema:{type:'string'},render(_args,value){return [{type:'text',text:value}];}},
    async execute(args,exec){
      if(!isMain(exec?.agent))throw Error('CTF route tool is for the main session');
      if(args.action==='status')return JSON.stringify(mode.status(exec.agent));
      if(args.action!=='select')throw Error('Unknown CTF action');
      return JSON.stringify(await mode.select(exec.agent,{...args,signal:exec.signal,validate:true}));
    }};
  ctx.effect(()=>ctx.tools.register(tool),'ctf-mode: explicit mode selection');
  const lookup={name:'method_lookup',description:'Search the experimental CTF method catalog by current observations and optional tags/skills. Returns ranked method cards with skill/reference paths, injectable (true only for references/*.md), why they matched, summaries, headings and catalog_hash (auto-reloaded when method-index.json changes on disk). By default each call atomically replaces the session lookup receipt; set merge_prior=true within the same route revision to union injectable hits across 2-3 multi-domain queries. Pass only injectable skill/reference pairs covered by the active receipt to the Solver skill_plan. Root-level method files cannot be injected; adjust observations or skills and search again when no injectable result matches. It does not read the private WP case ledger, run target tools, start workers, or grant permissions.',
    parameters:{type:'object',properties:{observations:string,tags:strings,skills:strings,limit:{type:'integer',minimum:1,maximum:12},merge_prior:{type:'boolean'}},required:['observations'],additionalProperties:false},
    output:{schema:{type:'string'},render(_args,value){return [{type:'text',text:value}];}},
    async execute(args,exec){
      const result=searchMethods(args);
      if(isMain(exec?.agent))mode.recordMethodLookup(exec.agent,result,{mergePrior:args.merge_prior===true});
      return JSON.stringify(result);
    }};
  ctx.effect(()=>ctx.tools.register(lookup),'ctf-mode: method catalog lookup');
}
