import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {shardDbPath} from '../state-pool.mjs';

// This token authenticates a local DSH host, not the model. Principals are derived
// from native session headers and authoritative state, never accepted as tool args.
export class ReOwner {
  constructor({ownerRoot,stateRoot,realm,rpcMs=5000,drainMs=7000}){
    this.root=fs.realpathSync(ownerRoot);this.stateRoot=fs.realpathSync(stateRoot);this.realm=realm;this.rpcMs=rpcMs;this.drainMs=drainMs;
    if(typeof realm!=='string'||!realm)throw Error('Explicit RE realm required');
    this.db=new DatabaseSync(path.join(this.stateRoot,'state.sqlite3'),{readOnly:true});
    this.db.exec('PRAGMA busy_timeout=3000');
    this.shards=new Map();
  }
  dbFor(task){
    if(!task)return this.db;
    const cached=this.shards.get(task);
    if(cached)return cached;
    try{
      const file=shardDbPath(this.stateRoot,task);
      if(fs.existsSync(file)){
        const db=new DatabaseSync(file,{readOnly:true});
        db.exec('PRAGMA busy_timeout=3000');
        this.shards.set(task,db);
        return db;
      }
    }catch{}
    return this.db;
  }
  q(sql,...args){return this.db.prepare(sql).get(...args);}
  all(sql,...args){return this.db.prepare(sql).all(...args);}
  has(table,db=this.db){return !!db.prepare("SELECT name FROM sqlite_master WHERE name=?").get(table);}
  parent(owner,task){
    if(typeof owner!=='string'||typeof task!=='string')throw Error('Experiment scope unavailable');
    if(this.q('SELECT task FROM sessions WHERE id=?',owner)?.task!==task)throw Error('Experiment scope unavailable');
    const tdb=this.dbFor(task);
    return {realm:this.realm,owner,actor:owner,task,work:null,role:'parent',targets:tdb.prepare('SELECT id,MAX(generation) AS generation FROM targets WHERE task=? GROUP BY id ORDER BY id').all(task)};
  }
  principal(agent){
    const h=agent?.session?.header;if(!h?.id)throw Error('Native session required');
    if(h.origin!=='subagent'){
      const task=this.q('SELECT task FROM sessions WHERE id=?',h.id)?.task;
      return this.parent(h.id,task);
    }
    let tdb=this.db;
    if(this.has('child_routes')){
      const route=this.q("SELECT task FROM child_routes WHERE child=? AND kind='orch'",h.id);
      if(route?.task)tdb=this.dbFor(route.task);
    }
    if(!this.has('orch_work',tdb))throw Error('Experiment scope unavailable');
    const rows=tdb.prepare("SELECT task,id,data FROM orch_work WHERE json_extract(data,'$.child')=?").all(h.id);
    if(rows.length!==1)throw Error('Experiment scope unavailable');
    const row=rows[0];
    tdb=this.dbFor(row.task);
    const w=JSON.parse(row.data),run=tdb.prepare('SELECT owner,data FROM orch_runs WHERE task=?').get(row.task),r=run?{...JSON.parse(run.data),owner:run.owner}:null;
    if(!r||w.role==='observer'||!w.tools?.includes('dsh_re_experiment'))throw Error('Managed experiment capability was not granted');
    return {...this.parent(r.owner,row.task),role:'solver',actor:h.id,work:row.id,targets:r.targets};
  }
  rpc(p,action,options){
    return new Promise((resolve,reject)=>{
      let data='',done=false,socket;
      const finish=(error,value)=>{if(done)return;done=true;socket?.destroy();error?reject(error):resolve(value);};
      try{
        const request=JSON.stringify({token:fs.readFileSync(path.join(this.root,'token'),'utf8').trim(),principal:p,action,options})+'\n';
        if(Buffer.byteLength(request)>131072)throw Error('RE request exceeds transport budget; use explicit input file references');
        socket=net.createConnection({path:path.join(this.root,'owner.sock')},()=>socket.write(request));
        socket.setEncoding('utf8');socket.setTimeout(this.rpcMs,()=>finish(Error('re_owner_unavailable: wait expired; query the same operation_id, never invent a replacement launch')));
        socket.on('data',chunk=>{data+=chunk;if(Buffer.byteLength(data)>131072)return finish(Error('RE response exceeds transport budget'));
          if(data.includes('\n'))try{const r=JSON.parse(data.slice(0,data.indexOf('\n')));r.ok?finish(null,r.value):finish(Error(r.error));}catch(e){finish(e);}});
        socket.on('error',()=>finish(Error('re_owner_unavailable: connection failed; launch outcome may be unknown; query the same operation_id')));
        socket.on('end',()=>{if(!done)finish(Error('re_owner_unavailable: response lost; do not automatically replay'))});
      }catch(e){finish(e);}
    });
  }
  async command(agent,action,options){
    const p=this.principal(agent);
    const tdb=this.dbFor(p.task);
    if(action==='submit'&&p.role==='parent'&&this.has('orch_runs',tdb)){
      const row=tdb.prepare('SELECT data FROM orch_runs WHERE task=?').get(p.task);
      if(row&&JSON.parse(row.data).state==='enabled')throw Error('Coordinator delegates execution to a Solver');
    }
    return this.rpc(p,action,options);
  }
  async drain(task,target=null,owner=null,work=null){
    const tdb=this.dbFor(task);
    if(!this.has('analysis_native_jobs',tdb))return;
    const rows=tdb.prepare('SELECT owner,data FROM analysis_native_jobs WHERE task=?').all(task).map(r=>({...r,data:JSON.parse(r.data)}))
      .filter(r=>r.data.kind==='re_owner'&&['launching','running','stopping','cleanup_unknown'].includes(r.data.status)&&(!owner||r.owner===owner)&&(!work||r.data.work===work)&&(!target||r.data.target_basis?.some(t=>t.id===target)));
    const deadline=Date.now()+this.drainMs;
    for(const row of rows){
      if(row.data.owner_root!==this.root)throw Error('RE job belongs to a different shared owner root; cleanup unconfirmed');
      const p=this.parent(row.owner,task),o={job:row.data.job_id};let j=await this.rpc(p,'cancel',o);
      while(!['finished','failed','cancelled'].includes(j.state)&&Date.now()<deadline){await new Promise(r=>setTimeout(r,50));j=await this.rpc(p,'status',o);}
      if(!['finished','failed','cancelled'].includes(j.state))throw Error('RE cleanup unconfirmed; keep task and resource state until reconciled');
    }
  }
  close(){
    for(const db of this.shards.values()){try{db.close();}catch{}}
    this.shards.clear();
    this.db.close();
  }
}
