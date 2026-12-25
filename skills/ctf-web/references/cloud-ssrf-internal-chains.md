# SSRF 到云元数据与内网服务链

用于高难度 SSRF/云/内网 Web 题：从 URL/回调/导入/预览/PDF/图片代理/Webhook/XML 等 SSRF 面出发，绕过协议/IP/重定向/解析过滤，访问云元数据、容器/K8s/Redis/Docker/etcd/内部 HTTP，并把凭证/配置/文件/命令链到 flag。URL 解析差异见 [url-parse-ssrf.md](url-parse-ssrf.md)；PHP Session/POP 链见 [php-ssrf-session-pop.md](php-ssrf-session-pop.md)；反向代理内网二进制见 [web-proxy-internal-binary.md](web-proxy-internal-binary.md)；多阶段链见 [web-multistage-auth-chain.md](web-multistage-auth-chain.md)；XXE-to-SSRF 见 [xxe-xml.md](xxe-xml.md)。

> 边界：本卡综合 Armour Infosec CC BY 4.0、NoorQureshi/security-skills MIT 与 PortSwigger/云厂商资料并**原创改写**；未在单题会话中逐项复现。SSRF 可读取云凭证/内网数据、写文件或触发 RCE，**只可在自己的云账号/隔离靶场或明确授权目标上测试**；不写题名/WP/flag/实例地址/凭据；不读取无关真实云账号/租户数据、不横向无关系统、不外传凭据；仅取题面所需并最小化影响。

## 1. 版本与适用性（先核对）

- **SSRF 面**：URL 抓取/预览、头像/图片代理、PDF/HTML 渲染（如 WeasyPrint/Cairo）、Webhook/回调、导入（RSS/CSV/JSON/XML/SVG/Office）、代理/URL 参数、SSRF-via-XXE、Host 路由或重定向、OAuth JKU/JWKS、WebSocket/API 调用等；取决于目标实现与出站策略。
- **云元数据版本/防护**：
  - AWS EC2 IMDS：IMDSv1（无 token 直接 GET）vs **IMDSv2**（先 PUT token，再带 `X-aws-ec2-metadata-token`；可配置 hop limit/强制 v2）；2024+ 许多环境默认/推荐 v2；SSRF 能否获取取决于实例配置/版本与是否允许 PUT/自定义 header。
  - GCP：`Metadata-Flavor: Google` 头（多数需该头；部分旧行为/特殊端点按环境）；Azure IMDS：`Metadata: true` 头；阿里云等有各自元数据地址/头；不要假设所有云都是无头直读。
  - K8s/容器：service account token 路径/投射卷、API server/etcd、Docker socket/API、Redis/内存队列、云 metadata 服务；`169.254.169.254`/`fd00:ec2::254` 等端点随云/网络配置；不同网络命名空间/出站策略。
- **协议/过滤边界**：curl/requests/httpx/浏览器/PDF 渲染器的 scheme（http/https/gopher/file/dict/ftp/data）、重定向跟随、IPv4/IPv6/十进制/八进制/短地址/IPv6-mapped/URL userinfo/`@`/反斜杠/大小写/尾部点/`#`/`?`、DNS rebinding/TOCTOU、代理/出站 allowlist；不同客户端解析不同；版本敏感。
- **内网服务**：Redis（gopher 写 cron/SSH/webshell）、Docker API、K8s API、etcd、内部 HTTP/管理面板、数据库协议走私（见 [database-protocol-injection.md](database-protocol-injection.md)）；服务认证/权限/版本决定能否升级。
- **不适用/已缓解**：强制 IMDSv2 + 禁止 PUT/自定义头、网络策略阻断 metadata/内网、出站 allowlist/DNS 固定、禁 gopher/重定向、云工作负载身份/短时凭据、只读沙箱；不要假设云元数据一定可读或 Redis 一定无认证。复核触发：云元数据默认/认证策略、网络策略、客户端/解析器版本、目标出站配置。

## 2. 确认 SSRF 与协议能力

1. **证明请求由服务端发出**：使用受控回调（自有/授权监听），记录来源 IP/请求头/UA/时间；区分客户端重定向/纯回显/代理。
2. **测协议/重定向/头**：http/https、gopher/file（若客户端支持）、重定向跟随次数、能否自定义 header（部分需 `Metadata-Flavor`/`Metadata` token）、PUT 方法；用受控服务器/回连确认。
3. **测解析/过滤差异**：IP 表示（十进制/八进制/十六进制/IPv6/映射/IPv6 zone）、`@`/反斜杠/编码/尾部点/端口、白名单前缀/后缀/正则、DNS rebinding（多次解析不同 IP）、重定向到内网；与 [url-parse-ssrf.md](url-parse-ssrf.md)、[waf-allowlist-differentials.md](waf-allowlist-differentials.md) 联动；不要默认绕过存在。
4. **测内网可达**：受控/题面许可的端口与路径；云 metadata、Docker/Redis/K8s/内部 HTTP；用响应/time/错误/OOB 证明，不要只凭端口开放。
5. 记录客户端/库/版本、重定向/协议/头/解析行为、网络/出站边界；优先本地/自建云 mock/隔离靶场。

## 3. 利用链

- **云元数据**：按目标云/版本尝试 IMDSv1/SQL token/头；不同云/容器环境的地址、header、认证与数据格式不同，**常见默认地址不可达不等于没有元数据**；除临时凭证外，user-data/Pod spec 可能编码启动环境变量（常需 base64/gzip 解码），可能直接包含运行期 flag 或配置；按实际环境证据换地址与载体。若获临时凭证，只在题面/授权范围内证明身份/权限/flag，不外传/滥用；不要读取无关账号数据；确认目标是否为真实云/模拟环境。`/flag` 权限受限时检查同服务的合法环境/元数据载体，不把“文件不可读”当“flag 不可得”（见 [web-decoy-identification.md](web-decoy-identification.md)）。
- **Docker/容器**：Docker socket/API `/_ping`/容器/exec/挂载；需可达/权限/镜像/挂载；可导致文件读/宿主命令；只在授权隔离环境；与 [web-batch-trust-boundaries.md](web-batch-trust-boundaries.md)、[web-proxy-internal-binary.md](web-proxy-internal-binary.md) 衔接。
- **请求透传与内部诊断/执行**：文档预览、代理、Webhook 等 SSRF 面可能允许调用者控制 method/body/自定义鉴权头（如内部 key）；内部 diagnostics/健康端点若暴露调试/模板/执行入口并与 SSRF 共用回环/内部网络，可形成 SSRF→内部执行链。逐段验证：SSRF 透传成功 → 内部诊断回显执行格式 → 内部执行返回命令输出；不要因预览端点 403/405 或仅 GET 失败就放弃。
- **Redis/gopher**：确认 SSRF 支持 gopher/原始 TCP、内网 Redis 可达/认证状态；用 `CONFIG SET dir/dbfilename`+`SAVE` 写 cron/SSH key/webshell（仅授权、隔离、可清理；不写真实系统文件）；工具（Gopherus 等）生成编码，需核对；或 Redis Lua/模块/主从复制链按版本/权限。
- **K8s/etcd/内部 API**：service account token、API server 权限、etcd/内部管理 API；用最小读/动作证明；不要横向无关集群；与多阶段链配合。
- **文件/协议**：`file://`/`gopher://`/`dict://`/`ftp://` 等按客户端支持；本地文件读取→配置/密钥/源码；协议走私（Redis/Docker/FastCGI/DB）按消费者；RCE 需完整链证据（文件写/执行/权限/flag）。
- **盲 SSRF/OOB**：无回显时用受控回调/时间/错误/缓存/文件；确认请求由目标发出、协议/数据可达；不依赖公网回调收集敏感数据；仅授权监听。
- **redirect/解析组合**：开放重定向、短链、DNS rebinding、Host/转发头、代理到内网；与缓存/认证链配合；证明最终请求目标与内容（不是只看 302/200）。

## 4. 验证协议

1. 先确认服务端请求（受控回调/来源 IP），再逐项测协议/头/重定向/解析过滤；记录客户端/版本/网络。
2. 云/内网：用最小只读/受控动作证明可达与权限（如 metadata 键、测试服务响应、受控文件）；凭据/数据只保留题面所需；不横向/不持久化。
3. RCE 链：分阶段证明（SSRF→协议→文件写/执行→输出/回调/flag）；负对照（禁用 gopher/无认证/网络阻断/元数据 v2/只读/修复版本）。
4. 记录 DNS/解析、IP/端口、scheme/头/重定向、客户端/云/内网服务版本、权限/出站策略、时间/回调与边界；本地/隔离 vs 远端、占位/真实 flag 分开。
5. 不读取无关云账号/租户/内网数据；不写真实系统文件；不外传凭据；测试后清理 Redis/容器/文件/临时凭证。
6. 对盲/无回显使用可控 OOB，确认目标来源；不将公共回调/第三方服务用于收集真实数据。

## 5. 失败边界与反例

- 强制 IMDSv2/无 PUT/自定义头限制、网络策略/出站 allowlist、DNS 固定、禁 gopher/重定向、无内网可达 → 云/内网链不成立；云厂商/版本/配置敏感。
- URL 解析器可能归一化/拒绝混合表示；白名单/正则/重定向次数/协议限制会阻断；DNS rebinding 可能被缓存/固定解析/多 IP 击败。
- **单地址/单载体失败**：只试常见元数据地址或只看 `/flag` 文件，会漏掉环境专用地址、user-data/Pod spec、进程 env 等载体；用环境指纹/配置/文档核对，区分“不可达/权限拒绝”与“数据不存在”。
- Redis/Docker/K8s 可能需要认证/权限/特定版本；端口开放/响应 200 不等于可读/可写/可执行。
- 无回显/盲请求可能来自其他组件/重试；单次 timeout/错误/回调不证明 SSRF；需来源与协议证据。
- file:///gopher:// 支持因客户端而异（requests/curl/httpx/浏览器/渲染器/库）；不要假设所有 SSRF 都是 gopher-capable。
- SSRF→内网端口开放≠可访问数据；内网服务认证/网络分段/出站策略/只读沙箱会阻断；RCE≠读 flag。
- 不要拿真实云账号/生产凭据测试；不要读取无关数据/写系统文件/横向；研究/课程中的 IP/端口/云实例仅作方法参考。
- 单次 200/302/回显、公开回调、本地模拟结果不等于目标成功。

## 6. 检查清单

- [ ] 已确认 SSRF 服务端来源、客户端/协议/重定向/头/解析与网络/出站边界。
- [ ] 已核对云元数据版本/头/token、内网服务版本/认证/权限与目标环境。
- [ ] 已测协议/解析绕过、DNS rebinding/重定向、Docker/Redis/K8s/内部 API 候选并证明可达/权限。
- [ ] 已用最小影响证明数据/文件/命令/flag；做 v2/allowlist/认证/网络/版本负对照。
- [ ] 未读取无关云/内网数据、未写真实系统文件/外传凭据；隔离/可清理；本地/远端分开。
