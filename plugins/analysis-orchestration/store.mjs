import {skillPlan} from './materials.mjs?revision=0.9.0';
import {randomUUID,createHash} from 'node:crypto';
import fs from 'node:fs';
import {executionPlan,lineage,route} from './planning.mjs?revision=0.9.0';
import {handoff} from './contract.mjs?revision=0.9.0';
import {acquireStatePool} from '../state-pool.mjs';

export const hash=v=>createHash('sha256').update(v).digest('hex');
export const identity=(pid=process.pid)=>{try{return fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim()+':'+fs.readFileSync('/proc/'+pid+'/stat','utf8').split(') ').at(-1).split(' ')[19];}catch{return null;}};
export const text=(v,n,max=12000)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('Invalid '+n);return v;};
export const integer=(v,min,max,n)=>{if(!Number.isInteger(v)||v<min||v>max)throw Error('Invalid '+n);return v;};
export const live=new Set(['launching','running','stopping','cleanup_unknown']);

export class Store {
  constructor(root){
    this.root=fs.realpathSync(root);this.closed=false;this._currentTask=null;
    this.poolHandle=acquireStatePool(this.root);
    this.pool=this.poolHandle.pool;
    for(const name of ['tasks','sessions','targets','mem_owners'])if(!this.pool.hasTable(this.pool.globalDb,name))throw Error('Existing task and memory store required');
    this.registerSchema('orch-base',db=>{
      db.exec(`CREATE TABLE IF NOT EXISTS orch_runs(task TEXT PRIMARY KEY,owner TEXT NOT NULL,host TEXT NOT NULL,pid INTEGER NOT NULL,identity TEXT NOT NULL,data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS orch_work(id TEXT PRIMARY KEY,task TEXT NOT NULL,epoch TEXT NOT NULL,work_key TEXT NOT NULL,data TEXT NOT NULL,UNIQUE(task,epoch,work_key));
        CREATE TABLE IF NOT EXISTS orch_events(seq INTEGER PRIMARY KEY AUTOINCREMENT,task TEXT NOT NULL,epoch TEXT NOT NULL,work TEXT,kind TEXT NOT NULL,data TEXT NOT NULL,at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS orch_objectives(task TEXT NOT NULL,scope TEXT NOT NULL,objective TEXT NOT NULL,work TEXT NOT NULL,PRIMARY KEY(task,scope,objective));
        CREATE TABLE IF NOT EXISTS orch_results(work TEXT NOT NULL,revision INTEGER NOT NULL,body TEXT NOT NULL,sha256 TEXT NOT NULL,PRIMARY KEY(work,revision));
        CREATE INDEX IF NOT EXISTS orch_work_state ON orch_work(task,epoch,json_extract(data,'$.state'));
        CREATE INDEX IF NOT EXISTS orch_work_objective ON orch_work(task,epoch,json_extract(data,'$.objective_ref'));`);
    });
  }
  registerSchema(key,fn){this.pool.registerTaskSchema(key,fn);}
  dbFor(task){return task?this.pool.taskDb(task):this.pool.globalDb;}
  get db(){return this.dbFor(this._currentTask);}
  withTask(task,fn){
    const prev=this._currentTask;
    if(task)this._currentTask=task;
    try{
      const out=fn();
      if(out&&typeof out.then==='function')throw Error('withTask requires synchronous callback');
      return out;
    }finally{this._currentTask=prev;}
  }
  q(sql,...v){return this.db.prepare(sql).get(...v);}
  all(sql,...v){return this.db.prepare(sql).all(...v);}
  sql(sql,...v){return this.db.prepare(sql).run(...v);}
  tx(fn,task=this._currentTask){return this.withTask(task,()=>this.pool.tx(this.db,fn));}
  taskTx(task,fn){return this.tx(fn,task);}
  own(owner,task,running=false){
    return this.withTask(task,()=>{
      const boundTask=this.pool.sessionTask(owner)??this.q('SELECT task FROM sessions WHERE id=?',owner)?.task;
      const hasMemOwner=this.q('SELECT task FROM mem_owners WHERE task=? AND actor=?',task,owner)
        ??(this.db!==this.pool.globalDb&&this.pool.hasTable(this.pool.globalDb,'mem_owners')?this.pool.globalDb.prepare('SELECT task FROM mem_owners WHERE task=? AND actor=?').get(task,owner):null);
      if(boundTask!==task||!hasMemOwner)throw Error('Bind the task and open its memory in this main session first');
      const d=JSON.parse(this.q('SELECT data FROM tasks WHERE id=?',task)?.data??'null');
      if(!d||running&&d.status!=='running')throw Error('Task is not running'+(d?.status?' (current status: '+d.status+')':'')+(d?.status==='complete'?'; reopen it with analysis_session transition status=running and data={reopen:true,summary:"..."} before enabling a new Solver run':''));
      return d;
    });
  }
  targets(task){return this.withTask(task,()=>this.all('SELECT id,MAX(generation) AS generation FROM targets WHERE task=? GROUP BY id ORDER BY id',task));}
  run(task){return this.withTask(task,()=>{const r=this.q('SELECT * FROM orch_runs WHERE task=?',task);return r?{...JSON.parse(r.data),task,owner:r.owner,host:r.host,pid:r.pid,identity:r.identity}:null;});}
  runsForOwner(owner){return this.pool.tasksForOwnerRuns(owner).map(t=>this.run(t)).filter(Boolean);}
  workByChild(childId){
    const routeInfo=this.pool.taskForChild(childId,'orch');
    if(routeInfo?.task){
      return this.withTask(routeInfo.task,()=>{
        const row=this.q("SELECT data FROM orch_work WHERE json_extract(data,'$.child')=? ORDER BY rowid DESC LIMIT 1",childId);
        return row?JSON.parse(row.data):null;
      });
    }
    const row=this.pool.globalDb.prepare("SELECT data FROM orch_work WHERE json_extract(data,'$.child')=? ORDER BY rowid DESC LIMIT 1").get(childId);
    return row?JSON.parse(row.data):null;
  }
  save(r){
    return this.withTask(r.task,()=>{
      const {task,owner,host,pid,identity,...data}=r;
      this.sql('INSERT INTO orch_runs VALUES(?,?,?,?,?,?) ON CONFLICT(task) DO UPDATE SET owner=excluded.owner,host=excluded.host,pid=excluded.pid,identity=excluded.identity,data=excluded.data',task,owner,host,pid,identity,JSON.stringify(data));
      this.pool.updateOrchRunIndex(task,owner,data.state,data.epoch??null,host);
    });
  }
  work(task,id){return this.withTask(task,()=>{const r=this.q('SELECT data FROM orch_work WHERE task=? AND id=?',task,id);if(!r)throw Error('Work unavailable');return JSON.parse(r.data);});}
  works(r){return this.withTask(r.task,()=>this.all('SELECT data FROM orch_work WHERE task=? AND epoch=? ORDER BY rowid',r.task,r.epoch).map(x=>JSON.parse(x.data)));}
  worksInEpoch(task,epoch){return this.withTask(task,()=>this.all('SELECT data FROM orch_work WHERE task=? AND epoch=? ORDER BY rowid',task,epoch).map(x=>JSON.parse(x.data)));}
  counts(r){return this.withTask(r.task,()=>Object.fromEntries(this.all("SELECT json_extract(data,'$.state') AS state,COUNT(*) AS n FROM orch_work WHERE task=? AND epoch=? GROUP BY json_extract(data,'$.state')",r.task,r.epoch).map(x=>[x.state,x.n])));}
  hasStates(r,states){return this.withTask(r.task,()=>!!this.q("SELECT 1 AS yes FROM orch_work WHERE task=? AND epoch=? AND json_extract(data,'$.state') IN (SELECT value FROM json_each(?)) LIMIT 1",r.task,r.epoch,JSON.stringify([...states])));}
  activeWorks(r){return this.withTask(r.task,()=>this.all("SELECT data FROM orch_work WHERE task=? AND epoch=? AND json_extract(data,'$.state') IN ('launching','running','stopping','cleanup_unknown')",r.task,r.epoch).map(x=>JSON.parse(x.data)));}
  pageWorks(r,{offset=0,limit=8,work,objective_ref,states}={}){
    return this.withTask(r.task,()=>{
      if(states!==undefined&&(!Array.isArray(states)||states.length<1||states.length>16||states.some(s=>typeof s!=='string'||s.length>100)))throw Error('Invalid work state filter');
      const clause='task=? AND epoch=? AND (? IS NULL OR id=?) AND (? IS NULL OR json_extract(data,\'$.objective_ref\')=?)'+(states===undefined?'':" AND json_extract(data,'$.state') IN (SELECT value FROM json_each(?))"),args=[r.task,r.epoch,work??null,work??null,objective_ref??null,objective_ref??null,...states===undefined?[]:[JSON.stringify(states)]];
      const order="CASE WHEN json_extract(data,'$.state') IN ('launching','running','stopping','cleanup_unknown') THEN 0 WHEN json_extract(data,'$.state')='pending' THEN 1 WHEN json_extract(data,'$.state') IN ('returned','needs_more_evidence') THEN 2 ELSE 3 END,rowid";
      return {total:this.q('SELECT COUNT(*) AS n FROM orch_work WHERE '+clause,...args).n,items:this.all('SELECT data FROM orch_work WHERE '+clause+' ORDER BY '+order+' LIMIT ? OFFSET ?',...args,limit,offset).map(x=>JSON.parse(x.data))};
    });
  }
  *basisWorks(r){
    const db=this.dbFor(r.task);
    for(const row of db.prepare("SELECT id,json_extract(data,'$.state') AS state,json_extract(data,'$.result_revision') AS result_revision,json_extract(data,'$.review') AS review,json_extract(data,'$.checkpoint.outcome') AS outcome,json_extract(data,'$.checkpoint.evidence_refs') AS refs FROM orch_work WHERE task=? AND epoch=? ORDER BY id").iterate(r.task,r.epoch)){
      const review=row.review?JSON.parse(row.review):null;
      yield {id:row.id,state:row.state,result_revision:row.result_revision??0,review:review?{decision:review.decision,result_revision:review.result_revision??0}:null,feedback:{outcome:row.outcome??null,evidence_refs:[...new Set(JSON.parse(row.refs??'[]'))].sort()}};
    }
  }
  statusDigest(r){
    const db=this.dbFor(r.task);
    const h=createHash('sha256');
    for(const row of db.prepare("SELECT id,json_extract(data,'$.state') AS state,json_extract(data,'$.result_revision') AS result_revision,json_extract(data,'$.checkpoint.revision') AS checkpoint,json_extract(data,'$.preflight') AS preflight,json_extract(data,'$.skill_delivery.state') AS skills,json_extract(data,'$.material_delivery.state') AS materials FROM orch_work WHERE task=? AND epoch=? ORDER BY id").iterate(r.task,r.epoch))h.update(JSON.stringify(row)+'\n');
    return h.digest('hex');
  }
  hasDependents(r,id){return this.withTask(r.task,()=>!!this.q("SELECT 1 FROM orch_work w WHERE task=? AND epoch=? AND w.id<>? AND json_extract(data,'$.state') NOT IN ('retired','cancelled') AND EXISTS(SELECT 1 FROM json_each(w.data,'$.depends_on') WHERE value=?) LIMIT 1",r.task,r.epoch,id,id));}
  saveResult(w,raw){
    return this.withTask(w.task,()=>{
      const revision=Math.max(w.result_revision??0,this.q('SELECT COALESCE(MAX(revision),0) AS n FROM orch_results WHERE work=?',w.id).n)+1,digest=hash(raw);
      this.sql('INSERT INTO orch_results VALUES(?,?,?,?)',w.id,revision,raw,digest);
      w.result_revision=revision;w.result=raw.length>32768?raw.slice(0,32768):raw;
      w.result_external=raw.length>32768;w.result_preview_truncated=w.result_external;w.result_truncated=false;w.result_sha256=digest;
    });
  }
  fullResult(w){
    return this.withTask(w.task,()=>{
      if(!w.result_external)return w;
      const row=this.q('SELECT body,sha256 FROM orch_results WHERE work=? AND revision=?',w.id,w.result_revision);
      if(!row||row.sha256!==w.result_sha256||hash(row.body)!==row.sha256)throw Error('Full result unavailable or changed; inspect original native session');
      return {...w,result:row.body,result_truncated:false,original_source:'Immutable complete received result revision in orch_results; original native child remains available'};
    });
  }
  saveWork(w){
    return this.withTask(w.task,()=>{
      this.sql('INSERT INTO orch_work VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',w.id,w.task,w.epoch,w.key,JSON.stringify(w));
      if(w.child)this.pool.registerChildRoute(w.child,'orch',w.task,w.id,null);
    });
  }
  event(r,work,kind,data={}){return this.withTask(r.task,()=>this.sql('INSERT INTO orch_events(task,epoch,work,kind,data,at) VALUES(?,?,?,?,?,?)',r.task,r.epoch,work,kind,JSON.stringify(data),Date.now()));}
  events(r,work=null,after=0){return this.withTask(r.task,()=>this.all('SELECT * FROM orch_events WHERE task=? AND epoch=? AND seq>? AND (? IS NULL OR work=?) ORDER BY seq DESC LIMIT 40',r.task,r.epoch,after,work,work).reverse().map(x=>({...x,data:JSON.parse(x.data)})));}
  latestSeq(r){return this.withTask(r.task,()=>this.q('SELECT COALESCE(MAX(seq),0) AS n FROM orch_events WHERE task=? AND epoch=?',r.task,r.epoch).n);}
  latestMeaningfulSeq(r){return this.withTask(r.task,()=>this.q("SELECT COALESCE(MAX(seq),0) AS n FROM orch_events WHERE task=? AND epoch=? AND kind NOT IN ('tool_start','tool_end')",r.task,r.epoch).n);}
  objectiveScope(r){return hash(JSON.stringify({epoch:r.epoch,targets:r.targets}));}
  objective(r,ref){return this.withTask(r.task,()=>{const row=this.q('SELECT work FROM orch_objectives WHERE task=? AND scope=? AND objective=?',r.task,this.objectiveScope(r),text(ref,'objective_ref',200));return row?this.work(r.task,row.work):null;});}
  bindObjective(r,id,ref){return this.tx(()=>{this.scope(r);const w=this.work(r.task,id);text(ref,'objective_ref',200);if(w.epoch!==r.epoch||w.role==='observer'||w.assignment_kind&&w.assignment_kind!=='primary')throw Error('Only a current primary Solver can bind an objective');if(w.objective_ref&&w.objective_ref!==ref)throw Error('Objective identity cannot be silently changed');const old=this.objective(r,ref);if(old&&old.id!==id)throw Error('Objective is already bound to '+old.id);this.sql('INSERT OR IGNORE INTO orch_objectives VALUES(?,?,?,?)',r.task,this.objectiveScope(r),ref,id);w.objective_ref=ref;w.assignment_kind='primary';w.fingerprint=this.fingerprint(w);this.saveWork(w);this.event(r,id,'objective_bound',{objective_ref:ref});return route(w);},r.task);}
  rebindTargets(r,nextTargets){
    return this.tx(()=>{
      if(JSON.stringify(nextTargets)===JSON.stringify(r.targets))return r;
      const oldScope=this.objectiveScope(r),next={...r,targets:nextTargets.map(x=>({...x}))},newScope=this.objectiveScope(next);
      const rows=this.all('SELECT objective,work FROM orch_objectives WHERE task=? AND scope=?',r.task,oldScope);
      for(const row of rows){
        const w=this.work(r.task,row.work);
        if(w.epoch!==r.epoch)throw Error('Objective work is outside the current epoch');
        const existing=this.q('SELECT work FROM orch_objectives WHERE task=? AND scope=? AND objective=?',r.task,newScope,row.objective);
        if(existing&&existing.work!==row.work)throw Error('Objective is already bound to '+existing.work+' in the refreshed target scope');
      }
      this.save(next);
      for(const row of rows)this.sql('INSERT OR REPLACE INTO orch_objectives VALUES(?,?,?,?)',r.task,newScope,row.objective,row.work);
      return next;
    },r.task);
  }
  rebindEpochObjectives(r){
    return this.tx(()=>{
      const scope=this.objectiveScope(r);
      for(const w of this.works(r)){
        if(!w.objective_ref||w.role==='observer')continue;
        const existing=this.objective(r,w.objective_ref);
        if(existing&&existing.id!==w.id)throw Error('Objective is already bound to '+existing.id+' in the reopened epoch');
        this.sql('INSERT OR IGNORE INTO orch_objectives VALUES(?,?,?,?)',r.task,scope,w.objective_ref,w.id);
      }
      return r;
    },r.task);
  }
  fingerprint(w){const input={};for(const k of ['key','question','success','depends_on','tools','role','observe_work','timeout_ms','max_steps','assignment_kind','objective_ref','source_work','branch_reason','execution_plan','skill_plan','handoff','memory_plan','contrast_plan'])if(w[k]!==undefined)input[k]=w[k];return hash(JSON.stringify(input));}
  scope(r){this.own(r.owner,r.task,true);if(JSON.stringify(this.targets(r.task))!==JSON.stringify(r.targets))throw Error('Target generation changed');}
  enabled(owner,task,host){this.own(owner,task,true);const r=this.run(task);if(!r||r.owner!==owner||r.host!==host||r.state!=='enabled'){const state=r?.state;const hint=state==='paused'?'Use resume to continue this epoch, or reopen to refresh target generations.':state==='finished'||state==='disabled'?'Use reopen to restore this epoch and wake the original Solver with current targets, or enable to start a new epoch.':'';throw Error('Enable or explicitly resume orchestration in this host first'+(state?' (current run state: '+state+')':'')+(hint?'; '+hint:''));}this.scope(r);return r;}
  create(owner,task,host,opts){
    return this.tx(()=>{this.own(owner,task,true);const old=this.run(task);
      if(old&&this.hasStates(old,live))throw Error('Previous Solver cleanup must be confirmed first');
      if(old&&['enabled','paused'].includes(old.state))throw Error('Existing orchestration: use status/resume/disable, not enable again');
      if(this.pool.hasTable(this.pool.globalDb,'control_pins')&&this.pool.globalDb.prepare('SELECT task FROM control_pins WHERE actor=?').get(owner))throw Error('Strict HTTP control does not yet support executable Solvers; keep existing controller protection');
      if(this.q("SELECT name FROM sqlite_master WHERE name='mem_work'")&&this.q("SELECT id FROM mem_work WHERE task=? AND state='running'",task))throw Error('Wait for existing read-only collaboration to settle');
      const r={task,owner,host,pid:process.pid,identity:identity(),epoch:randomUUID(),state:'enabled',targets:this.targets(task),started:Date.now(),expires:opts.task_ms==null?null:Date.now()+opts.task_ms,wakeups:0,...opts};
      this.save(r);this.event(r,null,'enabled');return r;
    },task);
  }
  add(r,o){return this.tx(()=>{
    text(o.key,'key',160);text(o.question,'question',Infinity);text(o.success,'success criteria',4000);
    const previous=this.q('SELECT data FROM orch_work WHERE task=? AND epoch=? AND work_key=?',r.task,r.epoch,o.key);
    const input={key:o.key,question:o.question,success:o.success,depends_on:o.depends_on??[],tools:o.tools??[],role:o.role??'solver',observe_work:o.observe_work??null,timeout_ms:o.timeout_ms??null,max_steps:o.max_steps??null};
    Object.assign(input,lineage(o));
    if(input.role==='observer'){if(o.skill_plan?.required?.length)throw Error('Observer cannot load required skills');}else {input.execution_plan=executionPlan(o.execution_plan);input.skill_plan=skillPlan(o.skill_plan);}
    if(input.source_work){const source=this.work(r.task,input.source_work);if(source.epoch!==r.epoch)throw Error('Branch source belongs to old epoch');}
    for(const key of ['memory_plan','contrast_plan'])if(o[key]!==undefined)input[key]=structuredClone(o[key]);
    if(o.handoff!==undefined)input.handoff=handoff(o.handoff);
    if(previous){const w=JSON.parse(previous.data);if(w.fingerprint!==this.fingerprint(input))throw Error('Work key reused with different content');return w;}
    if(input.assignment_kind==='primary'&&input.objective_ref){const existing=this.objective(r,input.objective_ref);if(existing)return {...existing,route:route(existing),deduplicated:true};}
    if(!Array.isArray(input.depends_on)||input.depends_on.length>16||new Set(input.depends_on).size!==input.depends_on.length)throw Error('Invalid dependencies');
    for(const id of input.depends_on){const d=this.work(r.task,id);if(d.epoch!==r.epoch)throw Error('Dependency belongs to old epoch');}
    if(!Array.isArray(input.tools)||input.tools.length>24||input.tools.some(x=>typeof x!=='string'))throw Error('Explicit tool list required');
    if(input.timeout_ms!=null)integer(input.timeout_ms,1000,1800000,'timeout_ms');if(input.max_steps!=null)integer(input.max_steps,1,100000,'max_steps');
    if(!['solver','observer'].includes(input.role))throw Error('Invalid role');
    if(input.role==='observer'){if(input.tools.length)throw Error('Observer has no execution tools');const seen=this.work(r.task,input.observe_work);if(seen.epoch!==r.epoch)throw Error('Observed work belongs to old epoch');}
    const w={...input,id:'solver-'+randomUUID(),task:r.task,epoch:r.epoch,fingerprint:this.fingerprint(input),state:'pending',created:Date.now(),steps:0,calls:0,errors:0,last_activity:null,result:null,verification:'untested',skill_delivery:{state:input.role==='observer'?'not_applicable':'pending',authority:'selection only; no content delivered'}};
    this.saveWork(w);if(w.assignment_kind==='primary'&&w.objective_ref)this.sql('INSERT INTO orch_objectives VALUES(?,?,?,?)',r.task,this.objectiveScope(r),w.objective_ref,w.id);this.event(r,w.id,'added',{role:w.role});return {...w,route:route(w)};
  },r.task);}
  setSkills(w,plan){
    w.skill_plan=plan;w.skill_delivery={state:'pending',authority:'selected; not yet delivered'};w.fingerprint=this.fingerprint(w);this.saveWork(w);return w;
  }
  setExecution(w,plan){w.execution_plan=plan;w.preflight=null;w.fingerprint=this.fingerprint(w);this.saveWork(w);return w;}
  claim(r,id,host,maxGlobal,continuation=false){return this.tx(()=>{
    this.scope(r);const fresh=this.run(r.task);if(fresh.state!=='enabled'||fresh.host!==host)throw Error('Orchestration paused or changed');
    const w=this.work(r.task,id);if(w.epoch!==r.epoch||(!continuation&&w.state!=='pending')||(continuation&&(w.mode!=='continuable'||live.has(w.state))))throw Error('Work is not pending in this epoch');
    const counts=this.counts(r);if([...live].reduce((n,k)=>n+(counts[k]??0),0)>=r.max_parallel)throw Error('Task concurrency reached');
    for(const id of w.depends_on)if(this.work(r.task,id).state!=='adopted')throw Error('Dependency must be reviewed and adopted first');
    w.state='launching';w.started=Date.now();w.host=host;w.last_activity=Date.now();this.saveWork(w);this.event(r,w.id,'launching');return w;
  },r.task);}
  close(){if(this.closed)return;this.closed=true;this.poolHandle.release();}
}
