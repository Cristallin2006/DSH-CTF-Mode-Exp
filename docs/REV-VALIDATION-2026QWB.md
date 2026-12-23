# 强网杯 2026 Reverse 盲测记录（2026-12-22/23）

目标：用当前 Rev 卡片与 supervised CTF 工作流，对强网杯 2026 三道 Reverse 做**可见、隔离、不使用 WP/答案/联网**的盲测；记录解出情况、时间、卡点与工具问题。详细私有记录（含 flag/会话 ID/证据路径）在仓库外。**`license` 失败复盘与补卡见 [REV-LICENSE-POSTMORTEM.md](REV-LICENSE-POSTMORTEM.md)。**

## 1. 测试协议

- **宿主**：实验 `ctf-mod-exp`（3081），`ctf-exp` 固定 supervised；host `maxParallel=1`（单主 Solver 串行）。
- **可见会话**：为 3 题分别创建独立 Web 会话（标题 `Rev评测-ELFStudy-20261222` / `Rev评测-firmware-20261222` / `Rev评测-license-20261222`）；用户可在 3081 会话列表直接查看完整过程与报告。
- **隔离**：只把每题 `题目.md` 与 `附件/` 复制到 `/root/src/rev-eval-qwb2026/<题>/`；不提供 WriteUp、solve 脚本、flag、其他题目目录；提示明确禁止访问本地 WP 归档、联网、读取其他评测目录。测试后检查 tool-call，未发现越界访问。
- **验证标准**：必须用未修改的原程序在本地验证（ELFStudy 原 ELF；firmware 原 `fw_a` + 独立 SM4 解密；license 原程序接受），不能只靠猜/静态候选。
- **时间盒**：license 95 分钟（到期由评测调度收尾）；firmware 因 host 并发排队，triage 完成后暂停，槽释放后给 30 分钟继续，实际在时间内解出。
- **人工介入**：0 次解题提示/人工解题；仅有调度操作（firmware 暂停/恢复、license 时间盒停止）。**重要边界**：supervised 会话内部 supervisor 有正常的 checkpoint/steer/guidance；因此这不是“单模型无协调一次通过”的纯净单发成绩，E2 证据需注明。

## 2. 结果

| 题目 | 结果 | 时间 | 原程序本地验证 | 卡片/路径 |
|---|---|---|---|---|
| Reverse1 ELFStudy（LOAD slack + IFUNC/重定位加载期自解密） | **解出** | **17.3 分钟**（23:33–23:50） | 未修改原 ELF：exit 0、stderr 空、stdout 末行 `flag accepted`；负对照拒绝 | 初计划 `re-triage/triage` + `ghidra-static/ctf-patterns`；按需 `ghidra-core`；未使用 `elf-loader-slack-iframe` 也解出 |
| Reverse2 firmware（x86-64 校验器 + RISC-V 固件 + OTA + SM4-CTR/SM3） | **解出** | 会话墙钟 137 min（host 排队+暂停）；**实际活跃约 18–20 分钟**（triage ~2 min + 恢复后 ~16–18 min） | 未修改 `fw_a`：`twin-fw: verification ok`、exit 0；30B OTA 载荷独立 SM4-CTR 解密，两套实现一致；未 patch/强制成功 | 注入 `re-triage/firmware` + `firmware-keymat-ota`；solver 同时沿动态/验证边界推进 |
| Reverse3 license（1.75 MB 静态 ELF；anti-debug + SIGTRAP/TF 单步自修改 VM + Chow 白盒 AES） | **95 分钟时间盒内未解出** | solver 活跃 ~96 分钟（23:56–01:32） | 未取得有效 flag，未完成原程序验证；报告如实标记 blocked，未编造 | 阶段二注入 `re-triage/triage`、`ghidra-static/ctf-patterns`、`runtime-dependent-verifier`；**未纳入** `re-dynamic/trap-trace-instruction-decrypt` |

**第一轮盲测总计：2/3 解出。** 加载期 ELF/IFUNC 与多架构固件/OTA 两类已能在约 17–20 分钟活跃时间内解出；白盒 + 反调试 + 异常驱动自修改 VM 的组合题 R1 95 分钟未解出；**R2 route-fixed 在 ~43.6 分钟解出**，见 §2.1。

### 2.1 第二轮 route-fixed 复测：`license` 解出（2026-12-23）

第一轮失败复盘后新增 2 张 Rev 卡（见 [REV-LICENSE-POSTMORTEM.md](REV-LICENSE-POSTMORTEM.md)）。随后用**全新隔离目录** `/root/src/rev-eval-qwb2026-r2/Reverse3_license` 起了可见会话 `Rev评测2-license-20261223`，仍禁止 WP/R1 旧产物/网络，只给 `题目.md` + `附件/`；**route-fixed** 允许使用复盘后的新卡/路由，并把 trace-first/分层依赖图/20–30 分钟 checkpoint 写入首轮要求；时间盒 120 分钟。

| 项目 | R1（盲测） | R2（route-fixed 复测） |
|---|---|---|
| 结果 | 95 分钟未解出（solver 活跃 ~96 min） | **解出**；Solver 返回约 **43.6 分钟**，会话墙钟 45.2 分钟（12:38–13:23） |
| 注入/计划卡 | `triage`、`ctf-patterns`、`runtime-dependent-verifier`；**未纳入** `trap-trace` | `unicorn-sigtrap-trace-gates`（lookup 第 1）、`whitebox-cipher-vm-hybrid`、`trap-trace-instruction-decrypt`、`runtime-dependent-verifier` |
| 主路线 | 注入/fast 副本/门修补 + 白盒模型；未闭合 | 校准 Unicorn SIGTRAP/TF 轨迹、逐字节输入门枚举、Feistel/线性求逆 + 8→4 降维/2^32 枚举（6 个前半候选）、后缀门恢复、唯一候选交原程序 |
| 验收 | 无 | 未修改原程序、正常 stdin、无调试器：exit 0、stdout `please input your license: flag{...}`、stderr 空；重复运行一致；lead 从原 ZIP 重新解出二进制独立复验，SHA256 一致 |
| 20–30 min checkpoint | 无稳定轨迹/门清单 | 已有稳定 Unicorn 轨迹、输入门清单与分层假设；无注入 rabbit hole |

- R2 的求解路径与第一轮复盘参考路径一致：Unicorn trace-first → 环境/TF/syscall 校准 → 输入相关指令解密门 → Feistel/线性求逆与 8→4 降维/查表枚举 → 6 候选 → 原程序验证。
- **证据边界**：R2 是 **route-fixed supervised 复测**（提示/计划显式使用新卡；supervisor guidance 活跃；无人工解题提示；无 WP/答案/网络），不是纯净单发盲测；不能据此宣称“游刃有余”或正式 E2，但验证了新卡/路由对 `license` 有效。R2 未使用 R1 旧产物，目录与网络审计无越界。
- 合计：R1 盲测 2/3；R2 route-fixed 补上 `license`，**QWB 2026 Reverse 三题在不同轮次均已至少解出一次**；严格单发/多届基准仍待补。

## 3. 主要发现

1. **“游刃有余”仍不成立（对最高组合难度）**：简单/中等 QWB 2026 Reverse 已能稳定；`license` 的白盒 AES + SIGTRAP/TF VM + 大规模 gate/keystream 耦合超过 95 分钟，说明 Rev 在“反调试/自修改 VM + 密码白盒”组合上仍缺深度与有效路径选择。
2. **卡片选择缺口**：`trap-trace-instruction-decrypt` 存在于 `re-dynamic`，且对含 SIGTRAP/TF/自修改/VM 的观察检索排名第 1；但 `license` 分诊后阶段二 query 未包含 anti-debug 关键词，计划也没纳入该卡。已修：`re-dynamic/SKILL.md` 增加异常驱动自修改路由；`ctf-supervisor/SKILL.md` 增加“观察到 SIGTRAP/TF/单步/VM-JIT+反调试/白盒时重新检索并显式考虑 trap-trace + runtime-dependent-verifier”规则。
3. **Ghidra RPC 环境缺口**：`/root/ghidra-rpc-venv` 缺 `ghidra_rpc` 模块，daemon 启动失败；ELFStudy/license 均回退到 headless Ghidra + Java GhidraScript。已在测试中修复（从 `skills/ghidra-core/engine/ghidra-rpc` editable 安装），`venv_health.py` 通过、RPC CLI 可用；后续仍需在开题前做 RPC/daemon 预检。
4. **host 并发=1 的评测开销**：三会话并行但 Solver 串行；firmware 排队+pause 导致墙钟 137 分钟，实际活跃仅 ~18–20 分钟；license 占槽 ~96 分钟阻塞 firmware。多题基准应串行排程/显式队列，或使用独立 benchmark host 提高并发（不改变比赛单 Solver 产物）。
5. **supervised 协调边界**：solver 有 supervisor guidance/steer；ELFStudy/firmware 仍以 Solver 独立工具与证据完成；license 的 guidance 未使其通过。测试结果应记作“supervised 模式结果”，不是纯单发成绩。
6. **无泄漏/不编造**：未读取 WP/答案/网络；license 无 flag 时如实收尾；两道已解 flag 与原程序/独立推导一致，并与参考 WP 事后核对一致。
7. **工具/环境可复现**：ELFStudy/firmware 的 `work/` 报告与脚本、license 的 `work/` 部分证据均保留；firmware 的独立 SM4 解密与 `fw_a` 验证分离，边界清楚（`fw_a` 不消费 flag 载荷）。

## 4. 下一步

1. **重跑 license（已完成，见 §2.1）**：R2 route-fixed 注入两张新卡 + `trap-trace` + `runtime-dependent-verifier`，约 43.6 分钟解出；下一步做无提示/单发与多届复验。
2. **失败驱动补卡（已完成，见 [REV-LICENSE-POSTMORTEM.md](REV-LICENSE-POSTMORTEM.md)）**：新增 `re-dynamic/unicorn-sigtrap-trace-gates.md`（Unicorn SIGTRAP/TF 轨迹 + 环境/syscall 语义 + 输入门 + Feistel/线性/8→4 降维/查表枚举）与 `re-dynamic/whitebox-cipher-vm-hybrid.md`（Chow/T-box 白盒 + 受保护 VM + 全局状态/验收边界）；补强 `trap-trace`、`verification-decoy` 与路由/监督规则；Ghidra RPC venv 已修复。**R2 已直接使用这些卡并解出。**
3. **工具 preflight**：Ghidra RPC daemon、headless、z3/angr、Unicorn、pwndbg/gdb、strace、Frida 等纳入开题检查；RPC 修复后做一次真实 daemon 健康验证。
4. **扩大基准**：QWB 2023–2025 Reverse、其他高难赛事；记录“是否解出/活跃时间/卡点/人工/卡选择”；把 E2 证据绑定到具体卡（如 `firmware-keymat-ota`、`trap-trace-instruction-decrypt`、`elf-loader-slack-iframe`）。
5. **公平对比**：如需“单发”成绩，关闭 supervisor guidance 或记录 steer 次数；保持“不读 WP/不联网/原程序验证”不变。
