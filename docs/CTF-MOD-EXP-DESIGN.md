# ctf-mod-exp：独立 profile + 监管/单主 Solver 设计（V2）

状态：**Phase 1 + Phase 2 全类别方法检索已实施并验证；P0/P1 隔离与门禁修复已完成**；Phase 3 UI/评测未开始。正式 profile 未修改。  
V2 变更：放弃“同 profile 第二 preset”的方案，改为**独立 profile + 实验性 CTF 插件**；用 `dsh2` 启动 3081。  
前置：
- `../2026-12-18-wp-distillation/DESIGN.md`（方法层/案例层与 `method_lookup`）
- `../2026-12-18-contest-session-analysis/REPORT.md`、`REPORT-more-contests.md`

## 实施结果（Phase 1）

- 独立实验仓库：`/root/src/DSH-CTF-Mode-Exp`（GitHub `https://github.com/Cristallin2006/DSH-CTF-Mode-Exp`，分支 `main`，当前 tag `v0.8.0-exp.4`）；由原 `exp/ctf-mod-exp` 历史迁入，源仓库 `DSH-CTF-Mode` 的正式 main/release 未改。
- 新 profile：`ctf-mod-exp`（由 web 模板创建，独立 `package.json`/`node_modules`/state）。
- 实验插件包版本：`@cristallin2006/dsh-ctf-mode@0.8.0-exp.1`，通过 link 指向 worktree；正式 web profile 仍使用预装正式版本。
- 启动 wrapper：`/usr/local/bin/dsh2`；`dsh2 web` → `dsh --profile ctf-mod-exp --port 3081`。测试时 3081 已成功启动并返回 Web 页面；测试实例已停止，3080 正式实例未受影响。
- 实验 preset：显示名“CTF 实验模式（监管）”，`mode` 固定 `supervised`；主会话监管，单个 primary Solver；UI 增加“切换监管”标签并锁定监管模式。
- host gate：监管不能直接执行目标工具；`enable` 必须 `max_parallel:1`；Solver 必须非空 `skill_plan` 且至少包含一个方法卡 `references`；拒绝 observer；存在未收尾 Solver 时拒绝再 `add`。
- 新文件：`skills/ctf-supervisor/SKILL.md`（监管清单）；`tests/ctf-supervised.mjs`（含 7 项 gate 检查）。
- 测试：`tests/run.py`（16 组 synthetic）通过；`tests/ctf-supervised.mjs` 通过。
- 隔离：`analysis-state-exp`、`control-vault-exp`；正式 profile 的 `analysis-state` 未改。
- 注意：DSH 全局会话历史是否按 profile 隔离仍需验证；方法层、`method_lookup` 和 Phase 3 UI 尚未实现。

## 实施结果（Phase 2，方法检索与覆盖审计）

- 方法目录：`method-library/method-index.json`，覆盖 `skills/**/*.md` 中 237 个方法/参考条目；18 个 skill 入口与 8 个私有案例库单独归档（263 个 Markdown 全部有分类，无遗漏）。
- 方法查询：`plugins/ctf-mode/method-library.mjs` + `ctf-mode` 中的 `method_lookup` 工具；支持 observations/tags/skills/limit，返回 `skill` + `reference`、命中原因、摘要与 headings；主监管的 coordination 白名单已允许该方法查询。
- 方法门：监管调用 `method_lookup` 后，`ctf-mode` 记录当前会话的 lookup 回执（route revision、catalog hash、可注入 refs、结果摘要；实验配置落盘到 `analysis-state-exp/method-receipts/<session>.json`）；`dsh_orchestration add / set_skills / followup` 要求先有与当前 route revision 一致的最新回执，且 Solver 的**每个** method reference 都必须来自该回执的 injectable 结果。零可注入命中、仅有根目录卡或部分引用未命中均会拒绝；新检索原子替换旧回执。未调用 lookup 的 add 未通过测试。
- 私有 WP 层：`method-library/case-ledger.json` 记录 41 个 QWB WP 的路径、写回哈希、类别、状态和 method 链接；17 个 PWN WP 全部映射到方法卡，所有 41 个 WP 均有 ledger 条目（Web 9、Crypto 6、Misc 6、Reverse 3、PWN 17）。
- 非 PWN 覆盖：为 24 个非 PWN WP 中的 21 个有实质内容的 WP 新增方法卡：Web 8、Crypto 5、Misc 5、Reverse 3；Web1/Crypto6 未解出且无 WP 内容、Misc6 为问卷，三者保留 ledger 并映射到基础方法卡（由 24/24 非 PWN WP 覆盖，未省略来源）。
- Reverse 二轮覆盖：另新增 1 张交叉卡 `re-dynamic/references/verification-decoy-triage.md`，并把输入相关代码解密、TF/syscall 时序、加载期反调试、跨架构动态取数、白盒/旁路载荷边界补入既有 Reverse 卡。
- PWN 缺失补齐：新增 `constrained-polyglot.md`（PWN14）、`kvm-guest-receipts.md`（PWN16）、`windows-driver-ring.md`（PWN17），并加入 `pwn-exploit/SKILL.md`；原 17 张卡正文保持不变，未被删除或重写。
- Windows 内核能力补齐并扩展广度：以 `windows-kernel-driver.md` 为路线入口/子系统地图，新增 `windows-kernel-wdm-ioctl.md`、`windows-kernel-pool.md`（通用池回收）、`windows-kernel-pipe-dqe.md`（从原 pool 卡拆出的版本敏感路线）、`windows-kernel-objects.md`、`windows-kernel-mitigations.md`、`windows-kernel-build-profile.md` 与 `windows-kernel-lab.md`；`windows-pwn/mitigations/heap/abi-rop` 明确限定为用户态，`windows-driver-ring` 保留为会话缓存/RING/TXN/MAC 专题；`ctf-supervisor` 增加题型变化后重查/更新计划与正式交付要求。Windows 实验工具注册到 doctor/TOOLSET，`windows_lab_assets.py`/`windows_vm_ctl.py` 与本地资产清单用于复用缓存、减少重复下载。
- 审计：用 DSH credentials 中的模型 key 对 PWN14/16/17 WP 与新卡做过三轮语义审计，补充了状态/投影/编码、多进程、协议边界、插值/认证、驱动提交契约、运行时发现、证据层级等缺失项；完整 WP 源仍在 case ledger/上游 WP 库，未丢弃。
- 验证：`tests/method-library.mjs` 覆盖 263 个 skill Markdown、41/41 WP 映射、24 张新 WP 方法卡（3 PWN + 21 其他类别）、1 张 Reverse 交叉卡、17/17 PWN 映射及跨类别检索排序；synthetic suite 18 组通过；`dsh2 web` 在 3081 启动、HTTP 响应正常，测试实例已停止。
- 已知边界：本轮未重写原 17 张卡中的 review/WP 叙事；method/case 分离目前是索引层、私有 ledger 与新增卡层面，原有卡正文的知识完整保留。Phase 3 UI、自动候选、自动预取与实际模型解题对比尚未实现。
- 当前实验版本：`main`（由 `exp/ctf-mod-exp` 提交历史迁入独立仓库）；包版本 `0.8.0-exp.3`。

## 1. 方案结论

- 新建一个独立的 DSH profile，名字候选 **`ctf-mod-exp`**，从 shipped **web** 模板创建。
- 新 profile 安装**实验版 CTF 插件**（候选：同一 `DSH-CTF-Mode` 仓库的实验分支/标签）。正式 profile `web` 仍使用正式 main 版本，两者互不影响。
- 新 profile 的 CTF 行为**固定为 supervised**：主会话是监管指挥，唯一一个主 Solver 负责解题。不再在该 profile 里保留 solo/orchestrated 作为主模式；3080 的正式 profile 作为对照组。
- 启动命令：新增 wrapper `/usr/local/bin/dsh2`；默认把 `dsh2 web` 映射到 `dsh --profile ctf-mod-exp --port 3081`。正式 `dsh web` 仍监听 3080。
- 新 profile 与正式 profile 并发时会有第二个 DSH host 进程和插件加载；这是选择 profile 换取隔离的代价，用户已接受。若不开第二个 profile，则不占运行内存，只占磁盘。这里不再采用 second preset。

### 为什么不用第二 preset

- 第二 preset 省一份 host 进程，但需要处理同一 host 内的 tool 名、skill、ctfUi 服务、mode/ID 和 preset 注册冲突，还要在正式 bundle 上维护实验代码。
- 独立 profile 的插件版本、package.json、node_modules、cordis patch、analysis-state 都可独立；实现和回滚更直接。
- 代价是并发运行时多一套 DSH host 进程；3080/3081 分别属于两个 profile，可以并行。

## 2. 隔离边界

### 新 profile 的独立项

- profile 目录：`$DSH_HOME/profiles/ctf-mod-exp`；独立 `package.json`、依赖、`cordis.patch.yml`、node_modules。
- 插件版本：实验分支/实验包只装在 `ctf-mod-exp` profile；正式 `web` 不改。
- CTF 服务状态：实验分支/实验 profile 使用独立的：
  - `analysis-state` → 候选 `analysis-state-exp` / profile 专属目录；
  - `control-vault` → 候选 `control-vault-exp`；
  - `ctf-ui-settings.json` 等状态文件；
  - 避免两个 DSH host 同时写同一个 SQLite/state。
- 进程/端口：独立 host，默认 3081；正式 3080 不受影响。
- 插件/技能/参数：实验 profile 的 CTF skills 和 preset 可以在实验分支中调整；正式 profile 仍读正式版本。

### 仍需确认的共享项

- 模型/API 凭据、DSH 登录信息和部分全局设置位于 `$DSH_HOME`，预计仍共享；不另建 DSH_HOME。
- DSH 的会话历史/工作区记录可能仍是全局 `~/.dsh/sessions`，不一定按 profile 隔离。第一版保持同一 `$DSH_HOME`、隔离 CTF 的 analysis-state；如果会话历史也必须完全隔离，再考虑独立 `DSH_HOME`（会增加复杂度，不放进第一版）。
- 方法/案例数据在 Phase 2 使用实验分支中的独立方法/provider，不改正式 `pwn-exploit`。

## 3. 启动与安装

### 目标启动方式

```text
dsh web                # 正式 profile，3080，不改变
dsh2 web               # 实验 profile，3081
dsh2 web --no-open     # 透传参数
dsh2 web --port 3090   # 允许覆盖默认端口（wrapper 处理）
```

实现时验证 DSH 的 CLI 语义：

- `dsh --profile <name>` 的 profile 决定 app；`dsh web` 是 `dsh --profile web` 的简写。
- `dsh2` 作为 wrapper，把可选的 `web` 参数去掉，调用 `dsh --profile ctf-mod-exp --port 3081`。
- wrapper 需要处理 `--port` 已存在的情况：已有显式端口时不重复追加；没有则补 3081。
- 默认 host 保持与正式 profile 一致；不传端口时使用 3081。

Wrapper 文件候选：`/usr/local/bin/dsh2`（root 创建、chmod +x），不改 `/opt/node24/bin/dsh`。

### Profile 初始化与插件安装

1. 使用 DSH CLI 从 `web` 模板创建 `ctf-mod-exp` profile。
2. 把实验版 CTF 插件安装进该 profile：
   - 候选 A（推荐）：同一 `DSH-CTF-Mode` 仓库的 `exp/ctf-mod-exp` 分支/标签，profile 依赖该实验 ref；正式 profile 仍依赖 main/正式 release。
   - 候选 B：独立包 `@cristallin2006/dsh-ctf-mod-exp`；需要复制/维护全套技能和 host rows，成本更高。
3. 不安装正式 CTF 插件到实验 profile（如果 web 模板没有 CTF 插件）；实验 profile 只运行实验 CTF 插件。
4. 启动 `dsh2 web` 前，确认：
   - 3081 未被占用；
   - 正式 3080 仍在运行；
   - 实验 profile 的 patch/state 路径已指向独立目录；
   - 新 profile 未改正式 profile 的 `package.json`/`node_modules`/`cordis.patch.yml`。

## 4. 角色与监督流程

### 角色

| 角色 | 实例 | 能做 | 不能做 |
|---|---|---|---|
| 监管指挥 | 实验 profile 的主会话 | 读/检索/方法检索、选 skill、调用 orchestration、检查 delivery、steer/review、收尾 | 直接执行目标工具/利用 |
| 主解题 | 唯一一个持续型 Solver | 执行分析/调试/利用/验证；接收 host 加载的 skill 与方法卡 | 同时再开一个主 Solver；绕过监管 |

不引入第三个 supervisor agent。主会话就是监管；现有 `analysis-orchestration` 是执行层。

### 实验 preset 固定 supervised

- 实验 profile 的 CTF preset 直接固定为 supervised；不提供 solo/orchestrated 作为主选择（避免用户/agent 再次选错）。
- 新 preset 的显示名建议“CTF 实验模式（监管）”；正式 3080 仍是原 CTF 模式。
- 实验分支需要调整 `ctf-mode` 的 mode 列表与 `ctf-ui` 的实验客户端：只显示/接受 supervised；不修改正式 profile 的 UI 代码。
- Agent 仍需完成一次路由/skill 计划选择，用于加载 supervisor 指令和 analysis-orchestration；该选择不再是模式选择。
- 若 Phase 1 希望先最小化，可以先保留工具入口、不实现新 header UI；但工作模式和 preset 语义必须先固定。

### 流程

1. 用户运行 `dsh2 web`，在新会话选择“CTF 实验模式（监管）”preset。
2. Host 加载实验 supervisor 指令、analysis-session、analysis-orchestration；主会话成为监管。
3. 监管确认目标特征；调用 `method_lookup`（Phase 2；Phase 1 先由监管/技能计划选择）。
4. 监管 enable 编排（固定 `max_parallel=1`），添加唯一主 Solver；`skill_plan` 必须包含任务主 skill 和选中的方法卡 references。
5. Host 为主 Solver 完整加载 skill 正文/引用并记录 `skill_delivery`；主 Solver 执行。
6. 监管查 delivery/status；缺失就 followup；持续 steer/review。只有一个主 Solver，监管不能执行目标工具。
7. 主 Solver 完成后监管 review；需要继续优先同一 Solver followup；结束后才允许下一轮新 Solver。
8. 结束时按 orchestration resolution 收尾；不把本地链完成当成目标 flag 接受。

## 5. Host 强制门（防“忘记加载 skill 卡”）

实验版 `ctf-mode`/controller 增加：

1. **监管隔离**：主会话只允许 coordination/读取/方法检索/skill/orchestration/memory 等工具；拒绝目标执行工具。
2. **单主 Solver**：orchestration `enable` 强制 `max_parallel=1`；只允许一个 active/pending primary Solver；第二个 add/dispatch 被拒绝；Phase 1 不开放 observer。
3. **skill_plan 硬前置**：
   - 主 Solver 的 `skill_plan` 不能空；必须包含任务领域 skill 及至少一个 method reference，且所有 method reference 都必须来自最新一次 `method_lookup` 的可注入回执。
   - Host 加载完整正文和 references；记录 delivery。
   - “调用了 skill 工具”不算加载证据，以 host 的 `skill_delivery` 为准。
4. **监管自己的计划**：监管路由必须加载实验 supervisor 指令和 analysis-orchestration；不能靠记忆。
5. **不直接执行**：监管即使发现漏洞，也只能通过 Solver 执行；防止监管变成另一个主解题。
6. **Phase 2 方法门**：`method_lookup` 记录带 route revision 的方法回执后，`add`/`set_skills`/`followup` 才允许；监管把最新回执中的 `skill/references` 放进 Solver 的 `skill_plan`，每个 method reference 都必须被回执覆盖。`dispatch` 对已入队旧 work 的独立复核仍属后续升级项。

Host 能强制“有技能计划、有方法引用、有 delivery、单主 Solver”，不能验证方法语义是否正确；后者依靠检索质量、监管复核和实验评估。

## 6. 方法层与 WP 分离（Phase 2）

沿用前置设计：

- 方法层：通用模式、信号、机制、`first_experiment`、失败边界、适用条件；不含题名、WP 链接、flag、具体偏移。
- 案例层：WP 原文/题名/来源/build/偏移，仅维护或审计可见，不进入 agent 可见方法。
- `method_lookup`：实验 profile 专属工具；按当前观察返回 top-k 方法和对应 `skill`/`references`；监管把它们作为 Solver 的 `skill_plan`。
- 方法卡可放在实验分支的专属 skill/provider 中；不修改正式 `pwn-exploit`。
- 自动候选/自动预取只作为后续评测项，不放进 Phase 1。

## 7. 实施阶段与验收

### Phase 1：profile + supervised 最小闭环

- 创建 `ctf-mod-exp` profile（独立依赖/配置/state）。
- 实验分支提供固定 supervised 的 CTF 模式、监管角色、单 Solver 和 skill_plan host gate。
- 安装 `/usr/local/bin/dsh2` wrapper，默认 3081。
- 不接 `method_lookup`，不改正式 `web` 的 3080。
- 验收：
  - `dsh2 web` 打开 3081；`dsh web` 仍 3080；
  - 实验 profile 的 CTF preset 固定 supervised；
  - 监管无法直接执行目标工具；
  - 只允许一个主 Solver，第二个被拒绝；
  - Solver 的 skill_plan 非空、skill/引用确实送达；
  - 正式 profile 的插件/状态/UI 未改；
  - 同时运行时只多出一套实验 host 进程，无跨 profile 的 analysis-state 冲突。

### Phase 2：方法检索

- `method_lookup`、方法层、私有案例层；
- 监管必须用检索结果生成 skill_plan；host gate 检查 method refs；
- 方法卡只在实验 profile 生效；
- 评估检索正确率、调用率、首实验执行率。

### Phase 3：实验 UI 与评估

- 实验 profile 专属 header/状态（监管模式、delivery、活跃 Solver）；
- 可选自动候选；
- 对比 3080 正式模式与 3081 实验模式的解题表现、调用率、时间/错误分支；
- 再决定是否并入正式模式。

## 8. 待确认

1. profile 名：建议 `ctf-mod-exp`；wrapper 名 `dsh2`。
2. 实验插件形态：建议**同仓库实验分支/标签**；还是必须新建独立包名？建议分支，避免复制全套 skills/host rows。
3. Phase 1 是否先不接 `method_lookup`（建议）以及是否不开放 observer。
4. 实验 profile 的实验分支是否基于当前的 17 卡 baseline（`release/pwn-skill-snapshot-2026-12-18`）或 main v0.8.0；建议当前 baseline，便于和正式 3080 对照。

## P0/P1 修复记录（2026-12-18）

- `analysis-hooks-sandbox` 支持 `config.stateRoot`，`cordis.patch.yml` 与 `tools/build_bundle_patch.py` 的 `hooks-claude-code` 指向 `analysis-state-exp`；实验主机启动后 Hook 只写实验状态库，3081 的 memory/orchestration host 文件与基础表已在 `analysis-state-exp` 生成，3080 的 `analysis-state` 不再接收新实验进程写入。
- `method-index.json` 为每条方法增加 `injectable`（仅 `references/*.md` 为 true）；`recordMethodLookup` 只记录可注入引用，并在每次查询时覆盖旧结果；`skillPlanGate` 拒绝根目录/非规范引用。65 个根目录条目保留在目录供发现，但不可注入。
- 主 Solver 门增加 pending/returned/needs_more_evidence 计数；单主门不再只依赖 `unsettled`。`set_skills` 与带 `skill_plan` 的 `followup` 复用同一方法卡计划门，空计划不能绕过。
- 实验 preset id 改为 `ctf-exp`（`cordis.patch.yml`/bundle builder/`ctf-mode` config/status），两个浏览器客户端改为只匹配 `ctf-exp`；3080 的 `ctf` profile 不会静默恢复实验会话。
- `method_lookup` 分词器保留复合词并拆分 `/_-` 子词（如 `SSRF/Redis`、`UAF/tcache`）。
- 独立仓库需在其 checkout 执行 `pnpm install`，否则 `analysis-hooks-sandbox` 的直接依赖无法从仓库目录解析；已添加 `.npmrc` 和 docs 说明。
