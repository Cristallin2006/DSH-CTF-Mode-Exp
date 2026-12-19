/** Conservative Reverse/Ghidra RPC extraction from actual Bash commands/results. */
import {expandForLoops,shellSegments,shellTokens,looksUnresolved} from '../shell.mjs';

export const profile='reverse';
export const version=2;
const source='ctf-topology.reverse@2';
const functionSubcommands=new Set(['decompile','disassemble','create-function','xrefs-to','functions']);
const functionAddressPattern=/^0x([0-9a-fA-F]{1,16})$/;
const hashPattern=/\b([a-fA-F0-9]{64})\s+\*?([^\s'"]+)/g;
const staticToolPattern=/\b(?:file|nm|objdump|readelf|strings)\b/;
const nmSymbolPattern=/^\s*([0-9a-fA-F]{8,16})\s+([Tt])\s+([^\s@]+)(?:@\S+)?\s*$/;
const objdumpHeaderPattern=/^\s*([0-9a-fA-F]{1,16})\s+<([^>\s]+)>:\s*$/;

function basename(value){const parts=String(value).replace(/\\/g,'/').split('/');return parts.at(-1)||String(value);}
function canonicalVa(hex){try{return BigInt('0x'+hex).toString(16);}catch{return null;}}
function jsonObjects(text){
  const out=[];
  for(let i=0;i<text.length;i++){
    if(text[i]!=='{')continue;
    let depth=0,quoted=false,escape=false;
    for(let j=i;j<text.length;j++){
      const c=text[j];
      if(quoted){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')quoted=false;continue;}
      if(c==='"'){quoted=true;continue;}
      if(c==='{')depth++;
      else if(c==='}'){
        depth--;
        if(depth===0){
          try{const value=JSON.parse(text.slice(i,j+1));if(value&&typeof value==='object')out.push(value);}catch{}
          i=j;break;
        }
      }
    }
  }
  return out.slice(0,200);
}
function collectFunctionAddrs(value,out){
  if(Array.isArray(value)){for(const item of value)collectFunctionAddrs(item,out);return;}
  if(!value||typeof value!=='object')return;
  if(typeof value.address==='string'){const m=/^(?:0x)?([0-9a-fA-F]{1,16})$/.exec(value.address.trim());if(m){const va=canonicalVa(m[1]);if(va)out.add(va);}}
  if(Array.isArray(value.functions))for(const fn of value.functions)collectFunctionAddrs(fn,out);
  if(value.result)collectFunctionAddrs(value.result,out);
}
function functionLabel(addr,name){return name?`${name} (0x${addr})`:`0x${addr}`;}
function mergeSymbol(target,text,pattern,nameIndex,reject=''){
  for(const line of text.split(/\r?\n/)){
    const match=pattern.exec(line);
    if(!match)continue;
    const va=canonicalVa(match[1]),name=match[nameIndex];
    if(!va||!name||(reject&&reject.test(name)))continue;
    if(!target.has(va)||!target.get(va))target.set(va,name);
  }
}

export class ReverseAdapter{
  constructor(){this.hashByBase=new Map();this.hashByPath=new Map();this.pathsByHash=new Map();}
  rememberHash(hash,path){
    this.hashByPath.set(path,hash);
    const base=basename(path);
    if(!this.hashByBase.has(base))this.hashByBase.set(base,new Set());
    this.hashByBase.get(base).add(hash);
    if(!this.pathsByHash.has(hash))this.pathsByHash.set(hash,new Set());
    this.pathsByHash.get(hash).add(path);
  }
  binaryForTokens(tokens){
    const seen=new Set();
    for(const token of tokens){
      const clean=token.replace(/^['"]|['"]$/g,'');
      if(!clean||looksUnresolved(clean))continue;
      const byPath=this.hashByPath.get(clean);
      if(byPath)seen.add(byPath);
      else {
        const set=this.hashByBase.get(basename(clean));
        if(set&&set.size===1)seen.add([...set][0]);
      }
    }
    return seen.size===1?[...seen][0]:null;
  }
  functionNode(hash,va,name,evidence){
    const key=`rev:function:${hash}:${va}`;
    return {key,kind:'rev.function',label:functionLabel(va,name),attrs:{address:'0x'+va,binary_sha256:hash,name:name??null},evidenceRefs:[evidence]};
  }
  binaryNode(hash,evidence){
    const paths=[...(this.pathsByHash.get(hash)??[])].sort();
    const label=paths.length?basename(paths[0]):'binary';
    return {key:`rev:binary:${hash}`,kind:'rev.binary',label,attrs:{sha256:hash,paths},evidenceRefs:[evidence]};
  }
  extract({toolName,args,resultText,hints,evidenceRef,attemptKey}){
    if(toolName!=='bash')return {nodes:[],edges:[]};
    const command=args?.command;
    const text=typeof resultText==='string'?resultText:'';
    const nodes=new Map(),edges=new Map();
    const addNode=node=>{if(node.key&&node.key.length<=300)nodes.set(node.key,{...node,origin:'observed',reviewState:'unreviewed',risk:0,source,evidenceRefs:node.evidenceRefs??[evidenceRef]});};
    const addEdge=edge=>{if(edge.key&&edge.key.length<=500&&!edges.has(edge.key))edges.set(edge.key,{...edge,origin:'observed',reviewState:'unreviewed',risk:0,source,evidenceRefs:[evidenceRef]});};
    if(typeof command!=='string'||!command)return {nodes:[],edges:[]};
    if(/\bsha256sum\b/.test(command)){
      for(const match of text.matchAll(hashPattern)){
        const hash=match[1].toLowerCase(),path=match[2];
        if(hash.length===64&&path)this.rememberHash(hash,path);
      }
    }
    const hasRpc=/rpc_driver\.py/.test(command),hasStatic=staticToolPattern.test(command);
    if(!hasRpc&&!hasStatic)return {nodes:[],edges:[]};
    const expanded=expandForLoops(command);
    let processed=0;
    for(const variant of expanded.variants){
      for(const segment of shellSegments(variant)){
        if(processed++>2000)break;
        const rpc=/rpc_driver\.py/.test(segment),staticTool=staticToolPattern.test(segment);
        if(!rpc&&!staticTool)continue;
        const tokens=shellTokens(segment);
        const hash=this.binaryForTokens(tokens);
        if(!hash)continue;
        if(rpc){
          const rpcIndex=tokens.findIndex(token=>token.includes('rpc_driver.py'));
          const subIndex=rpcIndex<0?-1:tokens.findIndex((token,index)=>index>rpcIndex&&functionSubcommands.has(token));
          if(subIndex>=0){
            const sub=tokens[subIndex];
            addNode(this.binaryNode(hash,evidenceRef));
            const addresses=new Set();
            for(const token of tokens.slice(subIndex+1)){
              const m=functionAddressPattern.exec(token);
              if(m){const va=canonicalVa(m[1]);if(va)addresses.add(va);}
            }
            const resultObjects=jsonObjects(text);
            // Only use result JSON to discover function lists when the command is
            // not a multi-target loop; otherwise section-to-target attribution is ambiguous.
            if(sub==='functions'&&addresses.size===0&&expanded.variants.length===1){
              for(const object of resultObjects)collectFunctionAddrs(object,addresses);
            }
            for(const va of addresses)addNode(this.functionNode(hash,va,null,evidenceRef));
            if(attemptKey)addEdge({key:`rev:edge:${attemptKey}>OBSERVED>rev:binary:${hash}`,kind:'OBSERVED',src:attemptKey,dst:`rev:binary:${hash}`});
            for(const node of [...nodes.values()].filter(n=>n.kind==='rev.function'&&n.key.startsWith(`rev:function:${hash}:`))){
              if(attemptKey)addEdge({key:`rev:edge:${attemptKey}>OBSERVED>${node.key}`,kind:'OBSERVED',src:attemptKey,dst:node.key});
              addEdge({key:`rev:edge:rev:binary:${hash}>HAS_FUNCTION>${node.key}`,kind:'HAS_FUNCTION',src:`rev:binary:${hash}`,dst:node.key});
            }
          }
        }
        if(staticTool){
          addNode(this.binaryNode(hash,evidenceRef));
          if(attemptKey)addEdge({key:`rev:edge:${attemptKey}>OBSERVED>rev:binary:${hash}`,kind:'OBSERVED',src:attemptKey,dst:`rev:binary:${hash}`});
          const symbols=new Map();
          if(/\bnm\b/.test(segment))mergeSymbol(symbols,text,nmSymbolPattern,3,/^_/);
          if(/\bobjdump\b/.test(segment))mergeSymbol(symbols,text,objdumpHeaderPattern,2,/@/);
          for(const [va,name] of symbols){
            const node=this.functionNode(hash,va,name,evidenceRef);
            addNode(node);
            if(attemptKey)addEdge({key:`rev:edge:${attemptKey}>OBSERVED>${node.key}`,kind:'OBSERVED',src:attemptKey,dst:node.key});
            addEdge({key:`rev:edge:rev:binary:${hash}>HAS_FUNCTION>${node.key}`,kind:'HAS_FUNCTION',src:`rev:binary:${hash}`,dst:node.key});
          }
        }
      }
    }
    return {nodes:[...nodes.values()],edges:[...edges.values()]};
  }
}
