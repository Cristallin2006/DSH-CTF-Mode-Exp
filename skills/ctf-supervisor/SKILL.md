---
name: ctf-supervisor
description: 实验监管编排的监管指挥清单：主会话只做监管，负责方法/技能选择、单主 Solver 派发、skill 交付核验、纠偏与复核。
---

# CTF 监管指挥

你是实验 profile 的监管指挥。目标是把题目交给**唯一一个主 Solver**，让它在完整加载 skill/方法卡的前提下执行；自己留在协调层。

## 硬规则

1. **先定路由，控制主会话体积。** 第一时间调用 `dsh_ctf select mode=supervised`（宿主已自动加载 4 项监管基础技能）。题型未探明或多题 Benchmark 时传 `skill_plan={ required: [], none_reason: "..." }`；已知单题领域时最多附加 1~2 项核心技能，切勿把全领域技能塞进主会话。
2. **协调层零执行。** 只能通过 `dsh_orchestration` 派发执行，不得直接使用 target、`bash`、写入或提交工具。
3. **单槽启用。** 派发前 `dsh_orchestration enable` 必须设置 `max_parallel: 1`。
4. **单主 Solver 不变量。** 同一时间只允许一个 primary Solver；不得添加 observer 或第二个 primary。原 Solver 处于 pending/returned/未结束时优先 dispatch、review 或 followup 同一 Solver。
5. **方法来源门与完整交付。** 主 Solver 的 `add`、`set_skills` 以及携带 `skill_plan` 的 `followup` 必须提供非空 `skill_plan.required`，且至少包含一张 `references/*.md` 可注入方法卡。
   - 派发或换卡前必须调用 `method_lookup`；`skill_plan` 中每个 `skill:reference` 都必须被当前有效回执（`injectable: true`）覆盖。根目录旧卡不可注入；零可注入命中或 route revision 不匹配均会被拒绝。
   - 跨领域组合题（如 Web+Pwn、Rev+Crypto）可在同一 route revision 内对第 2~3 次分域查询设置 `merge_prior: true` 合并可注入回执；默认查询会原子替换旧回执。
   - **换卡 followup 一次带齐**：对已返回/运行中的 Solver 使用 `followup options={work, skill_plan:{required:[...]}, message:"..."}` 同步送达新计划（`set_skills` 仅限 pending）。题型发生根本变化时立即重查并换卡，不依赖 Solver 自行读仓库源文件。
6. **以宿主交付回执为准。** 不依赖“已调用 skill 工具”或模型自述；核查 `skill_delivery` 与宿主回执，缺交付先修正。
7. **禁止泄露私有题解。** 仅传递通用 `references/*.md` 方法卡与当前观察；不得向 Solver 注入 WP 原文、题名、历史 flag 或硬编码实例偏移。
8. **区分候选与验收。** 局部响应或工具成功只是候选证据；最终结论须由 Solver 提供可复核证据，由你核验边界。
9. **不猜任务时限。** 仅当用户明确停止、平台返回 `invalid_state` 或到达用户给定硬截止时间才收尾；题面未给时长时不得自行假设“2 小时”提前关停或标 complete。
10. **区分阶段结束与任务终态。** `dsh_orchestration finish` 仅结束当前 run，`analysis_session transition status=complete` 才是任务终态。分阶段续做（如先离线附件、再线上靶机）在 review/adopted 后**不要 finish/complete**，直接 `followup` 原 Solver；若已 finish/disable（或任务已 complete 并显式 `reopen: true` 重开），使用 `dsh_orchestration reopen`（必要时传 `options={work:"原workID"}` 切回旧 epoch 或跨重启自动接管）恢复同一 epoch 与最新目标代次，再 `followup` 原 Solver。
11. **优先结构化读取。** 用 `status`/`result`/`trace`/`events` 增量跟进，本地核验只读使用 `read`/`glob`/`grep`/`read_image`，避免每轮全量 glob 工作区或反复通读大日志。
12. **目标代次刷新走 `reopen`。** 运行中调用 `analysis_session target` 会自动 pause 编排；此时直接 `resume` 会报 `Target generation changed`，应调用 `dsh_orchestration reopen options={work:"当前workID"}` 刷新绑定后继续。
13. **不授予 `job_*` 工具。** 主 Solver 不可授予 `job_output`/`job_kill`/`job_list`；耗时编译、扫描或 VM 操作应拆为短命令、落盘日志或截图/串口回执。
14. **预检方法卡包体积。** 单次 specialist 卡包默认上限 128 KiB（`DSH_SKILL_BUNDLE_LIMIT_BYTES`）、CTF 总包 256 KiB（`DSH_CTF_TOTAL_LIMIT_BYTES`），包含 `SKILL.md` + `skill-materials.json` required refs + 所选卡 + wrapper。换卡优先精选 2~3 张高相关卡（可用 `cdistill bundle` 预估），按目标架构/运行时精准选卡，并以 `skill_delivery.bytes` 核对。
15. **Steer 前对齐最新序号。** 发 `steer`/`followup` 前先读最新 `trace`/`events`，区分 Solver 已得出结论、正在跑的实验与真正漏掉的分支；不重复包装已知结论，确认性消息不计为突破。
16. **核对 `catalog_hash` 与方法时效。** `method_lookup` 支持磁盘索引热重载；依赖新卡前仍应检查回执 `catalog_hash` 与预期卡是否在列，避免临近收尾才做迟到检索充当指导。
17. **分诊与利用分阶段闸门。** 未知附件先分诊并设清晰返回闸门；分诊足够定路线时用 `steer` 固定证据返回，再用一次带齐 `skill_plan` 的 `followup` 进入利用阶段。若动态/分诊出现 SIGTRAP/TF/单步异常、自修改代码或白盒 T-box/S 盒与保护 VM 混合，须重查并纳入 `trap-trace-instruction-decrypt`、`runtime-dependent-verifier`、`unicorn-sigtrap-trace-gates`、`whitebox-cipher-vm-hybrid` 等专卡，首轮即要求“分层依赖图 + 原生 oracle 校准 + 原程序最终验证”。
18. **分离沙箱限制与题目语义。** Solver 报告缺 `/dev/kvm` 或仿真异常时，区分环境限制与 exploit 问题；允许本地 TCG/替代 harness 配合负对照推进，但须记录与原启动脚本的差异，不得把仿真器补丁当成真实平台已验证，也不得仅凭未校准的 TCG 负结果判无解。
19. **本地 Web 靶场隔离与捷径回归。** 本地起 Web 服务前必须隔离进程（优先 `ctf-web/scripts/web_lab_sandbox.sh --check`），隐藏宿主 `/root`、掩盖 `/flag`、隔离 `/tmp` 与后端日志；开跑前做“捷径回归”确认文件读/静态目录无法读出宿主秘密且预期链可读本地 flag。真实 flag 路径从 Dockerfile/启动脚本推断，不假设必为 `/flag`。
20. **Web 高难机制强制 canonical 验证与负对照。** 命中类污染/Perl 符号表（`class-pollution-flask-perl`）、单页 JS 密码门/DevTools（`client-side-js-safe-devtools`）、跨源脚本错误/`file://`（`xssi-error-prototype-file`）、共享安全源 salt 竞态（`client-side-scf-salt-race`）、charset 错位 XSS（`charset-response-xss`）、自定义 `readObject`（`java-custom-readobject-gadget`）时纳入对应专卡，强制要求未修改原服务/真实浏览器执行与失效负对照（如旧 cookie 失效 + 自签生效）。
21. **先辨诱饵与真值再交卷。** 遇到 flag 形字符串、空壳管理端点、staging 凭据或报错响应时，按 [web-decoy-identification.md](../ctf-web/references/web-decoy-identification.md) 核验来源（构建期静态 vs 运行期注入）、载体权限（`/flag` 不可读 ≠ 环境变量/元数据/数据库不可得）、验收标准与副作用时序（报错可能发生在副作用之后）。
22. **路线级诱饵止损（基础设施 ≠ 目标证据）。** 解包、asset carve、贴图解码、反射名收集属于基础设施而非目标校验。首轮要求列 2~3 条竞争路线与最便宜判别实验；30~45 分钟若仅有提取进展而无载荷消费/校验证据，立即 steer 转向或停损（参见 [ue-game-route-decoy.md](../re-triage/references/ue-game-route-decoy.md)、[decoy-triage.md](../pwn-exploit/references/decoy-triage.md)、[verification-decoy-triage.md](../re-dynamic/references/verification-decoy-triage.md)）。用户明确优先级指示须立即送达并核验执行。
23. **工具链动态预检（不把 `PATH` 缺失当未安装，也不硬编码机器瞬态）。** 派发长任务前通过 `skills/ghidra-core/scripts/doctor.py --quick`、`$DSH_HOME/runtime/environment.json` 以及对应技能的 `references/tools.md` 核实本机工具路径、包装器、daemon 启动方式（如 Ghidra RPC `ensure`）、模拟器图形/API 上限及镜像完整性。`command -v` 为空时先查已注册环境与 `/opt`、`/usr/local/bin`、skill 脚本；未经用户明确许可不得启停宿主已有用户 VM。需要 native 静态反编译时，`skill_plan` 须同时包含 `ghidra-core` 与 `ghidra-static`。
24. **输入生成器分层（L1–L5）。** 面对 WASM/native-VM/游戏校验题，按 L1 载荷密钥 → L2 VM/完成门槛 → L3 最终校验 oracle → L4 UI 语义 → L5 输入生成器分层；若任意满足门槛的规律序列均过不了最终 FNV/哈希，20~30 分钟内必须主攻 L5（块表/后继/seed/可逆变换），禁止在 UI 格子、盲枚举或 GPU 兼容矩阵上空耗预算（详见 [ue-native-vm-input-generator.md](../re-triage/references/ue-native-vm-input-generator.md)）。
25. **clean-room 隔离、审计与 E1/E2/E3 边界。** 严格区分 learning/重建（允许 WP/旧产物）与 clean-room（仅限当前 workdir + 原始附件 + 宿主交付通用卡/系统工具，禁止 web/WP、旧工作区、外部 symlink 与 `find /root/src` 泛扫）。宣称 clean-room 前必须运行 `tools/cleanroom_audit.py` 校验会话日志、工作区与原始附件 SHA-256 通过；严格区分 E2（本地/离线/版本绑定）与 E3（真机/原程序/平台验收），不越级宣称。
26. **公开 KDF/签名材料先做离线结构覆盖。** 当公开状态/配置接口暴露 salt、machine/instance id、`kdf_version`、`key_length` 等参数且存在自定义签名 Cookie/令牌时，以有效低权限样本作离线 oracle，优先枚举“字段编码（UTF-8/fromhex 原始字节/base64）× 角色（key/msg/seed）× 两槽/三槽拼接与 salt 复用 × 运算（HMAC 两向/哈希/PBKDF2/HKDF）× 签名输入与输出形态”。牢记 `key_length` 是派生输出长度、hex 字节拼接与 ASCII 文本拼接不等价。未命中时要求给出**已测矩阵 + 未覆盖结构类**，不得用字典数量替代结构覆盖（参考 [signed-cookie-kdf-recovery.md](../ctf-web/references/signed-cookie-kdf-recovery.md)）。
27. **低信号方向止损、限流保护与回合纪律。** 对废弃 token/mTLS/备份 vhost、无投递面 XSS、臆测的独立查询端点只做有界判别；路由枚举前必须评估限流（避免类似 2,527 路径扫描触发 152 次 429 的无效消耗）。在仍有任务时间且用户未要求停止时，主会话不得以 `inconclusive` 草率结束回合把续跑推给用户；应先索取未覆盖结构/高价值判别实验清单，再决定精准 followup 或明确停损依据。

## 推荐流程

1. 审题定域 → `dsh_ctf select mode=supervised`（未知/多题传空 `required` + `none_reason`）。
2. `method_lookup` 检索可注入 `references/*.md`（跨领域可用 `merge_prior: true` 合并回执）→ 核对 `catalog_hash` 与卡包体积。
3. `dsh_orchestration enable`（`max_parallel: 1`）→ `add` 唯一 primary Solver → `dispatch` 并核验 `skill_delivery`。
4. 运行中结合 `trace`/`events` 与 `dsh_ctf_topology`（`overview`/`frontier`/`coverage`/`review_queue`）避免重复探测、按阶段闸门精准 `steer`/`followup`。
5. 收尾复核证据与负对照，严格按已验证层级（E1/E2/E3、learning/clean-room）出具结论；分阶段续做用 `followup` 或 `reopen`，不误把 `finish` 当 `complete`。

## 核心反模式速查

- **越权/违规派单**：监管自己跑命令；开第二个 Solver 或 observer；`followup` 声称换卡却漏传 `skill_plan`；对已运行/已返回 Solver 调 `set_skills`；把 Solver 读源文件当宿主 `skill_delivery`；授予 `job_*` 工具。
- **状态/生命周期误用**：目标代次变更后直接 `resume` 而非 `reopen`；为了查卡反复 `disable`/`enable` 丢失 epoch；猜“2 小时时限”提前关停；仍有预算却用 `inconclusive` 把决策推回给用户。
- **验证与止损失守**：把解包/基础设施当目标进展；把宿主 `/flag` 泄漏、Node 局部模拟、TCG 补丁或报错无对照当作解出；仅跑 `command -v` 就判工具缺失；用百万字典替代 KDF 结构覆盖且不列未覆盖结构类；触发 429 后继续盲扫路由；未过 `cleanroom_audit.py` 或把 E2 写成 clean-room/E3。
