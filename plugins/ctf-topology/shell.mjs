/** Small quote-aware helpers for reading shell text without executing it. */
import path from 'node:path';

const SPACE=/\s/;
const ASSIGN=/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/;

export function shellTokens(text){
  const out=[];
  let cur='',quote=null,escape=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(escape){cur+=c;escape=false;continue;}
    if(c==='\\'&&quote!=="'"){escape=true;continue;}
    if(quote){if(c===quote)quote=null;else cur+=c;continue;}
    if(c==="'"||c==='"'){quote=c;continue;}
    if(SPACE.test(c)){if(cur){out.push(cur);cur='';}continue;}
    cur+=c;
  }
  if(cur)out.push(cur);
  return out;
}

export function shellSegments(text){
  const out=[];
  let cur='',quote=null,escape=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(escape){cur+=c;escape=false;continue;}
    if(c==='\\'&&quote!=="'"){escape=true;cur+=c;continue;}
    if(quote){cur+=c;if(c===quote)quote=null;continue;}
    if(c==="'"||c==='"'){quote=c;cur+=c;continue;}
    if(c===';'||c==='\n'||c==='|'||c==='&'){
      // Keep ||/&& pairs as a separator too; URLs with literal & should be quoted.
      if(cur.trim())out.push(cur.trim());
      cur='';
      if((c==='|'&&text[i+1]==='|')||(c==='&'&&text[i+1]==='&'))i++;
      continue;
    }
    cur+=c;
  }
  if(cur.trim())out.push(cur.trim());
  return out;
}

function words(text){return shellTokens(text);}

export function expandForLoops(text,{maxWords=200,maxVariants=2000}={}){
  const variants=[];let truncated=false;
  function walk(source,depth){
    if(variants.length>=maxVariants){truncated=true;return;}
    if(depth>4){variants.push(source);return;}
    const re=/for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+([^;\n]+?)\s*(?:;|\n)\s*do\s+([\s\S]*?)\bdone\b/;
    const m=re.exec(source);
    if(!m){variants.push(source);return;}
    const [full,v,list,body]=m;
    if(list.includes('$(')||/(^|\s)\$[A-Za-z_{]/.test(list)||/\bfor\s+[A-Za-z_][A-Za-z0-9_]*\s+in\b/.test(body)){variants.push(source);return;}
    const listWords=words(list);
    if(!listWords.length||listWords.length>maxWords){truncated=true;variants.push(source);return;}
    for(const value of listWords){
      if(variants.length>=maxVariants){truncated=true;break;}
      const replaced=body.replace(new RegExp('\\$\\{'+v+'\\}|\\$'+v+'\\b','g'),value);
      walk(source.slice(0,m.index)+replaced+source.slice(m.index+full.length),depth+1);
    }
  }
  walk(text,0);
  return {variants,truncated};
}

export function looksUnresolved(value){
  return /\$|\bFUZZ\b|\{[^}]*\}|`/.test(String(value??''));
}

function stripHeredocs(text){
  const lines=String(text??'').split(/\r?\n/);
  const out=[];
  let endMarker=null;
  for(const line of lines){
    if(endMarker!==null){
      if(line.trim()===endMarker)endMarker=null;
      continue;
    }
    const m=/<<-?\s*['"]?([A-Za-z_][A-Za-z0-9_]*)['"]?/.exec(line);
    out.push(line);
    if(m)endMarker=m[1];
  }
  return out.join('\n');
}

function substituteVars(value,vars){
  if(typeof value!=='string'||!value.includes('$')||!vars.size)return value;
  if(value.includes('$(')||value.includes('`'))return value;
  return value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g,(full,a,b)=>{
    const key=a||b;
    return vars.has(key)?vars.get(key):full;
  });
}

function unquoteSingleValue(raw){
  const trimmed=String(raw??'').trim();
  const toks=shellTokens(trimmed);
  return toks.length===1?toks[0]:null;
}

/**
 * Resolve literal variable assignments (e.g. B=/path/file) and literal `cd`
 * directories across segments of a shell command without executing anything.
 */
export function resolveShellCommands(command,{initialCwd=null,maxSegments=2000}={}){
  if(typeof command!=='string'||!command)return {segments:[],vars:new Map(),finalCwd:initialCwd};
  const stripped=stripHeredocs(command);
  const expanded=expandForLoops(stripped);
  const segments=[];
  const lastVars=new Map();
  let lastCwd=typeof initialCwd==='string'&&path.isAbsolute(initialCwd)?initialCwd:null;
  for(const variant of expanded.variants){
    const vars=new Map();
    let cwd=typeof initialCwd==='string'&&path.isAbsolute(initialCwd)?initialCwd:null;
    for(const rawSeg of shellSegments(variant)){
      if(segments.length>=maxSegments)break;
      const rawTokens=shellTokens(rawSeg);
      if(!rawTokens.length)continue;
      let idx=0;
      if(rawTokens[0]==='export'&&rawTokens.length>1)idx=1;
      let consumedAllAsAssign=idx<rawTokens.length;
      while(idx<rawTokens.length){
        const m=ASSIGN.exec(rawTokens[idx]);
        if(!m){consumedAllAsAssign=false;break;}
        const val=substituteVars(unquoteSingleValue(m[2])??m[2],vars);
        if(val&&!looksUnresolved(val)&&val.length<=4096){
          const resolved=(cwd&&!path.isAbsolute(val)&&(val.startsWith('./')||val.startsWith('../')||val.includes('/'))&&!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(val))
            ?path.resolve(cwd,val):val;
          vars.set(m[1],resolved);
        }
        idx++;
      }
      if(consumedAllAsAssign)continue;
      const remTokens=rawTokens.slice(idx).map(tok=>substituteVars(tok,vars));
      if(remTokens[0]==='cd'&&remTokens[1]&&!looksUnresolved(remTokens[1])){
        const target=remTokens[1];
        if(path.isAbsolute(target))cwd=path.normalize(target);
        else if(cwd)cwd=path.resolve(cwd,target);
        continue;
      }
      segments.push({
        raw:rawSeg,
        text:substituteVars(rawSeg,vars),
        tokens:remTokens,
        cwd
      });
    }
    for(const [k,v] of vars)lastVars.set(k,v);
    lastCwd=cwd;
    if(segments.length>=maxSegments)break;
  }
  return {segments,vars:lastVars,finalCwd:lastCwd,variantCount:expanded.variants.length};
}

export function resolveCandidatePath(token,cwd=null){
  if(typeof token!=='string')return null;
  let clean=token.trim().replace(/^['"]|['"]$/g,'');
  if(!clean||clean.startsWith('-')||looksUnresolved(clean))return null;
  if(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(clean))return null;
  // Strip trailing glob wildcard or redirection artifacts cleanly rejected
  if(/[*?[\]<>|;]/.test(clean))return null;
  if(path.isAbsolute(clean))return path.normalize(clean);
  if(cwd&&path.isAbsolute(cwd))return path.resolve(cwd,clean);
  return clean.replace(/\\/g,'/').replace(/^\.\//,'');
}

/**
 * Parse sha256sum output lines safely, preserving file paths that contain spaces.
 */
export function parseSha256Lines(text){
  if(typeof text!=='string'||!text)return [];
  const out=[];
  for(const line of text.split(/\r?\n/)){
    const m=/^\s*([a-fA-F0-9]{64})\s+[ *]?(.+?)\s*$/.exec(line);
    if(!m)continue;
    const hash=m[1].toLowerCase();
    const filePath=m[2].trim();
    if(!filePath||filePath.length>4096)continue;
    out.push({sha256:hash,path:filePath});
  }
  return out;
}
