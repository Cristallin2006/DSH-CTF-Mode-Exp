---
name: ctf-web
description: 分析 HTTP 服务、认证、接口数据流与服务端缺陷；适用于 Web 题或授权的 HTTP 分析。语言能力隔离归 ctf-misc，数学问题归 ctf-crypto，文件分析按当前问题交接。
---

# ctf-web

## 输入与输出

使用本技能的请求身份、响应解释与验证约定见 [核心观察卡](references/core-observations.md)。编排 Solver 由宿主完整交付此卡；普通模式从该入口读取。具体漏洞与协议资料仍按线索选择。

输入为服务实例、HTTP 入口、授权/请求约束和当前问题；输出为请求/响应、会话条件、数据流、验证结果与适用范围。

建立最小基线，按响应/源码/协议线索选择专题；认证 cookie、token 与服务实例关联。脚本统计状态码、长度、时间与内容差异。banner/CVE 只作线索，目标版本和条件需核验。会话改变后异常、框架入口疑似可利用或多服务链路受阻时，读取 [差异诊断](references/differential-diagnostics.md)，选择能区分解释的实验；不根据单次 500、版本号或未发现端口直接判断根因。

工具由 analysis-session 的 discover 按需发现，Python import 在对应解释器测试。网络代理按请求作用域选择，不清空全局代理。scripts/async_fuzz.py 的并发需显式提供 --threads，依据目标响应与任务约束决定；429/超时后先评估速率。

JS 沙箱的 HTTP/cookie/输入输出归这里，宿主对象访问与能力隔离问题交 ctf-misc，双方保留服务身份与入口证据。JWT 的 HTTP/认证语义归这里；已明确数学结构可由 crypto 协助。平台地址/提交规则只留在当前任务。

审阅脱敏响应或防御回归时，HTTP `200` 不证明授权通过；先核对业务结果和服务端授权分支。缓存状态、本地与目标的构建差异也可能改变解释，见 [离线观察速查](references/differential-diagnostics.md#离线观察速查)。

## 会话与交接

按当前问题选方法，可静态先行、动态先行或直接建模。连续实验没有新增证据时盘点前提和可区分解释的实验；时间盒用于复查，可说明价值后继续原路线。

简单单点查询记录最小证据即可；多阶段、恢复或协作任务按需使用 analysis-session，记录关键结论、目标代次、实验干预和未决问题。普通工具事件由运行层记录。候选与外部接受分别说明，可交付限定范围的未完成报告。共享项目写操作协调所有权；未获变更权时先只读。


## 决策表(症状 → 读哪个文件)

`references/*.md` 是可被宿主注入 `skill_plan` 的正式方法卡；migrated root 旧卡（如 `server-side*.md`、`client-side*.md`、`server-side-deser.md`、`node-and-prototype.md`、`cves.md`、`web3.md`）当前为 non-injectable 的案例/来源索引，不能假设会被自动交付。**B1–B4 已完成**：认证/会话、JWT/JWE、OAuth/SAML/CORS、SQL/NoSQL、SSTI、XXE/XML、LFI/路径穿越、GraphQL、客户端 XSS/CSP、缓存投毒/请求走私、Java/Python/.NET 反序列化、Node 原型链、语言代码执行、Web 多阶段链、CVE 模式、Web3 均已转为 injectable；剩余 root 工具/索引卡（`python-requests.md`、`quick-reference.md`、`pat-reference.md`、`field-notes.md`）按需读取。另新增 Wave A/B/C 外部高难卡（HTTP desync/HTTP2-3、XS-Leaks、框架缓存链、ORM Leaks、Error-based SSTI、解析器/Unicode 差分；OAuth/SAML 高级链、single-packet 竞态、账号接管/业务逻辑、.NET/SOAP、DB 协议/JDBC/Cypher、客户端签名/WebAuthn；WebSocket/SSE、云 SSRF/内网链、依赖混淆/CI 供应链、浏览器扩展逆向），均带版本与适用性边界，见 [WEB-VERSION-POLICY.md](../../docs/WEB-VERSION-POLICY.md)。

| 症状/线索 | 读 |
|---|---|
| SQL/NoSQL 注入（盲注、时间/布尔 oracle、二阶、方言、WAF/解析差异） | `references/sql-injection.md` |
| WAF / 过滤器 / 白名单 / 401/403 解析差异 | `references/waf-allowlist-differentials.md` |
| 假旗 / 诱饵 / 空壳端点 / staging 凭据 / 错误响应但已副作用 / flag 载体与权限 / 验收真值 | `references/web-decoy-identification.md` |
| Elixir/Phoenix/Plug、BEAM 制品、ETS 与调试输出 | `references/elixir-beam-web.md`；已保存制品按需交 re-triage，明确 CRC 参数问题交 ctf-crypto |
| SSTI 模板注入（Jinja2/Twig/Mako/EJS/ERB/Go/Pongo2 等） | `references/ssti-template-injection.md` |
| SSRF / URL 解析 / gopher / 云元数据 / PHP Session 链 | `references/url-parse-ssrf.md`、`references/php-ssrf-session-pop.md`、`references/web-proxy-internal-binary.md` |
| LFI / php://filter / 路径穿越 / 日志或 session 包含 | `references/file-inclusion-path-traversal.md` |
| PHP 类型 juggling / 语言特性细节 | `server-side.md`（root 旧卡，按需） |
| XXE / XML 外部实体 / XInclude / OOB | `references/xxe-xml.md` |
| GraphQL 内省 / 字段授权 / 批量 / resolver 注入 | `references/graphql.md` |
| 命令注入 / 语言特定执行（Ruby/Perl/LaTeX/eval 等） | root `server-side-2.md`、`server-side-exec*.md`（待迁移；format→shell 可看 PWN `format-shell-quote-injection`） |
| 上传转 RCE / LaTeX 注入 / 直接代码执行 | `references/code-exec-language-specific.md`、`references/file-inclusion-path-traversal.md`、`references/web-parser-trust-and-upload.md`；root `server-side-exec*.md` 按需 |
| 反序列化(Java ysoserial / Python pickle / .NET) | `references/deserialization-java-python-dotnet.md`；PHP 见 `references/php-unserialize-lifecycle.md`、`references/php-ssrf-session-pop.md`；root `server-side-deser.md` 按需 |
| Python 递归属性复制/类污染 → 全局配置/Flask session 伪造；Perl 符号表/`UNIVERSAL::can`/文件读 delegate 跨服务链 | `references/class-pollution-flask-perl.md` |
| Java 库自定义 `readObject`/补丁 gadget（无现成 ysoserial 链、字段可控） | `references/java-custom-readobject-gadget.md` |
| .NET SOAP/WSDL/SOAPwn / BinaryFormatter/ViewState/Json.NET binder | `references/dotnet-soap-deserialization.md` |
| 数据库协议走私 / JDBC 连接串 / Cypher(Neo4j/APOC) | `references/database-protocol-injection.md` |
| 客户端请求签名逆向 / WebAuthn 软件认证器 / 扩展逆向前置 | `references/client-side-signing-webauthn.md` |
| WebSocket / CSWSH / Socket.IO / SSE / 实时消息 | `references/websocket-realtime-protocols.md` |
| SSRF→云元数据(IMDSv1/v2)/Redis/Docker/K8s/内网链 | `references/cloud-ssrf-internal-chains.md` |
| 依赖混淆 / 私有 registry / CI 缓存/制品/PR 供应链 | `references/dependency-confusion-ci-supply-chain.md` |
| 浏览器扩展逆向 / MV2-MV3 / 权限面 / nativeMessaging | `references/browser-extension-reverse.md` |
| 高级 SSRF / 路径遍历 / 解析器差异 / 框架特性 | `references/url-parse-ssrf.md`、`references/file-inclusion-path-traversal.md`、`references/web-parser-trust-and-upload.md`、`references/gateway-session-boundary.md`；root `server-side-advanced*.md` 按需 |
| XSS / CSP / 净化器 / CSPT / DOM clobbering / admin bot | `references/client-side-xss-csp.md`；root `client-side*.md` 按需 |
| 单页 JS 密码门 / localStorage safe / DevTools `debug` 条件断点 / 反调试 / 活跃 vs 停用断点 | `references/client-side-js-safe-devtools.md` |
| 跨源脚本错误 XSSI / `Error.prototype` 截获 / `file://` 本地文件 / IndexedDB 缓存文件 / 浏览器版本边界 | `references/xssi-error-prototype-file.md` |
| 共享安全源 iframe shim / salt+origin hash / cached 与随机 salt / 主线程阻塞竞态 / PRNG 预测 / shadowRoot | `references/client-side-scf-salt-race.md` |
| 响应 charset 覆盖 / 编码错位 / 多字节尾字节变成 `'`/`` ` ``/`<` / tagged template JS 构造 | `references/charset-response-xss.md` |
| 缓存投毒 / 缓存欺骗 / 请求走私基础 / CL.TE / 响应拆分 | `references/cache-poisoning-request-smuggling.md` |
| HTTP desync 终局 / HTTP2-3 降级 / 0.CL / CL.0 / TE.0 / Expect / H2.CONNECT | `references/http-desync-http2-http3.md`（基础 CL.TE 见 B3；现代版本/降级边界） |
| 框架内部缓存 / Next.js SSR-SSG 缓存链 / stale-while-revalidate / 缓存欺骗链 | `references/framework-cache-poisoning-chains.md`（CVE-2024-46982/2025-32421 版本边界） |
| XS-Leaks / 浏览器侧信道 / 连接池 / ETag 长度 / history.length | `references/xs-leaks-browser-side-channels.md` |
| 认证绕过 / 会话 / IDOR / 隐藏端点 / Host 与中间件绕过 | `references/auth-access-control.md`（root `auth-and-access*.md` 仅保留稀有案例/待迁移） |
| 公开健康/状态接口暴露 KDF 参数 + 自定义签名 Cookie/令牌，低权限样本可离线校验 | `references/signed-cookie-kdf-recovery.md`（先做离线结构矩阵；`key_length` 是输出；hex 字节拼接 ≠ ASCII 拼接） |
| 账号接管 / 密码重置 / 邮箱变更 / MFA 绕过 / 业务逻辑 | `references/account-takeover-business-logic.md` |
| 竞态/TOCTOU / single-packet / last-byte sync / 限额绕过 | `references/race-conditions-single-packet.md` |
| JWT/JWE(弱密钥、算法/密钥混淆、kid/jku/jwk 头部注入、claims 重放) | `references/auth-jwt.md` |
| OAuth/OIDC / SAML / CORS / IdP / 签名参数解析（基础） | `references/auth-oauth-saml.md` |
| OAuth 令牌泄漏/Cookie Tossing / SAML XSW/签名包装/解析差异 | `references/oauth-saml-advanced-chains.md` |
| 原型链污染 / Node VM/模板逃逸；语言隔离交 misc | `references/node-prototype-pollution.md`；root `node-and-prototype.md` 按需 |
| Web 多阶段认证 / OA / DB / 内网链 / 部分分 | `references/web-multistage-auth-chain.md`；主机级横向/提权按需 `ctf-attack-chain` |
| ORM Leaks / 搜索过滤字段语义 / Prisma 类型混淆 | `references/orm-query-leaks.md`（Django/Prisma/Beego/EF-OData/Ransack 等版本边界） |
| Error-based SSTI/代码注入 / 布尔错误盲注 / polyglot 检测 | `references/ssti-error-based-polyglot.md`（引擎/错误处理/版本边界） |
| 解析器差分 / Unicode 规范化 / Apache Confusion / WAF-后端语义错位 | `references/parser-differentials-unicode.md`（Apache 2.4.60 修复等版本边界） |
| 智能合约 / Web3 / 代理 / ABI / 链上验证 | `references/web3-blockchain.md`；root `web3.md` 按需 |
| 按 banner/header/依赖版本匹配已知 CVE | `references/web-cve-patterns.md`；root `cves.md` 按需 |
| Next.js、RSC、Server Action 或 Flight 解析 | `references/nextjs-rsc.md` |
| 跨主机凭据、跳板、权限边界或分段产物 | 按需选 `ctf-attack-chain` |
| 本地 Web 靶场隔离 / Web 进程读宿主 `/flag` 或后端 runtime / 任意文件读捷径回归 / flag 真实路径 | `references/web-local-lab-isolation.md` + `scripts/web_lab_sandbox.sh` |
| 不知道打什么 / 要多阶段链参考 | `field-notes.md`(长案例集) |
| 写 HTTP 发包/fuzz 脚本 | `python-requests.md` + `scripts/async_fuzz.py` |

`quick-reference.md` 用于专题不明时的速查；只读取当前相关资料。

## 补充专题入口

- [tools](references/tools.md)：当前问题涉及文件名对应专题时按需读取。

## 本地 Web 靶场隔离（开跑前先做）

本地复现 Web 题时，**Web 应用进程**必须看不到宿主 `/flag`、`/root`、私有台账、后端 runtime/flag 与日志；否则静态目录重定向、路径穿越、模板文件读、SSRF-to-file 会直接读出宿主机秘密，制造假解或绕过预期链。仓库脚本 `scripts/web_lab_sandbox.sh` 用 bubblewrap + 非特权用户运行前端，默认隐藏 `/root`、用空文件掩盖 `/flag`、私有 `/tmp`，并用 `--hide` 隐藏后端/日志目录：

```bash
bash skills/ctf-web/scripts/web_lab_sandbox.sh --check
bash skills/ctf-web/scripts/web_lab_sandbox.sh --check \
  --workdir /srv/lab/frontend --hide /srv/lab/backend --hide /srv/lab/logs
```

- 开跑前必须做“捷径回归”：通过静态目录重定向/文件读原语请求 `/flag`、`/root/...`、后端 flag、日志、`/tmp` token 文件，确认均不可读；同时确认预期链仍能读到该题**本地** flag。
- flag 路径从部署源码/Dockerfile/启动脚本推断（相对 cwd 的 `flag.txt`、绝对路径、env、挂载点），**不要假设 `/flag`**；本地 fake flag 只放隔离 runtime，不放题目源码/`work/`/公共路径。
- 本地隔离只约束 Web 进程，不约束 root Solver shell；完整清单、失败边界与反模式见 [web-local-lab-isolation.md](references/web-local-lab-isolation.md)。

## 登录受阻与请求成本

认证信息不完整、准备候选尝试、响应同质或服务退化时，读取 [login-evidence.md](references/login-evidence.md)。受控任务使用 dsh_control，普通网络脚本不自动受其预算约束。

## 通用方法卡补充

以下通用方法卡按当前观察用 `method_lookup` 选择后读取；卡内不保留题名、flag、目标地址或历史叙事。

- [Web 认证、会话与访问控制绕过](references/auth-access-control.md)
- [公开 KDF 参数与自定义签名 Cookie 的离线密钥恢复](references/signed-cookie-kdf-recovery.md)
- [JWT/JWE 令牌攻击：算法、密钥与头部注入](references/auth-jwt.md)
- [OAuth/OIDC、SAML、CORS 与身份基础设施信任边界](references/auth-oauth-saml.md)
- [SQL 注入：盲注、二阶注入与数据库方言](references/sql-injection.md)
- [SSTI 模板注入与沙箱逃逸](references/ssti-template-injection.md)
- [XXE/XML 注入与外部实体利用](references/xxe-xml.md)
- [LFI、文件包含与路径穿越](references/file-inclusion-path-traversal.md)
- [GraphQL：内省、授权与注入](references/graphql.md)
- [客户端 XSS、CSP 绕过与浏览器侧信任边界](references/client-side-xss-csp.md)
- [缓存投毒、请求走私与解析器差分](references/cache-poisoning-request-smuggling.md)
- [反序列化：Java、Python 与 .NET 路线](references/deserialization-java-python-dotnet.md)
- [Node 原型链污染与 VM/模板逃逸](references/node-prototype-pollution.md)
- [语言特定代码执行与命令注入](references/code-exec-language-specific.md)
- [Web 多阶段认证、OA/DB 与内网链](references/web-multistage-auth-chain.md)
- [Web 指纹、CVE 条件与验证模式](references/web-cve-patterns.md)
- [Web3/智能合约：代理、ABI 与链上验证](references/web3-blockchain.md)
- [HTTP desync 终局：HTTP/2/3 降级、0.CL 与解析器差异](references/http-desync-http2-http3.md)
- [XS-Leaks 与浏览器侧信道：连接池、ETag 与导航 oracle](references/xs-leaks-browser-side-channels.md)
- [框架缓存投毒链：Next.js 内部缓存、SSR/SSG 与缓存欺骗](references/framework-cache-poisoning-chains.md)
- [ORM Leaks：搜索/过滤字段语义与类型混淆](references/orm-query-leaks.md)
- [Error-based SSTI/代码注入与 polyglot 盲检测](references/ssti-error-based-polyglot.md)
- [解析器差分与 Unicode 规范化：WAF/后端语义错位](references/parser-differentials-unicode.md)
- [OAuth/SAML 高级链：令牌泄漏、Cookie Tossing 与签名包装](references/oauth-saml-advanced-chains.md)
- [竞态条件与 single-packet attack：HTTP/2/3 并发窗口](references/race-conditions-single-packet.md)
- [账号接管与业务逻辑：重置、MFA 与状态机边界](references/account-takeover-business-logic.md)
- [.NET/SOAP/WSDL 与反序列化 binder 绕过](references/dotnet-soap-deserialization.md)
- [数据库协议走私、JDBC 与 Cypher 注入](references/database-protocol-injection.md)
- [客户端签名逆向与 WebAuthn 软件认证器](references/client-side-signing-webauthn.md)
- [WebSocket、SSE 与实时消息协议](references/websocket-realtime-protocols.md)
- [SSRF 到云元数据与内网服务链](references/cloud-ssrf-internal-chains.md)
- [依赖混淆与 CI/构建链供应链攻击](references/dependency-confusion-ci-supply-chain.md)
- [浏览器扩展逆向：MV2/MV3、权限与消息边界](references/browser-extension-reverse.md)
- [多信任边界串联：从批量执行器错位到高权限服务的通用排查方法卡](references/web-batch-trust-boundaries.md)
- [SSRF 到 PHP Session 对象注入的链式审计方法卡](references/php-ssrf-session-pop.md)
- [通过反向代理审计内网二进制服务](references/web-proxy-internal-binary.md)
- [Web 应用多层信任边界与输入解析一致性审计](references/web-parser-trust-and-upload.md)
- [PHP 不可信反序列化与对象生命周期安全审计](references/php-unserialize-lifecycle.md)
- [Web 鉴权、动态配置与 CI 缓存信任链安全审计](references/web-auth-config-ci-cache.md)
- [URL 解析差异导致的 SSRF 风险审计](references/url-parse-ssrf.md)
- [多层网关解析一致性与权限边界验证](references/gateway-session-boundary.md)
- [Web 诱饵与假旗识别：来源、权限与真值验证](references/web-decoy-identification.md)
- [本地 Web 靶场隔离与验证](references/web-local-lab-isolation.md)
- [Python 类污染与 Perl 符号表污染：跨服务属性复制链](references/class-pollution-flask-perl.md)
- [浏览器 JS Safe / DevTools 反调试与密码校验恢复](references/client-side-js-safe-devtools.md)
- [跨源脚本错误 XSSI 与 file:// 本地文件泄漏](references/xssi-error-prototype-file.md)
- [共享安全源 iframe shim：salt/origin 绑定与客户端竞态](references/client-side-scf-salt-race.md)
- [响应 charset 与编码错位：多字节字节序列变成 JS 语法](references/charset-response-xss.md)
- [Java 库自定义 readObject gadget：从补丁/字段到命令执行](references/java-custom-readobject-gadget.md)
