# Web 高难方法卡的版本与适用性管理

日期：2026-12-22。适用于新增的高难度/版本敏感 Web 方法卡（Wave A 起）。B1–B4 的经典 root 迁移卡仍以“方法机制 + 条件”为主；从 Wave A 开始，卡片必须显式管理**研究/产品版本、修复状态、部署条件与复核触发**。

## 1. 原则

- **只增现代、版本敏感、可验证的内容**：经典/旧式通用技巧（2018–2021 的常见 payload/入门绕过）已大量存在于模型训练数据与现有 B1–B4 卡中，不再新增大段重复卡；新卡聚焦 2024–2026 研究、特定版本组合、现代缓解下的边角与链式利用。
- **版本不是标签装饰，而是结论的一部分**：没有版本/部署条件的“可利用”结论不可交付；受影响/已修复/不受影响/已验证范围必须写清。
- **外部来源只做原创方法与验证**：许可/引用按 [WEB-EXTERNAL-SOURCES.md](WEB-EXTERNAL-SOURCES.md)；CC BY/MIT/Apache 需署名/声明；GPL/CC BY-NC/无许可来源只作参考/独立验证，不搬原文/代码；公开研究（PortSwigger/博客）只做原创改写+引用。
- **E1 ≠ 已验证**：外部研究卡初始为 `E1/source-derived`、`scope: [untested, version-bound]`；本地同版本复现/真实单题验证后再升级 E2，并记录环境/版本/证据。

## 2. 卡片与台账字段

每张版本敏感卡必须包含：

| 位置 | 内容 |
|---|---|
| 卡内 `## 版本与适用性（先核对）` | 研究窗口/年份；受影响产品/版本/配置；修复版本/补丁/CVE/advisory；不受影响条件；不适用/过时边界；复核触发 |
| 卡内验证/失败边界 | 本地/授权验证范围、负对照（修复版本/严格配置/缓解）与不适用场景 |
| sidecar `scope` | 至少含 `version-bound`（通常 `[untested, version-bound]`） |
| sidecar `version_window` / `applicability` | 私有审计字段：研究窗口、受影响/修复/部署条件（不导出到公共检索，但保留可追溯） |
| sidecar `review_after` / `recheck_when` | 快速变化主题（HTTP 栈/浏览器/Next.js）短周期（约 3 个月）；较稳定方法 3–6 个月；列明触发条件 |
| sidecar `tags` | `version-bound`、`external-distilled`、`modern-YYYY`、`untested` 等，便于检索/筛选 |
| 私有 source ledger | 来源 URL、pin、许可、作者、获取日期、改编/引用关系；`source_refs` 可追溯 |
| 评估/测试 | 新卡 top-1 正例 + confusable negative；版本/适用性边界不得被其他卡误吸 |

**旧内容规则**：若来源主要是旧式通用技巧，不新建卡；优先合并到现有 B1–B4 卡或只保留版本特定的新组合。判断标准：该知识是否已大量存在于训练数据/旧 root 语料；是否有新的版本/缓解/组合/验证价值。

## 3. 当前 Wave A/B 版本窗口

| 卡片 | 研究/版本窗口 | 受影响/修复/边界 | 验证状态 | review_after |
|---|---|---|---|---|
| `http-desync-http2-http3` | 2023–2026（HTTP/1.1 Must Die 2025、H2 CONNECT/TE.0、0.CL/Expect、V-H/H-V） | 依赖前端/代理/源站 HTTP 栈与 H2/3→H1 降级、连接池；HTTP/2+ 端到端不受影响；具体变体修复/缓解按 CDN/代理/源站公告与配置 | E1；待本地代理链复现 | 2027-03-22 |
| `xs-leaks-browser-side-channels` | 2025–2026（连接池排序、ETag/431/history 链；传统 XS-Leaks 仅作框架） | 连接池排序仅 Chromium；ETag 链验证于 Node/Express/EJS/jshttp-etag 1.8.1 + 16 KiB 头限制；COOP/COEP/CORP/分区/计时缓解会改变 | E1；待本地浏览器/栈校准 | 2027-03-22 |
| `framework-cache-poisoning-chains` | 2024–2025 | CVE-2024-46982：Next.js 13.5.1–14.2.9、Pages Router、非动态 SSR；App Router-only/Vercel 不受影响；修复 13.5.7/14.2.10+。CVE-2025-32421：Pages Router race；修复 14.2.24/15.1.6；以当前 advisory 为准 | E1；待本地 Next.js 版本复现 | 2027-03-22 |
| `orm-query-leaks` | 2025 | Django/Prisma/Beego；EF/OData/Ransack/Sequelize 需 glue；Harbor CVE-2025-30086 修复于 2.14.0（2.13.0/2.13.1-rc1 绕过）；Beego `parseExprs` 在 v2.3.8 时点仍存在；Express 4/5 parser 与 cookie/JSON body；SQLite/MSSQL collation | E1；待本地 ORM/版本复现 | 2027-04-22 |
| `ssti-error-based-polyglot` | 2025–2026（Successful Errors v1.1；SSTImap 1.3.1+） | Python/PHP/Java/Ruby/NodeJS/Elixir 与模板引擎；依赖错误处理/debug/WAF/沙箱/版本；无单 CVE | E1；待本地多引擎复现 | 2027-04-22 |
| `parser-differentials-unicode` | 2024–2025（Apache Confusion 2024、Unicode Normalization 2025、Parser Differentials 2025；JSON interop 2021 仅背景） | Apache 9 CVE 修复于 httpd 2.4.60（2.4.59 及更早受影响；注意 backport/第三方链）；Unicode/parser 取决于 WAF/CDN/框架/DB/OS/浏览器/JDK 版本与规范化顺序 | E1；待 Apache 2.4.59/2.4.60 与 Unicode 栈复现 | 2027-04-22 |

### 3.1 Wave B 版本窗口

| 卡片 | 研究/版本窗口 | 受影响/修复/边界 | 验证状态 | review_after |
|---|---|---|---|---|
| `oauth-saml-advanced-chains` | 2024–2025 OAuth token leakage/Cookie Tossing、SAML XSW/parser-differential；现代 Referrer Policy | 浏览器 Referrer 默认（Chrome 85+）；Cookie Tossing 需可控子域+域 cookie；SAML 库/版本：crewjam/saml <0.4.9（CVE-2022-41912）、ruby-saml <1.12.4/<1.18.0（CVE-2025-25291）；CVE-2024-45409 等以 advisory 为准；旧 XSW/旧 CVE 非通用 | E1；待本地 RP/IdP 复现 | 2027-04-22 |
| `race-conditions-single-packet` | 2023 single-packet（HTTP/2）；HTTP/1.1 last-byte sync；HTTP/3/边缘按实现 | 需 HTTP/2/3 及共享连接/适合 MTU；HTTP/1.1 后备噪声大；DB 锁/事务/幂等/唯一约束消除竞态；每个请求真实执行 | E1；待本地 staging 复现 | 2027-04-22 |
| `account-takeover-business-logic` | 2023–2025 方法；浏览器默认/当前认证/MFA/重置/支付实现 | Host 重置 poisoning 需应用用头构造链接；MFA 需服务端未强制/未绑定；OTP/邮箱/链接/业务规则实现特定；旧 PRNG/旧 Host 漏洞可能已修 | E1；待测试账号复现 | 2027-04-22 |
| `dotnet-soap-deserialization` | 2023–2025（SOAPwn 2025；.NET binder 研究 2022–2023）；.NET Framework 4.x vs .NET 5+ | SOAPwn：.NET Framework `System.Web.Services` + 可控 proxy/WSDL；微软未修；.NET Core/5+ 无该实现；Json.NET 需 TypeNameHandling/ binder/gadget；BinaryFormatter/ViewState 需启用/无 MAC；.NET 5+ 移除 BinaryFormatter 但存在其它链 | E1；待本地 .NET 复现 | 2027-04-22 |
| `database-protocol-injection` | 2024 DB wire protocol 走私（DEF CON 32）；JDBC/Cypher 现代方法 | PG 驱动版本：Go pgx 4.18.2/5.5.4、Npgsql 4.0.14/4.1.13/5.0.18/6.0.11/7.0.7/8.0.3；Go pg/pgdriver/pq 发布时未修；MongoDB Rust 2.8.2；wire 走私需数 GB 负载/仅隔离靶场；JDBC 属性 allowlist/驱动版本；Cypher 需 Neo4j/APOC 配置 | E1；仅本地/隔离复现 | 2027-04-22 |
| `client-side-signing-webauthn` | 2024–2025 方法；前端构建/混淆/WASM/JSVMP；WebAuthn/浏览器版本；扩展 MV2/MV3 | 签名需保护目标字段；WebAuthn 需 attestation none/无 attestation 校验+支持算法+origin/rpId/challenge 匹配；direct/enterprise attestation/UV/resident key 等可阻断；MV3 生命周期/权限差异 | E1；待本地浏览器/RP 复现 | 2027-04-22 |

### 3.2 Wave C 版本窗口

| 卡片 | 研究/版本窗口 | 受影响/修复/边界 | 验证状态 | review_after |
|---|---|---|---|---|
| `websocket-realtime-protocols` | RFC6455 / Socket.IO / STOMP / SSE；浏览器 SameSite/Origin 与代理 WebSocket 行为 | CSWSH 依赖 cookie 认证 + Origin 弱/缺失 + 浏览器上下文；代理 HTTP2/3 Upgrade/重连/Socket.IO/STOMP/SSE 实现不同；无单 CVE | E1；待本地 WS 靶场复现 | 2027-04-22 |
| `cloud-ssrf-internal-chains` | 2024–2025 云/容器 SSRF 链 | AWS IMDSv1/v2、GCP/Azure metadata 头、网络策略；客户端 gopher/重定向/解析差异；Redis/Docker/K8s 认证/版本 | E1；待隔离云 mock/内网靶场复现 | 2027-04-22 |
| `dependency-confusion-ci-supply-chain` | 2023–2025 依赖/CI 供应链 | npm/PyPI/Maven/NuGet 解析与 pinning/scope；CI 缓存/artifact/PR/权限；现代防护/平台差异；仅良性 marker/隔离 | E1；待隔离 registry/CI 复现 | 2027-04-22 |
| `browser-extension-reverse` | 2023–2025 扩展逆向 | Chrome/Edge/Firefox MV2/MV3；CRX3/XPI；权限/CSP/nativeMessaging/externally_connectable；版本敏感 | E1；待隔离浏览器复现 | 2027-04-22 |

### 3.3 GCTF 2025 Web 复盘卡版本窗口

| 卡片 | 研究/版本窗口 | 受影响/修复/边界 | 验证状态 | review_after |
|---|---|---|---|---|
| `web-decoy-identification` | 非版本敏感；2026 QWB Web 公开 WP 二次归纳 | 方法对象是来源/载体权限/任务验收/副作用时序；不绑定具体 CVE；动态靶机细节/环境以题面与实例为准；WP 来源许可不明确，仅作参考 | 公开 WP 审计；未本地重放 QWB 动态靶机 | 2027-06-22 |
| `web-local-lab-isolation` | 本地靶场工程；bubblewrap/setpriv/非特权用户 | 依赖 Linux bwrap/setpriv；只隔离 Web 进程不隔离 root Solver shell；loopback 网络共享；procfs/权限/硬链接需回归 | 已本地回归（MYTHOS 隔离修复；`--check` PASS） | 2027-06-22 |
| `class-pollution-flask-perl` | Python 递归 copy/Flask itsdangerous；Perl 符号表/UNIVERSAL::can | 依赖具体 copy 实现、Flask config/secret_key、session 签名格式、Perl strict/no strict refs、后端 one-shot 方法污染；本地 flag 路径按 cwd | 会话链+WP 对照；MYTHOS 暂停未取本地 flag | 2027-04-22 |
| `client-side-js-safe-devtools` | Chrome DevTools Console `debug`/条件断点/原型 instrumentation；Chrome 153 实测 | DevTools-only API 与 headless/CDP 差异；断点活跃/停用、frameTime 时序与 `Function.call` tag 语义改变候选；Node 复刻不等价 | 真实 Chrome canonical 验证 + 负对照（JS Safe 6 解出） | 2027-03-22 |
| `xssi-error-prototype-file` | 跨源脚本控制台错误/Error 原型；file:// 与 charset；浏览器 CVE-2025-5263 修复边界 | Firefox 138.0.4 vs 139.0；strict_origin_policy 环境差异；目标字节须为合法 UTF-16LE 标识符；IndexedDB userContextId 路径；CSP/bot 超时 | E2；Firefox 138/139 严格策略对照 + 本地 app/IndexedDB→file:// 完整链；临时兼容合成目标；无平台 | 2027-03-22 |
| `client-side-scf-salt-race` | 共享安全源 iframe shim；Chrome V8/Firefox 调度与 Math.random | origin/hash 拼接、salt 长度阈值、cached/non-cached 逻辑；PRNG 实现/缓存刷新（V8 64 批）与进程隔离；竞态时序/浏览器版本敏感 | E1；真实 SCF 不可达；Chrome 153 本地通配 HTTPS mock 传输可行；完整 shim/PRNG/V8 未验证，完整复现暂缓 | 2027-03-22 |
| `charset-response-xss` | .NET CodePagesEncodingProvider/自定义 charset；浏览器回退 windows-1252 | 依赖服务端编码表、浏览器支持/回退、X-Content-Type-Options、CSP、可用码点与 JS 语法；.NET/运行时/浏览器版本相关 | E2；本地 .NET 8 + Chrome 153 真实 bot 回调（card-aided、负对照、lead 复跑）；Chrome 版本/非盲测边界；无平台 | 2027-04-22 |
| `java-custom-readobject-gadget` | Java 原生反序列化 + 库补丁/readObject；CoreNLP 4.5.8 类补丁案例 | JDK、classpath/库版本、补丁、JEP 290/白名单、serialVersionUID、环境命令/egress；只作机制方法 | E2；本地真实服务预期 custom readObject gadget + 回调/负对照/lead 复跑；JDK 15+ vs JDK 8；HTTP 500 但回调成功；无平台 | 2027-04-22 |

### 3.4 GCTF 2025 高难会话蒸馏卡（2026-12-24 Step 1）

| 卡片 | 研究/版本窗口 | 受影响/修复/边界 | 验证状态 | review_after |
|---|---|---|---|---|
| `inflate-huffman-stale-table` | zlib 风格 inflate 的校验缺失/stale 表/快路径；不绑定单一版本 | 依赖具体补丁、结构大小、表清零/复用、`inflate_fast`/`avail_out`、libc/部署；必须按当前二进制重算 | 本地解出（原 binary+DWARF，两次 ASLR+负对照；本地 libc，非远端） | 2027-06-22 |
| `gameboy-sm83-mame` | Game Boy/Color + 定制 boot ROM + MAME 0.264 环境 | 指定 boot ROM/palette/VBK1、MAME 版本、ROM 头/校验、隐藏屏/输入可达性、WRAM 注入；换通用 boot/模拟器行为不同 | 本地解出（原 ROM 静态求逆+MAME 注入显示+负对照；正常输入不可达，无平台） | 2027-06-22 |
| `state-derived-encrypted-flag` | 游戏/状态机由统计/seed 派生 AES/SHA 加密 flag；不绑定单一版本 | seed 输入字段、物理可达性、KDF/AES 模式、终局绘制、ASLR/偏移；gdb 注入需标注非自然通关 | 本地解出（原二进制离线解密+gdb 注入显示+P=0 负对照；无平台） | 2027-06-22 |

### 3.5 知识库/评测对齐（2026-12-24 Step 2）

首批 24 张卡（16 Web + 3 张 GCTF 高难会话蒸馏 + 5 张 QWB Pwn/Rev）的 sidecar 记录 `evidence_level`（E1/E2）、`scope`（untested/verified-local/host-only/version-bound）、`verification`、`last_reviewed=2026-12-24`、`review_after=2027-06-22` 与 `status=active`；这些字段随 catalog 投影到 `dsh_knowledge`。WP/资料级卡为 E1、untested/version-bound；有本地 run 证据的卡为 E2、verified-local/host-only/version-bound，且无平台验收；`qa`/`kb` 升级仍需按 §4 复核并重跑本地/负对照。catalog 中其余 57 条旧 legacy 卡无证据字段（不表示已验证）；256 张未 canonize 卡仍按 legacy/inferred 处理。当前 eval 为 60 正 / 47 负（Web 48 张 + Pwn/Rev 8 张），详见 [WEB-EXTERNAL-SOURCES.md](WEB-EXTERNAL-SOURCES.md) §12。

### 3.6 非 Web 域级评测（2026-12-24 Step 3）

Step 3 未新增或修改卡片的版本窗口；为 7 个非 Web 域新增检索正/负例（最终 eval 125 正 / 107 负，覆盖 111 张卡）。该评测只约束词法检索的误路由，不提升任何卡的 `evidence_level` 或 `scope`；Crypto/Misc/Traffic/Android/Attack-chain 多数仍为 legacy/E1，未做本地题验证。详见 [NONWEB-EVAL-2026-12-24.md](NONWEB-EVAL-2026-12-24.md)。

## 4. 多久复核、如何更新/退役

- **到 `review_after` 或触发 `recheck_when` 时**：核对来源/公告/版本（advisory、CVE、浏览器发布、框架版本、CDN 配置），重跑本地验证与检索/负例；更新 `last_reviewed`、`review_after`、版本窗口与适用性；必要时把状态改 `needs_recheck`/`retired` 或降级结论。
- **触发示例**：新 CVE/修复版本、浏览器/网络栈变更、CDN/代理默认行为变化、框架 cache/parser 行为变化、研究更新、目标部署从受影响变为不受影响。
- **不要**：只因“网上有旧 payload”就保留过期卡；把已修复/未验证版本写成“仍可利用”；忽略 backport/第三方依赖；让旧卡与新的高难卡重复。
- **收尾**：每次 Wave 完成后更新本表、[WEB-EXTERNAL-SOURCES.md](WEB-EXTERNAL-SOURCES.md)、[WEB-CAPABILITY-GAP.md](WEB-CAPABILITY-GAP.md)、SKILL 决策表、README/CHANGELOG、catalog/manifest 与检索/负例；保留私有 source ledger/许可/署名记录。

## 5. 署名/许可记录

- Wave A/B 改编来源：[Armour Infosec — Offensive Web Application Security](https://github.com/armourinfosec/Offensive-Web-Application-Security)（**CC BY 4.0**；已注明改编：原创中文方法综合、重组结构、增加版本/适用性边界与验证协议）；[NoorQureshi/security-skills](https://github.com/NoorQureshi/security-skills)（**MIT**）；参考/引用：[PortSwigger Research / Top 10 2025](https://portswigger.net/research/top-10-web-hacking-techniques-of-2025)、zhero（Next.js cache research 2025）、elttam（ORM Leaks 2025）、Orange Tsai（Apache Confusion 2024）、Vladislav Korchagin（Successful Errors，无许可，仅原创改写/引用）、SSTImap（GPL-3.0，仅验证工具，不复制代码）；Wave C 参考 NoorQureshi/security-skills（MIT）、Armour Infosec（CC BY 4.0）、PortSwigger/OWASP 资料；Wave B 参考 watchtowr SOAPwn（2025）、DEF CON 32 数据库协议走私（Paul Gerste，2024）、PortSwigger *Smashing the state machine*（2023）、Armour Infosec（CC BY 4.0）、NoorQureshi/security-skills（MIT）。
- 未将 GPL/CC BY-NC/无许可来源的原文/代码搬入仓库；Wave A/B/C 与 GCTF 2025 复盘卡均不含题名/WP/flag/实例地址/凭据；来源 pin/URL/许可/日期保存在私有 `capability-sources/web/source-ledger.yaml`、`external-sources.yaml` 与 `gctf2025-source-ledger.yaml`。GCTF 2025 题源与公开 WP 为 Apache-2.0，只作机制对照/本地验证与原创综合。
- 本内容为工程记录，不构成法律意见；正式再分发前请按各来源许可证复核并保留对应声明。
