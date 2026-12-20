import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath,pathToFileURL} from 'node:url';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'dsh-task-reopen-')),home=fixture+'/home',state=home+'/analysis-state';
fs.mkdirSync(state,{recursive:true});
fs.cpSync(base+'/runtime',home+'/runtime',{recursive:true});
const env={...process.env,DSH_HOME:home};
function cli(...args){const out=spawnSync('python3',[home+'/runtime/analysis-v1/session.py',...args],{env,encoding:'utf8'});return {status:out.status,text:out.stdout+out.stderr,result:out.status===0?JSON.parse(out.stdout).result:null};}
const init=cli('init','--goal','Synthetic completed task reopen','--session','main');
assert.equal(init.status,0,init.text);
const task=init.result.id;
assert.equal(cli('transition',task,'--status','complete','--data',JSON.stringify({summary:'round complete',unresolved:[]})).status,0);
const denied=cli('transition',task,'--status','running','--data',JSON.stringify({summary:'user asks to continue'}));
assert.notEqual(denied.status,0,'a completed task must not reopen implicitly');
assert.match(denied.text,/reopen/i);
const noSummary=cli('transition',task,'--status','running','--data',JSON.stringify({reopen:true}));
assert.notEqual(noSummary.status,0,'reopening requires a summary');
const opened=cli('transition',task,'--status','running','--data',JSON.stringify({reopen:true,summary:'user asks to continue the benchmark'}));
assert.equal(opened.status,0,opened.text);
assert.equal(opened.result.status,'running');
// After reopening, a new orchestration run can be enabled on the same task.
const db=new DatabaseSync(state+'/state.sqlite3');db.exec('CREATE TABLE IF NOT EXISTS mem_owners(task TEXT,actor TEXT)');db.prepare('INSERT OR IGNORE INTO mem_owners VALUES(?,?)').run(task,'main');db.close();
const {Engine}=await import(pathToFileURL(base+'/plugins/analysis-orchestration/engine.mjs').href);
const engine=new Engine({tools:{get:()=>({})}},state,text=>({id:'notification',content:[{type:'text',text}]}));
const agent={session:{header:{id:'main'}},options:{},ctx:{systemPrompt:{context:()=>()=>{}}},inbox:{remove(){}},steer(){}};
const exec={agent,signal:new AbortController().signal};
try{
 const status=await engine.command({action:'enable',task,options:{max_parallel:1}},exec);
 assert.equal(status.state,'enabled');
 const added=await engine.command({action:'add',task,options:{key:'after-reopen',question:'Continue after explicit reopen',success:'Return scoped evidence',execution_plan:{kind:'materials',requirements:[]},skill_plan:{required:[],none_reason:'Synthetic reopen check'}}},exec);
 assert.equal(added.key,'after-reopen');
 assert.equal(added.state,'pending');
} finally {await engine.close();}
// Cancelled remains terminal.
const second=cli('init','--goal','Cancelled task','--session','second');
assert.equal(second.status,0,second.text);
assert.equal(cli('transition',second.result.id,'--status','cancelled','--data',JSON.stringify({summary:'cancelled'})).status,0);
assert.notEqual(cli('transition',second.result.id,'--status','running','--data',JSON.stringify({reopen:true,summary:'must stay terminal'})).status,0);
console.log(JSON.stringify({ok:true,checks:['completed task reopen requires data.reopen=true and summary; cancelled stays terminal; orchestration enable works after explicit reopen'],externalModelCalls:0,externalTargetRequests:0}));
