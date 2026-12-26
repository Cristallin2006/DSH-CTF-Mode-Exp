#!/usr/bin/env python3
"""Build the experimental method catalog and private WP completeness ledger.

The catalog is deliberately read-only metadata for the host's method_lookup tool.
The WP ledger is private: it records source paths/hashes and method links, not WP text.
"""
from __future__ import annotations
import hashlib
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILLS = ROOT / 'skills'
OUT = ROOT / 'method-library'
WP_ROOT = Path(os.environ.get('QWB_WP_REPO', '/root/src/qwb2026-wp-repo'))
PWN_SKILL = 'pwn-exploit'
CASE_LIBRARY = {
    'pwn-exploit/references/advanced-exploits.md',
    'pwn-exploit/references/advanced-exploits-2.md',
    'pwn-exploit/references/advanced-exploits-3.md',
    'pwn-exploit/references/advanced-exploits-4.md',
    'pwn-exploit/references/advanced-exploits-5.md',
    'pwn-exploit/references/field-notes.md',
    'ctf-web/field-notes.md',
    'ctf-crypto/historical.md',
}
PWN_MAP = {
    'PWN1_babel': ['pwn-exploit/references/gc-managed-runtime'],
    'PWN2_babyark': ['pwn-exploit/references/js-engine-bytecode'],
    'PWN3_babysilent': ['pwn-exploit/references/blind-oracle'],
    'PWN4_babystar': ['pwn-exploit/references/protocol-data-only'],
    'PWN5_Babyv8': ['pwn-exploit/references/jit-sandbox'],
    'PWN6_bad_puppet': ['pwn-exploit/references/threaded-queue'],
    'PWN7_Blackout': ['pwn-exploit/references/two-stage-service'],
    'PWN8_drywell': ['pwn-exploit/references/heap-nibble'],
    'PWN9_easytl': ['pwn-exploit/references/tls-callback-psk'],
    'PWN10_HESEUS': ['pwn-exploit/references/blind-forgery'],
    'PWN11_oldsvr': ['pwn-exploit/references/big-endian-uclibc'],
    'PWN12_ez_qemu': ['pwn-exploit/references/qemu-device'],
    'PWN13_CanonicoPWN': ['pwn-exploit/references/kernel-no-attachment'],
    'PWN14_hexachord': ['pwn-exploit/references/constrained-polyglot'],
    'PWN15_What The Fox!': ['pwn-exploit/references/browser-pwn'],
    'PWN16_shadowledger': ['pwn-exploit/references/kvm-ioctl', 'pwn-exploit/references/kvm-guest-receipts'],
    'PWN17_Ironclad': ['pwn-exploit/references/windows-driver-ring', 'pwn-exploit/references/windows-pwn'],
}
NON_PWN_MAP = {
    'Web2_cwp': ['ctf-web/references/web-batch-trust-boundaries'],
    'Web3_ezphp': ['ctf-web/references/php-ssrf-session-pop', 'ctf-web/references/web-decoy-identification'],
    'Web4_ezstar': ['ctf-web/references/web-proxy-internal-binary'],
    'Web5_ezcms': ['ctf-web/references/web-parser-trust-and-upload', 'ctf-web/references/web-decoy-identification'],
    'Web6_Crack a Little Smile': ['ctf-web/references/php-unserialize-lifecycle', 'ctf-web/references/web-decoy-identification'],
    'Web7_fault_web_and_fault_hash': ['ctf-web/references/web-auth-config-ci-cache', 'ctf-web/references/web-decoy-identification'],
    'Web8_vaultlink': ['ctf-web/references/url-parse-ssrf', 'ctf-web/references/web-decoy-identification'],
    'Web9_vaultlink_revenge': ['ctf-web/references/gateway-session-boundary', 'ctf-web/references/web-decoy-identification'],
    'Crypto1_frozen': ['ctf-crypto/references/falcon-tree-noisy-ls'],
    'Crypto2_vmshare': ['ctf-crypto/references/custom-cipher-lane-mitm'],
    'Crypto3_hoRRibleRing': ['ctf-crypto/references/ring-lwe-search'],
    'Crypto4_zkRSA': ['ctf-crypto/references/zk-proof-record-recovery'],
    'Crypto5_crp-12025': ['ctf-crypto/references/rsa-known-bits-fault'],
    'Misc1_宇宙微波背景辐射': ['ctf-misc/references/time-correlation-frame-order'],
    'Misc2_0perator': ['ctf-misc/references/kiosk-totp-component-build'],
    'Misc3_NeuronShuffle': ['ctf-misc/references/predictable-seed-weight-placement'],
    'Misc4_谍影重重7': ['ctf-misc/references/traffic-console-credential-chain'],
    'Misc5_Dreambound': ['ctf-misc/references/blackbox-model-discovery'],
    'Reverse1_ELFStudy': ['ghidra-static/references/elf-loader-slack-iframe'],
    'Reverse2_firmware': ['re-triage/references/firmware-keymat-ota'],
    'Reverse3_license': ['re-dynamic/references/trap-trace-instruction-decrypt', 're-dynamic/references/unicorn-sigtrap-trace-gates', 're-dynamic/references/whitebox-cipher-vm-hybrid'],
}
NO_CONTENT_MAP = {
    'Web1_BlindReview': ['ctf-web/references/core-observations', 'ctf-web/references/differential-diagnostics'],
    'Crypto6_crp-11741': ['ctf-crypto/references/crypto-attack-contracts'],
    'Misc6_问卷调查': ['ctf-misc/quick-reference'],
}
ALIASES = {
    'pwn-exploit/references/format-string': ['format string', '格式化串', 'fmtstr', 'got 覆写', '__free_hook', 'printf 漏洞'],
    'pwn-exploit/references/kernel': ['linux kernel', 'linux 内核', '内核', '内核栈溢出', 'commit_creds', 'kpti', '内核提权'],
    'pwn-exploit/references/kernel-bypass': ['kernel bypass', '内核保护绕过', 'kpti', 'smep', 'smap', 'commit_creds', '内核栈溢出', 'kernel rop'],
    'pwn-exploit/references/gc-managed-runtime': ['ocaml', 'bytecode vm', 'compressed gc', 'gc', 'type confusion', '压缩式 gc', '托管运行时', 'ocaml gc'],
    'pwn-exploit/references/js-engine-bytecode': ['abc', 'arkts', 'bytecode', 'interpreter', 'js engine'],
    'pwn-exploit/references/blind-oracle': ['blind', 'seccomp', 'one-bit oracle', 'set-membership oracle'],
    'pwn-exploit/references/protocol-data-only': ['cfs', 'cfe', 'copytable', 'msgacts_tbl', 'appmon_tbl', 'table', 'satellite'],
    'pwn-exploit/references/jit-sandbox': ['v8', 'sandbox', 'write barrier', 'gc', 'fakeobj', 'cage'],
    'pwn-exploit/references/threaded-queue': ['thread', 'tcache', 'queue', 'arena', 'game'],
    'pwn-exploit/references/two-stage-service': ['mms', 'cotp', 'two stage', 'ied', 'oper', 'industrial'],
    'pwn-exploit/references/heap-nibble': ['nibble', 'view', 'tcache', 'unsorted', 'heap geometry'],
    'pwn-exploit/references/tls-callback-psk': ['tls', 'psk', 'fork', 'openssl', 'callback', 'alert'],
    'pwn-exploit/references/blind-forgery': ['prf', 'forgery', 'chacha20', 'poly1305', 'binary reconstruction'],
    'pwn-exploit/references/big-endian-uclibc': ['mips', 'uclibc', 'big endian', 'mqtt', 'qemu', 'length'],
    'pwn-exploit/references/qemu-device': ['qemu', 'pci', 'device', 'dma', 'uaf', 'nic'],
    'pwn-exploit/references/kernel-no-attachment': ['kernel', 'cve', 'ubuntu', 'btf', 'no attachment', 'kallsyms'],
    'pwn-exploit/references/constrained-polyglot': ['rubik', 'cube', 'polyglot', 'verifier', 'constraint search', 'dual semantics', 'machine code', '魔方'],
    'pwn-exploit/references/browser-pwn': ['firefox', 'headless', 'dom', 'imagelib', 'jit', 'image document', 'sync xhr', 'browser'],
    'pwn-exploit/references/kvm-ioctl': ['kvm', 'vm-fd', 'ledger', 'receipt', 'mac oracle', 'fold'],
    'pwn-exploit/references/kvm-guest-receipts': ['kvm guest', 'ledger', 'receipt', 'guest', 'mac oracle', 'fold', 'nested virtualization'],
    'pwn-exploit/references/windows-driver-ring': ['ring', 'txn', 'siphash', 'mac oracle', 'session cache', 'cached pointer', 'windows driver ring'],
    'pwn-exploit/references/windows-pwn': ['windows user mode', 'user mode pwn', 'native pe windows', 'windows userland', 'user-mode exploit'],
    'pwn-exploit/references/windows-mitigations': ['windows user mode', 'user mode mitigations', 'pe cfg cet acg cig', 'process mitigation policy', 'windows user-mode mitigation'],
    'pwn-exploit/references/windows-heap': ['windows user mode', 'user mode heap', 'nt heap lfh segment heap', 'user-mode heap exploit'],
    'pwn-exploit/references/windows-abi-rop': ['windows user mode', 'user mode abi', 'user mode rop', 'user-mode abi rop'],
    'pwn-exploit/references/windows-kernel-driver': ['windows kernel', 'kernel driver', 'kmdf', 'wdm', 'minifilter', 'fltmgr', 'file system filter', 'communication port', 'fltcreatecommunicationport', 'driverentry', 'windows kernel driver', 'kernel pwn roadmap', 'subsystem map', '内核驱动', '微过滤器', '通信端口', '内核路线图'],
    'pwn-exploit/references/windows-kernel-wdm-ioctl': ['windows kernel', 'wdm', 'kmdf', 'ioctl', 'fsctl', 'irp', 'method_neither', 'method_buffered', 'mdl', 'previousmode', 'probeforwrite', 'probeforread', 'device control', 'windows kernel ioctl', '设备驱动', '驱动 ioctl', '用户指针', 'irp 生命周期'],
    'pwn-exploit/references/windows-kernel-pool': ['windows kernel', 'kernel pool', 'nonpaged pool', 'paged pool', 'pool uaf', 'pool overflow', 'heap feng shui', 'size class', 'exallocatepool', 'lookaside', 'reclaim', 'windows kernel pool', '内核池', '池风水', '尺寸类', '池回收', '越界'],
    'pwn-exploit/references/windows-kernel-pipe-dqe': ['windows kernel', 'named pipe', 'pipe dqe', 'data queue entry', 'dqe', 'irp', 'peeknamedpipe', 'ntfscontrolfile', 'arbitrary read', 'arbitrary write', 'eprocess', 'token', 'thread list', 'windows pipe exploit', '命名管道', '任意读写', '令牌覆盖', '线程泄漏'],
    'pwn-exploit/references/windows-kernel-objects': ['windows kernel', 'object manager', 'object header', 'object type', 'handle table', 'reference count', 'eprocess', 'ethread', 'kthread', 'token', 'privilege', 'integrity level', 'impersonation', 'apc', 'callback', 'windows kernel objects', '内核对象', '句柄', '引用计数', '权限终点', '完整性', '进程线程'],
    'pwn-exploit/references/windows-kernel-mitigations': ['windows kernel', 'kernel mitigations', 'kaslr', 'smep', 'smap', 'kpti', 'hvci', 'vbs', 'dse', 'pool hardening', 'control flow guard', 'hardware enforced stack protection', 'return oriented programming', 'jump oriented programming', 'windows kernel mitigation', '内核缓解', '内核控制流', '数据型终点', '函数指针'],
    'pwn-exploit/references/windows-kernel-build-profile': ['windows kernel', 'build profile', 'pdb', 'rsds', 'symbol server', 'offset drift', 'cross build', 'version profile', 'win10', 'win11', 'server', 'windows kernel version', '版本画像', '跨版本', '偏移漂移', '构建矩阵', '补丁差异'],
    'pwn-exploit/references/windows-kernel-lab': ['windows kernel', 'kernel lab', 'windows vm', 'qemu', 'ovmf', 'vmware', 'hyper-v', 'windows sandbox', 'winre', 'windows 11', 'pdb', 'symbol server', 'ntkrnlmp', 'windbg', 'kernel debugging', 'testsigning', 'fltmc', 'asset cache', 'windows kernel debug', '内核实验环境', '工具缓存', '内核调试', '测试签名', '符号', '评估镜像'],
    'pwn-exploit/references/format-shell-quote-injection': ['format string shell', 'quote context', 'quote escape', 'sanitizer bypass', 'format then shell', 'audit log injection', 'shell_quote', 'chicken scheme format', 'format expansion', '日志注入', '引号逃逸', '引号上下文', '格式展开', '二次解释', '审计日志', '命令注入'],
    'pwn-exploit/references/stream-transform-oracle': ['custom protocol', 'stream transform', 'round count', 'known plaintext', 'wire protocol', 'local oracle', 'gdb oracle', 'checksum serialization', 'transform reverse', '自定义协议', '流变换', '轮数', '已知明文', '序列化', '校验和', '本地 oracle', '协议逆向'],
    'pwn-exploit/references/riscv-keystone-enclave-ocall': ['riscv', 'risc-v', 'keystone', 'enclave', 'eyrie', 'ocall', 'edgecall', 'tee', 'host runner', 'syscall dispatch', 'attestation', 'sealing key', 'qemu riscv', '宿主回调', '宿主边界', 'enclave 边界', '运行时'],
    'pwn-exploit/references/fixed-address-static-pwn': ['fixed address', 'static glibc', 'non-pie', 'no leak', 'heap base', 'measurement', 'instrumentation copy', 'instrumented', 'tcache', 'safe-linking', 'stack target', 'sparse gadget', 'qemu-user', 'fixed layout', '固定地址', '静态目标', '无泄漏', '实测堆地址', '插桩', '稀疏 gadget', '栈目标'],
    'pwn-exploit/references/two-pass-parser-validator-desync': ['two pass', 'two-pass', 'parser', 'validator', 'desync', 'differential', 'comment nesting', 'nested comment', 'tokenizer', 'range check', 'raw filter', 'lexer normalization', 'quoted whitespace', 'type dispatch', '两遍解析', '校验器', '执行器', '注释嵌套', '差分', '解析差异', '原始过滤', '词法规范化', '引号空白'],
    'pwn-exploit/references/bigint-serializer-rop': ['bigint', 'bignum', 'big integer', 'decimal payload', 'trailing zero', 'serialization', 'two stage', 'two-stage', 'got leak', 'printf_chk', 'reentry', 'stack alignment', '大整数', '大数', '十进制载荷', '尾随零', '序列化', '两阶段', 'GOT 泄漏', '重入', '对齐'],
    'pwn-exploit/references/object-array-negative-index': ['object array', 'fixed array', 'embedded struct', 'signed count', 'negative index', 'type directed write', 'row_count', 'atoi pointer', 'callback frame', 'waf bypass', 'quoted whitespace', 'system plt', '对象数组', '越界', '内嵌结构', '有符号计数', '负索引', '类型驱动写', '回调帧', '原始过滤', '引号空白', '固定 PLT'],
    'pwn-exploit/references/heap-fsop': ['fsop', '_io_2_1_stdout_', 'stdout', 'vtable', 'house of apple', 'file structure', '堆 fsop', '堆 fsop 泄露'],
    'pwn-exploit/references/ia32-fmask-flag-smuggling': ['ia32 fmask', 'fmask', 'msr 0xc0000084', 'syscall entry mask', 'entry flags', 'rflags', 'df', 'one bit flip', 'one-shot ioctl', 'syscall flag smuggling', '入口标志掩码', '标志走私', '方向标志', '翻转一位', '系统调用入口', '入口标志'],
    'pwn-exploit/references/df-backward-copy-pipe-cache': ['df', 'backward copy', 'copy_from_user', 'heap underflow', '反向复制', '堆下溢', '页缓存写', '单槽管道'],
    'pwn-exploit/references/df-backward-copy-stack-rop': ['df', 'backward copy', 'copy_to_user', 'stack leak', 'frameless helper', 'return address overwrite', 'kaslr', 'source-reported', 'untested', '反向复制', '栈泄漏', '无帧辅助函数', '返回地址覆盖'],
    'pwn-exploit/references/inflate-huffman-stale-table': ['zlib inflate', 'huffman table', 'inflate_table', 'stale table', 'inflate_fast', 'deflate', 'oob write', 'z_stream', 'zfree', '压缩状态机', 'huffman 校验缺失', '陈旧表项', '越界写', '解压服务'],
    'ctf-web/references/web-batch-trust-boundaries': ['batch', 'bulk', 'array mismatch', 'index', 'sql injection', 'identity', 'php shell', 'internal service', 'trust boundary'],
    'ctf-web/references/php-ssrf-session-pop': ['ssrf', 'gopher', 'php session', 'redis', 'pop chain', 'deserialization', 'file write'],
    'ctf-web/references/web-proxy-internal-binary': ['proxy', 'internal binary', 'custom protocol', 'heap', 'fake vtable', 'setcontext'],
    'ctf-web/references/web-parser-trust-and-upload': ['nul byte', 'e-string', 'sql injection', 'blind exfil', 'image upload', 'polyglot'],
    'ctf-web/references/php-unserialize-lifecycle': ['php', 'unserialize', 'drupal', 'pop chain', 'lifecycle', 'yaml cache', 'webshell'],
    'ctf-web/references/web-auth-config-ci-cache': ['auth bypass', 'static path', 'remote config', 'environment', 'pty', 'ci cache', 'artifact poisoning'],
    'ctf-web/references/web-decoy-identification': ['decoy', 'red herring', 'fake flag', '诱饵', '假旗', '假 flag', '空壳端点', 'staging token', 'build-time decoy', 'runtime flag', 'ground truth', '真值验证', '验收', '错误响应 副作用', 'flag carrier', '载体权限', 'env metadata pod spec', '不要停早', 'premature conclusion'],
    'ctf-web/references/url-parse-ssrf': ['url parser', 'ssrf', 'userinfo', 'backslash', 'hostname', 'whitelist', 'cloud metadata'],
    'ctf-web/references/gateway-session-boundary': ['gateway', 'url parser', 'relay', 'websocket', 'session binding', 'diag', 'python object'],
    'ctf-web/references/auth-access-control': ['auth bypass', 'access control', 'idor', 'session fixation', 'cookie tampering', 'host header', 'hidden api', 'middleware bypass', 'path bypass', 'http trace', 'client-side gate', '认证绕过', '访问控制', '越权', '会话固定', '隐藏接口', '权限绕过'],
    'ctf-web/references/auth-jwt': ['jwt', 'jwe', 'alg none', 'algorithm confusion', 'weak secret', 'jwk', 'jku', 'kid injection', 'kid path traversal', 'token forgery', 'jwt replay', 'JWT 算法混淆', '弱密钥', 'kid 注入', 'jku 注入', '令牌伪造'],
    'ctf-web/references/auth-oauth-saml': ['oauth', 'oidc', 'saml', 'cors', 'sso', 'redirect_uri', 'state', 'relaystate', 'saml assertion wrapping', 'idp', '单点登录', '回调', '断言', '跨域', 'OAuth 认证', 'SAML 认证'],
    'ctf-web/references/sql-injection': ['sql injection', 'sqli', 'blind', 'boolean blind', 'time blind', 'second order', 'union', 'error based', 'nosql', 'mongodb', 'regex', 'sql dialect', 'SQL 注入', '盲注', '布尔盲注', '时间盲注', '二阶注入', '联合查询', '报错注入', 'nosql 注入', 'mongodb 注入'],
    'ctf-web/references/ssti-template-injection': ['ssti', 'template injection', 'server-side template injection', 'jinja2', 'flask', 'twig', 'mako', 'ejs', 'erb', 'pongo2', 'go template', 'smarty', '沙箱逃逸', '模板注入', '表达式求值'],
    'ctf-web/references/xxe-xml': ['xxe', 'xml external entity', 'dtd', 'oob xxe', 'xinclude', 'svg xxe', 'docx xxe', 'soap xxe', 'xml injection', 'xml 注入', '外部实体', '实体注入', '文件读取'],
    'ctf-web/references/file-inclusion-path-traversal': ['lfi', 'local file inclusion', 'path traversal', 'file inclusion', 'php://filter', 'php filter', 'zip://', 'phar://', 'log poisoning', 'session file', '路径穿越', '文件包含', '本地文件包含', '伪协议', '日志包含', 'nginx alias'],
    'ctf-web/references/graphql': ['graphql', 'graphql introspection', 'graphql query', 'graphql mutation', 'aliasing', 'query batching', 'resolver injection', 'graphql authorization', 'graphql idor', '内省', '字段授权', '批量查询', 'resolver'],
    'ctf-web/references/client-side-xss-csp': ['xss', 'csp', 'csp bypass', 'dompurify', 'dom xss', 'cspt', 'postmessage', 'xs-leak', 'admin bot', 'dom clobbering', '客户端 xss', 'csp 绕过', '净化器', '客户端路径穿越', '浏览器'],
    'ctf-web/references/cache-poisoning-request-smuggling': ['cache poisoning', 'cache deception', 'request smuggling', 'desync', 'cl.te', 'te.cl', 'http/2', 'response splitting', '缓存投毒', '缓存欺骗', '请求走私', '解析差异', '连接复用'],
    'ctf-web/references/deserialization-java-python-dotnet': ['java deserialization', 'ysoserial', 'xmldecoder', 'python pickle', 'pickle', 'dotnet', 'typenamehandling', 'gadget', '反序列化', 'java 反序列化', 'gadget 链', '对象注入'],
    'ctf-web/references/node-prototype-pollution': ['prototype pollution', 'node prototype', 'object.prototype', 'flatnest', 'lodash', 'vm escape', 'pug ast', '原型链污染', '原型链', 'vm 逃逸', '选项继承'],
    'ctf-web/references/code-exec-language-specific': ['ruby', 'perl', 'latex', 'write18', 'php eval', 'preg_replace', 'assert', 'command injection', 'shell injection', 'argument injection', '代码执行', '命令注入', '语言特定', '换行', '引号逃逸'],
    'ctf-web/references/web-multistage-auth-chain': ['multi stage', 'multi-stage', 'web chain', 'oa', 'db', 'internal', 'pivot', 'partial flags', '多阶段', '认证链', '内网', '多 flag', '部分分', 'oa 数据库', '权限链'],
    'ctf-web/references/web-cve-patterns': ['web cve', 'fingerprint', 'n-day', 'version', 'middleware', 'patch', 'condition', 'cve 条件', '指纹', '版本', '中间件', '补丁', '组件漏洞'],
    'ctf-web/references/web3-blockchain': ['web3', 'solidity', 'smart contract', 'evm', 'foundry', 'cast', 'proxy', 'eip1967', 'abi', 'calldata', 'codehash', 'groth16', 'reentrancy', '智能合约', '代理', '链上', '代码哈希'],
    'ctf-web/references/http-desync-http2-http3': ['http desync endgame', 'desync endgame', 'http2 downgrade', 'h2.cl', 'h2.te', '0.cl', 'cl.0', 'te.0', 'expect desync', 'h2 connect', 'v-h', 'h-v', 'response queue poisoning', 'HTTP desync 终局', 'HTTP2 降级', 'TE.0', 'H2.CONNECT', '响应队列投毒'],
    'ctf-web/references/xs-leaks-browser-side-channels': ['xs-leaks', 'xss-leak', 'xs leak', 'connection pool', 'etag length', 'http 431', 'history.length', 'frame counting', 'xs-search', 'XS-Leaks', '浏览器侧信道', '连接池', 'ETag 长度', '重定向泄漏', '侧信道'],
    'ctf-web/references/framework-cache-poisoning-chains': ['nextjs cache poisoning', 'stale elixir', 'x-now-route-matches', '__nextdataReq', 'cve-2024-46982', 'cve-2025-32421', 'framework cache', 'cache deception', 'stale-while-revalidate', 'Next.js 内部缓存', '框架缓存投毒', '缓存欺骗', 'SSR SSG 缓存'],
    'ctf-web/references/orm-query-leaks': ['orm leak', 'orm leaks', 'django orm', 'prisma orm', 'beego orm', 'odata', 'ransack', 'sequelize', 'filter oracle', 'field substitution', 'relational traversal', 'ORM Leak', 'ORM 泄漏', '过滤字段', '字段替换', '关系遍历', '类型混淆'],
    'ctf-web/references/ssti-error-based-polyglot': ['error-based ssti', 'error based ssti', 'boolean error ssti', 'blind ssti', 'polyglot', 'successful errors', 'sstimap', 'template error oracle', 'Error-based SSTI', '错误回显 SSTI', '无回显 SSTI', '模板错误 oracle', 'polyglot 检测'],
    'ctf-web/references/parser-differentials-unicode': ['parser differentials', 'unicode normalization', 'apache confusion', 'cve-2024-38474', 'cve-2024-38475', 'cve-2024-38476', 'cve-2024-38473', 'mojibake', 'confusables', 'nfkc', 'validate before canonicalize', '解析器差分', 'Unicode 规范化', 'Apache Confusion', '路径截断', '全角', '混淆字符', '校验顺序'],
    'ctf-web/references/oauth-saml-advanced-chains': ['oauth token leakage', 'cookie tossing', 'xsw', 'signature wrapping', 'saml xsw', 'ruby-saml', 'crewjam saml', 'parser differential saml', 'referer token leak', 'postmessage token', '令牌泄漏', '签名包装', 'SAML 高级', 'Cookie Tossing', '回调劫持'],
    'ctf-web/references/race-conditions-single-packet': ['race condition', 'single packet attack', 'single-packet', 'last byte sync', 'last-byte sync', 'toctou', 'limit overrun', 'turbo intruder', '竞态', '单包攻击', '限额绕过', '并发窗口', 'last-byte'],
    'ctf-web/references/account-takeover-business-logic': ['account takeover', 'ato', 'password reset poisoning', 'host header reset', 'mfa bypass', 'otp bypass', 'business logic', 'coupon', 'refund', 'flow bypass', '账号接管', '密码重置', '邮箱变更', 'mfa 绕过', 'otp', '业务逻辑', '优惠券', '退款', '流程绕过', '信任边界'],
    'ctf-web/references/dotnet-soap-deserialization': ['soapwn', 'dotnet soap', 'wsdl', 'httpwebclientprotocol', 'servicedescriptionimporter', 'binaryformatter', 'viewstate', 'json.net', 'typenamehandling', 'serializationbinder', 'ysoserial.net', '.net 反序列化', 'soap 任意文件写', 'wsdl 动态导入', 'binder 绕过'],
    'ctf-web/references/database-protocol-injection': ['database wire protocol', 'wire protocol smuggling', 'protocol level sql injection', 'jdbc', 'h2 init', 'allowloadlocalinfile', 'autodeserialize', 'cypher', 'neo4j', 'apoc', 'load csv', '数据库协议走私', '协议走私', 'jdbc 攻击', 'cypher 注入', 'neo4j', 'apoc'],
    'ctf-web/references/client-side-signing-webauthn': ['client-side signing', 'request signing', 'signature bypass', 'hmac signing', 'wasm', 'jsvmp', 'webauthn', 'fido2', 'passkey', 'software authenticator', 'attestation none', 'es256', 'cose', 'cbor', '客户端签名', '请求签名', '签名逆向', '软件认证器', 'webauthn 绕过'],
    'ctf-web/references/websocket-realtime-protocols': ['websocket', 'cswsh', 'cross-site websocket hijacking', 'socket.io', 'stomp', 'sse', 'server-sent events', 'realtime', '实时消息', '跨站劫持', '逐消息授权', '房间', '广播'],
    'ctf-web/references/cloud-ssrf-internal-chains': ['cloud metadata', 'imds', 'imdsv2', 'gopher', 'redis rce', 'docker api', 'kubernetes', 'etcd', 'dns rebinding', 'ssrf cloud', '云元数据', '内网', 'ssrf 链', '协议走私'],
    'ctf-web/references/dependency-confusion-ci-supply-chain': ['dependency confusion', 'supply chain', 'npm', 'pypi', 'registry', 'ci cache', 'artifact poisoning', 'typosquatting', '依赖混淆', '供应链', '构建缓存', '制品污染', '私有源'],
    'ctf-web/references/browser-extension-reverse': ['browser extension', 'extension reverse', 'crx', 'xpi', 'manifest v3', 'mv3', 'service worker', 'content script', 'nativeMessaging', 'webRequest', 'externally_connectable', '浏览器扩展', '扩展逆向', '权限面'],
    'ctf-web/references/web-local-lab-isolation': ['local lab isolation', 'bubblewrap', 'bwrap', 'sandbox web app', 'host flag leak', 'static_folder', 'web lab', 'flag path', 'shortcut regression', '本地靶场', '隔离', '宿主 flag', '捷径回归', '本地复现'],
    'ctf-web/references/class-pollution-flask-perl': ['class pollution', 'python class pollution', 'recursive copy', 'mass assignment', 'flask secret_key', 'flask session forging', 'itsdangerous', 'perl symbol table', 'universal::can', 'item_delegate', '类污染', 'Python 类污染', '属性复制', 'Flask session 伪造', 'Perl 符号表', '跨服务属性复制'],
    'ctf-web/references/client-side-js-safe-devtools': ['js safe', 'devtools', 'conditional breakpoint', 'anti-debug', 'debugger', 'function tostring', 'prototype instrumentation', 'frameTime', 'chrome cdp', '密码门', '反调试', '条件断点', '单页 js', 'js 密码校验'],
    'ctf-web/references/xssi-error-prototype-file': ['xssi', 'cross-origin script error', 'error.prototype', 'referenceerror', 'script error', 'file:// flag', 'utf-16le', 'indexeddb', 'sendbeacon', '跨源脚本错误', 'XSSI', 'file:// 本地文件', '错误原型', '控制台错误'],
    'ctf-web/references/client-side-scf-salt-race': ['shared secure-origin shim', 'scf', 'shim iframe', 'salt', 'origin hash', 'postmessage file', 'client-side race', 'shadowroot', 'math.random prediction', 'v8 prng', 'iframe 竞态', '共享安全源', 'salt 预测', '客户端竞态'],
    'ctf-web/references/charset-response-xss': ['charset', 'response charset', 'encoding mismatch', 'codepagesencodingprovider', 'x-chinese-cns', 'multibyte', 'windows-1252', 'tagged template', 'charset xss', '编码错位', '响应编码', '多字节注入', '字符集', 'charset 覆盖'],
    'ctf-web/references/java-custom-readobject-gadget': ['custom readobject', 'readobject gadget', 'java deserialization gadget', 'classpath gadget', 'objectinputstream', 'readresolve', '自定义 readobject', 'Java gadget', '补丁 gadget', '反序列化 gadget', '命令注入'],
    'ctf-crypto/references/rsa-attacks': ['rsa', 'rsa 攻击', '小指数', '共模', 'wiener', 'boneh-durfee', 'coppersmith', '部分因子', 'lsb oracle', 'rsa known bits', 'rsa multi-prime'],
    'ctf-crypto/references/ecc-and-isogeny': ['ecc', '椭圆曲线', 'ecdsa', 'nonce 重用', '无效曲线', '小阶', 'isogeny', '同源', 'sidh', 'pohlig-hellman', 'ecdh'],
    'ctf-crypto/references/lattice-lwe-pq': ['lattice', 'lll', 'bkz', 'lwe', 'hnp', 'coppersmith', '格', '后量子', 'ml-kem', 'kyber', 'falcon', 'ntru', 'lwe estimator'],
    'ctf-crypto/references/prng-lfsr-stream': ['prng', 'mt19937', 'lcg', 'lfsr', '流密码', 'berlekamp-massey', 'many-time pad', 'otp 重用', 'rc4', 'trivium', 'xorshift'],
    'ctf-crypto/references/block-modes-and-hash': ['aes', 'cbc', 'ecb', 'gcm', 'chacha20', 'poly1305', 'padding oracle', 'hash length extension', '长度扩展', '分组模式', 'aead', 'spn', 'crc'],
    'ctf-crypto/references/classic-dh-exotic': ['古典密码', '维吉尼亚', 'dh', '离散对数', '辫子群', 'bb84', 'paillier', 'elgamal', '热带半环', 'exotic crypto', 'xor', 'otp', 'lim-lee'],
    'ctf-crypto/references/zkp-and-solvers': ['zkp', '零知识', 'shamir', 'z3', 'smt', '混淆电路', 'garbled circuit', '3-coloring', 'sigma protocol', 'fiat-shamir', '约束求解'],
    'ctf-misc/references/encodings-media': ['编码', 'base64', 'base32', 'ieee754', 'utf-16', 'bcd', 'gray code', 'verilog', 'rtf', 'sms pdu', 'qr', '编码识别', '多层编码', '媒体'],
    'ctf-misc/references/python-bash-jails': ['pyjail', 'python jail', 'bash jail', 'bashjail', '受限 shell', 'rbash', '沙箱', 'builtins', 'audit hook', 'jail'],
    'ctf-misc/references/games-vms-constraints': ['游戏题', '游戏', 'wasm', 'de bruijn', 'brainfuck', 'z3', 'nim', '模拟器', 'rom', '状态机', 'vm', '约束求解', 'game'],
    'ctf-misc/references/dns-linux-privesc': ['dns', 'ecs', 'nsec', 'ixfr', 'dns rebinding', 'dns 隧道', 'linux 提权', 'sudo', 'monit', 'apache', 'privesc'],
    'ctf-misc/references/rf-sdr-and-tooling': ['rf', 'sdr', 'iq', 'qam', 'pll', 'cyberchef', 'ctfd', 'iq 信号', '射频', '平台 api', 'ctfd 导航'],
    're-dynamic/references/unicorn-sigtrap-trace-gates': ['unicorn sigtrap', 'sigtrap trace', 'tf syscall', '输入相关解密门', 'gate 枚举', '指令解密轨迹', '浮点常量', 'tracerpid', '-ebadf', '8 降 4', 'feistel 降维', '查表枚举', 'unicorn 轨迹', '单步 vm 轨迹'],
    're-dynamic/references/whitebox-cipher-vm-hybrid': ['白盒 aes', '白盒密码', 'white-box', 'whitebox', 'chow', 't-box', 'tbox', 'g_acc', 'session_state', 'wb_tgt', 'fold 状态', '完整性哈希', '保护 vm', '混合验收', '等价 oracle', 'clean-room', '注入分叉'],
    're-dynamic/references/gameboy-sm83-mame': ['game boy', 'gameboy', 'game boy color', 'gbc', 'sm83', 'mame lua', 'boot rom', 'vbk1', 'palette', 'wram injection', 'feistel', 'sm83 反汇编', '隐藏屏', '输入历史', '求逆', '模拟器注入'],
    're-dynamic/references/state-derived-encrypted-flag': ['game state seed', 'state derived', 'seed', 'sha256', 'aes', 'encrypted flag', 'end screen', 'gdb injection', '游戏状态', '派生 seed', '终局显示', '加密 flag', '统计 seed', '原程序显示', '注入验证', '负对照'],
    'ctf-crypto/references/falcon-tree-noisy-ls': ['falcon', 'tree', 'least squares', 'bit flip', 'noise', 'lattice'],
    'ctf-crypto/references/custom-cipher-lane-mitm': ['custom cipher', 'lane', 'meet-in-the-middle', 'key schedule', 'invertible'],
    'ctf-crypto/references/ring-lwe-search': ['ring-lwe', 'lattice', 'bkz', 'search-lwe', 'cyclotomic'],
    'ctf-crypto/references/zk-proof-record-recovery': ['zk', 'rsa', 'proof record', 'translation point', 'curve', 'challenge forgery'],
    'ctf-crypto/references/rsa-known-bits-fault': ['rsa', 'known bits', 'coppersmith', 'lattice', 'fault injection', 'aes'],
    'ctf-misc/references/time-correlation-frame-order': ['time correlation', 'frame reorder', 'strips', 'audio', 'container', 'flag assembly'],
    'ctf-misc/references/kiosk-totp-component-build': ['kiosk', 'totp', 'qr', 'component', 'manifest', 'd-bus', 'privilege', 'native library', 'python import'],
    'ctf-misc/references/predictable-seed-weight-placement': ['seed', 'prng', 'weights', 'neural network', 'shuffle', 'date', 'permutation', 'sha256'],
    'ctf-misc/references/traffic-console-credential-chain': ['rdp', 'console', 'keyboard', 'vault', 'credential', 'traffic decryption', 'repository password'],
    'ctf-misc/references/blackbox-model-discovery': ['blackbox', 'model', 'json', 'coordinate descent', 'batch search', 'discrete optimization', 'scoring'],
    'ghidra-static/references/elf-loader-slack-iframe': ['elf', 'loader', 'segment slack', 'relocation', 'ifunc', 'runtime decrypt', 'loader-time'],
    'android-re/references/apk-triage': ['android', 'androidmanifest', 'manifest', '权限', '组件', 'activity', 'service', 'receiver', 'provider', 'apk', 'axml', '签名', '多 dex'],
    'android-re/references/tools': ['android tools', 'jadx', 'apktool', 'frida', 'adb', 'apk tools'],
    're-triage/references/firmware-keymat-ota': ['firmware', 'ota', 'keymat', 'decrypt', 'vm', 'extract'],
    're-triage/references/ollvm-deobf': ['ollvm', '控制流平坦化', 'deflat', '反混淆', 'claripy', 'deobf', '混淆'],
    're-unpack/references/unpack-playbook': ['upx', '加壳', '脱壳', 'unpack', 'packer', '内存镜像', 'dump', 'oep', '解包'],
    're-triage/references/nes-state-analysis': ['nes', 'ines', '6502', 'ppu', '帧步进', '状态注入', '画面验证', '单地址注入'],
    're-dynamic/references/trap-trace-instruction-decrypt': ['sigtrap', 'instruction decrypt', 'unicorn', 'trace', 'feistel', 'lookup table', 'trap instruction decryption', 'unicorn execution trace', 'tf 单步异常', '异常驱动自修改', '分层校验建模'],
    're-dynamic/references/verification-decoy-triage': ['verification success', 'whitebox vm payload decoy', 'whitebox vm', 'payload decoy', '假成功', '验证载荷边界', '白盒 vm 旁路', '旁路线', 'verification decoy'],
}

# UE native VM input-generator aliases (2026-12-25)
ALIASES.update({
  "re-triage/references/ue-native-vm-input-generator": [
    "UE 原生 VM 输入生成器 完成门槛 最终校验",
    "native VM block table seed successor input generator",
    "完成计数 不等于 最终校验 UI cell 语义 输入来源",
    "WASM VM 493 块 3941 输入 FNV oracle 路线"
  ]
})

# Signed-cookie KDF recovery aliases (2026-12-25)
ALIASES.update({
  "ctf-web/references/signed-cookie-kdf-recovery": [
    "公开 KDF 参数 签名 Cookie 离线密钥恢复 HMAC 伪造管理员会话",
    "health kdf_salt machine_id key_length cookie signature offline hmac key recovery",
    "custom signed cookie kdf derivation oracle hmac concatenation hex bytes",
    "签名 cookie 密钥推导 候选语法 三槽 HMAC salt 复用"
  ]
})


# UE game route/decoy aliases (2026-12-24)
ALIASES.update({
  "re-triage/references/ue-game-route-decoy": [
    "UE5 移动游戏 路线 诱饵 可读资源 目标载荷",
    "UE5 Android game asset decoy payload route",
    "路线级诱饵 基础设施成果 目标证据",
    "p.bin XTEA WASM 字节码 VM 路线"
  ]
})


# Game RE/Pwn deepening aliases (2026-12-24)
ALIASES.update({
  "re-triage/references/nes-state-analysis": [
    "NES iNES 6502 状态注入 画面 帧步进",
    "nes 6502 state injection frame step ppu",
    "游戏状态 写点 比较门槛 注入 负对照"
  ],
  "re-triage/references/unity-runtime-fields": [
    "Unity Mono 程序集 实例字段 运行态 校验",
    "Unity IL2CPP global-metadata GameAssembly 字段",
    "dnSpy 字段赋值链 成功 UI 反例"
  ],
  "re-triage/references/unity-scene-exploration": [
    "Unity 场景 探索 坐标 视点 截图 碎片",
    "Unity scene exploration runtime teleport camera",
    "场景线索 离群项 补丁 探索 原游戏"
  ],
  "pwn-exploit/references/heap-fsop": [
    "堆 FSOP stdout vtable 泄露 _IO_2_1_stdout_",
    "house of apple FSOP glibc",
    "FILE structure attacks full relro"
  ],
  "pwn-exploit/references/qemu-device": [
    "QEMU 自定义 PCI 设备 UAF DMA BAR",
    "qemu device escape mmio dma",
    "qemu 设备 漏洞 逃逸 heap"
  ],
  "pwn-exploit/references/browser-pwn": [
    "浏览器 pwn 渲染引擎 DOM JIT 类型混淆",
    "browser pwn DOM reentry JIT type confusion",
    "沙箱 逃逸 imagelib UAF"
  ],
  "pwn-exploit/references/blind-oracle": [
    "盲读 存活 oracle 无输出 禁写 盲提取",
    "blind oracle exit code timing eof",
    "oracle 1-bit 集合 位查询"
  ],
  "pwn-exploit/references/tls-callback-psk": [
    "TLS 回调 外部 PSK fork oracle",
    "TLS callback PSK fork server canary",
    "OpenSSL callback SNI alert oracle"
  ],
  "pwn-exploit/references/leak-finding": [
    "泄漏寻找 读通道 写转读 堆 libc PIE 栈",
    "leak finding write to read bypass",
    "部分泄漏 相对泄漏 地址引导"
  ],
  "pwn-exploit/references/two-stage-service": [
    "两段式服务 第一 shell 权限分离 内部协议链",
    "two stage service privilege separation internal protocol",
    "内部客户端 伪服务端 共享数据"
  ],
  "pwn-exploit/references/game-pwn": [
    "游戏/文字冒险 pwn 经济溢出 道具 指针 进度",
    "game pwn shop integer overflow inventory pointer",
    "游戏壳 商店 整数溢出 任意读写 原语"
  ]
})

DOMAIN_SKILLS = {
    'PWN': ['pwn-exploit'],
    'Web': ['ctf-web'],
    'Crypto': ['ctf-crypto'],
    'Misc': ['ctf-misc'],
    'Reverse': ['re-triage', 're-dynamic', 'ghidra-static', 're-unpack', 'ghidra-core'],
}
UNSOLVED = {'PWN': set(), 'Web': {'Web1_BlindReview'}, 'Crypto': {'Crypto6_crp-11741'}, 'Misc': set(), 'Reverse': set()}
NO_METHOD_SOURCE = {'Web1_BlindReview', 'Crypto6_crp-11741', 'Misc6_问卷调查'}
STOP = {'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'when', 'then', 'use', 'used', 'using', 'are', 'was', 'were', 'not', 'can', 'may', 'will', 'should', 'skill', 'references', 'md', 'of', 'to', 'in', 'on', 'a', 'an', 'is', 'be', 'by', 'or', 'as', 'at', 'it', 'if', 'after', 'before', 'about', '方法', '使用', '用于'}

def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()

def title_of(text: str, path: Path) -> str:
    for line in text.splitlines():
        if line.startswith('# '):
            return line[2:].strip()
    return path.stem.replace('-', ' ').replace('_', ' ')

def summary_of(text: str) -> str:
    lines = text.splitlines()
    paragraph = []
    for i, line in enumerate(lines):
        if line.startswith('# '):
            continue
        if not line.strip():
            if paragraph:
                break
            continue
        paragraph.append(line.strip())
        if len(' '.join(paragraph)) > 360:
            break
    value = ' '.join(paragraph)
    value = re.sub(r'^[-*]\s+', '', value)
    return value[:360]

def tags_of(path: Path, title: str) -> list[str]:
    raw = path.stem.replace('_', '-') + ' ' + title
    found = []
    for token in re.findall(r'[A-Za-z][A-Za-z0-9.+#/-]{1,}|[\u4e00-\u9fff]{2,}', raw):
        token = token.lower()
        if token not in STOP and token not in found:
            found.append(token)
    return found[:16]

def rel_skill(path: Path) -> tuple[str, str]:
    rel = path.relative_to(SKILLS).as_posix()
    skill = rel.split('/', 1)[0]
    ref = rel.split('/', 1)[1] if '/' in rel else rel
    return skill, ref

def injectable_reference(reference: str) -> bool:
    """Mirror analysis-orchestration referencePath() for skill_plan injection."""
    return bool(
        isinstance(reference, str)
        and len(reference) <= 500
        and reference.startswith('references/')
        and reference.endswith('.md')
        and '\\' not in reference
        and all(part not in ('', '.', '..') for part in reference.split('/'))
    )

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    all_md = sorted(p for p in SKILLS.rglob('*.md') if p.is_file())
    methods, skill_entries, case_libraries = [], [], []
    for path in all_md:
        rel = path.relative_to(SKILLS).as_posix()
        if path.name == 'SKILL.md':
            skill_entries.append({'path': f'skills/{rel}', 'skill': rel.split('/', 1)[0], 'sha256': sha(path)})
            continue
        if rel in CASE_LIBRARY:
            case_libraries.append({'path': f'skills/{rel}', 'id': rel[:-3], 'sha256': sha(path), 'title': title_of(path.read_text(), path)})
            continue
        text = path.read_text()
        skill, ref = rel_skill(path)
        method_id = rel[:-3]
        methods.append({
            'id': method_id,
            'skill': skill,
            'reference': ref,
            'injectable': injectable_reference(ref),
            'path': f'skills/{rel}',
            'title': title_of(text, path),
            'tags': (tags_of(path, title_of(text, path)) + [value for value in ALIASES.get(method_id, []) if value not in tags_of(path, title_of(text, path))])[:24],
            'summary': summary_of(text),
            'text': text,
            'sha256': sha(path),
            'bytes': path.stat().st_size,
            'kind': 'method',
        })

    method_ids = {m['id'] for m in methods}
    # WP ledger: all QWB writeups, plus the private WP/case libraries.
    cases = []
    if WP_ROOT.exists():
        for category in ('PWN', 'Web', 'Crypto', 'Misc', 'Reverse'):
            cdir = WP_ROOT / category
            if not cdir.exists():
                continue
            for wdir in sorted(p for p in cdir.iterdir() if p.is_dir()):
                writeups = sorted(wdir.glob('*_WriteUp.md'))
                if not writeups:
                    continue
                wp = writeups[0]
                text = wp.read_text()
                method_links = list(PWN_MAP.get(wdir.name, [])) if category == 'PWN' else []
                if category != 'PWN':
                    method_links = list(NON_PWN_MAP.get(wdir.name) or NO_CONTENT_MAP.get(wdir.name) or [])
                    if not method_links:
                        method_links = [m['id'] for m in methods if m['skill'] in DOMAIN_SKILLS[category]]
                if category == 'PWN' and not method_links:
                    method_links = [m['id'] for m in methods if m['skill'] == PWN_SKILL]
                cases.append({
                    'id': wdir.name,
                    'category': category,
                    'kind': 'wp',
                    'title': title_of(text, wp),
                    'writeup_path': str(wp),
                    'writeup_sha256': sha(wp),
                    'directory': str(wdir),
                    'files': sum(1 for _ in wdir.rglob('*') if _.is_file()),
                    'status': ('unsolved-no-method-source' if wdir.name in UNSOLVED.get(category, set()) else
                               'trivial-no-method-source' if wdir.name in NO_METHOD_SOURCE else
                               'writeup-present'),
                    'method_links': method_links,
                    'method_scope': DOMAIN_SKILLS[category],
                })
    for item in case_libraries:
        cases.append({
            'id': item['id'],
            'category': 'case-library',
            'kind': 'case-library',
            'title': item['title'],
            'path': item['path'],
            'sha256': item['sha256'],
            'method_links': [],
            'method_scope': [],
        })

    # Completeness checks.
    all_count = len(all_md)
    classified = len(methods) + len(skill_entries) + len(case_libraries)
    wp_entries = [c for c in cases if c['kind'] == 'wp']
    pwn_cases = [c for c in wp_entries if c['category'] == 'PWN']
    non_pwn_cases = [c for c in wp_entries if c['category'] != 'PWN']
    pwn_case_ok = len(pwn_cases) == 17 and all(c['method_links'] for c in pwn_cases)
    non_pwn_case_ok = len(non_pwn_cases) == 24 and all(c['method_links'] for c in non_pwn_cases)
    pwn_cards = [m for m in methods if m['skill'] == PWN_SKILL and m['reference'].startswith('references/')]
    missing_maps = [c['id'] for c in pwn_cases for ref in c['method_links'] if ref not in method_ids]
    dangling_methods = [m['id'] for m in methods if not (ROOT / m['path']).is_file()]
    dup_ids = len(methods) - len({m['id'] for m in methods})
    required_new = {
        'pwn-exploit/references/constrained-polyglot',
        'pwn-exploit/references/kvm-guest-receipts',
        'pwn-exploit/references/windows-driver-ring',
    }
    missing_new = sorted(required_new - method_ids)
    checks = {
        'allSkillMarkdownFiles': all_count,
        'methodEntries': len(methods),
        'skillEntries': len(skill_entries),
        'caseLibraries': len(case_libraries),
        'classifiedMarkdownFiles': classified,
        'unclassifiedMarkdownFiles': all_count - classified,
        'methodDuplicateIds': dup_ids,
        'danglingMethodPaths': len(dangling_methods),
        'wpCasesTotal': len(wp_entries),
        'caseLedgerEntries': len(cases),
        'pwnWpCases': len(pwn_cases),
        'nonPwnWpCases': len(non_pwn_cases),
        'nonPwnAllMappedToMethods': non_pwn_case_ok,
        'pwnAllMappedToMethods': pwn_case_ok,
        'pwnMissingMethodTargets': missing_maps,
        'pwnMethodCards': len(pwn_cards),
        'newPwnCardsRequired': sorted(required_new),
        'newPwnCardsMissing': missing_new,
        'noMethodSourceWpCases': sorted(NO_METHOD_SOURCE),
        'original17PwnCardsPresent': all((SKILLS / 'pwn-exploit/references' / f).exists() for f in [
            'tls-callback-psk.md','big-endian-uclibc.md','blind-oracle.md','gc-managed-runtime.md','js-engine-bytecode.md','protocol-data-only.md','decoy-triage.md','jit-sandbox.md','kvm-ioctl.md','kernel-no-attachment.md','heap-nibble.md','blind-forgery.md','qemu-device.md','threaded-queue.md','two-stage-service.md','leak-finding.md','browser-pwn.md']),
        'allMethodFilesClassified': classified == all_count and not dangling_methods and not dup_ids,
        'injectableMethodEntries': sum(1 for method in methods if method['injectable']),
        'nonInjectableMethodEntries': sum(1 for method in methods if not method['injectable']),
    }
    payload = {
        'version': 1,
        # method-index.json is hashed as the catalog_hash and monitored by
        # mtime+size for hot-reload. Keep it content-deterministic: no build
        # timestamps or other run-dependent fields belong here.
        'scope': 'Read-only catalog for method_lookup; WP/case sources are private.',
        'skillsRoot': 'skills',
        'methods': methods,
        'caseLibraries': case_libraries,
        'skillEntries': skill_entries,
    }
    case_payload = {
        'version': 1,
        'wpRoot': str(WP_ROOT),
        'caseLibraries': case_libraries,
        'wpCases': [c for c in cases if c['kind'] == 'wp'],
        'counts': {
            'wpCasesTotal': sum(1 for c in cases if c['kind'] == 'wp'),
            'pwnWpCases': len(pwn_cases),
            'caseLibraries': len(case_libraries),
        },
        'pwnMapping': PWN_MAP,
    }
    (OUT / 'method-index.json').write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')))
    (OUT / 'case-ledger.json').write_text(json.dumps(case_payload, ensure_ascii=False, indent=2))

    lines = [
        '# Experimental CTF method library: completeness report',
        '',
        '- Generated by `tools/build_method_library.py` (content-deterministic; no timestamp).',
        f'- Skills markdown files: {all_count} (method entries {len(methods)}, skill entries {len(skill_entries)}, case libraries {len(case_libraries)}, unclassified {all_count - classified})',
        f'- WP writeups: {len(wp_entries)} (PWN {len(pwn_cases)}), all PWN WPs mapped: {pwn_case_ok}',
        f'- Non-PWN WP writeups: {len(non_pwn_cases)}, all mapped: {non_pwn_case_ok}',
        f'- No-substantive-WP cases (unsolved/trivial; mapped to generic base methods): {", ".join(sorted(NO_METHOD_SOURCE))}',
        f'- PWN method-card references: {len(pwn_cards)} (17 original cards preserved: {checks["original17PwnCardsPresent"]}; new 3 cards present: {not missing_new})',
        f'- Injects with skill_plan references/*.md: {checks["injectableMethodEntries"]}; non-injectable root files (retained in catalog for discovery): {checks["nonInjectableMethodEntries"]}',
        f'- Duplicate method IDs: {dup_ids}; dangling method paths: {len(dangling_methods)}',
        '',
        '## Method/case boundary',
        '',
        'The `method_lookup` tool uses only `method-index.json` entries. WP writeups and the historical WP/case libraries are kept in the private `case-ledger.json`; they are not returned by `method_lookup`.',
        '',
        'Case-library files (excluded from method_lookup):',
        '',
    ]
    for item in case_libraries:
        lines.append(f'- `{item["path"]}` — {item["title"]}')
    lines += ['', '## PWN WP coverage', '', '| WP | method card(s) |', '|---|---|']
    for c in pwn_cases:
        lines.append('| `' + c['id'] + '` | ' + ', '.join('`'+x+'`' for x in c['method_links']) + ' |')
    lines += ['', '## Non-PWN WP coverage', '', '| WP | method card(s) |', '|---|---|']
    for c in non_pwn_cases:
        lines.append('| `' + c['id'] + '` | ' + ', '.join('`'+x+'`' for x in c['method_links']) + ' |')
    lines += ['', '## All WP cases', '', '| category | cases | PWN mapped |', '|---|---|---|']
    for category in ('PWN','Web','Crypto','Misc','Reverse'):
        subset = [c for c in cases if c['kind']=='wp' and c['category']==category]
        lines.append(f'| {category} | {len(subset)} | {sum(1 for c in subset if c["method_links"])} |')
    lines += ['', '## Notes', '', '- The method catalog indexes every skill markdown reference file that is not a skill entry or a private case library; this includes the 17 original PWN cards, the 24 newly added WP method cards (3 PWN + Web 8 / Crypto 5 / Misc 5 / Reverse 3), the reverse cross-cut verification-decoy triage card, the Web cross-cut decoy/ground-truth identification card (added in the 2026-12-24 QWB 2026 Web WP audit), the Web B1-B4 injectable conversion cards (auth/access, JWT/JWE, OAuth/SAML/CORS, SQLi/NoSQL; SSTI, XXE, LFI/path traversal, GraphQL; client-side XSS/CSP, cache/smuggling, Java/Python/.NET deserialization, Node prototype pollution, language code execution, multi-stage auth chain, CVE patterns, Web3), the Wave A external high-difficulty cards (HTTP desync/HTTP2-3, XS-Leaks, framework cache chains, ORM leaks, error-based SSTI, parser/Unicode differentials), the Wave B external high-difficulty cards (OAuth/SAML advanced, single-packet race, account takeover/business logic, .NET/SOAP, DB protocol/JDBC/Cypher, client signing/WebAuthn), the Wave C realtime/cloud/supply-chain/extension cards (WebSocket/SSE, cloud SSRF/internal chains, dependency confusion/CI supply chain, browser extension reverse), the crypto/misc conversion cards (RSA, ECC/isogeny, lattice/LWE/PQ, PRNG/LFSR/stream, block/hash, classic/DH/exotic, ZKP/solvers, encodings/media, Python/Bash jails, games/VMs, DNS/Linux privesc, RF/SDR/tooling), the license-failure postmortem cards (Unicorn SIGTRAP trace/gates; whitebox cipher + protected VM hybrid), the GCTF 2025 Web session/WP cards (local Web lab isolation, Python class pollution + Perl symbol table, JS safe/DevTools anti-debug, XSSI Error prototype/file://, shared secure-origin shim salt race, response charset XSS, Java custom readObject gadget), all other skill references, and the analysis/engineering references.', '- WP entries store paths and hashes, not WP content; no WP flag or writeup is returned by method_lookup.', '- The 17 original PWN card bodies are preserved unchanged; the WP pass adds 24 WP method cards plus reverse cross-cut triage, and the catalog/audit rather than rewriting existing methods. Web B1-B4 add curated injectable references from root legacy material; Wave A adds modern external-research cards with version/applicability boundaries; root legacy files remain non-injectable discovery/case sources.', '- Web1/Crypto6 have no solved writeup content and Misc6 is a survey; they remain ledger entries with generic top-level method links (no fabricated WP method).', '- The 2026-12-24 QWB 2026 Web WP audit adds one cross-cut decoy/ground-truth card plus concrete bypass/decoy refinements to existing Web cards; Web3/5/6/7/8/9 map to it as a secondary card. Web1 BlindReview still has no public WP; it is not fabricated.', '- 2026-12-24 remediation Step 1 added 3 GCTF 2025 hard-solve cards (inflate Huffman stale table; Game Boy/SM83+MAME; state-derived encrypted flag). Step 2 aligned the first batch of 24 cards (16 Web + 3 hard-solve + 5 QWB Pwn/Rev) with capdist sidecars, knowledge-catalog evidence/scope/verification/review projection, install-manifest paths (12 previously missing) and formal evals (60 positive/47 negative). Catalog is 113 cards (56 with evidence metadata); 256 cards remain legacy/inferred; 65 root unchanged; no bulk root conversion.']
    (OUT / 'COMPLETENESS.md').write_text('\n'.join(lines) + '\n')
    print(json.dumps(checks, ensure_ascii=False, indent=2))
    if not checks['allMethodFilesClassified'] or missing_new or not checks['original17PwnCardsPresent']:
        raise SystemExit(1)

if __name__ == '__main__':
    main()
