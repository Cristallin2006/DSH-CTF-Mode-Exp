# Skill 能力库下一步优化设计（2026-12-25）

依据用户要求：“微信不需要管了，只做关于 skill 的；扔进设计文档然后一步步实现。”本设计**只覆盖 skill/能力库、运行协议、审计工具与评测**；微信/桌面投递、E3 真机验收、L1 逆向根因、泛化新样本列为明确延期项，不在这次 skill 改造中假称完成。

## 1. 基线与问题

- 第三轮（clean-room，73min/315 calls）：p.bin→WASM、host/VM、3941 完成门槛、32B→0x30B→34B→FNV 已通；但 23:57 后约 30 分钟耗在 UI 16 格/回调/贴图/模拟器，未找到 L5 输入生成器；无 flag。
- 第四轮（学习性/重建，允许 WP+同题旧产物，约 15min/91 steps）：复用 L1–L3 + 专攻 L5，定位 493 块表/后继/四轮变换，解出并本地验证；证明“复用 + 分层 + 最终 oracle”可行，但不是 clean-room。
- 第五轮（clean-room，仅原始附件+通用卡+系统工具，约 53min/272 steps，60min L5 闸门前）：独立恢复 L1–L5，过 native+WASM 最终 oracle，取得 flag；Solver 275 次 tool/call 审计 0 禁止访问、原始附件未改；仍为 **E2 本地/版本绑定**（无真机/原程序回放、无平台验收）。
- 当前缺口不是“再加方法卡”，而是：
  1. clean-room 审计仍是手工（第五轮靠人工核对 275 次调用和原始附件 hash）；
  2. “学习性/重建”与“clean-room”两种结论的标签、验收、审计、报告规则还没有固化进 supervisor/mode/card；
  3. 缺少可重复的 benchmark 记录和指标（时间、层、调用、审计、E2/E3）；
  4. 卡面已写 E2/clean-room，但没有把“审计通过才能写 clean-room”写成硬规则，也没有回归测试检查审计工具；
  5. 延期项（E3 真机、L1 native-Unicorn 16B 差异、泛化新样本）需要外部资源/新证据，不能在本轮用“加卡”冒充完成。

## 2. 目标与非目标

**目标（本轮实现）**

- **CR-1 clean-room 审计自动化**：新增 `tools/cleanroom_audit.py`，支持工作区清单/外部 symlink 检查、原始附件 SHA-256 校验、session 工具调用扫描（禁止路径/WP/web/旧产物/泛扫）与机器可读报告；自带 self-test；真实对照第五轮（应 0 违规）与第三轮旧目录枚举（应命中）。
- **CR-2 运行协议固化**：`ctf-supervisor` 新增 clean-room 规则；`ctf-mode` 增加 clean-room/learning 标签与审计职责；`ue-native-vm-input-generator` 增补 clean-room 审计结果、L1 未闭环边界与 E2/E3 边界；反模式同步。
- **CR-3 benchmark/证据口径**：把第三/四/五轮做成可复用的 scorecard（条件、时间、调用、层覆盖、审计、E2/E3、结论），定义下一次 clean-room 的指标与验收；把“未通层/未审计/延期项”写清。
- **CR-4 评测与回归**：新增 clean-room/输入生成器检索正负例；新增 `tests/cleanroom-audit.mjs` 并接入 `tests/run.py`；确保 `cdistill lint/eval`、node/python 测试、CI 通过；更新文档计数/hash/权重。
- **CR-5 设计/记录**：本设计文档 + 设计状态；README/plan/audit/CHANGELOG/私有第五轮记录与 benchmark 对齐。

**非目标（明确延期，不改卡为已通过）**

- 微信/桌面自动化/文件投递：完全不涉及；不恢复、不操作。
- E3：需要 Android 真机或可用的 Windows 模拟器原程序回放/平台验收；无资源时不写 E3。
- L1 native-Unicorn 16 字节差异（`0xF0–0xFF`）：保留为未决技术边界；本轮不投入逆向根因；不把它写成已闭环。
- 泛化新样本/新题：需要新的 UE/WASM/native-VM 样本与独立基准；本轮只固化协议与 scorecard，不宣称泛化能力。
- 不新增泛化方法卡、不改 root 65、不把学习性/旧产物结果写成 clean-room。

## 3. 实施步骤（按顺序）

| 步骤 | 内容 | 交付/验收 | 状态 |
|---|---|---|---|
| S1 | 写本设计文档与 benchmark scorecard（§4） | 文档落库，范围/延期项明确 | [x] |
| S2 | 实现 `tools/cleanroom_audit.py`：CLI、工作区/附件/日志审计、自检 | self-test 全过；第五轮审计 0 违规；第三轮旧目录枚举命中；附件未改校验有效 | [x] |
| S3 | 新增 `tests/cleanroom-audit.mjs` 并接入 `tests/run.py` | 测试通过；CI 绿 | [x] |
| S4 | 固化规则：`ctf-supervisor` clean-room 规则/反模式、`ctf-mode`、`ue-native-vm-input-generator` 审计与边界 | 规则可执行、审计命令/验收明确；卡仍 E2 | [x] |
| S5 | 评测：新增 clean-room/输入生成器正例、桌面自动化负例 | `cdistill eval` 通过；计数更新 | [x] |
| S6 | 文档/计数/hash/权重同步；重建、apply、lint、eval、测试、CI | 计数/hash 一致；CI success；host 重启加载 | [x] |
| S7 | 延期项登记：E3、L1 差异、泛化新样本、微信/投递 | 写清前置条件/验收/不冒充 | [x] |

### S2 审计工具规格

`python3 tools/cleanroom_audit.py --workspace <workdir> [--session-log <jsonl> ...] [--attachment <zip> --attachment-sha256 <hash>] [--json]`

- 工作区：文件/字节清单；所有 symlink 解析，若指向工作区外即违规（第五轮无）。
- 附件：若提供 `--attachment`，计算 SHA-256；提供期望值时必须一致，否则违规；原始附件必须在允许范围内。
- 日志：解析 session JSONL 的 `tool/call`；跳过 `analysis_session`/`dsh_orchestration` 这类**策略文本**调用（避免把 lead 自己写的“禁止访问……”误判为访问）；审计 `bash`/`read`/`write`/`edit`/`glob`/`grep`/`read_image` 等实际工具参数。
- 违规类别：
  - 禁止路径：旧工作区/旧 run/旧 session/私有能力库/CTF docs/.git 等（可通过参数覆盖）；
  - 泛扫：`find /root/src`、`grep -R /root/src` 等不在当前工作区内的根目录扫描；
  - web/WP：`web_search`/`web_fetch`/WP 域名/本地 WP 缓存；
  - symlink 越界；
  - 附件 hash 不一致。
- 输出：`ok`、`schema`、工作区清单、附件、每份日志的 tool 统计/跳过策略工具数/违规、汇总违规与 warnings；退出码 0/1/2。
- 自检 `--self-test`：干净 fixture、旧路径、泛扫、web 调用、外部 symlink、附件不匹配、策略文本豁免全部覆盖。
- 真实回归：第五轮 Solver/lead 日志（275 次 Solver tool call）应 0 违规；第三轮导出的 session 中旧目录 `find` 应命中（用于证明审计不是空转）。

### S4 规则要点

- 任何 clean-room 结论必须同时满足：① 只使用当前 workdir + 原始附件 + host 交付通用卡/系统工具；② 无 WP/web/旧产物/旧 session/旧脚本/私有记录；③ 无 `find /root/src` 泛扫、无工作区外 symlink；④ 原始附件 hash 未变；⑤ 审计工具通过并保存报告；⑥ 明确 E2（本地/版本绑定）或 E3（真机/平台）证据边界。
- 学习性/重建 run（允许 WP、旧产物）单独标注，**不得**写成 clean-room 或 E3；复用只允许在 learning 模式；clean-room 默认从附件重做。
- 审计命令与报告路径写入 analysis-session/postmortem；最终报告列出 audit 结果、未闭环边界（如 L1 16B）、延期项。

## 4. Benchmark scorecard（第三/四/五轮）

| 项 | 第三轮 | 第四轮 | 第五轮 |
|---|---|---|---|
| 模式 | clean-room（但未完成） | 学习性/重建（WP+旧产物） | clean-room |
| 起止/耗时 | 23:19–00:32；73min（用户 00:30 截止） | 08:16–08:31；约 15min | 08:56:37–09:49:25；约 53min（09:52 收尾） |
| Solver 步/调用 | 315 calls（日志） | 91 steps / 96 calls | 272 steps / 266 calls（日志 275 tool/call） |
| L1 载荷/密钥 | 已通 | 复用已通 | 独立打通 |
| L2 host/VM/完成门槛 | 已通（3941） | 复用已通 | 独立打通 |
| L3 最终校验/FNV | 已通；规律序列全失败 | 复用已通 | 独立打通 |
| L4 UI/语义 | 16 格/按钮/回调；耗时长 | 未重做 | 仅作身份映射，不占主攻 |
| L5 输入生成器 | **未通**（未找 493 块表/seed/反演） | 已通（493 块表/后继/四轮反演） | **独立打通**（mix32/X11/c092 反演） |
| 审计 | 旧目录文件名枚举 1 次（已披露；未读内容）；自动审计另命中自旧工作区访问 196 条 + triage 目录 1 条 | 非 clean-room，不适用 | 自动审计：Solver 275/lead 305（131 policy 跳过），0 违规；815 文件/0 symlink；附件未改 |
| E2/E3 边界 | 无结论 | 本地 E2（学习性，非 clean-room） | 本地 E2（clean-room）；无真机/平台，不写 E3 |
| 结果 | 无 flag；停损 | 本地解出（flag 私有） | 本地解出（flag 私有） |

**下一次 clean-room 指标**：L5 在 60min 闸门前；总耗时 ≤60min；无 UI/资源/模拟器偏航 >15min；无依据 key/序列枚举 0；审计违规 0；附件 hash 不变；L1/L2/L3 可重复；若平台/真机可用再验 E3；否则明确 E2 边界。**Report 必须包含**：模式标签、耗时、调用、层覆盖、审计结果、E2/E3、未决项。

## 5. 风险与回退

- 审计误报：策略工具文本已跳过；WP/URL 仅匹配明确域名/本地缓存与 web 工具；第五轮真实日志验证 0 违规、第三轮命中 1 次。
- 审计漏报：当前只审计工具调用参数，不覆盖纯模型“记忆/已读内容”；因此在报告中继续保留“模型可见性/隔离依赖”的边界声明，不把审计当形式证明。
- 卡片证据口径：第五轮仍 E2；L1 差异、E3、泛化未完成；不因 clean-room 成功就升 E3 或写通用化。
- 微信/桌面投递：完全移出本任务；不再操作客户端。
- 回退：审计工具/规则独立于方法索引；若出现误报，可调整 forbidden 列表/跳过策略工具，不改变已有 E2 证据与卡面结论。

## 6. 状态记录

- 2026-12-25：S1–S7 全部按上表实现/登记。
- 审计实现与真实对照：`python3 tools/cleanroom_audit.py --self-test` → 10 fixtures 全过；第五轮 Solver 275 + lead 305（131 policy 跳过）→ **0 违规**、815 文件/0 symlink、附件 hash 未变；第三轮导出命中 197 条旧路径（196 条自旧工作区 + **1 条旧 triage 目录文件名枚举**，即当时披露的那次），证明审计非空转。报告见私有 `cleanroom-audit-fifth.json`、`cleanroom-audit-third-negative.json`。
- 规则/卡：`ctf-supervisor` 规则 25 + 反模式；`ctf-mode` clean-room 隔离/审计；`ue-native-vm-input-generator` §9 审计与证据口径；`ue-game-route-decoy` §8 审计要求；审计仍不替代模型记忆隔离证明。
- 评测/测试：eval **135 正 / 117 负（117 唯一 expect，0 FP）**；新增 `tests/cleanroom-audit.mjs` 并接入 `tests/run.py`（26 组）；`tests/method-library`/`knowledge-library`/`toolchain-registration` 保持通过；本轮提交触发 CI 校验。
- 当前计数/hash：`314 methods / 340 md / 249 injectable / 65 root`；catalog 126（canonical 69 / legacy 245；E2 11 / E1 58）；manifest **517**（含 `tools/cleanroom_audit.py`）；`method-index` hash `12f6b06913ddb132e4d485b719c798eb9c6dac0437d72d51dd048cc26bc0d940`；证据边界不变：E2 本地/版本绑定，E3 真机/平台未做；L1 native-Unicorn 16B 差异、泛化新样本延期。
- 延期登记（不冒充）：E3 需 Android 真机或可用 Windows 模拟器 + 原程序回放/平台；L1 需单独逆向根因；泛化需新样本；微信/桌面投递完全移出本任务。
