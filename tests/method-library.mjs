import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {searchMethods,tokenize} from '../plugins/ctf-mode/method-library.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const index = JSON.parse(readFileSync(root + 'method-library/method-index.json', 'utf8'));
const ledger = JSON.parse(readFileSync(root + 'method-library/case-ledger.json', 'utf8'));
const methods = new Map(index.methods.map(method => [method.id, method]));
const checks = [];
const check = (value, message) => assert.equal(value, true, message);

check(index.methods.length === 315, 'method count');
check(index.skillEntries.length === 18, 'skill entry count');
check(index.caseLibraries.length === 8, 'case library count');
check(index.methods.length + index.skillEntries.length + index.caseLibraries.length === 341, 'all skill markdown classified');
check(index.methods.every(method => existsSync(root + method.path)), 'method paths resolve');
check(new Set(index.methods.map(method => method.id)).size === index.methods.length, 'method ids unique');
check(index.methods.filter(method => method.injectable === true).length === 250, 'injectable reference count');
check(index.methods.filter(method => method.injectable === false).length === 65, 'root-level reference count');
check(!Object.hasOwn(index, 'generatedAt'), 'method-index is content-deterministic (no generatedAt)');
check(!Object.hasOwn(ledger, 'generatedAt'), 'case-ledger is content-deterministic (no generatedAt)');
checks.push('341 skill markdown files classified (315 methods, 18 skill entries, 8 case libraries)');
checks.push('250 injectable references/*.md method entries; 65 root-level entries retained but not injectable');
checks.push('method-index/case-ledger are content-deterministic: no generatedAt timestamps, so rebuild hash is stable');

const wpCases = ledger.wpCases;
const pwnCases = wpCases.filter(item => item.category === 'PWN');
check(wpCases.length === 41, '41 WP cases');
check(pwnCases.length === 17, '17 PWN WP cases');
check(pwnCases.every(item => item.method_links.length > 0), 'PWN WPs mapped');
check(wpCases.every(item => item.method_links.length > 0), 'all WPs mapped');
check(wpCases.every(item => item.method_links.every(id => methods.has(id))), 'WP method targets resolve');
const wpArchiveAvailable = existsSync(ledger.wpRoot);
if (wpArchiveAvailable) {
  check(wpCases.every(item => existsSync(item.writeup_path)), 'WP writeups exist');
} else {
  // The private QWB WP archive is intentionally not shipped in this repository.
  // In a clean checkout verify the recorded source references and hashes instead.
  check(wpCases.every(item => typeof item.writeup_path === 'string' && item.writeup_path.endsWith('_WriteUp.md') && /^[0-9a-f]{64}$/.test(item.writeup_sha256)), 'WP source references and hashes recorded');
}
check(['PWN14_hexachord','PWN16_shadowledger','PWN17_Ironclad'].every(id => pwnCases.find(item => item.id === id)?.method_links.some(link => methods.has(link))), 'new PWN WP cards mapped');
check(methods.has('pwn-exploit/references/constrained-polyglot'), 'constraint card indexed');
check(methods.has('pwn-exploit/references/kvm-guest-receipts'), 'KVM guest card indexed');
check(methods.has('pwn-exploit/references/windows-driver-ring'), 'Windows driver card indexed');
check(['windows-kernel-driver','windows-kernel-wdm-ioctl','windows-kernel-pool','windows-kernel-pipe-dqe','windows-kernel-objects','windows-kernel-mitigations','windows-kernel-build-profile','windows-kernel-lab'].every(name => methods.has('pwn-exploit/references/' + name)), 'Windows kernel cards indexed');
check(['format-shell-quote-injection','stream-transform-oracle'].every(name => methods.has('pwn-exploit/references/' + name)), 'local-service format/stream cards indexed');
check(['riscv-keystone-enclave-ocall','fixed-address-static-pwn'].every(name => methods.has('pwn-exploit/references/' + name)), 'RISC-V enclave and fixed-address cards indexed');
check(['two-pass-parser-validator-desync','bigint-serializer-rop'].every(name => methods.has('pwn-exploit/references/' + name)), 'parser-desync and bigint-serializer cards indexed');
check(['object-array-negative-index'].every(name => methods.has('pwn-exploit/references/' + name)), 'object-array negative-index card indexed');
check(['ia32-fmask-flag-smuggling','df-backward-copy-pipe-cache','df-backward-copy-stack-rop'].every(name => methods.has('pwn-exploit/references/' + name)), 'fmask and DF backward-copy cards indexed');
const webB1Cards = ['auth-access-control','auth-jwt','auth-oauth-saml','sql-injection'];
check(webB1Cards.every(name => methods.has('ctf-web/references/' + name)), 'Web B1 auth/SQLi injectable cards indexed');
check(webB1Cards.every(name => methods.get('ctf-web/references/' + name)?.injectable === true), 'Web B1 cards are injectable');
const webB2Cards = ['ssti-template-injection','xxe-xml','file-inclusion-path-traversal','graphql'];
check(webB2Cards.every(name => methods.has('ctf-web/references/' + name)), 'Web B2 SSTI/XXE/LFI/GraphQL injectable cards indexed');
check(webB2Cards.every(name => methods.get('ctf-web/references/' + name)?.injectable === true), 'Web B2 cards are injectable');
const webB3Cards = ['client-side-xss-csp','cache-poisoning-request-smuggling','deserialization-java-python-dotnet','node-prototype-pollution'];
check(webB3Cards.every(name => methods.has('ctf-web/references/' + name)), 'Web B3 client/deser/prototype injectable cards indexed');
check(webB3Cards.every(name => methods.get('ctf-web/references/' + name)?.injectable === true), 'Web B3 cards are injectable');
const webB4Cards = ['code-exec-language-specific','web-multistage-auth-chain','web-cve-patterns','web3-blockchain'];
check(webB4Cards.every(name => methods.has('ctf-web/references/' + name)), 'Web B4 code-exec/multistage/CVE/Web3 injectable cards indexed');
check(webB4Cards.every(name => methods.get('ctf-web/references/' + name)?.injectable === true), 'Web B4 cards are injectable');
const webWaveACards = ['http-desync-http2-http3','xs-leaks-browser-side-channels','framework-cache-poisoning-chains','orm-query-leaks','ssti-error-based-polyglot','parser-differentials-unicode'];
check(webWaveACards.every(name => methods.has('ctf-web/references/' + name)), 'Wave A external high-difficulty cards indexed');
check(webWaveACards.every(name => methods.get('ctf-web/references/' + name)?.injectable === true), 'Wave A cards are injectable');
const webWaveBCards = ['oauth-saml-advanced-chains','race-conditions-single-packet','account-takeover-business-logic','dotnet-soap-deserialization','database-protocol-injection','client-side-signing-webauthn'];
check(webWaveBCards.every(name => methods.has('ctf-web/references/' + name)), 'Wave B external high-difficulty cards indexed');
check(webWaveBCards.every(name => methods.get('ctf-web/references/' + name)?.injectable === true), 'Wave B cards are injectable');
const webWaveCCards = ['websocket-realtime-protocols','cloud-ssrf-internal-chains','dependency-confusion-ci-supply-chain','browser-extension-reverse'];
const webKdfCards = ['signed-cookie-kdf-recovery'];
check(webWaveCCards.every(name => methods.has('ctf-web/references/' + name)), 'Wave C realtime/cloud/supply-chain/extension cards indexed');
check(webWaveCCards.every(name => methods.get('ctf-web/references/' + name)?.injectable === true), 'Wave C cards are injectable');
check(webKdfCards.every(name => methods.has('ctf-web/references/' + name)), 'signed-cookie KDF recovery card indexed');
check(webKdfCards.every(name => methods.get('ctf-web/references/' + name)?.injectable === true), 'signed-cookie KDF recovery card is injectable');
checks.push('signed-cookie KDF recovery card indexed and injectable');
const revPostmortemRefs = ['unicorn-sigtrap-trace-gates','whitebox-cipher-vm-hybrid'];
check(revPostmortemRefs.every(name => methods.has('re-dynamic/references/' + name) && methods.get('re-dynamic/references/' + name)?.injectable === true), 'license postmortem Rev cards indexed and injectable');
const gctf2025HardSolves = ['pwn-exploit/references/inflate-huffman-stale-table','re-dynamic/references/gameboy-sm83-mame','re-dynamic/references/state-derived-encrypted-flag'];
check(gctf2025HardSolves.every(id => methods.has(id) && methods.get(id)?.injectable === true), 'GCTF2025 hard-solve cards indexed and injectable');
checks.push('3 GCTF2025 hard-solve cards indexed/injectable (inflate stale-table, Game Boy/SM83+MAME, state-derived encrypted flag)');
const gctfWeb2025Cards = ['web-local-lab-isolation','class-pollution-flask-perl','client-side-js-safe-devtools','xssi-error-prototype-file','client-side-scf-salt-race','charset-response-xss','java-custom-readobject-gadget'];
check(gctfWeb2025Cards.every(name => methods.has('ctf-web/references/' + name)), 'GCTF2025 Web session/WP cards indexed');
check(gctfWeb2025Cards.every(name => methods.get('ctf-web/references/' + name)?.injectable === true), 'GCTF2025 Web cards are injectable');
checks.push('7 GCTF2025 Web session/WP cards indexed and injectable (local lab isolation, class pollution+Perl symbols, JS safe/DevTools, XSSI/file, SCF salt race, charset XSS, Java custom readObject)');
const cryptoRefs = ['rsa-attacks','ecc-and-isogeny','lattice-lwe-pq','prng-lfsr-stream','block-modes-and-hash','classic-dh-exotic','zkp-and-solvers'];
const miscRefs = ['encodings-media','python-bash-jails','games-vms-constraints','dns-linux-privesc','rf-sdr-and-tooling'];
check(cryptoRefs.every(name => methods.has('ctf-crypto/references/' + name) && methods.get('ctf-crypto/references/' + name)?.injectable === true), 'crypto conversion cards indexed and injectable');
check(miscRefs.every(name => methods.has('ctf-misc/references/' + name) && methods.get('ctf-misc/references/' + name)?.injectable === true), 'misc conversion cards indexed and injectable');
const trafficRefs = ['pcap-triage','protocol-reversing','tunnels','usb-hid','wifi-tls'];
check(trafficRefs.every(name => methods.has('traffic-analysis/references/' + name) && methods.get('traffic-analysis/references/' + name)?.injectable === true), 'traffic-analysis cards are all injectable');

check(!methods.has('pwn-exploit/references/advanced-exploits'), 'case library excluded from methods');
check(ledger.caseLibraries.length === 8, 'case libraries retained privately');
checks.push('41/41 WPs in ledger and mapped (17 PWN, 24 non-PWN); all method targets resolve; 3 new PWN cards present');

const nonPwn = [
  'ctf-web/references/web-batch-trust-boundaries',
  'ctf-web/references/php-ssrf-session-pop',
  'ctf-web/references/web-proxy-internal-binary',
  'ctf-web/references/web-parser-trust-and-upload',
  'ctf-web/references/php-unserialize-lifecycle',
  'ctf-web/references/web-auth-config-ci-cache',
  'ctf-web/references/web-decoy-identification',
  'ctf-web/references/url-parse-ssrf',
  'ctf-web/references/gateway-session-boundary',
  'ctf-crypto/references/falcon-tree-noisy-ls',
  'ctf-crypto/references/custom-cipher-lane-mitm',
  'ctf-crypto/references/ring-lwe-search',
  'ctf-crypto/references/zk-proof-record-recovery',
  'ctf-crypto/references/rsa-known-bits-fault',
  'ctf-misc/references/time-correlation-frame-order',
  'ctf-misc/references/kiosk-totp-component-build',
  'ctf-misc/references/predictable-seed-weight-placement',
  'ctf-misc/references/traffic-console-credential-chain',
  'ctf-misc/references/blackbox-model-discovery',
  'ghidra-static/references/elf-loader-slack-iframe',
  're-triage/references/firmware-keymat-ota',
  're-dynamic/references/trap-trace-instruction-decrypt',
];
check(nonPwn.every(id => methods.has(id)), '22 non-PWN/cross-cut Web cards indexed');
checks.push('24 new WP method cards indexed across web/crypto/misc/reverse plus 3 PWN cards');
check(methods.has('re-dynamic/references/verification-decoy-triage'), 'reverse cross-cut decoy card indexed');
checks.push('reverse cross-cut verification-decoy card indexed');
check(methods.has('ctf-web/references/web-decoy-identification') && methods.get('ctf-web/references/web-decoy-identification')?.injectable === true, 'web cross-cut decoy/ground-truth card indexed and injectable');
checks.push('web cross-cut decoy/ground-truth card indexed and injectable');

const original = [
  'tls-callback-psk','big-endian-uclibc','blind-oracle','gc-managed-runtime','js-engine-bytecode','protocol-data-only','decoy-triage','jit-sandbox','kvm-ioctl','kernel-no-attachment','heap-nibble','blind-forgery','qemu-device','threaded-queue','two-stage-service','leak-finding','browser-pwn',
];
check(original.every(name => methods.has('pwn-exploit/references/' + name)), 'original 17 cards indexed');
checks.push('original 17 PWN cards preserved/indexed plus 3 new PWN cards');

const casesQueries = [
  ['cFS cFE table upload whitelist', 'pwn-exploit/references/protocol-data-only'],
  ['Windows kernel driver cached pointer SipHash RING TXN', 'pwn-exploit/references/windows-driver-ring'],
  ['Windows 64 位 KMDF 文件系统微过滤器通信端口竞态 UAF 驱动逆向', 'pwn-exploit/references/windows-kernel-driver'],
  ['Windows WDM device IOCTL FSCTL METHOD_NEITHER MDL PreviousMode IRP', 'pwn-exploit/references/windows-kernel-wdm-ioctl'],
  ['Windows kernel pool UAF nonpaged pool feng shui size class reclaim', 'pwn-exploit/references/windows-kernel-pool'],
  ['Windows kernel Named Pipe DQE IRP arbitrary read write EPROCESS Token', 'pwn-exploit/references/windows-kernel-pipe-dqe'],
  ['Windows 内核池 命名管道 DQE IRP 任意读写 Token', 'pwn-exploit/references/windows-kernel-pipe-dqe'],
  ['Windows kernel objects handle table OBJECT_HEADER OBJECT_TYPE EPROCESS TOKEN privileges integrity', 'pwn-exploit/references/windows-kernel-objects'],
  ['Windows kernel mitigations HVCI kCFG CET SMEP SMAP KASLR kernel ROP', 'pwn-exploit/references/windows-kernel-mitigations'],
  ['Windows kernel build profile PDB RSDS offset drift Win11 Server cross-build', 'pwn-exploit/references/windows-kernel-build-profile'],
  ['QEMU Windows 11 VM PDB ntkrnlmp testsigning WinDbg kernel debugging', 'pwn-exploit/references/windows-kernel-lab'],
  ['Windows 内核实验环境 PDB 符号 内核调试 测试签名', 'pwn-exploit/references/windows-kernel-lab'],
  ['Windows kernel lab asset cache VMware Hyper-V WinRE eval ISO testsigning', 'pwn-exploit/references/windows-kernel-lab'],
  ['Windows user mode CFG CET heap ROP', 'pwn-exploit/references/windows-mitigations'],
  ['audit log format string quote escape shell injection sanitizer bypass', 'pwn-exploit/references/format-shell-quote-injection'],
  ['custom binary protocol unknown stream transform round count local oracle GDB known plaintext', 'pwn-exploit/references/stream-transform-oracle'],
  ['自定义协议 流变换 轮数 已知明文 本地 oracle', 'pwn-exploit/references/stream-transform-oracle'],
  ['RISC-V Keystone enclave OCALL edgecall host runner syscall dispatch', 'pwn-exploit/references/riscv-keystone-enclave-ocall'],
  ['RISC-V Keystone enclave 宿主 OCALL edgecall 边界', 'pwn-exploit/references/riscv-keystone-enclave-ocall'],
  ['fixed address static glibc no leak tcache stack measurement instrumentation copy sparse gadget', 'pwn-exploit/references/fixed-address-static-pwn'],
  ['固定地址 静态目标 无泄漏 实测堆地址 插桩 稀疏 gadget', 'pwn-exploit/references/fixed-address-static-pwn'],
  ['two pass parser validator desync nested comment range check bypass', 'pwn-exploit/references/two-pass-parser-validator-desync'],
  ['两遍解析 校验器 执行器 注释嵌套 范围检查 差分', 'pwn-exploit/references/two-pass-parser-validator-desync'],
  ['bigint bignum decimal payload trailing zero stack overflow two stage GOT leak reentry alignment', 'pwn-exploit/references/bigint-serializer-rop'],
  ['大整数 十进制载荷 尾随零 序列化 栈溢出 两阶段 GOT 泄漏 重入', 'pwn-exploit/references/bigint-serializer-rop'],
  ['object array overflow embedded struct signed count negative index type directed write', 'pwn-exploit/references/object-array-negative-index'],
  ['对象数组 越界 内嵌结构 有符号计数 负索引 类型驱动写 回调帧', 'pwn-exploit/references/object-array-negative-index'],
  ['ia32 fmask syscall entry flags direction flag one bit flip MSR', 'pwn-exploit/references/ia32-fmask-flag-smuggling'],
  ['IA32_FMASK 入口标志掩码 翻转一位 DF AC TF IF', 'pwn-exploit/references/ia32-fmask-flag-smuggling'],
  ['DF backwards copy_from_user heap underflow pipe_buffer CAN_MERGE page cache fsetxattr', 'pwn-exploit/references/df-backward-copy-pipe-cache'],
  ['反向复制 堆下溢 pipe_buffer 可合并 页缓存覆盖', 'pwn-exploit/references/df-backward-copy-pipe-cache'],
  ['DF backwards copy_to_user stack leak frameless helper FSRM KPTI trampoline', 'pwn-exploit/references/df-backward-copy-stack-rop'],
  ['反向复制 栈泄漏 无帧辅助函数 返回地址覆盖 FSRM', 'pwn-exploit/references/df-backward-copy-stack-rop'],
  ['KVM guest ledger receipt ioctl MAC oracle', 'pwn-exploit/references/kvm-guest-receipts'],
  ['Rubik cube verifier machine code dual semantics', 'pwn-exploit/references/constrained-polyglot'],
  ['魔方 校验器 机器码 双语义', 'pwn-exploit/references/constrained-polyglot'],
  ['headless Firefox image document sync XHR JIT typed array', 'pwn-exploit/references/browser-pwn'],
  ['QEMU custom PCI device UAF', 'pwn-exploit/references/qemu-device'],
  ['TLS PSK callback fork oracle', 'pwn-exploit/references/tls-callback-psk'],
  ['no output seccomp blind oracle', 'pwn-exploit/references/blind-oracle'],
  ['heap high nibble key oracle unsorted', 'pwn-exploit/references/heap-nibble'],
  ['batch execution SQL injection identity PHP shell', 'ctf-web/references/web-batch-trust-boundaries'],
  ['SSRF PHP session deserialization Redis POP chain', 'ctf-web/references/php-ssrf-session-pop'],
  ['Falcon tree bit flip least squares recovery', 'ctf-crypto/references/falcon-tree-noisy-ls'],
  ['kiosk TOTP component manifest build boundary', 'ctf-misc/references/kiosk-totp-component-build'],
  ['trap instruction decryption Unicorn execution trace', 're-dynamic/references/unicorn-sigtrap-trace-gates'],
  ['SIGTRAP TF 单步异常 自修改代码 反调试 VM', 're-dynamic/references/trap-trace-instruction-decrypt'],
  ['verification success whitebox VM payload decoy', 're-dynamic/references/verification-decoy-triage'],
  ['SQL 注入 盲注 布尔 二阶注入', 'ctf-web/references/sql-injection'],
  ['JWT 算法混淆 none 弱密钥 kid 注入', 'ctf-web/references/auth-jwt'],
  ['JWE 令牌 公钥 加密 伪造 claims', 'ctf-web/references/auth-jwt'],
  ['OAuth OIDC SAML CORS 认证绕过', 'ctf-web/references/auth-oauth-saml'],
  ['SAML SSO 断言 RelayState 单点登录', 'ctf-web/references/auth-oauth-saml'],
  ['认证绕过 Host header Cookie IDOR 访问控制', 'ctf-web/references/auth-access-control'],
  ['SSTI 模板注入 Jinja2 Flask 沙箱逃逸', 'ctf-web/references/ssti-template-injection'],
  ['XXE XML 外部实体 文件读取', 'ctf-web/references/xxe-xml'],
  ['LFI 路径穿越 php://filter 文件包含', 'ctf-web/references/file-inclusion-path-traversal'],
  ['GraphQL 注入 内省 查询', 'ctf-web/references/graphql'],
  ['XSS CSP 绕过 admin bot 客户端', 'ctf-web/references/client-side-xss-csp'],
  ['缓存投毒 请求走私 CL.TE', 'ctf-web/references/cache-poisoning-request-smuggling'],
  ['Java 反序列化 ysoserial Python pickle .NET', 'ctf-web/references/deserialization-java-python-dotnet'],
  ['Node 原型链污染 VM 逃逸', 'ctf-web/references/node-prototype-pollution'],
  ['Ruby Perl LaTeX 代码执行 命令注入', 'ctf-web/references/code-exec-language-specific'],
  ['Web 多阶段 内网 OA 数据库 权限', 'ctf-web/references/web-multistage-auth-chain'],
  ['Web 指纹 版本 CVE 条件 验证', 'ctf-web/references/web-cve-patterns'],
  ['Web3 区块链 Solidity ABI 代理', 'ctf-web/references/web3-blockchain'],
  ['HTTP desync endgame HTTP/2 降级 0.CL TE.0 Expect', 'ctf-web/references/http-desync-http2-http3'],
  ['XS-Leaks 连接池 重定向 ETag 长度 侧信道', 'ctf-web/references/xs-leaks-browser-side-channels'],
  ['Next.js 内部缓存 缓存投毒 SSR SSG stale-while-revalidate', 'ctf-web/references/framework-cache-poisoning-chains'],
  ['ORM Leak Django Prisma Beego 过滤字段 时序', 'ctf-web/references/orm-query-leaks'],
  ['error-based SSTI polyglot blind 模板 错误 oracle', 'ctf-web/references/ssti-error-based-polyglot'],
  ['parser differentials Unicode normalization Apache confusion 解析器差分', 'ctf-web/references/parser-differentials-unicode'],
  ['OAuth 令牌泄漏 Cookie Tossing SAML XSW 签名包装', 'ctf-web/references/oauth-saml-advanced-chains'],
  ['single-packet attack 竞态 TOCTOU 单包攻击 HTTP2', 'ctf-web/references/race-conditions-single-packet'],
  ['账号接管 MFA 绕过 密码重置 Host header 业务逻辑', 'ctf-web/references/account-takeover-business-logic'],
  ['SOAPwn WSDL .NET 反序列化 TypeNameHandling', 'ctf-web/references/dotnet-soap-deserialization'],
  ['数据库协议走私 PostgreSQL MongoDB JDBC Cypher Neo4j', 'ctf-web/references/database-protocol-injection'],
  ['客户端签名 WebAuthn 软件认证器 request signing fido2', 'ctf-web/references/client-side-signing-webauthn'],
  ['WebSocket CSWSH Socket.IO SSE 跨站劫持 逐消息授权', 'ctf-web/references/websocket-realtime-protocols'],
  ['SSRF 云元数据 IMDSv2 gopher Redis Docker K8s 内网', 'ctf-web/references/cloud-ssrf-internal-chains'],
  ['依赖混淆 供应链 npm PyPI 构建缓存 制品污染 CI', 'ctf-web/references/dependency-confusion-ci-supply-chain'],
  ['浏览器扩展逆向 CRX MV3 service worker 权限 nativeMessaging', 'ctf-web/references/browser-extension-reverse'],
  ['RSA 小指数 共模 Wiener Boneh-Durfee 部分因子', 'ctf-crypto/references/rsa-attacks'],
  ['ECC 小阶 无效曲线 ECDSA nonce 重用 同源', 'ctf-crypto/references/ecc-and-isogeny'],
  ['格 LLL LWE HNP 截断 LCG Coppersmith', 'ctf-crypto/references/lattice-lwe-pq'],
  ['MT19937 LFSR 流密码 PRNG 预测', 'ctf-crypto/references/prng-lfsr-stream'],
  ['AES-GCM nonce 重用 padding oracle 哈希长度扩展', 'ctf-crypto/references/block-modes-and-hash'],
  ['维吉尼亚 XOR OTP 重用 DH 小群 辫子群', 'ctf-crypto/references/classic-dh-exotic'],
  ['ZKP Z3 SMT 约束 混淆电路 Shamir', 'ctf-crypto/references/zkp-and-solvers'],
  ['编码 IEEE754 UTF-16 BCD Gray code SMS PDU', 'ctf-misc/references/encodings-media'],
  ['pyjail bash jail 绕过 受限 shell', 'ctf-misc/references/python-bash-jails'],
  ['WASM 游戏 Z3 约束 De Bruijn Brainfuck', 'ctf-misc/references/games-vms-constraints'],
  ['DNS IXFR NSEC 重绑定 Linux 提权 sudo monit', 'ctf-misc/references/dns-linux-privesc'],
  ['Unicorn SIGTRAP 轨迹 输入相关解密门 浮点常量 -EBADF TF syscall 8 降 4 查表枚举', 're-dynamic/references/unicorn-sigtrap-trace-gates'],
  ['Chow 白盒 AES T-box g_acc wb_tgt session_state 保护 VM 混合', 're-dynamic/references/whitebox-cipher-vm-hybrid'],
  ['RF SDR IQ QAM CyberChef CTFd API', 'ctf-misc/references/rf-sdr-and-tooling'],
  ['zlib inflate Huffman stale table inflate_fast OOB z_stream zfree', 'pwn-exploit/references/inflate-huffman-stale-table'],
  ['Game Boy Color SM83 MAME Lua boot ROM palette Feistel WRAM 注入', 're-dynamic/references/gameboy-sm83-mame'],
  ['游戏状态 派生 seed SHA256 AES 加密 flag gdb 注入 原程序显示', 're-dynamic/references/state-derived-encrypted-flag'],
];
for (const [query, expected] of casesQueries) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'top result for: ' + query);
  check(!result.matches.some(match => match.id.includes('advanced-exploits')), 'case library not searchable');
}
// Confusable negatives: generic pipe/page-cache, generic kernel stack ROP, setxattr spray,
// SMAP/AC and canonical-Dirty-Pipe queries must not surface the new DF/FMASK cards at #1 or top-3.
const confusableNegatives = [
  ['Dirty Pipe CVE-2022-0847 PIPE_BUF_FLAG_CAN_MERGE page cache overwrite', 'pwn-exploit/references/df-backward-copy-pipe-cache'],
  ['内核栈溢出 KPTI ROP commit_creds 提权', 'pwn-exploit/references/df-backward-copy-stack-rop'],
  ['setxattr kmalloc-64 堆喷 内核 提权', 'pwn-exploit/references/df-backward-copy-pipe-cache'],
  ['SMAP AC flag 内核 绕过', 'pwn-exploit/references/ia32-fmask-flag-smuggling'],
];
const newKernelCards = ['pwn-exploit/references/df-backward-copy-pipe-cache', 'pwn-exploit/references/df-backward-copy-stack-rop', 'pwn-exploit/references/ia32-fmask-flag-smuggling'];
for (const [query, forbidden] of confusableNegatives) {
  const result = searchMethods({observations: query, limit: 5});
  assert.notEqual(result.matches[0]?.id, forbidden, 'confusable query top-1 must not be new card: ' + query);
  check(!result.matches.slice(0, 3).some(match => newKernelCards.includes(match.id)), 'confusable query top-3 excludes new DF/FMASK cards: ' + query);
}
const modprobeLookalike = searchMethods({observations: 'modprobe_path 覆盖 提权 未知 binfmt', limit: 5});
check(!modprobeLookalike.matches.slice(0, 3).some(match => match.id === 'pwn-exploit/references/df-backward-copy-pipe-cache'), 'modprobe_path lookalike does not rank the DF pipe/page-cache card top-3');
const canaryLookalike = searchMethods({observations: 'kernel stack overflow if canary present ret2libc ROP', limit: 5});
check(!canaryLookalike.matches.some(match => newKernelCards.includes(match.id)), 'generic canary stack-ROP lookalike excludes new DF/FMASK cards');
checks.push('Confusable queries (generic Dirty Pipe/page-cache, generic kernel stack ROP, setxattr spray, modprobe_path, SMAP/AC, generic canary ROP) exclude the new DF/FMASK cards from top-3/best matches');
const webB1New = webB1Cards.map(name => 'ctf-web/references/' + name);
const webB2New = webB2Cards.map(name => 'ctf-web/references/' + name);
const webB3New = webB3Cards.map(name => 'ctf-web/references/' + name);
const webB4New = webB4Cards.map(name => 'ctf-web/references/' + name);
const webWaveANew = webWaveACards.map(name => 'ctf-web/references/' + name);
const webWaveBNew = webWaveBCards.map(name => 'ctf-web/references/' + name);
const webWaveCNew = webWaveCCards.map(name => 'ctf-web/references/' + name);
const webNewCards = [...webB1New, ...webB2New, ...webB3New, ...webB4New, ...webWaveANew, ...webWaveBNew, ...webWaveCNew];
const webConfusables = [
  ['WAF 白名单 解析差异 401 403', 'ctf-web/references/waf-allowlist-differentials'],
  ['SQL 盲注 布尔 时间 二阶 UNION 报错', 'ctf-web/references/sql-injection'],
  ['auth access control bypass cookie host header IDOR', 'ctf-web/references/auth-access-control'],
  ['JWT alg none 算法混淆 JKU KID', 'ctf-web/references/auth-jwt'],
  ['SAML SSO 断言 RelayState 单点登录', 'ctf-web/references/auth-oauth-saml'],
  ['SSTI 模板注入 Jinja2 Flask 沙箱逃逸', 'ctf-web/references/ssti-template-injection'],
  ['XXE XML 外部实体 文件读取', 'ctf-web/references/xxe-xml'],
  ['LFI 路径穿越 php://filter 文件包含', 'ctf-web/references/file-inclusion-path-traversal'],
  ['GraphQL 注入 内省 查询', 'ctf-web/references/graphql'],
  ['XSS CSP 绕过 admin bot 客户端', 'ctf-web/references/client-side-xss-csp'],
  ['缓存投毒 请求走私 CL.TE', 'ctf-web/references/cache-poisoning-request-smuggling'],
  ['Java 反序列化 ysoserial Python pickle .NET', 'ctf-web/references/deserialization-java-python-dotnet'],
  ['Node 原型链污染 VM 逃逸', 'ctf-web/references/node-prototype-pollution'],
  ['Ruby Perl LaTeX 代码执行 命令注入', 'ctf-web/references/code-exec-language-specific'],
  ['Web 多阶段 内网 OA 数据库 权限', 'ctf-web/references/web-multistage-auth-chain'],
  ['Web 指纹 版本 CVE 条件 验证', 'ctf-web/references/web-cve-patterns'],
  ['Web3 区块链 Solidity ABI 代理', 'ctf-web/references/web3-blockchain'],
  ['HTTP desync endgame HTTP/2 降级 0.CL TE.0 Expect', 'ctf-web/references/http-desync-http2-http3'],
  ['XS-Leaks 连接池 重定向 ETag 长度 侧信道', 'ctf-web/references/xs-leaks-browser-side-channels'],
  ['Next.js 内部缓存 缓存投毒 SSR SSG stale-while-revalidate', 'ctf-web/references/framework-cache-poisoning-chains'],
  ['ORM Leak Django Prisma Beego 过滤字段 时序', 'ctf-web/references/orm-query-leaks'],
  ['error-based SSTI polyglot blind 模板 错误 oracle', 'ctf-web/references/ssti-error-based-polyglot'],
  ['parser differentials Unicode normalization Apache confusion 解析器差分', 'ctf-web/references/parser-differentials-unicode'],
  ['OAuth 令牌泄漏 Cookie Tossing SAML XSW 签名包装', 'ctf-web/references/oauth-saml-advanced-chains'],
  ['single-packet attack 竞态 TOCTOU 单包攻击 HTTP2', 'ctf-web/references/race-conditions-single-packet'],
  ['账号接管 MFA 绕过 密码重置 Host header 业务逻辑', 'ctf-web/references/account-takeover-business-logic'],
  ['SOAPwn WSDL .NET 反序列化 TypeNameHandling', 'ctf-web/references/dotnet-soap-deserialization'],
  ['数据库协议走私 PostgreSQL MongoDB JDBC Cypher Neo4j', 'ctf-web/references/database-protocol-injection'],
  ['客户端签名 WebAuthn 软件认证器 request signing fido2', 'ctf-web/references/client-side-signing-webauthn'],
  ['WebSocket CSWSH Socket.IO SSE 跨站劫持 逐消息授权', 'ctf-web/references/websocket-realtime-protocols'],
  ['SSRF 云元数据 IMDSv2 gopher Redis Docker K8s 内网', 'ctf-web/references/cloud-ssrf-internal-chains'],
  ['依赖混淆 供应链 npm PyPI 构建缓存 制品污染 CI', 'ctf-web/references/dependency-confusion-ci-supply-chain'],
  ['浏览器扩展逆向 CRX MV3 service worker 权限 nativeMessaging', 'ctf-web/references/browser-extension-reverse'],
  ['RSA 小指数 共模 Wiener Boneh-Durfee 部分因子', 'ctf-crypto/references/rsa-attacks'],
  ['ECC 小阶 无效曲线 ECDSA nonce 重用 同源', 'ctf-crypto/references/ecc-and-isogeny'],
  ['格 LLL LWE HNP 截断 LCG Coppersmith', 'ctf-crypto/references/lattice-lwe-pq'],
  ['MT19937 LFSR 流密码 PRNG 预测', 'ctf-crypto/references/prng-lfsr-stream'],
  ['AES-GCM nonce 重用 padding oracle 哈希长度扩展', 'ctf-crypto/references/block-modes-and-hash'],
  ['维吉尼亚 XOR OTP 重用 DH 小群 辫子群', 'ctf-crypto/references/classic-dh-exotic'],
  ['ZKP Z3 SMT 约束 混淆电路 Shamir', 'ctf-crypto/references/zkp-and-solvers'],
  ['编码 IEEE754 UTF-16 BCD Gray code SMS PDU', 'ctf-misc/references/encodings-media'],
  ['pyjail bash jail 绕过 受限 shell', 'ctf-misc/references/python-bash-jails'],
  ['WASM 游戏 Z3 约束 De Bruijn Brainfuck', 'ctf-misc/references/games-vms-constraints'],
  ['DNS IXFR NSEC 重绑定 Linux 提权 sudo monit', 'ctf-misc/references/dns-linux-privesc'],
  ['RF SDR IQ QAM CyberChef CTFd API', 'ctf-misc/references/rf-sdr-and-tooling'],
];
for (const [query, expected] of webConfusables) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'Web B1 top result for: ' + query);
}
const wafLookalike = searchMethods({observations: 'WAF 白名单 解析差异 401 403', limit: 5});
check(!wafLookalike.matches.slice(0, 2).some(match => webNewCards.includes(match.id)), 'WAF lookalike top-2 excludes Web B1-B4 cards');
const sqlLookalike = searchMethods({observations: 'SQL 盲注 布尔 时间 二阶 UNION 报错', limit: 5});
check(!sqlLookalike.matches.slice(0, 3).some(match => [...webB1Cards.filter(name => name !== 'sql-injection').map(name => 'ctf-web/references/' + name), ...webB2New, ...webB3New, ...webB4New, ...webWaveANew].includes(match.id)), 'SQLi query top-3 excludes Web auth/server-side/client/chain/external cards');
const oauthLookalike = searchMethods({observations: 'OAuth OIDC SAML CORS SSO', limit: 5});
check(oauthLookalike.matches[0]?.id === 'ctf-web/references/auth-oauth-saml', 'OAuth query prefers OAuth/SAML card');
check(!oauthLookalike.matches.slice(0, 2).some(match => ['ctf-web/references/auth-jwt','ctf-web/references/auth-access-control','ctf-web/references/xxe-xml', ...webB3New, ...webB4New, ...webWaveANew].includes(match.id)), 'OAuth query top-2 excludes JWT/auth-access/XXE/client/chain/external cards');
const authLookalike = searchMethods({observations: 'auth access control bypass cookie host header IDOR', limit: 5});
check(!authLookalike.matches.slice(0, 3).some(match => ['ctf-web/references/sql-injection','ctf-web/references/auth-jwt','ctf-web/references/auth-oauth-saml','ctf-web/references/graphql', ...webB3New, ...webB4New, ...webWaveANew].includes(match.id)), 'auth-access query top-3 excludes SQLi/JWT/OAuth/GraphQL/client/chain/external cards');
const sstiLookalike = searchMethods({observations: '格式串 引号逃逸 shell 注入 审计日志', limit: 5});
check(sstiLookalike.matches[0]?.id === 'pwn-exploit/references/format-shell-quote-injection', 'format/shell query prefers PWN format-shell card');
check(sstiLookalike.matches[0]?.id !== 'ctf-web/references/ssti-template-injection', 'format/shell query does not rank SSTI first');
const xxeLookalike = searchMethods({observations: 'SAML SSO 断言 RelayState 单点登录', limit: 5});
check(xxeLookalike.matches[0]?.id === 'ctf-web/references/auth-oauth-saml', 'SAML query prefers OAuth/SAML card');
check(!xxeLookalike.matches.slice(0, 2).some(match => match.id === 'ctf-web/references/xxe-xml'), 'SAML query top-2 excludes XXE card');
const lfiLookalike = searchMethods({observations: 'PHP 反序列化 对象生命周期 POP 链', limit: 5});
check(lfiLookalike.matches[0]?.id === 'ctf-web/references/php-unserialize-lifecycle', 'PHP deserialization query prefers PHP lifecycle card');
check(!lfiLookalike.matches.slice(0, 3).some(match => match.id === 'ctf-web/references/file-inclusion-path-traversal'), 'PHP deserialization query top-3 excludes LFI card');
const graphqlLookalike = searchMethods({observations: 'SQL 盲注 布尔 时间 二阶 UNION 报错', limit: 5});
check(!graphqlLookalike.matches.slice(0, 3).some(match => match.id === 'ctf-web/references/graphql'), 'SQLi query top-3 excludes GraphQL card');
const cacheLookalike = searchMethods({observations: '缓存投毒 请求走私 CL.TE', limit: 5});
check(cacheLookalike.matches[0]?.id === 'ctf-web/references/cache-poisoning-request-smuggling', 'cache/smuggling query prefers cache/smuggling card');
check(cacheLookalike.matches[0]?.id !== 'pwn-exploit/references/ia32-fmask-flag-smuggling', 'cache/smuggling query does not rank PWN FMASK card first');
const codeExecLookalike = searchMethods({observations: '格式串 引号逃逸 shell 注入 审计日志', limit: 5});
check(codeExecLookalike.matches[0]?.id === 'pwn-exploit/references/format-shell-quote-injection', 'format/shell query prefers PWN format-shell card over Web code-exec cards');
const phpDeserLookalike = searchMethods({observations: 'PHP 反序列化 对象生命周期 POP 链', limit: 5});
check(phpDeserLookalike.matches[0]?.id === 'ctf-web/references/php-unserialize-lifecycle', 'PHP deserialization query prefers PHP lifecycle card over generic Java/Python/.NET card');
const nodeLookalike = searchMethods({observations: 'QEMU PCI device UAF', limit: 5});
check(nodeLookalike.matches[0]?.id === 'pwn-exploit/references/qemu-device', 'QEMU device query prefers PWN QEMU card over Node prototype card');
const multistageLookalike = searchMethods({observations: '二进制多阶段本地实验 二进制 多阶段', limit: 5});
check(multistageLookalike.matches[0]?.id === 'pwn-exploit/references/multi-stage-local', 'binary local multi-stage query prefers PWN multi-stage card over Web chain card');
const cveLookalike = searchMethods({observations: 'Next.js RSC middleware bypass', limit: 5});
check(cveLookalike.matches[0]?.id === 'ctf-web/references/nextjs-rsc', 'Next.js RSC query prefers nextjs-rsc card over generic CVE card');
const web3Lookalike = searchMethods({observations: '反向代理 内网 二进制服务', limit: 5});
check(web3Lookalike.matches[0]?.id === 'ctf-web/references/web-proxy-internal-binary', 'reverse-proxy query prefers proxy/internal card over Web3 card');
const webOutOfDomain = searchMethods({observations: 'Windows 内核池 UAF Token 覆盖 WDM IOCTL', limit: 5});
check(!webOutOfDomain.matches.slice(0, 3).some(match => webNewCards.includes(match.id)), 'Windows kernel query top-3 excludes Web B1-B4 and Wave A/B/C cards');
const waveALookalikes = [
  ['缓存投毒 请求走私 CL.TE', 'ctf-web/references/cache-poisoning-request-smuggling'],
  ['SSTI 模板注入 Jinja2 Flask 沙箱逃逸', 'ctf-web/references/ssti-template-injection'],
  ['Next.js RSC middleware bypass', 'ctf-web/references/nextjs-rsc'],
  ['SQL 盲注 布尔 时间 二阶 UNION 报错', 'ctf-web/references/sql-injection'],
  ['XSS CSP 绕过 admin bot 客户端', 'ctf-web/references/client-side-xss-csp'],
  ['WAF 白名单 解析差异 401 403', 'ctf-web/references/waf-allowlist-differentials'],
];
for (const [query, expected] of waveALookalikes) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'Wave A lookalike top result for: ' + query);
}
const waveANegatives = [
  ['SQL 盲注 布尔 时间 二阶 UNION 报错', ['ctf-web/references/orm-query-leaks', 'ctf-web/references/ssti-error-based-polyglot', 'ctf-web/references/parser-differentials-unicode']],
  ['WAF 白名单 解析差异 401 403', ['ctf-web/references/parser-differentials-unicode']],
];
for (const [query, forbidden] of waveANegatives) {
  const result = searchMethods({observations: query, limit: 5});
  check(!result.matches.slice(0, 3).some(match => forbidden.includes(match.id)), 'Wave A lookalike top-3 excludes: ' + query);
}
checks.push('Wave A external cards rank first for desync/XS-Leaks/Next.js-cache/ORM/error-SSTI/parser queries; cache/SSTI/Next.js-RSC/SQLi/XSS/WAF lookalikes keep original top-1 and exclude misroutes');
const waveBLookalikes = [
  ['OAuth OIDC SAML CORS 认证绕过', 'ctf-web/references/auth-oauth-saml'],
  ['auth access control bypass cookie host header IDOR', 'ctf-web/references/auth-access-control'],
  ['Java 反序列化 ysoserial Python pickle .NET', 'ctf-web/references/deserialization-java-python-dotnet'],
  ['SQL 盲注 布尔 时间 二阶 UNION 报错', 'ctf-web/references/sql-injection'],
  ['XSS CSP 绕过 admin bot 客户端', 'ctf-web/references/client-side-xss-csp'],
];
for (const [query, expected] of waveBLookalikes) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'Wave B lookalike top result for: ' + query);
}
const waveBNegatives = [
  ['SQL 盲注 布尔 时间 二阶 UNION 报错', ['ctf-web/references/database-protocol-injection']],
  ['WAF 白名单 解析差异 401 403', ['ctf-web/references/database-protocol-injection', 'ctf-web/references/dotnet-soap-deserialization']],
];
for (const [query, forbidden] of waveBNegatives) {
  const result = searchMethods({observations: query, limit: 5});
  check(!result.matches.slice(0, 3).some(match => forbidden.includes(match.id)), 'Wave B lookalike top-3 excludes: ' + query);
}
checks.push('Wave B external cards rank first for OAuth/SAML/race/ATO/SOAP/DB-protocol/signing queries; base OAuth/auth/deser/SQLi/XSS lookalikes keep original top-1; SQLi/WAF top-3 exclude adjacent DB/SOAP cards');
const waveCLookalikes = [
  ['SSRF PHP session deserialization Redis POP chain', 'ctf-web/references/php-ssrf-session-pop'],
  ['XSS CSP 绕过 admin bot 客户端', 'ctf-web/references/client-side-xss-csp'],
  ['客户端签名 WebAuthn 软件认证器 request signing fido2', 'ctf-web/references/client-side-signing-webauthn'],
  ['鉴权 动态配置 CI 缓存 信任链', 'ctf-web/references/web-auth-config-ci-cache'],
];
for (const [query, expected] of waveCLookalikes) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'Wave C lookalike top result for: ' + query);
}
checks.push('Wave C cards rank first for WebSocket/cloud-SSRF/dependency/extension queries; SSRF-session/XSS/client-signing/CI-cache lookalikes keep original top-1; Windows top-3 excludes all new Web cards');
const crossDomainLookalikes = [
  ['DNS 隧道 pcap 提取', 'traffic-analysis/references/tunnels'],
  ['流量分析 pcap 协议重组', 'traffic-analysis/references/protocol-reversing'],
  ['RSA 已知部分因子 小根 单因子解密', 'ctf-crypto/references/rsa-known-bits-fault'],
  ['Falcon tree bit flip least squares recovery', 'ctf-crypto/references/falcon-tree-noisy-ls'],
  ['WebSocket CSWSH Socket.IO SSE 跨站劫持 逐消息授权', 'ctf-web/references/websocket-realtime-protocols'],
  ['DNS IXFR NSEC 重绑定 Linux 提权 sudo monit', 'ctf-misc/references/dns-linux-privesc'],
];
for (const [query, expected] of crossDomainLookalikes) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'cross-domain lookalike top result for: ' + query);
}
checks.push('crypto/misc/traffic cross-domain queries keep expected top-1 (traffic tunnels, pcap protocol, known-bits RSA, Falcon, WebSocket, DNS/Linux)');
const gctfWebQueries = [
  ['Python recursive copy class pollution Flask secret_key session forging', 'ctf-web/references/class-pollution-flask-perl'],
  ['Perl symbol table UNIVERSAL::can item_delegate file read chain', 'ctf-web/references/class-pollution-flask-perl'],
  ['browser JS safe DevTools conditional breakpoint anti-debug password check', 'ctf-web/references/client-side-js-safe-devtools'],
  ['cross-origin script error XSSI Error.prototype file:// utf-16le leak', 'ctf-web/references/xssi-error-prototype-file'],
  ['shared secure-origin iframe shim salt race Math.random origin hash', 'ctf-web/references/client-side-scf-salt-race'],
  ['response charset encoding mismatch multibyte quote tagged template', 'ctf-web/references/charset-response-xss'],
  ['Java custom readObject gadget classpath command execution', 'ctf-web/references/java-custom-readobject-gadget'],
  ['local web lab bubblewrap host flag static_folder isolation', 'ctf-web/references/web-local-lab-isolation'],
];
for (const [query, expected] of gctfWebQueries) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'GCTF2025 Web top result for: ' + query);
}
const gctfWebLookalikes = [
  ['XSS CSP 绕过 admin bot 客户端', 'ctf-web/references/client-side-xss-csp'],
  ['Java 反序列化 ysoserial Python pickle .NET', 'ctf-web/references/deserialization-java-python-dotnet'],
  ['Node 原型链污染 VM 逃逸', 'ctf-web/references/node-prototype-pollution'],
  ['浏览器侧信道 XS-Leaks 连接池 ETag', 'ctf-web/references/xs-leaks-browser-side-channels'],
  ['编码 IEEE754 UTF-16 BCD Gray code SMS PDU', 'ctf-misc/references/encodings-media'],
  ['parser differentials Unicode normalization Apache confusion 解析器差分', 'ctf-web/references/parser-differentials-unicode'],
  ['WAF 白名单 解析差异 401 403', 'ctf-web/references/waf-allowlist-differentials'],
  ['客户端签名 WebAuthn 软件认证器 request signing fido2', 'ctf-web/references/client-side-signing-webauthn'],
];
for (const [query, expected] of gctfWebLookalikes) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'GCTF2025 Web lookalike top result for: ' + query);
  check(!gctfWebQueries.some(([gq]) => gq === query), 'lookalike query distinct');
}
checks.push('GCTF2025 Web cards rank first for representative class-pollution/JS-safe/XSSI/SCF-race/charset/readObject/isolation queries; base XSS/deserialization/prototype/XS-Leaks/encodings/parser/WAF/signing queries keep intended top-1');
checks.push('Web B1-B4 cards rank first for representative auth/JWT/OAuth/SQLi/SSTI/XXE/LFI/GraphQL/XSS/cache/deser/prototype/code-exec/multistage/CVE/Web3 queries; WAF/SQLi/OAuth/auth-access/SAML/PHP-deser/format-shell/QEMU/multistage/Next.js/proxy/Windows lookalikes respect cross-domain exclusions');
const webDecoyQueries = [
  ['诱饵 假旗 空壳端点 staging token 错误响应 副作用 flag 载体 真值', 'ctf-web/references/web-decoy-identification'],
  ['red herring fake flag build-time decoy runtime flag ground truth', 'ctf-web/references/web-decoy-identification'],
  ['decoy flag carrier permission env metadata pod spec error response side effect', 'ctf-web/references/web-decoy-identification'],
  ['假 flag HTML comment staging token 空壳端点 404 诱饵 真值', 'ctf-web/references/web-decoy-identification'],
];
for (const [query, expected] of webDecoyQueries) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'QWB decoy/ground-truth top result for: ' + query);
}
const webDecoyLookalikes = [
  ['verification success whitebox VM payload decoy', 're-dynamic/references/verification-decoy-triage'],
  ['PHP 反序列化 对象生命周期 POP 链', 'ctf-web/references/php-unserialize-lifecycle'],
  ['SSRF 云元数据 IMDSv2 gopher Redis Docker K8s 内网', 'ctf-web/references/cloud-ssrf-internal-chains'],
  ['WAF 白名单 解析差异 401 403', 'ctf-web/references/waf-allowlist-differentials'],
  ['SQL 注入 盲注 布尔 二阶注入', 'ctf-web/references/sql-injection'],
  ['批量执行器 错位 高权限 服务 信任边界', 'ctf-web/references/web-batch-trust-boundaries'],
];
for (const [query, expected] of webDecoyLookalikes) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'QWB decoy lookalike top result for: ' + query);
}
checks.push('Web decoy/ground-truth card ranks first for decoy/fake-flag/staging/error-side-effect/carrier queries; reverse decoy-triage, PHP lifecycle, cloud SSRF, WAF, SQLi and batch-boundary queries keep intended top-1');
const gctf2025HardLookalikes = [
  ['WASM 游戏 Z3 约束 De Bruijn Brainfuck', 'ctf-misc/references/games-vms-constraints'],
  ['NES iNES 6502 帧步进 状态注入', 're-triage/references/nes-state-analysis'],
  ['Unity MonoBehaviour 程序集 实例字段 场景', 're-triage/references/unity-runtime-fields'],
  ['白盒密码 T-box g_acc 完整性哈希 保护 VM', 're-dynamic/references/whitebox-cipher-vm-hybrid'],
];
for (const [query, expected] of gctf2025HardLookalikes) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'GCTF2025 hard-solve lookalike top result for: ' + query);
}
const gctf2025HardNegatives = [
  ['tcache poisoning heap UAF fastbin dup', 'pwn-exploit/references/inflate-huffman-stale-table'],
  ['kernel stack overflow canary ROP commit_creds', 'pwn-exploit/references/inflate-huffman-stale-table'],
  ['Dirty Pipe CVE-2022-0847 page cache overwrite', 'pwn-exploit/references/inflate-huffman-stale-table'],
];
for (const [query, forbidden] of gctf2025HardNegatives) {
  const result = searchMethods({observations: query, limit: 5});
  assert.notEqual(result.matches[0]?.id, forbidden, 'GCTF2025 hard-solve negative top-1: ' + query);
  check(!result.matches.slice(0, 3).some(match => gctf2025HardSolves.includes(match.id)), 'GCTF2025 hard-solve negative top-3 excludes new cards: ' + query);
}
checks.push('GCTF2025 hard-solve cards rank first for inflate stale-table/Game Boy/SM83 MAME/state-derived encrypted-flag queries; NES/Unity/WASM/whitebox lookalikes keep intended top-1; generic Pwn heap/kernel/Dirty-Pipe queries exclude new cards from top-3');
const domainQueries = [
  ['Windows WDM KMDF IOCTL METHOD_NEITHER MDL IRP', 'pwn-exploit/references/windows-kernel-wdm-ioctl'],
  ['固件 OTA 多架构 校验链 密钥派生', 're-triage/references/firmware-keymat-ota'],
  ['RSA 小指数 共模 Wiener Boneh-Durfee', 'ctf-crypto/references/rsa-attacks'],
  ['Python pyjail 沙箱 builtins 逃逸', 'ctf-misc/references/python-bash-jails'],
  ['WPA TLS SMB3 解密', 'traffic-analysis/references/wifi-tls'],
  ['APK 分诊 AXML 签名 多 dex', 'android-re/references/apk-triage'],
  ['目标侦察 入口 路由 观察', 'ctf-attack-chain/references/recon-target'],
  ['游戏状态 派生 seed SHA256 AES 加密 flag gdb 注入', 're-dynamic/references/state-derived-encrypted-flag'],
];
for (const [query, expected] of domainQueries) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'domain query top result for: ' + query);
}
const domainNegatives = [
  ['Linux 内核栈溢出 KPTI ROP commit_creds', 'pwn-exploit/references/df-backward-copy-stack-rop'],
  ['Web JWT 算法混淆 none 弱密钥', 'ctf-crypto/references/rsa-attacks'],
  ['NES iNES 6502 状态注入 画面', 're-dynamic/references/gameboy-sm83-mame'],
  ['TLS 回调 外部 PSK fork oracle', 'traffic-analysis/references/wifi-tls'],
  ['Web SQL 注入 盲注 二阶', 'ctf-attack-chain/references/linux-privesc'],
];
for (const [query, forbidden] of domainNegatives) {
  const result = searchMethods({observations: query, limit: 5});
  assert.notEqual(result.matches[0]?.id, forbidden, 'domain negative top-1 must not be wrong card: ' + query);
}
checks.push('Domain retrieval guards cover Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain positives and cross-domain negatives (Web JWT vs RSA, NES vs Game Boy, TLS callback vs traffic TLS, Web SQLi vs Linux privesc, kernel ROP vs DF stack)');

const restricted = searchMethods({observations: 'browser jit heap tls', skills: ['pwn-exploit'], limit: 12});
check(restricted.matches.length > 0 && restricted.matches.every(match => match.skill === 'pwn-exploit'), 'skill filter');
check(!restricted.matches.some(match => match.id.includes('/advanced-exploits')), 'case libraries excluded from restricted search');
checks.push('known retrieval queries rank intended method cards first; skill filter and case exclusion verified');
checks.push('Windows kernel driver/WDM/pool/pipe/objects/mitigations/build-profile/lab cards are indexed and rank first for representative queries; user-mode queries prefer user-mode cards');
checks.push('Local-service format-quote/shell-injection and stream-transform-oracle cards are indexed and rank first for representative queries');
checks.push('RISC-V/Keystone enclave-OCALL and fixed-address static tcache/ROP cards are indexed and rank first for representative queries');
checks.push('Two-pass parser/validator desync and bigint-serializer two-stage ROP cards are indexed and rank first for representative queries');
checks.push('Object-array fixed-array overflow, signed count/negative index and type-directed write card is indexed and ranks first for representative queries');
checks.push('IA32_FMASK syscall-entry flag smuggling and DF backward-copy pipe-cache/stack-ROP cards are indexed and rank first for representative queries');
const slashTokens = tokenize('SSRF/Redis DOM/JIT UAF/tcache IOCTL/IRP');
for (const term of ['ssrf', 'redis', 'dom', 'jit', 'uaf', 'tcache', 'ioctl', 'irp']) check(slashTokens.includes(term), 'compound token split: ' + term);
const slashResult = searchMethods({observations: 'SSRF/Redis DOM/JIT UAF/tcache IOCTL/IRP', limit: 8});
check(slashResult.matches.some(match => match.id === 'ctf-web/references/php-ssrf-session-pop'), 'compound query finds SSRF method');
checks.push('slash/hyphen/underscore compound tokens preserve the full token and emit split terms');
// Card governance guard: only documented oversized legacy deep cards; no placeholder-thin injectables.
const oversizedAllow = new Set([
  'ghidra-static/references/ctf-patterns',
  'pwn-exploit/references/format-string',
  'pwn-exploit/references/heap-techniques',
  'pwn-exploit/references/kernel-bypass',
  'pwn-exploit/references/kernel',
  'pwn-exploit/references/overflow-basics',
  'pwn-exploit/references/rop-advanced',
  'pwn-exploit/references/rop-and-shellcode',
]);
const injectableCards = index.methods.filter(method => method.injectable);
const oversizedCards = injectableCards.filter(method => method.bytes > 20480);
check(oversizedCards.every(method => oversizedAllow.has(method.id)), 'no new oversized injectable cards beyond documented allowlist');
check(oversizedCards.length === oversizedAllow.size, 'documented oversized allowlist is current');
check(injectableCards.every(method => method.bytes >= 350), 'no placeholder-thin injectable cards (<350B)');
checks.push('Card governance guard: 8 documented oversized legacy deep cards (>20KB) only; no new oversized; no <350B placeholder injectable cards; 2 former 125B stubs expanded');


console.log(JSON.stringify({ok: true, checks, externalModelCalls: 0, externalTargetRequests: 0}));
