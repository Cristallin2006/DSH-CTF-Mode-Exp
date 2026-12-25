# 高难度 Web 外部来源筛选与蒸馏清单

日期：2026-12-22（Wave A/B/C 已落地）。目的：在 B1–B4 完成 Web 经典 root 可注入化之后，为**高难度、高复杂度 Web 题**收集可蒸馏的开源 skill/文章/研究，并记录许可、覆盖缺口、验证方式与建议批次。**Wave A/B/C 共 16 张高难原创卡已按本文筛选落地**（见 §6/§7/§8）；其余为后续验证/扩展计划。

> 许可提示：以下为工程筛查记录，不构成法律意见；真正改写前应按仓库许可证复核。原则是 **MIT / Apache-2.0 / CC BY 4.0** 可带署名改编；**GPL / CC BY-NC / CC BY-NC-SA / 无许可证** 只作参考或独立验证，不把原文/代码搬进 MIT 仓库；公开研究/博客（PortSwigger、Orange Tsai 等）只做**原创改写 + 引用**，不整段复制。

## 1. 已有能力与外部来源的定位

B1–B4 已将 `ctf-web` 的经典 root 材料转为 31 张 injectable 卡（见 [WEB-CAPABILITY-GAP.md](WEB-CAPABILITY-GAP.md)）。这些经典内容与我们发现的 `ljagiello/ctf-skills` 上游 Web 语料高度同源，**不应把同一批资料再蒸馏一遍**；下一阶段的外部来源应针对 **B1–B4 之上的高难度/高复杂度 Web 题型**：

- HTTP desync / HTTP2/3 降级 / 浏览器驱动 desync / response queue poisoning；
- XS-Leaks / 浏览器侧信道 / 连接池与缓存时序；
- 框架内部缓存链 / Next.js cache / CDN 缓存投毒与缓存欺骗；
- ORM/search/filter 语义泄漏（无 SQLi）；
- Error-based / boolean error-based blind SSTI 与 polyglot 检测；
- Parser differentials / Unicode normalization / HTTP/JSON/URL 栈歧义；
- 竞态条件 / single-packet / 业务逻辑 / 账号接管 / MFA bypass；
- OAuth/SAML 高级链（cookie tossing、token leakage、SAML XSW）；
- .NET/SOAP/WSDL 与 .NET 反序列化 binder；
- 数据库协议走私 / JDBC URL / Cypher；
- 客户端请求签名逆向 / 浏览器扩展 / WebAuthn 软件认证器。

## 2. 来源筛选结果

| 来源 | 类型 | 许可 | 难度/规模 | 可蒸馏方式 | 主要用途与约束 |
|---|---|---|---|---|---|
| [Armour Infosec — Offensive Web Application Security](https://github.com/armourinfosec/Offensive-Web-Application-Security) | 课程笔记 + 实验 | **CC BY 4.0**（仓库 LICENSE；GitHub API 显示 NOASSERTION） | 高；491 篇笔记、36 个可复现实验，映射 OWASP WSTG 与 PortSwigger Top 10 2021–2025 | **直接改编 + 署名** | 高难 Web 的首选开源来源；需署名 Armour Infosec、标明修改；清除实验实例/答案/flag；不要整段搬运 |
| [NoorQureshi/security-skills](https://github.com/NoorQureshi/security-skills) | Agent Skills | **MIT** | 中高；206 skills / 23 域，其中 Web 46 个 skill 目录，618 条 CI 验证路由 | **直接改编 + MIT 声明** | 适合补业务逻辑、竞态、WebSocket、WebAuthn、客户端签名、JDBC/Cypher、HPP、账号接管等；部分 skill 较简短，需复核技术细节与版本 |
| [ljagiello/ctf-skills](https://github.com/ljagiello/ctf-skills) | Agent Skills | **MIT** | 经典 CTF Web 语料；`ctf-web` 16 个方法文件 + `tools-mcp.md` + 脚本 | 上游同步/工具参考；**不重复蒸馏** | 与当前仓库 root 旧卡同源；B1–B4 已转换其经典内容。适合做上游 diff、`tools-mcp`（Playwright/Burp MCP）与脚本；MIT 声明 |
| [PortSwigger Research / Top 10 Web Hacking Techniques](https://portswigger.net/research/top-10-web-hacking-techniques) · [2025 榜单](https://portswigger.net/research/top-10-web-hacking-techniques-of-2025) · [Web Security Academy](https://portswigger.net/web-security) | 公开研究/文章/实验 | 公开但受版权保护，无开源许可证 | 极高；业界前沿 | **原创改写 + 引用；实验用于验证** | 高难度主题的权威来源（HTTP desync、cache、XS-Leaks、ORM leak、SSTI 错误 oracle、parser、OAuth/SAML 等）；不复制原文/PoC；引用作者与链接；遵守站点条款 |
| [google/google-ctf](https://github.com/google/google-ctf) | 赛题源码 | **Apache-2.0** | 高；历年 Web 赛题 | 验证 + 带声明改编 | 可做本地复现/高难题验证；保留 Apache 声明；不复制 flag/实例；不要直接部署有漏洞赛题 |
| [swisskyrepo/PayloadsAllTheThings](https://github.com/swisskyrepo/PayloadsAllTheThings) | Payload 参考 | **MIT** | 中；payload 广度大 | Payload/机制参考 | 补充编码、WAF 绕过、边界 payload 细节；不是方法卡替代品；已有 root `pat-reference` |
| [vladko312/Research_Successful_Errors](https://github.com/vladko312/Research_Successful_Errors) + [SSTImap](https://github.com/vladko312/SSTImap) | 研究白皮书 + 工具 | 研究**无许可证**；SSTImap **GPL-3.0** | 高；2025 Top 10 #1（error-based/boolean error-based blind SSTI） | **参考 + 独立验证**；不搬原文/代码 | 只做原创改写与独立实验/验证；不复制白皮书/payload 文本；SSTImap 仅作为验证工具，不复制 GPL 代码 |
| [Orange Tsai blog](https://blog.orange.tw/) · [My-CTF-Web-Challenges](https://github.com/orangetw/My-CTF-Web-Challenges) | 高难研究/赛题 | 博客受版权保护；赛题仓库**无许可证** | 极高；Apache confusion、cache hash table、URL parsing、proxy/SSO 等 | **参考/灵感，独立综合** | 不复制博客/WP/代码；作为高难思路来源并独立验证；引用作者/链接 |
| [HackTricks](https://hacktricks.wiki/) | 知识库 | 站点 **CC BY-NC 4.0**（GitHub API 显示 none） | 广 | **仅参考** | 非商业/署名；不搬入 MIT 仓库；用于交叉核对 |
| [CTF Wiki](https://github.com/ctf-wiki/ctf-wiki) | 知识库 | **CC BY-NC-SA 4.0** | 中 | **仅参考** | 非商业/相同方式共享；不搬入 MIT 仓库；部分内容较旧 |
| [The Hacker Recipes](https://github.com/The-Hacker-Recipes/The-Hacker-Recipes) | 知识库 | **GPL-3.0** | 中 | **仅参考** | Copyleft；不把文本/代码迁入 MIT 仓库 |
| [DiceCTF/HITCON/0CTF/corCTF 等赛题仓库](https://github.com/topics/ctf-writeups) | 赛题/WP | 各自不同；很多无许可证 | 高 | **仅在许可明确时验证/参考** | 优先使用 Google CTF（Apache）与 PortSwigger 实验；不复制 flag/实例/WP 全文 |

> `ljagiello/ctf-skills` 的 Web 文件与当前仓库 root 旧卡同源（如 `auth-and-access`、`server-side*`、`client-side*`、`cves` 等）；B1–B4 已把它们转为 injectable 卡，因此它被列为 **上游/工具来源**，而不是“新方法来源”。`Snyk` 等文章里的 Claude 安全 skills 多为防守/OWASP 编码规范，与高难 CTF Web 距离较远，未列入主清单。

## 3. 高难 Web 缺口与候选卡

| 优先级 | 缺口/高难主题 | 现有 B1–B4 覆盖 | 建议动作 | 主要来源 |
|---|---|---|---|---|
| P0 | HTTP desync 终局、HTTP/2/3 降级、浏览器驱动 desync、TE.0、response queue poisoning | B3 `cache-poisoning-request-smuggling` 仅基础 | 新卡 `http-desync-http2-http3` + 扩展 B3 | PortSwigger HTTP/1.1 Must Die、H2 CONNECT、browser-powered desync；Armour HTTP Desync；NoorQureshi |
| P0/P1 | XS-Leaks / 浏览器侧信道（redirect、ETag length、连接池、时序、cache probing） | B3 `client-side-xss-csp` 只点到 XS-Leak | 新卡 `xs-leaks-browser-side-channels` | PortSwigger Top 10 2025；Armour XS-Leaks；Orange Tsai/cache 研究 |
| P1 | 框架内部缓存链 / Next.js cache / CDN 缓存投毒与缓存欺骗 | B3 `cache-poisoning-request-smuggling`；root Next.js RSC 卡 | 新卡 `framework-cache-poisoning-chains` 或大幅扩展 B3 | Next.js stale elixir；Armour cache poisoning/deception；PortSwigger cache 研究 |
| P1 | ORM leaks / search & filter 语义泄漏 | B1 SQLi、B2 GraphQL | 新卡 `orm-query-leaks` | elttam ORM leak；Armour ORM notes |
| P1 | Error-based / boolean error-based blind SSTI、polyglot 检测 | B2 `ssti-template-injection` | 扩展 B2 或新卡 `ssti-error-based-polyglot` | Successful Errors/SSTImap（参考/验证）；Top 10 2025；Armour SSTI |
| P1 | Parser differentials / Unicode normalization / HTTP/JSON/URL 栈歧义 | 现有 WAF/parser 卡 + B3 cache/smuggling | 新卡 `parser-differentials-unicode` | Parser Differentials talk；Lost in Translation；Armour parser/Unicode/Apache confusion |
| P1/P2 | 竞态条件 / single-packet / 业务逻辑 / 账号接管 / MFA bypass | B4 多阶段卡、B1 auth 卡（部分） | 新卡 `race-business-logic`（或拆分） | Smashing the state machine；Armour；NoorQureshi |
| P1/P2 | OAuth/SAML 高级链（cookie tossing、token leakage、XSW、non-happy path） | B1 `auth-oauth-saml` | 扩展或新卡 `oauth-saml-advanced-chains` | Armour；NoorQureshi；PortSwigger research |
| P2 | .NET/SOAP/WSDL/HTTP client proxy；.NET deserialization binders | B3 反序列化卡 | 新卡 `dotnet-soap-deserialization` | SOAPwn whitepaper；Armour；.NET binder 研究 |
| P2 | 数据库 wire protocol 走私、JDBC URL、Cypher | B1 SQLi、B2 GraphQL | 新卡 `database-protocol-injection` | DEFCON 32 DB wire smuggling；Armour；NoorQureshi |
| P2 | 客户端请求签名逆向、浏览器扩展、WebAuthn 软件认证器 | B3 客户端卡（部分） | 新卡 `client-signing-webauthn` | NoorQureshi；Armour |

高难专题的原始研究/文章（PortSwigger Top 10 2025 等）包括：

- [HTTP/1.1 Must Die: the desync endgame](https://portswigger.net/research/http1-must-die)
- [HTTP Request Smuggling research](https://portswigger.net/research/request-smuggling)
- [Browser-Powered Desync Attacks](https://portswigger.net/research/browser-powered-desync-attacks)
- [Making HTTP header injection critical via response queue poisoning](https://portswigger.net/research/making-http-header-injection-critical-via-response-queue-poisoning)
- [Smashing the state machine: web race conditions](https://portswigger.net/research/smashing-the-state-machine)
- [Top 10 web hacking techniques of 2025](https://portswigger.net/research/top-10-web-hacking-techniques-of-2025)（含 XSS-Leak、Next.js cache、ETag length、SOAPwn、Unicode normalization、SSRF redirect loops、ORM leak、Successful Errors SSTI、parser differentials、HTTP/2 CONNECT）
- [Armour Infosec Web Attack Research Index](https://github.com/armourinfosec/Offensive-Web-Application-Security/blob/main/Methodology/Web-Attack-Research-Index.md)（2021–2025 Top 10 映射与覆盖缺口）
- [NoorQureshi Web skills README](https://github.com/NoorQureshi/security-skills/blob/main/skills/web/README.md)

## 4. 蒸馏工作流

1. **来源登记**：记录 URL、commit pin、作者、许可/署名、获取日期；每个主题至少 2 个来源（1 个高权威 + 1 个交叉验证）；优先 Armour/PortSwigger/NoorQureshi 组合。
2. **只抽方法**：机制 → 前提/信号 → 决策与实验 → 验证判据 → 失败边界/反例/anti-signals；**不复制**原文、实验答案、赛题名/flag/实例地址/凭据；中文原创重写。
3. **本地验证**：至少一个正例 + 一个负对照（本地 proxy/框架 lab、PortSwigger WSA 实验或 Google CTF 本地回放）；能复现的标 E2，仅来源整理的标 E1/source-derived；记录环境/版本/命令。
4. **检索与负例**：为每张新卡写 1 条正例 + 至少 1 条 confusable negative，确保 top-1 命中新卡、旧卡/跨域卡不抢；目标测试与私有 eval 双跑。
5. **集成**：sidecar/source_refs（私有 ledger 使用 `src-ext-*`）、alias/tag、catalog/manifest、`ctf-web/SKILL.md` 决策表、README/CHANGELOG/评测文档；单卡 6–15 KB；不重复建卡（优先扩展已有卡）。
6. **复核**：证据/许可/隐私/去重/检索/链接；CC BY/MIT/Apache 来源保留 attribution；GPL/NC/no-license 不复制；独立 review 后再 active。

验收：新卡 top-1 + 负例 0 误报；无明显重复 card；无原文/实验实例泄漏；许可/署名记录完整；测试与 lint 通过；能在真实单题或本地 lab 复现至少一项。

## 5. 建议执行顺序

- **Wave A（下一批，6 张高难卡）**：`http-desync-http2-http3`、`xs-leaks-browser-side-channels`、`framework-cache-poisoning-chains`、`orm-query-leaks`、`ssti-error-based-polyglot`、`parser-differentials-unicode`。以 Armour + PortSwigger + NoorQureshi 为主，先用本地 proxy/框架实验与 WSA 实验验证。
- **Wave B（进阶/细分）**：`oauth-saml-advanced-chains`、`race-business-logic`、`dotnet-soap-deserialization`、`database-protocol-injection`、`client-signing-webauthn`。
- **Wave C（验证与收口）**：对 B1–B4 做真实单题验证，补充 E2 证据；同步 root/SKILL/评测；评估是否引入 `ljagiello/ctf-skills` 的 `tools-mcp`（Playwright/Burp MCP）作为工具参考；更新上游 diff。
- 不建议：把 `ctf-skills` 经典 Web 语料再蒸馏一遍；把 HackTricks/ctf-wiki/GPL/无许可内容批量搬入；在未验证前把外部来源直接标 E2。

## 6. Wave A 落地结果（2026-12-22）

6 张 Wave A 高难卡已按“原创方法综合 + 版本/适用性边界 + 检索/负例 + 许可记录”落地：

| 新卡（`ctf-web/references/`） | 主要来源 | 版本/适用性要点 | 证据 |
|---|---|---|---|
| `http-desync-http2-http3` | PortSwigger 2025、Armour、NoorQureshi | HTTP/1.1 上游/降级；V-H/H-V、CL.0/0.CL/Expect、H2 降级/H2 CONNECT；修复/缓解依厂商/配置 | E1/version-bound |
| `xs-leaks-browser-side-channels` | PortSwigger Top 10 2025、Armour | Chromium 连接池排序；ETag/431/history 链限 Node/Express/jshttp-etag 1.8.1 + Chromium；缓解/分区 | E1/version-bound |
| `framework-cache-poisoning-chains` | Next.js 2025 研究、PortSwigger、Armour | CVE-2024-46982：Next.js 13.5.1–14.2.9、Pages Router、非动态 SSR；App Router-only/Vercel 不受影响；修复 13.5.7/14.2.10+；CVE-2025-32421 修复 14.2.24/15.1.6 | E1/version-bound |
| `orm-query-leaks` | elttam 2025、Armour、NoorQureshi | Django/Prisma/Beego/EF-OData/Ransack/Sequelize；Harbor CVE-2025-30086 修复 2.14.0；Express 4/5 parser、cookie/JSON body、DB collation | E1/version-bound |
| `ssti-error-based-polyglot` | Successful Errors v1.1、SSTImap 1.3.1+（验证）、PortSwigger、Armour | Python/PHP/Java/Ruby/NodeJS/Elixir 与模板引擎；错误处理/debug/WAF/沙箱/版本；无单 CVE | E1/version-bound |
| `parser-differentials-unicode` | Armour、PortSwigger、Orange Tsai、NoorQureshi | Apache 9 CVE 修复于 httpd 2.4.60；Unicode 规范化（2025）；parser differentials（2025）；JSON interop 2021 仅背景 | E1/version-bound |

- 全库规模：**277 methods / 303 md / 212 injectable / 65 root**；`ctf-web` 37 injectable + 22 root；catalog 79，manifest 460。
- 私有 eval：**26 positive / 25 negative，0 误报**；检索正例/负例与版本边界（旧卡 top-1 不被新卡抢、SQLi/WAF/Next.js RSC/cache/SSTI/XSS 等 lookalike）通过。
- 版本管理：[WEB-VERSION-POLICY.md](WEB-VERSION-POLICY.md)（每张卡的版本窗口、受影响/修复/不适用条件、`review_after`、更新/退役流程）。
- 证据状态：6 张均为 E1/source-derived、`scope: [untested, version-bound]`；尚未本地同版本/真实单题复现，后续按 Wave A 验证清单升级 E2。
- 许可/署名：Armour Infosec（CC BY 4.0，已注明改编）、NoorQureshi/security-skills（MIT）；PortSwigger/zhero/elttam/Orange Tsai/Successful Errors 仅原创改写+引用；SSTImap（GPL-3.0）仅作验证工具、未复制代码；未引入 GPL/CC BY-NC/无许可原文。

## 7. Wave B 落地结果（2026-12-22）

6 张 Wave B 高难卡已落地（同样原创综合 + 版本/适用性边界 + 检索/负例 + 许可记录）：

| 新卡（`ctf-web/references/`） | 主要来源 | 版本/适用性要点 | 证据 |
|---|---|---|---|
| `oauth-saml-advanced-chains` | Armour、NoorQureshi、PortSwigger/RFC 9700 | Referrer 默认（Chrome 85+）；Cookie Tossing 需可控子域；SAML XSW CVE-2022-41912（crewjam/saml <0.4.9）、CVE-2025-25291（ruby-saml <1.12.4/<1.18.0）等以 advisory 为准 | E1/version-bound |
| `race-conditions-single-packet` | PortSwigger *Smashing the state machine* 2023、Armour、NoorQureshi | single-packet HTTP/2（20–30 final frames/MTU/Nagle）；HTTP/1.1 last-byte sync 噪声大；HTTP/3/边缘按实现；DB 锁/事务/幂等消除竞态 | E1/version-bound |
| `account-takeover-business-logic` | Armour、NoorQureshi | 重置 Host poisoning 需应用用头构造链接；MFA 需服务端未强制/绑定；OTP/邮箱/链接/业务规则实现特定；旧 PRNG/旧 Host 可能已修 | E1/version-bound |
| `dotnet-soap-deserialization` | Armour、NoorQureshi、PortSwigger Top 10 2025（SOAPwn） | SOAPwn：.NET Framework `System.Web.Services` + 可控 proxy/WSDL；微软未修；.NET Core/5+ 无该实现；Json.NET/TypeNameHandling/binder；.NET 5+ BinaryFormatter 移除但存在其它 gadget | E1/version-bound |
| `database-protocol-injection` | Armour、NoorQureshi、PortSwigger Research | PG wire 走私：Go pgx 4.18.2/5.5.4、Npgsql 修复版本等；MongoDB Rust 2.8.2；需数 GB 负载/仅隔离靶场；JDBC 属性 allowlist/驱动；Neo4j/APOC 配置 | E1/version-bound |
| `client-side-signing-webauthn` | NoorQureshi、Armour | 前端构建/混淆/WASM/JSVMP；WebAuthn attestation none + 算法/origin/rpId/challenge；direct/enterprise attestation/UV/resident key 可阻断；扩展 MV2/MV3 | E1/version-bound |

- 全库规模（Wave B 后）：**283 methods / 309 md / 218 injectable / 65 root**；`ctf-web` 43 injectable + 22 root；catalog 85，manifest 466。
- 私有 eval：**32 positive / 30 negative，0 误报**；目标检索新卡 top-1、既有 OAuth/auth/deser/SQLi/XSS lookalike 与跨域负例通过。
- 版本管理：[WEB-VERSION-POLICY.md](WEB-VERSION-POLICY.md) 已含 Wave B 版本窗口与复核触发。
- 许可/署名：Wave B 继续以 Armour（CC BY 4.0）/NoorQureshi（MIT）为主；SOAPwn/Smashing the state machine/DEF CON 32 DB wire 等公开研究仅原创改写+引用；未复制 GPL/CC BY-NC/无许可原文/代码。

## 8. Wave C 落地结果（2026-12-22）

4 张实时/云/供应链/扩展方向高难卡已落地：

| 新卡（`ctf-web/references/`） | 主要内容 | 版本/适用性要点 | 证据 |
|---|---|---|---|
| `websocket-realtime-protocols` | WebSocket 握手/CSWSH、逐消息授权、Socket.IO/STOMP/SSE、注入、代理/HTTP2-3 边界、实时状态 | 浏览器 SameSite/Origin、Socket.IO/STOMP/SSE 库、代理 Upgrade/HTTP2-3；版本/部署敏感 | E1/version-bound |
| `cloud-ssrf-internal-chains` | SSRF→AWS IMDSv1/v2、GCP/Azure 元数据、DNS rebinding/重定向/过滤绕过、Redis/Docker/K8s/etcd | IMDSv2/token/头、网络策略、客户端 scheme/重定向、内网服务认证/版本 | E1/version-bound |
| `dependency-confusion-ci-supply-chain` | 依赖混淆/typosquatting/namespace、CI 缓存/artifact/PR、构建环境/权限链；良性 marker/OOB | npm/PyPI/Maven/NuGet/RubyGems resolver、registry pinning/scoped、CI 平台配置/权限 | E1/version-bound |
| `browser-extension-reverse` | CRX3/XPI、MV2/MV3、权限面、service worker/content script、消息/nativeMessaging/externally_connectable、供应链 | 浏览器/扩展版本、MV2/MV3 API/CSP/权限、商店/签名/策略 | E1/version-bound |

- 全库规模（Wave C 后）：**287 methods / 313 md / 222 injectable / 65 root**；`ctf-web` **47 injectable + 22 root**；catalog 89，manifest 470。
- 私有 eval：**36 positive / 34 negative，0 误报**；目标检索新卡 top-1、SSRF-session/XSS/client-signing/CI-cache lookalike 与跨域负例通过。
- 版本/许可：NoorQureshi MIT、Armour CC BY 4.0、PortSwigger/OWASP 资料参考；未复制 GPL/CC BY-NC/无许可原文/代码。
- 证据状态：仍为 E1/source-derived、`untested/version-bound`。

后续：**Wave D / 验证**（B1–C 的本地/真实单题验证，E1→E2；收口版本/退役；高难卡实际流程与误配验证）；不再重复经典训练数据内容。逆向侧盘点见 [REVERSE-CAPABILITY-GAP.md](REVERSE-CAPABILITY-GAP.md)。

## 9. GCTF 2025 Web 实战验证与复盘（2026-12-23）

来源：`google/google-ctf`（Apache-2.0；commit `3aae686bc6fc976304c7d50b9c3b6b6ada3613a7`，`2025/quals`）。8 个 Web 源码实例已隔离；solutions/WP/真实 flag 不进题面实例；原始 clone 删除；机制提取后新增 7 张 `ctf-web/references` 卡（本地隔离、Python 类污染+Perl 符号表、JS safe/DevTools、XSSI/file、SCF salt 竞态、响应 charset、Java 自定义 `readObject`），详见 [WEB-VALIDATION-GCTF2025.md](WEB-VALIDATION-GCTF2025.md) 与 [WEB-CAPABILITY-GAP.md](WEB-CAPABILITY-GAP.md) §8。

- 本轮属于**源码/会话/WP 复盘补卡**，不复制 WP 原文、题目叙述、flag 或 payload；卡片为 E1/session-or-WP-derived；无题名、WP、flag、实例地址。
- 许可：challenge 与公开 WP 为 Apache-2.0；仅作机制对照与本地验证，卡片为原创综合；私有 `capability-sources/web/gctf2025-source-ledger.yaml` 记录来源/hash/commit。
- 重要工程教训：本地复现时若只隔离题面实例、不隔离 Web 进程，`static_folder`/任意文件读等会读到宿主 `/flag` 或私有 runtime，制造假解；加入 `web_lab_sandbox.sh` 与“捷径回归”流程，并先按部署源码确认 flag 路径（MYTHOS 为后端 cwd `./flag.txt`，不是 `/flag`）。
- 当前全库（第三轮复盘/输入生成器卡后）：314 methods / 340 md / 249 injectable / 65 root；catalog 126（canonical 69 / legacy 245；E2 10 / E1 59）；manifest 516；ctf-web 55 injectable + 22 root；正式 eval 133 正 / 116 负（117 卡）。

## 10. 2026-12-23 短板资料补强（Gap Sources）

针对 GCTF 2025 Web 评估暴露的短板（客户端 SCF/salt/PRNG 竞态、浏览器 CVE/XSSI/`file://`、Java 自定义 `readObject` + 离线构建），已新增 [WEB-GAP-SOURCES.md](WEB-GAP-SOURCES.md)：按许可分层整理官方 WP/公告/Bugzilla/白皮书/研究工具/浏览器归档与 Maven 构建可用性，并记录本地复现前置（SCF 主机/通配 HTTPS、Firefox 138.0.4、Chrome for Testing、CoreNLP Maven jar/models）、许可边界（CoreNLP GPLv3；无 license/CC BY-NC 仅参考）与关闭顺序。同步深化 `client-side-scf-salt-race`、`xssi-error-prototype-file`、`java-custom-readobject-gadget` 三张已有卡（补资料/版本边界/工具链/负对照），不新增题名/WP/flag，不复制外部代码。私有 pin/commit/可用性见 `capability-sources/web/gap-sources-2026-12-23.yaml`。

## 11. QWB 2026 Web WP 二次审计（2026-12-24）

来源：[ThanatosXingYu/qwb2026s10_writeups](https://github.com/ThanatosXingYu/qwb2026s10_writeups)（本地 `/root/src/qwb2026-wp-repo` @ `aa15e7b`；无显式 LICENSE，仅参考不复制）及交叉核对 [aihaiqi/helium-ctf](https://github.com/aihaiqi/helium-ctf)（license NOASSERTION）、[chizuru666/qwb2026-writeups](https://github.com/chizuru666/qwb2026-writeups)、[ruidexiaomi/qwb2026-ctf-writeups](https://github.com/ruidexiaomi/qwb2026-ctf-writeups)、[CTF-Archives/2026-qwbs10-quals](https://github.com/CTF-Archives/2026-qwbs10-quals)、[先知社区 93394](https://xz.aliyun.com/news/93394)、[CN-SEC 5548848](https://cn-sec.com/archives/5548848.html)（版权文章，仅参考）。8/9 Web 有公开 WP；Web1 BlindReview（12 队解出）未找到可靠公开 WP，不臆测。

- 既有 2026-12-18 WP pass（commit `2d8388b`）已将 8 道 Web 主链映射到 8 张卡；本轮二次审计新增跨题 `web-decoy-identification`（诱饵/假旗/空壳端点/staging 凭据/错误响应与副作用/载体权限/验收真值），把“绕过类别速查”补入 `waf-allowlist-differentials`，并给 `url-parse-ssrf`、`cloud-ssrf-internal-chains`、`gateway-session-boundary`、`web-auth-config-ci-cache`、`web-parser-trust-and-upload`、`php-unserialize-lifecycle`、`php-ssrf-session-pop`、`web-batch-trust-boundaries`、`web-proxy-internal-binary` 补具体形态；`ctf-web/SKILL.md` 路由行与 `ctf-supervisor` 规则 21 同步。
- 学习地图与逐题链/绕过/诱饵表见 [WEB-QWB2026-WP-ANALYSIS.md](WEB-QWB2026-WP-ANALYSIS.md)；私有来源/许可/覆盖与 BlindReview 缺口见 `capability-sources/web/qwb2026-wp-sources.yaml`。
- 当前全库（第三轮后）：314 methods / 340 md / 249 injectable / 65 root；catalog 126（E2 10 / E1 59）；manifest 516；`catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；`ctf-web` 55 injectable + 22 root；eval 133 正 / 116 负。

## 12. 知识库/评测对齐 Step 2（2026-12-24）

- 新增 24 张 canonical sidecar（`capability-sources/web/metadata/`，16 Web + 3 张 GCTF 高难蒸馏 + 5 张 QWB Pwn/Rev），`cdistill build --apply` 合并 catalog（89→113）与 manifest（496→508，补齐 12 张 QWB/迁移卡路径）；canonical 56 / legacy 256。
- `knowledge-catalog.json` 新增可选字段 `evidence_level`、`scope`、`verification`、`last_reviewed`、`review_after`、`status`；`knowledge.mjs` 校验并在 `search`/`read_reference` 投影；缺失字段表示 legacy/未复核。`cdistill` adapter/测试同步（capability-distillation commit `2d93db5`）。
- 正式 eval 扩至 **60 正 / 47 负**：Web 覆盖 48 张（32→48），另覆盖 Step 1/2 的 8 张 Pwn/Rev 卡；0 FP；`eval` 在旧 36/34 上无回归。
- 当前 `catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；Web 仅 `web-tools` 工具入口未入 catalog（低价值，留 legacy）。

## 13. 非 Web 域级评测 Step 3（2026-12-24）

- 在 `capability-sources/web/evals.yaml` 新增 Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain 域级正例与 confusable negatives（最终保留新增 65 正 / 60 负：Pwn 12/10、Rev 12/10、Crypto 12/10、Misc 11/9、Traffic 6/7、Android 6/7、Attack 6/7）；正式 eval 总计 **125 正 / 107 负**，0 FP，覆盖 111 张卡（Web 48 + 非 Web 63）。
- 首轮失败归因并修正 aliases：GC-managed-runtime、heap-FSOP、OLLVM、UPX/unpack、Android Manifest、format-string、kernel/kernel-bypass；均为旧卡 tags 稀疏而非 query 特判；`tests/method-library.mjs` 增加域级正/负检索守卫（随 CI）。
- 覆盖边界：无仓库 forensics 卡；无 iOS/Flutter/ARM64 专卡；Android 仅 4 卡；Crypto/Misc/Traffic/Android/Attack-chain 多数仍 legacy；评测是词法检索，不等于本地解题/平台验证。详见 [NONWEB-EVAL-2026-12-24.md](NONWEB-EVAL-2026-12-24.md)。
- 当前 `catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；`method-index` 312/338/247/65；catalog 113；manifest 508；`cdistill eval` 通过。

## 14. 关键机制验证 Step 4（2026-12-24）

- Sourceless 预期 CVE-2025-5263：Firefox 138.0.4 vs 139.0 严格 file 来源策略对照；138 getter 还原 fixture、onerror 仍 `Script error.`；139 无还原；本地 app/IndexedDB→`file://`→XSSI 完整链验证（临时 UTF-16LE 兼容合成目标，原目标恢复）；发现原合成目标因非法标识符码元 U+3234 仅 SyntaxError 的失败边界。
- Postviewer/SCF：真实 SCF HTTPS 不可达；Chrome 153 + host-resolver-rules + ignore-cert + 本地通配 HTTPS mock shim 加载成功（传输可行性 GO）；完整 shim 协议/PRNG/V8 匹配未做，完整复现暂缓。
- E2 更新：`xssi-error-prototype-file`、`charset-response-xss`、`java-custom-readobject-gadget` E1→E2；`client-side-scf-salt-race` 保持 E1；`web-class-pollution-flask-perl` 保持 E1（本地暂停）；firmware 补 R1 记录；trap/unicorn 补 R2 route-fixed 记录；catalog E2 9 / E1 47。
- 详见 [MECHANISM-VALIDATION-2026-12-24.md](MECHANISM-VALIDATION-2026-12-24.md)；当前 `catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`。

## 15. 领域广度与卡片治理 Step 5（2026-12-24）

- 领域探针：Forensics（profile 级 `ctf-forensics`；自制 ext4 删除文件只读恢复验证）；Traffic（本地 pcap 分诊，gQUIC/TLS/DNS/HTTP/ARP）；Android（本地 APK 静态分诊，native libs/exported activity/cleartext）；Pwn multiarch-2/Rev puzzlepuzzle/Rev-circo/rev-fluffy/iOS 的 go/no-go；详见 [STEP5-BREADTH-GOVERNANCE-2026-12-24.md](STEP5-BREADTH-GOVERNANCE-2026-12-24.md)。
- 卡片治理：8 张 >20KB 大卡白名单+CI 守卫（不新增超大）；2 张 125B 占位入口扩写；5 张实质卡补失败边界/负对照；工具/入口卡豁免；legacy 256 不变。
- 旧文档同步：REVERSE-CAPABILITY-GAP 计数（312/247、Rev+Android 67 卡/361.3KB）；WEB-CAPABILITY-GAP 历史快照标注；README 取证边界。
- 当前 `catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；计数不变（312/338/247/65、catalog 113、manifest 508、eval 125/107）；root 不转。

## 16. 游戏 RE 与 Pwn 深化 Phase A（2026-12-24）

- 游戏 RE：`nes-state-analysis`、`unity-runtime-fields`、`unity-scene-exploration`、`game-pwn` 扩写/边界补充并 canonical（E1）；MAME 0.264 headless iNES 载入探针；multiarch-2/puzzlepuzzle go/no-go。
- Pwn：8 张进 catalog（E1）：heap-fsop、qemu-device、browser-pwn、blind-oracle、tls-callback-psk、leak-finding、two-stage-service、game-pwn；5 张超大/含 WP 引用卡延后拆分/清理；Pwn catalog 35→43/67。
- 检索/评测：catalog 124（canonical 67 / legacy 245）；manifest 514；eval 129 正/112 负（115 唯一 expect，0 FP）；`catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；无平台验收。
- 详见 [GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md](GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md)。

## 17. 路线诱饵卡与监督闸门（2026-12-24，千千的咲 postmortem 后）

- 新增 `re-triage/ue-game-route-decoy`（E1/未本地复现）：UE5 移动游戏路线与路线级诱饵；可读资产/UI/贴图/基础设施成果 vs 目标载荷；p.bin/XtEA/WASM/VM/AES 路线归纳；15/30–45 分钟目标证据闸门；无题名/WP/flag/key/地址。
- 更新 `ctf-supervisor` 硬规则 22（路线级诱饵与目标证据闸门）与反模式、`ctf-mode` 监管职责、`pwn-exploit/decoy-triage`/`re-dynamic/verification-decoy-triage`/`re-triage/SKILL` 交叉链接；eval 增路线正例与 Web/内核混淆负例。
- 当前 313 methods / 339 md / 248 injectable / 65 root；catalog 125（E2 10 / E1 58）；manifest 515；eval 131/114（116 唯一 expect，0 FP）；`catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；root 不转；无平台验收。

## 18. 第三轮 UE5 native VM 复盘与输入生成器卡（2026-12-25）

- 第三轮（73min/315 calls；00:30 截止、00:32 取消；无 flag）：已通 p.bin→WASM、host/VM、3941 完成门槛、32B→0x30B→34B→FNV；缺 493 块表/后继/seed/四轮变换→3941 输入；16 格/按钮 identity 只属 UI 语义层；所有规律序列 FNV 失败；ES3.2 模拟器 blocked。
- 新增 `re-triage/ue-native-vm-input-generator`（E1）：L1–L5 分层、完成门槛≠最终校验、块表/后继/seed/可逆变换、20–30 分钟 L5 闸门、禁止盲枚举、复用产物、Ghidra/Unicorn 证据；不写题名/WP/flag/key/地址/序列。
- `ue-game-route-decoy`/`re-triage` 交叉链接；`ctf-supervisor` 规则 24 + 反模式、`ctf-mode` 输入生成器分层；私有 postmortem/ledger；第四轮测试与学习性续做按用户“测试先搁置”暂缓。
- 当前 `catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；314/340/249/65；catalog 126（E2 10/E1 59）；manifest 516；eval 133/116（117 唯一 expect，0 FP）；root 不转；无平台验收。

## 19. Skill 优化与 clean-room 审计自动化（2026-12-25）

- 设计文档：[SKILL-OPTIMIZATION-DESIGN-2026-12-25.md](SKILL-OPTIMIZATION-DESIGN-2026-12-25.md)。仅 skill 范围；微信/投递、E3、L1 根因、泛化新样本延期。
- `tools/cleanroom_audit.py`：工作区清单/symlink 越界、附件 SHA-256、session tool/call 的旧路径/泛扫/WP-web 扫描；跳过 policy 协调工具；self-test 10 fixtures；第五轮 0 违规、第三轮旧目录枚举命中；`tests/cleanroom-audit.mjs` 接入 `run.py`。
- `ctf-supervisor` 规则 25/反模式、`ctf-mode`、`ue-native-vm-input-generator` §9、`ue-game-route-decoy` §8；eval 135/117（117 唯一 expect，0 FP）；manifest 517；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；E2 本地/版本绑定不变，E3/L1/泛化仍延期。
- 2026-12-25 KDF 复盘卡后：315 methods / 341 md / 250 injectable / 65 root；catalog 127（canonical 70 / legacy 245；E2 12 / E1 58）；manifest 518；eval 136/118（118 唯一 expect，0 FP）；`ctf-web` 56 injectable + 22 root；`catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；新增 `signed-cookie-kdf-recovery`（E2/本地离线/version-bound）与 [复盘](SIGNED-COOKIE-KDF-POSTMORTEM-2026-12-25.md)；root 不转；无平台验收。
