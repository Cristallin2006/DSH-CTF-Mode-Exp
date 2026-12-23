# `<RUN-ID>` — `<Challenge / Topic>`

> 标准运行档案模板。每个被执行的题/会话一份；公开档案不含真实 flag/凭据/本地测试 flag 值，敏感值、原始事件与完整路径索引放私有 `/root/src/capability-sources/runs/`。规则与索引见 [README.md](README.md)；跨运行 supervisor 分析见 [SUPERVISOR-EFFECTIVENESS.md](SUPERVISOR-EFFECTIVENESS.md)。

## 0. 身份与结果

| 字段 | 值 |
|---|---|
| Run ID / 日期 | `<YYYYMMDD-RUN>` / `<YYYY-MM-DD>` |
| 赛事 / 题目 / 类别 | `<event / challenge / category>` |
| 官方难度信号 | `<points / solves / official note>` |
| 题目来源 | `<repo + commit / local path>` |
| 运行模式 | `<clean blind / card-aided / route-fixed / continuation / retest>` |
| 时间盒 | `<minutes>` |
| 结果 | `<solved-local / solved-official / blocked / paused>` |
| Session / Task / Work ID | `<session-id> / <task-id> / <work-id>` |
| Host / Profile / CWD | `<host:port / profile / cwd>` |
| 公开档案 | `docs/runs/<RUN-ID>.md` |
| 私有归档 | `/root/src/capability-sources/runs/<RUN-ID>/` |

## 1. 隔离与环境

- 题源隔离：哪些目录/文件被移除；WP/solution/真实 flag 是否排除；原始 clone 是否删除。
- 运行环境：OS/Node/Python/浏览器/库版本；应用/bot/服务端口；远端/本地依赖；隔离方式（bwrap/非特权/隐藏路径）。
- 本地测试 flag：位置与注入方式（值只写私有档案）；目标端接受方式。
- 捷径/负对照：静态读取、宿主 `/flag`、后端 runtime、其他 lab、`/proc` 等检查结果。
- 已知残余风险（root Solver shell、网络、浏览器版本差异）。

## 2. 时间线与 Checkpoint

| 时间 | Seq | 事件 | 结果/证据 |
|---|---|---|---|
| `<HH:MM>` | `<seq>` | `<setup/start/checkpoint/steer/solve/review/finish>` | `<一句话>` |

- 环境搭建耗时与解题耗时分开记录；暂停/恢复时间段单独标注。

## 3. 题目、约束与初始计划

- 公开题面/目标（不复制 WP/答案）。
- 清楚约束：只读范围、禁网/禁 WP/禁私有台账/运行目录、最终验收定义。
- 初始卡/路由：`method_lookup` 结果、注入的 `skill_plan` 卡（标注是否为 WP 派生/通用卡）。
- 初始计划与时间盒/checkpoint 要求。

## 4. 解题路径与证据

- 已确认事实（源码/行为/版本/隔离）。
- 尝试过的错误分支与失败边界。
- 最终链（步骤级、可复现）。
- 验收：未修改原程序/服务、负对照、lead 独立复跑结果。
- 证据索引：报告、请求/响应、cookie/签名、bot 回调、截图/日志、脚本。

## 5. Supervisor 干预与真实效果

> 区分 **supervisor（会话内协调者）**、**外部 lead（操作者 RPC/任务设定）**、**方法卡/检索**、**Solver 自主发现**。分类：Effective(技术/预防/路由)、Partial、Confirmatory/No-op、Late、Harmful、Operational。反事实只能标注为推断。

| 时间 | Seq | 类型 | 内容摘要（≤1–2 行） | 可观察效果/Solver ack/证据 | 分类 | 归因 |
|---|---|---|---|---|---|---|
| `<HH:MM>` | `<seq>` | `steer/followup/checkpoint/review` | `<摘要>` | `<before→after / ack / 产物>` | `<Effective/...>` | `<supervisor/lead/card/solver>` |

- Supervisor 指标：`dsh_orchestration` 调用数（wait/trace/status/steer/followup/...）、`method_lookup` 次数、steer 数、checkpoint 数、review 数、ack/反馈数。
- 结论：哪些 steer 真正改变了解题路径/避免假解；哪些是确认/冗余/未奏效/带来额外分支；若没有 supervisor 最可能发生什么（标注不确定性）。
- 外部 lead 的作用（提示/暂停/恢复/环境修复/验收）与卡/技能的作用分别列出，避免把 card/lead 的推动算成 supervisor 功劳。

## 6. 辅助、污染与证据等级

- 是否使用 WP 派生卡、前序证据、外部提示、环境适配；是否干净盲测。
- 本地测试 flag vs 官方远端 flag；浏览器/运行时差异；时间盒/资源差异。
- 证据等级（E1/E2-ish）与可推广性边界；官方难度校准（points/solves/定性）。

## 7. 失败、边界与未决

- 未做/未验证项；环境缺口；残余风险；不能宣称的结论。

## 8. 归档索引

| 类型 | 路径 / 标识 |
|---|---|
| 公开运行记录 | `docs/runs/<RUN-ID>.md` |
| 工作区/源码 | `<cwd>`、`work/` |
| 最终报告/证据 | `<report>`、`<evidence files>` |
| 会话/任务/事件 | `<session-id>`、`<task-id>`、`<event seq ranges>`、私有 `supervisor_audit.json` |
| 私有敏感值 | `/root/src/capability-sources/runs/<RUN-ID>/sensitive.yaml` |
| 环境/来源/卡/提交 | `<env/ledger/cards>`、`<commit/CI>` |

## 9. 教训与后续

- 对训练/评测/卡/工具链的改进项（只列可执行项）。
- 是否值得晋升脚本（Rule of three / 安全不变量）；若否，保持现场写。
