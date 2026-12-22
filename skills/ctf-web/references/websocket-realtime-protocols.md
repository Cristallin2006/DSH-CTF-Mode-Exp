# WebSocket、SSE 与实时消息协议

用于高难度实时 Web 题：WebSocket/Socket.IO/STOMP/SSE 的握手鉴权、跨站劫持（CSWSH）、逐消息授权、消息注入、代理/HTTP2 边界与实时状态竞争。普通 HTTP 认证/会话见 [auth-access-control.md](auth-access-control.md)；XSS/客户端见 [client-side-xss-csp.md](client-side-xss-csp.md)；HTTP2/降级见 [http-desync-http2-http3.md](http-desync-http2-http3.md)；多阶段链见 [web-multistage-auth-chain.md](web-multistage-auth-chain.md)。

> 边界：本卡综合 Armour Infosec CC BY 4.0、NoorQureshi/security-skills MIT 与 PortSwigger/OWASP WebSocket 资料并**原创改写**；未在单题会话中逐项复现。WebSocket/实时消息会触发真实用户会话与广播/写操作，**只可在授权目标/自有测试账号上验证**；不写题名/WP/flag/实例地址；不劫持真实用户、不刷消息/Doors、不 DoS；仅取题面所需。

## 1. 版本与适用性（先核对）

- **协议/实现**：WebSocket 握手是 HTTP Upgrade（`Upgrade: websocket`、`Sec-WebSocket-Key/Version/Protocol`），认证常依赖 cookie 或握手 token；Socket.IO（Engine.IO 握手/命名空间/事件）、STOMP、MQTT-over-WS、SSE（`text/event-stream`）等语义不同；服务端框架/库/代理（Nginx/Envoy/ALB/API Gateway）支持与超时/缓冲不同。无统一版本/CVE；版本敏感点在服务端库/代理/浏览器 SameSite/Origin 处理。
- **浏览器同源/CSRF 条件**：WebSocket 握手不受 CORS 预检/响应读取限制；若仅凭 cookie 认证且服务端不校验 `Origin`（或校验弱正则/前缀/`null`/子域），可 CSWSH；SameSite（Lax/Strict）对 WS 握手的 cookie 发送行为随浏览器/上下文不同（同站/跨站、top-level/iframe、WebSocket 连接是否算跨站），必须按目标浏览器/场景实测。带 token/一次性票据/双提交/Origin+token 绑定会改变可利用性。
- **代理/协议边界**：HTTP/2/3 下 WebSocket 走 `CONNECT`/扩展（RFC 8441/9220 等）时，代理支持/头处理可能不同；`Upgrade` 被剥离/转发、子协议协商、压缩扩展、消息大小/分片/超时、重连/恢复、负载均衡粘性都会影响利用；gRPC/Connect 流式协议属于另一协议族，仅作边界/交接。
- **复核触发**：浏览器 SameSite/Origin/WebSocket 规则、代理 HTTP2/3 WebSocket 支持、Socket.IO/STOMP/SSE 库版本、认证票据/Origin 校验实现变化。

## 2. 找到实时面与授权模型

- 发现：`ws://`/`wss://`、`Upgrade: websocket`、Socket.IO `/socket.io/`、SSE `text/event-stream`、前端 JS 连接 URL/子协议/token；握手 URL、query、header、cookie、子协议；连接后事件/命令/房间/频道。
- 认证/授权：握手时 cookie/token/Origin 校验；连接是否绑定用户/会话；逐消息是否重新鉴权/是否有房间/租户/对象校验；重连/令牌过期/多标签页/共享连接；admin bot/其他用户连接。
- 记录基线：自有账号连接、握手请求/响应、消息格式/事件、订阅/广播、权限差异；用 Burp WebSocket history/代理或脚本捕获与重放。
- 明确影响：CSWSH（跨站读取/发送）、逐消息 IDOR/越权动作、注入（XSS/SQLi/模板/命令，按消费者）、广播泄露、状态竞争/限速绕过；不要仅凭“能连接/能发消息”判漏洞。

## 3. 利用路径

- **CSWSH**：攻击者页面 `new WebSocket('wss://target/...')`；浏览器携带目标 cookie（若 SameSite/上下文允许）；服务端只依赖 cookie 且不校验 Origin/或弱校验 → 攻击者读取实时消息或发送动作；需证明跨站页面实际读到受害者数据/执行动作（测试账号），不能只看连接成功。Origin 校验弱正则/`null`/子域/`https://target.evil` 等测试；CORS 不保护 WS，不要与 CORS 混淆。
- **逐消息授权/IDOR**：连接后篡改消息中的 room/channel/user/order/id/金额/角色；跨用户/租户订阅/发送；权限只在握手检查、后续消息不重验；重放/重连/令牌过期；用两个自有账号验证读/写越权。
- **注入**：消息字段回显/存储给其他用户（XSS，链接 client 卡）；进入 SQL/NoSQL/模板/命令/日志（按消费者）；消息队列/事件名/序列化（如 Socket.IO 事件、STOMP header）注入；只做授权/受控验证，不刷 XSS/群发。
- **握手/认证边界**：无 token/低权限 token、握手 query token 泄漏（日志/Referer/代理）、子协议/Origin 绕过、认证与消息通道不一致（REST 有鉴权、WS 无）、跨实例/共享频道、admin bot 连接；SSE 的 cookie/重连/`Last-Event-ID` 注入、广播泄露。
- **协议/代理**：HTTP/2 CONNECT/Upgrade、代理缓冲/分片、消息压缩/`permessage-deflate`、超大/异常帧、重连粘性、负载均衡导致状态不一致；与 [http-desync-http2-http3.md](http-desync-http2-http3.md) 协作；仅最小、非 DoS。
- **状态/实时竞争**：实时库存/余额/房间/限额/事件顺序；结合 [race-conditions-single-packet.md](race-conditions-single-packet.md)；注意连接/广播路径与 HTTP 事务一致性。
- **gRPC/Connect/其他流式**：仅当目标暴露对应协议时，检查 reflection/方法枚举、metadata 鉴权、HTTP/2 流/错误、gRPC-Web/transcoding；按目标实现/版本验证，不在本卡展开。

## 4. 验证协议

1. 用自有测试账号捕获握手与消息；记录协议/库/代理/浏览器、cookie/Origin/子协议/认证方式与消息格式。
2. CSWSH：在受控跨站页面/浏览器上下文验证是否读到目标数据或执行动作；负对照（Origin 校验/无 cookie/SameSite 阻断/非跨站）；不针对真实用户。
3. 逐消息越权/注入：两账号/低权限账号证明读/写/权限/flag；负对照（合法房间/无权限字段/服务端重验）；不要只凭 200/echo。
4. 记录事件/房间/租户/状态/重连/令牌过期/限流/代理边界；本地/远端、占位/真实 flag 分开；测试后断开/清理消息。
5. 避免消息刷屏、广播骚扰、XSS 群发、DoS/连接耗尽；仅取题面所需；不提取无关用户数据。

## 5. 失败边界与反例

- Origin 校验严格（完整 scheme/host/port/allowlist）、token/一次性票据/绑定会话、SameSite 阻断、非 cookie 认证 → CSWSH 不成立；浏览器/上下文差异需实测。
- 逐消息服务端重鉴权/房间隔离/租户校验会阻断 IDOR；仅连接成功/握手 101 不证明越权。
- 代理不支持/剥离 Upgrade/HTTP2 扩展、缓冲/超时/粘性会改变实时行为；Socket.IO/STOMP/SSE 与原生 WS 不同，payload 不通用。
- 仅消息回显/错误/广播自己不算泄露；需其他用户数据/越权动作/flag 证据。
- 单次连接异常/重连失败/超时可能来自网络/代理/限流，不是漏洞。
- 注入类需按消费者证明（XSS/SQLi/模板/命令）；别把所有 WS 输入都当 XSS。
- 不要劫持真实用户、刷消息/群发 XSS、DoS 服务；不要提取无关数据；不要将研究/课程中的目标地址/凭据/flag 带入卡。

## 6. 检查清单

- [ ] 已发现 WS/SSE/Socket.IO/STOMP 入口、握手认证、Origin/子协议/代理与版本条件。
- [ ] 已测 CSWSH（受控跨站/测试账号）与逐消息授权/越权/重放/注入。
- [ ] 已检查房间/租户/广播/重连/令牌/代理边界与实时状态竞争；记录事件/影响。
- [ ] 已证明实际数据/动作/flag，并做 Origin/cookie/权限/上下文负对照。
- [ ] 未劫持真实用户/刷消息/DoS；本地/远端、占位/真实 flag 分开。
