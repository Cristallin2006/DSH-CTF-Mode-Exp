/** Conservative Web request extraction from actual Solver Bash commands. No execution. */
import {expandForLoops,shellSegments,shellTokens,looksUnresolved} from '../shell.mjs';

export const profile='web';
export const version=1;
const source='ctf-topology.web@1';
const ignores=new Set(['skill','dsh_solver_feedback','dsh_solver_memory']);
const valueFlags=new Set(['-H','--header','-u','--user','-b','--cookie','-c','--cookie-jar','-o','--output','-e','--referer','-A','--user-agent','-x','--proxy','-w','--write-out','--connect-timeout','-m','--max-time','--retry','--retry-delay','--resolve','--cert','--key','--cacert','--interface','--limit-rate','--max-redirs','--range','-C','--continue-at','-K','--config','--capath','--ciphers','--tlsv1.2']);
const dataFlags=new Set(['-d','--data','--data-raw','--data-binary','--data-urlencode','--data-ascii','--json','-F','--form','--form-string']);

function allowed(url,hints){
  if(!hints)return false;
  if(hints.origins?.includes(url.origin))return true;
  if(hints.hosts?.includes(url.host))return true;
  if(hints.hostnames?.includes(url.hostname))return true;
  return false;
}
function addParamNames(value,out){
  if(typeof value!=='string'||looksUnresolved(value))return;
  try{
    if(value.trim().startsWith('{')){
      const parsed=JSON.parse(value);
      if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))for(const name of Object.keys(parsed))if(/^[A-Za-z_][A-Za-z0-9_.-]{0,120}$/.test(name))out.add(name);
      return;
    }
    for(const pair of value.split('&')){const name=pair.split('=',1)[0];if(/^[A-Za-z_][A-Za-z0-9_.-]{0,120}$/.test(name))out.add(name);}
  }catch{}
}
function parseCurl(segment){
  const tokens=shellTokens(segment),start=tokens.findIndex(token=>/(^|\/)curl$/.test(token));
  if(start<0)return [];
  let method=null,head=false,data=false;
  const urls=[],bodyParams=new Set();
  for(let i=start+1;i<tokens.length;i++){
    const token=tokens[i];
    if(token==='--'){for(const rest of tokens.slice(i+1))if(/^https?:\/\//i.test(rest))urls.push(rest);break;}
    if(token==='-X'||token==='--request'){
      const value=tokens[++i];if(!value||!/^[A-Za-z]+$/.test(value))return [];method=value.toUpperCase();continue;
    }
    if(token.startsWith('-X')&&token.length>2){const value=token.slice(2);if(!/^[A-Za-z]+$/.test(value))return [];method=value.toUpperCase();continue;}
    if(token.startsWith('--request=')){const value=token.slice('--request='.length);if(!/^[A-Za-z]+$/.test(value))return [];method=value.toUpperCase();continue;}
    if(token==='-I'||token==='--head'){head=true;continue;}
    if(token==='--url'){const value=tokens[++i];if(value&&!looksUnresolved(value))urls.push(value);continue;}
    if(token.startsWith('--url=')){const value=token.slice('--url='.length);if(!looksUnresolved(value))urls.push(value);continue;}
    if(dataFlags.has(token)){
      data=true;const value=tokens[++i];if(value)addParamNames(value,bodyParams);continue;
    }
    if(token.startsWith('--data')||token.startsWith('--json')||token.startsWith('--form')){
      data=true;const eq=token.indexOf('=');const value=eq>=0?token.slice(eq+1):tokens[++i];if(value)addParamNames(value,bodyParams);continue;
    }
    if(valueFlags.has(token)){i++;continue;}
    if(token.startsWith('-')){
      // Unknown flags are ignored; this parser never executes or broadens scope.
      continue;
    }
    if(/^https?:\/\//i.test(token)&&!looksUnresolved(token))urls.push(token);
  }
  if(!urls.length)return [];
  const resolvedMethod=method??(head?'HEAD':data?'POST':'GET');
  return urls.flatMap(raw=>{try{return [{url:new URL(raw),method:resolvedMethod,bodyParams:[...bodyParams]}];}catch{return [];}});
}
function add(nodes,edges,node,evidence,attemptKey){
  if(!node.key||node.key.length>300)return false;
  if(!nodes.has(node.key))nodes.set(node.key,{...node,origin:'observed',reviewState:'unreviewed',risk:0,source,evidenceRefs:[evidence]});
  return true;
}
function addEdge(edges,edge,evidence){
  if(!edge.key||edge.key.length>500)return;
  if(!edges.has(edge.key))edges.set(edge.key,{...edge,origin:'observed',reviewState:'unreviewed',risk:0,source,evidenceRefs:[evidence]});
}
function requestNodes(request,evidence,attemptKey){
  const {url,method,bodyParams}=request;
  const originKey='web:origin:'+url.origin;
  const path=url.pathname||'/';
  const endpointKey=`web:endpoint:${method}:${url.origin}${path}`;
  const nodes=new Map(),edges=new Map();
  const originLabel=url.origin;
  add(nodes,edges,{key:originKey,kind:'web.origin',label:originLabel,attrs:{origin:url.origin,scheme:url.protocol.replace(':',''),host:url.hostname,port:url.port||null}},evidence,attemptKey);
  add(nodes,edges,{key:endpointKey,kind:'web.endpoint',label:`${method} ${url.origin}${path}`,attrs:{origin:url.origin,method,path,method_source:method==='GET'||method==='HEAD'?'curl_or_default':'explicit'}},evidence,attemptKey);
  addEdge(edges,{key:`web:edge:${originKey}>HAS_ENDPOINT>${endpointKey}`,kind:'HAS_ENDPOINT',src:originKey,dst:endpointKey},evidence);
  if(attemptKey)addEdge(edges,{key:`web:edge:${attemptKey}>OBSERVED>${endpointKey}`,kind:'OBSERVED',src:attemptKey,dst:endpointKey},evidence);
  const params=new Map();
  for(const name of url.searchParams.keys())params.set(name,'query');
  for(const name of bodyParams)params.set(name,'body');
  for(const [name,location] of params){
    if(!/^[A-Za-z_][A-Za-z0-9_.-]{0,120}$/.test(name))continue;
    const key=`web:parameter:${url.origin}${path}:${name}`;
    if(key.length>300)continue;
    add(nodes,edges,{key,kind:'web.parameter',label:`${location}:${name}`,attrs:{name,location,origin:url.origin,path}},evidence,attemptKey);
    addEdge(edges,{key:`web:edge:${endpointKey}>HAS_PARAMETER>${key}`,kind:'HAS_PARAMETER',src:endpointKey,dst:key},evidence);
  }
  return {nodes:[...nodes.values()],edges:[...edges.values()]};
}

export class WebAdapter{
  extract({toolName,args,resultText,hints,evidenceRef,attemptKey}){
    if(ignores.has(toolName))return {nodes:[],edges:[]};
    if(!hints)return {nodes:[],edges:[]};
    const nodes=new Map(),edges=new Map();
    const consume=(requests)=>{
      for(const request of requests){
        if(!request.url||!allowed(request.url,hints))continue;
        const part=requestNodes(request,evidenceRef,attemptKey);
        for(const node of part.nodes)nodes.set(node.key,node);
        for(const edge of part.edges)edges.set(edge.key,edge);
      }
    };
    if(toolName==='bash'){
      const command=args?.command;
      if(typeof command!=='string'||!command)return {nodes:[],edges:[]};
      const expanded=expandForLoops(command);
      let count=0;
      for(const variant of expanded.variants){
        if(count>1000)break;
        for(const segment of shellSegments(variant)){
          if(count>1000)break;
          if(!/curl\b/.test(segment))continue;
          for(const request of parseCurl(segment)){
            count++;
            consume([request]);
          }
        }
      }
    }else if(toolName==='web_fetch'){
      const raw=args?.url??args?.urls;
      const list=Array.isArray(raw)?raw:[raw];
      for(const value of list){
        if(typeof value!=='string'||looksUnresolved(value))continue;
        try{const url=new URL(value);consume([{url,method:'GET',bodyParams:[]}]);}catch{}
      }
    }
    return {nodes:[...nodes.values()],edges:[...edges.values()]};
  }
}
