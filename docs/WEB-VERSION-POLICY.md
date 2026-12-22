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

## 3. 当前 Wave A 版本窗口

| 卡片 | 研究/版本窗口 | 受影响/修复/边界 | 验证状态 | review_after |
|---|---|---|---|---|
| `http-desync-http2-http3` | 2023–2026（HTTP/1.1 Must Die 2025、H2 CONNECT/TE.0、0.CL/Expect、V-H/H-V） | 依赖前端/代理/源站 HTTP 栈与 H2/3→H1 降级、连接池；HTTP/2+ 端到端不受影响；具体变体修复/缓解按 CDN/代理/源站公告与配置 | E1；待本地代理链复现 | 2027-03-22 |
| `xs-leaks-browser-side-channels` | 2025–2026（连接池排序、ETag/431/history 链；传统 XS-Leaks 仅作框架） | 连接池排序仅 Chromium；ETag 链验证于 Node/Express/EJS/jshttp-etag 1.8.1 + 16 KiB 头限制；COOP/COEP/CORP/分区/计时缓解会改变 | E1；待本地浏览器/栈校准 | 2027-03-22 |
| `framework-cache-poisoning-chains` | 2024–2025 | CVE-2024-46982：Next.js 13.5.1–14.2.9、Pages Router、非动态 SSR；App Router-only/Vercel 不受影响；修复 13.5.7/14.2.10+。CVE-2025-32421：Pages Router race；修复 14.2.24/15.1.6；以当前 advisory 为准 | E1；待本地 Next.js 版本复现 | 2027-03-22 |
| `orm-query-leaks` | 2025 | Django/Prisma/Beego；EF/OData/Ransack/Sequelize 需 glue；Harbor CVE-2025-30086 修复于 2.14.0（2.13.0/2.13.1-rc1 绕过）；Beego `parseExprs` 在 v2.3.8 时点仍存在；Express 4/5 parser 与 cookie/JSON body；SQLite/MSSQL collation | E1；待本地 ORM/版本复现 | 2027-04-22 |
| `ssti-error-based-polyglot` | 2025–2026（Successful Errors v1.1；SSTImap 1.3.1+） | Python/PHP/Java/Ruby/NodeJS/Elixir 与模板引擎；依赖错误处理/debug/WAF/沙箱/版本；无单 CVE | E1；待本地多引擎复现 | 2027-04-22 |
| `parser-differentials-unicode` | 2024–2025（Apache Confusion 2024、Unicode Normalization 2025、Parser Differentials 2025；JSON interop 2021 仅背景） | Apache 9 CVE 修复于 httpd 2.4.60（2.4.59 及更早受影响；注意 backport/第三方链）；Unicode/parser 取决于 WAF/CDN/框架/DB/OS/浏览器/JDK 版本与规范化顺序 | E1；待 Apache 2.4.59/2.4.60 与 Unicode 栈复现 | 2027-04-22 |

## 4. 多久复核、如何更新/退役

- **到 `review_after` 或触发 `recheck_when` 时**：核对来源/公告/版本（advisory、CVE、浏览器发布、框架版本、CDN 配置），重跑本地验证与检索/负例；更新 `last_reviewed`、`review_after`、版本窗口与适用性；必要时把状态改 `needs_recheck`/`retired` 或降级结论。
- **触发示例**：新 CVE/修复版本、浏览器/网络栈变更、CDN/代理默认行为变化、框架 cache/parser 行为变化、研究更新、目标部署从受影响变为不受影响。
- **不要**：只因“网上有旧 payload”就保留过期卡；把已修复/未验证版本写成“仍可利用”；忽略 backport/第三方依赖；让旧卡与新的高难卡重复。
- **收尾**：每次 Wave 完成后更新本表、[WEB-EXTERNAL-SOURCES.md](WEB-EXTERNAL-SOURCES.md)、[WEB-CAPABILITY-GAP.md](WEB-CAPABILITY-GAP.md)、SKILL 决策表、README/CHANGELOG、catalog/manifest 与检索/负例；保留私有 source ledger/许可/署名记录。

## 5. 署名/许可记录

- Wave A 改编来源：[Armour Infosec — Offensive Web Application Security](https://github.com/armourinfosec/Offensive-Web-Application-Security)（**CC BY 4.0**；已注明改编：原创中文方法综合、重组结构、增加版本/适用性边界与验证协议）；[NoorQureshi/security-skills](https://github.com/NoorQureshi/security-skills)（**MIT**）；参考/引用：[PortSwigger Research / Top 10 2025](https://portswigger.net/research/top-10-web-hacking-techniques-of-2025)、zhero（Next.js cache research 2025）、elttam（ORM Leaks 2025）、Orange Tsai（Apache Confusion 2024）、Vladislav Korchagin（Successful Errors，无许可，仅原创改写/引用）、SSTImap（GPL-3.0，仅验证工具，不复制代码）。
- 未将 GPL/CC BY-NC/无许可来源的原文/代码搬入仓库；Wave A 卡片不含题名/WP/flag/实例地址/凭据；来源 pin/URL/许可/日期保存在私有 `capability-sources/web/source-ledger.yaml` 与 `external-sources.yaml`。
- 本内容为工程记录，不构成法律意见；正式再分发前请按各来源许可证复核并保留对应声明。
