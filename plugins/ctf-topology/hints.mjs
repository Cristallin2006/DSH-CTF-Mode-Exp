/** Resolve narrow target hints from task/target metadata without guessing hosts. */
const targetKeys=new Set(['target','endpoint','url','target_url','targeturl','base_url','baseurl','origin','host','hostname','address']);
const hostPortPattern=/^(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|\[[0-9a-f:.]+\]|[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?)(?::\d{1,5})?$/i;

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
    if(targetKeys.has(key.toLowerCase()))inspect(child,out);
    else if(key.toLowerCase()==='constraints'||key.toLowerCase()==='data')inspect(child,out);
  }
}

export function targetHintsFromJson(...values){
  const out={origins:new Set(),hosts:new Set(),hostnames:new Set()};
  for(const value of values)inspect(value,out);
  return {origins:[...out.origins].sort(),hosts:[...out.hosts].sort(),hostnames:[...out.hostnames].sort()};
}

export function hasTargetHints(hints){
  return !!hints&&((hints.origins?.length??0)>0||(hints.hosts?.length??0)>0||(hints.hostnames?.length??0)>0);
}

export function mergeHints(...items){
  const out={origins:new Set(),hosts:new Set(),hostnames:new Set()};
  for(const hints of items){
    if(!hints)continue;
    for(const key of ['origins','hosts','hostnames'])for(const value of hints[key]??[])out[key].add(value);
  }
  return {origins:[...out.origins].sort(),hosts:[...out.hosts].sort(),hostnames:[...out.hostnames].sort()};
}
