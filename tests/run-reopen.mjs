import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath,pathToFileURL} from 'node:url';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const {Engine}=await import(pathToFileURL(base+'/plugins/analysis-orchestration/engine.mjs').href);
const root=fs.mkdtempSync(path.join(os.tmpdir(),'dsh-run-reopen-')),db=new DatabaseSync(root+'/state.sqlite3');
db.exec('CREATE TABLE tasks(id TEXT,data TEXT);CREATE TABLE sessions(id TEXT,task TEXT);CREATE TABLE targets(task TEXT,id TEXT,generation INTEGER,data TEXT);CREATE TABLE mem_owners(task TEXT,actor TEXT);');
db.prepare('INSERT INTO tasks VALUES(?,?)').run('task',JSON.stringify({status:'running',goal:'Two stages: local attachment then online target',constraints:{}}));
db.prepare('INSERT INTO sessions VALUES(?,?)').run('main','task');db.prepare('INSERT INTO mem_owners VALUES(?,?)').run('task','main');db.close();
const granted=new Set(['skill','dsh_solver_feedback','read']),children=new Map(),sent=[];
const parent={session:{header:{id:'main'}},options:{},ctx:{systemPrompt:{context:()=>()=>{}}},inbox:{remove(){}},steer(){}};
const ctx={tools:{get:n=>granted.has(n)?{}:undefined},agents:{get:id=>children.get(id)},subagents:{async sendMessage(_parent,id){assert(children.has(id));sent.push(id);return randomUUID();},async drainContinuableChildren(){},async startContinuable(){throw Error('No native execution in this unit fixture');}}};
const e=new Engine(ctx,root,text=>({id:randomUUID(),content:[{type:'text',text}]}));
const call=(action,options={})=>e.command({action,task:'task',options},{agent:parent,signal:new AbortController().signal});
const checks=[];
try{
 await call('enable',{max_parallel:1});
 const w=await call('add',{key:'two-stage',question:'Stage 1 local attachment, stage 2 online target',success:'Return verified evidence for each stage',objective_ref:'synthetic:two-stage',execution_plan:{kind:'materials',requirements:[]},skill_plan:{required:[],none_reason:'Synthetic lifecycle fixture'}});
 assert.equal(w.state,'pending');
 let stored=e.store.work('task',w.id);stored.state='returned';stored.mode='continuable';stored.child='child-phase1';stored.result='Stage 1 local flag delivered';stored.result_revision=1;e.store.saveWork(stored);
 const child={session:{header:{id:'child-phase1',parentSession:'main',origin:'subagent'}},inbox:{clear(){}},cancel(){e.childEnded({id:'child-phase1',stopReason:'completed'});}};children.set('child-phase1',child);
 await call('review',{work:w.id,decision:'adopted',reason:'Stage 1 evidence reviewed'});
 await call('finish',{reason:'Stage 1 delivered'});
 assert.equal(e.store.run('task').state,'finished');
 const epoch=e.store.run('task').epoch;
 await assert.rejects(()=>call('followup',{work:w.id,message:'Stage 2'}),/reopen/i,'finished run points followup at reopen instead of silently requiring a new epoch');
 // A later target generation must not force a new epoch or a new Solver.
 const d=new DatabaseSync(root+'/state.sqlite3');d.prepare('INSERT INTO targets VALUES(?,?,?,?)').run('task','web',1,JSON.stringify({endpoint:'http://127.0.0.1:18080'}));d.close();
 const reopened=await call('reopen',{reason:'Stage 2 online target recorded'});
 assert.equal(reopened.state,'enabled');
 assert.equal(reopened.epoch,epoch,'reopen keeps the epoch and original Solver identity');
 assert.deepEqual(e.store.run('task').targets, [{id:'web',generation:1}],'reopen refreshes the target generation for the same epoch');
 assert.equal((await call('route',{objective_ref:'synthetic:two-stage'})).work,w.id,'objective mapping is rebound under the refreshed target scope');
 const followed=await call('followup',{work:w.id,message:'Stage 2: now probe the online target'});
 assert.equal(followed.delivered,true);
 assert.deepEqual(sent,['child-phase1'],'followup wakes the original continuable child after finish and reopen');
 const resumed=e.store.work('task',w.id);
 assert.ok(['launching','running'].includes(resumed.state));
 assert.equal(resumed.child,'child-phase1');
 checks.push('Finished run reopen preserves epoch/child, refreshes target generations, rebinds objectives, and permits followup of the original Solver');
 await call('cancel',{work:w.id,reason:'Synthetic cleanup'});
 await call('finish',{reason:'Synthetic lifecycle complete'});
 const next=await call('enable',{max_parallel:1});
 assert.notEqual(next.epoch,epoch,'enable still starts a new epoch');
 await assert.rejects(()=>call('followup',{work:w.id,message:'Old work'}),/Old epoch/,'enable cannot revive the previous epoch Solver');
 checks.push('enable remains a new-epoch operation; old Solver is not reachable through it');
 // Reattach the original work epoch after enable replaced the run and the original host died.
 const dOld=new DatabaseSync(root+'/state.sqlite3');dOld.prepare('UPDATE orch_runs SET host=?,pid=?,identity=? WHERE task=?').run('dead-host',999999,'dead-identity','task');dOld.close();
 const reattached=await call('reopen',{work:w.id,reason:'Reattach the original work epoch after host restart'});
 assert.equal(reattached.state,'enabled');
 assert.equal(reattached.epoch,epoch,'work-scoped reopen restores the original work epoch');
 assert.equal(e.store.run('task').host,e.host,'dead host metadata is taken over by the live host');
 assert.equal((await call('route',{objective_ref:'synthetic:two-stage'})).work,w.id,'objective mapping is rebuilt for the restored epoch');
 const oldFollow=await call('followup',{work:w.id,message:'Wake the original Solver from its older epoch'});
 assert.equal(oldFollow.delivered,true);
 assert.equal(e.store.work('task',w.id).child,'child-phase1');
 assert.deepEqual(sent,['child-phase1','child-phase1'],'the reattached epoch wakes the same original child');
 checks.push('After enable replaced the run and the original host died, reopen options={work} switches back to that work epoch and wakes the original Solver');
 await call('cancel',{work:w.id,reason:'Synthetic cleanup'});
 await call('finish',{reason:'Synthetic epoch reattach complete'});
 // A completed task must be explicitly reopened before reopening its run.
 const d2=new DatabaseSync(root+'/state.sqlite3');const row=d2.prepare('SELECT data FROM tasks WHERE id=?').get('task');const data=JSON.parse(row.data);data.status='complete';d2.prepare('UPDATE tasks SET data=? WHERE id=?').run(JSON.stringify(data),'task');d2.close();
 await assert.rejects(()=>call('reopen',{reason:'Task still complete'}),/Task is not running/,'run reopen requires a running task');
 checks.push('Completed task must be explicitly reopened before orchestration run reopen');
 const d3=new DatabaseSync(root+'/state.sqlite3');const row3=d3.prepare('SELECT data FROM tasks WHERE id=?').get('task');const data3=JSON.parse(row3.data);data3.status='running';d3.prepare('UPDATE tasks SET data=? WHERE id=?').run(JSON.stringify(data3),'task');d3.close();
console.log(JSON.stringify({ok:true,checks,externalModelCalls:0,externalTargetRequests:0,source:'candidate'}));
}finally{
 try{const r=e.store.run('task');if(r&&r.state==='enabled')await call('disable',{reason:'Synthetic test teardown'});}catch{}
 await e.close();
}
