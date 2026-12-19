import assert from 'node:assert/strict';
import {WebAdapter} from '../plugins/ctf-topology/profiles/web.mjs';
import {ReverseAdapter} from '../plugins/ctf-topology/profiles/reverse.mjs';
import {ArtifactAdapter} from '../plugins/ctf-topology/profiles/artifact.mjs';
import {DomainAdapters} from '../plugins/ctf-topology/adapters.mjs';
import {targetHintsFromJson,mergeHints} from '../plugins/ctf-topology/hints.mjs';
import {actionSummary} from '../plugins/ctf-topology/labels.mjs';
import {translateStepLabel} from '../plugins/ctf-topology/translate.mjs';

// Target hints are intentionally narrow: URL fields contribute exact origins;
// bare host:port endpoints contribute host-level hints.
const hints=mergeHints(targetHintsFromJson({constraints:{target:'https://target.test:8443'}}),targetHintsFromJson({endpoint:'10.0.0.7:8080'}));
assert.deepEqual(hints.origins,['https://target.test:8443']);
assert.deepEqual(hints.hosts,['10.0.0.7:8080']);
const fileHints=mergeHints(
  targetHintsFromJson({sample:'/root/src/qwb-fw/qwb2026_firmware.tar.gz'}),
  targetHintsFromJson({constraints:{attachment:{path:'/tmp/ExceLLM.xlsx',sha256:'cd'.repeat(32),bytes:42}}})
);
assert.deepEqual(fileHints.files.map(file=>file.path),['/root/src/qwb-fw/qwb2026_firmware.tar.gz','/tmp/ExceLLM.xlsx']);
assert.deepEqual(fileHints.files.find(file=>file.path==='/tmp/ExceLLM.xlsx'),{path:'/tmp/ExceLLM.xlsx',sha256:'cd'.repeat(32),bytes:42});
assert.equal(actionSummary('bash',{command:'cat raw-secret',description:'Inspect\t attachment'}),'Inspect attachment');
assert.equal(actionSummary('read',{file_path:'/tmp/work/sharedStrings.xml'}),'read sharedStrings.xml');
assert.equal(actionSummary('bash',{command:'cat raw-secret'}),'bash');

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

// Static reverse tools are common in non-Ghidra solves. nm/objdump add named
// functions only when the command resolves to one known binary hash.
const nmResult=reverse.extract({toolName:'bash',args:{command:'nm -C ./chall | head -80'},resultText:'0000000000001565 T flipBits\n00000000000016b9 T expand\n0000000000001a2d t teehee\n0000000000002000 r SBOX\n                 U puts@GLIBC_2.2.5',hints:null,evidenceRef:'tool:nm',attemptKey:'attempt:nm'});
assert(nmResult.nodes.some(n=>n.key===`rev:binary:${hash}`));
assert(nmResult.nodes.some(n=>n.key===`rev:function:${hash}:1565`&&n.label==='flipBits (0x1565)'));
assert(nmResult.nodes.some(n=>n.key===`rev:function:${hash}:16b9`));
assert.equal(nmResult.nodes.some(n=>n.label.includes('SBOX')||n.label.includes('puts')),false,'data and undefined symbols must not become functions');
const objdumpResult=reverse.extract({toolName:'bash',args:{command:'objdump -d --no-show-raw-insn ./chall'},resultText:'000000000000151d <anti_debug>:\n    151d: ret\n0000000000001a2d <teehee>:\n    1a2d: ret\nDisassembly of section .text:\n',hints:null,evidenceRef:'tool:objdump',attemptKey:'attempt:objdump'});
assert(objdumpResult.nodes.some(n=>n.key===`rev:function:${hash}:151d`&&n.label==='anti_debug (0x151d)'));
assert(objdumpResult.edges.some(e=>e.kind==='HAS_FUNCTION'&&e.dst===`rev:function:${hash}:151d`));
assert.equal(JSON.stringify(objdumpResult).includes('--no-show-raw-insn'),false,'raw static reverse command must not be copied');

const artifact=new ArtifactAdapter();
const artifactHash='cd'.repeat(32);
const artifactResult=artifact.extract({toolName:'bash',args:{command:'sha256sum "$F"'},resultText:`${artifactHash}  /tmp/ExceLLM.xlsx`,hints:fileHints,evidenceRef:'tool:artifact',attemptKey:'attempt:artifact'});
assert.deepEqual(artifactResult.nodes.map(node=>node.key),[`artifact:file:${artifactHash}`]);
assert.equal(artifactResult.nodes[0].kind,'artifact.file');
assert.equal(artifactResult.nodes[0].label,'ExceLLM.xlsx');
assert.equal(artifactResult.nodes[0].attrs.bytes,42);
assert.equal(JSON.stringify(artifactResult).includes('sha256sum'),false,'raw artifact command must not be copied');
const mismatched=artifact.extract({toolName:'bash',args:{command:'sha256sum "$F"'},resultText:`${'ef'.repeat(32)}  /tmp/ExceLLM.xlsx`,hints:fileHints,evidenceRef:'tool:artifact2',attemptKey:'attempt:artifact2'});
assert.equal(mismatched.nodes.length,0,'a known target hash mismatch must not be relabeled as the target');

const both=new DomainAdapters({allowDisk:false});
const merged=both.extract({toolName:'bash',args:{command:'curl -sS https://target.test:8443/ping'},resultText:'',hints:{origins:['https://target.test:8443'],hosts:[],hostnames:[]},evidenceRef:'tool:merge',attemptKey:'attempt:merge'});
assert(merged.nodes.some(n=>n.kind==='web.endpoint'));

// V2 checks: shell variable & cd resolution, filenames with spaces in sha256sum,
// readelf -sW, objdump CALLS edges, Python HTTP extraction, archive member lineage, and TCP service interaction.
const pyWeb=web.extract({
  toolName:'bash',
  args:{command:`python3 - <<'PY'\nimport requests\nBASE='https://target.test:8443'\nrequests.post(f'{BASE}/api/upload', data={'k':'secretval'})\nPY`},
  resultText:'HTTP/1.1 201 Created\n',
  hints,
  evidenceRef:'tool:pyweb',
  attemptKey:'attempt:pyweb'
});
const uploadEp=pyWeb.nodes.find(n=>n.key==='web:endpoint:POST:https://target.test:8443/api/upload');
assert.ok(uploadEp,'Python requests POST against allowed target origin must be extracted');
assert.equal(uploadEp.risk,1,'state-changing/upload endpoint must carry non-zero review risk');
assert.equal(uploadEp.attrs.last_status,201,'single-request HTTP status code must be attached');
assert.equal(JSON.stringify(pyWeb).includes('secretval'),false,'Python body values must not be copied');

const v2Adapters=new DomainAdapters({allowDisk:false});
const zipHash='11'.repeat(32),elfHash='22'.repeat(32);
const v2Hints=targetHintsFromJson({
  constraints:{
    input_path:'/tmp/palatine pack (1).zip',
    workspace:'/tmp/work'
  },
  target:{endpoint:'127.0.0.1:31337',fingerprint:'babyark TCP service'}
});
assert(v2Hints.files.some(f=>f.path==='/tmp/palatine pack (1).zip'),'input_path must be recognized as file hint');
assert(v2Hints.services.some(s=>s.endpoint==='127.0.0.1:31337'),'TCP host:port target must be recognized as service hint');

// Step 1: sha256sum on filename with spaces + zipinfo listing
const step1=v2Adapters.extract({
  toolName:'bash',
  args:{command:'Z="/tmp/palatine pack (1).zip"\nsha256sum "$Z"\nzipinfo -v "$Z"'},
  resultText:`${zipHash}  /tmp/palatine pack (1).zip\nCentral directory entry #1:\n---\n\n  There are an extra 16 bytes preceding this file.\n\n  palatinepack\n  offset of local header from start of archive: 0\nCentral directory entry #2:\n---\n\n  flag.txt\n  offset of local header from start of archive: 100\n`,
  hints:v2Hints,
  evidenceRef:'tool:s1',
  attemptKey:'attempt:s1'
});
const zipNode=step1.nodes.find(n=>n.key===`artifact:file:${zipHash}`);
assert.ok(zipNode,'sha256sum with spaces and shell variable must bind archive target node');
assert.equal(zipNode.attrs.member_count,2,'zipinfo diagnostic lines must not inflate archive member count');

// Step 2: extracted binary sha256sum + readelf -sW with shell variable + objdump CALLS
v2Adapters.extract({
  toolName:'bash',
  args:{command:'W=/tmp/work\nsha256sum "$W/extracted/"*'},
  resultText:`${elfHash}  /tmp/work/extracted/palatinepack\n`,
  hints:v2Hints,
  evidenceRef:'tool:s2',
  attemptKey:'attempt:s2'
});
const step3=v2Adapters.extract({
  toolName:'bash',
  args:{command:'B=/tmp/work/extracted/palatinepack\nreadelf -sW "$B"\nobjdump -d "$B"'},
  resultText:[
    '   10: 0000000000001565   100 FUNC    GLOBAL DEFAULT   14 flipBits',
    '   11: 0000000000001a2d    80 FUNC    LOCAL  DEFAULT   14 teehee',
    '   12: 0000000000001a92   200 FUNC    GLOBAL DEFAULT   14 main',
    '0000000000001a92 <main>:',
    '    1aa0: e8 c0 fa ff ff  call 1565 <flipBits>'
  ].join('\n'),
  hints:v2Hints,
  evidenceRef:'tool:s3',
  attemptKey:'attempt:s3'
});
assert(step3.nodes.some(n=>n.key===`rev:binary:${elfHash}`),'shell variable $B must resolve to extracted ELF hash without colliding with zip hash');
assert(step3.nodes.some(n=>n.key===`rev:function:${elfHash}:1565`&&n.label==='flipBits (0x1565)'),'readelf -sW FUNC symbols must be extracted');
assert(step3.edges.some(e=>e.kind==='CALLS'&&e.src===`rev:function:${elfHash}:1a92`&&e.dst===`rev:function:${elfHash}:1565`),'objdump direct call instructions must produce CALLS edges');

// Step 3: TCP service interaction
const svcOut=v2Adapters.extract({
  toolName:'bash',
  args:{command:`python3 -c "from pwn import remote; io=remote('127.0.0.1', 31337)"`},
  resultText:'',
  hints:v2Hints,
  evidenceRef:'tool:svc',
  attemptKey:'attempt:svc'
});
assert(svcOut.nodes.some(n=>n.key==='net:service:tcp:127.0.0.1:31337'),'pwntools remote against declared TCP service must produce net.service node');

// Deterministic EN -> ZH display-layer step translator (zero model calls, preserves code identifiers)
assert.equal(translateStepLabel('Inspect ELF symbols, imports and strings'),'检查 ELF 符号表、导入表与字符串');
assert.equal(translateStepLabel('Disassemble flipBits, expand, teehee, main'),'反汇编 flipBits、expand、teehee、main');
assert.equal(translateStepLabel('Run sample in isolated directory for verification'),'在隔离目录中运行样本（用于验证）');
assert.equal(translateStepLabel('read workbook.xml'),'读取文件 workbook.xml');
assert.equal(translateStepLabel('Fetch login endpoint result',{isObservation:true}),'请求登录接口 · 结果');

console.log(JSON.stringify({ok:true,checks:['narrow target hints','file & TCP service target hints','bounded action labels','loop-expanded Web endpoints','Python HTTP & status extraction','method/body/query parameter extraction','external/unresolved URL exclusion','raw values not copied','Web bridge edge','reverse hash mapping with shell vars & space paths','readelf -sW & objdump CALLS extraction','static nm/objdump function extraction','non-function RPC segment excluded','archive member lineage & zipinfo noise filtering','TCP service interaction','merged adapter output'],externalModelCalls:0,externalTargetRequests:0}));
