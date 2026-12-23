# GCTF2025-JS-Safe-6 — JS Safe 6.0

## 0. 身份与结果

| 字段 | 值 |
|---|---|
| Run ID / 日期 | `GCTF2025-JS-Safe-6` / 2026-12-23 |
| 赛事 / 题目 / 类别 | Google CTF 2025 Quals / JS Safe 6.0 / Web（客户端 JS/反调试） |
| 官方难度信号 | **206 pts**（CTFtime 2025 任务页，web 题组公开最低） |
| 题目来源 | `google/google-ctf` @ `3aae686...`，`2025/quals/web-js-safe-6`（源码 + 单页 HTML） |
| 运行模式 | **clean-ish**：无 WP 派生卡（当时 7 张复盘卡尚未创建）；使用既有通用 Web/JS/反调试卡 + supervisor |
| 时间盒 / 结果 | 60 min / **本地解出**（45.3 min wall；官方 flag 与 metadata 一致，Chrome canonical 验证；值见私有档案） |
| Session / Task / Work | `session-a3ddf25f-7f82-417d-bf6d-a79ccf166790` / `19eed5d9fc5c45b3bdf6a3d599cab709` / `solver-1a08495f-ef08-4eea-8122-2c5195410bf5` |
| Host / Profile / CWD | `127.0.0.1:3081` / `ctf-mod-exp` / `/root/src/gctf2025-web/web-js-safe-6` |
| 公开档案 / 私有归档 | `docs/runs/GCTF2025-JS-Safe-6.md` / `capability-sources/runs/GCTF2025-JS-Safe-6/` |

## 1. 隔离与环境

- 题目实例只保留 `challenge/js_safe_6.html`、`attachments/js_safe_6.tar.gz`、`BRIEF.md`；metadata/真实 flag/WP 不在实例（本题仓库本身无公开 WP/solution 文本）；原始 clone 删除。
- 无服务端；分析在本地 Chrome 153.0.8010.52 + CDP（`Page/Runtime/Debugger`）与 Node 中进行；严格只读 `challenge/`（工作副本/脚本在 `work/`）。
- 无本地 flag 文件：目标是页面密码/`CTF{...}`；真实期望值在私有台账；页面无真实 owner secret，验证使用合成 secret 测试真实 `store`/`unlock` XOR 逻辑。
- 负对照：active canonical 流程 vs 断点停用路径 vs Node step-0 反事实；`setBreakpointsActive(false)` 候选在 active 流程中失败/无 dialog；纯 Node 候选标记 rejected。
- 残余边界：Chrome/DevTools/headless 时序与版本敏感；最终验证为本地页面逻辑，无外部平台提交。

## 2. 时间线与 Checkpoint

| 时间 | Seq | 事件 | 结果/证据 |
|---|---|---|---|
| 13:44:27 | — | Session 开始；5 次 `method_lookup`，选定 `re-dynamic`（js-antidebug 等）+ `ctf-web` 通用卡 | 无可注入的 JS Safe 专属卡（尚未存在） |
| 13:50:58 | 418 | Supervisor steer #1：排查 CDP 未启用 Debugger / 用 probe oracle | Solver 转向 CDP + probe；13:57 ack「hypothesis confirmed in part」并修正 `window.c` 是 CSP meta |
| 13:57:50 | 729 | Steer #2：只在真实 Chrome/Debugger 中做目标验证，不把 Node 恢复路径当目标 | Solver 后续以 CDP/active 为主 |
| 14:11:33 | 1036 | Supervisor checkpoint（25–30 min） | 落盘背景解码/断点/step 证据 |
| 14:11–14:18 | — | Entry breakpoint 发现真实 check 已 success、49 probes 被消费；断点停用候选 `1Kd71...` 出现 | Solver 一度接近把停用断点候选当答案 |
| 14:18:47 | 1299 | Steer：**不要提交 `1Kd71...`**；必须用 active 断点路径提取并做负对照 | Solver ack：确认 `1Kd71...` 仅停用断点路径接受 |
| 14:21:22 | 1385 | Steer：时间盒临近，停止扩展静态分析，走 active 流程 | Solver 聚焦 active 验证 |
| 14:23:09 | 1441 | Steer：定位无等待失败原因——隐藏 ROT47 的 `frameTime` 项；需 active 后等待 >200ms | Solver 复现 active+600ms，得到 `probesLast` 候选 |
| 14:23:46 | 1530 | Steer：读取 active 候选 `1M_4...` 并做 fresh-page 验证 | Solver 在 fresh page active+700ms `unlock` 成功 |
| 14:26:45 | 1676 | Steer：清理交付物/更新 final flag/报告 | Solver 写 `SOLUTION.md`、`evidence/README.md` |
| 14:29:44 | — | Supervisor review/adopted/finish；lead 复核并归档 | 最终 flag/证据一致 |

## 3. 题目、约束与初始计划

- 公开题面：单页 HTML/JS“JS Safe”，密码校验 + localStorage secret，owner 密码/flag 需恢复。
- 约束：只读当前题；无 WP/答案；无联网；本地 Chrome/Node；最终需在未修改 HTML 上验证。
- 初始卡/路由：`re-dynamic`（js-antidebug 等）与 `ctf-web` 通用客户端卡；supervisor 负责 route/监督。
- 计划：静态还原 → Chrome CDP 真实流程 → 候选恢复/负对照 → fresh-page 验证。

## 4. 解题路径与证据

- 关键机制：ROT13/ROT47 池 + LCG/PRNG 校验；`anti(debug)` 条件断点/原型 getter/Proxy instrumentation；隐藏 ROT47 background 经 `multiline`/eval 更新 `window.step += 95 + 20*floor(frameTime/2345) + floor(window.step/20)`；`Function.call` tag 使 `double()` 为 no-op；条件断点字符串嵌入 check 源码副本，先消费 `window.flag`/probes；check 的 `window.c` 是 CSP meta 元素。
- 错误分支：Node/step-0 反事实 `n07...`；`setBreakpointsActive(false)` 候选 `1Kd71...`（在 active 流程超时/无 dialog，已排除）。
- 最终：active 断点 + 等待 frameTime 稳定下，probe oracle 恢复 `probesLast=1M_4_C7F_...`；fresh page `anti(debug)`→等待 700ms→`unlock` 真实字符串 → `success=true`、password 49 字节、真实 alert、每三字符还原合成 secret；负对照 B 失败。
- 验收：未修改 HTML；Chrome 153 本地；evidence `chrome_active_fresh_unlock_c.json`、`probe_last_active_entry.txt`、`chrome_active_negative_b.json`、`rejected_candidates.json`、`SOLUTION.md`。
- Lead 独立复核：读取证据与负对照；未重跑完整 Chrome，但通过原始 JSON/摘要确认 active 成功与 B 失败、旧候选标记 rejected。

## 5. Supervisor 干预与真实效果

| 时间 | Seq | 类型 | 内容摘要 | 可观察效果/Solver ack/证据 | 分类 | 归因 |
|---|---|---|---|---|---|---|
| 13:50:58 | 418 | steer | 排查 CDP Debugger；用 probe 对象让原 check 选序列；最终 fresh-page 验证 | Solver 13:57 ack「hypothesis confirmed in part」；从 Node 转向 CDP/probe | **Effective（路由/技术）** | supervisor（Solver 修正了其中 `window.c` 假设） |
| 13:57:50 | 729 | steer | 只用真实 Chrome/Debugger 做目标；Node anti/restore 非目标；fresh unlock | Solver 后续以 CDP 为主；节点被明确标为反事实 | **Effective（预防）** | supervisor |
| 14:11:33 | 1036 | checkpoint | 25–30 min 保存事实/卡点/判别实验 | 产出 checkpoint 级证据；后续用于定位 active 路径 | **Operational** | supervisor |
| 14:15:16 | 1164 | steer | entry breakpoint 已见 success/probes；从该配置提取 `_last`；不要用立即 unlock 失败判无解 | Solver 以 entry-breakpoint/active 证据推进 | **Effective（技术）** | supervisor（基于 Solver 证据） |
| 14:18:47 | 1299 | steer | 不要提交停用断点候选 `1Kd71...`；active 路径也能完成；做负对照 | Solver ack：确认 `1Kd71...` 仅停用路径接受；阻止潜在错误交卷 | **Effective（预防，关键）** | supervisor |
| 14:21:22 | 1385 | steer | 时间盒临近；停止扩展静态分析；active 流程最终验证 | 聚焦 active；部分与前后 steer 重叠 | **Partial/Confirmatory** | supervisor |
| 14:23:09 | 1441 | steer | 定位无等待失败：`frameTime` 初始≈1.8e12 使 step 爆炸；active 后等待 >200ms | Solver 复现 600ms 成功，提取 active 序列；14:28 ack 确认 frameTime 机制 | **Effective（技术，关键）** | supervisor（从 Solver 证据读出机制） |
| 14:23:46 | 1530 | steer | 从证据读到 active 候选 `1M_4...`，立即 fresh-page 验证 | Solver 完成 fresh active unlock 验证 | **Effective（加速/确认）** | supervisor（读 Solver 自己的证据） |
| 14:26:45 | 1676 | steer | 清理交付物、更新 final flag/报告、返回 | Solver 生成 `SOLUTION.md`/evidence 索引；旧候选标 rejected | **Operational/验收** | supervisor |
| 14:29:13 | 1901 | review | 复核原始证据/负对照/交付物 | 采纳；lead 复核一致 | **Effective（验收）** | supervisor |

**指标**：parent events 1980；`dsh_orchestration` 103 次（wait 45、trace 26、status 9、steer 8、request_checkpoint 1、review/resolve/finish/result/events 等）；`method_lookup` 5；`read` 48；wall 45.3 min。
**结论**：supervisor 是本轮最强推动之一：3 个关键动作改变结果/防错——① 坚持真实 Chrome/active 断点路径；② 阻止停用断点候选 `1Kd71...`；③ 从证据定位 `frameTime` 初始值导致 step 爆炸，促成 active+等待方案。Solver 自己完成大部分反向/插桩，且纠正了 supervisor 的 `window.c` 假设；supervisor 的价值在“读证据、挑战过早结论、强制 canonical/负对照”，不是独立解题。
**归因**：无 WP 派生卡；外部 lead 仅提供初始任务/时间盒；通用 `re-dynamic`（js-antidebug）等卡提供概念；关键推动为 **supervisor + Solver 自主证据**。

## 6. 辅助、污染与证据等级

- 无 WP 派生卡、无前序答案、无 lead 技术提示；**最强 clean-ish 证据**。
- 本地 Chrome 153、headless CDP、无外部 judge；flag 为官方 metadata（值私有），在本地页面 canonical 流程验证；非官方平台提交。
- 证据等级：session/Chrome 验证（E1→接近 E2 的本地单题验证）；不能外推到所有 JS safe/反调试题。

## 7. 失败、边界与未决

- 页面在断点停用/Node 反事实下会接受不同候选；必须用 canonical active 流程与负对照；headless/版本差异会影响 step/frameTime。
- 未做官方远端上传/跨浏览器（Firefox）验证；未对页面 bug（`.map(String.fromCharCode)` 三字符/alert CR 归一化）做独立安全评估。

## 8. 归档索引

- 工作区/证据：`/root/src/gctf2025-web/web-js-safe-6/work/`（`SOLUTION.md`、`evidence/chrome_active_fresh_unlock_c.json`、`probe_last_active_entry.txt`、`chrome_active_negative_b.json`、`rejected_candidates.json`、CDP 脚本）。
- 会话/任务/工作：`session-a3ddf25f-7f82-417d-bf6d-a79ccf166790`；`task 19eed5d9...`；`solver-1a08495f...`；事件 seq 1–1979；私有 `supervisor_audit.json`。
- 敏感值：`capability-sources/runs/GCTF2025-JS-Safe-6/sensitive.yaml`。
- 环境/卡/提交：`skills/ctf-web/references/client-side-js-safe-devtools.md`（事后复盘卡）、commit `176e272`/`17825d3`。

## 9. 教训与后续

- 单页/DevTools 反调试题的“可接受候选”高度依赖环境状态；supervisor 应把“canonical 流程 + 负对照 + 真实验证”作为强制闸门（已写入 `ctf-supervisor` 规则）。
- 保留 `js-antidebug` 通用卡 + 新增 JS Safe 方法卡；无需新增脚本（现场 CDP/Node 脚本在 `work/` 已足够，未晋升 skill 脚本）。
