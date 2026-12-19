/** Small quote-aware helpers for reading shell text without executing it. */
const SPACE=/\s/;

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
