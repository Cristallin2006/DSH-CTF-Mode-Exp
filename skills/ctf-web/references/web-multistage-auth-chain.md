# Web 多阶段认证、OA/DB 与内网链

用于有状态、多服务/多权限边界的 Web 题：从入口应用→内部服务/VHost→数据库/管理后台/OA/CI→目标 flag/index 的链式推进，重点是身份/令牌/配置/文件/网络边界的逐段证明与部分分追踪。单点认证/会话见 [auth-access-control.md](auth-access-control.md)、[auth-jwt.md](auth-jwt.md)、[auth-oauth-saml.md](auth-oauth-saml.md)；批量执行器/信任边界见 [web-batch-trust-boundaries.md](web-batch-trust-boundaries.md)；鉴权配置/CI 缓存见 [web-auth-config-ci-cache.md](web-auth-config-ci-cache.md)；反向代理内网二进制见 [web-proxy-internal-binary.md](web-proxy-internal-binary.md)；网关/会话边界见 [gateway-session-boundary.md](gateway-session-boundary.md)；主机级横向/提权交 `ctf-attack-chain`。

> 边界：本卡为旧版 Web 链材料与现有 injectable 链卡的**综合重写**，尚未在单题会话中逐项复现。不写题名、WP、flag、实例地址或凭据；只在授权目标操作，记录每段证据与状态，不碰无关系统。**内网端口开放/SSRF 回显/凭据看起来有效都不等于下一阶段访问成功**；每段需有身份、数据、动作或 flag 证据；多 flag/部分分题不要拿到第一个就停。

## 1. 先画阶段图与目标清单

- 题目要求：单个 flag 还是多 flag/index/部分分？列出每个子目标与分值；确认 check/提交方式与 flag 格式（只从题面/平台规则获取，不猜）。
- 入口：Web 应用、登录/注册、SSO/OAuth/SAML、API、文件上传、批量导入、报表/导出、管理入口。
- 内网资产：域名/VHost、端口、内部 API、数据库/缓存、对象存储、OA/管理后台、CI/制品库、消息队列、管理 agent。
- 信任材料：会话/Cookie/JWT、OAuth/SAML 断言、API key、配置/环境、数据库凭据、CI secret、文件/缓存、代理转发头。
- 每段记录：已获得身份/能力/数据、下一跳入口、成功判据、失败边界；维护阶段清单，防止迷失。

## 2. 常见推进链

- **身份/会话链**：普通用户 → 角色/租户字段/IDOR → 管理 API；Cookie/JWT/OAuth/SAML 的信任边界见对应卡；Host/转发头/子域接管/开放重定向可能改变身份上下文。
- **公开 KDF→管理员→过滤注入→SSRF→内部执行**：若公开健康/状态接口泄露 KDF/签名参数且角色存于签名 Cookie，先离线恢复签名密钥并伪造管理员（见 [signed-cookie-kdf-recovery.md](signed-cookie-kdf-recovery.md)）；再验证过滤/导出参数的值拼接 SQLi、读取内部凭据，最后用预览/代理 SSRF 透传 method/body/鉴权头到内部诊断/执行端点；每一步以真实受保护响应/数据/命令输出证明，不把“拿到管理员 Cookie”当最终完成。
- **SSRF→内网**：从 URL/文件/回调/导入/预览/代理参数发起内网请求（见 [url-parse-ssrf.md](url-parse-ssrf.md)、[php-ssrf-session-pop.md](php-ssrf-session-pop.md)）；证明实际连通与响应，注意出站策略/协议/端口/重定向限制；内网端口/服务不是自动可利用。
- **配置/CI/缓存**：静态路径/环境变量/远程配置/CI 缓存/制品/构建日志泄漏凭据或注入点；链到内部服务或发布包；见 [web-auth-config-ci-cache.md](web-auth-config-ci-cache.md)、[web-batch-trust-boundaries.md](web-batch-trust-boundaries.md)。
- **批量执行器/内部服务**：批量任务/队列/导入把用户数据带到高权限 Worker，或内部服务信任网关头/本地请求；利用参数错位、文件/模板/路径、SSRF 或协议差异；见对应卡。
- **数据库/后台**：SQL/NoSQL 注入或凭据泄露后读/写数据、提权/管理后台；用 [sql-injection.md](sql-injection.md) 或认证卡，注意只取必要数据；DB 到文件/命令需权限/路径证据。
- **代理/网关边界**：路径/头解析、会话绑定、WebSocket、内部二进制协议；见 [gateway-session-boundary.md](gateway-session-boundary.md)、[web-proxy-internal-binary.md](web-proxy-internal-binary.md)；内网二进制协议题需逆向/协议分析，转 PWN/RE 卡按需。
- **多 flag/多 index**：每个 index 对应独立子目标；先列剩余项，逐个验证，不要因一个成功就 finish/关闭会话；保存每段证据与请求/响应/文件路径。

## 3. 阶段验证与推进

1. 每段先明确“当前身份/能力 → 目标资源/动作 → 成功判据”，用最小请求/操作验证；记录失败/拒绝/重定向/错误层。
2. 跨段转移时必须证明新身份/新访问真实有效（受保护数据、管理动作、flag）；不要把响应 200/重定向/端口存活当下一阶段成功。
3. 对凭据/令牌：确认来源、作用域、绑定（host/audience/session/IP）、过期/可重放；不要复用无关真实凭据；在授权范围内使用。
4. 多目标时按分值/可行性排序；状态改变后验证是否可回退/继续；避免破坏前序阶段或使服务不可用。
5. 最终链：保留从入口到 flag 的完整最小链与每段证据；如果链中间失败，明确卡点与已排除解释；允许交付限定范围未完成报告。
6. 记录状态/时序、服务版本、凭据/令牌作用域、路径/端口、负对照与本地/远端、占位/真实 flag。

## 4. 失败边界与反例

- “内部端口可连”不等于可认证/可读数据；“SSRF 有响应”不等于能控制请求或访问目标；“拿到凭据”不等于对下一跳有效（作用域/绑定/过期/多租户）。
- 内部服务可能要求 Host/VHost/TLS/客户端证书/内网源 IP；网关/代理可能重写头/路径/会话；这些需逐段实测。
- 多阶段题可能有替代路线/非预期捷径；不要只沿单一路线；也不要因一个阶段成功忽略其他 flag/index。
- 跨服务状态（缓存/Token/文件/数据库）可能被重置/过期/竞态；重复操作前确认幂等；避免破坏共享状态。
- 主机提权/横向（Linux/Windows/AD/域）由 `ctf-attack-chain` 承接，不要在本卡里重复；Web 入口/身份/配置/内网服务链在本卡和上述 Web 卡。
- 不要访问无关内网系统/真实数据/公共互联网回调；只在授权范围与题目环境操作。
- 不要用“自动提交/多题并发”绕过题面；比赛 Agent 仍按单题会话推进，记录证据与部分分。

## 5. 检查清单

- [ ] 已列阶段图、内网资产、身份/凭据来源、每段成功判据与多 flag/index 清单。
- [ ] 已按身份/SSRF/配置 CI/批量执行器/DB/代理等链逐段验证，确认新身份/访问真实有效。
- [ ] 已检查多阶段替代路线、状态/权限/网络/令牌边界与负对照；主机提权交 attack-chain。
- [ ] 已记录每段证据/请求/状态；未访问无关系统/数据，未用公共回调。
- [ ] 多 flag/部分分持续追踪，未因首个成功提前结束；本地/远端、占位/真实 flag 分开。

## 相关高难专题

- Python 类污染/Flask session 伪造 + Perl 符号表第二跳：[class-pollution-flask-perl.md](class-pollution-flask-perl.md)
- 本地 Web 靶场隔离与 flag 路径/捷径回归：[web-local-lab-isolation.md](web-local-lab-isolation.md)
