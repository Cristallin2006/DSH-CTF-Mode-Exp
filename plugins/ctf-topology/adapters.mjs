/** Per-task Domain Profile adapters for the Phase 1 topology map. */
import {WebAdapter,profile as webProfile,version as webVersion} from './profiles/web.mjs';
import {ReverseAdapter,profile as reverseProfile,version as reverseVersion} from './profiles/reverse.mjs';
import {ArtifactAdapter,profile as artifactProfile,version as artifactVersion} from './profiles/artifact.mjs';

export const profiles={
  web:{profile:webProfile,version:webVersion},
  reverse:{profile:reverseProfile,version:reverseVersion},
  artifact:{profile:artifactProfile,version:artifactVersion}
};

export class DomainAdapters{
  constructor(){
    this.web=new WebAdapter();
    this.reverse=new ReverseAdapter();
    this.artifact=new ArtifactAdapter();
  }
  extract(input){
    const nodes=new Map(),edges=new Map();
    for(const adapter of [this.web,this.reverse,this.artifact]){
      let result;
      try{result=adapter.extract(input);}catch{result={nodes:[],edges:[]};}
      for(const node of result.nodes??[]){if(node?.key)nodes.set(node.key,node);}
      for(const edge of result.edges??[]){if(edge?.key)edges.set(edge.key,edge);}
    }
    const binaryHashes=new Set([...nodes.values()].filter(node=>node.kind==='rev.binary').map(node=>node.attrs?.sha256).filter(Boolean));
    for(const [key,node] of nodes)if(node.kind==='artifact.file'&&binaryHashes.has(node.attrs?.sha256))nodes.delete(key);
    return {nodes:[...nodes.values()],edges:[...edges.values()]};
  }
}
