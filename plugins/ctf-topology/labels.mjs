/** Bounded, non-command labels for generic Attempt/Observation/Feedback nodes. */
const MAX=140;
function clean(value){return String(value).replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,MAX);}
function basename(value){const parts=String(value).replace(/\\/g,'/').split('/');return parts.at(-1)||String(value);}

export function actionSummary(toolName,args={}){
  const name=typeof toolName==='string'&&toolName?toolName:'tool';
  if(name==='bash'&&typeof args?.description==='string'){
    const label=clean(args.description);if(label)return label;
  }
  if(['read','write','edit','read_image'].includes(name)&&typeof args?.file_path==='string'){
    const label=clean(basename(args.file_path));if(label)return clean(name+' '+label);
  }
  if(name==='glob'&&typeof args?.pattern==='string'){
    const label=clean(args.pattern);if(label)return clean('glob '+label);
  }
  if(name==='grep'&&typeof args?.pattern==='string'){
    const label=clean(args.pattern);if(label)return clean('grep '+label);
  }
  if(name==='web_fetch'){
    const raw=Array.isArray(args?.urls)?args.urls[0]:args?.url;
    if(typeof raw==='string'){
      try{const u=new URL(raw);return clean(`web_fetch ${u.origin}${u.pathname}`);}catch{}
    }
  }
  return name;
}
