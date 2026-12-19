/** Target-file artifacts, archive/OOXML member lineage, and deliverable script tracking. */
import path from 'node:path';
import {parseSha256Lines,resolveShellCommands,resolveCandidatePath} from '../shell.mjs';
import {parseArchiveListingText} from '../files.mjs';

export const profile='artifact';
export const version=2;
const source='ctf-topology.artifact@2';
const sha256Pattern=/^[a-fA-F0-9]{64}$/;
const archiveExt=new Set(['.zip','.xlsx','.xlsm','.docx','.docm','.pptx','.pptm','.apk','.jar','.7z','.tar','.gz','.tgz']);
const scriptExt=new Set(['.py','.js','.mjs','.abc','.sage']);

function normalize(value){return String(value??'').replace(/\\/g,'/').replace(/^\.\//,'').replace(/\/+/g,'/');}
function basename(value){const parts=normalize(value).split('/');return parts.at(-1)||String(value);}
function matchesHint(file,hash,observed){
  if(file.sha256&&sha256Pattern.test(file.sha256)&&file.sha256.toLowerCase()!==hash)return false;
  if(file.sha256&&file.sha256.toLowerCase()===hash)return true;
  if(!file.path)return false;
  return normalize(file.path)===normalize(observed)||basename(file.path)===basename(observed);
}
function isArchivePath(p){return archiveExt.has(path.extname(String(p??'')).toLowerCase());}

export class ArtifactAdapter{
  constructor({files=null}={}){
    this.files=files;
    this.cwd=null;
    // containerHash -> {label, paths:Set, bytes, format, members:Map<name,{name,bytes}>, inspected:Set<name>, extractedHashes:Map<name,sha256>}
    this.containers=new Map();
    this.hashByPath=new Map();
  }
  ensureContainer(hash,{label,filePath,bytes=null,format=null}){
    let c=this.containers.get(hash);
    if(!c){
      c={
        hash,
        label:label||basename(filePath||'archive'),
        paths:new Set(),
        bytes:Number.isSafeInteger(bytes)?bytes:null,
        format:format||(filePath?path.extname(filePath).slice(1).toLowerCase()||'archive':'archive'),
        members:new Map(),
        inspected:new Set(),
        extractedHashes:new Map()
      };
      this.containers.set(hash,c);
    }
    if(filePath)c.paths.add(normalize(filePath));
    if(Number.isSafeInteger(bytes)&&c.bytes===null)c.bytes=bytes;
    if(format&&(!c.format||c.format==='archive'))c.format=format;
    return c;
  }
  containerNode(c,evidenceRef){
    const memberNames=[...c.members.keys()].sort();
    const inspected=[...c.inspected].sort();
    const uninspected=memberNames.filter(n=>!c.inspected.has(n));
    return {
      key:`artifact:file:${c.hash}`,
      kind:'artifact.file',
      label:c.label,
      attrs:{
        sha256:c.hash,
        paths:[...c.paths].sort(),
        bytes:c.bytes,
        ...(c.format?{format:c.format}:{}),
        ...(memberNames.length?{
          member_count:memberNames.length,
          inspected_count:inspected.length,
          uninspected_members:uninspected.slice(0,30)
        }:{})
      },
      evidenceRefs:[evidenceRef]
    };
  }
  matchContainerForToken(tokens,cwd,hints){
    for(const tok of tokens){
      const cand=resolveCandidatePath(tok,cwd);
      if(!cand)continue;
      const normCand=normalize(cand);
      const known=this.hashByPath.get(normCand);
      if(known&&this.containers.has(known))return this.containers.get(known);
      for(const c of this.containers.values()){
        if([...c.paths].some(p=>p===normCand||basename(p)===basename(normCand)))return c;
      }
      if(this.files&&path.isAbsolute(normCand)){
        const info=this.files.inspect(normCand,{hints});
        if(info){
          this.hashByPath.set(normCand,info.sha256);
          if(info.isArchive||isArchivePath(normCand)){
            const c=this.ensureContainer(info.sha256,{label:basename(normCand),filePath:normCand,bytes:info.bytes,format:info.format});
            for(const m of info.members??[])if(!c.members.has(m.name))c.members.set(m.name,m);
            return c;
          }
        }
      }
    }
    if(this.containers.size===1)return [...this.containers.values()][0];
    return null;
  }
  findMemberMatch(candidatePath){
    const clean=normalize(candidatePath);
    for(const c of this.containers.values()){
      if(!c.members.size)continue;
      // Prefer longest suffix match (e.g. xl/worksheets/sheet2.xml before sheet2.xml)
      let best=null;
      for(const name of c.members.keys()){
        if(clean===name||clean.endsWith('/'+name)){
          if(!best||name.length>best.length)best=name;
        }
      }
      if(best)return {container:c,member:c.members.get(best)};
    }
    return null;
  }
  seedFromHints(hints){
    for(const file of hints?.files??[]){
      if(!file?.path)continue;
      const clean=normalize(file.path);
      if(file.sha256&&sha256Pattern.test(file.sha256)){
        const h=file.sha256.toLowerCase();
        this.hashByPath.set(clean,h);
        if(isArchivePath(clean)){
          const c=this.ensureContainer(h,{label:basename(clean),filePath:clean,bytes:file.bytes});
          if(this.files&&path.isAbsolute(clean)){
            const info=this.files.inspect(clean,{hints});
            if(info&&info.sha256===h){
              c.format=info.format||c.format;
              for(const m of info.members??[])if(!c.members.has(m.name))c.members.set(m.name,m);
            }
          }
        }
      }else if(this.files&&path.isAbsolute(clean)){
        const info=this.files.inspect(clean,{hints});
        if(info){
          this.hashByPath.set(clean,info.sha256);
          if(info.isArchive||isArchivePath(clean)){
            const c=this.ensureContainer(info.sha256,{label:basename(clean),filePath:clean,bytes:info.bytes,format:info.format});
            for(const m of info.members??[])if(!c.members.has(m.name))c.members.set(m.name,m);
          }
        }
      }
    }
  }
  extract({toolName,args,resultText,hints,evidenceRef,attemptKey}){
    const files=hints?.files??[];
    const nodes=new Map(),edges=new Map();
    const putNode=node=>{
      if(!node.key||node.key.length>300)return;
      nodes.set(node.key,{...node,origin:'observed',reviewState:'unreviewed',risk:node.risk??0,source,evidenceRefs:node.evidenceRefs??[evidenceRef]});
    };
    const putEdge=edge=>{
      if(!edge.key||edge.key.length>500||edges.has(edge.key))return;
      edges.set(edge.key,{...edge,origin:'observed',reviewState:'unreviewed',risk:edge.risk??0,source,evidenceRefs:[evidenceRef]});
    };

    const emitMember=(c,memberName,memberHash=null)=>{
      c.inspected.add(memberName);
      if(memberHash)c.extractedHashes.set(memberName,memberHash);
      putNode(this.containerNode(c,evidenceRef));
      const mInfo=c.members.get(memberName);
      const mKey=`artifact:member:${c.hash}:${memberName}`;
      if(mKey.length>300)return;
      putNode({
        key:mKey,
        kind:'artifact.member',
        label:memberName,
        attrs:{
          container_sha256:c.hash,
          member:memberName,
          bytes:mInfo?.bytes??null,
          ...(memberHash?{sha256:memberHash}:{})
        },
        evidenceRefs:[evidenceRef]
      });
      putEdge({key:`artifact:edge:artifact:file:${c.hash}>CONTAINS>${mKey}`,kind:'CONTAINS',src:`artifact:file:${c.hash}`,dst:mKey});
      if(attemptKey)putEdge({key:`artifact:edge:${attemptKey}>OBSERVED>${mKey}`,kind:'OBSERVED',src:attemptKey,dst:mKey});
    };

    if(toolName==='read'&&typeof args?.file_path==='string'){
      this.seedFromHints(hints);
      const filePath=normalize(args.file_path);
      const matched=this.findMemberMatch(filePath);
      if(matched){
        emitMember(matched.container,matched.member.name);
      }else{
        for(const file of files){
          if(!file?.path)continue;
          const h=this.hashByPath.get(normalize(file.path))??(file.sha256?.toLowerCase());
          if(h&&sha256Pattern.test(h)&&(normalize(file.path)===filePath||basename(file.path)===basename(filePath))){
            const key=`artifact:file:${h}`;
            putNode({key,kind:'artifact.file',label:basename(file.path),attrs:{sha256:h,paths:[normalize(file.path)],bytes:Number.isSafeInteger(file.bytes)?file.bytes:null},evidenceRefs:[evidenceRef]});
            if(attemptKey)putEdge({key:`artifact:edge:${attemptKey}>OBSERVED>${key}`,kind:'OBSERVED',src:attemptKey,dst:key});
          }
        }
      }
      return {nodes:[...nodes.values()],edges:[...edges.values()]};
    }

    if(toolName==='write'&&typeof args?.file_path==='string'){
      this.seedFromHints(hints);
      const filePath=normalize(args.file_path);
      const ext=path.extname(filePath).toLowerCase();
      if(scriptExt.has(ext)&&this.files&&path.isAbsolute(filePath)&&(this.containers.size>0||files.length>0)){
        const info=this.files.inspect(filePath,{hints});
        if(info){
          const sKey=`artifact:file:${info.sha256}`;
          putNode({key:sKey,kind:'artifact.file',label:basename(filePath),attrs:{sha256:info.sha256,paths:[filePath],bytes:info.bytes,format:info.format,role:'script'},evidenceRefs:[evidenceRef]});
          if(attemptKey)putEdge({key:`artifact:edge:${attemptKey}>OBSERVED>${sKey}`,kind:'OBSERVED',src:attemptKey,dst:sKey});
          for(const c of this.containers.values()){
            putNode(this.containerNode(c,evidenceRef));
            putEdge({key:`artifact:edge:${sKey}>TARGETS>artifact:file:${c.hash}`,kind:'TARGETS',src:sKey,dst:`artifact:file:${c.hash}`});
          }
        }
      }
      return {nodes:[...nodes.values()],edges:[...edges.values()]};
    }

    if(toolName!=='bash')return {nodes:[],edges:[]};
    const command=args?.command;
    const text=typeof resultText==='string'?resultText:'';
    if(typeof command!=='string'||!command)return {nodes:[],edges:[]};

    const initialCwd=this.cwd??hints?.workspaces?.[0]??null;
    const resolved=resolveShellCommands(command,{initialCwd});
    if(resolved.finalCwd)this.cwd=resolved.finalCwd;

    const isExplicitSha256Cmd=/\bsha256sum\b/.test(command);
    if(!isExplicitSha256Cmd)this.seedFromHints(hints);

    // 1. Process sha256sum observations (strictly preserving target hash mismatch rejection)
    if(isExplicitSha256Cmd){
      for(const item of parseSha256Lines(text)){
        const hash=item.sha256,observed=resolveCandidatePath(item.path,this.cwd)??item.path;
        this.hashByPath.set(normalize(observed),hash);
        let matchedTarget=false;
        for(const file of files){
          if(!file?.path||!matchesHint(file,hash,observed))continue;
          matchedTarget=true;
          const label=basename(file.path)||basename(observed);
          const paths=[...new Set([file.path,observed].filter(Boolean).map(normalize))].sort();
          const bytes=Number.isSafeInteger(file.bytes)?file.bytes:null;
          if(isArchivePath(file.path)||isArchivePath(observed)){
            const c=this.ensureContainer(hash,{label,filePath:file.path,bytes});
            c.paths.add(normalize(observed));
            if(this.files&&path.isAbsolute(normalize(observed))){
              const info=this.files.inspect(normalize(observed),{hints});
              if(info&&info.sha256===hash)for(const m of info.members??[])if(!c.members.has(m.name))c.members.set(m.name,m);
            }
            putNode(this.containerNode(c,evidenceRef));
          }else{
            const key=`artifact:file:${hash}`;
            const existing=nodes.get(key);
            if(existing)existing.attrs.paths=[...new Set([...(existing.attrs.paths??[]),...paths])].sort();
            else putNode({key,kind:'artifact.file',label,attrs:{sha256:hash,paths,bytes},evidenceRefs:[evidenceRef]});
          }
          if(attemptKey)putEdge({key:`artifact:edge:${attemptKey}>OBSERVED>artifact:file:${hash}`,kind:'OBSERVED',src:attemptKey,dst:`artifact:file:${hash}`});
        }
        if(!matchedTarget){
          this.seedFromHints(hints);
          const memberMatch=this.findMemberMatch(observed);
          if(memberMatch)emitMember(memberMatch.container,memberMatch.member.name,hash);
        }
      }
    }

    // 2. Touching known hint files in bash commands (e.g. zipinfo "$Z", ls -la "$F", python3 zipfile)
    if(!isExplicitSha256Cmd&&files.length){
      const allTokens=resolved.segments.flatMap(s=>s.tokens);
      for(const file of files){
        if(!file?.path)continue;
        const normHint=normalize(file.path);
        const mentioned=allTokens.some(tok=>{
          const cand=resolveCandidatePath(tok,this.cwd);
          return cand&&(normalize(cand)===normHint||basename(cand)===basename(normHint));
        })||command.includes(normHint)||command.includes(basename(normHint));
        if(!mentioned)continue;
        const hash=this.hashByPath.get(normHint)??(file.sha256?.toLowerCase());
        if(!hash||!sha256Pattern.test(hash))continue;
        if(isArchivePath(normHint)){
          const c=this.ensureContainer(hash,{label:basename(normHint),filePath:normHint,bytes:file.bytes});
          putNode(this.containerNode(c,evidenceRef));
        }else{
          putNode({key:`artifact:file:${hash}`,kind:'artifact.file',label:basename(normHint),attrs:{sha256:hash,paths:[normHint],bytes:Number.isSafeInteger(file.bytes)?file.bytes:null},evidenceRefs:[evidenceRef]});
        }
        if(attemptKey)putEdge({key:`artifact:edge:${attemptKey}>OBSERVED>artifact:file:${hash}`,kind:'OBSERVED',src:attemptKey,dst:`artifact:file:${hash}`});
      }
    }

    // 3. Parse archive member listings (zipinfo, unzip -l, 7z l, Python zipfile)
    if(/\b(?:zipinfo|unzip|7z|zipfile)\b/.test(command)){
      const listed=parseArchiveListingText(text);
      if(listed.length){
        const allTokens=resolved.segments.flatMap(s=>s.tokens);
        const c=this.matchContainerForToken(allTokens,this.cwd,hints);
        if(c){
          for(const m of listed)if(!c.members.has(m.name))c.members.set(m.name,m);
          putNode(this.containerNode(c,evidenceRef));
          if(attemptKey)putEdge({key:`artifact:edge:${attemptKey}>OBSERVED>artifact:file:${c.hash}`,kind:'OBSERVED',src:attemptKey,dst:`artifact:file:${c.hash}`});
        }
      }
    }

    // 4. Detect direct inspection of known archive members inside bash/python commands
    for(const c of this.containers.values()){
      if(!c.members.size)continue;
      for(const name of c.members.keys()){
        const base=basename(name);
        if(command.includes(name)||(base.length>=5&&command.includes(base)&&!isArchivePath(base))){
          emitMember(c,name,c.extractedHashes.get(name)??null);
        }
      }
    }

    return {nodes:[...nodes.values()],edges:[...edges.values()]};
  }
}
