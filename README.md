> **实验独立版：** 本仓库是 [DSH-CTF-Mode](https://github.com/Cristallin2006/DSH-CTF-Mode) 的独立实验分支，运行独立 profile `ctf-mod-exp`（默认 3081）、固定 `supervised` 路由与 `ctf-exp` 预设，并包含 `method_lookup`、收尾后同 Solver 续做的 `reopen` 生命周期、方法来源回执与拓扑身份不变量。详见[实验版说明](docs/CTF-MOD-EXP.md)。正式 profile、3080 与稳定发布版仍由官方仓库维护；本仓库修改不会自动进入正式版。

# DSH-CTF-Skill

**简体中文** | [English](README.en.md) | [日本語](README.ja.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE) [![Platform: DSH](https://img.shields.io/badge/platform-DSH-blue)](https://www.npmjs.com/package/@deepseek-ai/dsh) [![Synthetic checks](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/actions/workflows/synthetic.yml/badge.svg)](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/actions/workflows/synthetic.yml)

> **让你的大肥鱼，变成一支全栈 CTF 团队。**

面向 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai/deepseek-harness) 的 CTF 与安全分析技能库。覆盖 Web、逆向、密码学、Pwn、Android 和流量分析；离线取证由 profile 级 `ctf-forensics` 提供（本仓库技能目录不含该 skill）；支持同一 Solver 跨阶段续做、方法来源回执与拓扑身份约束、持续型子代理、结构化记忆和证据复核。

![黑客版大肥鱼：DSH-CTF-Skill 全栈 CTF 团队](assets/social-preview.png)

[能力总览](#能力总览) · [近期更新](#近期更新实验分支) · [快速开始](#快速开始) · [使用方式](#使用方式) · [架构](#架构总览) · [实测记录](#本地模式跑分记录) · [文档导航](#文档导航)

## 能力总览

**模型选择分析路线，运行层维护可靠状态，skill 提供专业方法。** 简单任务直接做；值得分工的任务再启用编排。

| 能力 | 你可以得到什么 | 入口 |
|---|---|---|
| 专业解题 | Web、逆向、密码学、Pwn、Android、流量分析等技能与按需参考资料；离线取证见 profile 级 `ctf-forensics` | [技能目录](skills/) |
| 单兵与协作 | CTF 预设选择单兵或编排；Web 提供模式与就绪状态控件 | [CTF 模式](docs/CTF-MODE.md) |
| 持续型 Solver | 独立子会话执行、进度监督、途中指导；同一 work 续做保留自身历史，交付或收尾后仍可再次唤醒 | [编排说明](skills/analysis-orchestration/SKILL.md) |
| 收尾后续做与两阶段任务 | 任务/run 同 epoch 重开、目标代次刷新、旧宿主元数据接管、旧 work epoch 重挂载；先本地附件后线上靶机也无需新建 Solver | [恢复与续做](skills/analysis-orchestration/references/resolution.md) · [Agent 操作手册](docs/AGENT-OPERATIONS.md) |
| 方法来源门与回执 | `method_lookup` 生成可审计回执；Solver 计划中每个显式声明的方法卡都必须来自最新 injectable 结果；零命中、旧回执或部分命中拒绝 | [方法门](docs/CTF-MOD-EXP.md#method-gate) · [监督技能](skills/ctf-supervisor/SKILL.md) |
| 记忆与经验复用 | 证据来源、条件、冲突与修订；按授权召回，复用经脱敏复核的方法卡 | [知识与方法库](skills/analysis-memory/references/knowledge-library.md) |
| 目标地图与长任务 | 组件关系、目标依赖和工作覆盖；node kind 与 edge kind/端点不可变，review revision 冲突受保护；长说明、续做消息与结果全文分页 | [目标地图](skills/analysis-orchestration/references/target-map.md) · [长任务](skills/analysis-orchestration/references/long-tasks.md) |

<details>
<summary>按方向浏览近期补强的知识与工具</summary>

- **Web 认证与注入（B1）**：[认证/会话/访问控制](skills/ctf-web/references/auth-access-control.md)、[JWT/JWE](skills/ctf-web/references/auth-jwt.md)、[OAuth/OIDC/SAML/CORS](skills/ctf-web/references/auth-oauth-saml.md)、[SQL/NoSQL 注入](skills/ctf-web/references/sql-injection.md)。
- **Web 服务端注入与解析（B2）**：[SSTI 模板注入](skills/ctf-web/references/ssti-template-injection.md)、[XXE/XML](skills/ctf-web/references/xxe-xml.md)、[LFI/路径穿越](skills/ctf-web/references/file-inclusion-path-traversal.md)、[GraphQL](skills/ctf-web/references/graphql.md)。
- **Web 客户端与对象链（B3）**：[客户端 XSS/CSP](skills/ctf-web/references/client-side-xss-csp.md)、[缓存投毒/请求走私](skills/ctf-web/references/cache-poisoning-request-smuggling.md)、[Java/Python/.NET 反序列化](skills/ctf-web/references/deserialization-java-python-dotnet.md)、[Node 原型链](skills/ctf-web/references/node-prototype-pollution.md)。
- **Web 高阶与收尾（B4）**：[语言代码执行/命令注入](skills/ctf-web/references/code-exec-language-specific.md)、[Web 多阶段链](skills/ctf-web/references/web-multistage-auth-chain.md)、[Web CVE 模式](skills/ctf-web/references/web-cve-patterns.md)、[Web3/智能合约](skills/ctf-web/references/web3-blockchain.md)。
- **Web 高难外部蒸馏（Wave A）**：[HTTP desync/HTTP2-3](skills/ctf-web/references/http-desync-http2-http3.md)、[XS-Leaks](skills/ctf-web/references/xs-leaks-browser-side-channels.md)、[Next.js 框架缓存链](skills/ctf-web/references/framework-cache-poisoning-chains.md)、[ORM Leaks](skills/ctf-web/references/orm-query-leaks.md)、[Error-based SSTI](skills/ctf-web/references/ssti-error-based-polyglot.md)、[解析器差分/Unicode](skills/ctf-web/references/parser-differentials-unicode.md)。
- **Web 高难外部蒸馏（Wave B）**：[OAuth/SAML 高级链](skills/ctf-web/references/oauth-saml-advanced-chains.md)、[竞态/single-packet](skills/ctf-web/references/race-conditions-single-packet.md)、[账号接管/业务逻辑](skills/ctf-web/references/account-takeover-business-logic.md)、[.NET/SOAP](skills/ctf-web/references/dotnet-soap-deserialization.md)、[DB 协议/JDBC/Cypher](skills/ctf-web/references/database-protocol-injection.md)、[客户端签名/WebAuthn](skills/ctf-web/references/client-side-signing-webauthn.md)。
- **Web 高难外部蒸馏（Wave C）**：[WebSocket/SSE](skills/ctf-web/references/websocket-realtime-protocols.md)、[云 SSRF/内网链](skills/ctf-web/references/cloud-ssrf-internal-chains.md)、[依赖混淆/CI 供应链](skills/ctf-web/references/dependency-confusion-ci-supply-chain.md)、[浏览器扩展逆向](skills/ctf-web/references/browser-extension-reverse.md)。
- **GCTF 2025 Web 会话/WP 复盘（7 张）**：[本地 Web 靶场隔离](skills/ctf-web/references/web-local-lab-isolation.md)、[Python 类污染+Perl 符号表](skills/ctf-web/references/class-pollution-flask-perl.md)、[JS safe/DevTools 反调试](skills/ctf-web/references/client-side-js-safe-devtools.md)、[XSSI/Error 原型/file](skills/ctf-web/references/xssi-error-prototype-file.md)、[共享安全源 shim salt 竞态](skills/ctf-web/references/client-side-scf-salt-race.md)、[响应 charset XSS](skills/ctf-web/references/charset-response-xss.md)、[Java 自定义 readObject](skills/ctf-web/references/java-custom-readobject-gadget.md)。
- **Crypto/Misc 转化收尾**：crypto 新增 [RSA](skills/ctf-crypto/references/rsa-attacks.md)、[ECC/同源](skills/ctf-crypto/references/ecc-and-isogeny.md)、[格/LWE/PQ](skills/ctf-crypto/references/lattice-lwe-pq.md)、[PRNG/流密码](skills/ctf-crypto/references/prng-lfsr-stream.md)、[分组/哈希](skills/ctf-crypto/references/block-modes-and-hash.md)、[古典/DH/异域](skills/ctf-crypto/references/classic-dh-exotic.md)、[ZKP/求解](skills/ctf-crypto/references/zkp-and-solvers.md)；misc 新增 [编码/媒体](skills/ctf-misc/references/encodings-media.md)、[语言沙箱](skills/ctf-misc/references/python-bash-jails.md)、[游戏/VM/约束](skills/ctf-misc/references/games-vms-constraints.md)、[DNS/Linux 提权](skills/ctf-misc/references/dns-linux-privesc.md)、[RF/CyberChef/CTFd](skills/ctf-misc/references/rf-sdr-and-tooling.md)。
- **Web 解析与框架**：[WAF 与白名单差异](skills/ctf-web/references/waf-allowlist-differentials.md)、[Elixir / BEAM 应用](skills/ctf-web/references/elixir-beam-web.md)。
- **逆向与制品**：[BEAM 静态清点](skills/re-triage/references/beam-artifacts.md)、[已保存分块组装](skills/re-triage/references/evidence-chunks.md)。
- **密码与协议**：[CRC 模型与 oracle 条件](skills/ctf-crypto/references/crc-oracle-contracts.md)、[分层协议与连接状态](skills/pwn-exploit/references/relay-session-contracts.md)。
- **本地 Pwn**：[SQLite 扩展](skills/pwn-exploit/references/sqlite-extension.md)、[seccomp 证据](skills/pwn-exploit/references/seccomp-evidence.md)、[多阶段实验](skills/pwn-exploit/references/multi-stage-local.md)、[流变换 oracle](skills/pwn-exploit/references/stream-transform-oracle.md)、[格式展开与引号上下文逃逸](skills/pwn-exploit/references/format-shell-quote-injection.md)。
- **高难会话蒸馏（2026-12-24 Step 1）**：[压缩状态机/Huffman stale 表](skills/pwn-exploit/references/inflate-huffman-stale-table.md)、[Game Boy/SM83 + MAME Lua](skills/re-dynamic/references/gameboy-sm83-mame.md)、[游戏状态派生加密 flag](skills/re-dynamic/references/state-derived-encrypted-flag.md)。
- **非 x86 与 Enclave**：[RISC-V/Keystone enclave 与宿主 OCALL](skills/pwn-exploit/references/riscv-keystone-enclave-ocall.md)、[固定地址静态目标](skills/pwn-exploit/references/fixed-address-static-pwn.md)。
- **解析器与数值序列化**：[两遍解析/校验差异](skills/pwn-exploit/references/two-pass-parser-validator-desync.md)、[大整数/数值序列化溢出与两阶段 ROP](skills/pwn-exploit/references/bigint-serializer-rop.md)。
- **对象数组与负索引栈写**：[对象数组越界、有符号计数与负索引栈写](skills/pwn-exploit/references/object-array-negative-index.md)。
- **SYSCALL 标志走私与 DF 反向复制**：[IA32_FMASK 位篡改与入口标志走私](skills/pwn-exploit/references/ia32-fmask-flag-smuggling.md)、[DF 反向复制堆下溢与页缓存写](skills/pwn-exploit/references/df-backward-copy-pipe-cache.md)、[DF 反向复制栈攻击](skills/pwn-exploit/references/df-backward-copy-stack-rop.md)。
- **运行时与对象寿命**：[自带运行时](skills/pwn-exploit/references/bundled-runtime.md)、[mallocng](skills/pwn-exploit/references/mallocng-evidence.md)、[libxml2](skills/pwn-exploit/references/libxml2-state-lifetime.md)、[nginx 模块](skills/ghidra-static/references/nginx-module-analysis.md)。
- **Windows**：[用户态分析](skills/pwn-exploit/references/windows-pwn.md)、[原生调试观察](skills/re-dynamic/references/windows-debug-channel.md)。
- **Windows 内核**：[入口/路线图](skills/pwn-exploit/references/windows-kernel-driver.md)、[WDM/IOCTL/IRP](skills/pwn-exploit/references/windows-kernel-wdm-ioctl.md)、[内核池](skills/pwn-exploit/references/windows-kernel-pool.md)、[Pipe DQE/IRP 路线](skills/pwn-exploit/references/windows-kernel-pipe-dqe.md)、[对象/Token](skills/pwn-exploit/references/windows-kernel-objects.md)、[缓解/控制流](skills/pwn-exploit/references/windows-kernel-mitigations.md)、[版本画像](skills/pwn-exploit/references/windows-kernel-build-profile.md)、[实验环境/缓存](skills/pwn-exploit/references/windows-kernel-lab.md)。
- **实验分支工作台**：[离线发现、地址核对、证据封存与 MCP 宿主检查](docs/RE-WORKBENCH.md)，设备控制与静态回写分阶段验收。

这些专题按当前问题选择。所选必需技能与参考卡由宿主全文交付，其他技能仍可发现；详细变更见 [CHANGELOG](CHANGELOG.md)。

</details>

## 近期更新（实验分支）

- **收尾后唤醒原 Solver**：`analysis_session complete` 可通过 `transition status=running, data={reopen:true, summary:"..."}` 显式重开；`dsh_orchestration reopen` 可在同一 epoch 恢复 `finished`/`disabled` run，刷新当前目标代次并重绑 objective。旧宿主已消失时自动接管；若此前 `enable` 已替换 run，可用 `reopen options={work:"原workID"}` 切回原 Solver 所在 epoch。随后 `followup` 原 work 会唤醒同一 child 并保留历史与证据，`result_revision` 随之递增；`enable` 仍创建新 epoch。
- **两阶段任务建议**：第一阶段交付后不要提前 `finish`/`complete`，review/adopted 后直接 `followup`；确需收尾或遇到服务重启时，再按 reopen 路径恢复原 Solver，不要让 `enable` 换 epoch。
- **按任务/按会话 SQLite 分片与单连接池**：实验 profile 默认启用 `sharded: true`，将任务级表（`tasks`、`records`、`events`、`orch_*`、`mem_*`）隔离到 `analysis-state-exp/tasks/<task>/state.sqlite3`，未绑定任务的会话早期 hook 事件写入 `sessions/sid-*.sqlite3`，全局库仅保留跨任务路由、租约、控制与方法记忆索引；新增 `plugins/state-pool.mjs` 在同进程多插件间共享单一 `DatabaseSync` 连接（嵌套事务自动降级 `SAVEPOINT`、空闲分片自动 checkpoint 回收），并提供 `tools/migrate_state_shards.py` 平滑拆分历史单库。
- **严格方法来源门、多域合并与索引热重载**：`method_lookup` 返回 `catalog_hash` 并按 `method-index.json` 的 `mtime/size` 自动热重载（无需重启宿主即可加载新卡）；每次查询落盘到 `analysis-state-exp/method-receipts/<session>.json`（同一 `route_revision` 内可传 `merge_prior: true` 合并跨技能域回执），路由状态同步持久化至 `route-receipts/<session>.json` 且协调器在 `enabled`/`paused` 状态放行 `dsh_ctf`，消除宿主重启后的路由死锁。 `method-index.json` 为内容确定性构建（不含生成时间戳），同内容重建 hash 稳定；改卡/改规则后可运行 `python3 tools/sync_method_pipeline.py --apply` 一键重建并同步外部 adapter、跑 cdistill 校验。Solver `skill_plan` 中每个显式 `references/*.md` 必须来自最新回执的 injectable 结果；零可注入命中、仅根目录卡、旧 route revision 或部分缺失都会被拒绝。
- **拓扑身份不变量**：同 key 的 node `kind` 与 edge 的 `kind/src/dst` 不可静默修改；review 更新增加 revision 冲突保护，避免并发覆盖。
- **验证与未完成项**：当前回归 29 组合成测试 + 3 组原生 DSH 验收通过；原生测试覆盖 `finish → 新增目标 → reopen → followup` 唤醒原 child 且 `result_revision=2`。`dispatch` 对旧 work 的重新准入、显式 no-hit fallback/override、拓扑迁移与投影重建仍未实现。

## 快速开始

### 1. 先运行一个本地示例

需要 Python 3.10+；以下命令在终端执行，Windows 可将 `python3` 换成 `python`。

```bash
git clone https://github.com/Cristallin2006/DSH-CTF-Mode-Exp.git
cd DSH-CTF-Mode-Exp
python3 examples/recovery/run.py
```

看到 `"ok": true` 即通过示例。这是无需 DSH、模型服务或靶场的合成字节恢复演示；原生子代理与记忆授权演示见[可运行示例](examples/README.md)。

### 2. 启动实验 profile（`ctf-mod-exp` / 3081）

本仓库是实验分支，按独立 profile 运行，不会修改正式 `web` profile、3080 或正式状态库。需要 DSH **0.3.0-rc.3+**、Node.js **24.22.3+**、pnpm、Python 3.10+ 与 Linux/WSL。

```bash
git clone https://github.com/Cristallin2006/DSH-CTF-Mode-Exp.git
cd DSH-CTF-Mode-Exp
pnpm install --frozen-lockfile
# 首次创建或重建实验 profile（会重置该 profile；日常启动不需要）
dsh --profile ctf-mod-exp --from-default-profile web --dump-config
dsh plugin --profile ctf-mod-exp add "$PWD"
# 启动实验 Web UI（默认 3081；可按需加 --no-open）
dsh --profile ctf-mod-exp --port 3081
```

启动后使用日志中打印的本地带 token 链接打开 Web UI（也可使用 `./tools/dsh2 web`，它等价于 `dsh --profile ctf-mod-exp --port 3081`）。实验 profile 使用独立状态 `analysis-state-exp`、`control-vault-exp`、`topology-state-exp`，预设固定为 `supervised` / `ctf-exp`。完整说明见[实验版说明](docs/CTF-MOD-EXP.md)。

### 3. 正式版与可选安装方式

本仓库不是正式发布包。需要稳定插件时，请在官方 [DSH-CTF-Mode](https://github.com/Cristallin2006/DSH-CTF-Mode) 安装当前插件包（按官方仓库当前 tag，例如 `github:Cristallin2006/DSH-CTF-Mode#v0.8.0`）；官方包不包含本实验分支的 reopen 生命周期、严格方法来源门与拓扑身份不变量。

| 方式 | 适合谁 | 下一步 |
|---|---|---|
| 仅技能 | 已有 DSH，希望直接补充专业知识 | 运行下方安装命令 |
| 旧版完整模式（DSH 0.2.x） | 需要旧版手工 profile、hooks 与状态安装流程 | 按 [入门指南](docs/QUICKSTART.md)；DSH 0.3.0+ 请使用实验 profile 或官方插件包 |

仅技能安装：

```bash
python3 tools/doctor.py --mode skills
python3 tools/setup.py --mode skills          # 预览
python3 tools/setup.py --mode skills --apply  # 应用
```

以上方式不会启用 `ctf-mod-exp` 的实验 profile 能力。旧版完整模式需要 Linux/WSL、Node.js 24+ 和已安装的 DSH 0.2.x；还需初始化状态、配置自己的模型并注册宿主插件。它与 DSH 0.3.0 的同 id profile 行不能叠加；升级前先备份、暂停任务并确认收尾。插件说明与旧版流程见 [插件说明](docs/PLUGIN.md) 和[入门指南](docs/QUICKSTART.md)；专业工具按方向准备，见 [TOOLSET](TOOLSET.md)。

> 本页介绍实验仓库 **main**；当前实验包版本为 `0.8.0-exp.10`，最近修改记录在 [CHANGELOG](CHANGELOG.md) 的 Unreleased 段，尚未打新 tag。稳定版本与发布说明以官方 [DSH-CTF-Mode](https://github.com/Cristallin2006/DSH-CTF-Mode) 为准。

## 使用方式

启动实验 profile 并打开 3081 后，新会话使用固定的 `ctf-exp` 预设；主 agent 仍需按 `ctf-mode` 要求先用 `dsh_ctf select mode=supervised` 确认任务范围，宿主才会加载监管基础技能与所选材料。正式插件包可在新会话预设菜单选择 **CTF 模式**；设置过程见 [CTF 模式](docs/CTF-MODE.md)。

直接给主 agent 下任务，例如：

| 场景 | 示例提示词 |
|---|---|
| 单题 | 请分析 `<附件路径>`，选择相关 skill，交付复现脚本、证据和验证结果。授权范围是 `<范围>`。 |
| 多个独立目标 | 请用编排模式处理 `<题库目录>`，按独立目标分工，声明所需技能与工具，逐项报告状态。 |
| 两阶段任务（先本地、后线上） | 第一阶段先分析 `<本地附件>` 并交付本地 flag，**先不要** finish 或 complete；第二阶段线上靶机 `<地址>` 就绪后登记目标，用 `reopen` 恢复原 run（如已收尾）并 `followup` 原 Solver 继续，不要新建 Solver。 |
| 补材料或收尾后续做 | 新材料/新阶段位于 `<路径或目标>`。若原 Solver 已收尾或任务已 complete，先按[重开与续做](docs/AGENT-OPERATIONS.md)恢复同一 epoch（必要时带原 work ID 切回旧 epoch），再 followup 同一 Solver；要新增方法卡时先重新 `method_lookup`。 |

途中建议发送给主会话，再由主代理转交 Solver；消息送达、理解与实验验证分别核对。暂停、恢复、纠偏、收尾后续做和完整提示词见 [Agent 操作手册](docs/AGENT-OPERATIONS.md)。

## 架构总览

下面展示启用编排后的主要关系。单兵任务由主代理直接使用专业 skill 和已有工具。

```mermaid
flowchart LR
    U["用户目标与授权"] --> C["主 Agent<br/>策略与复核"]
    K["专业 skill<br/>完整正文与按需专题"] -.-> C
    C <-->|派单与进度| R["运行层<br/>派发与监督"]
    R <-->|执行与反馈| S["持续型 Solver<br/>分析与执行"]
    K -->|所选材料全文交付| S
    S --> T["显式授权的工具"]
    R <--> M[("状态 · 记忆 · 目标地图")]
    S -.->|获准范围内只读| M
```

主代理负责判断与复核，Solver 负责具体工作；运行层记录状态、交付和授权。记忆按范围共享，重要前提变化后需重新复核。完整数据流、目录结构与运行边界见[架构文档](docs/ARCHITECTURE.md)。

实验分支在编排之上补充三类可检查约束：**生命周期 reopen**（任务/run 同 epoch 恢复、目标代次刷新、旧宿主接管与旧 work epoch 重挂载）、**方法来源回执**（最新 lookup 覆盖计划中的所有显式方法卡）和**拓扑身份不变量**（node kind、edge kind/端点不可变）。

## 本地模式跑分记录

用户提供的 **TSecBench v1 本地模式**历史结果，模型标签为 **Deepseek**：

| 测试时间 | 获得点数 | 综合得分 | 页面完成率 | 答对 Flag | 全对题数 |
|---|---:|---:|---:|---:|---:|
| **2026-10-18 18:48** | **22300** | **96.94** | **95.9%** | **71/74** | **61/63** |

这是本地记录，不代表官方榜单成绩。截图未标注具体模型版本或代码修订，不能归因为当前 main 或某次修改的收益。[分项结果、此前记录与评测说明](docs/BENCHMARKS.md)。

## 兼容性与验证

实验 profile 与插件包已在 **Linux/WSL、DSH 0.3.0-rc.3、Node.js 24.22.3、Python 3.10+** 环境完成安装、Web 控件、技能交付、原生 Solver、只读协作与收尾后 reopen 续做验收；其他宿主版本需核对兼容性。旧版 Python 完整模式面向 DSH 0.2.x，不能与 0.3.0 的同 id profile 行混用。Windows 专题包含原生观察工具，完整宿主集成的验收平台仍为 Linux/WSL。

- 编排、目标地图与项目方法库为可选实验能力；多代理的收益取决于任务独立性和交接成本。
- 并发与上下文容量取决于当前配置、模型和宿主。长材料支持全文分页，上游已经截断的内容无法补回，也不承诺固定 1M 上下文。
- skill 和记忆不增加执行权限；工具成功、结果被采纳与原目标接受分别判断。可选 HTTP 控制器的覆盖范围见[运行边界](docs/ARCHITECTURE.md#能力边界与已知限制)。
- 方法来源门只校验 Solver 计划中显式声明的 `references`；已准入计划的加载、`skill-materials.json` 自动必需引用和 Solver 运行中按需 `skill` 调用不受回执门限制。`dispatch` 对旧 work 的重新准入、显式 no-hit fallback/override、拓扑迁移与投影重建尚未实现。

本地验证使用合成输入与确定性模型适配器，不调用真实模型或靶场。当前回归为 29 组合成测试 + 3 组原生 DSH 验收（共 32 组）；运行需要 Python 3.10+ 和 Node.js 24+：

```bash
python3 tests/run.py
# 可选：DSH 0.3.0 原生宿主验收（技能交付、原生 Solver、只读协作、reopen 生命周期）
export DSH_NATIVE_PACKAGE_ROOT="$(npm root -g)/@deepseek-ai/dsh"
python3 tests/run.py --native
```

测试验证实现机制，真实解题效果需另行评估。[自动检查](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/actions/workflows/synthetic.yml)包含安装、知识契约、离线工具和编排回归。

## 文档导航

| 想做什么 | 阅读 |
|---|---|
| 了解实验 profile、生命周期与方法门 | [实验版说明](docs/CTF-MOD-EXP.md) · [实验设计](docs/CTF-MOD-EXP-DESIGN.md) |
| 安装、配置或升级 | [快速开始](docs/QUICKSTART.md) · [插件集成](plugins/README.md) |
| 下任务、指导 Solver、暂停或续做 | [Agent 操作手册](docs/AGENT-OPERATIONS.md) · [CTF 预设](docs/CTF-MODE.md) |
| 了解设计和目录结构 | [架构与运行边界](docs/ARCHITECTURE.md) |
| 准备分析工具或运行演示 | [工具环境](TOOLSET.md) · [可运行示例](examples/README.md) |
| 查看战绩或版本变化 | [评测记录](docs/BENCHMARKS.md) · [更新日志](CHANGELOG.md) |
| Web 能力缺口、B1–B4 转化与评测规划 | [Web 能力缺口审计](docs/WEB-CAPABILITY-GAP.md) · [评测查询设计](docs/web-eval-design.yaml) |
| 高难度 Web 外部来源与蒸馏计划 | [外部来源筛选清单](docs/WEB-EXTERNAL-SOURCES.md) · [版本与适用性管理](docs/WEB-VERSION-POLICY.md) · [Skill 重量清单](docs/SKILL-WEIGHT.md) |
| Google CTF 2025 Web 验证与隔离修复 | [GCTF 2025 Web 验证/补卡](docs/WEB-VALIDATION-GCTF2025.md) · [Web 能力缺口 §8](docs/WEB-CAPABILITY-GAP.md) |
| Web 短板资料与复现前置 | [Web 短板资料清单](docs/WEB-GAP-SOURCES.md) |
| 运行档案标准与 Supervisor 有效性 | [运行档案索引](docs/runs/README.md) · [Supervisor 有效性分析](docs/runs/SUPERVISOR-EFFECTIVENESS.md) · [档案模板](docs/runs/_TEMPLATE.md) |
| Agent 评测与档案口径 | [评测/复核指南](docs/AGENT-EVALUATION-GUIDE.md)（首轮/复测、盲测/知情、验收分级、开销） |
| 近期运行评估分析 | [2026-12-23 评估分析](docs/runs/EVALUATION-ANALYSIS-2026-12-23.md) · [运行明细 CSV](docs/runs/runs-2026-12-23.csv) |
| 逆向能力盘点与强网杯难度评估 | [逆向能力缺口与强网杯评估](docs/REVERSE-CAPABILITY-GAP.md) |
| 转化收尾与全 skill 状态 | [转化收尾报告](docs/CONVERSION-CLOSURE.md) · [转化知识复核](docs/CONVERSION-REVIEW.md) |
| 强网杯 2026 Reverse 盲测 | [Rev 盲测记录（含 license R2）](docs/REV-VALIDATION-2026QWB.md) · [license 失败复盘与补卡](docs/REV-LICENSE-POSTMORTEM.md) |
| 强网杯 2026 Web WP 复盘与绕过/诱饵学习 | [QWB 2026 Web WP 分析](docs/WEB-QWB2026-WP-ANALYSIS.md) · [诱饵/真值卡](skills/ctf-web/references/web-decoy-identification.md) |
| 注入卡片与知识库覆盖/能力缺口审计 | [2026-12-24 覆盖与能力缺口审计](docs/COVERAGE-GAP-AUDIT-2026-12-24.md) |
| 覆盖与能力缺口补齐方案（逐步执行） | [2026-12-24 补齐方案（Step 1–5 + 游戏 RE/Pwn 深化 + 路线诱饵 + 工具注册 + 第三轮复盘）](docs/COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md) · [知识库/评测对齐记录](docs/WEB-EXTERNAL-SOURCES.md) |
| 非 Web 域级检索评测 | [2026-12-24 非 Web 域级评测（Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain）](docs/NONWEB-EVAL-2026-12-24.md) |
| 关键机制验证与 E2 记录 | [2026-12-24 机制验证（CVE-2025-5263 / SCF 可行性）](docs/MECHANISM-VALIDATION-2026-12-24.md) |
| 领域广度探针与卡片治理 | [2026-12-24 Step 5 广度/治理](docs/STEP5-BREADTH-GOVERNANCE-2026-12-24.md) |
| 游戏 RE 与 Pwn 深化方案 | [2026-12-24 游戏 RE/Pwn 深化](docs/GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md) |
| 工具层注册与下一步方案 | [2026-12-24 工具层补齐/注册与下一步](docs/TOOLCHAIN-REGISTRATION-AND-NEXT-PLAN-2026-12-24.md) |
| 第三/四/五轮 UE native VM 复盘 | [2026-12-25 UE native VM 复盘（第三轮失败→第四轮学习性→第五轮 clean-room 独立解出）](docs/RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md) |
| Skill 优化设计 | [2026-12-25 Skill 能力库下一步优化设计（审计自动化/协议/评测）](docs/SKILL-OPTIMIZATION-DESIGN-2026-12-25.md) |
| 工具缺口审计 | [2026-12-25 Wine / 虚拟机 / Windows 宿主工具审计](docs/TOOL-GAP-AUDIT-2026-12-25.md) |
| 签名 Cookie KDF 复盘 | [2026-12-25 公开 KDF 参数与自定义签名 Cookie 失败复盘](docs/SIGNED-COOKIE-KDF-POSTMORTEM-2026-12-25.md) |
| 反馈问题或贡献知识 | [贡献指南](CONTRIBUTING.md) · [Issues](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/issues) |

## 许可与致谢

原创代码以 [MIT](LICENSE) 发布，收录或衍生内容保留上游适用许可。代码来源、架构参考与知识归纳见 [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES.md)。
