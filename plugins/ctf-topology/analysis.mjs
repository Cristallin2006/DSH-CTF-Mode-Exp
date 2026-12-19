/** Read-only access to the existing experimental orchestration state. */
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {targetHintsFromJson} from './hints.mjs';

const required=new Set(['orch_runs','orch_work']);

export class AnalysisReader{
  constructor(root){
    this.root=root;
    this.file=path.join(root,'state.sqlite3');
    this.db=null;
  }
  open(){
    if(this.db)return this.db;
    if(!fs.existsSync(this.file))return null;
    let db;
    try{db=new DatabaseSync(this.file,{readOnly:true});db.exec('PRAGMA busy_timeout=5000');}
    catch{return null;}
    try{
      const have=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name));
      if(![...required].every(name=>have.has(name))){db.close();return null;}
    }catch{try{db.close();}catch{}return null;}
    this.db=db;
    return db;
  }
  parse(row){
    if(!row)return null;
    try{return JSON.parse(row.data);}catch{return null;}
  }
  runForOwner(owner){
    if(typeof owner!=='string'||!owner)return null;
    const db=this.open();if(!db)return null;
    try{
      const row=db.prepare('SELECT task,owner,data FROM orch_runs WHERE owner=? ORDER BY rowid DESC LIMIT 1').get(owner);
      const run=this.parse(row);
      return run?{task:row.task,owner:row.owner,run}:null;
    }catch{return null;}
  }
  runByTask(task){
    const db=this.open();if(!db)return null;
    try{
      const row=db.prepare('SELECT task,owner,data FROM orch_runs WHERE task=?').get(task);
      const run=this.parse(row);
      return run?{task:row.task,owner:row.owner,run}:null;
    }catch{return null;}
  }
  workByChild(child){
    if(typeof child!=='string'||!child)return null;
    const db=this.open();if(!db)return null;
    try{
      const row=db.prepare("SELECT task,epoch,data FROM orch_work WHERE json_extract(data,'$.child')=? ORDER BY rowid DESC LIMIT 1").get(child);
      const work=this.parse(row);
      return work?{task:row.task,epoch:row.epoch,work}:null;
    }catch{return null;}
  }
  taskHints(task){
    const db=this.open();if(!db||typeof task!=='string'||!task)return {origins:[],hosts:[],hostnames:[],files:[]};
    try{
      const values=[];
      const taskRow=db.prepare('SELECT data FROM tasks WHERE id=?').get(task);
      if(taskRow?.data)values.push(JSON.parse(taskRow.data));
      for(const row of db.prepare('SELECT data FROM targets WHERE task=?').all(task))if(row?.data)values.push(JSON.parse(row.data));
      return targetHintsFromJson(...values);
    }catch{return {origins:[],hosts:[],hostnames:[],files:[]};}
  }
  close(){if(this.db){try{this.db.close();}catch{}this.db=null;}}
}
