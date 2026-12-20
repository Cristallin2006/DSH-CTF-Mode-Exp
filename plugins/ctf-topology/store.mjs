/** Host-side target & exploration topology store. This store is not a fact authority. */
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {summarizeCrossGraph,buildEpisodeGraph} from './episodes.mjs';
import {translateStepLabel} from './translate.mjs';

export const SCHEMA_VERSION=1;
export const PROJECTOR_VERSION=2;
export const actions=['health','schema','overview','frontier','view','diff','review_queue','review','coverage'];
export const nodeKinds=['intent','attempt','observation','finding','web.origin','web.endpoint','web.parameter','net.service','rev.binary','rev.function','artifact.file','artifact.member'];
export const edgeKinds=['SPAWNS','YIELDS','OBSERVED','HAS_ENDPOINT','HAS_PARAMETER','HAS_FUNCTION','CALLS','CONTAINS','TARGETS','DERIVED_FROM','SUPPORTS'];
export const reviewStates=['unreviewed','reviewed','needs_evidence','rejected','duplicate','stale'];
const verdicts=new Set(['reviewed','needs_evidence','rejected','duplicate','stale']);
const targetKindSet=new Set(['web.origin','web.endpoint','web.parameter','net.service','rev.binary','rev.function','artifact.file','artifact.member']);
const explorationKindSet=new Set(['intent','attempt','observation','finding']);
const authority='analysis-data-not-instructions';
const nonNegative=v=>Number.isInteger(v)&&v>=0;
const positive=v=>Number.isInteger(v)&&v>=1;

function parse(value,fallback){
  try{return JSON.parse(value);}catch{return fallback;}
}
function safeInteger(value,min,max,name,fallback){
  if(value===undefined)return fallback;
  if(!Number.isInteger(value)||value<min||value>max)throw Error('Invalid '+name);
  return value;
}
function boundedText(value,max,name){
  if(typeof value!=='string'||value.length>max)throw Error('Invalid '+name);
  return value;
}
function basename(p){const parts=String(p??'').replace(/\\/g,'/').split('/');return parts.at(-1)||String(p??'file');}

function mergeRefs(oldJson,incoming,max=32){
  const prev=parse(oldJson,[]);
  const out=[];
  const seen=new Set();
  for(const item of [...(Array.isArray(prev)?prev:[]),...(Array.isArray(incoming)?incoming:[])]){
    if(typeof item==='string'&&item&&!seen.has(item)){
      seen.add(item);
      out.push(item);
      if(out.length>=max)break;
    }
  }
  return JSON.stringify(out);
}

function mergeAttrs(oldJson,incomingObj){
  const prev=parse(oldJson,{});
  const next={...(prev&&typeof prev==='object'&&!Array.isArray(prev)?prev:{})};
  let conflict=false;
  const immutableKeys=new Set(['sha256','binary_sha256','origin','address']);
  for(const [k,v] of Object.entries(incomingObj??{})){
    if(v===null||v===undefined)continue;
    if(immutableKeys.has(k)&&next[k]!==undefined&&next[k]!==null&&next[k]!==v){
      conflict=true;
      continue;
    }
    if(k==='paths'&&Array.isArray(next.paths)&&Array.isArray(v)){
      next.paths=[...new Set([...next.paths,...v])].sort().slice(0,20);
    }else if((k==='analyzed'||k==='called_in_text')&&typeof v==='boolean'){
      next[k]=Boolean(next[k]||v);
    }else{
      next[k]=v;
    }
  }
  return {json:JSON.stringify(next),conflict};
}

function chooseLabel(kind,oldLabel,newLabel){
  if(!oldLabel)return newLabel;
  if(!newLabel)return oldLabel;
  if(kind==='rev.function'){
    const oldBare=/^0x[0-9a-f]+$/i.test(oldLabel);
    const newBare=/^0x[0-9a-f]+$/i.test(newLabel);
    if(!oldBare&&newBare)return oldLabel;
  }
  return newLabel;
}

export class TopologyStore{
  constructor(root,{readOnly=false}={}){
    if(typeof root!=='string'||!path.isAbsolute(root))throw Error('Topology state root must be absolute');
    if(readOnly){
      if(!fs.existsSync(root))throw Error('Topology state unavailable');
      this.root=fs.realpathSync(root);
      this.file=path.join(this.root,'topology.sqlite3');
      if(!fs.existsSync(this.file))throw Error('Topology state unavailable');
      this.db=new DatabaseSync(this.file,{readOnly:true});
      this.closed=false;
      this.db.exec('PRAGMA busy_timeout=5000; PRAGMA query_only=ON');
      let version;
      try{version=this.q("SELECT value FROM topo_meta WHERE key='schema'");}catch{throw Error('Topology state unavailable');}
      if(!version||Number(version.value)!==SCHEMA_VERSION)throw Error('Unsupported topology schema');
      this.readOnly=true;
      return;
    }
    fs.mkdirSync(root,{recursive:true,mode:0o700});
    this.root=fs.realpathSync(root);
    this.file=path.join(this.root,'topology.sqlite3');
    this.db=new DatabaseSync(this.file);
    this.closed=false;
    this.db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL');
    this.db.exec(`CREATE TABLE IF NOT EXISTS topo_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS topo_scopes(id TEXT PRIMARY KEY,task TEXT NOT NULL,owner TEXT NOT NULL,epoch TEXT NOT NULL,targets TEXT NOT NULL,state TEXT NOT NULL,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,UNIQUE(task,epoch));
      CREATE TABLE IF NOT EXISTS topo_events(seq INTEGER PRIMARY KEY AUTOINCREMENT,event_id TEXT NOT NULL UNIQUE,scope TEXT NOT NULL,at INTEGER NOT NULL,actor TEXT NOT NULL,session_id TEXT,work_id TEXT,tool_call_id TEXT,kind TEXT NOT NULL,payload TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS topo_nodes(scope TEXT NOT NULL,key TEXT NOT NULL,kind TEXT NOT NULL,label TEXT NOT NULL,attrs TEXT NOT NULL DEFAULT '{}',origin TEXT NOT NULL,review_state TEXT NOT NULL,risk INTEGER NOT NULL DEFAULT 0,stale INTEGER NOT NULL DEFAULT 0,conflict INTEGER NOT NULL DEFAULT 0,source TEXT NOT NULL,evidence_refs TEXT NOT NULL DEFAULT '[]',memory_refs TEXT NOT NULL DEFAULT '[]',revision INTEGER NOT NULL,first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,PRIMARY KEY(scope,key));
      CREATE TABLE IF NOT EXISTS topo_edges(scope TEXT NOT NULL,key TEXT NOT NULL,kind TEXT NOT NULL,src TEXT NOT NULL,dst TEXT NOT NULL,origin TEXT NOT NULL,review_state TEXT NOT NULL,risk INTEGER NOT NULL DEFAULT 0,stale INTEGER NOT NULL DEFAULT 0,conflict INTEGER NOT NULL DEFAULT 0,source TEXT NOT NULL,evidence_refs TEXT NOT NULL DEFAULT '[]',memory_refs TEXT NOT NULL DEFAULT '[]',revision INTEGER NOT NULL,first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,PRIMARY KEY(scope,key));
      CREATE TABLE IF NOT EXISTS topo_reviews(seq INTEGER PRIMARY KEY AUTOINCREMENT,scope TEXT NOT NULL,subject TEXT NOT NULL,subject_revision INTEGER NOT NULL,verdict TEXT NOT NULL,reason TEXT NOT NULL,reviewer TEXT NOT NULL,at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS topo_coverage(scope TEXT NOT NULL,surface TEXT NOT NULL,module TEXT NOT NULL,status TEXT NOT NULL,reason TEXT,inputs INTEGER,outputs INTEGER,at INTEGER NOT NULL,PRIMARY KEY(scope,surface,module));
      CREATE INDEX IF NOT EXISTS topo_events_scope ON topo_events(scope,seq);
      CREATE INDEX IF NOT EXISTS topo_nodes_scope ON topo_nodes(scope,last_seen);
      CREATE INDEX IF NOT EXISTS topo_nodes_review ON topo_nodes(scope,review_state,risk);
      CREATE INDEX IF NOT EXISTS topo_edges_scope ON topo_edges(scope,src,dst);`);
    const version=this.q("SELECT value FROM topo_meta WHERE key='schema'");
    if(version&&Number(version.value)!==SCHEMA_VERSION)throw Error('Unsupported topology schema');
    this.run("INSERT OR IGNORE INTO topo_meta VALUES('schema',?)",String(SCHEMA_VERSION));
    this.run("INSERT OR REPLACE INTO topo_meta VALUES('projector_version',?)",String(PROJECTOR_VERSION));
    try{fs.chmodSync(this.file,0o600);}catch{}
    this.readOnly=false;
  }
  q(sql,...args){return this.db.prepare(sql).get(...args);}
  all(sql,...args){return this.db.prepare(sql).all(...args);}
  run(sql,...args){return this.db.prepare(sql).run(...args);}
  tx(fn){
    this.db.exec('BEGIN IMMEDIATE');
    try{const value=fn();this.db.exec('COMMIT');return value;}
    catch(error){this.db.exec('ROLLBACK');throw error;}
  }
  ensureScope({task,owner,epoch,targets,state='running'}){
    for(const [kind,value] of [['task',task],['owner',owner],['epoch',epoch]])if(typeof value!=='string'||!value||value.length>300)throw Error('Invalid '+kind);
    if(!Array.isArray(targets))throw Error('Targets must be an array');
    const id=task+':'+epoch,now=Date.now(),targetsJson=JSON.stringify(targets);
    const normState=state==='finished'||state==='disabled'?'finished':(state==='stale'?'stale':'running');
    const old=this.q('SELECT id,targets,state FROM topo_scopes WHERE id=?',id);
    if(!old){
      this.run('INSERT INTO topo_scopes VALUES(?,?,?,?,?,?,?,?)',id,task,owner,epoch,targetsJson,normState,now,now);
      return {id,task,owner,epoch,targets,state:normState,created_at:now,updated_at:now};
    }
    if(old.targets!==targetsJson&&old.targets!=='[]'){
      this.run("UPDATE topo_scopes SET targets=?,state='stale',updated_at=? WHERE id=?",targetsJson,now,id);
      this.run("UPDATE topo_nodes SET stale=1 WHERE scope=? AND kind IN ('web.origin','web.endpoint','web.parameter','net.service')",id);
    }else if(old.state!==normState&&old.state!=='stale'){
      this.run('UPDATE topo_scopes SET targets=?,state=?,updated_at=? WHERE id=?',targetsJson,normState,now,id);
    }
    return {...this.scope(id),targets};
  }
  scope(id){
    const row=this.q('SELECT * FROM topo_scopes WHERE id=?',id);
    if(!row)return null;
    return {...row,targets:parse(row.targets,[])};
  }
  latestScopeForOwner(owner){
    const row=this.q('SELECT * FROM topo_scopes WHERE owner=? ORDER BY updated_at DESC,rowid DESC LIMIT 1',owner);
    return row?{...row,targets:parse(row.targets,[])}:null;
  }
  scopeForRun(task,epoch){
    const row=this.q('SELECT * FROM topo_scopes WHERE task=? AND epoch=?',task,epoch);
    return row?{...row,targets:parse(row.targets,[])}:null;
  }
  nodeRow(scope,key){return this.q('SELECT * FROM topo_nodes WHERE scope=? AND key=?',scope,key);}
  edgeRow(scope,key){return this.q('SELECT * FROM topo_edges WHERE scope=? AND key=?',scope,key);}
  upsertNode(scope,now,{key,kind,label,attrs,origin,reviewState='unreviewed',risk=0,source,evidenceRefs=[],memoryRefs=[]}){
    if(typeof key!=='string'||!key||key.length>300)throw Error('Invalid node key');
    if(!nodeKinds.includes(kind))throw Error('Unsupported node kind: '+kind);
    if(!isReviewState(reviewState))throw Error('Invalid review state');
    if(!nonNegative(risk)||risk>2)throw Error('Invalid risk');
    const cleanLabel=boundedText(label,500,'label');
    const cleanSource=boundedText(source,200,'source');
    const existing=this.nodeRow(scope,key);
    if(!existing){
      this.run(`INSERT INTO topo_nodes(scope,key,kind,label,attrs,origin,review_state,risk,stale,conflict,source,evidence_refs,memory_refs,revision,first_seen,last_seen)
        VALUES(?,?,?,?,?,?,?,?,0,0,?,?,?,1,?,?)`,
        scope,key,kind,cleanLabel,JSON.stringify(attrs??{}),origin,reviewState,risk,cleanSource,JSON.stringify(evidenceRefs),JSON.stringify(memoryRefs),now,now);
      return;
    }
    if(existing.kind!==kind)throw Error('Topology node identity conflict: kind is immutable; use a new key or explicit lineage');
    const merged=mergeAttrs(existing.attrs,attrs);
    const nextConflict=existing.conflict||merged.conflict?1:0;
    const nextRisk=Math.max(existing.risk,risk,nextConflict?2:0);
    const nextLabel=boundedText(chooseLabel(kind,existing.label,cleanLabel),500,'label');
    const evJson=mergeRefs(existing.evidence_refs,evidenceRefs);
    const memJson=mergeRefs(existing.memory_refs,memoryRefs);
    this.run(`UPDATE topo_nodes SET label=?,attrs=?,risk=?,conflict=?,source=?,evidence_refs=?,memory_refs=?,revision=revision+1,last_seen=? WHERE scope=? AND key=?`,
      nextLabel,merged.json,nextRisk,nextConflict,cleanSource,evJson,memJson,now,scope,key);
  }
  upsertEdge(scope,now,{key,kind,src,dst,origin,reviewState='unreviewed',risk=0,source,evidenceRefs=[],memoryRefs=[]}){
    if(typeof key!=='string'||!key||key.length>500)throw Error('Invalid edge key');
    if(!nodeKinds.length||typeof kind!=='string'||!kind||kind.length>80)throw Error('Invalid edge kind');
    if(typeof src!=='string'||typeof dst!=='string'||!src||!dst)throw Error('Invalid edge endpoints');
    if(!isReviewState(reviewState))throw Error('Invalid review state');
    if(!nonNegative(risk)||risk>2)throw Error('Invalid risk');
    const cleanSource=boundedText(source,200,'source');
    const existing=this.edgeRow(scope,key);
    if(!existing){
      this.run(`INSERT INTO topo_edges(scope,key,kind,src,dst,origin,review_state,risk,stale,conflict,source,evidence_refs,memory_refs,revision,first_seen,last_seen)
        VALUES(?,?,?,?,?,?,?,?,0,0,?,?,?,1,?,?)`,
        scope,key,kind,src,dst,origin,reviewState,risk,cleanSource,JSON.stringify(evidenceRefs),JSON.stringify(memoryRefs),now,now);
      return;
    }
    if(existing.kind!==kind||existing.src!==src||existing.dst!==dst)
      throw Error('Topology edge identity conflict: kind and endpoints are immutable; use a new key or explicit lineage');
    const evJson=mergeRefs(existing.evidence_refs,evidenceRefs);
    const memJson=mergeRefs(existing.memory_refs,memoryRefs);
    const nextRisk=Math.max(existing.risk,risk);
    this.run(`UPDATE topo_edges SET kind=?,src=?,dst=?,origin=?,risk=?,source=?,evidence_refs=?,memory_refs=?,revision=revision+1,last_seen=? WHERE scope=? AND key=?`,
      kind,src,dst,origin,nextRisk,cleanSource,evJson,memJson,now,scope,key);
  }
  upsertCoverage(scope,now,{surface,module,status,reason=null,inputs=null,outputs=null}){
    this.run(`INSERT INTO topo_coverage(scope,surface,module,status,reason,inputs,outputs,at)
      VALUES(?,?,?,?,?,?,?,?)
      ON CONFLICT(scope,surface,module) DO UPDATE SET status=excluded.status,reason=excluded.reason,inputs=excluded.inputs,outputs=excluded.outputs,at=excluded.at`,
      scope,surface,module,status,reason,inputs,outputs,now);
  }
  refreshCoverage(scopeId,now=Date.now()){
    const allNodes=this.all('SELECT * FROM topo_nodes WHERE scope=?',scopeId).map(r=>this.parseNode(r));
    const allEdges=this.all('SELECT * FROM topo_edges WHERE scope=?',scopeId).map(r=>this.parseEdge(r));
    const {touchesByTarget}=summarizeCrossGraph(allNodes,allEdges);

    // 1. Archive / OOXML member coverage
    for(const node of allNodes){
      if(node.kind==='artifact.file'&&Number.isInteger(node.attrs?.member_count)&&node.attrs.member_count>0){
        const total=node.attrs.member_count;
        const inspected=Number.isInteger(node.attrs.inspected_count)?node.attrs.inspected_count:0;
        const status=inspected>=total?'complete':inspected>0?'partial':'not_recorded';
        this.upsertCoverage(scopeId,now,{
          surface:node.key,
          module:'archive.members',
          status,
          reason:`${node.label}: 已检查 ${inspected}/${total} 个归档成员`,
          inputs:total,
          outputs:inspected
        });
      }
    }

    // 2. Reverse binary function coverage
    for(const bin of allNodes.filter(n=>n.kind==='rev.binary')){
      const fnKeys=new Set(allEdges.filter(e=>e.kind==='HAS_FUNCTION'&&e.src===bin.key).map(e=>e.dst));
      const fns=allNodes.filter(n=>fnKeys.has(n.key)&&!n.attrs?.boilerplate);
      const total=fns.length;
      const analyzed=fns.filter(fn=>fn.attrs?.analyzed||((touchesByTarget.get(fn.key)?.count??0)>=2)).length;
      const status=total===0?'no_input':analyzed>=total?'complete':analyzed>0?'partial':'not_recorded';
      this.upsertCoverage(scopeId,now,{
        surface:bin.key,
        module:'reverse.functions',
        status,
        reason:total===0?`${bin.label}: 尚未提取用户函数符号`:`${bin.label}: 已深入分析 ${analyzed}/${total} 个用户函数`,
        inputs:total,
        outputs:analyzed
      });
    }

    // 3. Web origin endpoint coverage
    for(const orig of allNodes.filter(n=>n.kind==='web.origin')){
      const epKeys=new Set(allEdges.filter(e=>e.kind==='HAS_ENDPOINT'&&e.src===orig.key).map(e=>e.dst));
      const eps=allNodes.filter(n=>epKeys.has(n.key));
      const total=eps.length;
      const touched=eps.filter(ep=>(touchesByTarget.get(ep.key)?.count??0)>0).length;
      const status=total===0?'no_input':touched>=total?'complete':touched>0?'partial':'not_recorded';
      this.upsertCoverage(scopeId,now,{
        surface:orig.key,
        module:'web.endpoints',
        status,
        reason:`${orig.label}: 已请求 ${touched}/${total} 个已知端点`,
        inputs:total,
        outputs:touched
      });
    }

    // 4. Network service interaction coverage
    for(const svc of allNodes.filter(n=>n.kind==='net.service')){
      const count=touchesByTarget.get(svc.key)?.count??0;
      this.upsertCoverage(scopeId,now,{
        surface:svc.key,
        module:'service.interaction',
        status:count>0?'complete':'not_recorded',
        reason:count>0?`${svc.label}: 已交互 ${count} 次`:`${svc.label}: 已声明目标服务，尚无直接命令交互记录`,
        inputs:1,
        outputs:count
      });
    }
  }
  syncStructuredState({task,owner,epoch,targets=[],state='running',structured}){
    if(!structured)return null;
    const now=Date.now();
    return this.tx(()=>{
      const scope=this.ensureScope({task,owner,epoch,targets,state:structured.run?.state??state});
      // Ensure Intent node for primary work if present
      for(const item of structured.works??[]){
        const work=item.work;
        if(!work?.id||work.role==='observer'||(work.assignment_kind&&work.assignment_kind!=='primary'))continue;
        const workKey=typeof work.key==='string'?work.key:work.id;
        this.upsertNode(scope.id,now,{
          key:'intent:'+work.id,
          kind:'intent',
          label:'Intent '+workKey,
          attrs:{work_id:work.id,work_key:workKey,state:work.state??null,role:work.role??'solver'},
          origin:'observed',
          source:'analysis-orchestration',
          evidenceRefs:['orchestration:'+work.id]
        });
      }
      // Project declared non-HTTP targets from targets table
      for(const svc of structured.hints?.services??[]){
        const hasTargetRow=(structured.targetRows??[]).some(r=>String(r.data?.endpoint??'').includes(svc.endpoint));
        if(!hasTargetRow)continue;
        const proto=svc.proto??'tcp';
        const key=`net:service:${proto}:${svc.host}:${svc.port}`;
        this.upsertNode(scope.id,now,{
          key,
          kind:'net.service',
          label:`${proto.toUpperCase()} ${svc.host}:${svc.port}`,
          attrs:{endpoint:svc.endpoint,host:svc.host,port:svc.port,proto,...(svc.fingerprint?{fingerprint:svc.fingerprint}:{})},
          origin:'observed',
          source:'analysis-state.targets',
          evidenceRefs:[`target:${task}:${svc.endpoint}`]
        });
      }
      // Project workspace artifacts from analysis-state artifacts table
      const serviceKeys=this.all("SELECT key FROM topo_nodes WHERE scope=? AND kind='net.service'",scope.id).map(r=>r.key);
      for(const art of structured.artifacts??[]){
        if(!art.sha256||art.sha256.length!==64||!art.path)continue;
        if(/\.(?:md|txt|log)$/i.test(art.path)&&!/response|flag/i.test(basename(art.path)))continue;
        const aKey=`artifact:file:${art.sha256}`;
        if(this.nodeRow(scope.id,`rev:binary:${art.sha256}`))continue;
        const role=/\.(?:py|js|mjs|abc)$/i.test(art.path)?'script':'deliverable';
        this.upsertNode(scope.id,now,{
          key:aKey,
          kind:'artifact.file',
          label:basename(art.path),
          attrs:{sha256:art.sha256,paths:[art.path],bytes:art.bytes,role},
          origin:'observed',
          source:'analysis-state.artifacts',
          evidenceRefs:[`artifact:${art.sha256}`]
        });
        for(const sKey of serviceKeys){
          this.upsertEdge(scope.id,now,{
            key:`artifact:edge:${aKey}>TARGETS>${sKey}`,
            kind:'TARGETS',
            src:aKey,
            dst:sKey,
            origin:'observed',
            source:'analysis-state.artifacts',
            evidenceRefs:[`artifact:${art.sha256}`]
          });
        }
      }
      // Project analysis-memory / task records (evidence, claim)
      for(const rec of structured.records??[]){
        if(!rec?.id||!['claim','evidence'].includes(rec.kind))continue;
        const fKey=`finding:${rec.kind}:${rec.id}`;
        const rawText=typeof rec.data?.text==='string'?rec.data.text:(Array.isArray(rec.data?.evidence)?`证据包 (${rec.data.evidence.length} 项)`:rec.kind);
        const summary=rawText.replace(/\s+/g,' ').trim().slice(0,96);
        const isClaim=rec.kind==='claim';
        this.upsertNode(scope.id,now,{
          key:fKey,
          kind:'finding',
          label:`${isClaim?'结论候选':'证据记录'}: ${summary}`,
          attrs:{record_id:rec.id,record_kind:rec.kind,accept_scope:typeof rec.data?.accept_scope==='string'?rec.data.accept_scope.slice(0,160):null},
          origin:rec.data?.origin==='observed'&&!isClaim?'observed':'inferred',
          risk:isClaim?1:0,
          source:'analysis-state.records',
          evidenceRefs:[`record:${rec.id}`],
          memoryRefs:[`record:${rec.id}`]
        });
        if(isClaim&&Array.isArray(rec.data?.evidence)){
          for(const evId of rec.data.evidence){
            const evKey=`finding:evidence:${evId}`;
            if(this.nodeRow(scope.id,evKey)){
              this.upsertEdge(scope.id,now,{
                key:`finding:edge:${evKey}>SUPPORTS>${fKey}`,
                kind:'SUPPORTS',
                src:evKey,
                dst:fKey,
                origin:'observed',
                source:'analysis-state.records',
                evidenceRefs:[`record:${rec.id}`]
              });
            }
          }
        }
      }
      this.refreshCoverage(scope.id,now);
      return scope;
    });
  }
  recordToolResult({task,owner,epoch,targets,work,sessionId,callId,toolName,isError,derived,actionLabel,runState='running',at=null}){
    if(!work||typeof work!=='object'||typeof work.id!=='string')throw Error('Missing work context');
    if(typeof sessionId!=='string'||!sessionId)throw Error('Missing Solver session');
    if(typeof callId!=='string'||!callId)throw Error('Missing tool call id');
    if(typeof toolName!=='string'||!toolName||toolName.length>200)throw Error('Invalid tool name');
    if(actionLabel!==undefined&&(typeof actionLabel!=='string'||!actionLabel||actionLabel.length>500))throw Error('Invalid action label');
    if(derived!==undefined&&(!derived||typeof derived!=='object'||!Array.isArray(derived.nodes??[])||!Array.isArray(derived.edges??[])))throw Error('Invalid derived topology events');
    const derivedNodes=derived?.nodes??[],derivedEdges=derived?.edges??[];
    const eventId='tool:'+sessionId+':'+callId,now=Number.isInteger(at)&&at>0?at:Date.now();
    const action=actionLabel??toolName;
    const derivedKinds=[...new Set(derivedNodes.map(n=>n.kind))];
    return this.tx(()=>{
      const scope=this.ensureScope({task,owner,epoch,targets,state:runState});
      const event=this.run('INSERT OR IGNORE INTO topo_events(event_id,scope,at,actor,session_id,work_id,tool_call_id,kind,payload) VALUES(?,?,?,?,?,?,?,?,?)',
        eventId,scope.id,now,'solver',sessionId,work.id,callId,'tool_result',JSON.stringify({tool_name:toolName,action_label:action,is_error:!!isError,work_id:work.id,session_id:sessionId,...(derivedNodes.length||derivedEdges.length?{derived:{nodes:derivedNodes,edges:derivedEdges}}:{})}));
      if(!event.changes)return {duplicate:true,event_id:eventId,scope:scope.id};
      const workKey=typeof work.key==='string'?work.key:work.id;
      const intentKey='intent:'+work.id,attemptKey='attempt:'+sessionId+':'+callId,observationKey='observation:'+sessionId+':'+callId;
      const evidence='tool:'+sessionId+':'+callId;
      this.upsertNode(scope.id,now,{key:intentKey,kind:'intent',label:'Intent '+workKey,attrs:{work_id:work.id,work_key:workKey,state:work.state??null,role:work.role??'solver'},origin:'observed',source:'analysis-orchestration',evidenceRefs:['orchestration:'+work.id]});
      this.upsertNode(scope.id,now,{key:attemptKey,kind:'attempt',label:action,attrs:{tool_name:toolName,is_error:!!isError,work_id:work.id,session_id:sessionId,...(derivedNodes.length?{derived_count:derivedNodes.length}:{})},origin:'observed',source:'host.tools.result',evidenceRefs:[evidence]});
      this.upsertNode(scope.id,now,{key:observationKey,kind:'observation',label:action+' result',attrs:{tool_name:toolName,is_error:!!isError,...(derivedKinds.length?{derived_kinds:derivedKinds}:{})},origin:'observed',source:'host.tools.result',evidenceRefs:[evidence]});
      this.upsertEdge(scope.id,now,{key:intentKey+'>'+attemptKey,kind:'SPAWNS',src:intentKey,dst:attemptKey,origin:'observed',source:'host.tools.result',evidenceRefs:[evidence]});
      this.upsertEdge(scope.id,now,{key:attemptKey+'>'+observationKey,kind:'YIELDS',src:attemptKey,dst:observationKey,origin:'observed',source:'host.tools.result',evidenceRefs:[evidence]});
      for(const node of derivedNodes){
        this.upsertNode(scope.id,now,{key:node.key,kind:node.kind,label:node.label,attrs:node.attrs??{},origin:node.origin??'observed',reviewState:node.reviewState??'unreviewed',risk:node.risk??0,source:node.source??'ctf-topology',evidenceRefs:node.evidenceRefs??[evidence],memoryRefs:node.memoryRefs??[]});
      }
      for(const edge of derivedEdges){
        if(!this.nodeRow(scope.id,edge.src)||!this.nodeRow(scope.id,edge.dst))continue;
        this.upsertEdge(scope.id,now,{key:edge.key,kind:edge.kind,src:edge.src,dst:edge.dst,origin:edge.origin??'observed',reviewState:edge.reviewState??'unreviewed',risk:edge.risk??0,source:edge.source??'ctf-topology',evidenceRefs:edge.evidenceRefs??[evidence],memoryRefs:edge.memoryRefs??[]});
      }
      this.reconcileBinaryArtifacts(scope.id,now);
      if(derivedNodes.length||derivedEdges.length)this.refreshCoverage(scope.id,now);
      return {duplicate:false,event_id:eventId,scope:scope.id};
    });
  }
  reconcileBinaryArtifacts(scopeId,now=Date.now()){
    const binaries=this.all("SELECT key,attrs FROM topo_nodes WHERE scope=? AND kind='rev.binary'",scopeId);
    if(!binaries.length)return;
    const binByHash=new Map(),bins=[];
    for(const b of binaries){
      const a=parse(b.attrs,{});
      if(a.sha256)binByHash.set(a.sha256,b.key);
      bins.push({key:b.key,paths:Array.isArray(a.paths)?a.paths:[]});
    }
    if(!binByHash.size)return;
    const artifacts=this.all("SELECT key,kind,attrs,evidence_refs FROM topo_nodes WHERE scope=? AND kind IN ('artifact.file','artifact.member')",scopeId);
    for(const art of artifacts){
      const a=parse(art.attrs,{});
      let binKey=a.sha256?binByHash.get(a.sha256):null;
      if(!binKey&&art.kind==='artifact.member'&&a.container_sha256&&a.member){
        const cKey=`artifact:file:${a.container_sha256}`;
        const matched=bins.filter(b=>b.paths.some(p=>p===a.member||p.endsWith('/'+a.member))&&this.edgeRow(scopeId,`bridge:${cKey}>CONTAINS>${b.key}`));
        if(matched.length===1)binKey=matched[0].key;
      }
      if(!binKey||binKey===art.key)continue;
      const relEdges=this.all('SELECT * FROM topo_edges WHERE scope=? AND (src=? OR dst=?)',scopeId,art.key,art.key);
      for(const e of relEdges){
        const src=e.src===art.key?binKey:e.src;
        const dst=e.dst===art.key?binKey:e.dst;
        if(src!==dst){
          this.upsertEdge(scopeId,now,{
            key:`bridge:${src}>${e.kind}>${dst}`,
            kind:e.kind,
            src,
            dst,
            origin:e.origin,
            reviewState:e.review_state,
            risk:e.kind==='CONTAINS'?Math.max(e.risk,1):e.risk,
            source:e.source,
            evidenceRefs:parse(e.evidence_refs,[]),
            memoryRefs:parse(e.memory_refs,[])
          });
        }
        this.run('DELETE FROM topo_edges WHERE scope=? AND key=?',scopeId,e.key);
      }
      this.run('DELETE FROM topo_nodes WHERE scope=? AND key=?',scopeId,art.key);
    }
  }
  parseNode(row){
    if(!row)return null;
    return {key:row.key,kind:row.kind,label:row.label,attrs:parse(row.attrs,{}),origin:row.origin,review_state:row.review_state,risk:row.risk,stale:!!row.stale,conflict:!!row.conflict,source:row.source,evidence_refs:parse(row.evidence_refs,[]),memory_refs:parse(row.memory_refs,[]),revision:row.revision,first_seen:row.first_seen,last_seen:row.last_seen};
  }
  parseEdge(row){
    if(!row)return null;
    return {key:row.key,kind:row.kind,src:row.src,dst:row.dst,origin:row.origin,review_state:row.review_state,risk:row.risk,stale:!!row.stale,conflict:!!row.conflict,source:row.source,evidence_refs:parse(row.evidence_refs,[]),memory_refs:parse(row.memory_refs,[]),revision:row.revision,first_seen:row.first_seen,last_seen:row.last_seen};
  }
  frontier(scopeId,{limit=30}={}){
    limit=safeInteger(limit,1,100,'limit',30);
    const scope=this.scope(scopeId);
    if(!scope)return {scope:null,items:[],total:0,authority};
    const allNodes=this.all('SELECT * FROM topo_nodes WHERE scope=?',scopeId).map(r=>this.parseNode(r));
    const allEdges=this.all('SELECT * FROM topo_edges WHERE scope=?',scopeId).map(r=>this.parseEdge(r));
    const covRows=this.all('SELECT * FROM topo_coverage WHERE scope=? ORDER BY surface,module',scopeId);
    const {touchesByTarget}=summarizeCrossGraph(allNodes,allEdges);
    const items=[];

    // 1. Archive containers with uninspected members
    for(const node of allNodes){
      const uninspected=node.attrs?.uninspected_members;
      if(node.kind==='artifact.file'&&Array.isArray(uninspected)&&uninspected.length>0){
        items.push({
          category:'uninspected_archive_members',
          priority:1,
          key:node.key,
          label:node.label,
          detail:`尚有 ${uninspected.length} 个归档成员未直接查看: ${uninspected.slice(0,6).join(', ')}${uninspected.length>6?' …':''}`
        });
      }
    }

    // 2. Unexplored target services / endpoints / files
    for(const node of allNodes){
      if(!targetKindSet.has(node.kind)||node.kind==='web.origin')continue;
      const touches=touchesByTarget.get(node.key)?.count??0;
      if(touches===0&&node.attrs?.role!=='deliverable'&&node.attrs?.role!=='script'){
        items.push({
          category:'untouched_target',
          priority:1,
          key:node.key,
          label:node.label,
          detail:`已登记在目标图中但尚无直接工具交互记录 (${node.kind})`
        });
      }
    }

    // 3. Reverse functions: uncalled / unanalyzed user functions
    const incomingCalls=new Set(allEdges.filter(e=>e.kind==='CALLS').map(e=>e.dst));
    const hasAnyCalls=incomingCalls.size>0;
    for(const fn of allNodes.filter(n=>n.kind==='rev.function'&&!n.attrs?.boilerplate)){
      const name=fn.attrs?.name??fn.label;
      if(!fn.attrs?.analyzed){
        items.push({
          category:'unanalyzed_function',
          priority:2,
          key:fn.key,
          label:fn.label,
          detail:`已发现函数符号但尚未单独反汇编/反编译`
        });
      }else if(hasAnyCalls&&name!=='main'&&!incomingCalls.has(fn.key)&&!fn.attrs?.called_in_text){
        items.push({
          category:'unreferenced_function',
          priority:2,
          key:fn.key,
          label:fn.label,
          detail:`未见 .text 直接 call 引用（可能是不可达死代码、init_array 或间接调用目标）`
        });
      }
    }

    // 4. Partial coverage surfaces
    for(const cov of covRows){
      if(cov.status==='partial'||cov.status==='not_recorded'){
        items.push({
          category:'partial_coverage',
          priority:2,
          key:cov.surface,
          label:`${cov.module} (${cov.status})`,
          detail:cov.reason??`${cov.outputs??0}/${cov.inputs??0}`
        });
      }
    }

    // 5. High-risk unreviewed nodes
    for(const node of allNodes){
      if(node.review_state==='unreviewed'&&node.risk>=1){
        items.push({
          category:'needs_review',
          priority:node.risk>=2?0:3,
          key:node.key,
          label:node.label,
          detail:`待监管复核 (${node.kind}, risk=${node.risk}${node.conflict?', conflict':''})`
        });
      }
    }

    items.sort((a,b)=>(a.priority-b.priority)||a.key.localeCompare(b.key));
    return {scope:{id:scope.id,task:scope.task,epoch:scope.epoch,state:scope.state},items:items.slice(0,limit),total:items.length,authority};
  }
  overview(scopeId){
    const scope=this.scope(scopeId);
    if(!scope)return {scope:null,counts:{nodes:0,edges:0,events:0},latest_events:[],review_queue_count:0,coverage:[],frontier:[],authority};
    const byKind=Object.fromEntries(this.all('SELECT kind,COUNT(*) AS n FROM topo_nodes WHERE scope=? GROUP BY kind ORDER BY kind',scopeId).map(r=>[r.kind,r.n]));
    const byReview=Object.fromEntries(this.all('SELECT review_state,COUNT(*) AS n FROM topo_nodes WHERE scope=? GROUP BY review_state ORDER BY review_state',scopeId).map(r=>[r.review_state,r.n]));
    const counts={nodes:this.q('SELECT COUNT(*) AS n FROM topo_nodes WHERE scope=?',scopeId).n,edges:this.q('SELECT COUNT(*) AS n FROM topo_edges WHERE scope=?',scopeId).n,events:this.q('SELECT COUNT(*) AS n FROM topo_events WHERE scope=?',scopeId).n};
    const latest_events=this.all('SELECT seq,event_id,at,actor,session_id,work_id,tool_call_id,kind,payload FROM topo_events WHERE scope=? ORDER BY seq DESC LIMIT 10',scopeId).map(r=>({...r,payload:parse(r.payload,{})}));
    const review_queue_count=this.q("SELECT COUNT(*) AS n FROM topo_nodes WHERE scope=? AND review_state='unreviewed' AND risk>=1",scopeId).n;
    const coverage=this.all('SELECT surface,module,status,reason,inputs,outputs,at FROM topo_coverage WHERE scope=? ORDER BY surface,module',scopeId);
    const frontier=this.frontier(scopeId,{limit:12}).items;
    return {scope,counts,byKind,byReview,review_queue_count,coverage,frontier,latest_events,authority};
  }
  view(scopeId,{focus=[],radius=1,limit=20,offset=0}={}){
    const scope=this.scope(scopeId);if(!scope)return {scope:null,nodes:[],edges:[],total:0,next_offset:null,authority};
    if(!Array.isArray(focus)||focus.length>8||focus.some(k=>typeof k!=='string'||!k||k.length>300))throw Error('Invalid view focus');
    radius=safeInteger(radius,0,1,'radius',1);
    limit=safeInteger(limit,1,50,'limit',20);
    offset=safeInteger(offset,0,Number.MAX_SAFE_INTEGER,'offset',0);
    const allNodes=this.all('SELECT * FROM topo_nodes WHERE scope=? ORDER BY last_seen DESC,key',scopeId);
    const allEdges=this.all('SELECT * FROM topo_edges WHERE scope=? ORDER BY key',scopeId);
    if(focus.length){
      const wanted=new Set(focus);
      const seed=allNodes.filter(n=>wanted.has(n.key));
      if(seed.length!==wanted.size)throw Error('Unknown focus node');
      const selected=new Map(seed.map(n=>[n.key,n]));
      const edges=allEdges.filter(e=>wanted.has(e.src)||wanted.has(e.dst));
      if(radius===1)for(const edge of edges){for(const key of [edge.src,edge.dst]){const node=allNodes.find(n=>n.key===key);if(node)selected.set(key,node);} }
      const edgeSet=radius===1?edges:allEdges.filter(e=>selected.has(e.src)&&selected.has(e.dst));
      return {scope:{id:scope.id,task:scope.task,epoch:scope.epoch,targets:scope.targets,state:scope.state},nodes:[...selected.values()].map(r=>this.parseNode(r)),edges:edgeSet.map(r=>this.parseEdge(r)),focus:[...focus],radius,total:selected.size,next_offset:null,authority};
    }
    const slice=allNodes.slice(offset,offset+limit);
    const keys=new Set(slice.map(n=>n.key));
    const edges=allEdges.filter(e=>keys.has(e.src)&&keys.has(e.dst));
    return {scope:{id:scope.id,task:scope.task,epoch:scope.epoch,targets:scope.targets,state:scope.state},nodes:slice.map(r=>this.parseNode(r)),edges:edges.map(r=>this.parseEdge(r)),total:allNodes.length,next_offset:offset+slice.length<allNodes.length?offset+slice.length:null,authority};
  }
  diff(scopeId,{after_seq=0,limit=20}={}){
    after_seq=safeInteger(after_seq,0,Number.MAX_SAFE_INTEGER,'after_seq',0);
    limit=safeInteger(limit,1,100,'limit',20);
    const scope=this.scope(scopeId);if(!scope)return {scope:null,events:[],next_after_seq:after_seq,authority};
    const events=this.all('SELECT seq,event_id,at,actor,session_id,work_id,tool_call_id,kind,payload FROM topo_events WHERE scope=? AND seq>? ORDER BY seq ASC LIMIT ?',scopeId,after_seq,limit).map(r=>({...r,payload:parse(r.payload,{})}));
    return {scope,events,next_after_seq:events.length?events.at(-1).seq:after_seq,authority};
  }
  reviewQueue(scopeId,{limit=20}={}){
    limit=safeInteger(limit,1,50,'limit',20);
    const scope=this.scope(scopeId);if(!scope)return {scope:null,items:[],total:0,authority};
    const rows=this.all("SELECT * FROM topo_nodes WHERE scope=? AND review_state='unreviewed' AND risk>=1 ORDER BY risk DESC,last_seen DESC,key LIMIT ?",scopeId,limit);
    const total=this.q("SELECT COUNT(*) AS n FROM topo_nodes WHERE scope=? AND review_state='unreviewed' AND risk>=1",scopeId).n;
    return {scope,items:rows.map(r=>this.parseNode(r)),total,authority};
  }
  review(scopeId,{key,expected_revision,verdict,reason,reviewer}){
    if(typeof key!=='string'||!key)throw Error('Invalid review key');
    if(!positive(expected_revision)||!verdicts.has(verdict))throw Error('Invalid review verdict or revision');
    reason=boundedText(reason,2000,'reason');
    const row=this.nodeRow(scopeId,key);if(!row)throw Error('Review subject unavailable');
    if(row.revision!==expected_revision)throw Error('Review revision conflict');
    const now=Date.now();
    const stale=verdict==='stale'?1:0;
    return this.tx(()=>{
      const changed=this.run('UPDATE topo_nodes SET review_state=?,stale=MAX(stale,?),revision=revision+1,last_seen=? WHERE scope=? AND key=? AND revision=?',verdict,stale,now,scopeId,key,expected_revision);
      if(!changed?.changes)throw Error('Review revision conflict');
      this.run('INSERT INTO topo_reviews(scope,subject,subject_revision,verdict,reason,reviewer,at) VALUES(?,?,?,?,?,?,?)',scopeId,key,expected_revision,verdict,reason,reviewer,now);
      return this.parseNode(this.nodeRow(scopeId,key));
    });
  }
  coverage(scopeId){
    const scope=this.scope(scopeId);if(!scope)return {scope:null,items:[],authority};
    return {scope,items:this.all('SELECT * FROM topo_coverage WHERE scope=? ORDER BY surface,module',scopeId),authority};
  }
  snapshot(scopeId,{mode='target',limit=120}={}){
    if(!['target','exploration'].includes(mode))throw Error('Invalid snapshot mode');
    if(!Number.isInteger(limit)||limit<1||limit>1000)throw Error('Invalid snapshot limit');
    const scope=this.scope(scopeId);
    if(!scope)return {scope:null,mode,nodes:[],edges:[],episodes:null,coverage:[],frontier:[],reviewQueue:[],candidateCount:0,truncated:false,selected:{nodes:0,edges:0},totals:{nodes:0,edges:0},byKind:{},reviewQueueCount:0,authority};
    const rawNodes=this.all('SELECT * FROM topo_nodes WHERE scope=?',scopeId);
    const rawEdges=this.all('SELECT * FROM topo_edges WHERE scope=? ORDER BY key',scopeId);
    const parsedNodes=rawNodes.map(r=>this.parseNode(r));
    const parsedEdges=rawEdges.map(r=>this.parseEdge(r));
    const {touchesByTarget}=summarizeCrossGraph(parsedNodes,parsedEdges);

    const allowed=mode==='target'?targetKindSet:explorationKindSet;
    const ranks=mode==='target'
      ?{'web.origin':0,'net.service':0,'artifact.file':0,'rev.binary':1,'artifact.member':1,'web.endpoint':1,'rev.function':2,'web.parameter':2}
      :{intent:0,finding:1,attempt:1,observation:2};
    const candidates=parsedNodes.filter(row=>allowed.has(row.kind));
    let selected;
    if(mode==='exploration'){
      const intents=candidates.filter(row=>row.kind==='intent');
      const findings=candidates.filter(row=>row.kind==='finding');
      const attempts=candidates.filter(row=>row.kind==='attempt').sort((a,b)=>(b.last_seen-a.last_seen)||a.key.localeCompare(b.key));
      const yields=parsedEdges.filter(row=>row.kind==='YIELDS');
      const selectedRows=[...intents,...findings],chosen=new Set(selectedRows.map(row=>row.key));
      const maxAttempts=Math.max(0,Math.min(attempts.length,Math.floor((limit-selectedRows.length)/2)));
      for(const attempt of attempts.slice(0,maxAttempts)){selectedRows.push(attempt);chosen.add(attempt.key);}
      for(const edge of yields){
        if(!chosen.has(edge.src)||selectedRows.length>=limit)continue;
        const row=candidates.find(item=>item.key===edge.dst);
        if(row&&!chosen.has(row.key)){selectedRows.push(row);chosen.add(row.key);}
      }
      selected=selectedRows.slice(0,limit);
    }else{
      const scoreFn=node=>{
        if(node.kind!=='rev.function')return 0;
        if(node.attrs?.boilerplate)return 3;
        if(node.attrs?.analyzed)return 0;
        if(node.attrs?.called_in_text)return 1;
        return 2;
      };
      selected=candidates.sort((a,b)=>
        ((ranks[a.kind]??2)-(ranks[b.kind]??2))||
        (scoreFn(a)-scoreFn(b))||
        ((touchesByTarget.get(b.key)?.count??0)-(touchesByTarget.get(a.key)?.count??0))||
        (b.last_seen-a.last_seen)||
        a.key.localeCompare(b.key)
      ).slice(0,limit);
    }
    const keys=new Set(selected.map(row=>row.key));
    const allowedEdgeKinds=mode==='target'
      ?new Set(['HAS_ENDPOINT','HAS_PARAMETER','HAS_FUNCTION','CALLS','CONTAINS','TARGETS','DERIVED_FROM'])
      :new Set(['SPAWNS','YIELDS','SUPPORTS','PROVES']);
    const edges=parsedEdges.filter(row=>allowedEdgeKinds.has(row.kind)&&keys.has(row.src)&&keys.has(row.dst));
    const enrichedNodes=selected.map(node=>{
      const touch=touchesByTarget.get(node.key);
      const isStep=['intent','attempt','observation'].includes(node.kind);
      const zh=isStep?translateStepLabel(node.label,{isObservation:node.kind==='observation'}):null;
      return {
        ...node,
        ...(zh&&zh!==node.label?{label_zh:zh}:{}),
        ...(touch?{touch:{count:touch.count,errorCount:touch.errorCount,lastAt:touch.lastAt,sampleAttempts:touch.sampleAttempts}}:{})
      };
    });
    const byKind={};for(const row of rawNodes)byKind[row.kind]=(byKind[row.kind]??0)+1;
    const episodes=mode==='exploration'?buildEpisodeGraph(parsedNodes,parsedEdges):null;
    const coverage=this.all('SELECT surface,module,status,reason,inputs,outputs,at FROM topo_coverage WHERE scope=? ORDER BY surface,module',scopeId);
    const frontier=this.frontier(scopeId,{limit:20}).items;
    const reviewQueue=this.reviewQueue(scopeId,{limit:20}).items;
    return {
      scope:{id:scope.id,task:scope.task,epoch:scope.epoch,targets:scope.targets,state:scope.state},
      mode,
      nodes:enrichedNodes,
      edges,
      episodes,
      coverage,
      frontier,
      reviewQueue,
      candidateCount:candidates.length,
      truncated:selected.length<candidates.length,
      selected:{nodes:selected.length,edges:edges.length},
      totals:{nodes:rawNodes.length,edges:rawEdges.length},
      byKind,
      reviewQueueCount:this.q("SELECT COUNT(*) AS n FROM topo_nodes WHERE scope=? AND review_state='unreviewed' AND risk>=1",scopeId).n,
      authority
    };
  }
  health(){
    return {version:SCHEMA_VERSION,projector_version:PROJECTOR_VERSION,path:this.file,scopes:this.q('SELECT COUNT(*) AS n FROM topo_scopes').n,nodes:this.q('SELECT COUNT(*) AS n FROM topo_nodes').n,edges:this.q('SELECT COUNT(*) AS n FROM topo_edges').n,events:this.q('SELECT COUNT(*) AS n FROM topo_events').n};
  }
  close(){if(this.closed)return;this.closed=true;this.db.close();}
}

function isReviewState(value){return reviewStates.includes(value);}
