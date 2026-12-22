# GraphQL：内省、授权与注入

用于 Web 题的 GraphQL 接口：先发现端点与 schema，区分查询/变更、字段与对象授权、批量/别名滥用、resolver 注入和 SSRF/文件等消费者。查询语言注入见 [sql-injection.md](sql-injection.md)；URL/SSRF 见 [url-parse-ssrf.md](url-parse-ssrf.md)；认证/会话/IDOR 见 [auth-access-control.md](auth-access-control.md)；RSC/框架入口见 [nextjs-rsc.md](nextjs-rsc.md)。

> 边界：本卡由旧版 GraphQL 材料**精选重写**，尚未在单题会话中逐项复现；schema、授权、限流与解析器差异大，必须实测。不写题名、WP、flag、固定端点或实例地址。**内省成功/错误信息泄露不等于越权或注入**；`__schema` 被禁也不代表没有 GraphQL 面。

## 1. 发现端点与协议形态

- 常见路径：`/graphql`、`/api/graphql`、`/v1/graphql`、`/query`、`/gql`；也可能与 REST 同路径、仅在特定 header/Content-Type 下处理。
- 请求：POST JSON `{"query": "...", "variables": {...}, "operationName": "..."}`；GET query 参数、`application/graphql`、批量数组、持久化查询/APQ 哈希；先发最小合法查询（如 `{__typename}`）并观察错误/响应形状。
- 认证：cookie/Authorization/自定义头如何进入 context；匿名、普通用户、管理员/租户上下文的字段差异；GraphQL 常把授权放在 resolver/字段层，而不是路由层。
- 基线：合法查询/变更、错误格式（`errors`/`data`）、HTTP 状态、限流/复杂度限制；区分 GraphQL 错误、业务错误、WAF/网关错误。

## 2. Schema 与字段/对象授权

- 内省：`__schema`/`__type` 查类型、字段、参数、mutation、input、enum、接口/联合；内省关闭时用 `__typename`、字段建议（错误中的 `Did you mean`）、常见字段猜测、JS/客户端 bundle/source map、错误栈或文档补全。
- 读 schema 后先列：query/mutation、敏感对象字段（用户/订单/凭据/内部配置/flag 路径）、接受 URL/文件/筛选/排序/ID 的字段、可写/可删/可导出操作。
- 授权测试：字段/对象级越权（普通用户读管理员字段、跨租户/跨对象 ID、`node(id:)`/global ID、嵌套关系遍历）；mutation 的归属/角色检查；隐藏字段虽未出现在 UI 但 schema 中存在。
- IDOR/批量：枚举 ID/global ID；别名/批量一次请求多个对象；区分“字段返回 null/错误”与真实拒绝；用受保护数据/动作/flag 证明。
- 输入校验：GraphQL 类型系统只保证形状，不保证业务语义；枚举/ID/路径/URL/排序字段可能直接进 resolver/DB/文件/命令。

## 3. 查询滥用与 resolver 注入

- **别名/批量**：同一字段用多个 alias 或数组批量请求，可能绕过按请求计数限流/爆破/枚举；只在授权范围内、控制请求量、避免 DoS。
- **嵌套/递归/复杂度**：深层嵌套、循环关系、字段重复、超大列表/分页；可能 DoS；只做最小复杂度证明，不把 DoS 当解法，注意目标约束。
- **指令/变量**：`@include`/`@skip`、fragment、变量类型/默认值、重复字段；检查服务端是否按预期校验/限流。
- **字符串插值/查询拼接**：服务端用用户输入拼接 GraphQL 查询（如内部服务客户端）导致查询结构改变/字段注入；与直接发给 GraphQL 端点的“注入”不同。
- **resolver 注入**：接受字符串的字段进入 SQL/NoSQL、模板、命令、文件路径、URL 解析、HTTP 客户端/反序列化；按消费者转 [sql-injection.md](sql-injection.md)、[ssti-template-injection.md](ssti-template-injection.md)、[url-parse-ssrf.md](url-parse-ssrf.md)、[file-inclusion-path-traversal.md](file-inclusion-path-traversal.md)；不要只因为响应有报错就宣称注入。
- **SSRF/内网/文件**：`url`/`callback`/`webhook`/`import`/`avatar` 类字段可能让服务端取 URL 或读文件；验证目标实际外连/读文件，遵守授权。
- **GraphQL 特有认证/CSRF**：GET 查询/简单请求可能绕过 CSRF 防护；cookie 认证的 GraphQL 端点可被跨站表单/导航触发查询（能否读响应取决于 CORS/浏览器）；只做有证据的验证。
- **持久化查询/APQ**：服务端是否允许任意 query、哈希映射是否可污染/绕过；先确认支持方式。

## 4. 验证协议

1. 先拿到正常 schema/查询与响应基线；确认 endpoint、认证上下文与错误格式。
2. 每项发现单独验证：schema 暴露（内省/字段建议）、字段级越权（受保护数据）、mutation 越权（动作/flag）、批量/限流（有限、非 DoS）、resolver 注入（消费者行为/数据/回调）。
3. 对越权：同时测试未认证/普通用户/目标对象；负对照（无权限字段、另一对象、去掉 alias/变量）；证明服务端返回真实数据而非公共字段。
4. 对注入/SSRF/文件：按消费者验证实际读取/请求/副作用；错误/空值/超时不算成功。
5. 记录查询文本、变量、auth 上下文、响应字段、请求量、限流/复杂度限制、目标版本/框架；本地/远端分开。
6. 避免 DoS/大规模爆破/拖库；若必须验证批量限流，使用最小请求数并说明非破坏性。

## 5. 失败边界与反例

- 内省关闭、字段级授权、查询深度/复杂度/速率限制、query allowlist、WAF 会限制利用；不要因 `__schema` 报错就判定端点无 GraphQL。
- 别名/批量成功不等于绕过限流；HTTP 200/`errors` 与业务成功要区分；GraphQL 常返回 200 即使局部错误。
- 字段返回空/隐藏不等于有权限；跨租户/跨对象访问要证明数据属于目标对象。
- resolver 输入进 DB/命令/URL 不自动等于注入/SSRF；需看参数化、白名单、协议限制与实际副作用。
- 查询语法错误/500/超时可能来自限流/复杂度/网络，不是注入成功；不要用递归 DoS 测试替代证据。
- GraphQL 端点的 CSRF/GET 问题依赖认证方式、CORS、SameSite；不是所有 GraphQL 都可用。
- 不要把客户端的 GraphQL 查询文档/字段名直接当服务端授权；schema 是攻击面线索，不是漏洞证明。

## 6. 检查清单

- [ ] 已发现 endpoint、协议形态、认证上下文与正常查询/错误基线；内省/字段建议/客户端 schema 已核对。
- [ ] 已列出敏感 query/mutation/字段、对象 ID/嵌套关系与归属检查；测试字段/对象/操作越权并做负对照。
- [ ] 已检查 alias/批量/变量/指令/持久化查询与限流/复杂度边界（非破坏性）。
- [ ] 已检查 resolver 的 SQL/模板/命令/文件/URL/反序列化消费者，并按对应卡验证。
- [ ] 已证明受保护数据/动作/flag 或实际消费者副作用；记录版本/限流/失败边界与本地/远端。
