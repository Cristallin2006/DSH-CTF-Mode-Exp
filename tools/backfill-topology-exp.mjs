#!/usr/bin/env node
/** Rebuild or backfill isolated topology-state-exp from analysis-state-exp + local sessions. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {TopologyStore} from '../plugins/ctf-topology/store.mjs';
import {AnalysisReader} from '../plugins/ctf-topology/analysis.mjs';
import {backfillAllTasks} from '../plugins/ctf-topology/backfill.mjs';

function parseArgs(argv){
  const home=process.env.DSH_HOME||path.join(os.homedir(),'.dsh');
  const out={
    analysisRoot:path.join(home,'analysis-state-exp'),
    topologyRoot:path.join(home,'topology-state-exp'),
    sessionsBase:path.join(home,'sessions'),
    rebuild:false
  };
  for(let i=0;i<argv.length;i++){
    const a=argv[i];
    if(a==='--analysis-root')out.analysisRoot=path.resolve(argv[++i]);
    else if(a==='--topology-root')out.topologyRoot=path.resolve(argv[++i]);
    else if(a==='--sessions-base')out.sessionsBase=path.resolve(argv[++i]);
    else if(a==='--rebuild')out.rebuild=true;
    else throw Error('Unknown option: '+a);
  }
  return out;
}

const opts=parseArgs(process.argv.slice(2));
if(path.basename(opts.analysisRoot)==='analysis-state')throw Error('Refusing production analysis-state');
if(path.basename(opts.topologyRoot)==='analysis-state')throw Error('Refusing production analysis-state as topologyRoot');
if(opts.topologyRoot===opts.analysisRoot||opts.topologyRoot.startsWith(opts.analysisRoot+path.sep))throw Error('topologyRoot must be isolated from analysisRoot');

fs.mkdirSync(opts.topologyRoot,{recursive:true,mode:0o700});
const dbFile=path.join(opts.topologyRoot,'topology.sqlite3');
let backupFile=null;
if(opts.rebuild&&fs.existsSync(dbFile)){
  backupFile=path.join(opts.topologyRoot,`topology.sqlite3.bak-${Date.now()}`);
  fs.copyFileSync(dbFile,backupFile);
}

const store=new TopologyStore(opts.topologyRoot);
const analysis=new AnalysisReader(opts.analysisRoot);
try{
  const results=backfillAllTasks({store,analysis,sessionsBase:opts.sessionsBase,rebuild:opts.rebuild});
  const health=store.health();
  console.log(JSON.stringify({ok:true,backupFile,health,results},null,2));
}finally{
  analysis.close();
  store.close();
}
