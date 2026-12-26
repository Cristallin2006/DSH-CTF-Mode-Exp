/** Read-only access to the experimental orchestration and analysis state (supports per-task shards and legacy single-DB). */
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {targetHintsFromJson,mergeHints} from './hints.mjs';
import {shardDbPath} from '../state-pool.mjs';

const safeWorkspaceRe=/(?:\/root\/(?:src|jinghuabei)\/[A-Za-z0-9_./-]+|\/mnt\/[a-z]\/[A-Za-z0-9_./ ()-]+)/g;

function extractWorkQuestionHints(workRows){
  const workspaces=new Set(),files=[];
  for(const row of workRows){
    const q=String(row?.question??'');
    for(const m of q.matchAll(safeWorkspaceRe)){
      const candidate=m[0].replace(/[.,;:)'"]+$/,'').trim();
      if(!candidate||candidate.includes('/.dsh/'))continue;
      try{
        if(!fs.existsSync(candidate))continue;
        const st=fs.statSync(candidate);
        if(st.isDirectory())workspaces.add(candidate.replace(/\/+$/,''));
        else if(st.isFile()){
          files.push({path:candidate,bytes:st.size});
          workspaces.add(path.dirname(candidate));
        }
      }catch{}
    }
  }
  return {origins:[],hosts:[],hostnames:[],files,workspaces:[...workspaces],services:[]};
}

export class AnalysisReader{
  constructor(root){
    this.root=root;
    this.file=path.join(root,'state.sqlite3');
    this.db=null;
    this.tables=new Set();
    this.shards=new Map();
  }
  tablesOf(db){
    return new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name));
  }
  open(){
    if(this.db)return this.db;
    if(!fs.existsSync(this.file))return null;
    let db;
    try{db=new DatabaseSync(this.file,{readOnly:true});db.exec('PRAGMA busy_timeout=5000');}
    catch{return null;}
    try{
      const have=this.tablesOf(db);
      const shardedIndex=have.has('task_shards')||have.has('orch_run_index');
      if(!shardedIndex&&!(have.has('orch_runs')&&have.has('orch_work'))){db.close();return null;}
      this.tables=have;
    }catch{try{db.close();}catch{}return null;}
    this.db=db;
    return db;
  }
  dbForTask(task){
    if(typeof task!=='string'||!task)return this.open()?{db:this.db,tables:this.tables}:null;
    const existing=this.shards.get(task);
    if(existing)return existing;
    try{
      const file=shardDbPath(this.root,task);
      if(fs.existsSync(file)){
        const db=new DatabaseSync(file,{readOnly:true});
        db.exec('PRAGMA busy_timeout=5000');
        const entry={db,tables:this.tablesOf(db)};
        this.shards.set(task,entry);
        return entry;
      }
    }catch{}
    return this.open()?{db:this.db,tables:this.tables}:null;
  }
  hasTable(name,task=null){
    const target=task?this.dbForTask(task):(this.open()?{db:this.db,tables:this.tables}:null);
    return !!target&&target.tables.has(name);
  }
  parse(row,field='data'){
    if(!row||typeof row[field]!=='string')return null;
    try{return JSON.parse(row[field]);}catch{return null;}
  }
  runForOwner(owner){
    if(typeof owner!=='string'||!owner)return null;
    const db=this.open();if(!db)return null;
    try{
      if(this.tables.has('orch_run_index')){
        for(const idx of db.prepare('SELECT task FROM orch_run_index WHERE owner=? ORDER BY updated_at DESC').all(owner)){
          const found=this.runByTask(idx.task);
          if(found&&found.owner===owner)return found;
        }
      }
      if(this.tables.has('orch_runs')){
        const row=db.prepare('SELECT task,owner,data FROM orch_runs WHERE owner=? ORDER BY rowid DESC LIMIT 1').get(owner);
        const run=this.parse(row);
        return run?{task:row.task,owner:row.owner,run}:null;
      }
      return null;
    }catch{return null;}
  }
  runByTask(task){
    if(typeof task!=='string'||!task)return null;
    const target=this.dbForTask(task);
    if(!target||!target.tables.has('orch_runs'))return null;
    try{
      const row=target.db.prepare('SELECT task,owner,data FROM orch_runs WHERE task=?').get(task);
      const run=this.parse(row);
      return run?{task:row.task,owner:row.owner,run}:null;
    }catch{return null;}
  }
  allRuns(){
    const db=this.open();if(!db)return [];
    try{
      const seen=new Set(),out=[];
      if(this.tables.has('orch_run_index')){
        for(const row of db.prepare('SELECT task FROM orch_run_index ORDER BY updated_at ASC').all()){
          if(row.task&&!seen.has(row.task)){
            seen.add(row.task);
            const found=this.runByTask(row.task);
            if(found)out.push(found);
          }
        }
      }
      if(this.tables.has('task_shards')){
        for(const row of db.prepare('SELECT task FROM task_shards ORDER BY created_at ASC').all()){
          if(row.task&&!seen.has(row.task)){
            seen.add(row.task);
            const found=this.runByTask(row.task);
            if(found)out.push(found);
          }
        }
      }
      if(this.tables.has('orch_runs')){
        for(const row of db.prepare('SELECT task,owner,data FROM orch_runs ORDER BY rowid ASC').all()){
          if(row.task&&!seen.has(row.task)){
            seen.add(row.task);
            const run=this.parse(row);
            if(run)out.push({task:row.task,owner:row.owner,run});
          }
        }
      }
      return out;
    }catch{return [];}
  }
  worksForTask(task,epoch=null){
    if(typeof task!=='string'||!task)return [];
    const target=this.dbForTask(task);
    if(!target||!target.tables.has('orch_work'))return [];
    try{
      const rows=epoch
        ?target.db.prepare('SELECT id,task,epoch,work_key,data FROM orch_work WHERE task=? AND epoch=? ORDER BY rowid ASC').all(task,epoch)
        :target.db.prepare('SELECT id,task,epoch,work_key,data FROM orch_work WHERE task=? ORDER BY rowid ASC').all(task);
      return rows.map(row=>({id:row.id,task:row.task,epoch:row.epoch,work_key:row.work_key,work:this.parse(row)})).filter(item=>item.work);
    }catch{return [];}
  }
  workByChild(child){
    if(typeof child!=='string'||!child)return null;
    const db=this.open();if(!db)return null;
    try{
      if(this.tables.has('child_routes')){
        const route=db.prepare("SELECT task FROM child_routes WHERE child=? AND kind='orch'").get(child);
        if(route?.task){
          const target=this.dbForTask(route.task);
          if(target?.tables.has('orch_work')){
            const row=target.db.prepare("SELECT task,epoch,data FROM orch_work WHERE json_extract(data,'$.child')=? ORDER BY rowid DESC LIMIT 1").get(child);
            const work=this.parse(row);
            if(work)return {task:row.task,epoch:row.epoch,work};
          }
        }
      }
      if(this.tables.has('orch_work')){
        const row=db.prepare("SELECT task,epoch,data FROM orch_work WHERE json_extract(data,'$.child')=? ORDER BY rowid DESC LIMIT 1").get(child);
        const work=this.parse(row);
        if(work)return {task:row.task,epoch:row.epoch,work};
      }
      return null;
    }catch{return null;}
  }
  taskHints(task){
    if(typeof task!=='string'||!task)return {origins:[],hosts:[],hostnames:[],files:[],workspaces:[],services:[]};
    const target=this.dbForTask(task);if(!target)return {origins:[],hosts:[],hostnames:[],files:[],workspaces:[],services:[]};
    try{
      const values=[];
      if(target.tables.has('tasks')){
        const taskRow=target.db.prepare('SELECT data FROM tasks WHERE id=?').get(task);
        if(taskRow?.data)values.push(JSON.parse(taskRow.data));
      }
      if(target.tables.has('targets')){
        for(const row of target.db.prepare('SELECT data FROM targets WHERE task=?').all(task))if(row?.data)values.push(JSON.parse(row.data));
      }
      const base=targetHintsFromJson(...values);
      const works=this.worksForTask(task).map(item=>item.work);
      return mergeHints(base,extractWorkQuestionHints(works));
    }catch{return {origins:[],hosts:[],hostnames:[],files:[],workspaces:[],services:[]};}
  }
  taskStructuredState(task,epoch=null){
    if(typeof task!=='string'||!task)return null;
    const target=this.dbForTask(task);if(!target)return null;
    const runInfo=this.runByTask(task);
    const hints=this.taskHints(task);
    const works=this.worksForTask(task,epoch??runInfo?.run?.epoch??null);
    const targetRows=[];
    if(target.tables.has('targets')){
      try{
        for(const row of target.db.prepare('SELECT * FROM targets WHERE task=?').all(task)){
          const data=this.parse(row);
          if(data)targetRows.push({id:row.id??'target',generation:row.generation??1,data});
        }
      }catch{}
    }
    const records=[];
    if(target.tables.has('records')){
      try{
        for(const row of target.db.prepare('SELECT id,kind,data FROM records WHERE task=? ORDER BY rowid ASC').all(task)){
          const data=this.parse(row);
          if(data)records.push({id:row.id,kind:row.kind,data});
        }
      }catch{}
    }
    const artifacts=[];
    if(target.tables.has('artifacts')&&hints.workspaces?.length){
      try{
        for(const row of target.db.prepare('SELECT hash,data FROM artifacts').all()){
          const data=this.parse(row);
          const p=typeof data?.path==='string'?data.path:'';
          if(p&&hints.workspaces.some(ws=>p===ws||p.startsWith(ws+'/'))){
            artifacts.push({sha256:String(data.sha256??row.hash??'').toLowerCase(),path:p,bytes:Number.isSafeInteger(data.size)?data.size:(Number.isSafeInteger(data.bytes)?data.bytes:null)});
          }
        }
      }catch{}
    }
    return {run:runInfo?.run??null,owner:runInfo?.owner??null,hints,works,targetRows,records,artifacts};
  }
  close(){
    for(const entry of this.shards.values()){try{entry.db.close();}catch{}}
    this.shards.clear();
    if(this.db){try{this.db.close();}catch{}this.db=null;}
  }
}
