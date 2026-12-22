# 数据库协议走私、JDBC 与 Cypher 注入

用于高难度数据库/集成题：参数化查询仍可能被**数据库 wire protocol 长度溢出/协议走私**绕过（2024），以及攻击者可控 JDBC URL/连接串的驱动侧 RCE、Neo4j Cypher 注入→数据/SSRF/RCE。普通 SQL/NoSQL 注入见 [sql-injection.md](sql-injection.md)；GraphQL 见 [graphql.md](graphql.md)；SSRF 见 [url-parse-ssrf.md](url-parse-ssrf.md)；反序列化见 [deserialization-java-python-dotnet.md](deserialization-java-python-dotnet.md)。

> 边界：本卡综合 2024–2025 公开研究/课程（Paul Gerste, DEF CON 32 2024 数据库协议走私；NoorQureshi/security-skills MIT JDBC/Cypher；Armour Infosec CC BY 4.0）并**原创改写**；未在单题会话中逐项复现。**Wire protocol 走私需要数 GB 级参数，甚至失败尝试也可能造成资源耗尽/服务崩溃**——只可在本地/可丢弃靶场或明确授权的隔离目标上按最小实验；不在真实系统尝试；JDBC/Cypher 只测授权目标，不连接真实业务库/敏感数据；不写题名/WP/flag/实例地址。

## 1. 版本与适用性（先核对）

- **数据库 wire protocol 走私（Paul Gerste, 2024）**：利用驱动程序把消息长度写入**固定 32-bit 字段时的截断/溢出**，让参数化查询的边界被错误切分，后续字节被数据库当成新的协议消息/任意 SQL（绕开参数化）。PostgreSQL：`Type(1B)|Length(4B big-endian)`；参数约 `2^32` 字节使长度回绕；NOP-sled/`'Q' 00` trampoline 解决偏移；MongoDB（Rust `mongodb` crate）类似，BSON/消息长度回绕。
  - **驱动版本/漏洞**（以研究披露/当前 advisory 为准）：PostgreSQL 客户端——Go `pgx` 修复于 4.18.2/5.5.4；C# `Npgsql` 修复于 4.0.14/4.1.13/5.0.18/6.0.11/7.0.7/8.0.3；Go `pg`/`pgdriver`/`pq` 在发布时未修；Java `pgjdbc` 不易受；`pgjdbc-ng`/`r2dbc-postgresql` 有漏洞但研究认为不易实际触发；JS `pg`/`pogi`/`postgres`/`@vercel/postgres` 有混合漏洞但研究认为不易触发。MongoDB Rust driver crate 修复于 2.8.2；Python/Go/Java/JS MongoDB 驱动未发现可实际利用。
  - **前提**：应用允许超长参数（数 GB 级）进入参数化查询；实际路径/内存/网关/DB 限制可能阻止；研究指出驱动/数据库/系统版本敏感；部分驱动修复/不可触发。**资源耗尽风险极高**，仅本地/隔离靶场，不应向真实目标发送。
- **JDBC/连接串攻击**：应用允许控制 JDBC URL/host/port/驱动参数（测试连接、数据源配置、ETL/报表/集成工具）。驱动在连接时执行危险特性：H2 `INIT=RUNSCRIPT`/`CREATE ALIAS`→JVM RCE；MySQL 恶意服务器 + `allowLoadLocalInfile`/`autoDeserialize`/`queryInterceptors`→读文件/反序列化；PostgreSQL `socketFactory`/`socketFactoryArg`→加载攻击者类；不同驱动/版本有属性 allow/deny 差异；无真实 DB 也可触发；需要 classpath/gadget/出站/网络条件。驱动属性白名单/修复/安全版本会改变；以目标驱动版本/allowlist 为准。
- **Cypher 注入（Neo4j）**：用户输入拼接进 Cypher（登录/搜索/过滤）；可 auth bypass、UNION/图遍历读数据、`LOAD CSV FROM`→SSRF、`apoc.load.*`/`dbms.*`→SSRF/RCE（若 APOC 安装/配置允许）；`APOC`/`LOAD CSV`/权限/配置因 Neo4j/APOC 版本与部署而异；旧式基础 Cypher/SQLi 训练数据只作背景，重点现代图数据库/集成链。
- **复核触发**：DB/驱动版本、wire protocol 修复/advisory、JDBC 属性 allowlist、Neo4j/APOC 配置、出站/网络/权限；复核触发：新 CVE/驱动版本、APOC/Neo4j 更新、目标连接配置变化。

## 2. 数据库 wire protocol 走私

- **识别**：应用参数化查询但仍可能受协议走私影响（说明参数化并非绝对）；目标栈是 PostgreSQL/MongoDB 及上述驱动版本；应用可接受超大参数（长度/上传/请求体/DB 参数）并传给查询；有足够资源/内存/本地靶场。
- **机制**：驱动计算长度→截断/回绕（如 32-bit）→数据库只读短长度→后续参数内容被当新协议帧（如 PostgreSQL `'Q'` simple query、MongoDB 命令）；攻击者控制参数内容放置完整 SQL/命令；NOP-sled/trampoline 解决偏移未知。
- **安全实验**：仅本地/隔离容器、明确授权靶场；先核对驱动版本/修复；不要向生产/共享 DB 发多 GB 负载；评估内存/OOM/超时/重启风险；准备快照/清理；即使失败也可能崩溃；最小化尝试；记录大小/内存/时间。
- **验证**：本地复现参数化绕过：通过该参数执行一条受控、可观察的 SQL/命令（如创建测试表/受控写入），再证明不是应用层普通 SQLi/参数拼接；负对照：修复驱动/禁用参数化/同驱动非漏洞版本/正常长度；记录驱动/DB/OS/版本、资源限制与边界。
- **失败边界**：驱动已修/不易触发（Java pgjdbc、JS 等）、参数长度/请求体/内存限制、DB 拒绝/断连、系统 OOM/超时、无法放置协议帧、网络/代理限制；实验风险高，不应在真实目标尝试；不是所有参数化都可走私。

## 3. JDBC/连接串与驱动侧执行

- **入口**：测试连接/数据源/ETL/报表/集成工具/驱动 URL 参数/主机端口可控；观察出站连接/错误/回调；确认是否允许自定义 URL/属性。
- **H2**：`INIT=RUNSCRIPT FROM ...`/内联 `CREATE ALIAS` 等 → JVM 代码执行；需要 H2 驱动/可写/可执行/网络；优先本地/授权；验证命令/文件/回调。
- **MySQL**：恶意 DB 服务器（`allowLoadLocalInfile`/`autoDeserialize`/`queryInterceptors`）→客户端文件读取/deserialization；需要连接出站到攻击者/可控服务器、驱动版本/属性允许、classpath gadget；结合 [deserialization-java-python-dotnet.md](deserialization-java-python-dotnet.md)。
- **PostgreSQL/其他**：`socketFactory`/`socketFactoryArg` 等类加载/属性链；驱动 allowlist/版本；需可实例化类/类路径；不要假定所有驱动可用。
- **边界**：属性 allow/deny 因驱动/版本而异；修复版本/禁止自定义 URL/白名单/无出站/无 gadget/无 H2 可阻断；不要把“连接失败”当无执行（可能已触发 INIT/文件读）；不要连接真实业务库/读取无关数据。

## 4. Cypher 注入（Neo4j）

- **识别**：Neo4j/Bolt、`MATCH`/`RETURN`/`Cypher` 错误、Neo4j 库/驱动/APOC、登录/搜索/过滤拼接；确认输入进入查询。
- **利用**：auth bypass/谓词注入、UNION/标签/属性枚举、关系遍历读数据；`LOAD CSV FROM`→SSRF/内部服务；`apoc.load.json`/`apoc.load.jdbc`/`dbms.*`→SSRF/文件/RCE（若 APOC 允许）；注释 `//`；输入上下文（属性 map/WHERE/字符串）决定 break-out。
- **验证**：证明返回无权数据/绕过登录/受控 SSRF 回调/flag；负对照（参数化查询/禁用 APOC/LOAD CSV/无权限）；不要 DoS/拖库/读取无关数据；记录 Neo4j/APOC 版本/配置/权限/网络。
- **边界**：参数化/查询白名单、APOC/LOAD CSV 禁用、权限/只读/沙箱、出站限制、Neo4j 版本/插件缺失会阻断；错误注入不证明可利用。

## 5. 验证协议与边界

1. 先确认目标类型/版本/驱动/入口/授权范围；wire protocol 只在本地/隔离靶场；JDBC/Cypher 在授权测试环境。
2. 用最小、可观察效果验证（测试表/受控文件/命令/回调/数据/flag）；负对照：修复版本、白名单、参数化、禁用 APOC、正常长度、无出站。
3. 记录 DB/驱动/Neo4j/APOC/OS/版本、配置、请求/连接/大小/资源、影响与边界；本地 vs 远端、占位/真实 flag 分开。
4. 资源安全：wire protocol 不在真实目标尝试；JDBC 不连真实业务库；Cypher 不拖库/DoS；清理测试状态；不读取无关数据。
5. 不复制研究 payload/代码/大负载；只写方法/版本/边界；来源引用与许可按外部来源文档。

## 6. 失败边界与反例

- 驱动已修复/不易触发/参数受限/内存/网络/DB 限制会阻断或造成 OOM/崩溃；wire protocol 走私不是常规可选测试，真实目标禁用。
- JDBC 属性 allowlist/修复/无出站/无 H2/无 gadget/classpath 缺失会使攻击失败；“连接失败”不证明未执行；需要实际文件/命令/回调证据。
- Cypher 参数化/白名单/APOC 禁用/LOAD CSV 禁用/只读/无权限/出站限制会阻断；普通 SQLi payload 不适用于 Cypher；Cypher 注入不等于 RCE。
- 单次错误/连接重置/超时/回显变化不证明成功；需可重复影响与负对照。
- 研究中的驱动版本/产品/配置特定；不要套到所有 PG/Mongo/JDBC/Neo4j；不要用旧式 SQLi 训练数据替代。
- 资源耗尽/崩溃/数据损坏/真实业务库访问均不可接受；只在隔离/授权范围最小验证。
- 公开研究/课程（无许可/CC BY/MIT）只做原创方法综合与引用，不复制 payload/代码/大负载。

## 7. 检查清单

- [ ] 已确认 DB/驱动/Neo4j/APOC/JDBC 版本、入口、修复/advisory 与授权/隔离条件。
- [ ] Wire protocol：仅本地/隔离复现，核对驱动版本/大小/偏移/资源/负对照；不在真实目标尝试。
- [ ] JDBC：确认可控 URL/属性、驱动 primitive、出站/classpath/allowlist；证明文件/命令/回调，非仅连接失败。
- [ ] Cypher：确认输入上下文/版本/APOC/权限；证明越权数据/SSRF/flag，做参数化/禁用负对照。
- [ ] 未拖库/DoS/读无关数据；记录版本/配置/影响/边界；本地/远端分开。
