# 解析器差分与 Unicode 规范化：WAF/后端语义错位

用于高难度/复杂 Web 题：同一份输入经过 CDN/WAF、代理、框架、应用、数据库/OS 时被不同地解码、规范化、截断或解释，导致“校验看到的”和“最终消费者执行的”不一致（CWE-180 validate-before-canonicalize）。覆盖 2023–2025 的 parser differentials、Unicode normalization 与 Apache HTTP Server Confusion Attacks；基础 WAF 差分见 [waf-allowlist-differentials.md](waf-allowlist-differentials.md)；HTTP desync 见 [http-desync-http2-http3.md](http-desync-http2-http3.md)；SSTI/XSS/上传见对应卡。

> 边界：本卡综合 2024–2025 公开研究/课程（PortSwigger Top 10 2025、Armour Infosec CC BY 4.0、Orange Tsai Apache Confusion 研究、NoorQureshi/security-skills MIT）并**原创改写**；未在单题会话中逐项复现。**不写题名/WP/flag/实例地址；只测授权/本地复现目标**；Apache confusion/截断/响应拆分等可导致文件读取/认证绕过/RCE，必须在隔离环境或明确授权目标最小验证；避免 DoS/破坏/读取无关数据。**WAF 返回 200/400 不等于绕过或成功**；需证明最终消费者实际看到了不同语义。

## 1. 版本与适用性（先核对）

- **Apache HTTP Server Confusion Attacks（Black Hat USA 2024，Orange Tsai）**：9 个 CVE、约 20 种技术，**httpd 2.4.60 修复**（2.4.59 及更早受影响；补丁含非向后兼容改动，vendor backport 需核对）。三族：Filename Confusion（`r->filename` 在不同模块被当路径/URL）、DocumentRoot Confusion（`mod_rewrite` 绝对/相对路径双解释）、Handler Confusion（`r->content_type`→`r->handler` 回退）。代表 CVE：CVE-2024-38474（路径截断/错误 module 分派）、CVE-2024-38473（`<Files>` ACL 与 PHP-FPM URL 解释差异）、CVE-2024-38475（DocumentRoot 路径/符号链接/跨 vhost 读）、CVE-2024-38476（CGI local redirect + handler）、CVE-2024-38472/39573/38477/2023-38709 等。部分链依赖第三方应用（如旧 PHPUnit、Redmine 密钥→反序列化）；先核对目标 httpd 版本/模块/应用，不要对已修复 2.4.60+ 套用。
- **Unicode Normalization（Black Hat USA 2025，Barnett）**：WAF/CDN/框架/DB/OS 各自解码、规范化、大小写折叠或截断同一输入；漏洞在“校验前规范化顺序”（CWE-180）。技巧族：mojibake/多字节解码错误（CWE-172）、字节/UTF-16 截断溢出（如 codepoint 低字节/`fromCharCode` 溢出）、confusables（全角/西里尔/希腊等经 NFKC/NFKD/Windows best-fit 变回 ASCII）、大小写/组合变音符号（土耳其 İ 扩张、NFD/NFC）、模板/WAF 过滤（如 FreeMarker）绕过。**版本相关**：Unicode/JDK/Windows `best-fit`/浏览器/库的规范化实现；无单一 CVE。研究配套：ActiveScan++ 截断支持、Hackvertor、Shazzer 字符表、Burp Decoder Improved。
- **Parser Differentials（2025 研究/演讲）与既有 parser 研究**：HTTP parser inconsistencies（2023）、JSON interoperability（2021，较旧，仅作背景/边界）、URL/form/multipart/XML/模板/HTTP2 等；各层对空白、编码、重复键、数字、Unicode 转义、大小写、截断、边界字符的处理不同。版本/部署相关：前端 WAF/CDN 与后端框架/解析器/DB 版本、配置；无统一修复，需目标实测。
- **不适用/边界**：已修复 Apache 2.4.60+、WAF 在规范化后统一校验、严格 JSON/HTTP 解析器、前后端使用同一 canonicalization、无下游消费者差异；旧基础（如简单大小写/双写/URL 编码绕过）可按训练数据/现有 WAF 卡处理，不重复。复核触发：Apache/框架/CDN/WAF/浏览器/Unicode 版本与补丁、研究发布、配置变更。

## 2. 画输入变换流水线

1. 列出每一跳：浏览器/客户端编码→CDN/WAF→代理→Web 服务器（如 Apache/Nginx/IIS）→应用/框架→模板/ORM/JSON/XML 解析→DB/文件系统/OS/命令/响应头；记录每层产品/版本/配置。
2. 对每层确认：解码几次、按什么字符集、做何种 Unicode 规范化（NFC/NFD/NFKC/NFKD/无）、大小写/截断/转义/重复键/空白/边界处理；哪层做安全校验、哪层做最终消费。
3. 寻找“校验层看到 X、执行层看到 Y”的证据：用可控 canary、不同编码/规范化变体、截断/混淆字符、重复键；观察响应/错误/日志/实际副作用；不要只凭 WAF 状态码。
4. 工具：原始字节控制（Burp Repeater/Decoder Improved、CyberChef、自定义 HTTP/2 客户端）；Unicode 变体/截断字符表（Shazzer/Hackvertor）；Apache 版本/CVE 核对；本地复现优先。

## 3. 高价值路径

- **WAF/过滤绕过→下游 sink**：用规范化差异/截断/混淆字符让过滤器看不到、下游看到危险语法；目标 sink 可为 SSTI、命令注入、文件读取、XSS、重定向、响应拆分、SQL/ORM、反序列化；按对应卡验证最终效果，不把“WAF 放行”当成果。
- **Apache Confusion（版本敏感，2.4.60 前）**：
  - Filename：`%3F`/路径截断、编码斜杠、`mod_rewrite` 规则/URL 与路径解释差异、`<Files>` ACL vs PHP-FPM 解析差异、错误 handler 分派、静态文件被当 PHP 执行。
  - DocumentRoot：rewrite 绝对/相对路径双解释、路径穿越/跨 vhost/符号链接/`/usr/share` 默认 gadget；从文件读取升级到反序列化/RCE 需另证。
  - Handler：CGI local redirect（200+Location）使 `r->content_type` 流入 handler，导致 `Require local` 绕过、静态文件当 PHP、SSRF/FastCGI/PEAR 链；需要 CGI 类模块/特定应用。
  - 仅对 2.4.60 前/未 backport 目标；先确认 Apache 版本、模块、应用与配置；在本地或授权环境最小复现。
- **Unicode 规范化**：多字节边界/mojibake、codepoint 截断到低字节/UTF-16、全角/confusable 经兼容规范化、大小写扩张/组合字符、Windows best-fit；绕过 WAF/模板黑名单/重定向/头注入/身份比较；注意 raw bytes 与显示差异。
- **解析器差分（非 Apache）**：HTTP（头折叠/空白/重复/长度/URL/路径/查询）、JSON（重复 key/数字精度/转义/NaN/类型）、form/multipart/XML/模板；前后端/网关/WAF 不同实现；结合语义选择。
- **响应/缓存/走私链**：解析差异可与 desync、缓存投毒、Header/response splitting 组合；按 [http-desync-http2-http3.md](http-desync-http2-http3.md)、[cache-poisoning-request-smuggling.md](cache-poisoning-request-smuggling.md) 验证；不把单层差异当缓存/走私成功。
- **旧内容控制**：不重复 2018–2021 的通用编码/关键字双写 payload；只在新版本/新组合/新 sink 下使用，并记录版本。

## 4. 验证协议

1. 确认每层版本/配置与变换路径；在本地同版本栈（如 Apache 2.4.59 vs 2.4.60、WAF/框架/DB）复现差异；原始字节记录。
2. 先证明“过滤器/校验层”看到的值与“最终消费者”看到的值不同（响应/错误/实际解析结果），再证明 sink 效果（文件/执行/越权/XSS/redirect/flag）；不要以 WAF 200/400 作为结论。
3. Apache Confusion：核对 CVE/版本/模块；用最小请求证明 ACL 绕过/路径读取/处理分派；读文件仅取题面所需；升级到 RCE 需完整链证据。
4. Unicode：给出确切 codepoint/字节/编码与目标层处理结果；验证在目标浏览器/语言/DB/模板版本下成立；做正负对照（ASCII 原形、NFKC/NFC 变体、修复/严格解析版本）。
5. 记录各层版本/补丁、编码/规范化顺序、请求原始字节、响应/副作用、研究/CVE 引用与边界；本地/远端、占位/真实 flag 分开。
6. 避免 DoS、破坏性写入、无关数据读取；不在生产共享入口批量探测；用隔离/授权目标。

## 5. 失败边界与反例

- Apache 2.4.60+ 或已 backport 修复；模块/应用不满足（无 CGI/特定 handler/第三方 gadget）；配置关闭/开启不同；CVE 编号/版本必须核实。
- WAF/CDN 在规范化后校验、统一编码、拒绝混淆字符、严格 JSON/HTTP 解析；前后端 canonicalization 一致；下游不使用危险字符；sink 不成立。
- Unicode 变体可能被目标字体/显示/日志“看起来一样”但实际不同；数据库 collation/长度/编码、JDK/Windows/浏览器版本会改变结果；目标可能拒绝混合编码。
- 解析差异存在但无可利用消费者/无权限/无反射/无缓存；单次解析错误/400/500 不等于绕过。
- 响应拆分/desync 可能与缓存/代理组合；单层差异不保证完整链；误把 WAF 放行当数据/执行成功。
- 研究中的案例版本/配置/第三方应用不能通用；不要对已修复目标硬套旧 CVE；不要复制研究 payload 原文/案例细节。
- 旧式编码/关键字绕过可能已被现代 WAF/框架覆盖；需按当前版本与 sink 重新验证，不重复训练数据里的旧 trick。
- 不要 DoS/污染缓存/读无关数据；用最小、可重复、受控验证。

## 6. 检查清单

- [ ] 已列输入变换链、各层版本/配置/解码/规范化顺序与 sink；明确 Apache/CVE 版本边界。
- [ ] 已用原始字节/变体证明校验层与消费者看到不同值，并做修复/严格解析/ASCII 负对照。
- [ ] 已检查 WAF→SSTI/XSS/文件/执行、Apache Filename/DocumentRoot/Handler、Unicode 截断/confusable/case、HTTP/JSON/URL diff。
- [ ] 已证明最终 sink 效果（数据/动作/flag）而非只看状态码；本地同版本复现优先。
- [ ] 未 DoS/破坏/读无关数据；记录版本/补丁/引用/边界；本地/远端分开。

## 相关高难专题

- 响应 charset 覆盖与多字节字节序列变成 JS 语法：[charset-response-xss.md](charset-response-xss.md)
- 本地 Web 靶场隔离与捷径回归：[web-local-lab-isolation.md](web-local-lab-isolation.md)
