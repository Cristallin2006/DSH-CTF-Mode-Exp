/** Resolve narrow target hints from task/target metadata without guessing hosts. */
const targetKeys=new Set(['target','endpoint','url','target_url','targeturl','base_url','baseurl','origin','host','hostname','address']);
const fileKeys=new Set(['attachment','attachments','sample','samples','file','files','artifact','artifacts']);
const hostPortPattern=/^(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|\[[0-9a-f:.]+\]|[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?)(?::\d{1,5})?$/i;
const sha256Pattern=/\b[a-fA-F0-9]{64}\b/;

function fileEntry(value,out){
  if(Array.isArray(value)){for(const item of value)fileEntry(item,out);return;}
  if(typeof value==='string'){
    const path=value.trim();
    if(path&&path.length<=4096)out.set(path,{path});
    return;
  }
  if(!value||typeof value!=='object')return;
  const path=value.path??value.file_path??value.filepath??value.filename??value.name;
  if(typeof path!=='string'||!path.trim()||path.trim().length>4096)return;
  const clean=path.trim();
  const entry=out.get(clean)??{path:clean};
  const hash=value.sha256??value.hash;
  if(typeof hash==='string'&&sha256Pattern.test(hash))entry.sha256=hash.match(sha256Pattern)[0].toLowerCase();
  if(Number.isSafeInteger(value.bytes)&&value.bytes>=0)entry.bytes=value.bytes;
  else if(Number.isSafeInteger(value.size)&&value.size>=0)entry.bytes=value.size;
  out.set(clean,entry);
}

function inspect(value,out){
  if(Array.isArray(value)){for(const item of value)inspect(item,out);return;}
  if(!value||typeof value!=='object'){
    if(typeof value!=='string')return;
    for(const match of value.matchAll(/https?:\/\/[^\s'"<>]+/gi)){
      try{const url=new URL(match[0]);out.origins.add(url.origin);}catch{}
    }
    if(hostPortPattern.test(value.trim())){
      let host=value.trim().toLowerCase();
      out.hosts.add(host);
      out.hostnames.add(host.replace(/:\d+$/,''));
    }
    return;
  }
  for(const [key,child] of Object.entries(value)){
    const lower=key.toLowerCase();
    if(fileKeys.has(lower))fileEntry(child,out.files);
    if(targetKeys.has(lower)){
      inspect(child,out);
      if(child&&typeof child==='object'&&!Array.isArray(child)&&(typeof child.path==='string'||typeof child.file_path==='string'))fileEntry(child,out.files);
    }
    else if(lower==='constraints'||lower==='data')inspect(child,out);
  }
}

export function targetHintsFromJson(...values){
  const out={origins:new Set(),hosts:new Set(),hostnames:new Set(),files:new Map()};
  for(const value of values)inspect(value,out);
  return {origins:[...out.origins].sort(),hosts:[...out.hosts].sort(),hostnames:[...out.hostnames].sort(),files:[...out.files.values()].sort((a,b)=>a.path.localeCompare(b.path))};
}

export function hasTargetHints(hints){
  return !!hints&&((hints.origins?.length??0)>0||(hints.hosts?.length??0)>0||(hints.hostnames?.length??0)>0||(hints.files?.length??0)>0);
}

export function mergeHints(...items){
  const out={origins:new Set(),hosts:new Set(),hostnames:new Set(),files:new Map()};
  for(const hints of items){
    if(!hints)continue;
    for(const key of ['origins','hosts','hostnames'])for(const value of hints[key]??[])out[key].add(value);
    for(const file of hints.files??[])if(file?.path)out.files.set(file.path,{...out.files.get(file.path),...file});
  }
  return {origins:[...out.origins].sort(),hosts:[...out.hosts].sort(),hostnames:[...out.hostnames].sort(),files:[...out.files.values()].sort((a,b)=>a.path.localeCompare(b.path))};
}
