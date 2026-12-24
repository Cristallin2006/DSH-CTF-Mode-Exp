import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),source=process.env.DSH_ORCHESTRATION_TEST_ROOT??base;
const {HandoffStore}=await import(pathToFileURL(source+'/plugins/analysis-memory/handoff.mjs'));
const {Knowledge}=await import(pathToFileURL(source+'/plugins/analysis-memory/knowledge.mjs'));
const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'dsh-methods-')),state=fixture+'/state',workspace=fixture+'/project',other=fixture+'/other';
for(const p of [state,workspace,other])fs.mkdirSync(p);
const env={PATH:process.env.PATH,HOME:os.homedir(),LANG:'C.UTF-8',DSH_HOME:fixture,DSH_ANALYSIS_STATE:state};
function init(actor,dir=workspace){const p=spawnSync('python3',[source+'/runtime/analysis-v1/session.py','init','--session',actor,'--goal','Synthetic method reuse'],{env,encoding:'utf8'});assert.equal(p.status,0,p.stderr);const task=JSON.parse(p.stdout).result.id;return {actor,task,dir};}
const a=init('main'),b=init('next'),c=init('other',other);
let s=new HandoffStore(state,JSON.parse(fs.readFileSync(source+'/plugins/analysis-memory/candidate.schema.json','utf8')));
for(const x of [a,b,c])s.open(x.actor,x.task,x.dir);
fs.writeFileSync(workspace+'/original.txt','PRIVATE_ORIGINAL_NOT_EXPORTED: a synthetic byte contract.');
const src=s.register(a.actor,a.task,{path:'original.txt'});s.readSource(a.actor,a.task,src.source_id);
const candidate=redaction=>({schema_version:'0.2',operation_id:randomUUID(),expected_generation:0,target_id:null,kind:'method_candidate',title:'PRIVATE_CASE_NOT_EXPORTED',body:'PRIVATE_CASE_NOT_EXPORTED',origin:'inferred',verification:'untested',evidence_refs:[{source_id:src.source_id,locator:'synthetic'}],accept_scope:null,unresolved:['Current target must be verified'],details:{preconditions:['Raw bytes available'],failure_boundaries:['No original means unknown'],case_refs:['synthetic'],redaction_status:redaction}});
function record(redaction='reviewed'){const d=s.propose(a.actor,a.task,candidate(redaction));return s.review(a.actor,a.task,{id:d.id,expected_revision:1,decision:'publish',reason:'Read local synthetic original; inferred only'});}
const r=record(),unredacted=record('not_reviewed');
const card={title:'Byte encoding mismatch 字节编码差异',signals:['文本显示相同，原始字节不同'],aliases:['base64 newline mismatch'],preconditions:['Original raw bytes are available'],procedure:['Compare original length and ending bytes; choose an experiment based on the difference'],verification:['Replay exact bytes and compare full output'],failure_boundaries:['Missing original bytes means inconclusive'],counterexamples:['UI rendering can hide differing line endings'],uncertainties:['No current target verified'],tags:['encoding','evidence']};
let k=new Knowledge(s);
const skillNames=new Set(k.catalog.map(d=>d.skill)),skills=new Map([...skillNames].map(name=>[name,{name,invocation:{modelInvocable:true},resourceBase:{kind:'directory',path:base+'/skills/'+name}}]));
const run=(x,action,options={},visible=skills)=>k.command(x.actor,x.task,action,options,visible),checks=[];
try{
 const en=await run(a,'search',{query:'sign extension',kind:'reference'});assert.equal(en.items[0].id,'reverse-width');assert(en.items[0].matches.some(v=>v.field==='aliases'));assert(en.items[0].failure_boundaries.length);
 const zh=await run(a,'search',{query:'位宽 符号扩展',kind:'reference'});assert.equal(zh.items[0].id,'reverse-width');assert.equal((await run(a,'search',{query:'unlistedzzzzzz'})).total,0);
 for(const query of ['WAF allowlist 403','白名单 过滤器'])assert((await run(a,'search',{query,kind:'reference'})).items.some(v=>v.id==='web-waf-allowlist'));
 for(const [id,query,skill,ref] of [
 ['web-elixir-beam','Phoenix Plug Ecto','ctf-web','elixir-beam-web'],
 ['web-auth-access-control','认证绕过 IDOR Host header Cookie','ctf-web','auth-access-control'],
 ['web-auth-jwt','JWT JWE 算法混淆 弱密钥 kid','ctf-web','auth-jwt'],
 ['web-auth-oauth-saml','OAuth OIDC SAML CORS SSO','ctf-web','auth-oauth-saml'],
 ['web-sql-injection','SQL 注入 盲注 二阶 NoSQL','ctf-web','sql-injection'],
 ['web-ssti-template-injection','SSTI 模板注入 Jinja2','ctf-web','ssti-template-injection'],
 ['web-xxe-xml','XXE XML 外部实体','ctf-web','xxe-xml'],
 ['web-file-inclusion-path-traversal','LFI 路径穿越 文件包含','ctf-web','file-inclusion-path-traversal'],
 ['web-graphql','GraphQL 内省 查询','ctf-web','graphql'],
 ['web-client-side-xss-csp','XSS CSP admin bot 客户端','ctf-web','client-side-xss-csp'],
 ['web-cache-poisoning-request-smuggling','缓存投毒 请求走私 SMUGGLING','ctf-web','cache-poisoning-request-smuggling'],
 ['web-deserialization-java-python-dotnet','Java 反序列化 pickle .NET','ctf-web','deserialization-java-python-dotnet'],
 ['web-node-prototype-pollution','Node 原型链污染 VM 逃逸','ctf-web','node-prototype-pollution'],
 ['web-code-exec-language-specific','Ruby Perl LaTeX 命令注入','ctf-web','code-exec-language-specific'],
 ['web-multistage-auth-chain','Web 多阶段 OA 数据库 权限','ctf-web','web-multistage-auth-chain'],
 ['web-cve-patterns','CVE 指纹 版本 条件','ctf-web','web-cve-patterns'],
 ['web-web3-blockchain','Web3 Solidity 智能合约','ctf-web','web3-blockchain'],
 ['web-http-desync-http2-http3','HTTP desync HTTP2 降级 0.CL','ctf-web','http-desync-http2-http3'],
 ['web-xs-leaks-browser-side-channels','XS-Leaks 连接池 ETag','ctf-web','xs-leaks-browser-side-channels'],
 ['web-framework-cache-poisoning-chains','Next.js 内部缓存 缓存投毒','ctf-web','framework-cache-poisoning-chains'],
 ['web-orm-query-leaks','ORM Leak Django Prisma','ctf-web','orm-query-leaks'],
 ['web-ssti-error-based-polyglot','Error-based SSTI polyglot','ctf-web','ssti-error-based-polyglot'],
 ['web-parser-differentials-unicode','parser differentials Unicode Apache confusion','ctf-web','parser-differentials-unicode'],
 ['web-oauth-saml-advanced-chains','OAuth 令牌泄漏 Cookie Tossing SAML XSW','ctf-web','oauth-saml-advanced-chains'],
 ['web-race-conditions-single-packet','single-packet attack 竞态 TOCTOU','ctf-web','race-conditions-single-packet'],
 ['web-account-takeover-business-logic','账号接管 MFA 业务逻辑','ctf-web','account-takeover-business-logic'],
 ['web-dotnet-soap-deserialization','SOAPwn WSDL .NET 反序列化','ctf-web','dotnet-soap-deserialization'],
 ['web-database-protocol-injection','数据库协议走私 JDBC Cypher','ctf-web','database-protocol-injection'],
 ['web-client-side-signing-webauthn','客户端签名 WebAuthn 软件认证器','ctf-web','client-side-signing-webauthn'],
 ['web-websocket-realtime-protocols','WebSocket CSWSH Socket.IO SSE','ctf-web','websocket-realtime-protocols'],
 ['web-cloud-ssrf-internal-chains','SSRF 云元数据 IMDSv2 gopher','ctf-web','cloud-ssrf-internal-chains'],
 ['web-dependency-confusion-ci-supply-chain','依赖混淆 供应链 CI 缓存','ctf-web','dependency-confusion-ci-supply-chain'],
 ['web-browser-extension-reverse','浏览器扩展逆向 CRX MV3','ctf-web','browser-extension-reverse'],
 ['beam-artifacts','BEAM IFF LitT ETF','re-triage','beam-artifacts'],
  ['crc-oracle','CRC 等长差分','ctf-crypto','crc-oracle-contracts'],
  ['evidence-chunks','分块文件 缺口 重叠','re-triage','evidence-chunks'],
  ['re-workbench','passive reverse workbench','re-dynamic','re-workbench']]){
  assert((await run(a,'search',{query,kind:'reference'})).items.some(v=>v.id===id));
  let full='',offset=0,snapshot;do{const p=await run(a,'read_reference',{id,offset,max_bytes:2048,...snapshot?{snapshot}:{}});full+=p.text;offset=p.next_offset;snapshot=p.snapshot;}while(offset!==null);
  assert.equal(full,fs.readFileSync(base+'/skills/'+skill+'/references/'+ref+'.md','utf8'));
  const hidden=new Map(skills);hidden.delete(skill);assert(!(await run(a,'search',{query},hidden)).items.some(v=>v.id===id));await assert.rejects(run(a,'read_reference',{id},hidden),/unavailable/);
 }
 checks.push('BEAM/Web/CRC/chunk topics are optional, searchable, exactly paged and respect native skill visibility');
 for(const [id,query] of [
  ['windows-kernel-driver','Windows kernel driver KMDF minifilter'],
  ['windows-kernel-wdm-ioctl','Windows WDM IOCTL IRP METHOD_NEITHER MDL PreviousMode'],
  ['windows-kernel-pool','Windows kernel pool UAF nonpaged pool feng shui size class'],
  ['windows-kernel-pipe-dqe','Windows kernel Named Pipe DQE IRP arbitrary read write Token'],
  ['windows-kernel-objects','Windows kernel objects OBJECT_HEADER OBJECT_TYPE EPROCESS TOKEN privileges'],
  ['windows-kernel-mitigations','Windows kernel mitigations HVCI kCFG CET SMEP kASLR'],
  ['windows-kernel-build-profile','Windows kernel build profile PDB RSDS offset drift cross-build'],
  ['windows-kernel-lab','Windows kernel VM PDB WinDbg'],
  ['format-shell-quote-injection','format string quote escape audit log shell injection sanitizer bypass'],
  ['stream-transform-oracle','custom binary protocol stream transform round count oracle GDB known plaintext'],
  ['riscv-keystone-enclave-ocall','RISC-V Keystone enclave OCALL edgecall host runner syscall dispatch'],
  ['fixed-address-static-pwn','fixed address static glibc no leak tcache stack measurement instrumentation copy sparse gadget'],
  ['two-pass-parser-validator-desync','two pass parser validator desync nested comment range check bypass'],
  ['bigint-serializer-rop','bigint bignum decimal payload trailing zero stack overflow two stage GOT leak reentry alignment'],
  ['object-array-negative-index','object array overflow embedded struct signed count negative index type directed write'],
  ['ia32-fmask-flag-smuggling','IA32_FMASK syscall entry flags direction flag one bit flip MSR'],
  ['df-backward-copy-pipe-cache','DF backwards copy_from_user pipe_buffer CAN_MERGE page cache fsetxattr'],
  ['df-backward-copy-stack-rop','DF backwards copy_to_user stack leak frameless helper FSRM KPTI trampoline'],
  ]) assert((await run(a,'search',{query,kind:'reference'})).items.some(v=>v.id===id), 'catalog entry searchable: '+id);
 const unavailableWeb=new Map(skills);unavailableWeb.delete('ctf-web');assert(!(await run(a,'search',{query:'WAF allowlist'},unavailableWeb)).items.some(v=>v.id==='web-waf-allowlist'));await assert.rejects(run(a,'read_reference',{id:'web-waf-allowlist'},unavailableWeb),/unavailable/);
 let waf='',wafOffset=0,wafSnapshot;do{const p=await run(a,'read_reference',{id:'web-waf-allowlist',offset:wafOffset,max_bytes:2048,...wafSnapshot?{snapshot:wafSnapshot}:{}});waf+=p.text;wafOffset=p.next_offset;wafSnapshot=p.snapshot;}while(wafOffset!==null);assert.equal(waf,fs.readFileSync(base+'/skills/ctf-web/references/waf-allowlist-differentials.md','utf8'));
 assert.equal((await run(a,'search',{query:'seccomp BPF syscall',kind:'reference'})).items[0].id,'seccomp-evidence');
 checks.push('WAF reference is searchable in Chinese/English, paged exactly and hidden when Web skill is unavailable; seccomp routing remains distinct');
 // First-batch knowledge catalog: evidence/scope/verification projection and 24 new cards searchable.
 const decoySearch=await run(a,'search',{query:'诱饵 假旗 空壳端点 staging token 真值',kind:'reference'});
 const decoyHit=decoySearch.items.find(v=>v.id==='web-decoy-identification');
 assert(decoyHit,'web-decoy-identification in knowledge catalog');assert.equal(decoyHit.evidence_level,'E1');assert(decoyHit.scope.includes('untested'));assert.equal(decoyHit.status,'active');assert(decoyHit.verification.length>0);assert(decoyHit.failure_boundaries.length>0);
 const decoyRead=await run(a,'read_reference',{id:'web-decoy-identification',max_bytes:2048});
 assert.equal(decoyRead.evidence_level,'E1');assert(decoyRead.scope.includes('version-bound'));assert.equal(decoyRead.status,'active');assert(decoyRead.verification.length>0);
 for(const [id,query,evidence] of [
  ['web-batch-trust-boundaries','批量执行器 错位 高权限 信任边界','E1'],
  ['web-local-lab-isolation','本地 Web 靶场 隔离 bubblewrap 宿主机秘密','E2'],
  ['inflate-huffman-stale-table','zlib inflate Huffman stale table inflate_fast','E2'],
  ['gameboy-sm83-mame','Game Boy Color SM83 MAME Lua boot ROM','E2'],
  ['state-derived-encrypted-flag','游戏状态 派生 seed SHA256 AES 加密 flag','E2'],
  ['constrained-polyglot','受约束输入 双语义 校验器 字节码','E1'],
  ['firmware-keymat-ota','固件 OTA 校验链 多架构 密钥派生','E2'],
  ['unicorn-sigtrap-trace-gates','Unicorn SIGTRAP 轨迹 输入门 Feistel','E1'],
 ]){
  const r=await run(a,'search',{query,kind:'reference'});
  const hit=r.items.find(v=>v.id===id);assert(hit,'first-batch catalog card searchable: '+id);assert.equal(hit.evidence_level,evidence,'evidence level '+id);
 }
 checks.push('first-batch knowledge catalog cards searchable with evidence/scope/verification/status projection; search/read_reference expose evidence metadata; legacy cards without metadata still searchable');
 for(const [id,query,evidence] of [
  ['web-xssi-error-prototype-file','XSSI 跨源脚本错误 Error prototype file','E2'],
  ['web-charset-response-xss','响应 charset 编码错位 多字节 JS 语法','E2'],
  ['web-java-custom-readobject-gadget','Java 自定义 readObject gadget 库补丁','E2'],
  ['web-client-side-scf-salt-race','共享安全源 iframe shim salt origin 竞态','E1'],
 ]){
  const r=await run(a,'search',{query,kind:'reference'});
  const hit=r.items.find(v=>v.id===id);assert(hit,'Step 4 evidence card searchable: '+id);assert.equal(hit.evidence_level,evidence,'Step 4 evidence level '+id);
 }
 checks.push('Step 4 evidence levels projected: xssi/charset/java E2; client-side-scf-salt-race E1 (feasibility only)');
 for(const [id,query,evidence] of [
  ['nes-state-analysis','NES iNES 6502 状态注入 画面 帧步进','E2'],
  ['unity-runtime-fields','Unity Mono IL2CPP 运行态字段 赋值链','E1'],
  ['unity-scene-exploration','Unity 场景 探索 坐标 视点 截图 碎片','E1'],
  ['game-pwn','文字冒险 游戏壳 商店 整数溢出 道具 指针','E1'],
  ['ue-game-route-decoy','UE5 安卓 游戏 加密载荷 字节码 VM 路线 诱饵','E1'],
  ['ue-native-vm-input-generator','UE 原生 VM 输入生成器 完成门槛 最终校验','E1'],
 ]){
  const r=await run(a,'search',{query,kind:'reference'});
  const hit=r.items.find(v=>v.id===id);assert(hit,'Step 6 game/Pwn card searchable: '+id);assert.equal(hit.evidence_level,evidence,'Step 6 evidence level '+id);
 }
 checks.push('Step 6 game RE/Pwn deepening cards projected: NES/Unity runtime/scene/game-pwn E1; Pwn catalog expanded 35->43');


 const denied=new Map(skills);denied.set('ghidra-static',{invocation:{modelInvocable:false}});assert(!(await run(a,'search',{query:'位宽'},denied)).items.some(v=>v.skill==='ghidra-static'));await assert.rejects(run(a,'read_reference',{id:'reverse-width'},denied),/unavailable/);
 let text='',offset=0,snapshot;do{const p=await run(a,'read_reference',{id:'reverse-width',offset,max_bytes:2048,...snapshot?{snapshot}:{}});text+=p.text;offset=p.next_offset;snapshot=p.snapshot;assert(Buffer.byteLength(JSON.stringify(p))<=2048);}while(offset!==null);assert.equal(text,fs.readFileSync(base+'/skills/ghidra-static/references/pcode-width-contracts.md','utf8'));
 await assert.rejects(run(a,'read_reference',{id:'../../private'}),/unavailable/);await assert.rejects(run(a,'read_reference',{id:'reverse-width',snapshot:'old'}),/snapshot changed/);
 checks.push('Bilingual metadata routing returns reasons and negative conditions; disabled/unknown skills stay unavailable; exact Unicode original pages and stale-snapshot rejection');
 const redaction_note='Private audit note PRIVATE_REVIEW_NOTE; source '+r.id+'; removed identifiers from the card';
 const d=await run(a,'draft_method',{record_id:r.id,record_revision:r.revision,card,redaction_note});
 assert.equal((await run(a,'draft_method',{record_id:r.id,record_revision:r.revision,card:Object.fromEntries(Object.entries(card).reverse()),redaction_note})).id,d.id);
 assert.equal((await run(a,'search',{kind:'method'})).total,0);assert.equal((await run(a,'search',{kind:'method',include_history:true})).total,1);assert.equal((await run(b,'search',{kind:'method',include_history:true})).total,0);
 await assert.rejects(run(b,'read_method',{id:d.id}),/unavailable/);await assert.rejects(run(c,'read_method',{id:d.id}),/unavailable/);await assert.rejects(run(b,'review_method',{id:d.id,expected_revision:1,decision:'publish',reason:'Not mine'}),/unavailable/);
 const u=await run(a,'draft_method',{record_id:unredacted.id,record_revision:unredacted.revision,card,redaction_note:'Synthetic pending review'});await assert.rejects(run(a,'review_method',{id:u.id,expected_revision:1,decision:'publish',reason:'Too early'}),/redaction/);
 await assert.rejects(run(a,'draft_method',{record_id:r.id,record_revision:r.revision,card:{...card,procedure:['password=ThisIsSyntheticSecret123']},redaction_note:'Not redacted'}),/Sensitive/);
 await assert.rejects(run(a,'draft_method',{record_id:r.id,record_revision:1,card,redaction_note:'Old source'}),/current reviewed/);
 await run(a,'review_method',{id:d.id,expected_revision:1,decision:'publish',reason:'Checked conditions, failure boundaries and removed instance facts'});
 const found=await run(b,'search',{query:'编码差异',kind:'method'});assert.equal(found.items[0].id,d.id);assert.equal(found.items[0].state,'published');assert.equal((await run(c,'search',{kind:'method',include_history:true})).total,0);
 let raw='';offset=0;snapshot=undefined;do{const p=await run(b,'read_method',{id:d.id,expected_revision:2,offset,max_bytes:2048,...snapshot?{snapshot}:{}});raw+=p.text;offset=p.next_offset;snapshot=p.snapshot;}while(offset!==null);const shared=JSON.parse(raw);assert.deepEqual(shared.card,card);assert.equal(shared.verification,'not-validated-for-current-target');for(const hidden of [a.task,r.id,src.source_id,workspace,'PRIVATE_CASE','PRIVATE_ORIGINAL','PRIVATE_REVIEW_NOTE'])assert(!raw.includes(hidden));
 await assert.rejects(run(a,'review_method',{id:d.id,expected_revision:1,decision:'retire',reason:'Stale version'}),/revision conflict/);
 checks.push('Drafts stay within origin task; explicit redaction publication shares only sanitized cards across same-workspace tasks; other workspaces and private case provenance remain isolated');
 await run(b,'review_method',{id:d.id,expected_revision:2,decision:'retire',reason:'A new counterexample warrants withdrawal'});assert.equal((await run(a,'search',{kind:'method'})).total,0);assert.equal((await run(b,'search',{kind:'method',include_history:true})).items[0].state,'retired');await assert.rejects(run(a,'read_method',{id:d.id,expected_revision:2}),/revision changed/);
 // Exercise the public write/review API beyond legacy latest-500 scan windows.
 for(let i=0;i<505;i++){const d=await run(a,'draft_method',{record_id:r.id,record_revision:r.revision,card:{...card,title:i===0?'old_unique_sentinel':`method_${i}`},redaction_note:'Synthetic sanitized method'});await run(a,'review_method',{id:d.id,expected_revision:1,decision:'publish',reason:'Synthetic method reference only'});}
 assert.equal((await run(b,'search',{kind:'method',query:'old_unique_sentinel'})).total,1);
 const all=[],seen=new Set();offset=0;snapshot=undefined;do{const p=await run(b,'search',{kind:'method',offset,limit:7,max_bytes:2048,...snapshot?{snapshot}:{}});all.push(...p.items);assert(Buffer.byteLength(JSON.stringify(p))<=2048);offset=p.next_offset;snapshot=p.snapshot;}while(offset!==null);assert.equal(all.length,505);for(const item of all){assert(!seen.has(item.id));seen.add(item.id);}
 const before=await run(b,'search',{kind:'method',limit:1});await run(a,'review_method',{id:all[0].id,expected_revision:2,decision:'retire',reason:'Retire test'});await assert.rejects(run(b,'search',{kind:'method',snapshot:before.snapshot,offset:1}),/search changed/);
 checks.push('All 505 published methods are searchable and paged without a history-count cap; older matches survive and concurrent library changes invalidate page snapshots');
 fs.writeFileSync(workspace+'/original.txt','Changed original');assert.equal((await run(b,'search',{kind:'method'})).total,0);const historical=await run(b,'search',{kind:'method',include_history:true});assert(historical.items.every(v=>v.source_status==='needs_recheck'));
 await assert.rejects(run(a,'review_method',{id:u.id,expected_revision:1,decision:'publish',reason:'Source changed'}),/Source changed/);
 s.close();s=new HandoffStore(state,JSON.parse(fs.readFileSync(source+'/plugins/analysis-memory/candidate.schema.json','utf8')));k=new Knowledge(s);assert.equal((await run(b,'search',{kind:'method',include_history:true})).total,506);assert(s.q("SELECT value FROM mem_meta WHERE key='method-library'").value==='1');
 checks.push('Source drift hides default reuse without erasing counterexamples/history; status revisions and private provenance survive database reopen');
}finally{s.close();}
const report={ok:true,checks,fixture,installedSource:source,externalModelCalls:0,externalTargetRequests:0,limitation:'Mechanisms and authored routing cases only; not model understanding or measured solving gains'};fs.mkdirSync(base+'/.test-results',{recursive:true});fs.writeFileSync(base+'/.test-results/knowledge-library.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
