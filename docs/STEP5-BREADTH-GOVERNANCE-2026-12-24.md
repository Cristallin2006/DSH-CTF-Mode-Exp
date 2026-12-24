# 领域广度探针与卡片治理（2026-12-24 Step 5）

依据 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md) Step 5：补最薄方向的**环境/验证记录与 go/no-go**，并处理卡片治理（超大/占位/缺边界/旧计数）。本轮不转 65 root；不把探针或工具验证写成 CTF 本地解出；不新增无证据卡。

## 1. 领域广度：验证与 go/no-go

| 方向 | 本轮动作 | 结果/证据 | 结论 |
|---|---|---|---|
| **Forensics/DFIR** | 确认仓库无 `ctf-forensics`；profile 级 `/root/.dsh/skills/ctf-forensics` 仅 3 个 md（SKILL + disk-timeline + memory-image）；做一次只读 ext4 删除文件恢复验证 | 自制 8 MB ext4 镜像：`evidence.txt` 删除后 `fls -r -p` 标记 `* 12`，`fsstat` 识别 Ext4，`icat 12` 只读恢复 44 B 证据（SHA256 `37c217…`）；原镜像 SHA256 `21df6b…`；证据在私有 `capability-sources/runs/step5-probes/` | **profile 级可用**；不将上游 `ctf-skills-upstream/ctf-forensics` 全量入仓；README 明确“取证由 profile 级提供、仓库技能目录不含”；未来若需可注入取证件再单独评估 |
| **Traffic-analysis** | 用本地 81 KB capture（499 包 / 73,065 B）跑 `skills/traffic-analysis/scripts/pcap_triage.py` 与 tshark | 协议分布：ARP 262、UDP-other 98（含 gQUIC 6/SSDP 48/DNS 6）、TCP-other 81（含 HTTP 16/TLS 8）、TLS 52；`pcap_triage.py` 可复现；tshark `io,phs` 交叉验证 | **工具/现有卡可用**；TLS1.3/QUIC、加密 C2、ICS/OT 深度仍缺；不以工具跑通声称新增能力，本轮不加卡 |
| **Android-re** | 用本地 APK（2.5 MB，classes.dex + arm64/armeabi-v7a/x86/x86_64 .so）跑 `scripts/apk_triage.py` | 识别包名/版本、exported activity、cleartext=true、native libs、v1 签名启发式；源码结构→native 分流；`jadx/apktool/Frida/blutter` 均未安装；androguard 可选 | **静态分诊可用**；动态/Flutter/Dart AOT 仍无环境与验证；Flutter APK 未在本地；不加卡，保留缺口 |
| **Pwn multiarch** | 检查 `gctf2025-pwn/pwn-multiarch-2` | `multiarch` 为 x86-64 PIE（stripped），是**自定义多架构模拟器**，需 `.masm` 程序与 `$FLAG`；本机有 `qemu-aarch64/qemu-mips/qemu-ppc64/gdb-multiarch`；附件副本缺执行位 | 环境具备但本题需写 MASM 程序，时间盒内不开题；**defer**，不建卡 |
| **Rev puzzlepuzzle** | 检查 `gctf2025-rev/rev-puzzlepuzzle` | Python + `arcade==3.1.0`（未安装）+ 3 MB Shakashaka 数据；需 GUI/交互校验；静态检查点存在 | 依赖/时间成本高；**defer**，不建卡 |
| **Rev-circo / rev-fluffy / iOS** | 本地缺失 | `rev-circo` 目录不存在；`rev-fluffy` 未找到资产；No iOS/macOS 工具链 | **未开题（not available）**；保留在缺口清单 |

> 边界：Forensics 验证是**自制镜像的只读工作流**，不是 CTF 题解；Traffic/Android 是本地工具/分诊验证，不是新卡证据；`ctf-forensics`/上游资料不复制进仓库。

## 2. 卡片治理

### 2.1 库存与处置（当前 247 injectable / 312 methods）

- **超大卡（>20 KB，8 张）**：`pwn-exploit/format-string` 34.4 KB、`kernel` 33.9 KB、`rop-advanced` 33.3 KB、`heap-techniques` 32.9 KB、`rop-and-shellcode` 30.4 KB、`overflow-basics` 27.0 KB、`ghidra-static/ctf-patterns` 26.8 KB、`pwn-exploit/kernel-bypass` 20.8 KB。
  - **处置**：保留为“深度 legacy 参考”，不强行拆分/删减技术内容；在 `tests/method-library.mjs` 加**允许清单 + 守卫**：新增 injectable 卡不得 >20 KB，当前 >20 KB 只能在白名单；使用多张大卡时仍须核对 128 KiB bundle 预算（见 [SKILL-WEIGHT.md](SKILL-WEIGHT.md)）。
  - 后续拆卡候选：`format-string`（可拆 leak/GOT/blind/变体）、`kernel`/`kernel-bypass`（基础/保护绕过/实验）、`rop-advanced`/`rop-and-shellcode`；需单独立项并保持证据/路由。
- **占位/超薄卡**：原 `ghidra-core/crypto-ident.md` 与 `unicorn-harness.md` 各 125 B（仅一行入口）；本轮扩为 1,079 B / 1,086 B 的**真实入口卡**：给出何时使用、指向完整卡（`ghidra-static/crypto-ident`、`re-dynamic/unicorn-harness`、`unicorn-sigtrap-trace-gates`）与失败边界。
  - 其他 <1.5 KB 的 `tools.md`/平台决策/入口卡保留为**工具/路由入口**（非空壳方法卡）；测试守卫：任何 injectable 卡 <350 B 失败。
- **缺失显式验证/失败边界（启发式）**：
  - 工具/入口/平台决策卡（如 `tools.md`、`platform-decisions.md`、`coverage-review.md`）不强行加“失败边界”段，属合理豁免；
  - 本轮为以下实质卡补“失败边界/验证/负对照”段：`traffic-analysis/pcap-triage`、`pwn-exploit/advanced`、`ctf-web/nextjs-rsc`、`ghidra-static/go-binary`、`ghidra-static/rust-binary`；
  - 其余启发式命中（多为超长旧卡/分析策略卡）保留在治理清单，后续随拆卡/重写同步；本轮不机械补模板。
- **legacy 检查**：256 张 legacy 仍无 sidecar；`cdistill lint` 仅 1 条 legacy 跳过警告；不批量补齐（Step 2 已明确分批）。新增/修改卡均保持无题名/WP/flag/实例地址/凭据；2 张扩写入口卡链接均有效。

### 2.2 守卫与测试

`tests/method-library.mjs` 新增卡片治理守卫：
- 仅 8 张白名单卡 >20 KB，无新增超大卡；
- 无 <350 B 的 injectable 占位卡（原 2 张 125 B 已扩写）；
- 既有检索/计数/负例守卫不回归。

### 2.3 旧文档/计数同步

- [REVERSE-CAPABILITY-GAP.md](REVERSE-CAPABILITY-GAP.md)：当前基线从旧 299/234 更新为 **312 methods / 247 injectable**；Rev+Android 67 张 / 361.3 KB、Pwn 67 张、root 10 张 ghidra-core vendor（45.2 KB）；历史盲测结论保留。
- [WEB-CAPABILITY-GAP.md](WEB-CAPABILITY-GAP.md)：§2.1/§2.2 标注为 B1–B4 前**历史快照**；当前计数以本文顶部的 Step 5 条目与 [SKILL-WEIGHT.md](SKILL-WEIGHT.md) 为准。
- README：明确“取证由 profile 级 `ctf-forensics` 提供，本仓库技能目录不含”；避免把外置技能写成仓库内置卡。
- 当前统一口径：**312 methods / 338 md / 247 injectable / 65 root**；catalog 113（56 带证据，E2 9 / E1 47）；manifest 508；eval 125 正 / 107 负；`method-index` hash `d98e1b2c27879e1d59d90bae3f159f7e5396c84ade78a725ab97b4ae3c9e4ee1`。

## 3. 产物、证据与下一步

- 新/改：`docs/STEP5-BREADTH-GOVERNANCE-2026-12-24.md`；2 张入口卡扩写；5 张卡补边界；`tests/method-library.mjs` 治理守卫；README/WEB-CAPABILITY-GAP/REVERSE-CAPABILITY-GAP/权重/计划/审计/CHANGELOG。
- 私有探针证据：`/root/src/capability-sources/runs/step5-probes/`（Unix 时间/文件哈希/恢复文本/Android JSON/traffic triage；不含真实 flag/凭据）。
- **未决/下一步（Step 6 可选）**：Traffic 深化（TLS1.3/QUIC/ICS/OT/encrypted C2）、Android 动态/Flutter（需工具/镜像）、Pwn multiarch / Rev puzzlepuzzle/Flutter/iOS、AI/ML/硬件/云原生等按备赛价值决定；超大卡拆分；root 保持 65 不转。
