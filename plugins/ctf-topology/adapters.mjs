/** Per-task Domain Profile adapters for the Phase 1/2 topology map. */
import {WebAdapter,profile as webProfile,version as webVersion} from './profiles/web.mjs';
import {ReverseAdapter,profile as reverseProfile,version as reverseVersion} from './profiles/reverse.mjs';
import {ArtifactAdapter,profile as artifactProfile,version as artifactVersion} from './profiles/artifact.mjs';
import {ServiceAdapter,profile as serviceProfile,version as serviceVersion} from './profiles/service.mjs';
import {FileInspector} from './files.mjs';

export const profiles={
  web:{profile:webProfile,version:webVersion},
  reverse:{profile:reverseProfile,version:reverseVersion},
  artifact:{profile:artifactProfile,version:artifactVersion},
  service:{profile:serviceProfile,version:serviceVersion}
};

export class DomainAdapters{
  constructor({allowDisk=true}={}){
    this.files=new FileInspector({allowDisk});
    this.web=new WebAdapter();
    this.reverse=new ReverseAdapter({files:this.files});
    this.artifact=new ArtifactAdapter({files:this.files});
    this.service=new ServiceAdapter();
  }
  extract(input){
    if(input?.hints)this.files.allowHints(input.hints);
    const nodes=new Map(),edges=new Map();
    for(const adapter of [this.web,this.reverse,this.artifact,this.service]){
      let result;
      try{result=adapter.extract(input);}catch{result={nodes:[],edges:[]};}
      for(const node of result.nodes??[]){if(node?.key)nodes.set(node.key,node);}
      for(const edge of result.edges??[]){if(edge?.key)edges.set(edge.key,edge);}
    }
    // Bridge & deduplicate when an extracted archive member or target file is also a reverse binary
    const binaryByHash=new Map();
    for(const node of nodes.values()){
      if(node.kind==='rev.binary'&&node.attrs?.sha256)binaryByHash.set(node.attrs.sha256,node.key);
    }
    // Also check previously learned binary hashes on the reverse adapter
    for(const [hash,kind] of this.reverse.kindByHash.entries()){
      if(kind==='binary'&&!binaryByHash.has(hash))binaryByHash.set(hash,`rev:binary:${hash}`);
    }
    const remap=new Map();
    for(const [key,node] of nodes){
      if(node.kind==='artifact.file'&&binaryByHash.has(node.attrs?.sha256)){
        remap.set(key,binaryByHash.get(node.attrs.sha256));
        nodes.delete(key);
      }else if(node.kind==='artifact.member'&&node.attrs?.sha256&&binaryByHash.has(node.attrs.sha256)){
        const binKey=binaryByHash.get(node.attrs.sha256);
        remap.set(key,binKey);
        nodes.delete(key);
        if(!nodes.has(binKey)&&this.reverse.pathsByHash.has(node.attrs.sha256)){
          const binNode=this.reverse.binaryNode(node.attrs.sha256,input?.evidenceRef??'derived');
          nodes.set(binKey,{...binNode,origin:'observed',reviewState:'unreviewed',risk:1,source:'ctf-topology.reverse@3'});
        }
      }
    }
    const finalEdges=new Map();
    for(const edge of edges.values()){
      const src=remap.get(edge.src)??edge.src;
      const dst=remap.get(edge.dst)??edge.dst;
      if(src===dst)continue;
      const key=src!==edge.src||dst!==edge.dst?`bridge:${src}>${edge.kind}>${dst}`:edge.key;
      const risk=edge.kind==='CONTAINS'&&String(dst).startsWith('rev:binary:')?1:(edge.risk??0);
      finalEdges.set(key,{...edge,key,src,dst,risk});
    }
    return {nodes:[...nodes.values()],edges:[...finalEdges.values()]};
  }
}
