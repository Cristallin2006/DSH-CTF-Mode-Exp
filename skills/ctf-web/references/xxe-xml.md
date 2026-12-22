# XXE/XML 注入与外部实体利用

用于 Web 题的 XML 解析场景：服务端解析用户可控 XML（接口/SOAP/SVG/Office/配置/RSS/SAML 等），判断 DTD/外部实体是否可用，进而读文件、做 SSRF/内网探测、触发错误或 OOB 回传。SAML 断言/签名流程见 [auth-oauth-saml.md](auth-oauth-saml.md)；URL 解析/SSRF 细节见 [url-parse-ssrf.md](url-parse-ssrf.md)；文件包含/路径读取见 [file-inclusion-path-traversal.md](file-inclusion-path-traversal.md)；上传/解析一致性见 [web-parser-trust-and-upload.md](web-parser-trust-and-upload.md)。

> 边界：本卡由旧版 XXE/XML 材料**精选重写**，尚未在单题会话中逐项复现；XML 解析器、库版本、DTD/实体开关和输入管道差异很大，必须对当前目标实测。不写题名、WP、flag、固定地址或具体目标文件；只读解题必需证据，不读取无关数据。**响应无变化、单纯 XML 语法错误或被 WAF 拦截，都不能单独排除/证明 XXE**；需有可重复的文件读取、回连、差异或解析器行为证据。

## 1. 找 XML 输入面与解析路径

- 入口：API/JSON 替代的 XML、SOAP/WebService、SVG/图片/Office（DOCX/XLSX/PPTX）/PDF/邮件/配置导入、RSS/Atom、SAML/SSO 断言、XSLT/报表、上传后二次解析。
- 数据流：直接 XML body → 解析器；还是先解压/抽文件/转换（如 SVG→PNG、Office→文本）再解析；不同步骤的解析器/开关不同。
- 先确认解析器行为：合法 XML 的响应、Content-Type/编码、错误信息、命名空间、是否允许 `DOCTYPE`/内部 DTD/外部实体/参数实体/XInclude；有时 JSON 接口不解析 XML，或仅特定 Content-Type/路径解析。
- 基线：最小合法 XML、带简单内部实体、带 `DOCTYPE` 的 XML 分别测试；记录响应差异与错误。不要只发一个外部实体 payload 就判断无 XXE。
- 过滤层：WAF 关键字/`DOCTYPE`/`SYSTEM`/`ENTITY` 过滤、XML 解析器禁用外部实体、大小/深度限制；区分拒绝层与解析器行为。

## 2. XXE 形态与利用

- **直接文件读取**：内部/外部实体引用本地文件，实体值被回显/进入响应/错误/SOAP 字段；编码/换行/特殊字符可能截断，结合 CDATA/参数实体/错误回显。
- **外部 DTD / 参数实体**：用外部 DTD 定义实体并通过参数实体组合；绕过滤器、回显受限或需要多步时使用；需要目标能访问 DTD URL（受控回调/本地服务器，授权范围内）。
- **OOB/盲 XXE**：响应不回显时，用外部实体向受控 HTTP/DNS 端点发起请求，把文件内容放在 URL 路径/查询/子域（注意编码与长度）；或让目标把结果写入可读位置。需要可控回调，记录请求来源/内容/时序。
- **错误回显**：解析错误/异常页可能包含实体值或文件片段；用受控文件/路径确认，不把普通 500 当成功。
- **SSRF/内网探测**：外部实体/DTD/URI 让目标访问内网 HTTP/文件/云元数据（若授权）；结合 [url-parse-ssrf.md](url-parse-ssrf.md)，注意解析器对协议/重定向/IP 限制。
- **XInclude**：`DOCTYPE` 被禁但解析器支持 XInclude 时，可在元素里包含本地/远程资源；需要实际回显或副作用。
- **XML 注入（无 XXE）**：用户输入拼接进 XML 文档/属性/查询（如 header 注入 XML、SOAP 参数、XPath/XQuery），可导致结构改变/认证绕过/XPath 注入；与实体展开区分。
- **管道/上传**：Office/SVG/DOCX 解包后 XML 解析；SVG 转图片、Office 预览、邮件渲染、PDF 生成器可能触发；先确认哪个步骤解析、是否保留 `DOCTYPE`/实体。
- **SAML**：SAMLResponse 的 XML 签名/断言校验是单独问题；XXE 可尝试但不要把它与“断言签名绕过”混为一谈，见 [auth-oauth-saml.md](auth-oauth-saml.md)。

## 3. 编码、过滤与解析差异

- 编码：UTF-7/UTF-16/ISO-8859、XML 实体编码、参数实体拆分、CDATA；不同解析器对编码声明/字节序处理不同。
- 关键字绕过：参数实体拼接、外部 DTD、`DOCTYPE` 大小写/空白/注释、实体编码、替代协议（HTTP/HTTPS/FTP/file/gopher 视库而定）；先确认过滤器看的是原始字节还是解析后结构。
- 解析器差异：libxml2、Java Xerces、.NET XmlReader、Python lxml/ElementTree、PHP libxml、Go encoding/xml 等对 DTD/外部实体/XInclude 默认不同；版本/配置决定可用性。
- 服务端防护：`libxml_disable_entity_loader`、`resolve_entities=False`、禁用 DTD/外部网络、容器出站策略、WAF、解压/大小限制；必须在当前目标确认。
- 不要用 XXE 做无限实体扩展/十亿笑声（DoS）；除非题目明确且授权，优先文件/回连/结构证据。

## 4. 验证协议

1. 先确认输入确实进入 XML 解析器：合法 XML、错误回显、不同 Content-Type、结构变化；做负对照（非 XML/去掉 DOCTYPE/换普通实体）。
2. 文件读取：读取一个已知可读、可区分的文件（避免无关敏感数据），验证实体值真实出现/回传；记录路径、编码、截断与权限边界。
3. OOB：在授权范围内使用受控回调，记录请求 URL/路径/时序与编码；验证不是误报/其他组件外连；不要用公开第三方服务接收数据。
4. SSRF：证明目标实际发起连接（受控监听/可达内网资源），区分解析器拦截与网络不可达。
5. 验证 XInclude/XML 注入/管道场景时，分别证明输入传递链和最终消费者；错误页/状态码只作线索。
6. 记录 DTD/外部实体开关、解析器/版本、过滤条件、请求体大小、编码/内容类型、成功/失败边界与本地/远端区分。

## 5. 失败边界与反例

- 解析器禁用 DTD/外部实体、忽略 `DOCTYPE`、禁止外部网络或出站被容器策略拦截时，外部实体不成立；XInclude 也需要显式支持。
- WAF 拦截 `DOCTYPE`/`SYSTEM`/`ENTITY` 不等于后端安全；绕过 WAF 也不等于解析器会展开实体。
- 上传 DOCX/SVG 后只做文本提取/图像栅格化，可能根本不解析 XML 实体；先确认处理管道。
- 普通 XML 语法错误/500/空响应可能来自格式、大小限制或 WAF，不是 XXE；OOB 回调要确认目标来源与请求由实体触发。
- 文件权限/`open_basedir`/容器只读/路径限制会挡住读取；能读文件不等于能 SSRF/RCE。
- SAML 签名严格、SOAP 使用安全解析器时，XXE 可能被阻断；不要把“SAML XML”直接当 XXE 可用。
- 读取无关文件/凭据或外传数据超出解题最小范围；不要使用外部公共回调收集目标数据。
- XML 实体编码/编码声明在浏览器/代理/WAF 与解析器间可能不同，响应差异需可重复确认。

## 6. 检查清单

- [ ] 已确认 XML 输入面、解析器/管道与 DTD/实体/网络/XInclude 边界（有基线与负对照）。
- [ ] 已按直接文件/外部 DTD/OOB/错误回显/XInclude/SSRF 选择最少实验，证明可观察结果或受控回调。
- [ ] 已检查 Office/SVG/PDF/SOAP/SAML 等二次解析与 XML 注入（无 XXE）分支。
- [ ] 已记录编码、过滤、解析器版本、权限/网络/出站限制与失败边界。
- [ ] 仅读取解题必需文件/证据；本地/远端、占位/真实 flag 分开；未做 DoS/破坏性测试。
