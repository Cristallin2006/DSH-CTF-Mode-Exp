# Web 能力缺口与可注入化审计

审计日期：2026-12-22（B1–B4 转化同日落地）。对象：`ctf-web` 的方法卡可注入覆盖与检索召回；目标场景是**单题低人工/比赛 Agent 的单题求解**（一题一个 supervised 会话），不涉及多题自动化调度/benchmark runner。

本审计做两件事：**盘点 Web 不可注入缺口**、**设计 Web 评测查询集**；并按 B1–B4 批次落地了 16 张 injectable 卡（认证/会话、JWT/JWE、OAuth/SAML/CORS、SQL/NoSQL；SSTI、XXE/XML、LFI/路径穿越、GraphQL；客户端 XSS/CSP、缓存投毒/请求走私、Java/Python/.NET 反序列化、Node 原型链；语言代码执行、Web 多阶段链、CVE 模式、Web3；见 §2.1、§6）。原 Web 经典 root 内容已完成补齐与处置映射。

- 审计基线（B1 前）：`method-library/method-index.json`，`catalog_hash = a831dce330bd5f3d74e1726a6a4d3f506766871ff5c75cb15621452e9a71c770`（255 methods / 281 md / 190 injectable / 65 root）。
- B1–B4 后（2026-12-22）：271 methods / 297 md / **206 injectable** / 65 root；catalog 73；manifest 454；`catalog_hash = 345bcae03191ef6833101371bc9732e0450707552f6415ae84e17a267c3965ee`（method-index 哈希，含生成时间）。
- 转化收尾后（2026-12-22）：**301 methods / 327 md / 236 injectable / 65 root**；catalog 89；manifest 484；`catalog_hash = 5287e9d10b1824bbcd59198d19e7e12ea56bcc07ab560f58e795a3403e9ed456`；`ctf-web` 47 injectable + 22 root。见 [WEB-EXTERNAL-SOURCES.md](WEB-EXTERNAL-SOURCES.md)、[WEB-VERSION-POLICY.md](WEB-VERSION-POLICY.md)、[SKILL-WEIGHT.md](SKILL-WEIGHT.md)、[CONVERSION-CLOSURE.md](CONVERSION-CLOSURE.md) 与 [REVERSE-CAPABILITY-GAP.md](REVERSE-CAPABILITY-GAP.md)。
- GCTF 2025 Web 复盘后（2026-12-23）：**308 methods / 334 md / 243 injectable / 65 root**；catalog 89；manifest 492；`catalog_hash = 48a0bdaf09f87a4e6d2dd7c4df8d0a46cea22b4e629e1da1399117d4188ac459`；`ctf-web` **54 injectable + 22 root**；新增 7 张会话/WP 复盘卡（48,436 B）+ 本地隔离工具；见 [WEB-VALIDATION-GCTF2025.md](WEB-VALIDATION-GCTF2025.md)。
- Skill 优化/审计自动化后（2026-12-25）：全库 **314/340/249/65**；catalog **126**（canonical 69 / legacy 245；E2 11 / E1 58）；manifest **517**；eval **135/117**（117 唯一 expect，0 FP）；新增 clean-room 审计工具/测试与规则 25；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见设计文档。
- 第五轮 clean-room 后（2026-12-25）：全库 **314/340/249/65**；catalog **126**（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 516；eval **133/116**（117 唯一 expect，0 FP）；`ue-native-vm-input-generator` E2（学习性+clean-room 本地验证；无平台）；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 postmortem §8。
- 第四轮学习性本地验证后（2026-12-25）：全库 **314/340/249/65**；catalog **126**（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 516；eval **133/116**（117 唯一 expect，0 FP）；`ue-native-vm-input-generator` E2（学习性/重建本地验证，非 clean-room）；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`。
- 第三轮 UE VM 复盘/输入生成器卡后（2026-12-25）：全库 **314/340/249/65**；catalog **126**（canonical 69 / legacy 245；E2 10 / E1 59）；manifest 516；eval **133/116**（117 唯一 expect，0 FP）；`ctf-web` 55 injectable + 22 root 不变；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；新增 `ue-native-vm-input-generator`、supervisor 规则 24/`ctf-mode` 分层；详见 [RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md](RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md)。
- 路线诱饵/UE 路线卡后（2026-12-24）：全库 **313/339/248/65**；catalog **125**（canonical 68 / legacy 245；E2 10 / E1 58）；manifest 515；eval **131/114**（116 唯一 expect，0 FP）；`ctf-web` 55 injectable + 22 root 不变；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；新增 `ue-game-route-decoy` 与 supervisor/mode 路线闸门；详见 [GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md](GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md) §11。
- 游戏 RE/Pwn 深化 Phase A 后（2026-12-24）：全库 312/338/247/65；catalog **124**（canonical 67 / legacy 245；E2 10 / E1 57）；manifest 514；eval **129/112**；`ctf-web` 55 injectable + 22 root 不变；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md](GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md)。
- 领域广度/治理 Step 5 后（2026-12-24）：**312 methods / 338 md / 247 injectable / 65 root**；catalog 113（E2 9 / E1 47）；manifest 508；eval 125/107；`ctf-web` 55 injectable + 22 root（`web-tools` 工具入口仍 legacy）；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；本轮无新增 Web 卡；详见 [STEP5-BREADTH-GOVERNANCE-2026-12-24.md](STEP5-BREADTH-GOVERNANCE-2026-12-24.md)。
- 机制验证 Step 4 后（2026-12-24）：catalog 113；canonical 56 中带证据 56 条（**E2 9 / E1 47**）；`xssi-error-prototype-file`、`charset-response-xss`、`java-custom-readobject-gadget` 升级 E2（本地验证、版本绑定、无平台）；`client-side-scf-salt-race` 保持 E1（真实 SCF 不可达；Chrome 153 mock 传输可行；完整复现暂缓）；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [MECHANISM-VALIDATION-2026-12-24.md](MECHANISM-VALIDATION-2026-12-24.md)。
- 非 Web 域级评测 Step 3 后（2026-12-24）：**312 methods / 338 md / 247 injectable / 65 root**；catalog 113；canonical 56 / legacy 256；manifest 508；`catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；正式 eval **125 正 / 107 负**、0 FP，覆盖 111 张卡（Web 48 + 非 Web 63），覆盖 Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain 域级正负例；Web 侧无回归；详见 [NONWEB-EVAL-2026-12-24.md](NONWEB-EVAL-2026-12-24.md)。
- 知识库/评测对齐 Step 2 后（2026-12-24）：**312 methods / 338 md / 247 injectable / 65 root**；catalog **113**（56 条带 evidence/scope/verification/review；Web 54/55，仅 `web-tools` 工具入口留 legacy）；canonical 56 / legacy 256；manifest **508**；`catalog_hash = c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；`ctf-web` 55 injectable + 22 root；正式 eval **60 正例 / 47 负例**、0 FP，Web 正例覆盖 48 张卡；QWB Web 8 + GCTF 7 + decoy + local-lab 全部进入 catalog/eval；详见 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md)。
- 高难会话蒸馏 Step 1 后（2026-12-24）：**312 methods / 338 md / 247 injectable / 65 root**；catalog 89；manifest 496；`catalog_hash = d62ae3133cbf70ae84d2b81686daf3510359b132fd279b6ae958476418f95d5c`；`ctf-web` 仍 **55 injectable + 22 root**；新增 Pwn 1 张 + re-dynamic 2 张（webz/cgb/Asteroids 本地 run 蒸馏），Web 卡未变；详见 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md)。
- QWB 2026 Web WP 二次审计后（2026-12-24）：**309 methods / 335 md / 244 injectable / 65 root**；catalog 89；manifest 493；`catalog_hash = 310e577fff6048831d33858bda5e0c1c5428cf9dc421cc9691951c01788f2ff2`；`ctf-web` **55 injectable + 22 root**；新增跨题 `web-decoy-identification` 卡（诱饵/假旗/真值/错误响应时序），深化 10 张既有绕过/链路卡的 QWB 具体形态，并新增 QWB 2026 Web WP 学习地图 [WEB-QWB2026-WP-ANALYSIS.md](WEB-QWB2026-WP-ANALYSIS.md)；Web1 BlindReview 无公开 WP，未臆测。
- 可复现基线原始结果（top-5 / injectable / why_matched）保存在本地工作区；本文只保留结论与摘要。

## 1. 结论摘要

1. **Web 的问题不是“没有资料”，而是“经典资料大多不可注入”。** 审计时 `ctf-web` 只有 15 张 `references/*.md`（injectable）+ 22 张 root 级旧卡（non-injectable）；**B1–B4 已将 16 张经典 Web 专题卡转为 injectable**，现为 31 张 injectable + 22 张 root。`pwn-exploit` 为 66 张 injectable、0 张 root。`supervised` 的 `skill_plan` 只允许 `references/*.md`；root 旧卡现在只作案例/来源索引或工具卡，见 §6.1 处置表。
2. **现有 injectable 的强项集中在“新式/结构性”Web 题**：WAF/白名单解析差异、URL 解析 SSRF、PHP session/POP、多信任边界、反向代理内网、网关会话边界、鉴权配置/CI 缓存、Next.js RSC、Elixir/BEAM、登录受阻与差异诊断。
3. **缺口按优先级**：
   - **P0**：认证/会话/访问控制（含 JWT、OAuth/OIDC/SAML/CORS）、SQL 注入、SSTI、XXE/XML、客户端 XSS/CSP/缓存投毒/请求走私、LFI/路径穿越。
   - **P1**：GraphQL、Java/Python/.NET 反序列化、Node 原型链、语言特定代码/命令执行、Web 多阶段 OA/DB/内网链。
   - **P2**：Web CVE/指纹模式、Web3/区块链、root 高级技巧的精选迁移；`python-requests`、`quick-reference`、`pat-reference` 继续保留为 root 工具/索引。
4. **当前检索基线已经暴露错配**：18 个代表性查询中，SSTI 被 `pwn-exploit` 的 format/shell 卡吸走，客户端 XSS/缓存/走私被 `ia32-fmask-flag-smuggling` / pipe 卡吸走，多阶段 Web 被 `pwn-exploit/multi-stage-local` 吸走；SQLi、XXE、JWT、OAuth、GraphQL、原型链、LFI 的 top-1 多为 non-injectable root 卡或无关卡。
5. **历史评测只作方向参考**：公开记录中有一轮基础 Web 18/18 全对；另一些记录/复盘中，复杂认证/会话伪造、框架入口/异常 500/502、OA/DB 多阶段链出现失分或部分分。记录口径不一致且仓库没有可独立复现的完整评测材料，不能据此断言“Web 全面弱”；更准确的是：**基础 Web 不弱，复杂/有状态/多阶段 Web 链和可注入资料供给是短板**。

## 2. 当前库存

### 2.1 可注入（`references/*.md`，31 张，含 B1–B4 新增 16 张）

> 历史快照：以下 §2.1/§2.2 为 B1–B4 / Wave 前基线；当前 `ctf-web` 为 **55 injectable + 22 root**，catalog 113（Web 54/55；`web-tools` 工具入口留 legacy），详见顶部 Step 5 条目与 [SKILL-WEIGHT.md](SKILL-WEIGHT.md)。

| 参考卡 | 大小 | 主要覆盖 |
|---|---:|---|
| `auth-access-control.md`（B1） | 10.5 KB | 认证/会话/Cookie/IDOR、Host/中间件/路径绕过、NoSQL/OTP/客户端门禁 |
| `auth-jwt.md`（B1） | 9.1 KB | JWT/JWE、alg none/混淆、弱密钥、JWK/JKU/KID、claims 重放 |
| `auth-oauth-saml.md`（B1） | 10.2 KB | OAuth/OIDC/SAML/CORS、redirect_uri/state、断言签名、长度扩展/参数覆盖 |
| `sql-injection.md`（B1） | 10.6 KB | SQL/NoSQL 注入、盲注/二阶、DB 方言、WAF/解析差异、oracle 验证 |
| `ssti-template-injection.md`（B2） | 7.9 KB | SSTI 引擎识别/上下文、对象/过滤器/沙箱、文件/命令/盲链与边界 |
| `xxe-xml.md`（B2） | 7.4 KB | XXE 直接/OOB/外部 DTD/XInclude/SVG-Office/SOAP/XML 注入与解析器边界 |
| `file-inclusion-path-traversal.md`（B2） | 7.8 KB | LFI/读写/路径穿越、php://filter、日志/session/上传、ZIP/PHAR、Nginx alias |
| `graphql.md`（B2） | 6.9 KB | GraphQL 端点/内省、字段/对象授权、批量/限流、resolver 注入/SSRF/文件 |
| `client-side-xss-csp.md`（B3） | 6.8 KB | XSS 上下文/净化器/CSP/CSPT/DOM clobbering/admin bot/XS-Leak |
| `cache-poisoning-request-smuggling.md`（B3） | 7.3 KB | 缓存投毒/欺骗、CL/TE/H2/H3 走私、响应拆分、解析器差分 |
| `deserialization-java-python-dotnet.md`（B3） | 7.2 KB | Java 原生/XMLDecoder、Python pickle、.NET 类型绑定与 gadget 验证 |
| `node-prototype-pollution.md`（B3） | 6.0 KB | 原型链污染源、options/模板/子进程 gadget、Node VM 逃逸 |
| `code-exec-language-specific.md`（B4） | 6.9 KB | Ruby/Perl/LaTeX/PHP/JS/Python/Lisp/Prolog 执行与 CLI 参数注入 |
| `web-multistage-auth-chain.md`（B4） | 6.5 KB | Web→OA/DB/内网/CI 多阶段、身份/SSRF/配置链、多 flag/部分分 |
| `web-cve-patterns.md`（B4） | 6.2 KB | 指纹→CVE→条件→最小验证；中间件/解析/文件/反序列化等模式 |
| `web3-blockchain.md`（B4） | 6.0 KB | 代理/EIP-1967、ABI/calldata、codehash、资金/证明、链上验证 |
| `core-observations.md` | 2.1 KB | HTTP 观察、身份与因果边界 |
| `differential-diagnostics.md` | 3.9 KB | 会话/框架入口/多服务差异诊断、500/异常观察 |
| `login-evidence.md` | 4.1 KB | 登录受阻、有限候选、成功判据 |
| `tools.md` | 0.2 KB | 工具入口 |
| `waf-allowlist-differentials.md` | 8.8 KB | WAF/过滤器/白名单解析差异 |
| `url-parse-ssrf.md` | 7.4 KB | URL 解析差异与 SSRF |
| `php-ssrf-session-pop.md` | 5.5 KB | SSRF→PHP Session 对象注入链 |
| `php-unserialize-lifecycle.md` | 6.5 KB | PHP 不可信反序列化/对象生命周期 |
| `web-parser-trust-and-upload.md` | 8.5 KB | 解析一致性、上传与多层信任边界 |
| `web-auth-config-ci-cache.md` | 6.3 KB | 鉴权/动态配置/CI 缓存信任链 |
| `web-batch-trust-boundaries.md` | 9.9 KB | 批量执行器错位到高权限服务 |
| `gateway-session-boundary.md` | 7.8 KB | 多层网关解析一致性与权限边界 |
| `web-proxy-internal-binary.md` | 5.0 KB | 反向代理审计内网二进制服务 |
| `nextjs-rsc.md` | 3.1 KB | Next.js/RSC 版本、解析链与观察 |
| `elixir-beam-web.md` | 3.3 KB | Elixir/BEAM 入口、权限与制品证据 |

### 2.2 root 级旧卡（non-injectable，22 张，约 450 KB）

| root 文件 | 大小 | 内容线索 | 处置建议 | 目标（批次） |
|---|---:|---|---|---|
| `auth-and-access.md` | 35.5 KB | 认证/访问控制、NoSQL、Cookie、Host header、客户端门禁 | B1 已迁移为 injectable；root 保留历史案例/待清理 | 已落地 `references/auth-access-control`（B1） |
| `auth-and-access-2.md` | 5.2 KB | 哈希桶碰撞、同形用户名、SRP、AQL | 稀有技巧留 root 案例（待评估并入） | 部分并入（B1） |
| `auth-jwt.md` | 9.0 KB | alg none/confusion、弱密钥、JWK/JKU/KID | B1 已迁移为 injectable；root 保留案例/待清理 | 已落地 `references/auth-jwt`（B1） |
| `auth-infra.md` | 14.4 KB | OAuth/OIDC、CORS、SAML、IdP、CI 凭证 | B1 已迁移为 injectable；root 保留案例/待清理 | 已落地 `references/auth-oauth-saml`（B1） |
| `sql-injection.md` | 38.7 KB | 盲注、二阶、编码绕过、DB 特性、SQLi→SSTI | B1 已迁移为 injectable；root 保留案例/待清理 | 已落地 `references/sql-injection`（B1） |
| `server-side.md` | 30.4 KB | PHP 类型 juggling、LFI/php://filter、SSTI、SSRF、SQLi | B2 已拆出 SSTI、LFI/路径穿越；SSRF/SQLi 链到现有卡；root 保留 PHP 特性/待清理 | 已落地 `references/ssti-template-injection`、`references/file-inclusion-path-traversal`（B2） |
| `server-side-2.md` | 15.9 KB | XXE/XML、PHP 特性、命令注入、GraphQL | B2 已拆出 XXE、GraphQL；命令注入留 root（待 code-exec）；PHP 特性待整理 | 已落地 `references/xxe-xml`、`references/graphql`（B2） |
| `client-side.md` | 22.1 KB | XSS、CSP/净化绕过、CSPT、缓存投毒、DOM | B3 已拆出客户端与缓存/走私卡；root 保留案例/稀有技巧 | 已落地 `references/client-side-xss-csp`、`references/cache-poisoning-request-smuggling`（B3） |
| `client-side-advanced.md` | 37.9 KB | Unicode/字体/CSP/缓存投毒/postMessage/客户端 HMAC | B3 已精选高价值技术；其余留 root 案例 | 已并入上述 client/cache 卡（B3） |
| `server-side-deser.md` | 22.4 KB | Java ysoserial、pickle、XMLDecoder、.NET、PHP、race | B3 已迁移 Java/Python/.NET；PHP 链现有 PHP 卡；race/SoapClient 留 root | 已落地 `references/deserialization-java-python-dotnet`（B3） |
| `node-and-prototype.md` | 6.8 KB | 原型链污染、库 gadget、Node VM 逃逸 | B3 已迁移为 injectable；root 保留案例 | 已落地 `references/node-prototype-pollution`（B3） |
| `server-side-exec.md` | 22.0 KB | Ruby/Perl/LaTeX/eval/preg_replace 等语言执行 | B4 已精选语言特定代码执行；format→shell 链到 PWN 卡 | 已落地 `references/code-exec-language-specific`（B4） |
| `server-side-exec-2.md` | 39.5 KB | SQLi 变形、bash/CLI、pickle/Java 重复内容 | B4 已抽入语言/CLI 卡片；其余重复内容留 root | 部分并入 B4 |
| `server-side-advanced.md` | 16.2 KB | 路径穿越、Go rune、Zip 链接、ExifTool、/dev/fd | 路径/上传技巧部分并入 LFI/`web-parser-trust-and-upload`；其余留 root | B2 部分并入，其余待整理 |
| `server-side-advanced-2.md` | 26.3 KB | SSRF→Docker、XML 反序列化、path/HQL、SQLite | 按主题抽取到 SSRF/deser/LFI/DB 卡；不整篇迁移 | 部分并入 B2–B4，其余留 root |
| `server-side-advanced-3.md` | 7.1 KB | 多斜杠解析、gopher、CRLF、XSLT 随机 | 按解析/SSRF 抽入现有 `url-parse-ssrf`/`gateway-session-boundary` 或 SSTI 卡 | B2 部分并入，其余待整理 |
| `server-side-advanced-4.md` | 22.3 KB | WeasyPrint/SSRF、Mongo 正则、模板、ZIP webshell、basename/wget | 模板/路径/SSRF 按主题抽取；其余留 root | B2 部分并入（Pongo2/模板/路径），其余留 root |
| `cves.md` | 16.3 KB | Next.js/Uvicorn/urllib/Chrome/Puppeteer 等案例 | B4 已提炼“指纹→条件→验证”模式；案例清单留 root | 已落地 `references/web-cve-patterns`（B4） |
| `web3.md` | 15.9 KB | 代理模式、ABI、Solidity 编码、链上利用 | B4 已迁移为 injectable；root 保留案例 | 已落地 `references/web3-blockchain`（B4） |
| `python-requests.md` | 20.9 KB | 请求/Intruder/并发/编码工具链 | 保留 root 工具卡；必要时精简工具片段进 `references/tools` | root（P2） |
| `quick-reference.md` | 13.0 KB | Web 快速检查清单 | 保留 root 发现入口 | root |
| `pat-reference.md` | 13.0 KB | 外部 PayloadsAllTheThings 索引 | 保留 root 索引，不注入外部原文 | root |

> root 旧卡里含大量历史题名、赛事名、URL 和案例叙述。**迁移不是复制粘贴**：新 injectable 卡必须按 `capability-distillation` 的隐私/泛化标准重写（无题名/WP/flag/具体地址；来源只进私有 ledger；失败边界与反例保留）。root 旧卡可继续作为案例/工具索引，但 SKILL 的决策表已标明 injectable 与 root 案例/工具索引；迁移后的 root 文件只作来源/案例保留。

## 3. 建议新增的 injectable Web 方法卡

按“触发/决策边界”拆卡，避免一张大卡覆盖多个不相关主题；单卡目标 8–15 KB，保证 2–3 张卡能放进当前 128 KiB specialist 上限。

| 目标 ID（`ctf-web/references/`） | 标题方向 | 来源 root | 优先级/批次 | 备注 |
|---|---|---|---|---|
| `auth-access-control` | 认证/会话/访问控制与绕过 | auth-and-access(+2) | P0 / B1 | 覆盖 Cookie/session、Host header、NoSQL、时序/签名、客户端门禁；失败边界“响应改变≠授权成功” |
| `auth-jwt` | JWT/JWE 算法与头部攻击 | auth-jwt | P0 / B1 | 与 OAuth/SAML 分开；算法混淆、none、弱密钥、JWK/JKU/KID；验证服务端实际校验点 |
| `auth-oauth-saml` | OAuth/OIDC/SAML/CORS/IdP 信任边界 | auth-infra | P0 / B1 | 重定向/state、签名/断言、CORS、IdP 与 CI 凭证边界；链到 `web-auth-config-ci-cache` |
| `sql-injection` | SQL 注入盲注/二阶/DB 特性 | sql-injection、server-side | P0 / B1 | 与 `waf-allowlist-differentials` 互链；强调参数化基线、回显/时间/布尔 oracle、DB 方言差异 |
| `ssti-template-injection` | 模板注入与沙箱逃逸 | server-side、advanced-4 | P0 / B2 | 按模板引擎分派；与 PWN `format-shell-quote-injection` 区分（模板表达式 vs 格式串/引号上下文） |
| `xxe-xml` | XXE/XML 注入与文件/SSRF 扩展 | server-side-2、advanced-2 | P0 / B2 | 覆盖直接/盲 XXE、XInclude、DTD/外部实体、XML 解析差异；与反序列化区分 |
| `file-inclusion-path-traversal` | LFI/路径穿越/php://filter | server-side、advanced* | P0 / B2 | 单独决策边界；编码/后缀/路径规范化；与 `web-parser-trust-and-upload` 互链 |
| `client-side-xss-csp` | XSS/CSP/净化/客户端逻辑 | client-side | P0 / B3 | 含 DOM/XSS、CSP 绕过、客户端门禁、postMessage；验证浏览器执行条件 |
| `cache-poisoning-request-smuggling` | 缓存投毒/请求走私/解析差异 | client-side、advanced | P1 / B3 | 含 CL/TE、缓存键、解析器差异；与 `gateway-session-boundary`/`waf-allowlist-differentials` 区分 |
| `graphql` | GraphQL 内省/注入/权限 | server-side-2 | P1 / B2 | 内省、字段/参数注入、批量/别名、权限绕过；失败边界：仅版本/内省不证明可利用 |
| `deserialization-java-python-dotnet` | Java/Python/.NET 反序列化 | server-side-deser | P1 / B3 | PHP 链到现有两张 PHP 卡；覆盖 gadget 条件、XMLDecoder、TypeNameHandling、pickle 限制 |
| `node-prototype-pollution` | Node 原型链污染与 VM 逃逸 | node-and-prototype | P1 / B3 | 污染源→gadget→可达 sink；与 SSTI/代码执行互链；验证运行时/依赖版本 |
| `code-exec-language-specific` | 语言特定代码/命令执行 | server-side-exec(+2)、server-side-2 | P1 / B4 | Ruby/Perl/LaTeX/eval/CLI 参数注入；通用 format→shell 链到 PWN 卡；避免与 SSTI 重复 |
| `web-multistage-auth-chain` | Web 多阶段认证/OA/DB/内网链 | web-batch、auth-config、attack-chain | P1 / B4 | 面向有状态、多服务/多权限链；与 `ctf-attack-chain` 分工：Web 入口与状态机在本卡，内网横向/主机权限在 attack-chain |
| `web-cve-patterns` | 指纹→CVE→条件→验证模式 | cves | P2 / B4 | 只保留可迁移模式；具体 CVE 案例/版本清单留 root 或私有；不把“版本号”当结论 |
| `web3-blockchain` | Web3/链上利用 | web3 | P2 / B4 | 可选；按实际需求决定是否注入 |

**B1 已落地（2026-12-22）**：`ctf-web/references/auth-access-control`、`ctf-web/references/auth-jwt`、`ctf-web/references/auth-oauth-saml`、`ctf-web/references/sql-injection`。target id 仍为 `ctf-web/references/...`；知识目录短 id 分别为 `web-auth-access-control`、`web-auth-jwt`、`web-auth-oauth-saml`、`web-sql-injection`（避免与 root 旧卡同名冲突）。四张卡证据等级仍为 E1/source-derived、scope `[untested, version-bound]`，尚未逐项做单题实战复现。

**B2 已落地（2026-12-22）**：`ctf-web/references/ssti-template-injection`、`ctf-web/references/xxe-xml`、`ctf-web/references/file-inclusion-path-traversal`、`ctf-web/references/graphql`；知识目录短 id 为 `web-ssti-template-injection`、`web-xxe-xml`、`web-file-inclusion-path-traversal`、`web-graphql`。同样为 E1/source-derived、scope `[untested, version-bound]`，待单题实战验证。

**B3 已落地（2026-12-22）**：`ctf-web/references/client-side-xss-csp`、`ctf-web/references/cache-poisoning-request-smuggling`、`ctf-web/references/deserialization-java-python-dotnet`、`ctf-web/references/node-prototype-pollution`；知识目录短 id 为 `web-client-side-xss-csp`、`web-cache-poisoning-request-smuggling`、`web-deserialization-java-python-dotnet`、`web-node-prototype-pollution`。

**B4 已落地（2026-12-22）**：`ctf-web/references/code-exec-language-specific`、`ctf-web/references/web-multistage-auth-chain`、`ctf-web/references/web-cve-patterns`、`ctf-web/references/web3-blockchain`；知识目录短 id 为 `web-code-exec-language-specific`、`web-multistage-auth-chain`、`web-cve-patterns`、`web-web3-blockchain`。B3–B4 同样为 E1/source-derived、scope `[untested, version-bound]`，待单题实战验证。

不新增/不迁移：`python-requests`（root 工具）、`quick-reference`（root 索引）、`pat-reference`（外部索引）、`field-notes`（case library），以及 `server-side-advanced*`/`server-side-exec-2` 中大量重复或高度个案化的内容。

## 4. 当前检索基线（节选）

查询方法：`searchMethods({observations, limit: 5})`，只看 top-1（以及关键的 root 卡排名）。下表为**审计时（B1 前）**基线；完整 18 组结果见私有基线记录。B1 后复测见 §4.1。

| 主题 | 当前 top-1 | injectable | 判断 |
|---|---|---|---|
| SQL 注入 盲注 二阶 WAF 绕过 | `ctf-web/references/waf-allowlist-differentials` | true | **错配/不完整**；root `ctf-web/sql-injection` 仅 #4 |
| SSTI 模板注入 | `pwn-exploit/references/format-shell-quote-injection` | true | **错配**；root `ctf-web/server-side` 仅 #5 |
| XXE/XML | `ctf-web/server-side-2` | **false** | **root-only 缺口**；injectable top 是 PWN libxml2 卡 |
| JWT | `ctf-web/auth-jwt` | **false** | **root-only 缺口** |
| OAuth/OIDC/SAML/CORS | `ctf-web/auth-infra` | **false** | **root-only 缺口** |
| GraphQL | `ctf-web/server-side-2` | **false** | **root-only 缺口** |
| Node 原型链污染/VM 逃逸 | `pwn-exploit/references/qemu-device` | true | **错配**；root `ctf-web/node-and-prototype` #3 |
| 客户端 XSS/缓存/请求走私 | `pwn-exploit/references/ia32-fmask-flag-smuggling` | true | **错配**；无 injectable client-side 卡 |
| 多阶段 Web/OA/DB/内网 | `pwn-exploit/references/multi-stage-local` | true | **错配/不完整**；Web 链卡排名靠后 |
| LFI/路径穿越 | `ctf-web/references/php-ssrf-session-pop` | true | **不完整**（靠 PHP 卡偶然命中） |
| Java/Python/.NET 反序列化 | `ctf-web/references/php-unserialize-lifecycle` | true | **部分**；只有 PHP，缺 Java/pickle/.NET |
| 文件上传/解析边界 | `ctf-web/references/web-parser-trust-and-upload` | true | 通过（保持） |
| Next.js RSC/框架入口 | `ctf-web/references/nextjs-rsc` | true | 通过（保持） |
| 登录受阻/会话响应差异 | `ctf-web/references/login-evidence` | true | 通过（保持） |
| 框架/会话异常诊断 | `ctf-web/references/differential-diagnostics`（#2 左右） | true | 部分通过；缺少框架/解码入口专题卡 |
| WAF 白名单/解析差异 | `ctf-web/references/waf-allowlist-differentials` | true | 通过（保持） |
| SSRF 内网/URL/会话链 | `php-ssrf-session-pop` / `url-parse-ssrf` / `web-proxy-internal-binary` | true | 通过（现有强项） |
| 命令/模板注入 | `pwn-exploit/references/format-shell-quote-injection` | true | 部分（跨域卡可用，但缺 Web 语言/模板卡；易与 SSTI 混淆） |

### 4.1 B1–B4 落地后复测

在 B1–B4 十六张卡 + sidecar/eval/catalog/manifest/测试落地后，用目标 `searchMethods` 复测：

| 查询方向 | B1 后 top-1 | 结果 |
|---|---|---|
| SQL/NoSQL 注入（盲注、二阶、方言） | `ctf-web/references/sql-injection` | 命中新 injectable 卡；WAF 查询仍归 WAF 卡 |
| JWT/JWE 算法/头部/claims | `ctf-web/references/auth-jwt` | 命中新卡；OAuth 查询不抢 top-1 |
| OAuth/OIDC/SAML/CORS/SSO | `ctf-web/references/auth-oauth-saml` | 命中新卡；JWT/auth-access 不抢 top-1 |
| 认证绕过/会话/IDOR/Host header | `ctf-web/references/auth-access-control` | 命中新卡；SQLi/JWT/OAuth 不抢 top-1 |
| SSTI 模板注入 | `ctf-web/references/ssti-template-injection` | 命中新卡；格式串/shell 查询仍归 PWN format-shell |
| XXE/XML | `ctf-web/references/xxe-xml` | 命中新卡；SAML 查询 top-2 不出现 XXE |
| LFI/路径穿越 | `ctf-web/references/file-inclusion-path-traversal` | 命中新卡；PHP 反序列化查询仍归 PHP 生命周期卡 |
| GraphQL 内省/注入 | `ctf-web/references/graphql` | 命中新卡；SQLi 查询不出现 GraphQL |
| 客户端 XSS/CSP/admin bot | `ctf-web/references/client-side-xss-csp` | 命中新卡 |
| 缓存投毒/请求走私/CL.TE | `ctf-web/references/cache-poisoning-request-smuggling` | 命中新卡；PWN FMASK/pipe 不抢 top-1 |
| Java/Python/.NET 反序列化 | `ctf-web/references/deserialization-java-python-dotnet` | 命中新卡；PHP 反序列化查询仍归 PHP 生命周期卡 |
| Node 原型链/VM 逃逸 | `ctf-web/references/node-prototype-pollution` | 命中新卡；QEMU 查询仍归 PWN QEMU 卡 |
| 语言代码执行/命令注入 | `ctf-web/references/code-exec-language-specific` | 命中新卡；格式串/shell 查询仍归 PWN format-shell |
| Web 多阶段/OA/DB/内网 | `ctf-web/references/web-multistage-auth-chain` | 命中新卡；二进制多阶段本地实验仍归 PWN multi-stage |
| Web 指纹/CVE 条件 | `ctf-web/references/web-cve-patterns` | 命中新卡；Next.js RSC 查询仍归 `nextjs-rsc` |
| Web3/合约/代理/ABI | `ctf-web/references/web3-blockchain` | 命中新卡；反代内网查询仍归 `web-proxy-internal-binary` |
| Windows 内核等跨域查询 | PWN 内核卡 | top-3 不含 Web B1–B4 卡 |

验证：私有 `evals.yaml` 20 positive 全命中、19 negative 0 误报；`node --test tests/method-library.mjs tests/knowledge-library.mjs` 通过（含 271 methods / 297 md / 206 injectable 计数、Web B1–B4 正例与 WAF/SQLi/OAuth/auth-access/SAML/PHP-deser/format-shell/QEMU/multistage/Next.js/proxy/跨域负例）；`python3 tests/run.py` 24 组通过；cdistill lint 0 errors（仅 255 legacy 提示）。十六张卡仍为 E1/source-derived，检索命中不等于实战题目已验证。

## 5. 评测查询设计

机器可读草案：[web-eval-design.yaml](web-eval-design.yaml)。分两层：

1. **回归层（现有 injectable）**：WAF、URL 解析 SSRF、PHP session/POP、上传/解析边界、网关会话、代理内网、批量跨边界、鉴权配置/CI 缓存、登录受阻、Next.js RSC、Elixir/BEAM、差异诊断——要求迁移后 top-1 不退化。
2. **补缺层（已新增 injectable）**：SQLi、SSTI、XXE、GraphQL、LFI、JWT、OAuth/SAML、auth-access、Java/Python/.NET 反序列化、client-side XSS/CSP、cache/request-smuggling、Node 原型链、多阶段 Web 链、语言代码执行、CVE 模式、Web3——要求 top-1 命中新卡且 `injectable: true`，root 旧卡或 PWN 错配卡不得占据 top-1。

B1–B4 的 16 张卡与对应正/负例已接入 `tests/method-library.mjs`；`web-eval-design.yaml` 保留 B1 前基线与设计，`implementation` 段记录 B1–B4 落地状态。B1–B4 之外的新增主题（如更多语言/框架/云原生/浏览器链）属于下一阶段外部来源蒸馏范围。

### 5.1 正例设计原则

- 查询用**可观察症状/技术对象**（如“JWT alg none/算法混淆”“盲注布尔/时间 oracle”“XXE 外部实体文件读取”“多阶段 OA/DB 内网链”），不写题名、固定 payload、flag 或实例地址。
- 每个主题至少 1 条英文/技术词、1 条中文症状词；与现有强项卡重合时，显式检查是否仍应命中现有卡（例如 SSRF→PHP session 归 `php-ssrf-session-pop`，URL 解析差异归 `url-parse-ssrf`）。
- 新卡完成后，每个新卡至少配套 1 条 **confusable negative**：让“看起来相近但决策边界不同”的查询不能误命中它。

### 5.2 关键 confusable negatives

| 干扰查询方向 | 期望 | 不应命中 |
|---|---|---|
| WAF/白名单 401/403 解析差异 | `waf-allowlist-differentials` | 新 `sql-injection`、`auth-*` 抢 top-1 |
| JWT 算法/头部攻击 | 新 `auth-jwt` | `auth-oauth-saml` / 普通 auth-access 抢 top-1 |
| OAuth/OIDC/SAML/CORS | 新 `auth-oauth-saml` | `auth-jwt` 抢 top-1 |
| SSRF URL 解析差异 | `url-parse-ssrf` | 通用/多阶段卡抢 top-1 |
| SSRF→PHP Session 对象注入 | `php-ssrf-session-pop` | 新通用 `sql-injection`/`auth-*` |
| PHP 反序列化/对象生命周期 | `php-unserialize-lifecycle` / `php-ssrf-session-pop` | 新 Java/Python/.NET 反序列化卡抢 top-1 |
| 请求走私/缓存投毒 | 新 `cache-poisoning-request-smuggling` | PWN FMASK/pipe-cache 卡抢 top-1 |
| 二进制多阶段本地实验 | `pwn-exploit/multi-stage-local` | 新 Web 多阶段卡抢 top-1 |
| Windows 内核/TCG/RISC-V/密码学 | 对应非 Web 卡 | 任何 Web 卡进入 top-3 |

### 5.3 验收标准（每批迁移后）

- 回归层：原有 12+ 个 injectable 正例 top-1 不退化；无 root-only 卡顶替。
- 补缺层：每个新增卡至少 1 条正例 top-1 命中该卡且 `injectable: true`；对应 root 旧卡不得高于新卡。
- 干扰层：confusable negatives 0 误报（forbid 卡不出现于 top-3）；跨域 negatives 不受影响。
- 结构：每张新卡有 sidecar（signals/anti-signals/aliases/tags/preconditions/failure_boundaries/counterexamples/source_refs）、eval 正负例、catalog/manifest/alias 更新；单卡 6–15 KB；无题名/WP/flag/绝对地址；链接全部可达。
- 测试：`tests/method-library.mjs` / `tests/knowledge-library.mjs` 的 Web queries + negatives 通过；`tests/run.py` 通过；`cdistill lint/eval`（如使用 adapter）通过。
- 过程：每批独立 review（证据/泛化/隐私/检索），不把 root 旧卡的题名/案例叙述直接带入公共卡。

## 6. 迁移批次建议

- **B1（P0，认证 + SQLi，已完成）**：`auth-access-control`、`auth-jwt`、`auth-oauth-saml`、`sql-injection` 已转为 injectable；sidecar/alias/eval/负例/SKILL/README/catalog/manifest/测试已落地。四张卡保留 E1/source-derived，待单题实战验证。
- **B2（P0/P1，服务端解析与注入，已完成）**：`ssti-template-injection`、`xxe-xml`、`file-inclusion-path-traversal`、`graphql` 已转为 injectable；与现有 SSRF/parser 卡分工，检索/负例通过；待实战验证。
- **B3（P0/P1，客户端/反序列化/原型链，已完成）**：`client-side-xss-csp`、`cache-poisoning-request-smuggling`、`deserialization-java-python-dotnet`、`node-prototype-pollution` 已转为 injectable；检索/负例通过；待实战验证。
- **B4（P1/P2，高阶与收尾，已完成）**：`code-exec-language-specific`、`web-multistage-auth-chain`、`web-cve-patterns`、`web3-blockchain` 已转为 injectable；root 处置见 §6.1。

每批完成后：更新 `ctf-web/SKILL.md` 决策表（标清 injectable 与 root 旧卡）、`docs/WEB-CAPABILITY-GAP.md` 状态列、基线与评测结果；仍按单题低人工/比赛 Agent 的单题会话使用，不引入多题自动化调度。

### 6.1 root 旧卡收尾与处置

22 张原 root 旧卡保留在仓库作案例/来源索引（不删除、不注入），处置如下：

| root 卡 | 处置 | 对应 injectable / 保留用途 |
|---|---|---|
| `auth-and-access.md`、`auth-and-access-2.md` | B1 迁移；稀有技巧留案例 | `auth-access-control` |
| `auth-jwt.md`、`auth-infra.md`、`sql-injection.md` | B1 迁移；案例留 root | `auth-jwt`、`auth-oauth-saml`、`sql-injection` |
| `server-side.md`、`server-side-2.md` | B1/B2/B4 抽取；剩余语言特性/案例留 root | `sql-injection`、`ssti-template-injection`、`file-inclusion-path-traversal`、`xxe-xml`、`graphql`、`code-exec-language-specific` |
| `client-side.md`、`client-side-advanced.md` | B3 抽取；稀有客户端技巧/案例留 root | `client-side-xss-csp`、`cache-poisoning-request-smuggling` |
| `server-side-deser.md`、`node-and-prototype.md` | B3 迁移；PHP 既有卡 | `deserialization-java-python-dotnet`、`node-prototype-pollution`、PHP 卡 |
| `server-side-exec.md`、`server-side-exec-2.md` | B4 抽取语言/CLI 执行；重复/旧案例留 root | `code-exec-language-specific` |
| `server-side-advanced*.md`（4 张） | 高价值技巧部分并入 B2–B4；剩余案例/工具留 root | 既有 SSRF/parser/upload/LFI/SSTI/deser 卡 + 待外部来源补充 |
| `cves.md`、`web3.md` | B4 抽取模式/方法；案例留 root | `web-cve-patterns`、`web3-blockchain` |
| `python-requests.md`、`quick-reference.md`、`pat-reference.md` | 继续保留 root（工具/速查/外部索引，不注入） | 按需读取；`tools.md` 为注入入口 |

处理原则：root 旧卡不再作为 `skill_plan` 目标；`ctf-web/SKILL.md` 已把已迁移行指向 `references/*.md`；根案例含历史题名/URL，只作仓库内按需来源，不复制进公共卡。后续外部开源来源蒸馏时，如与剩余 root 内容重叠，优先更新/淘汰对应 root 案例指针，而不是再建重复卡。

## 7. 单题低人工/比赛 Agent 下的使用方式

- 每题一个 `supervised` 会话仍是最合适形态：主会话 AI supervisor 自主分诊、选卡、派 Solver、复核；人的介入限于平台/凭据/规则所需或异常、歧义时，不逐题手动发配。
- 主会话按当前症状先选 `core-observations` + `differential-diagnostics`（异常/会话/框架）或 `login-evidence`（登录受阻），再按决策表选 1–2 张专题 injectable 卡交给 Solver；不要指望 root 卡被宿主自动交付。
- 会话结束后保留证据与失败边界；只把可迁移的机制写入 `references/`，案例/题名/flag 留在私有 ledger。批次迁移后重跑第 5 节查询集验证召回。

## 8. Google CTF 2025 Web 验证与复盘补卡（2026-12-23）

- 8 个隔离源码实例（`challenge/`+`attachments/`，去除 WP/solution/healthcheck/metadata/真实 flag）；原始 clone 已删除，真实/本地期望 flag 仅私有台账。
- 可见会话：**JS Safe 6.0 解出**（约 45 min；Chrome 153 + CDP canonical 流程验证；排除断点停用/Node step-0 两个旁路候选）；**MYTHOS 隔离修复后恢复解出**（约 7 min；Python 类污染→Flask key/session 伪造→Perl `UNIVERSAL::can`/`item_delegate` 读 `./flag.txt`；旧/新 cookie 负正对照、静态目录捷径回归、lead 独立复跑复验）；**Lost In Transliteration 解出**（约 34 min；隔离 .NET 8 实例 + Chrome 153 bot；.NET CodePages 编码 + Chrome windows-1252 回退 + 多字节尾字节 JS 构造；真实 bot 回调含本地测试 flag、lead 独立复跑；均取得隔离实例本地测试 flag，非远端官方 flag）。
- **隔离修复**：前端此前以 root 运行，`static_folder` 重定向可读宿主 `/flag`（无关遗留文件）与 `/etc`；现迁至 `/srv/gctf-runtimes/mythos`，后端 root-only、前端 bwrap `nobody` 隐藏 `/root`、掩盖 `/flag`、隐藏后端/日志、私有 `/tmp`；回归确认 `static_folder="/."` 请求 `/flag` 返回空、后端/私有路径 404，预期链仍可用。flag 路径按 Dockerfile cwd 推断为 `./flag.txt`；不假设 `/flag`。
- 新增 7 张 injectable/legacy Web 卡（均为 E1/session-or-WP-derived，无题名/WP/flag/实例地址）：`web-local-lab-isolation`、`class-pollution-flask-perl`、`client-side-js-safe-devtools`、`xssi-error-prototype-file`、`client-side-scf-salt-race`、`charset-response-xss`、`java-custom-readobject-gadget`；既有 7 张卡补交叉入口；`ctf-web/SKILL.md` 与 `ctf-supervisor/SKILL.md` 增补路由/隔离/canonical/负对照规则。
- 工具链：新增 `skills/ctf-web/scripts/web_lab_sandbox.sh`（`--check`/`--hide`/`--mask-file`/`--workdir`）；manifest 492；检索加入 8 正例 + 8 confusable negatives；`cdistill lint` 0 errors / build plan 空 / Web eval 36 正例全中 + 0 误报。Lost 隔离运行脚本 `run-app.sh` 在 `/srv/gctf-runtimes/lost-in-transliteration`；Inspector Gadget 构建因网络下载未完成，未开跑。
- 详细记录：[WEB-VALIDATION-GCTF2025.md](WEB-VALIDATION-GCTF2025.md)；卡片/隔离/版本边界见 [WEB-VERSION-POLICY.md](WEB-VERSION-POLICY.md) 与 [WEB-EXTERNAL-SOURCES.md](WEB-EXTERNAL-SOURCES.md)。
- **短板资料补强（2026-12-23）**：新增 [WEB-GAP-SOURCES.md](WEB-GAP-SOURCES.md)，整理 SCF/竞态/PRNG（V8/SpiderMonkey 预测器与版本/许可证边界、SCF 主机依赖）、浏览器 CVE-2025-5263/XSSI/`file://`（Firefox 138.0.4 归档、Bugzilla、Puppeteer file-origin 配置）、Java 自定义 `readObject`（CoreNLP 4.5.8 Maven/GPLv3、GadgetInspector/ysoserial/marshalsec、JEP 290），并深化对应 3 张已有卡（仅方法/版本/验证，不含 WP/payload 原文）。
- **Clean 约束运行（2026-12-23 晚）**：Sourceless（298 pts，禁用 7 张复盘卡、仅通用 xs-leaks/client-side 卡、supervisor 0 steer）~20 min 本地解出；路径为**未预期**下载→`/tmp/Downloads`→`file://` 同源（真实 Firefox 138.0.4 bot 回调 + lead 独立复跑），**CVE-2025-5263/Error.prototype XSSI 预期路径未验证**。Inspector Gadget（clean、仅通用 deserialization/code-exec 卡、supervisor 0 steer）核心 ~14 min 解出；预期 `readObject → svmStructLearn` 命令 → `wget --post-file=/home/flag` 回调成立，HTTP 500 边界/负对照/lead 独立复跑齐全；实际 JDK 15+ 与原 Dockerfile openjdk:8 有偏差。两题均新建标准运行档案（[Sourceless](runs/GCTF2025-Sourceless.md)、[Inspector](runs/GCTF2025-Inspector-Gadget.md)）；supervisor 有效性汇总见 [SUPERVISOR-EFFECTIVENESS.md](runs/SUPERVISOR-EFFECTIVENESS.md)。未新增卡/脚本。
- **环境 bootstrap/验证（2026-12-23）**：Sourceless（Firefox 138.0.4 + bwrap 隔离 bot）与 Inspector Gadget（Maven Central CoreNLP 4.5.8 + 补丁类、无 Docker、无需 models 启动、benign serialized Annotation 入口验证）均已就绪；Postviewer 因 SCF 主机不可达/需 mock 暂缓。未扩 skill 脚本库；随后按 clean 约束完成 Sourceless/Inspector 运行（见下）。详见 [WEB-GAP-SOURCES.md](WEB-GAP-SOURCES.md) §5 与私有 `gap-env-2026-12-23.yaml`。

---

本轮状态：**B1–B4 + Wave A/B/C + GCTF 2025 Web 7 张复盘卡 + QWB 2026 Web 诱饵/绕过审计 + 标准运行档案 + Sourceless/Inspector/Asteroids/Webz/CGB 本地运行**（累计 40 张 Web 新 injectable；未改 host 运行架构、未引入多题调度，未扩 skill 脚本库）。新卡仍为 E1/session-or-WP-derived；GCTF 2025 7 题已完成 5 题本地运行（JS Safe/Sourceless/Inspector 为 clean-ish，MYTHOS/Lost 有卡/续跑辅助；Postviewer 待 SCF mock；Sourceless 预期 CVE/XSSI 路径未验证）。总重量见 [SKILL-WEIGHT.md](SKILL-WEIGHT.md)；GCTF 2025 详见 [WEB-VALIDATION-GCTF2025.md](WEB-VALIDATION-GCTF2025.md)，运行档案见 [docs/runs/README.md](runs/README.md)。
