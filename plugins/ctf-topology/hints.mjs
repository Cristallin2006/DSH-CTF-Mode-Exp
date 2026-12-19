/** Resolve narrow target hints from task/target metadata without guessing hosts. */
const targetKeys=new Set(['target','endpoint','url','target_url','targeturl','base_url','baseurl','origin','host','hostname','address']);
const fileKeys=new Set(['attachment','attachments','sample','samples','file','files','artifact','artifacts','input_path','resolved_host_path','target_path','binary','archive']);
const workspaceKeys=new Set(['workspace','workdir','cwd']);
const hostPortPattern=/^(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|\[[0-9a-f:.]+\]|[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?)(?::\d{1,5})?$/i;
const sha256Pattern=/\b[a-fA-F0-9]{64}\b/;

function normalizeHostPath(raw){
  const trimmed=String(raw??'').trim();
  const win=/^([A-Za-z]):\\(.+)$/.exec(trimmed);
  if(win)return `/mnt/${win[1].toLowerCase()}/${win[2].replace(/\\/g,'/')}`;
  return null;
}

function fileEntry(value,out){
  if(Array.isArray(value)){for(const item of value)fileEntry(item,out);return;}
  if(typeof value==='string'){
    const path=value.trim();
    if(path&&path.length<=4096&&!/^https?:\/\//i.test(path)&&!hostPortPattern.test(path)){
      out.set(path,{path});
      const wsl=normalizeHostPath(path);
      if(wsl&&!out.has(wsl))out.set(wsl,{path:wsl});
    }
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

function serviceEntry(endpoint,meta,out){
  const raw=String(endpoint??'').trim();
  if(!raw||/^https?:\/\//i.test(raw))return;
  const m=/^(?:(tcp|udp):\/\/)?(localhost|(?:\d{1,3}\.){3}\d{1,3}|\[[0-9a-f:.]+\]|[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?):(\d{1,5})$/i.exec(raw);
  if(!m)return;
  const proto=(m[1]??'tcp').toLowerCase(),host=m[2].toLowerCase(),port=Number(m[3]);
  if(port<1||port>65535)return;
  const key=`${proto}:${host}:${port}`;
  const fp=typeof meta?.fingerprint==='string'?meta.fingerprint.slice(0,200):null;
  const existing=out.get(key)??{endpoint:`${host}:${port}`,host,port,proto};
  if(fp&&!existing.fingerprint)existing.fingerprint=fp;
  out.set(key,existing);
}

function inspect(value,out){
  if(Array.isArray(value)){for(const item of value)inspect(item,out);return;}
  if(!value||typeof value!=='object'){
    if(typeof value!=='string')return;
    for(const match of value.matchAll(/https?:\/\/[^\s'"<>]+/gi)){
      try{const url=new URL(match[0]);out.origins.add(url.origin);}catch{}
    }
    if(hostPortPattern.test(value.trim())){
      const host=value.trim().toLowerCase();
      out.hosts.add(host);
      out.hostnames.add(host.replace(/:\d+$/,''));
      serviceEntry(host,null,out.services);
    }
    return;
  }
  for(const [key,child] of Object.entries(value)){
    const lower=key.toLowerCase();
    if(fileKeys.has(lower))fileEntry(child,out.files);
    if(workspaceKeys.has(lower)&&typeof child==='string'&&child.trim().startsWith('/')){
      out.workspaces.add(child.trim().replace(/\/+$/,'')||'/');
    }
    if(targetKeys.has(lower)){
      inspect(child,out);
      if(typeof child==='string')serviceEntry(child,value,out.services);
      if(child&&typeof child==='object'&&!Array.isArray(child)){
        if(typeof child.path==='string'||typeof child.file_path==='string')fileEntry(child,out.files);
        if(typeof child.endpoint==='string')serviceEntry(child.endpoint,child,out.services);
      }
    }
    else if(lower==='constraints'||lower==='data')inspect(child,out);
  }
}

export function targetHintsFromJson(...values){
  const out={origins:new Set(),hosts:new Set(),hostnames:new Set(),files:new Map(),workspaces:new Set(),services:new Map()};
  for(const value of values)inspect(value,out);
  return {
    origins:[...out.origins].sort(),
    hosts:[...out.hosts].sort(),
    hostnames:[...out.hostnames].sort(),
    files:[...out.files.values()].sort((a,b)=>a.path.localeCompare(b.path)),
    workspaces:[...out.workspaces].sort(),
    services:[...out.services.values()].sort((a,b)=>a.endpoint.localeCompare(b.endpoint))
  };
}

export function hasTargetHints(hints){
  return !!hints&&(
    (hints.origins?.length??0)>0||
    (hints.hosts?.length??0)>0||
    (hints.hostnames?.length??0)>0||
    (hints.files?.length??0)>0||
    (hints.workspaces?.length??0)>0||
    (hints.services?.length??0)>0
  );
}

export function mergeHints(...items){
  const out={origins:new Set(),hosts:new Set(),hostnames:new Set(),files:new Map(),workspaces:new Set(),services:new Map()};
  for(const hints of items){
    if(!hints)continue;
    for(const key of ['origins','hosts','hostnames','workspaces'])for(const value of hints[key]??[])out[key].add(value);
    for(const file of hints.files??[])if(file?.path)out.files.set(file.path,{...out.files.get(file.path),...file});
    for(const svc of hints.services??[])if(svc?.endpoint){
      const k=`${svc.proto??'tcp'}:${svc.endpoint}`;
      out.services.set(k,{...out.services.get(k),...svc});
    }
  }
  return {
    origins:[...out.origins].sort(),
    hosts:[...out.hosts].sort(),
    hostnames:[...out.hostnames].sort(),
    files:[...out.files.values()].sort((a,b)=>a.path.localeCompare(b.path)),
    workspaces:[...out.workspaces].sort(),
    services:[...out.services.values()].sort((a,b)=>a.endpoint.localeCompare(b.endpoint))
  };
}
