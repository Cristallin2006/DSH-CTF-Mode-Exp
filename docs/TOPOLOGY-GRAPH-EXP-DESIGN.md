# 实验版拓扑图与探索地图设计

状态：**Phase 0、Phase 1 与 Phase 2 核心闭环已实现（`0.8.0-exp.10`）**：支持三源融合采集（`analysis-state-exp` 直连同步 + 宿主只读文件指纹/ZIP 成员血缘 + 升级版 Web/Reverse/Artifact/Service 四域适配器）、Shell 变量与 `cd` 解析、`readelf`/`objdump` `CALLS` 调用边、确定性探索阶段簇（Episode DAG）折叠、覆盖账本（`topo_coverage`）自动生产、`frontier` 前沿查询、非零 `risk` 复核队列、历史会话幂等 Backfill，以及自左向右分层 DAG 与跨图联动只读 UI。Web 本地透明录包代理、Solver 只读查询与 A/B 效率对比仍待后续阶段实施。
范围：`DSH-CTF-Mode-Exp` / `ctf-mod-exp` profile。正式 `web` profile、3080 服务、正式 `DSH-CTF-Mode` 仓库保持不变。  
基线：现有实验版为固定 `supervised`：**主会话是监管指挥（兼复核），唯一一个 primary Solver 负责解题**；没有独立 supervisor、没有 Observer，`max_parallel=1`。本方案不增加第三个 agent。

---

## 0. 结论摘要

1. **不新增“审查 agent”。** 审查仍由现有的主会话监管承担；它是主解题之外的第二个已有角色，不是第三个角色。
2. **新增的是一个宿主服务，不是 agent。** 新服务监听 DSH 的 `tools/result` 事件、读取分析证据，自动产生互不干扰的：
   - **目标图（Target Graph）**：目标有什么实体、关系、状态；
   - **探索图（Exploration DAG）**：做过什么尝试、证据、失败分支、假设和决定；
   - **覆盖记录（Coverage）**：哪些范围真正看过，哪些没看过/没记录。
3. **观察实时更新，复核异步进行。**
   - 工具结果产生后，宿主自动更新观察层；
   - 主会话监管只审**增量、语义和高风险项**；
   - 未复核项保留 `unreviewed` 状态，不阻塞 Solver 或 UI；
   - 复核结果是 `reviewed`，不等于 `verified` 或目标 `accepted`。
4. **准确性来自多层结构，不来自“再叫一个模型审查”**：
   - 确定性工具输出解析 + 证据引用；
   - 稳定 canonical ID + 保守合并；
   - 覆盖状态与冲突/过期检测；
   - 高风险管理 + 监管的只读复核；
   - 人处理例外和最终接受。
   - 自由文本/LLM 提取只能产生 `hypothesis`，不得直接成为 `observed fact`。
5. **对单题效率的正确定位**：图本身是观察界面；真正可能帮助解题的是：
   - 主会话监管在规划周期用 `overview/frontier` 避免重复尝试；
   - Solver 在明确授权后可只读查询局部图和前沿；
   - 图让失败分支、覆盖缺口和证据在长任务/上下文压缩后仍可恢复。
   单看可视化 UI 不会自动提高模型解题率；需要做 A/B 对比。

---

## 1. 现状、目标与非目标

### 1.1 现有架构

| 角色/层 | 现状 | 本方案中的变化 |
|---|---|---|
| 主会话 | 实验 profile 的**监管指挥**；能读/检索、方法检索、编排、steer、review、收尾；不能直接执行目标工具 | 仍是监管；增加对拓扑增量的异步复核职责 |
| 唯一 primary Solver | 执行分析、调试、利用、验证；有宿主加载的 skill/方法卡；不继承主会话完整历史 | 不变；其工具结果成为拓扑事件来源之一，不直接维护 canonical graph |
| analysis-orchestration | 执行层；单主 Solver、`max_parallel=1`、无 Observer | 不新增 agent；不改变既有门禁 |
| 共享记忆 | `analysis-memory`：事实、假设、实验、证据、失败边界；主会话复核发布 | 仍是事实与证据的源；拓扑引用它，不复制一份新的“真相” |
| `dsh_target_map` | 可选主会话工具；索引已复核记忆、目标依赖与工作覆盖；无自动扫描、无可视化 | 保留原义，不改成实时图；拓扑服务是操作层的独立图 |
| 宿主执行层 | 编排、事件、资源、取消 | 新增**拓扑投影服务**（宿主代码，不是 LLM agent） |
| 人 | HITL；当前通过对话/重启等介入 | 增加只读拓扑看板；通过对话给出提示，默认不直接编辑事实 |

### 1.2 目标

- 为 Web、Reverse、Pwn、Crypto、Misc 等 CTF 场景自动生成**多域目标拓扑与探索拓扑**；
- 不依赖 Solver 的“记住更新图”；工具事件即可产生结构；
- 图能实时显示当前观察到什么、尝试过什么、哪些事实/边尚未复核、哪些覆盖只有部分；
- 监管能在 Solver 运行/等待期间做**小批量、增量、可审计**的审查；
- 图能被人机协同使用：人类看得懂，监管可查询，必要时 Solver 只读使用；
- 不增加 agent 数，不破坏现有监督门禁，不污染正式 profile；
- 可回放、可重建、可删除/重建，不制造第二个不可审计的事实体系。

### 1.3 非目标

- 不自动证明漏洞、不自动提交 flag、不代替主目标接受；
- 不把自由文本全部喂给后台 LLM 抽取成“Fact”；
- 不引入 Neo4j、Graphiti、Postgres 或外部 MCP 服务作为第一版硬依赖；
- 不引入独立 Reviewer/Observer agent；
- 不让图授予工具权限、网络权限、资源租约或完成判定；
- 不修改正式 3080 profile 或正式包代码；
- 不自动扫描未见入口；只记录实际发生的操作和覆盖状态。

---

## 2. 从参考系统学习什么

以下只采用与“单题、双角色、实时准确图”相关的模式，不照搬它们的完整栈。

| 参考系统 | 值得借鉴的机制 | 本方案采用/取舍 |
|---|---|---|
| **RedAmon** | 两张图的分离：Attack Surface Graph 表示“目标存在什么”，EvoGraph 表示“agent 做过什么”；两图以带类型的关系桥接；覆盖状态有 `complete/partial/no_input/failed`；双内存先快后慢，图写入异步且幂等；多租户在查询层强制 scope | 采用双图分离、桥接关系、覆盖状态、宿主过滤/幂等/scope；第一版不引入 Neo4j，不复制完整渗透本体 |
| **ARTEX-CC** | 探索图作为任务板：Goals / Intents / Facts / Findings / Hints / Coverage；规划周期开始/恢复时先读 `graph_overview`；录包代理把 finding 绑定到请求-响应证据；实时 Web UI；多实例用 intent claim/lease 和 changes | 采用“图用于下一个规划周期”、证据绑定、覆盖账本、增量拉取/实时 UI；不引入 MCP/Postgres/独立 agent；当前只有一个主 Solver，不需要 claim/lease |
| **Heimdall-agent** | 完整 DAG 保留过程；压缩 map 只回传关键认识；失败尝试记为 `tried-miss`，新证据出现后可重新判断 | 采用探索 DAG + 压缩 overview；采用可重开的失败记录，不把“失败”永久删除或永久判定 |
| **PentAGI** | Graphiti/Neo4j 作为可选知识图；Episode 抽取是异步的，需要过滤、实体消解和额外成本；知识图默认关闭 | 采用“LLM 抽取只是可选、异步、低置信来源”；第一版关闭 LLM 自动抽取，不让它成为准确性的基础 |
| **PentestGraph** | 结构化工具输出 → 稳定本体/状态机；领域 schema 先于模型推理 | 采用 Domain Profile + 确定性解析器；不把渗透领域的固定本体强行套到 CTF Web/RE |
| **D-CIPHER** | Planner、多个 Executor、Auto-prompter 的角色分离；Auto-prompter 通过探索动态生成 prompt；消融显示收益依模型/基准而异 | 采用“同角色清晰、独立上下文”和数据驱动评估；**不**推导“增加审查角色必然更好”；当前监管已承担 Planner 与 review，无需第三个角色 |
| **ai-pentester** | CorrelationAgent 专门做证据关联 | 不新增该 agent；把可由规则完成的关联放到宿主，把语义争议交给监管复核 |
| **Intentest / MazeRunner（清单）** | Fact-Intent DAG；Intent 状态转换后再产生 Fact；Task/Clue 的记录持久化 | 采用探索状态与目标图分离、尝试状态可追踪；不采用其完整论文框架 |
| **LangGraph** | 图状态机、checkpoint、时间旅行 | 仅借鉴可恢复/可回看概念；不替换 DSH 现有 orchestration，不引入第二套调度器 |
| **ARC / dag-agent-orchestrator** | 图黑板驱动调度、严格 DAG | 只借鉴状态外置；本方案图服务不调度 Solver、不派单、不控制并发 |

**关键结论**：最成熟的系统都同时具备“确定性摄取”“目标图/探索记录分离”“证据链”“覆盖状态”四件事。单独的审查 agent 只能补上其中一小部分语义质量，无法替代这些基础。

---

## 3. 总体架构

### 3.1 角色边界

| 角色 | 可见/可做 | 不可做 |
|---|---|---|
| **主会话监管（现有）** | 读图、读证据、检索、复核增量、`overview/frontier`、在 orchestration 中 steer/followup；继续方法检索与派单 | 不能直接执行目标工具；不能直接改 canonical 图；不能做目标接受 |
| **唯一 primary Solver（现有）** | 执行工具、分析、利用、验证；把工具结果交给宿主采集；可通过显式授予的只读工具查询局部拓扑 | 不取得图写权限，不获取全局记忆写权限，不越过 `max_parallel=1` |
| **拓扑服务（新增宿主组件）** | 监听工具结果、执行域适配器、去重/校验、写投影与事件日志、提供只读查询和 UI 数据 | 不调用模型、不执行工具、不派单、不改变预算/租约、不自动扫描 |
| **人（HITL）** | 查看拓扑、覆盖和复核状态；通过既有对话注入提示/约束；最终裁决例外 | 默认不直接写 canonical 图；不把 UI 点击变成目标操作 |
| **Observer** | 当前实验版不开放 | 不新增；零工具 Observer 也不能作为独立证据审查者 |

**没有独立的“审查 agent”。** 拓扑的审查由现有主会话监管完成；宿主负责确定性校验。

### 3.2 组件

1. **ToolEventTap（宿主事件采集）**
   - 新 exp 插件监听 DSH 的 `tools/result`（或同等的工具最终结果事件）；过滤出属于当前 exp 任务、当前 primary Solver 的调用。
   - 仅用宿主事件，不从 Solver 的报告文本“猜图”；报告只作为待复核语义来源。
   - 事件包含：`tool name`、结构化参数、最终结果、call id、agent/session 归属、父任务和代次。
   - 不把原始大输出/秘密全量抄入拓扑存储；只保存结构化对象和证据引用。

2. **DomainProfile Registry**
   - 通用 profile 始终存在：提供 Fact/Hypothesis/Attempt/DeadEnd/Artifact 和覆盖语义。
   - Web/Reverse/Pwn/Crypto/Misc 等 profile 按观察动态挂载；可由一个任务启用多个 profile。
   - 每个 profile 包含：节点/边类型、canonical ID 规则、解析器、验证器、风险规则、UI 显示信息、fixture/版本。
   - 解析器是普通代码，不是 Agent；解析器版本写入事件/节点元数据，便于重放和定位。

3. **EventStore / Projector**
   - 追加式事件日志是操作层源；
   - 节点/边/覆盖/复核表由 projector 生成；
   - 投影可重建（事件序号、幂等 event_id、目标代次）；
   - 事件写入不阻塞 Solver 工具结果返回；写入失败入重试队列并显示降级状态。

4. **Topology Service（读模型）**
   - 提供有界 `overview`、`view`、`frontier`、`diff`、`coverage`、`review_queue`；
   - 解析当前任务、目标代次和当前 Solver 归属；
   - 对秘密/凭据做拒绝或脱敏；
   - 对标签和用户可见文本做 UI 转义。

5. **UI 面板**
   - 读取拓扑读模型；只显示 `ctf-exp` 会话；
   - 第一版是只读可视化 + 复核队列/证据定位；
   - UI 不直接写 canonical 图，不派单，不触发目标请求。

6. **现有共享记忆与 target-map**
   - 不修改其数据契约；
   - 重要结论仍由监管写入 `analysis-memory`（含证据）；
   - 拓扑节点/边记录 `memory_refs` 和 `evidence_refs`；重要已复核事实可双向跳转；
   - `dsh_target_map` 继续是其自己的高层索引，不拿来承载实时工具事件。

### 3.3 数据流

```text
主 Solver 执行工具
        │
        ▼
DSH tools/result 事件
        │ 过滤：当前 task / target generation / primary Solver
        ▼
ToolEventTap ──→ Domain adapters ──→ 规范事件
        │
        ├─→ 追加事件日志（SQLite）
        │
        ├─→ Projector ─→ 目标图 / 探索 DAG / 覆盖 / 复核队列
        │
        ├─→ Topology Service ─→ 主会话监管（overview / review）
        │                    └→ UI（只读增量）
        │
        └─→ 证据引用：analysis-state-exp、analysis-memory（不复制原文）
```

主会话监管仍在自己的 orchestration 周期里工作；它通过已有工具和新增只读/复核工具读取图，不需要新的 agent 或新的调度循环。

---

## 4. 数据模型

### 4.1 两个图加一个账本

**A. 目标图（Target Graph）**

面向领域实体的结构图：

- Web：`web.host`、`web.service`、`web.endpoint`、`web.parameter`、`web.auth_context`、`web.session`、`web.object`、`web.technology` 等；
- Reverse/Pwn：`rev.binary`、`rev.section`、`rev.function`、`rev.data`、`rev.constraint`、`pwn.protection`、`pwn.primitive`、`pwn.gadget`、`pwn.offset` 等；
- Crypto：`crypto.scheme`、`crypto.parameter`、`crypto.oracle`、`crypto.equation`；
- Misc：`misc.artifact`、`misc.layer`、`misc.transform`、`misc.format`；
- 其他任务先落入通用 `artifact` / `unknown`。

**B. 探索 DAG（Exploration DAG）**

面向推理过程：

- `Goal`：任务目标/临时期望；
- `Intent`：准备尝试的计划项；
- `Attempt`：一次工具执行或一组明确尝试；
- `Observation`：工具/实验记录；
- `Finding`：找到的具体结果，附证据/状态；
- `Hypothesis`：待验证假设；
- `Decision`：监管/人的决策点；
- `TriedMiss` 作为尝试结果/状态，不一定是永久删除的节点。

边：`DERIVED_FROM`、`SUPPORTS`、`REFUTES`、`TARGETS`、`YIELDS`、`SPAWNED_BY`、`BLOCKED_BY`、`PROVES`、`NEXT` 等。  
“Fact”只允许来自确定性工具输出或已复核记忆；“Hypothesis/DeadEnd”不得冒充 Fact。失败尝试保留条件与证据，有新证据时可复核重开。

**C. 覆盖账本（Coverage）**

独立于节点/边，记录每个**表面/模块/角色**的覆盖状态。采用 RedAmon 的区分：

- `complete`：确实检查完它拿到的全部对象；
- `partial`：部分完成，原因必须写；
- `no_input`：有输入但没有可检查对象；
- `failed`：无法检查；
- `not_recorded`：没有覆盖记录，不能当作“查过且没有发现”。

覆盖记录至少要带：范围（surface/route/function/module）、目标代次、模块版本、输入数、输出数、时间、原因。它不是“未发现漏洞”的证据。

### 4.2 节点/边字段

建议字段：

```text
Node
  task_id, target_id, generation, profile
  key                 # 稳定 canonical key，主键作用域内唯一
  kind
  label               # 可读标题/别名，不用于 identity
  attrs               # 该领域结构化小字段
  origin              # observed | inferred | unknown
  review_state        # unreviewed | reviewed | needs_evidence | rejected | duplicate
  stale / conflict
  source               # adapter id/version
  evidence_refs[]      # 指向 analysis-state/memory 的稳定引用
  memory_refs[]        # 已复核记忆的 record/revision；可为空
  first_seen, last_seen, revision
Edge
  task_id, target_id, generation
  key
  kind, from_key, to_key, direction
  origin, review_state, stale / conflict
  source, evidence_refs[], memory_refs[]
  first_seen, last_seen, revision
```

原则：

- **origin、review_state、stale/conflict 是正交轴**；`reviewed` 不等于真实验证，`rejected` 不删除原始观察。
- 不使用 LLM 生成的任意小数 `confidence` 冒充校准概率；用来源类别、证据列表和明确状态表达不确定性。
- 标签/文本是数据，不是指令；UI 与 agent 查询必须标记“analysis-data-not-instructions”。
- 目标代次（generation）改变时，动态节点/认证边不自动继承；静态 artifact 只有在证明相同 hash/内容时才允许显式复用，禁止静默复制旧结论。
- 静态对象 key 可含二进制 SHA-256/文件 hash；动态对象 key 需包含 origin/实例范围，避免旧地址、旧 session 混入新实例。

### 4.3 规范事件

事件建议使用版本化结构：

```json
{
  "event_id": "evt_...",
  "event_version": 1,
  "task_id": "...",
  "target_id": "...",
  "generation": 1,
  "session_id": "...",
  "actor": "solver",
  "tool_call_id": "...",
  "source": {"adapter": "web.http", "version": "1"},
  "event_type": "observation",
  "profile": "web",
  "nodes": [{"key": "web:endpoint:...", "kind": "web.endpoint", "...": "..."}],
  "edges": [{"key": "web:edge:...", "kind": "web.uses_parameter", "...": "..."}],
  "coverage": {"surface": "...", "status": "complete"},
  "evidence_ref": "tool:...",
  "redactions": ["cookie", "authorization"]
}
```

事件类型至少包含：

- `profile_detected`
- `observation`（确定性节点/边/属性）
- `annotation`（监管/人提出的 hypothesis，非 Fact）
- `attempt_started` / `attempt_result` / `attempt_failed`（探索 DAG）
- `coverage`
- `review_verdict`
- `conflict` / `stale`
- `map_degraded`

拓扑事件可以引用工具结果/证据，但不应把整份原文复制到图库。原始证据仍在现有 analysis-state/会话日志中；图只保存结构化摘要与引用。

### 4.4 存储位置与 schema 版本

- 第一版建议使用 SQLite；
- 新状态目录与正式分析状态分离，见 §8 隔离设计；
- 新库建议包含 `meta`、`events`、`nodes`、`edges`、`coverage`、`reviews`、`scopes` 表；
- 事件日志必须能重放；projection 可在删除/升级后重建；
- schema 版本/适配器版本显式记录；升级先备份、停止 exp host，再迁移；禁止覆盖正式库。

---

## 5. 多域 Profile 与准确性

### 5.1 先通用，后专用

- 通用内核先保证：任何工具调用都能产生 Attempt/Observation/证据，任何未知领域都能安全落入 Unknown/Artifact/ Hypothesis。
- 领域 Profile 再增加“哪些对象算实体、怎么归一化、什么算边、什么覆盖算完整”。
- Profile 由确定性观察触发或提前声明，**不使用模型猜测题类作为唯一开关**；允许多个 Profile 同时激活（Reverse→Pwn、Web+Traffic、Misc→Reverse 等）。
- 增加新 Profile 不得改变旧 key 的含义；无法确定的合并要留作 suggest merge，交监管复核。

### 5.2 初始 Profile 范围

| Profile | 典型节点 | 稳定 key 原则 | 确定性来源 | 高风险复核 |
|---|---|---|---|---|
| **Web** | host/service、base URL、endpoint、parameter、auth context、session、object、technology | `web:ep:{method}:{origin}{normalized_path}`；Origin 含 scheme/host/port；参数按位置/名称归一化；raw path 保留为属性；**保守合并** | 录包/请求捕获、HTTP 响应、`httpx -json`、`ffuf -json`、HAR、静态路由表 | 认证/越权/权限边、跨表面合并、会改变攻击优先级的推断 |
| **Reverse** | binary、section、function、data、struct、constraint、string | `rev:func:{binary_sha256}:{va_hex}`；**绝不以函数名做主键**；VA 用文件虚拟地址/稳定 RVA；语义名仅属性；动态地址需带实例/代次 | Ghidra/r2 的 JSON 或结构化脚本输出；符号/xref/字符串/类型 | 结构体/数据流/约束语义、跨二进制匹配、把推断写成 Fact |
| **Pwn** | binary、protection、primitive、gadget、offset | `pwn:{binary_sha256}:{type}:{va_hex}`，必要时含模块名/版本 | checksec、ELF/PE 元数据、ROP 工具、GDB 结构化输出 | 原语/可控性/可利用性结论、跨 libc/版本合并 |
| **Crypto** | scheme、parameter、oracle、equation、ciphertext | `crypto:{challenge_stable_id}:{scheme?}:{param_name}`；challenge id 来自任务/目标，不能依赖随机文件名 | 参数提取脚本、SageMath/求解器日志的可验证字段、题面确定性结构 | Oracle/方程假设、参数语义、求解器前提 |
| **Misc** | artifact、file layer、format、transform、hidden stream | `misc:artifact:{sha256}:{step?}`；文件内容 hash 做 identity；路径/题名/扩展名只做 label | `file`、`binwalk`、`exiftool`、hash 链、解码脚本输出 | 套娃变换语义、隐藏流/隐写解释、同一文件的重复层 |
| **Generic** | artifact、unknown、attempt、hypothesis | 稳定 hash 或 `unknown` 安全 key；不强行命名 | 所有工具事件 | 任何从自由文本推断的语义 |

Web 的路径归一化必须**保守**：大小写、百分号编码、重复斜杠、动态 ID、查询参数顺序等只在证明等价时合并；不确定时宁可留下两个节点，附 `alias_candidate`，由监管处理。误合会比多几个节点更破坏准确性和证据边界。

### 5.3 采集等级

每个域按以下优先级接收数据：

1. **工具原生结构化输出**（JSON、meta、schema）——最高确定性；
2. **包装工具/录包代理**（Web 的 HTTP 捕获、Ghidra/结构化脚本包装）——确定性较高，但依赖额外接入；
3. **对已知命令输出做确定性解析**（如 RPC 的 JSON stdout）——可接受，但必须标 adapter/version 和解析覆盖；
4. **自由文本规则/LLM 抽取**——只产生 `hypothesis`/`needs_evidence`，不产生 `observed Fact`；默认关闭；
5. **未解析事件**——保留 Attempt 与原文证据引用，标 `map_coverage=unparsed`。

Web 第一版可选两种捕获方式，在实现前决定：

- **A：本地 recording proxy**：Solver 的 HTTP(S) 流量透明入图；借 ARTEX 的证据绑定方式；需 loopback-only、独立证书/端口、仅实验环境；
- **B：专用 `web_request` 工具/包装**：请求响应的结构化 `meta` 直接入图；Solver 必须使用该工具才有完整 Web 覆盖。

推荐 A 作为 Web 捕获的主方案（不改变 Solver 行为），B 作为无代理/HTTPS 困难场景的替代；无论哪种，Parser 只能读取实际响应/记录，不可凭 URL 猜请求。

Reverse 第一版优先解析实验环境内 `ghidra-core` 的结构化 JSON 输出与调用参数；不要从 LLM 摘要里“恢复”函数或 xref。若现有脚本输出不足，在实验分支提供结构化 wrapper，不修改正式 `ghidra-core`。

### 5.4 合并、冲突和过期

- 同一 canonical key 的多来源更新：**保留来源列表与各来源事实**；属性冲突写 `conflict_present`，不能后来覆盖先前；
- 关键字段（例如 endpoint origin、function hash/VA）不允许不同来源强合并；冲突进入监管队列；
- 目标代次改变：动态节点、会话、认证关系、运行时地址标 `stale`；静态 artifact 只有 hash/内容证据相同才可显式复用；
- 覆盖记录同样按代次失效；新实例不能沿用旧覆盖状态；
- 所有删除/改名/合并以事件记录；不静默删除原始观察和证据；
- RedAmon 风格的“工具没提供事实时保留旧事实”可作为字段合并原则，但必须保留冲突标记。

### 5.5 多场景准确性的验收

- 每个 Profile 有 golden fixture：真实工具 JSON/捕获样本 + 预期实体/边/key；检查合并/不合并、覆盖状态、冲突。
- Web fixture 覆盖编码/大小写/重复参数/动态 ID/认证上下文/Raw path；Reverse 覆盖 VA、重命名、PIE、跨二进制、多个 xref；
- 检查跨 Profile 不互相污染：Reverse→Pwn 的连线可建，但不得把 Pwn 的“原语”写进 Reverse 节点；
- 检查未知 Profile 不会生成虚假的领域语义；只能留下 Generic 观察和待解释项；
- 解析器升级后必须可重放并对比节点/边差异，不能悄悄改变历史 key 的含义。

---

## 6. 更新链路与“实时”语义

### 6.1 更新由宿主完成，不要求 Solver 维护图

- Solver 继续用自己已经有的工具；宿主监听 `tools/result` 并获得工具名、参数、最终结果与 agent 归属；
- 采集器仅记录当前 exp 任务、当前 target generation、唯一 primary Solver 的调用；主会话监管自己的读图/复核工具调用不成为图的业务事件；
- Solver 无图写工具；它的最终报告是证据/语义候选，由监管整理或由宿主按适配器解析；
- 不允许“提示词要求每步调 update_graph”作为实时性方案。现有 Solver 不能写记忆/图，增加这类要求也会造成遗漏和额外 token。

### 6.2 事件源与可靠性

- 事件带 `event_id`、目标代次、call id、来源适配器/版本；
- 追加式事件日志 + 幂等 upsert；
- 工具结果返回路径只做事件入队；projector 在独立异步任务中处理；不因图写入失败阻塞 Solver；
- DB/写入失败进入重试并产生 `map_degraded` 状态；UI 显示“图可能不完整”，不冒充完整；
- 应用重启从持久事件恢复；如 projection 损坏，可从事件重放重建；
- 图库写入不改变目标权限、网络配额、资源租约或 Solver 工作完成状态。

### 6.3 实时性

- “实时”定义为：工具最终结果提交后，宿主事件可被记录和查询；UI 在短间隔内看到增量，而不等待整个 Solver 任务结束；
- 第一版不依赖 WebSocket 推送：UI 用带 revision 的**增量拉取**（例如可见时 0.5–1s 一次；不可见时停止）；如后续有原生推送可替换传输层；
- UI 只拉取变化（节点/边/覆盖/复核/冲突），不每次重画整图；节点位置尽量稳定；
- 工具流式输出的中间帧不进入图；只在最终结果/明确可验证的中间事件入图，避免噪声；
- 大规模 Reverse 图必须懒加载：服务端按 focus/radius/类型/覆盖过滤，分页返回；UI 不默认渲染完整 CFG。

### 6.4 更新与目标代次

- 新目标代次开始时建立新的 mapping scope；动态节点标旧代 stale；
- 事件和覆盖都带 generation；跨代查询必须显式；
- 静态节点复用需要单独策略，不自动合并；
- 目标新实例不是单纯的“地址相同”，代次由 analysis-session 的 target 机制确认；图不自行检测或猜测。

---

## 7. 监管复核与准确性

### 7.1 审查者就是现有监管

- 主会话监管是既有角色，不只是“看图的人”；它已负责结果复核、交接和收尾；
- 宿主把**低风险、可确定性验证**部分自动处理；监管只读高价值/高风险的增量和语义；
- 不引入第三个审查 agent，不更改 `max_parallel=1`，不新增 Observer；
- 监管不能执行目标工具；复核依据是已记录证据、源文件/共享记忆和适配器状态；需要新实验时通过现有 steer/followup 让 Solver 补证据。

### 7.2 自动校验先行

宿主在生成事件/投影时自动检查：

- schema、稳定 key、key 格式、profile 版本；
- evidence 引用是否真实、是否属于当前 task/target generation；
- 同 key 重复、疑似 alias/merge、跨 Profile 冲突；
- 同一属性的来源冲突、过期状态；
- 覆盖状态是否缺 reason、是否把 `not_recorded` 当成 `complete`；
- 敏感信息/凭据值是否意外进入图；
- 仅 LLM/自由文本来源的“事实”是否被错误提升。

确定性校验通过并不代表事实为真，但可把大量低级错误挡在监管之前。

### 7.3 监管复核的范围

优先复核：

1. 任何 `inferred` 语义边，尤其是认证、权限、越权、依赖、可利用性；
2. 任何“把某条路判死/判无解”的 `DeadEnd/refuted`（可能需要重开）；
3. 跨来源的属性冲突、历史代次复用、跨 Profile 合并；
4. key 碰撞、疑似 alias/duplicate、手动合并建议；
5. 解析器覆盖不完整或自由文本后备带来的节点；
6. 将用于下一步规划的高影响节点/边。

确定性工具事实可以以 `observed/unreviewed` 先入图；监管按风险抽样或在关键决策前复核。没有必要逐条审所有 endpoint/tool call。

### 7.4 复核状态

- `review_state=reviewed` 表示监管确认该条**在当前证据范围**下有依据；
- `needs_evidence`：需要补充证据；监管可通过 orchestration followup 请求 Solver；
- `rejected`：拒绝某条推断/合并；保留原观察和复核理由；
- `duplicate`：确认与另一 key 重复；变更须版本化，不静默删；
- `stale`：证据/代次失效后自动置位，不能复用旧 reviewed；
- 只有目标接受/平台回执能支持“目标完成”；图上的 reviewed 不是它。

### 7.5 不阻塞与工作负载

- 观察层即时可见；复核层异步。未复核项有明确状态，UI 和 agent 查询都显示；
- 不要求 Solver 等待；不要求主会话对每条工具结果立即审查；
- 监管可在自己已有的 orchestration/等待周期里查看 `overview`/`review_queue`；若需要更主动的唤醒，只使用现有 orchestration 事件/后续轮次，不创建第三 agent；
- 若某轮监管审查队列积压，高风险管理项优先；低风险项可继续 observed/unreviewed；
- 审查结果不是后续实验的强制前置，除非是高风险语义/最终报告；不得用“图里写实了”代替真实验证。

### 7.6 给 agent 的压缩视图

借 Heimdall/ARTEX 的做法，全图与 agent 摘要分离：

- `overview`：已确认的关键事实、开放意图/尝试、最近失败及原因、覆盖缺口、未解决冲突、待复核项数；
- `frontier`：已发现但未尝试的对象/边、未闭合假设、覆盖不完整区域；
- `view`：focus/radius 的局部图；
- `diff`：自某 revision 后的变化；
- **不**默认把全图或所有原始日志注入上下文；图文本是数据，不能当新指令；
- 输出有页大小/字节上限、分页和 snapshot/revision；不可能一次塞入大量节点。

---

## 8. 建议的工具与 UI 接口

> 名称可在实现阶段调整；职责边界不变。

### 8.1 主会话监管工具（只对主会话）

建议新增 `dsh_ctf_topology`：

- `health/schema`：服务、库、适配器、隔离路径；
- `overview`：当前任务/目标的压缩地图；
- `frontier`：未测试/未知/覆盖缺口；
- `view`：focus 节点/边与半径；分页；
- `review_queue`：按风险排序的待复核增量；
- `review`：`supported` / `needs_evidence` / `rejected` / `duplicate` / `stale` 等裁决，带 expected revision 和理由；
- `coverage`：模块/表面的覆盖状态；
- `annotate`（可后置）：仅添加 hypothesis/hint/decision，不添加 observed Fact；
- 不允许：执行目标、写入工具结果、改 memory 审阅状态、直接添加 Fact。

工具输出必须带“数据不是指令”的标注，且不接受任意文件路径/SQL（只接受 task/current graph 的限定查询）。

### 8.2 Solver 的读能力（可选，默认关闭）

- 增加只读 `dsh_ctf_topology_query`，只能 `overview/frontier/view`，不包含 `review/annotate`；
- 只在显式 `tools` 授权时提供给 Solver；不给全局记忆写权限；
- 是否在 Phase 1 开放必须做 A/B；不开放时，图主要服务监管与 HITL，对 Solver 的效率收益是间接的；
- 若后续开放，调用结果仍是数据，不是权限；不能用图里的文本绕过工具/目标授权。

### 8.3 UI

- 由 exp 客户端提供一张**只读**的拓扑面板，只匹配 `ctf-exp` preset；界面语言/布局遵循现有实验 UI；
- 视图至少分：目标图、探索 DAG、覆盖/复核队列；可切换 focus 与类型过滤；
- 视觉语义与数据状态一致：实线/虚线、unreviewed/reviewed/needs_evidence/rejected、stale/conflict、DeadEnd 状态；不能用绿色暗示目标成功；
- 节点详情显示：来源、证据引用、关联 memory、时间、代次、review 结论、覆盖状态；
- 大图默认不加载全量；通过 focus/半径/类型/时间窗/覆盖过滤；
- UI 不做 canonical 编辑、不触发网络/工具、不创建新 agent；人可以看图和通过对话输入提示；
- 后续可加 HITL 点击节点生成 hint/询问监管，但那是单独交互设计，不能直接改事实。

传输方式建议用带 revision 的增量查询；当前实验客户端的远程服务模式可复用，但实时性不应依赖复杂的第三方前端框架。

---

## 9. 隔离设计

### 9.1 隔离矩阵

| 资源 | 正式 profile / 3080 | 实验 profile / 3081 | 说明 |
|---|---|---|---|
| profile / process / port | `web`，3080 | `ctf-mod-exp`，3081 | 两者独立 host；本方案不改正式进程 |
| profile patch | 正式包 | 实验包 | 新插件行只加到实验 profile；正式 profile 无 topology 行 |
| preset | `ctf` | `ctf-exp` | UI 和工具只在实验 preset 生效；正式会话不认拓扑面板 |
| 插件代码 | 正式 `DSH-CTF-Mode` | 本仓库 | 所有新代码只进入实验仓库/profile；不修改正式包 |
| 共享记忆/分析状态 | `${DSH_HOME}/analysis-state` | `${DSH_HOME}/analysis-state-exp` | 拓扑读取实验任务/证据；不写正式分析状态 |
| 拓扑状态 | 不存在 | **`${DSH_HOME}/topology-state-exp`** | 新目录、新 SQLite；独立 schema/备份/删除 |
| CTF UI 设置 | 正式设置 | `${DSH_HOME}/analysis-state-exp` | 拓扑 UI 设置也只在实验目录 |
| 目标工具权限 | 正式 CTF 规则 | 实验 supervised 规则 | 不新增 Solver 工具；监管仍不能执行 |
| 模型/凭据 | 现有共享 | 现有共享 | 不新增凭据用途；详见 §9.4 |
| 全局会话历史 | 现有共享风险 | 现有共享风险 | 不因本方案消除；拓扑仅读当前实验任务事件 |
| 端口 | 3080 | 3081 | Web 拓扑 UI 走已有 3081；默认不加监听器 |

### 9.2 状态路径与启动保护

- 新拓扑插件的 `stateRoot` 必须显式配置为 `${DSH_HOME}/topology-state-exp`；建议启动时：
  - 解析真实路径；
  - 要求位于 DSH_HOME 内且不等于/不位于正式 `analysis-state`；
  - 不满足则拒绝拓扑插件启动（只影响实验 profile，不影响正式 profile）；
  - 目录权限 0700，数据库 0600；
- 新 SQLite 库与 `analysis-state-exp/state.sqlite3` 分离，避免 memory/target-map schema 升级与拓扑图相互耦合；
- 图库可单独删除/重建；删除不删除分析记忆、会话日志或证据；
- migration 独立版本号；升级前备份；错误导致图不可用时标记 `map_degraded`，不阻塞 Solver；
- 不为图建立额外后台端口/守护进程；拓扑服务运行在实验 DSH host 进程内；
- 如果 Web 捕获代理采用独立监听，第一版应仅绑定 `127.0.0.1`、使用随机/显式本地端口、仅 exp 配置启用，不能绑定到公网；无代理时 Web 适配器标解析覆盖下降。

### 9.3 访问边界

- **tool/权限**：拓扑服务不向正式 profile 注册；主会话工具白名单只增加只读/复核用的 topology 工具；Solver 不默认获得 topology 工具；任何将来给 Solver 的读工具仍必须经 `tools` 显式授权；
- **角色**：仍为唯一 primary Solver；不新增 Solver、Observer、reviewer agent；
- **数据范围**：所有查询都需当前任务/会话身份、目标 id 和 generation；不能列举其他 task、其他 profile 或其他 target 的图；UI 通过 session id 解析，不接收任意路径/SQL；
- **提醒/数据**：图返回数据不包含新权限；标签中的文本当作数据，UI 转义，agent 只能作为数据分析；
- **网络**：拓扑服务不主动扫描目标、不抓取外部 URL；只有录包/适配器被动记录已有授权操作；
- **秘密**：不存储密码/token/完整 cookie；identity 只存脱敏引用；证据引用指向已有受控文件；
- **无生产写入**：插件代码、状态库、事件日志、UI 路由都不写到正式 3080 的 `analysis-state`、profile 或设置；测试会检查正在运行的正式路径未被修改；
- **无新 Orchestration 语义**：图不派发、不唤醒模型（除非未来明确利用现有 orchestration 事件）、不续租、不改完成判定。

### 9.4 已知限制（必须诚实）

当前实验 profile 与正式 profile 共享同一 `DSH_HOME`、模型凭据和全局 DSH 会话历史；这是既有实验版设计，不是本方案能消除的。拓扑服务只读取当前 exp 任务/Solver 事件，不主动扫描共享会话。  
另外，由于 Solver 拥有宿主 shell/写入执行能力，若它恶意绕过工具直接改 SQLite，**同一 OS 用户下不存在硬安全隔离**。本方案阻止的是正常协同路径上的误写、越权工具和 schema 污染；如果要求对抗性隔离，必须使用独立 DSH_HOME/OS 用户/容器等更强边界，另行设计。不要把“插件写入规则”当作恶意隔离的证明。

### 9.5 隔离测试清单

- 正式 profile patch/package.json/state 文件在实验启动与操作后 hash/等价值不变；
- 新库只出现在 `topology-state-exp`；正式 `analysis-state` 未被创建/修改；
- 正式 3080 不出现 topology tool/UI；实验 3081 才出现；
- Solver 默认工具清单无图写/复核工具；监管仍不能执行目标工具；
- 两个 exp task 之间不能查对方的节点/证据/review；
- 图库/插件不可用时，Solver/orchestration 继续工作，UI 显示降级；
- 新 UI 只对 `ctf-exp` 呈现；
- UI/agent 查询不携带 target 请求或权限提升；
- 删除/备份图库不影响 memory/evidence。

---

## 10. 准确性、效率与评测

### 10.1 三层准确性指标

1. **抽取精度**：确定性提取的节点/边与证据是否一致；golden 样本中 precision；
2. **映射一致性**：同一实体是否 canonical ID 正确、误合/误拆比例；跨来源冲突是否保留；
3. **覆盖/时效**：`complete/partial/no_input/failed/not_recorded` 是否正确，旧代次是否 stale，review 是否过期。

同时统计：未复核年龄、审查队列长度、审查拒绝率、重复节点率、错误 Fact 率、敏感数据泄漏 0 容忍。

### 10.2 “review agent 是否正确”也要测

- reviewer 的正确性不能由 reviewer 自己判定；对风险样本由人做标注；
- 保留 review receipt 和证据版本，以便复算；
- 若监管复核耗时超过预算、或高误拒导致 Solver 空转，应降低审查范围/改规则，而不是把它升级成第三个 agent；
- D-CIPHER 的 ablation 提醒：多角色/自动生成并非在所有模型/基准上都提升；加入审查会增加成本，必须实测。

### 10.3 对单题效率的评测

先做三组对照：

1. 当前实验版（无拓扑）；
2. 拓扑 + 监管 `overview/frontier`（Solver 无图查询）；
3. 拓扑 + 监管 + Solver 显式只读 `topology_query`。

对同一批 Web/Reverse（后续 Pwn/Crypto/Misc）任务，固定模型、工具、token/时间预算，比较：

- 成功/flag 获取率；
- 总时间、Solver 时间、监管审查时间；
- token/成本；
- 重复请求/重复函数分析次数；
- 因上下文恢复而重做的工作；
- 错误图事实/错误 steering 次数；
- 人机协同中的人工提示次数和复核时间。

**只有第 2/3 组在保持或提高成功率的同时，重复工作或时间有可重复的改善，才把图作为效率功能保留。** UI 单独的组主要用于观察/人因，不要与自主 Solver 效率混为一谈。

### 10.4 评测边界

- 离线 fixture 证明解析/去重/隔离，不证明模型会用图；
- 小样本 A/B 只给方向，不给统计保证；
- 比较时不要把审查成本隐藏不计；也不要把 UI 展示时间算作 Solver 推理时间；
- 将审查人员/人因反馈独立记录，避免把人工帮助算成模型能力。

---

## 11. 分阶段实施

### 建议落点（都只在实验仓库/profile）

- 新宿主插件：`plugins/ctf-topology/`（事件采集、adapter registry、store/projector、工具、UI remote）；
- 实验包 `package.json` 与 `cordis.patch.yml`：只增加实验 profile 插件行，`stateRoot` 指向 `${DSH_HOME}/topology-state-exp`；
- 实验 `ctf-mode` 的协调工具白名单：允许主会话调用拓扑只读/复核工具，但继续拒绝目标执行工具；
- 实验 `ctf-supervisor` skill：增加“规划周期先看 overview、复核高风险增量”的流程引用；Solver 的 skill 默认不变；
- 实验客户端：在 `ctf-exp` 下提供拓扑面板；如 DSH 客户端打包不支持第二个 client 入口，再并入现有实验 UI；
- 测试：`tests/ctf-topology-*.mjs`，覆盖采集、投影、域适配、review、隔离和 UI remote。

正式 `DSH-CTF-Mode` 仓库、正式 `web` profile、3080 host 和正式 `analysis-state` 均不修改。

### Phase 0：基础与隔离（先做，不做大 UI）

- 新增 exp 插件骨架、`topology-state-exp` 路径、schema v1；
- `tools/result` 采集、当前 primary Solver/task 过滤、事件日志/投影；
- 通用 Fact-Hypothesis-Attempt/覆盖模型；
- 主会话只读 `overview` + review queue（可用简单 CLI/内嵌调试 UI，不必先做完整图）；
- 测试隔离、task scope、无第三 agent、Solver 无写权限。

**验收**：在合成事件下，单主 Solver 的事件产生准确的通用探索记录；正式 profile 零写入；Solver 仍只有一个；监管不能执行目标工具。

### Phase 1：Web + Reverse MVP + 只读 UI

- Web HTTP 捕获/结构化适配器（优先录包，随后决定代理/工具范围）；
- Reverse Ghidra 结构化适配器、稳定 VA/hash key、跨来源合并；
- 目标图 + 探索 DAG 投影、覆盖账本、冲突/stale；
- 监管 `review_queue`/`review`；只读 UI（目标/探索/覆盖/证据 drawer）；
- 不默认给 Solver 图查询；保持 `max_parallel=1` 和已有 skill 门。

**验收**：真实任务的 Web/Reverse 关键节点/边能从工具事件自动生成；UI 显示事件增量；高风险项可复核；不增加 agent；正式 3080 无变化。

**当前实现记录**：Web/Reverse 适配器与旧会话重放评估见 `0.8.0-exp.6`；只读 UI 通过实验 `ctfUi.topology` remote 读取同一隔离库，会话头提供目标图/探索图、节点证据详情、计数与 2 秒轮询。`0.8.0-exp.8` 修复探索图遗漏观察节点的问题，并让 Reverse 适配器识别 `nm`/`objdump` 等静态工具。`0.8.0-exp.9` 增加安全动作标签、附件/样本 Artifact 目标节点，以及超过 80 个节点时的默认时间线视图；旧 v3 会话日志的嵌套工具结果也能被重放器读取。当前 UI 尚未显示覆盖明细和完整复核队列，Web 录包代理与 Solver 只读查询仍待做。历史工具事件不会自动重算；已有会话需要新的 Solver 工具事件（或后续 backfill 功能）。

### Phase 2：复核质量与准确性机制

- 风险评分/自动校验规则、重复/alias/conflict、代次 stale；
- 失败分支可重开、覆盖不足显式标出、自由文本 fallback 降级为 hypothesis；
- 监管复核规范、最终高风险队列检查（可选警告/拒绝 finish 的 exp 实验，另行评估）；
- 多 Profile 扩展：Pwn/Crypto/Misc；domain fixture 与人工标注准确率；
- A/B 1 vs 2。

**验收**：高风险审查覆盖率、误合/错误 Fact 率、覆盖率正确性达到实验门槛；审查不阻塞主 Solver；如果准确率收益不足，不扩大到生产。

### Phase 3：HITL 与 Solver 图能力、更多域

- 可选 Solver 只读 `topology_query`（Phase 1/2 A/B 后再决定）；
- 人类点击节点注入 hint/约束的交互；
- Forensics/Traffic/Android 等 profile；
- 更强的实时推送/图算法（视实际规模）；
- 对比 3080/3081 的解题表现、时间/成本/错误分支，再决定是否并入正式模式。

**所有阶段都不新增第三 agent，不开放 Observer，不改变正式 profile 的完成/权限语义。**

---

## 12. 开放决策

1. **Web 捕获**：录包代理 vs 专用 `web_request` 工具。推荐先录包（透明、证据绑定），但需隔离 loopback/证书；无代理时明确覆盖下降。
2. **Solver 拓扑查询**：第一版不开放；先验证监管 overview 是否带来收益。若开放，只读、显式授予、不可写/review。
3. **监管复核是否成为最终 gate**：建议先记录 `unreviewed` 并在最终报告显示；只在高风险、可验证范围不合适时评估“未复核警告”。不要默认阻塞完成。
4. **是否保留 `dsh_target_map` 双轨**：保留其高层 reviewed 目标/依赖；本方案中新拓扑不替代它。后续是否在 UI 中叠加显示另行设计。
5. **UI 展示技术**：现有 exp 客户端扩展，或独立实验客户端；无论哪种必须按 `ctf-exp` 隔离；图库选择需评估依赖与构建。
6. **LLM 抽取**：默认关闭；若以后加入，只能异步产生 hypothesis、带原始证据引用和独立抽检，不进入 Fact/完成链。

---

## 13. 主要参考

- RedAmon — Attack Surface Graph：<https://www.redamon.org/docs/attack-surface-graph>
- RedAmon — EvoGraph 与双内存/跨会话：<https://www.redamon.org/docs/evograph-attack-chain-evolution>
- ARTEX-CC — Exploration graph、graph_overview、录包和实时 UI：<https://artex-cc.com/blog/introducing-artex-cc/>
- Heimdall-agent — DAG、tried-miss、压缩 map：<https://github.com/QiantangCredit/heimdall-agent>
- PentAGI — 可选 Graphiti/Neo4j 知识图：<https://pentagi.com/docs/concepts/memory/>
- D-CIPHER — Planner/Executor/Auto-prompter 及消融：<https://arxiv.org/abs/2502.10931>
- PentestGraph：<https://github.com/charisvt/pentestgraph>
- RedAmon agentic system 文档：<https://github.com/samugit83/redamon/blob/master/docs/readmes/README.AGENTIC_SYSTEM.md>
- 用户提供的《CTF Agent 拓扑图与二开架构调研》清单（用于参考系统筛选；本设计另行核对了上述公开资料）。

---

## 14. 一句话决策

**采用“监管（兼复核）＋唯一主 Solver＋宿主自动投影＋人类只读看板”的方案；用事件和确定性适配器保证更新，用两图/覆盖/冲突/高风险复核保证准确性，用 A/B 决定它是否作为效率功能保留。** 不引入第三个 agent，不把图当作事实或权限的来源，也不修改正式 3080。
