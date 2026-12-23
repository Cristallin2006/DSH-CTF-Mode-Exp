# Supervisor 对解题的真实有效推动（跨 run 分析）

目的：回答“supervisor 到底推动了什么”。分析对象是会话内 **supervisor/coordinator**（`dsh_orchestration`、`method_lookup`、route/隔离/验收）的干预；与**外部 lead**（操作者 RPC/任务设定/暂停/恢复/环境修复）和**注入卡/技能**、**Solver 自主发现**分开归因。原始事件、完整 steer 文本、Solver ack 与计数在私有 `capability-sources/runs/<RUN>/supervisor_audit.json`。

> 口径：本文件是过程事实 + 有证据的因果判断；“反事实”均为推断，不能当作已证明。方法见 [README.md](README.md) §2；档案见各 run 的 §5。

## 1. 跨运行一览（截至 2026-12-23）

| Run | 模式 | 结果 | Parent records | `dsh_orchestration` | wait/trace | steers/followups | checkpoints | reviews | 技术有效推动 | 其他有效 | 无效/部分/冗余 | 主要外部/卡归因 |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---|---|---|
| JS Safe 6 | clean-ish（无 WP 派生卡） | 本地解出，45.3 min | 1980 | 103 | 45/26 | 8 steer | 1 | 1 | **5–6 条**：active 断点/真实 Chrome、拒 `1Kd71...`、`frameTime` 等待、读 active 候选 | 验收/清理 2 条 | 1 条重叠/确认 | 通用 `js-antidebug` 等卡；lead 无技术 steer；Solver 执行/修正 |
| MYTHOS | continuation + WP 卡 + lead 恢复/路径检查 + supervisor followup | 本地解出，活跃 ~45 min（总 wall 194，含暂停） | 1639 | 54 | 18/14 | 2 steer + 1 followup | 0 | 2 | **1 条决定性强 followup**：Dockerfile/cwd 路径 `./flag.txt`；首轮 `rstrip` 诊断/拒宿主假 flag | review 验收 1 条 | 首轮宿主路径/`/proc` 搜索未奏效；2 条 steer 中 1 条混合 | 旧 Solver 链 + WP 派生 `class-pollution-flask-perl`/`web-local-lab-isolation` 卡 + 外部 lead 隔离/恢复/通用路径提示 |
| Lost In Transliteration | card-aided（WP 派生 `charset-response-xss`） | 本地解出，35.8 min | 1495 | 71 | 20/20 | 3 steer | 1 | 1 | **1 条决定性强**：`var tag` hoisting 纠正；另 2 条为排除/缩小 | review 验收 1 条 | 2 条 charset 假设只部分有用/未通向解 | WP 派生卡（含 x-Chinese-CNS/hoisting/stitching 方向）+ Solver 大量映射；lead 无技术 steer |
| Sourceless | clean 约束（禁用 GCTF 7 卡） | 运行中 | — | — | — | — | — | — | 待补档 | — | — | 通用 `xs-leaks` + `client-side-xss-csp`；lead 无技术 steer |
| Inspector Gadget | 待定（建议 clean 约束） | 环境就绪/待跑 | — | — | — | — | — | — | 待补档 | — | — | — |

## 2. 分运行要点

### JS Safe 6：最强 supervisor 正向案例

- 8 条 steer 中，真正改变结果的是三类：
  1. **强制真实 Chrome/active 断点 canonical 路径**（13:57、14:18）：阻止 Solver 把 Node/恢复原型或 `setBreakpointsActive(false)` 候选当答案；Solver ack 明确 `1Kd71...` 只被停用断点路径接受。
  2. **从 Solver 自己的证据读出机制**（14:23）：`frameTime` 初始 ≈1.8e12 经隐藏 ROT47 `step += 20*Math.floor(frameTime/2345)` 使 step 爆炸；提示等待 >200ms，Solver 复现 active+600ms 成功并提取 active 序列。
  3. **读证据/加速验证与阻止错误候选**（14:15/14:18/14:23:46）：把 `probesLast` 与 active 候选从“已跑出的证据”里指出，促成 fresh-page 验收。
- 噪声/边界：14:21 与前后重叠；supervisor 对 `window.c` 的一个推断被 Solver 修正（CSP meta）；Solver 自己完成了绝大多数反调试/插桩/CDP 工程。
- 真实推动：**高**。若无 supervisor，最可能失败形态是提交 inactive `1Kd71...` 或陷入 Node 复刻/立即 unlock 失败误判。

### MYTHOS：恢复阶段的“路径假设”最有效，但辅助链复杂

- 首轮 supervisor 有效点：`static_folder="/"` 被 `rstrip` 成 app root 的诊断（Solver 确认）；拒绝把宿主 `flag{smolstats...}` 当目标（语义正确）。但 `/proc/self/environ` 与宿主路径扫描建议没有产出，且与“隔离修复”方向相悖；这是**部分/混合**推动。
- 恢复阶段 **followup 的 `./flag.txt` 路径假设**是决定性的：Solver 立即按 Dockerfile/cwd 路线，在 ~4–5 min 完成 stage1/捷径回归/单次 trigger；lead 的恢复提示只要求“按源码/Dockerfile 核对 flag 路径”，具体路径与步骤由 supervisor 推出。**但**首轮 Solver 已独立发现完整链，恢复时又注入了从本题 WP 提炼的 `class-pollution-flask-perl` + 隔离卡，故归因是 **旧证据 + supervisor followup + lead 恢复 + WP 卡** 的合力。
- 真实推动：**中高（恢复阶段）/混合（首轮）**；不能算干净盲测。

### Lost In Transliteration：一条高质量纠偏 + 两条探索性候选

- **决定性**：18:18:57 指出 Solver 对 `tag?` 的误判——未声明标识符与 `var tag` hoisting 不同；不必闭合 `</script>`；重估 trail `0x27/0x60/0x3D/0x3A`。Solver 明文“coordinator's hoisting point is correct and changes the strategy”，随后 ~10 min 解出；ack 写“directly enabled the solve”。
- **部分/未奏效**：18:09 的 UTF-16 未知标签假设被 Solver 实测否定；18:16 的 `x-cp50227` 被验证会 fallback 但无所需 quote trail，缩小范围未直接通向解。两条都增加了探索成本，但属合理假设/排除，不是有害 steer。
- 归因：注入的 WP 派生 `charset-response-xss` 卡已经包含 x-Chinese-CNS/fallback/tagged-template/hoisting 机制；supervisor 的纠偏是把卡中原则应用到 Solver 的错误前提上。**卡 + supervisor 纠偏共同作用**；无 lead 技术 steer。
- 真实推动：**中高（单条纠偏）**；作为 303 分档能力证据需扣除 WP 卡影响。

## 3. 结论：supervisor 真实有效推动的形态

1. **最有效的不是“给答案”，而是“读证据 + 挑战过早结论 + 强制 canonical/负对照”**。JS Safe 的 `1Kd71...` 阻止、`frameTime` 机制定位；MYTHOS 的 `./flag.txt` 路径假设；Lost 的 hoisting 纠偏，都是这一类。
2. **supervisor 的独立机制猜测命中率低于“证据驱动纠偏”**：Lost 两条 charset 假设（UTF-16、x-cp50227）只部分有用；MYTHOS 首轮宿主/env 扫描无产出。**先读 Solver 最新产物/trace，再 steer** 的收益明显更高。
3. **Card/检索往往比 supervisor 更根本**：Lost/ MYTHOS 的快速路径高度依赖 WP 派生卡；JS Safe 无 WP 派生卡，因此更能体现 supervisor+通用卡+Solver 的真实能力。评估时要把“卡选得对”与“supervisor steer 得准”分开；干净盲测需冻结/排除 WP 派生卡。
4. **操作开销大但多数不是技术推动**：JS Safe 的 103 次 orchestration 中 ~71 次是 wait/trace/status；Lost 71 次中 40 次 wait/trace；MYTHOS 54 次中 32 次 wait/trace/status。它们对及时 review/证据读取必要，但“做了很多操作”不等于“有效推动”；有效 steer 集中在 1–5 条。
5. **Review/验收是真实价值**：三轮 review 均核对原始证据/负对照/HMAC/隔离边界，阻止夸大或假 flag；但 review 发生在结果之后，不等于解题推动。
6. **外部 lead 与 supervisor 必须分开记账**：MYTHOS 的暂停/恢复/隔离修复/路径核对提示来自外部 lead；Lost/JS 的外部 lead 只给任务与时间盒；不能把外部环境/提示收益算成 supervisor 功劳。

## 4. 对 supervisor 流程的改进项

1. **证据先行 steer 规范**：每条 steer 附“观察（基于哪个产物/seq）/假设/预期判别结果”；禁止在未读最新 trace 时连续猜测机制（Lost UTF-16/x-cp50227、MYTHOS `/proc` 可更早收束）。
2. **高杠杆强制检查**：canonical vs bypass 候选、旧 cookie/签名负对照、隔离/宿主捷径、原程序验收——保留并前置。
3. **单次聚焦**：同一时间只保留 1 条最高价值判别分支；给探索性假设设时间盒/失败条件，避免并行分支膨胀。
4. **归因记录**：每条 steer 后检查 Solver ack/产物变化；在 run 档 §5 记录 Effective/Partial/No-op 与归因；空转/确认性 steer 可减少。
5. **干净评测协议**：冻结/禁用 WP 派生卡，或显式标注 card-aided；否则 supervisor 的“纠偏”其实在复述卡内容，能力评估失真。
6. **减少 wait/trace 频率**：合并 trace/result 阅读；保持 checkpoint/review，不必频繁短 wait。
7. **环境前置**：隔离/捷径回归与部署路径核对应在派 Solver 前由 supervisor/lead 完成；MYTHOS 首轮隔离缺陷把 supervision 引向错误方向。

## 5. 数据限制

- 反事实无法直接验证；“无 supervisor 会失败/更慢”均为基于前后证据的推断。
- 本分析来自事件文本/ack/产物；未做严格随机对照（同题有/无 supervisor 重复实验）。后续可在新题（Sourceless/Inspector）上继续记录，逐步形成可量化指标（如有效 steer 率、首次正确分支时间、无效分支耗时）。
- 新 run（Sourceless/Inspector）完成后更新 §1/§2。
