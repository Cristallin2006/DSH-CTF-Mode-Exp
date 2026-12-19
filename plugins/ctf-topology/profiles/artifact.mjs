/** Target-file artifacts from explicit task/target file metadata plus observed sha256sum. */
export const profile='artifact';
export const version=1;
const source='ctf-topology.artifact@1';
const hashPattern=/^\s*([0-9a-fA-F]{64})\s+\*?(.+?)\s*$/;
const sha256=/^[a-fA-F0-9]{64}$/;

function normalize(value){return String(value).replace(/\\/g,'/').replace(/^\.\//,'').replace(/\/+/g,'/');}
function basename(value){const parts=normalize(value).split('/');return parts.at(-1)||String(value);}
function matches(file,hash,observed){
  if(file.sha256&&sha256.test(file.sha256)&&file.sha256.toLowerCase()!==hash)return false;
  if(file.sha256&&file.sha256.toLowerCase()===hash)return true;
  if(!file.path)return false;
  return normalize(file.path)===normalize(observed)||basename(file.path)===basename(observed);
}

export class ArtifactAdapter{
  extract({toolName,args,resultText,hints,evidenceRef}){
    const command=args?.command;
    const files=hints?.files??[];
    if(toolName!=='bash'||typeof command!=='string'||!/\bsha256sum\b/.test(command)||!files.length||typeof resultText!=='string')return {nodes:[],edges:[]};
    const nodes=new Map();
    for(const line of resultText.split(/\r?\n/)){
      const match=hashPattern.exec(line);if(!match)continue;
      const hash=match[1].toLowerCase(),observed=match[2].trim();
      for(const file of files){
        if(!file?.path||!matches(file,hash,observed))continue;
        const label=basename(file.path)||basename(observed);
        const paths=[file.path,observed].filter(Boolean).map(normalize);
        const node={key:`artifact:file:${hash}`,kind:'artifact.file',label,attrs:{sha256:hash,paths:[...new Set(paths)].sort(),bytes:Number.isSafeInteger(file.bytes)?file.bytes:null},evidenceRefs:[evidenceRef]};
        const existing=nodes.get(node.key);
        if(existing)existing.attrs.paths=[...new Set([...(existing.attrs.paths??[]),...node.attrs.paths])].sort();
        else nodes.set(node.key,{...node,origin:'observed',reviewState:'unreviewed',risk:0,source,evidenceRefs:[evidenceRef]});
      }
    }
    return {nodes:[...nodes.values()],edges:[]};
  }
}
