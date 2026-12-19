/** Non-HTTP TCP/UDP network service interaction adapter (e.g. Pwn/RPC/Bytecode services). */
export const profile='service';
export const version=1;
const source='ctf-topology.service@1';

function escapeRegex(s){return String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}

export class ServiceAdapter{
  extract({toolName,args,hints,evidenceRef,attemptKey}){
    if(toolName!=='bash')return {nodes:[],edges:[]};
    const services=hints?.services??[];
    const command=args?.command;
    if(!services.length||typeof command!=='string'||!command)return {nodes:[],edges:[]};
    const nodes=new Map(),edges=new Map();
    for(const svc of services){
      if(!svc?.host||!svc?.port)continue;
      const hostRe=new RegExp(`(?:^|[^A-Za-z0-9_.-])${escapeRegex(svc.host)}(?:$|[^A-Za-z0-9_.-])`,'i');
      const portRe=new RegExp(`(?:^|[^0-9])${svc.port}(?:$|[^0-9])`);
      const netClientRe=/\b(?:nc|ncat|netcat|socat|telnet|remote|socket|create_connection|open_connection)\b/;
      const endpointLiteral=command.includes(`${svc.host}:${svc.port}`);
      if(!endpointLiteral&&!(hostRe.test(command)&&portRe.test(command)&&netClientRe.test(command)))continue;
      const proto=svc.proto??'tcp';
      const key=`net:service:${proto}:${svc.host}:${svc.port}`;
      if(key.length>300)continue;
      nodes.set(key,{
        key,
        kind:'net.service',
        label:`${proto.toUpperCase()} ${svc.host}:${svc.port}`,
        origin:'observed',
        reviewState:'unreviewed',
        risk:0,
        source,
        attrs:{
          endpoint:`${svc.host}:${svc.port}`,
          host:svc.host,
          port:svc.port,
          proto,
          ...(svc.fingerprint?{fingerprint:svc.fingerprint}:{})
        },
        evidenceRefs:[evidenceRef]
      });
      if(attemptKey){
        const eKey=`net:edge:${attemptKey}>OBSERVED>${key}`;
        edges.set(eKey,{
          key:eKey,
          kind:'OBSERVED',
          src:attemptKey,
          dst:key,
          origin:'observed',
          reviewState:'unreviewed',
          risk:0,
          source,
          evidenceRefs:[evidenceRef]
        });
      }
    }
    return {nodes:[...nodes.values()],edges:[...edges.values()]};
  }
}
