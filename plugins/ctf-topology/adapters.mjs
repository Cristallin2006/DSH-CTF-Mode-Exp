/** Per-task Domain Profile adapters for the Phase 1 topology map. */
import {WebAdapter,profile as webProfile,version as webVersion} from './profiles/web.mjs';
import {ReverseAdapter,profile as reverseProfile,version as reverseVersion} from './profiles/reverse.mjs';

export const profiles={
  web:{profile:webProfile,version:webVersion},
  reverse:{profile:reverseProfile,version:reverseVersion}
};

export class DomainAdapters{
  constructor(){
    this.web=new WebAdapter();
    this.reverse=new ReverseAdapter();
  }
  extract(input){
    const nodes=new Map(),edges=new Map();
    for(const adapter of [this.web,this.reverse]){
      let result;
      try{result=adapter.extract(input);}catch{result={nodes:[],edges:[]};}
      for(const node of result.nodes??[]){if(node?.key)nodes.set(node.key,node);}
      for(const edge of result.edges??[]){if(edge?.key)edges.set(edge.key,edge);}
    }
    return {nodes:[...nodes.values()],edges:[...edges.values()]};
  }
}
