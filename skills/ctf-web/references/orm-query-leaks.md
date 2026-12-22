# ORM Leaks：搜索/过滤字段语义与类型混淆

用于高难度 Web 数据泄漏：应用把用户输入映射为 ORM 的**字段/操作符/关系路径**，形成对敏感列的布尔/时间/错误 oracle（即使没有 SQL 注入）；以及 Prisma 等对象式 ORM 的输入类型混淆导致的认证绕过。SQL/NoSQL 语法注入见 [sql-injection.md](sql-injection.md)；GraphQL 过滤/批量见 [graphql.md](graphql.md)；认证/重置令牌见 [auth-access-control.md](auth-access-control.md)。

> 边界：本卡综合 2025 年 ORM Leak 研究（elttam 2025、PortSwigger Top 10 2025、Armour Infosec CC BY 4.0）与 NoorQureshi/security-skills（MIT）并**原创改写**；未在单题会话中逐项复现。此类技术通过应用搜索/过滤接口逐字符提取密码/令牌/2FA 秘密，**只可在自己拥有/明确授权的目标与测试账号上验证**；不写题名/WP/flag/实例地址；不提取无关真实用户数据、不批量拖库。**响应差异不等于数据泄露**；需可重复的 oracle 与受控验证。

## 1. 版本与适用性（先核对）

- **研究窗口**：2025 年 ORM Leak 系统化（elttam：Django、Prisma、Beego、Entity Framework/OData、Ransack/ActiveRecord、Sequelize 等）与 2025 年实际案例（Harbor CVE-2025-30086、Directus CVE-2025-64748）；旧式 NoSQL/基础过滤器注入仅作相邻背景，不重复。
- **直接易受影响的 ORM**：Django ORM（动态 lookup/字段名进入 `filter(**{key: value})`）、Prisma（用户可控 `where` 对象/操作符）、Beego ORM（`Filter(filter_expression, value)` 用户可控）。**需应用层 glue**：Entity Framework + 动态 LINQ/OData、Ransack、Sequelize 字符串→操作符映射；Directus/搜索实现把敏感字段纳入可搜索列。
- **具体修复/版本**：Harbor CVE-2025-30086 在 **v2.14.0** 完成最终修复；v2.13.0 的 deny-list 与 v2.13.1-rc1 的单 `__` 限制均被 Beego 表达式解析绕过；Beego `parseExprs` 在文章时点最新 v2.3.8 仍存在（应用应限制可过滤字段与操作符，而非只靠 ORM 修补）。Prisma 类型混淆与 Express 解析：**Express 4.x 查询解析默认 extended**，**Express 5.x 默认 simple** 但常被显式启用 `extended: true`；`cookie-parser` 启用时 JSON cookie（`j:` 前缀）可把字符串变成对象；URL-encoded body 同理。
- **数据库/排序条件**：SQLite `LIKE` 默认大小写不敏感（Django `__startswith` 失去大小写敏感，`__regex` 可保留）；MSSQL 默认排序规则（如 `SQL_Latin1_General_CP1_CI_AS`）不按字节序（符号/大小写交错），基于 ASCII 序的二分可能得到错误结果；MySQL/PostgreSQL 排序/正则/时间行为不同。先确认 DB/排序规则。
- **不适用/已修复**：过滤字段/操作符 allowlist、把敏感字段排除出可筛选集合、严格类型校验（输入必须为字符串/禁止对象）、关闭 extended/JSON cookie、修复版本/补丁；OData/Ransack 等需按配置核对。复核触发：ORM/框架版本、Express parser 配置、DB collation、修复/CVE、搜索功能变更。

## 2. 找 ORM Leak 面

- 搜索/过滤 UI/API：`?q=`、`filter`、`search`、排序、范围、模糊、关系过滤、GraphQL/List/Export 参数；是否允许用户控制**字段名/操作符/关系路径**，还是仅固定字段的值。
- 源码/契约：查看 ORM 调用、动态 key 构造、Ransack/OData 配置、Data Model 字段（密码哈希/salt/token/reset token/2FA secret/内部备注/租户 ID）；前端可能暴露字段名/操作符。
- 类型入口：JSON body、URL-encoded body（`extended`）、query string、cookie（`j:` JSON cookie）、GraphQL 变量；Prisma 等对象式 ORM 是否把字符串输入当对象使用；Express 版本/设置。
- 先建基线：合法查询的命中/未命中文案、状态码、响应长度、时间、错误；确认哪些参数进入 ORM、哪些字段可过滤、CSRF/鉴权/速率限制。
- 模型：把“正常过滤字段 + 未知值”变成“敏感字段 + 条件”的 boolean/时间/错误 oracle；区分字段替换、关系遍历、操作符切换、类型混淆。

## 3. 利用手法

- **字段替换**：将合法字段名替换为敏感字段（或 `敏感字段__操作符`），观察结果/长度/时间；例如搜索/列表接口的 `filter` 字段来自用户。先证明固定字段可查，再尝试敏感字段；不要盲扫全表。
- **关系遍历**：Django/Beego 风格双下划线关系（`created_by__user__username__contains`、多对多/外键）；从可列对象 pivot 到关联对象秘密；Prisma/其他 ORM 的关系过滤语法按实现。
- **操作符降级/绕过**：deny-list 只检查首段时，用非关系字段+敏感字段组合（如 Beego `email__password__startswith` 解析为后段生效）绕过；只允许单 `__` 时利用应用值→操作符映射（模糊 `~` → `__icontains`）等；被禁用字符串操作符时仍可能保留比较操作符（`gt`/`lt`/范围）做二分。
- **Prisma 类型混淆认证绕过**：假定输入为字符串的 `where: {resetToken: req.body.resetToken}` 可传对象 `{not: ...}`/`{contains: ...}`；通过 JSON、`extended` URL-encoded、JSON cookie 注入对象；`not` 可匹配任意非指定值、`contains` 避免命中第一个用户；需目标端点把输入直接放进 Prisma filter 且无类型校验。
- **Oracle 通道**：存在/不存在、结果数量/长度、响应时间（Prisma 时间盲、`plormber` 思路）、ReDoS/正则错误（MySQL error-based）、错误/状态码；按 DB/ORM 选择；控制速率/请求数，优先允许的布尔/长度。
- **数据提取**：先测单字符/单条件，再 binary/prefix 搜索；记录每个字符的请求与判据；只取题面所需（如重置 token/角色/2FA secret/flag）；注意大小写/排序/编码/截断。
- **边界**：不是 SQLi（不应注入 SQL 语法）；若字段值进入 raw/拼接 SQL 则按 SQLi；若输入被 ORM 参数化，仍可能因字段选择/类型混淆产生 leak。

## 4. 验证协议

1. 确认目标端点/ORM/字段映射与基线；用测试账号与可控数据（不要用真实用户）验证 oracle。
2. 先证明“可过滤字段/合法查询”与敏感字段的可区分响应/时间；做负对照（固定字段、无权限字段、关闭 filter、换 DB 排序）。
3. 对类型混淆：验证 JSON/URL-encoded/JSON cookie 能实际变成对象并被 Prisma 接受；证明认证绕过/访问到目标账号；负对照（无对象注入/类型校验开启）。
4. 逐字符提取时记录算法/请求数/误报；用已知值验证（先提取自己的可控字段）；再提取题面目标；不批量拖取无关数据。
5. 记录 ORM/框架/Express/Node/DB/排序规则版本、字段/操作符/关系、响应判据、限流/CSRF/认证、修复/补丁状态；本地同版本复现优先。
6. 不 DoS/不刷爆接口；出错/限流时停止；本地/远端、占位/真实 flag 分开。

## 5. 失败边界与反例

- 应用只允许固定字段/固定操作符、字段 allowlist、敏感字段不参与过滤、类型校验、修复版本（如 Harbor 2.14.0）会阻断；不是所有 ORM/端点都有 ORM Leak。
- Express 5 默认 simple 解析降低 query 对象注入，但显式 `extended:true`/JSON body/cookie-parser 仍可能；不能只凭 Express 版本断言。
- Prisma 类型混淆依赖未校验输入类型/直接传入 `where`；有 Zod/Joi/类型校验/将值强制字符串时可能无效；不要把普通字段搜索当认证绕过。
- Beego 表达式行为依赖版本/补丁；`parseExprs` 修复/应用层 allowlist 会改变绕过；只测合法字段组合。
- 数据库排序规则/大小写/正则/时间行为会令二分错误/误判；SQLite/MSSQL 等需调整；错误信息可能被隐藏。
- 响应长度/时间差异可能来自缓存、排序、限流、无关数据/噪声；需可重复与负对照；no-op 过滤可能返回全量。
- 不要从研究案例直接套用 CVE/版本/端点；不要提取无关真实用户敏感数据；不要绕过授权范围。
- Ransack/OData/其他框架的过滤语法与防御不同；不要把一个 ORM 的 payload 当通用。

## 6. 检查清单

- [ ] 已确认 ORM/框架/Express/Node/DB 版本与过滤字段/操作符/关系/类型入口；明确修复/allowlist/边界。
- [ ] 已验证合法查询与敏感字段 oracle（存在/长度/时间/错误），并做负对照/排序/大小写检查。
- [ ] 已检查关系遍历、操作符降级、deny-list 绕过与 Prisma/JSON/URL-encoded/cookie 类型混淆。
- [ ] 已用可控数据校准提取算法，再按需提取题面目标；记录请求数/判据/限流/错误。
- [ ] 未提取无关数据/未 DoS；本地/远端、占位/真实 flag 分开。
