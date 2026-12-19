import assert from 'node:assert/strict';
import {WebAdapter} from '../plugins/ctf-topology/profiles/web.mjs';
import {ReverseAdapter} from '../plugins/ctf-topology/profiles/reverse.mjs';
import {DomainAdapters} from '../plugins/ctf-topology/adapters.mjs';
import {targetHintsFromJson,mergeHints} from '../plugins/ctf-topology/hints.mjs';

// Target hints are intentionally narrow: URL fields contribute exact origins;
// bare host:port endpoints contribute host-level hints.
const hints=mergeHints(targetHintsFromJson({constraints:{target:'https://target.test:8443'}}),targetHintsFromJson({endpoint:'10.0.0.7:8080'}));
assert.deepEqual(hints.origins,['https://target.test:8443']);
assert.deepEqual(hints.hosts,['10.0.0.7:8080']);

const web=new WebAdapter();
const cmd=[
  'for p in login admin; do curl -sS -X POST -d "user=alice&pass=rawsecret" "https://target.test:8443/$p?token=rawquery" -H "Authorization: Bearer rawheader" -b "sid=rawcookie"; done',
  'curl -sS https://docs.example/external',
  'curl -sS "https://target.test:8443/$unresolved"',
].join('; ');
const webResult=web.extract({toolName:'bash',args:{command:cmd},resultText:'',hints,evidenceRef:'tool:call-web',attemptKey:'attempt:web'});
const endpoints=webResult.nodes.filter(n=>n.kind==='web.endpoint');
assert.deepEqual(endpoints.map(n=>n.key).sort(),[
  'web:endpoint:POST:https://target.test:8443/admin',
  'web:endpoint:POST:https://target.test:8443/login',
]);
assert.deepEqual(webResult.nodes.filter(n=>n.kind==='web.origin').map(n=>n.key),['web:origin:https://target.test:8443']);
assert.deepEqual([...new Set(webResult.nodes.filter(n=>n.kind==='web.parameter').map(n=>n.attrs.name))].sort(),['pass','token','user']);
const webJson=JSON.stringify(webResult);
for(const raw of ['rawsecret','rawquery','rawheader','rawcookie','docs.example','$unresolved'])assert.equal(webJson.includes(raw),false,`raw/unresolved value leaked: ${raw}`);
assert(webResult.edges.some(e=>e.kind==='HAS_ENDPOINT'));
assert(webResult.edges.some(e=>e.kind==='OBSERVED'&&e.src==='attempt:web'));

// Reverse: hash mapping is learned per adapter instance; multiple functions are
// extracted from loop expansion, while a read-bytes address in another segment is not a function.
const reverse=new ReverseAdapter();
const hash='ab'.repeat(32);
const hashResult=reverse.extract({toolName:'bash',args:{command:'sha256sum ./chall'},resultText:`${hash}  ./chall`,hints:null,evidenceRef:'tool:hash',attemptKey:'attempt:hash'});
assert.equal(hashResult.nodes.length,0,'sha256sum only seeds the binary mapping');
const loopCmd='for a in 0x401000 0x401100; do python3 "$SK/rpc_driver.py" decompile ./chall $a; done; python3 "$SK/rpc_driver.py" read-bytes ./chall 0x2cd78';
const reverseResult=reverse.extract({toolName:'bash',args:{command:loopCmd},resultText:'',hints:null,evidenceRef:'tool:rev',attemptKey:'attempt:rev'});
const functions=reverseResult.nodes.filter(n=>n.kind==='rev.function');
assert.deepEqual(functions.map(n=>n.key).sort(),[
  `rev:function:${hash}:401000`,
  `rev:function:${hash}:401100`,
]);
assert.deepEqual(reverseResult.nodes.filter(n=>n.kind==='rev.binary').map(n=>n.key),[`rev:binary:${hash}`]);
assert(reverseResult.edges.some(e=>e.kind==='HAS_FUNCTION'&&e.src===`rev:binary:${hash}`));
assert(reverseResult.edges.some(e=>e.kind==='OBSERVED'&&e.src==='attempt:rev'));
const reverseJson=JSON.stringify(reverseResult);
assert.equal(reverseJson.includes('2cd78'),false,'read-bytes offset must not become a function');
assert.equal(reverseJson.includes('rpc_driver'),false,'raw shell command must not be copied');

const both=new DomainAdapters();
const merged=both.extract({toolName:'bash',args:{command:'curl -sS https://target.test:8443/ping'},resultText:'',hints:{origins:['https://target.test:8443'],hosts:[],hostnames:[]},evidenceRef:'tool:merge',attemptKey:'attempt:merge'});
assert(merged.nodes.some(n=>n.kind==='web.endpoint'));
console.log(JSON.stringify({ok:true,checks:['narrow target hints','loop-expanded Web endpoints','method/body/query parameter extraction','external/unresolved URL exclusion','raw values not copied','Web bridge edge','reverse hash mapping','reverse loop-expanded functions','non-function RPC segment excluded','raw command not copied','merged adapter output'],externalModelCalls:0,externalTargetRequests:0}));
