/** Phase 0 host-side exploration map. This store is not a fact authority. */
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';

export const SCHEMA_VERSION=1;
export const actions=['health','schema','overview','view','diff','review_queue','review','coverage'];
export const nodeKinds=['intent','attempt','observation','web.origin','web.endpoint','web.parameter','rev.binary','rev.function','artifact.file'];
export const reviewStates=['unreviewed','reviewed','needs_evidence','rejected','duplicate','stale'];
const verdicts=new Set(['reviewed','needs_evidence','rejected','duplicate','stale']);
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
  ensureScope({task,owner,epoch,targets}){
    for(const [kind,value] of [['task',task],['owner',owner],['epoch',epoch]])if(typeof value!=='string'||!value||value.length>300)throw Error('Invalid '+kind);
    if(!Array.isArray(targets))throw Error('Targets must be an array');
    const id=task+':'+epoch,now=Date.now(),targetsJson=JSON.stringify(targets);
    const old=this.q('SELECT id,targets,state FROM topo_scopes WHERE id=?',id);
    if(!old){
      this.run('INSERT INTO topo_scopes VALUES(?,?,?,?,?,?,?,?)',id,task,owner,epoch,targetsJson,'running',now,now);
      return {id,task,owner,epoch,targets,state:'running',created_at:now,updated_at:now};
    }
    if(old.targets!==targetsJson)this.run("UPDATE topo_scopes SET targets=?,state='stale',updated_at=? WHERE id=?",targetsJson,now,id);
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
    if(!nodeKinds.includes(kind))throw Error('Unsupported Phase 0 node kind');
    if(!isReviewState(reviewState))throw Error('Invalid review state');
    if(!nonNegative(risk)||risk>2)throw Error('Invalid risk');
    const attrsJson=JSON.stringify(attrs??{});
    this.run(`INSERT INTO topo_nodes(scope,key,kind,label,attrs,origin,review_state,risk,stale,conflict,source,evidence_refs,memory_refs,revision,first_seen,last_seen)
      VALUES(?,?,?,?,?,?,?,?,0,0,?,?,?,1,?,?)
      ON CONFLICT(scope,key) DO UPDATE SET label=excluded.label,attrs=excluded.attrs,review_state=topo_nodes.review_state,risk=excluded.risk,source=excluded.source,evidence_refs=excluded.evidence_refs,memory_refs=excluded.memory_refs,revision=topo_nodes.revision+1,last_seen=excluded.last_seen`,
      scope,key,kind,boundedText(label,500,'label'),attrsJson,origin,reviewState,risk,boundedText(source,200,'source'),JSON.stringify(evidenceRefs),JSON.stringify(memoryRefs),now,now);
  }
  upsertEdge(scope,now,{key,kind,src,dst,origin,reviewState='unreviewed',risk=0,source,evidenceRefs=[],memoryRefs=[]}){
    if(typeof key!=='string'||!key||key.length>500)throw Error('Invalid edge key');
    if(!nodeKinds.length||typeof kind!=='string'||!kind||kind.length>80)throw Error('Invalid edge kind');
    if(typeof src!=='string'||typeof dst!=='string'||!src||!dst)throw Error('Invalid edge endpoints');
    if(!isReviewState(reviewState))throw Error('Invalid review state');
    if(!nonNegative(risk)||risk>2)throw Error('Invalid risk');
    this.run(`INSERT INTO topo_edges(scope,key,kind,src,dst,origin,review_state,risk,stale,conflict,source,evidence_refs,memory_refs,revision,first_seen,last_seen)
      VALUES(?,?,?,?,?,?,?,?,0,0,?,?,?,1,?,?)
      ON CONFLICT(scope,key) DO UPDATE SET kind=excluded.kind,src=excluded.src,dst=excluded.dst,origin=excluded.origin,review_state=topo_edges.review_state,risk=excluded.risk,source=excluded.source,evidence_refs=excluded.evidence_refs,memory_refs=excluded.memory_refs,revision=topo_edges.revision+1,last_seen=excluded.last_seen`,
      scope,key,kind,src,dst,origin,reviewState,risk,boundedText(source,200,'source'),JSON.stringify(evidenceRefs),JSON.stringify(memoryRefs),now,now);
  }
  recordToolResult({task,owner,epoch,targets,work,sessionId,callId,toolName,isError,derived,actionLabel}){
    if(!work||typeof work!=='object'||typeof work.id!=='string')throw Error('Missing work context');
    if(typeof sessionId!=='string'||!sessionId)throw Error('Missing Solver session');
    if(typeof callId!=='string'||!callId)throw Error('Missing tool call id');
    if(typeof toolName!=='string'||!toolName||toolName.length>200)throw Error('Invalid tool name');
    if(actionLabel!==undefined&&(typeof actionLabel!=='string'||!actionLabel||actionLabel.length>500))throw Error('Invalid action label');
    if(derived!==undefined&&(!derived||typeof derived!=='object'||!Array.isArray(derived.nodes??[])||!Array.isArray(derived.edges??[])))throw Error('Invalid derived topology events');
    const derivedNodes=derived?.nodes??[],derivedEdges=derived?.edges??[];
    const eventId='tool:'+sessionId+':'+callId,now=Date.now();
    const action=actionLabel??toolName;
    return this.tx(()=>{
      const scope=this.ensureScope({task,owner,epoch,targets});
      const event=this.run('INSERT OR IGNORE INTO topo_events(event_id,scope,at,actor,session_id,work_id,tool_call_id,kind,payload) VALUES(?,?,?,?,?,?,?,?,?)',
        eventId,scope.id,now,'solver',sessionId,work.id,callId,'tool_result',JSON.stringify({tool_name:toolName,action_label:action,is_error:!!isError,work_id:work.id,session_id:sessionId,...(derivedNodes.length||derivedEdges.length?{derived:{nodes:derivedNodes,edges:derivedEdges}}:{})}));
      if(!event.changes)return {duplicate:true,event_id:eventId,scope:scope.id};
      const workKey=typeof work.key==='string'?work.key:work.id;
      const intentKey='intent:'+work.id,attemptKey='attempt:'+sessionId+':'+callId,observationKey='observation:'+sessionId+':'+callId;
      const evidence='tool:'+sessionId+':'+callId;
      this.upsertNode(scope.id,now,{key:intentKey,kind:'intent',label:'Intent '+workKey,attrs:{work_id:work.id,work_key:workKey,state:work.state??null,role:work.role??'solver'},origin:'observed',source:'analysis-orchestration',evidenceRefs:['orchestration:'+work.id]});
      this.upsertNode(scope.id,now,{key:attemptKey,kind:'attempt',label:action,attrs:{tool_name:toolName,is_error:!!isError,work_id:work.id,session_id:sessionId},origin:'observed',source:'host.tools.result',evidenceRefs:[evidence]});
      this.upsertNode(scope.id,now,{key:observationKey,kind:'observation',label:action+' result',attrs:{tool_name:toolName,is_error:!!isError},origin:'observed',source:'host.tools.result',evidenceRefs:[evidence]});
      this.upsertEdge(scope.id,now,{key:intentKey+'>'+attemptKey,kind:'SPAWNS',src:intentKey,dst:attemptKey,origin:'observed',source:'host.tools.result',evidenceRefs:[evidence]});
      this.upsertEdge(scope.id,now,{key:attemptKey+'>'+observationKey,kind:'YIELDS',src:attemptKey,dst:observationKey,origin:'observed',source:'host.tools.result',evidenceRefs:[evidence]});
      for(const node of derivedNodes){
        this.upsertNode(scope.id,now,{key:node.key,kind:node.kind,label:node.label,attrs:node.attrs??{},origin:node.origin??'observed',reviewState:node.reviewState??'unreviewed',risk:node.risk??0,source:node.source??'ctf-topology',evidenceRefs:node.evidenceRefs??[evidence],memoryRefs:node.memoryRefs??[]});
      }
      for(const edge of derivedEdges){
        if(!this.nodeRow(scope.id,edge.src)||!this.nodeRow(scope.id,edge.dst))continue;
        this.upsertEdge(scope.id,now,{key:edge.key,kind:edge.kind,src:edge.src,dst:edge.dst,origin:edge.origin??'observed',reviewState:edge.reviewState??'unreviewed',risk:edge.risk??0,source:edge.source??'ctf-topology',evidenceRefs:edge.evidenceRefs??[evidence],memoryRefs:edge.memoryRefs??[]});
      }
      return {duplicate:false,event_id:eventId,scope:scope.id};
    });
  }
  parseNode(row){
    if(!row)return null;
    return {key:row.key,kind:row.kind,label:row.label,attrs:parse(row.attrs,{}),origin:row.origin,review_state:row.review_state,risk:row.risk,stale:!!row.stale,conflict:!!row.conflict,source:row.source,evidence_refs:parse(row.evidence_refs,[]),memory_refs:parse(row.memory_refs,[]),revision:row.revision,first_seen:row.first_seen,last_seen:row.last_seen};
  }
  parseEdge(row){
    if(!row)return null;
    return {key:row.key,kind:row.kind,src:row.src,dst:row.dst,origin:row.origin,review_state:row.review_state,risk:row.risk,stale:!!row.stale,conflict:!!row.conflict,source:row.source,evidence_refs:parse(row.evidence_refs,[]),memory_refs:parse(row.memory_refs,[]),revision:row.revision,first_seen:row.first_seen,last_seen:row.last_seen};
  }
  overview(scopeId){
    const scope=this.scope(scopeId);
    if(!scope)return {scope:null,counts:{nodes:0,edges:0,events:0},latest_events:[],review_queue_count:0,authority};
    const byKind=Object.fromEntries(this.all('SELECT kind,COUNT(*) AS n FROM topo_nodes WHERE scope=? GROUP BY kind ORDER BY kind',scopeId).map(r=>[r.kind,r.n]));
    const byReview=Object.fromEntries(this.all('SELECT review_state,COUNT(*) AS n FROM topo_nodes WHERE scope=? GROUP BY review_state ORDER BY review_state',scopeId).map(r=>[r.review_state,r.n]));
    const counts={nodes:this.q('SELECT COUNT(*) AS n FROM topo_nodes WHERE scope=?',scopeId).n,edges:this.q('SELECT COUNT(*) AS n FROM topo_edges WHERE scope=?',scopeId).n,events:this.q('SELECT COUNT(*) AS n FROM topo_events WHERE scope=?',scopeId).n};
    const latest_events=this.all('SELECT seq,event_id,at,actor,session_id,work_id,tool_call_id,kind,payload FROM topo_events WHERE scope=? ORDER BY seq DESC LIMIT 10',scopeId).map(r=>({...r,payload:parse(r.payload,{})}));
    const review_queue_count=this.q("SELECT COUNT(*) AS n FROM topo_nodes WHERE scope=? AND review_state='unreviewed' AND risk>=1",scopeId).n;
    return {scope,counts,byKind,byReview,review_queue_count,latest_events,authority};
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
      this.run('UPDATE topo_nodes SET review_state=?,stale=MAX(stale,?),revision=revision+1,last_seen=? WHERE scope=? AND key=? AND revision=?',verdict,stale,now,scopeId,key,expected_revision);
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
    if(!scope)return {scope:null,mode,nodes:[],edges:[],candidateCount:0,truncated:false,selected:{nodes:0,edges:0},totals:{nodes:0,edges:0},byKind:{},reviewQueueCount:0,authority};
    const allowed=mode==='target'?new Set(['web.origin','web.endpoint','web.parameter','rev.binary','rev.function','artifact.file']):new Set(['intent','attempt','observation']);
    const ranks=mode==='target'?{'web.origin':0,'rev.binary':0,'artifact.file':0,'web.endpoint':1,'rev.function':1,'web.parameter':2}:{intent:0,attempt:1,observation:2};
    const nodes=this.all('SELECT * FROM topo_nodes WHERE scope=?',scopeId),allEdges=this.all('SELECT * FROM topo_edges WHERE scope=? ORDER BY key',scopeId);
    const candidates=nodes.filter(row=>allowed.has(row.kind));
    let selected;
    if(mode==='exploration'){
      const intents=candidates.filter(row=>row.kind==='intent');
      const attempts=candidates.filter(row=>row.kind==='attempt').sort((a,b)=>(b.last_seen-a.last_seen)||a.key.localeCompare(b.key));
      const yields=allEdges.filter(row=>row.kind==='YIELDS');
      const selectedRows=[...intents],chosen=new Set(intents.map(row=>row.key));
      const maxAttempts=Math.max(0,Math.min(attempts.length,Math.floor((limit-selectedRows.length)/2)));
      for(const attempt of attempts.slice(0,maxAttempts)){selectedRows.push(attempt);chosen.add(attempt.key);}
      for(const edge of yields){
        if(!chosen.has(edge.src)||selectedRows.length>=limit)continue;
        const row=candidates.find(item=>item.key===edge.dst);
        if(row&&!selectedRows.some(item=>item.key===row.key)){selectedRows.push(row);chosen.add(row.key);}
      }
      selected=selectedRows.slice(0,limit);
    }else{
      selected=candidates.sort((a,b)=>(ranks[a.kind]-ranks[b.kind])||(b.last_seen-a.last_seen)||a.key.localeCompare(b.key)).slice(0,limit);
    }
    const keys=new Set(selected.map(row=>row.key));
    const edgeKinds=mode==='target'?new Set(['HAS_ENDPOINT','HAS_PARAMETER','HAS_FUNCTION']):new Set(['SPAWNS','YIELDS']);
    const edges=allEdges.filter(row=>edgeKinds.has(row.kind)&&keys.has(row.src)&&keys.has(row.dst));
    const byKind={};for(const row of nodes)byKind[row.kind]=(byKind[row.kind]??0)+1;
    return {
      scope:{id:scope.id,task:scope.task,epoch:scope.epoch,targets:scope.targets,state:scope.state},
      mode,
      nodes:selected.map(row=>this.parseNode(row)),
      edges:edges.map(row=>this.parseEdge(row)),
      candidateCount:candidates.length,
      truncated:selected.length<candidates.length,
      selected:{nodes:selected.length,edges:edges.length},
      totals:{nodes:nodes.length,edges:this.q('SELECT COUNT(*) AS n FROM topo_edges WHERE scope=?',scopeId).n},
      byKind,
      reviewQueueCount:this.q("SELECT COUNT(*) AS n FROM topo_nodes WHERE scope=? AND review_state='unreviewed' AND risk>=1",scopeId).n,
      authority
    };
  }
  health(){
    return {version:SCHEMA_VERSION,path:this.file,scopes:this.q('SELECT COUNT(*) AS n FROM topo_scopes').n,nodes:this.q('SELECT COUNT(*) AS n FROM topo_nodes').n,edges:this.q('SELECT COUNT(*) AS n FROM topo_edges').n,events:this.q('SELECT COUNT(*) AS n FROM topo_events').n};
  }
  close(){if(this.closed)return;this.closed=true;this.db.close();}
}

function isReviewState(value){return reviewStates.includes(value);}
