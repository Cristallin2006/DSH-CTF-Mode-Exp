/** Conservative Reverse / Static / Ghidra RPC extraction with variable & call-graph tracking. */
import path from 'node:path';
import {resolveShellCommands,resolveCandidatePath,parseSha256Lines,looksUnresolved} from '../shell.mjs';

export const profile='reverse';
export const version=3;
const source='ctf-topology.reverse@3';
const functionSubcommands=new Set(['decompile','disassemble','create-function','xrefs-to','functions']);
const functionAddressPattern=/^0x([0-9a-fA-F]{1,16})$/;
const staticToolPattern=/\b(?:file|nm|objdump|readelf|strings|checksec)\b/;
const nmSymbolPattern=/^\s*([0-9a-fA-F]{4,16})\s+([TtWw])\s+([^\s@]+)(?:@\S+)?\s*$/;
const readelfFuncPattern=/^\s*\d+:\s+([0-9a-fA-F]{4,16})\s+\d+\s+FUNC\s+\S+\s+\S+\s+(?!UND\b)\S+\s+([^\s@]+)(?:@\S+)?(?:\s+\(\d+\))?\s*$/;
const objdumpHeaderPattern=/^\s*([0-9a-fA-F]{1,16})\s+<([^>@\s]+)>:\s*$/;
const objdumpCallInsnPattern=/\bcall[q]?\s+(?:0x)?([0-9a-fA-F]{1,16})\s+<([^>@+\s]+)>/;
const objdumpCallSummaryPattern=/^\s*\d+\s+(?:0x)?([0-9a-fA-F]{3,16})\s+<([^>@+\s]+)>\s*$/;
const nonBinaryExt=new Set(['.zip','.xlsx','.xlsm','.docx','.pptx','.apk','.jar','.tar','.gz','.tgz','.bz2','.xz','.7z','.rar','.py','.js','.mjs','.ts','.md','.txt','.json','.xml','.rels','.yml','.yaml','.csv','.html','.css','.pdf','.pcap','.pcapng','.sql','.sqlite','.abc']);
const crtBoilerplate=new Set(['_init','_start','_fini','deregister_tm_clones','register_tm_clones','__do_global_dtors_aux','frame_dummy','__libc_csu_init','__libc_csu_fini','_dl_relocate_static_pie']);

function norm(value){return String(value??'').replace(/\\/g,'/').replace(/\/+/g,'/');}
function basename(value){const parts=norm(value).split('/');return parts.at(-1)||String(value);}
function canonicalVa(hex){
  try{
    const n=BigInt('0x'+hex);
    return n===0n?null:n.toString(16);
  }catch{return null;}
}
function isNonBinaryPath(p){
  const ext=path.extname(String(p??'')).toLowerCase();
  return nonBinaryExt.has(ext);
}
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
  if(typeof value.address==='string'){
    const m=/^(?:0x)?([0-9a-fA-F]{1,16})$/.exec(value.address.trim());
    if(m){const va=canonicalVa(m[1]);if(va)out.add(va);}
  }
  if(Array.isArray(value.functions))for(const fn of value.functions)collectFunctionAddrs(fn,out);
  if(value.result)collectFunctionAddrs(value.result,out);
}
function functionLabel(addr,name){return name?`${name} (0x${addr})`:`0x${addr}`;}

function parseFileOutputForBinaries(text){
  const out=[];
  if(typeof text!=='string'||!text)return out;
  for(const line of text.split(/\r?\n/)){
    const m=/^([^:\r\n]{1,500}):\s+(.+)$/.exec(line);
    if(!m)continue;
    const filePath=m[1].trim(),desc=m[2].trim();
    if(/\b(?:ELF\s+(?:32|64)-bit|PE32\+?\s+executable|Mach-O\s+(?:64-bit|executable))/i.test(desc)){
      const pie=/\bpie executable\b/i.test(desc)?true:/\bexecutable\b/i.test(desc)?false:null;
      const stripped=/\bnot stripped\b/i.test(desc)?false:/\bstripped\b/i.test(desc)?true:null;
      const arch=/\bx86-64\b/i.test(desc)?'x86-64':/\b80386|Intel 80386\b/i.test(desc)?'x86':/\bARM aarch64\b/i.test(desc)?'AArch64':/\bARM\b/i.test(desc)?'ARM':/\bUCB RISC-V\b/i.test(desc)?'RISC-V':null;
      out.push({path:filePath,isBinary:true,meta:{...(arch?{arch}:{}),...(pie!==null?{pie}:{}),...(stripped!==null?{stripped}:{})}});
    }else if(/\b(?:Zip archive|Microsoft Excel|ASCII text|UTF-8 Unicode text|Python script|JSON data|XML 1\.0|data|empty)\b/i.test(desc)){
      out.push({path:filePath,isBinary:false,meta:null});
    }
  }
  return out;
}

function parseDisassembly(text){
  const functions=new Map(); // va -> {name, analyzed}
  const calls=[]; // {srcVa, dstVa, dstName}
  const calledTargets=new Set();
  let currentVa=null;
  for(const line of text.split(/\r?\n/)){
    const hdr=objdumpHeaderPattern.exec(line);
    if(hdr){
      const va=canonicalVa(hdr[1]),name=hdr[2];
      if(va&&name){
        currentVa=va;
        functions.set(va,{name,analyzed:true,boilerplate:crtBoilerplate.has(name)||name.startsWith('_')});
      }else currentVa=null;
      continue;
    }
    const callInsn=objdumpCallInsnPattern.exec(line);
    if(callInsn){
      const dstVa=canonicalVa(callInsn[1]),dstName=callInsn[2];
      if(dstVa&&dstName&&!dstName.includes('@')){
        calledTargets.add(dstVa);
        if(!functions.has(dstVa))functions.set(dstVa,{name:dstName,analyzed:false,boilerplate:crtBoilerplate.has(dstName)||dstName.startsWith('_')});
        if(currentVa&&currentVa!==dstVa)calls.push({srcVa:currentVa,dstVa});
      }
      continue;
    }
    const summary=objdumpCallSummaryPattern.exec(line);
    if(summary){
      const dstVa=canonicalVa(summary[1]),dstName=summary[2];
      if(dstVa&&dstName&&!dstName.includes('@')){
        calledTargets.add(dstVa);
        if(!functions.has(dstVa))functions.set(dstVa,{name:dstName,analyzed:false,boilerplate:crtBoilerplate.has(dstName)||dstName.startsWith('_')});
      }
    }
  }
  return {functions,calls,calledTargets};
}

export class ReverseAdapter{
  constructor({files=null}={}){
    this.files=files;
    this.cwd=null;
    this.hashByBase=new Map();
    this.hashByPath=new Map();
    this.pathsByHash=new Map();
    this.kindByHash=new Map(); // 'binary' | 'non_binary'
    this.metaByHash=new Map();
  }
  rememberHash(hash,rawPath,kindHint=null,meta=null){
    const clean=norm(rawPath).replace(/^\.\//,'');
    if(!hash||hash.length!==64||!clean)return;
    this.hashByPath.set(clean,hash);
    const base=basename(clean);
    if(!this.hashByBase.has(base))this.hashByBase.set(base,new Set());
    this.hashByBase.get(base).add(hash);
    if(!this.pathsByHash.has(hash))this.pathsByHash.set(hash,new Set());
    this.pathsByHash.get(hash).add(clean);
    if(kindHint==='binary')this.kindByHash.set(hash,'binary');
    else if((kindHint==='non_binary'||isNonBinaryPath(clean))&&this.kindByHash.get(hash)!=='binary'){
      this.kindByHash.set(hash,'non_binary');
    }
    if(meta&&typeof meta==='object'){
      this.metaByHash.set(hash,{...(this.metaByHash.get(hash)??{}),...meta});
    }
  }
  isEligibleBinaryHash(hash){
    return this.kindByHash.get(hash)!=='non_binary';
  }
  binaryForTokens(tokens,cwd=null,hints=null){
    const exactMatches=new Set();
    const baseMatches=new Set();
    for(const token of tokens){
      const candidate=resolveCandidatePath(token,cwd);
      if(!candidate||isNonBinaryPath(candidate))continue;
      const clean=norm(candidate).replace(/^\.\//,'');
      const byPath=this.hashByPath.get(clean);
      if(byPath&&this.isEligibleBinaryHash(byPath)){
        exactMatches.add(byPath);
        continue;
      }
      if(this.files&&path.isAbsolute(clean)){
        const info=this.files.inspect(clean,{hints});
        if(info&&(info.format==='elf'||info.format==='pe')){
          this.rememberHash(info.sha256,clean,'binary',{
            format:info.format,
            ...(info.arch?{arch:info.arch}:{}),
            ...(info.bits?{bits:info.bits}:{}),
            ...(info.elf_type?{elf_type:info.elf_type}:{})
          });
          exactMatches.add(info.sha256);
          continue;
        }
      }
      const set=this.hashByBase.get(basename(clean));
      if(set){
        const eligible=[...set].filter(h=>this.isEligibleBinaryHash(h));
        if(eligible.length===1)baseMatches.add(eligible[0]);
      }
    }
    if(exactMatches.size===1)return [...exactMatches][0];
    if(exactMatches.size===0&&baseMatches.size===1)return [...baseMatches][0];
    return null;
  }
  functionNode(hash,va,name,evidence,extraAttrs={}){
    const key=`rev:function:${hash}:${va}`;
    const boilerplate=extraAttrs.boilerplate??(name?(crtBoilerplate.has(name)||name.startsWith('_')):false);
    return {
      key,
      kind:'rev.function',
      label:functionLabel(va,name),
      attrs:{
        address:'0x'+va,
        binary_sha256:hash,
        ...(name?{name}:{}),
        ...(extraAttrs.analyzed?{analyzed:true}:{}),
        ...(extraAttrs.called_in_text?{called_in_text:true}:{}),
        ...(boilerplate?{boilerplate:true}:{})
      },
      evidenceRefs:[evidence]
    };
  }
  binaryNode(hash,evidence){
    const paths=[...(this.pathsByHash.get(hash)??[])].sort();
    const label=paths.length?basename(paths[0]):'binary';
    const meta=this.metaByHash.get(hash)??{};
    return {
      key:`rev:binary:${hash}`,
      kind:'rev.binary',
      label,
      attrs:{sha256:hash,paths,...meta},
      evidenceRefs:[evidence]
    };
  }
  extract({toolName,args,resultText,hints,evidenceRef,attemptKey}){
    if(toolName!=='bash')return {nodes:[],edges:[]};
    const command=args?.command;
    const text=typeof resultText==='string'?resultText:'';
    if(typeof command!=='string'||!command)return {nodes:[],edges:[]};
    const initialCwd=this.cwd??hints?.workspaces?.[0]??null;
    const resolved=resolveShellCommands(command,{initialCwd});
    if(resolved.finalCwd)this.cwd=resolved.finalCwd;

    if(/\bsha256sum\b/.test(command)){
      for(const item of parseSha256Lines(text)){
        const resolvedPath=resolveCandidatePath(item.path,this.cwd)??item.path;
        this.rememberHash(item.sha256,resolvedPath);
      }
    }
    if(/\bfile\b/.test(command)){
      for(const item of parseFileOutputForBinaries(text)){
        const resolvedPath=resolveCandidatePath(item.path,this.cwd)??item.path;
        const clean=norm(resolvedPath).replace(/^\.\//,'');
        const known=this.hashByPath.get(clean);
        if(known)this.rememberHash(known,clean,item.isBinary?'binary':'non_binary',item.meta);
        else if(item.isBinary&&this.files&&path.isAbsolute(clean)){
          const info=this.files.inspect(clean,{hints});
          if(info)this.rememberHash(info.sha256,clean,'binary',{...item.meta,format:info.format});
        }
      }
    }

    const hasRpc=/rpc_driver\.py/.test(command),hasStatic=staticToolPattern.test(command);
    if(!hasRpc&&!hasStatic)return {nodes:[],edges:[]};

    const nodes=new Map(),edges=new Map();
    const addNode=node=>{
      if(!node.key||node.key.length>300)return;
      const prev=nodes.get(node.key);
      if(!prev){
        nodes.set(node.key,{...node,origin:'observed',reviewState:'unreviewed',risk:node.risk??0,source,evidenceRefs:node.evidenceRefs??[evidenceRef]});
      }else{
        const mergedAttrs={...prev.attrs,...Object.fromEntries(Object.entries(node.attrs??{}).filter(([,v])=>v!==null&&v!==undefined))};
        const label=(node.attrs?.name&&!prev.attrs?.name)?node.label:prev.label;
        nodes.set(node.key,{...prev,label,attrs:mergedAttrs});
      }
    };
    const addEdge=edge=>{
      if(edge.key&&edge.key.length<=500&&!edges.has(edge.key)){
        edges.set(edge.key,{...edge,origin:'observed',reviewState:'unreviewed',risk:edge.risk??0,source,evidenceRefs:[evidenceRef]});
      }
    };

    for(const seg of resolved.segments){
      const rpc=/rpc_driver\.py/.test(seg.text),staticTool=staticToolPattern.test(seg.text);
      if(!rpc&&!staticTool)continue;
      const hash=this.binaryForTokens(seg.tokens,seg.cwd,hints);
      if(!hash)continue;
      this.kindByHash.set(hash,'binary');
      if(rpc){
        const rpcIndex=seg.tokens.findIndex(token=>token.includes('rpc_driver.py'));
        const subIndex=rpcIndex<0?-1:seg.tokens.findIndex((token,index)=>index>rpcIndex&&functionSubcommands.has(token));
        if(subIndex>=0){
          const sub=seg.tokens[subIndex];
          addNode(this.binaryNode(hash,evidenceRef));
          const explicitAddrs=new Set();
          for(const token of seg.tokens.slice(subIndex+1)){
            const m=functionAddressPattern.exec(token);
            if(m){const va=canonicalVa(m[1]);if(va)explicitAddrs.add(va);}
          }
          const discoveredAddrs=new Set(explicitAddrs);
          if(sub==='functions'&&explicitAddrs.size===0&&(resolved.variantCount??1)===1){
            for(const object of jsonObjects(text))collectFunctionAddrs(object,discoveredAddrs);
          }
          const isDirectAnalysis=sub==='decompile'||sub==='disassemble'||sub==='xrefs-to';
          for(const va of discoveredAddrs){
            addNode(this.functionNode(hash,va,null,evidenceRef,{analyzed:isDirectAnalysis&&explicitAddrs.has(va)}));
          }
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
        const symbols=new Map(); // va -> {name, analyzed, called_in_text, boilerplate}
        const putSym=(va,name,extra={})=>{
          if(!va||!name)return;
          const prev=symbols.get(va)??{name,analyzed:false,called_in_text:false,boilerplate:crtBoilerplate.has(name)||name.startsWith('_')};
          symbols.set(va,{
            name:prev.name||name,
            analyzed:prev.analyzed||!!extra.analyzed,
            called_in_text:prev.called_in_text||!!extra.called_in_text,
            boilerplate:prev.boilerplate
          });
        };
        if(/\bnm\b/.test(seg.text)){
          for(const line of text.split(/\r?\n/)){
            const m=nmSymbolPattern.exec(line);
            if(!m)continue;
            const va=canonicalVa(m[1]),name=m[3];
            if(!va||!name||name.startsWith('_'))continue;
            putSym(va,name);
          }
        }
        if(/\breadelf\b/.test(seg.text)){
          for(const line of text.split(/\r?\n/)){
            const m=readelfFuncPattern.exec(line);
            if(!m)continue;
            const va=canonicalVa(m[1]),name=m[2];
            if(!va||!name||name.startsWith('_'))continue;
            putSym(va,name);
          }
        }
        let callEdges=[];
        if(/\bobjdump\b/.test(seg.text)&&!/-T\b/.test(seg.text)){
          const dis=parseDisassembly(text);
          for(const [va,fn] of dis.functions){
            if(fn.name.includes('@'))continue;
            putSym(va,fn.name,{analyzed:fn.analyzed,called_in_text:dis.calledTargets.has(va)});
          }
          callEdges=dis.calls;
        }
        for(const [va,info] of symbols){
          const node=this.functionNode(hash,va,info.name,evidenceRef,info);
          addNode(node);
          if(attemptKey)addEdge({key:`rev:edge:${attemptKey}>OBSERVED>${node.key}`,kind:'OBSERVED',src:attemptKey,dst:node.key});
          addEdge({key:`rev:edge:rev:binary:${hash}>HAS_FUNCTION>${node.key}`,kind:'HAS_FUNCTION',src:`rev:binary:${hash}`,dst:node.key});
        }
        for(const {srcVa,dstVa} of callEdges){
          const srcKey=`rev:function:${hash}:${srcVa}`,dstKey=`rev:function:${hash}:${dstVa}`;
          if(nodes.has(srcKey)&&nodes.has(dstKey)){
            addEdge({key:`rev:edge:${srcKey}>CALLS>${dstKey}`,kind:'CALLS',src:srcKey,dst:dstKey});
          }
        }
      }
    }
    return {nodes:[...nodes.values()],edges:[...edges.values()]};
  }
}
