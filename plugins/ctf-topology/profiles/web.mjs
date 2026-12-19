/** Conservative Web request extraction from actual Solver Bash/Python/fetch calls. No execution. */
import {expandForLoops,resolveShellCommands,shellSegments,shellTokens,looksUnresolved} from '../shell.mjs';

export const profile='web';
export const version=2;
const source='ctf-topology.web@2';
const ignores=new Set(['skill','dsh_solver_feedback','dsh_solver_memory']);
const valueFlags=new Set(['-H','--header','-u','--user','-b','--cookie','-c','--cookie-jar','-o','--output','-e','--referer','-A','--user-agent','-x','--proxy','-w','--write-out','--connect-timeout','-m','--max-time','--retry','--retry-delay','--resolve','--cert','--key','--cacert','--interface','--limit-rate','--max-redirs','--range','-C','--continue-at','-K','--config','--capath','--ciphers','--tlsv1.2']);
const dataFlags=new Set(['-d','--data','--data-raw','--data-binary','--data-urlencode','--data-ascii','--json','-F','--form','--form-string']);
const sensitivePathPattern=/\/(?:admin|login|signin|auth|oauth|token|upload|import|export|flag|debug|internal|actuator|graphql|console|shell|exec|eval)\b/i;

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
function parseCurlTokens(tokens){
  const start=tokens.findIndex(token=>/(^|\/)curl$/.test(token));
  if(start<0)return [];
  let method=null,head=false,data=false;
  const urls=[],bodyParams=new Set();
  for(let i=start+1;i<tokens.length;i++){
    const token=tokens[i];
    if(token==='--'){for(const rest of tokens.slice(i+1))if(/^https?:\/\//i.test(rest)&&!looksUnresolved(rest))urls.push(rest);break;}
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
    if(token.startsWith('-'))continue;
    if(/^https?:\/\//i.test(token)&&!looksUnresolved(token))urls.push(token);
  }
  if(!urls.length)return [];
  const resolvedMethod=method??(head?'HEAD':data?'POST':'GET');
  return urls.flatMap(raw=>{try{return [{url:new URL(raw),method:resolvedMethod,bodyParams:[...bodyParams],via:'curl'}];}catch{return [];}});
}

function parsePythonHttp(command){
  if(!/\bpython3?\b/.test(command)||!/\b(?:requests|httpx|urllib|aiohttp)\b/.test(command))return [];
  const out=[];
  // Match requests.get('http://...') / session.post("http://...") / httpx.put(...)
  for(const m of command.matchAll(/\b(?:requests|httpx|s|sess|session|client)\.(get|post|put|delete|patch|head|options)\s*\(\s*['"](https?:\/\/[^'"\s]+)['"]/gi)){
    const method=m[1].toUpperCase(),rawUrl=m[2];
    if(looksUnresolved(rawUrl))continue;
    try{out.push({url:new URL(rawUrl),method,bodyParams:[],via:'python'});}catch{}
  }
  // Match BASE = 'http://...' + requests.post(f'{BASE}/api' or BASE + '/api')
  const bases=new Map();
  for(const m of command.matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\s*=\s*['"](https?:\/\/[^'"\s]+)['"]/g)){
    if(!looksUnresolved(m[2]))bases.set(m[1],m[2].replace(/\/+$/,''));
  }
  if(bases.size){
    for(const m of command.matchAll(/\b(?:requests|httpx|s|sess|session|client)\.(get|post|put|delete|patch|head|options)\s*\(\s*(?:f['"]\{([A-Za-z_][A-Za-z0-9_]*)\}(\/[^'"\s{}]*)['"]|([A-Za-z_][A-Za-z0-9_]*)\s*\+\s*['"](\/[^'"\s]+)['"])/gi)){
      const method=m[1].toUpperCase();
      const varName=m[2]||m[4],suffix=m[3]||m[5];
      const base=bases.get(varName);
      if(!base||!suffix||looksUnresolved(suffix))continue;
      try{out.push({url:new URL(base+suffix),method,bodyParams:[],via:'python'});}catch{}
    }
  }
  for(const m of command.matchAll(/\burllib\.request\.urlopen\s*\(\s*['"](https?:\/\/[^'"\s]+)['"]/g)){
    if(looksUnresolved(m[1]))continue;
    try{out.push({url:new URL(m[1]),method:'GET',bodyParams:[],via:'python'});}catch{}
  }
  return out;
}

function parseHttpStatus(resultText){
  if(typeof resultText!=='string'||!resultText)return null;
  const codes=[];
  for(const m of resultText.matchAll(/^HTTP\/(?:\d(?:\.\d)?)\s+(\d{3})\b/gm)){
    const code=Number(m[1]);
    if(code>=100&&code<=599)codes.push(code);
  }
  return codes.length?codes.at(-1):null;
}

function endpointRisk(method,pathname){
  if(['POST','PUT','DELETE','PATCH'].includes(method))return 1;
  if(sensitivePathPattern.test(pathname))return 1;
  return 0;
}

function add(nodes,node,evidence){
  if(!node.key||node.key.length>300)return false;
  if(!nodes.has(node.key))nodes.set(node.key,{...node,origin:'observed',reviewState:'unreviewed',risk:node.risk??0,source,evidenceRefs:[evidence]});
  return true;
}
function addEdge(edges,edge,evidence){
  if(!edge.key||edge.key.length>500)return;
  if(!edges.has(edge.key))edges.set(edge.key,{...edge,origin:'observed',reviewState:'unreviewed',risk:edge.risk??0,source,evidenceRefs:[evidence]});
}
function requestNodes(request,evidence,attemptKey,statusCode=null){
  const {url,method,bodyParams,via}=request;
  const originKey='web:origin:'+url.origin;
  const pathname=url.pathname||'/';
  const endpointKey=`web:endpoint:${method}:${url.origin}${pathname}`;
  const nodes=new Map(),edges=new Map();
  const risk=endpointRisk(method,pathname);
  add(nodes,{key:originKey,kind:'web.origin',label:url.origin,attrs:{origin:url.origin,scheme:url.protocol.replace(':',''),host:url.hostname,port:url.port||null}},evidence);
  add(nodes,{
    key:endpointKey,
    kind:'web.endpoint',
    label:`${method} ${url.origin}${pathname}`,
    risk,
    attrs:{
      origin:url.origin,
      method,
      path:pathname,
      method_source:via==='python'?'python_http':(method==='GET'||method==='HEAD'?'curl_or_default':'explicit'),
      ...(statusCode!==null?{last_status:statusCode}:{})
    }
  },evidence);
  addEdge(edges,{key:`web:edge:${originKey}>HAS_ENDPOINT>${endpointKey}`,kind:'HAS_ENDPOINT',src:originKey,dst:endpointKey},evidence);
  if(attemptKey)addEdge(edges,{key:`web:edge:${attemptKey}>OBSERVED>${endpointKey}`,kind:'OBSERVED',src:attemptKey,dst:endpointKey},evidence);
  const params=new Map();
  for(const name of url.searchParams.keys())params.set(name,'query');
  for(const name of bodyParams)params.set(name,'body');
  for(const [name,location] of params){
    if(!/^[A-Za-z_][A-Za-z0-9_.-]{0,120}$/.test(name))continue;
    const key=`web:parameter:${url.origin}${pathname}:${name}`;
    if(key.length>300)continue;
    add(nodes,{key,kind:'web.parameter',label:`${location}:${name}`,attrs:{name,location,origin:url.origin,path:pathname}},evidence);
    addEdge(edges,{key:`web:edge:${endpointKey}>HAS_PARAMETER>${key}`,kind:'HAS_PARAMETER',src:endpointKey,dst:key},evidence);
  }
  return {nodes:[...nodes.values()],edges:[...edges.values()]};
}

export class WebAdapter{
  extract({toolName,args,resultText,hints,evidenceRef,attemptKey}){
    if(ignores.has(toolName)||!hints)return {nodes:[],edges:[]};
    const nodes=new Map(),edges=new Map();
    const matchedRequests=[];
    const collect=requests=>{
      for(const request of requests){
        if(!request.url||!allowed(request.url,hints))continue;
        matchedRequests.push(request);
      }
    };
    if(toolName==='bash'){
      const command=args?.command;
      if(typeof command!=='string'||!command)return {nodes:[],edges:[]};
      const resolved=resolveShellCommands(command);
      let count=0;
      for(const seg of resolved.segments){
        if(count>1000)break;
        if(!seg.tokens.some(t=>/(^|\/)curl$/.test(t)))continue;
        for(const req of parseCurlTokens(seg.tokens)){
          count++;
          collect([req]);
        }
      }
      // Fallback for simple inline loops not stripped
      if(!matchedRequests.length&&/curl\b/.test(command)){
        const expanded=expandForLoops(command);
        for(const variant of expanded.variants){
          if(count>1000)break;
          for(const segment of shellSegments(variant)){
            if(count>1000||!/curl\b/.test(segment))continue;
            for(const req of parseCurlTokens(shellTokens(segment))){count++;collect([req]);}
          }
        }
      }
      for(const req of parsePythonHttp(command))collect([req]);
    }else if(toolName==='web_fetch'){
      const raw=args?.url??args?.urls;
      const list=Array.isArray(raw)?raw:[raw];
      for(const value of list){
        if(typeof value!=='string'||looksUnresolved(value))continue;
        try{const url=new URL(value);collect([{url,method:'GET',bodyParams:[],via:'web_fetch'}]);}catch{}
      }
    }
    const statusCode=matchedRequests.length===1?parseHttpStatus(resultText):null;
    for(const req of matchedRequests){
      const part=requestNodes(req,evidenceRef,attemptKey,statusCode);
      for(const node of part.nodes)nodes.set(node.key,node);
      for(const edge of part.edges)edges.set(edge.key,edge);
    }
    return {nodes:[...nodes.values()],edges:[...edges.values()]};
  }
}
