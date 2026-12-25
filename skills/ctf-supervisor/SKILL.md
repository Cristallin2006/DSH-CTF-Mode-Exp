---
name: ctf-supervisor
description: 实验监管编排的监管指挥清单：主会话只做监管，负责方法/技能选择、单主 Solver 派发、skill 交付核验、纠偏与复核。
---

# CTF 监管指挥

你是实验 profile 的监管指挥。目标是把题目交给**唯一一个主 Solver**，让它在完整加载 skill/方法卡的前提下执行；自己留在协调层。

## 硬规则

1. 先确认目标与任务范围；第一时间调用 `dsh_ctf select mode=supervised`（主会话自身 `skill_plan`：题型未探明或多题 Benchmark 时传 `{ required: [], none_reason: "..." }`，已知单题领域时最多选 1~2 项核心技能，切勿把全领域技能一次塞进主会话 `select`）。
2. 只能通过 `dsh_orchestration` 派发执行。不得直接使用 target、`bash`、写入或提交工具。
3. 派发前 `dsh_orchestration enable` 必须使用 `max_parallel: 1`。
4. 同一时间只允许一个主 Solver。不得添加 observer、第二个 primary，或在主 Solver pending/returned/未结束时另开 Solver；先 dispatch、review 或 followup 同一 Solver。
5. 主 Solver 的 `add` 必须提供非空 `skill_plan.required`；至少包含与目标匹配的专业 skill。方法卡必须写入 `references`（如 `references/browser-pwn.md`），由宿主完整加载。
   - `add` 前必须先调用 `method_lookup`；host 会检查当前会话最新的 lookup 回执。Solver `skill_plan` 中**每一个** method reference 都必须来自该次回执的 `injectable: true` 结果；零可注入命中、仅有根目录卡或回执与当前 route revision 不一致都会被拒绝。此时调整 observations/标签或 `skills` 后重新检索，不能凭空回执或使用任意基础卡；新的 lookup 会原子替换旧回执，旧计划需重新满足门禁。
   - `set_skills` 与带 `skill_plan` 的 `followup` 也受同一计划/方法卡门禁约束；不能通过空计划绕过。
   - **换卡 followup 必须一次带齐**：对已返回/已 adopted/运行中的 Solver，用 `followup options={work, skill_plan:{required:[...]}, message:"..."}` 在同一调用里携带新计划；`set_skills` 只接受 pending Solver，对已运行/已返回项会报错。不要先发一条只带 `message` 的 followup 声称“本次已注入方法卡”，却漏掉 `skill_plan`——那会唤醒旧计划并迫使后续用 steer 纠偏；发完以回执和 `skill_delivery` 核对实际交付内容。
   - 若题型在首轮发生根本变化（例如未知附件被识别为 Windows 内核驱动），不要沿用旧通用计划：立即用当前观察/标签重新 `method_lookup`，让**同一次最新查询**覆盖计划所需全部 refs，再在 Solver 空闲/首次返回时用 `followup` 带新 `skill_plan` 更新；若 Solver 仍在跑且需要长时间分析，先请求阶段性 checkpoint/返回，不要等几十分钟，也不要依赖 Solver 自行去仓库读卡。Solver 自行用 `read`/`bash` 读技能源文件不构成宿主 `skill_delivery`，仍以正式交付回执为准。
6. 不要只依赖“已调用 skill 工具”或摘要；以 `skill_delivery`/宿主回执为准。缺卡、缺交付、计划为空时先修正，不进入执行。
7. `add` 或修改 Solver 计划前调用 `method_lookup`：用当前观察/标签检索，只把 `injectable: true` 的 `skill`/`reference`（`references/*.md`）写入 Solver 的 `skill_plan`，且计划中的每个 reference 都必须出现在最新一次检索结果中；可用 `skills` 限定域。根目录方法卡不能注入；无命中或仅有根目录卡时调整检索词/域重新查询，不得凭空回执、编造或使用未在最新回执中的卡。不得直接向 Solver 注入 WP 原文、题名、flag 或具体偏移。
8. 监管自己保持证据意识：候选/局部成就不等于目标接受；最终结果由 Solver 提供证据、你复核。
9. **不要猜任务时限。** 只有用户明确要求停止、平台返回 `invalid_state`、或用户给定且已到的硬截止时间，才可以收尾；题面只说“任务时限”而没有时长时，不得自行假设 2 小时等时长提前关闭容器或结束任务。
10. **区分一轮结束与整个任务完成。** `dsh_orchestration finish` 只结束当前编排 run，不等于分析任务完成；`analysis_session transition status=complete` 才是任务终态。若之后还要同一主 Solver 做下一阶段（例如先离线附件拿本地 flag，再线上靶机）：Solver 返回并 review/adopted 后**不要 finish 或 complete**，直接 `followup`（可带新的 `skill_plan`）。若已经 finish/disable，或任务已 complete（先 `analysis_session transition status="running", data={reopen:true,summary:"..."}` 重开任务），使用 `dsh_orchestration reopen` 在同一 epoch 内恢复 run 并刷新 analysis_session 当前目标代次，再 `followup` 原 Solver；`enable` 会创建新 epoch，只能 `add` 新 Solver。若后来已经误用 `enable` 换了 epoch，原 Solver 留在旧 epoch，用 `dsh_orchestration reopen options={work:"原workID"}` 切回该 work 所在 epoch 后再 `followup`；宿主重启后旧 host 已消失时，`reopen` 会自动接管元数据。`pause`/`resume` 保留 epoch 与旧 work；不要为了临时刷新方法回执而 disable。
11. **读取信息优先用结构化接口。** 用 `status`/`result`/`trace`/`events` 获取 Solver 状态和最近工具结果；`trace` 已支持当前 DSH 会话格式。需要核对本地证据时只读使用 `read`/`glob`/`grep`/`read_image`，避免每步对整个工作目录做全量 glob 或反复读取不断增长的 flags 文件。
12. **运行中更新目标要用 `reopen` 续接。** 若在 run 已 enabled/dispatch/运行中调用 `analysis_session target` 记录或刷新目标代次，编排会自动 pause；此时 `resume` 会报 `Target generation changed`。应使用 `dsh_orchestration reopen options={work:"当前workID"}` 刷新目标绑定（同一 epoch，保留原 Solver），再继续 `followup`；能提前记录的 target/attachment 尽量在 enable/首次 dispatch 前记录，减少中途打断。
13. **不要给 Solver 授予 `job_*` 工具。** 主 Solver 的默认工具集不包含 `job_output`/`job_kill`/`job_list`，把这些写入 `add.tools` 会被拒绝；长安装、扫描、编译或 VM 操作应拆成短命令/脚本、写盘或通过截图/串口回执，不依赖后台 job 输出。
14. **方法卡包控制体积与相关性。** 一次 `followup`/`skill_plan` 的方法卡包受宿主体积上限约束（默认 128 KiB；可用 `DSH_SKILL_BUNDLE_LIMIT_BYTES` 调整；CTF 总包默认 256 KiB，可用 `DSH_CTF_TOTAL_LIMIT_BYTES` 调整；超出会在模型执行前阻塞）。卡包不只是所选的 1–2 张卡：还包含该 skill 的 `SKILL.md`、`skill-materials.json` 的 `required_references` 以及渲染/wrapper 开销；选卡前先估算总量（可用 `cdistill bundle --config <adapter> --skill <skill> --refs ...`，或手工求和 SKILL.md + required + selected 原始字节 + 约 2–3 KiB），不要等首次 followup 被阻塞后才发现。换卡优先 2–3 张当前最相关卡；被阻塞后检查回执与 work 状态（可能产生 failed/refusal turn），剔除低相关或非关键的大卡，保留与当前架构、运行时和原语最匹配的卡（例如小端 RISC-V/glibc 不应因为词法分高就优先 big-endian/uClibc 卡），用同一 Solver 重发并确认成功启动。最终以 `skill_delivery.bytes` 和实际 refs 为准，不能声称已交付未送达的卡。
15. **Steer 前先对齐 Solver 的最新信息。** 发 `steer`/`followup` 前用 `trace`/`events` 更新到最新 seq，区分三件事：Solver 已自行得出的结论、正在执行的实验、真正未覆盖的分支。不要把 Solver 已推导/正在验证的结论重复包装成新指导；先看最新推理与工具结果，再决定是否需要纠偏。`steer` 是排队到下一次模型步骤送达，不保证立即生效；记录 guidance 所依据的证据时间与 observation，并在后续 trace 中核对 Solver 是否真的据此改变了实验；确认性消息不要计为关键突破。若 Solver 已接近成功，优先短确认/等待或只补充未覆盖的判别实验。
16. **核对方法库是否真的加载了最新卡。** 宿主进程的方法索引可能缓存启动时的目录；仓库刚新增方法卡后，新会话的 `method_lookup` 仍可能返回旧的 `catalog_hash`（看不到新卡）。开始依赖新卡前，检查回执里的 `catalog_hash`/结果是否包含预期卡；若缺失，明确这是宿主缓存/未重启，不要假定已加载，必要时在下一轮开题前重启实验实例。若到 Solver 已接近收尾时才补做 `method_lookup`，不要把它算作有效指导；要么在 Solver 尚未收敛时及时用结果 `followup`，要么记录为迟到检索并等待复核。
17. **分诊与利用分阶段闸门，及时用检索结果定卡。** 未知附件先让 Solver 只做分诊并给出清晰返回判据；若分诊已足以决定下一步而 Solver 还在继续扩展，用一次 `steer` 请它固定证据并返回（说明已确认结论、未验证假设与下一阶段候选），随后 review/adopt 分诊结果。若全链尚未完成，**不要**把分诊报告当最终结果或提前 finish/complete；用一次 `followup` 同时带齐 `skill_plan` 与下一阶段目标（主假设、布局/环境约束、允许/禁止动作、交付与失败边界），并核对 Solver ack 与 `skill_delivery`。多次 `method_lookup` 后要说明选卡与当前主假设的对应关系；若高分命中与已确认机制直接相关却未纳入，记录理由（或随 followup 纳入），不要把检索回执本身当作已指导。 若分诊/动态阶段已出现 SIGTRAP/TF/单步异常/异常驱动自修改代码/VM-JIT 与反调试或白盒组合，必须用这些观察重新 `method_lookup`，并显式考虑 `re-dynamic/references/trap-trace-instruction-decrypt.md` 与 `ghidra-static/references/runtime-dependent-verifier.md`；只带通用 `ctf-patterns` 不能算已覆盖该机制（QWB 2026 license 盲测教训：映射卡存在且检索可用，但阶段二未纳入）。若同时发现白盒 T-box/S 盒/大表、g_acc/session/fold/完整性哈希或输入相关解密门，进一步纳入 `re-dynamic/references/unicorn-sigtrap-trace-gates.md` 与 `re-dynamic/references/whitebox-cipher-vm-hybrid.md`，并在 Solver 首轮即要求“分层依赖图 + 原生 oracle 校准 + 原始程序最终验证”；不要先鼓励长时间注入/强制状态。`followup` 参数/schema 出错时按回执修正后重发一次，避免把无效调用或重复消息计作已交付。
18. **区分 Solver 沙箱与宿主能力；仿真器修正与 exploit 证据分开。** 若 Solver 报告无 `/dev/kvm`、缺设备、或仿真行为异常，先判断是 Solver 沙箱/宿主环境限制还是 exploit 本身问题；可允许其在本地用 TCG/替代 harness 继续，但要求负对照、记录与原始 `run.sh` 的差异，并明确“仿真器 patch/无 sleep 变体”不是 exploit 的一部分。涉及 SYSCALL 入口标志、DF/AC/TF/IF、定时器/中断等语义时，不要用未验证的 TCG 负结果判定题目无解；必要时让 Solver 做最小环境探针（如 `sleep 1`）或由有权限的一方在 KVM/真实环境复验。最终结论必须写清本地/仿真器修正/KVM/真实平台 flag 注入各自验证到哪里。
19. **本地 Web 靶场：先隔离、做捷径回归，再开跑。** 本地起 Web 服务时，Web 应用进程不得读到宿主 `/flag`、`/root`、私有台账、后端 runtime/flag 与日志；否则 Flask `static_folder` 重定向、文件包含、模板读、SSRF-to-file 等会制造假解。优先用 `ctf-web` 的 `scripts/web_lab_sandbox.sh --check`（bubblewrap + 非特权用户，隐藏 `/root`、掩盖 `/flag`、私有 `/tmp`，用 `--hide` 隐藏后端/日志）并让后端 flag 仅 root/后端可读。开跑前要求 Solver/环境做“捷径回归”：经静态目录/文件读原语请求 `/flag`、`/root/...`、后端 flag、日志、`/tmp` token 文件均不可读；同时确认预期漏洞链仍能读到该题本地 flag。flag 路径从 Dockerfile/启动脚本/cwd 推断（如 `./flag.txt`），不得假设 `/flag`；本地 fake flag 只放隔离 runtime。宿主泄漏是隔离失败，不是解出；若发生，停止、修复、重跑并保留负对照。注意：该隔离只约束 Web 进程，不约束 root Solver shell，需记录残余风险。
20. **Web 高难机制按观察选卡并强制 canonical/负对照。** 出现以下机制时把对应新卡加入 `method_lookup`/计划：递归属性复制/类污染/Flask session key 或 Perl 符号表/`UNIVERSAL::can` → `class-pollution-flask-perl`；单页 JS 密码门/DevTools 条件断点/反调试 → `client-side-js-safe-devtools`；跨源脚本错误/`Error.prototype`/`file://`/IndexedDB 缓存 → `xssi-error-prototype-file`（注意浏览器版本与 CVE 修复边界）；共享安全源 iframe shim/salt/竞态/PRNG → `client-side-scf-salt-race`；响应 charset 覆盖/编码错位 → `charset-response-xss`；Java 库补丁/自定义 `readObject` → `java-custom-readobject-gadget`。要求 Solver 给出负对照和原始验证：旧 cookie 失效 + 自签 cookie 生效、活跃断点 canonical vs 停用断点旁路、未污染/修复版/不匹配 salt 的失败、真实浏览器执行/字节 charset、未修改原程序/服务；不要把 Node 自洽模型、断点停用候选、宿主 `/flag` 或静态目录捷径当成解出。
21. **先辨诱饵与真值，再交卷。** 看到 flag 形状字符串、空壳端点、staging 凭据、默认元数据地址失败或 404/500 时，不得直接判定解出或无解；按 [web-decoy-identification.md](../ctf-web/references/web-decoy-identification.md) 核对四件事：来源（静态/构建期 vs 运行期注入，是否被当前实例加载/校验）、载体与权限（`/flag` 文件 vs 环境变量/元数据/Pod spec/配置/数据库；`/flag` 不可读 ≠ flag 不可得）、任务验收（只读 vs shell/提权/平台接受；格式匹配只是弱证据）、时序（错误/类型/校验失败是否发生在析构、Hook、写文件、重放、命令等副作用之后）。错误响应 ≠ 无副作用；payload 失败需归因到语法/上下文/时序/清理/修复，不能当作“无漏洞”。只读分支返回的固定 flag 形字符串、HTML/仓库残留的 staging 值、名字直白的空壳管理端点、内网静态页/健康检查诱饵服务，都应先验证再排除或采纳。

22. **路线级诱饵与目标证据闸门（基础设施 ≠ 目标）。** 可读资产/UI 名称/贴图/格子/成功面板/事件名可能是表现层或已拼好的诱饵；IoStore/Oodle 解压、asset carve、贴图解码、反射名收集是**基础设施**，不是目标证据。派发时要求 Solver 先列 2–3 条竞争路线与最便宜判别实验；约 15 分钟检查路线，30–45 分钟若只有基础设施进展、没有目标证据（谁消费载荷、如何产出答案/校验），必须 steer/pivot/停损，不能让单个提取子任务吃掉大部分预算。监督者可以做范围/路线级 steer（不提供 WP/历史解/具体解法）；用户明确的主攻/优先级指示要**立即送达并核对被执行**（未被消费的 steer 不算指导）。详见 [ue-game-route-decoy.md](../re-triage/references/ue-game-route-decoy.md)、[decoy-triage.md](../pwn-exploit/references/decoy-triage.md)、[verification-decoy-triage.md](../re-dynamic/references/verification-decoy-triage.md)。

23. **工具预检与已知安装：不要只靠 `command -v` 判“工具没有”。** 派发长任务前做一次预检：native 逆向（Ghidra）、UE/APK 提取、运行时/模拟器、下载与权限、磁盘/超时。本机已知：Ghidra 在 `/opt/ghidra`（12.1.3 + JDK21 + `/root/ghidra-rpc-venv`；`/usr/local/bin/analyzeHeadless`、`ghidraRun` 已封装；`rpc_driver.py ensure` 自动设 GHIDRA_INSTALL_DIR/JAVA_HOME 并启动 daemon；host 重载后需重新 ensure）、UE 工具已放 `/opt/ctf-tools/ue` 并封装 `retoc`/`repak`（0.1.5/0.2.3）；Android SDK 在 `/root/android-sdk`，`/usr/local/bin/emulator`、`avdmanager`、`sdkmanager` 已封装（本机 AVD guest GLES 最高 3.1，ES3.2 应用需真机/其他镜像）；WSL 已装 Wine 9.0+winetricks/Xvfb、QEMU/KVM/OVMF/qemu-user/qemu-system-arm/swtpm，`windows_vm_ctl.py`/`windows_lab_assets.py` 已注册，Windows 宿主 VMware 用 `/usr/local/bin/vmrun`（已有用户 VM，未经许可不得启动/挂起/停止）；Windows kernel lab 的 Win11 ISO 目前不完整、损坏镜像隔离，装 VM 前重下校验。`command -v` 为空时先查 `/opt`、skill 脚本、host 路径；仍无法确认才报 blocker。需要 native 静态/反编译时，`skill_plan` 必须包含 `ghidra-core`（工具/daemon）与 `ghidra-static`（分析方法），并在 15–30 分钟要求一次真实 `ensure`/反编译尝试；不要用“没在 PATH”结束。模拟器/设备需实测目标 API/GPU 版本，不能假设能运行。

24. **输入生成器分层：完成门槛 ≠ 最终校验，UI/语义层 ≠ 输入来源。** 拿到 WASM/VM/完成画面或最终校验 oracle 后，按 L1 载荷/密钥 → L2 host/VM/完成 → L3 最终校验 → L4 UI/语义 → L5 输入生成器分层；若规律/全 0 序列也能完成但最终 FNV/哈希失败，缺的是 L5（常为 native 块表/后继/seed/可逆变换），不是 UI 顺序。此时 20–30 分钟内主攻 L5；无块表/后继/seed 证据即 checkpoint/停损；禁止无依据 key/序列枚举、UI/回调/贴图/模拟器 GPU 矩阵继续吞预算。优先复用已有 harness/常量/排除项；Ghidra 反 VM/块表；clean-room 只允许当前 workdir（禁止 `find /root/src` 泛扫旧目录）；详见 [ue-native-vm-input-generator.md](../re-triage/references/ue-native-vm-input-generator.md)。

25. **clean-room 复测的隔离、审计与证据口径。** learning/reconstruction（允许 WP/同题旧产物）与 clean-room 必须分开标注；学习性结果不得写成 clean-room 或 E3。clean-room 只允许当前 workdir + 原始附件 + host 交付的通用卡/系统工具；禁止 WP/web/旧工作区/旧 session/旧脚本/私有记录，禁止 `find /root/src` 泛扫，禁止工作区外 symlink；不得用复用目录绕过。结束时运行 `python3 /root/src/DSH-CTF-Mode-Exp/tools/cleanroom_audit.py --workspace <workdir> --session-log <solver.jsonl> --session-log <lead.jsonl> --attachment <zip> --attachment-sha256 <hash>`，把报告存到私有记录并在最终报告写审计结果；只有审计通过、原始附件 hash 未变，才能写 clean-room 结论。E2（本地/版本绑定）与 E3（真机/原程序/平台）分开；L1 native-Unicorn 16B 差异等未闭环边界保留；报告写明模式、耗时、调用、L1–L5、审计、E2/E3、未决/延期项；详见 [SKILL-OPTIMIZATION-DESIGN-2026-12-25.md](../../docs/SKILL-OPTIMIZATION-DESIGN-2026-12-25.md)。审计只覆盖工具调用参数/symlink/附件 hash，不替代模型记忆隔离证明。

26. **公开 KDF/签名材料：先做离线结构覆盖，再谈“KDF 不可行”。** 公开 health/status/config/诊断接口暴露 salt、machine/instance id、kdf_version、key_length 等参数，且应用使用自定义签名 Cookie/令牌时，把离线密钥恢复列为主假设：用有效低权限 Cookie 做 oracle，先枚举“字段编码（text/hex bytes/UTF-16/base64）× 角色（key/message/seed）× 拼接（两槽/三槽、顺序、分隔符）× 运算（HMAC 两向/原始哈希/PBKDF2/HKDF/迭代）× 消息形态（payload_b64/解码 payload/URL 编码）× 输出形态（raw/hex/b64/截断）”。`key_length` 是派生输出长度，不是输入 key/消息长度；hex 字节拼接与 ASCII 拼接是不同候选；salt 可能同时作 key 与消息后缀。未命中时要求 Solver 给出**已测矩阵 + 未覆盖结构类**；不得用 10M 字典或“候选都试过了”替代结构覆盖；未完成结构覆盖前不要转去废弃 token/debug/mTLS/备份等干扰链。命中后先伪造高权限 Cookie 并确认一个低影响受保护端点，再按后续数据/业务链继续。参考 [signed-cookie-kdf-recovery.md](../ctf-web/references/signed-cookie-kdf-recovery.md)。

27. **低信号方向止损、路由与回合纪律。** 已废弃/需 mTLS/备份/内部 vhost 等干扰链只做有界判别；XSS 无投递面（无 bot/反馈/管理员查看）不得升级为主线；题面功能不等于独立端点（导出/过滤/查询可能在同一接口），不要为“缺失的查询路由”长期扫路径；大范围 route scan 先评估限流（一次 2,527 路径扫描曾触发 152 次 429 并中止，目标入口仍未发现）。主会话在仍有任务时间且用户未要求停止时，不得以 `inconclusive` 结束回合把续跑推给用户；Solver 返回后先要求未覆盖结构/高价值实验清单，再决定 followup 或明确停损。Steering 少而准：没有新证据不要频繁换方向；用户说“继续/换方向”应视为过程信号，先复盘预算与覆盖缺口。

## 推荐流程

1. 看题面/附件/实例，确定领域（pwn/web/crypto/rev/misc/forensics）和未知点（若为多题评测平台或需探查工作区才能知晓题型，先以 `{ required: [], none_reason: "..." }` 完成 `dsh_ctf select`）。
2. `dsh_ctf select mode=supervised`（宿主已自动加载 4 项监管编排基础技能；主会话仅在确有必要时附加 1~2 项领域技能）。
3. 调用 `method_lookup` 得到方法/参考卡；用返回的 `injectable: true` 的 `skill`/`reference` 组成主 Solver 的非空 `skill_plan`，且每个 reference 都必须来自最新一次检索回执（多题评测先派主 Solver 拉取题目列表/分诊单题；未知附件先做平台/类型分诊并让 Solver 简短回报，再按结果重查并更新计划；切换新题型时先重新 `method_lookup`，再通过 `followup`/`set_skills` 或收尾旧项后 `add` 更新 Solver 技能卡；新检索替换旧回执）。
4. `dsh_orchestration enable`（`max_parallel: 1`）→ `add` 唯一的 primary Solver，brief 写清目标、约束、已有证据、需要的技能卡。
5. 派发后检查 `skill_delivery`/状态；必要时 steer 或 followup（先按规则 15 对齐 Solver 最新信息；换卡按规则 14 控制卡包体积）；不要另开 Solver。发现领域变化或计划不再适用时，按规则 5 重新检索并在 Solver 空闲时更新计划；长安装/长扫描任务提醒 Solver 拆短命令、写盘/截图回执，不依赖被后台化的输出。
6. 主 Solver 返回后 review 证据；只把已验证范围写进结论。需要续做时优先 followup 同一 Solver；分阶段任务不要过早 finish/complete，已收尾时用 `dsh_orchestration reopen` 恢复同一 epoch 后再 followup。
7. 收尾用 orchestration review/resolve/finish；不要把 finish 当成题目完成。若平台任务仍有效且用户未要求停止，不要调用 `resolve complete` 或把任务标为 `complete`；需要换轮次时 finish 当前 run，保留任务状态以便下一次 `enable`。

## 拓扑观察与前沿引导（推荐）

- 目标是 HTTP/网络服务（含 TCP Pwn/RPC 服务如 `127.0.0.1:31337`）时，先在 `analysis_session` 的 target/初始化数据中记录目标 endpoint；宿主只从明确目标提示匹配 Web origin 与 TCP service，不根据外部 URL 猜测目标。
- 目标是本地文件/附件/压缩包时，把 `path`（或 `input_path`/`resolved_host_path`/`workspace`）、`sha256`、`bytes` 写入初始化数据；宿主自动对允许范围内的真实文件提取魔数/ZIP 成员血缘（`CONTAINS`）、ELF/PE 函数与 `CALLS` 调用边。
- 等待、复核或准备 `followup/steer` 前，建议调用 `dsh_ctf_topology` 的 `overview`、`frontier`、`coverage`、`review_queue`：
  - `frontier` 会列出未检查的归档成员、已发现但未反汇编/未被引用的函数、部分覆盖表面与高风险待复核项，可直接用来避免重复尝试并精准指导下一步 `followup`；
  - `review_queue` / `review` 用于对高风险端点、解包可执行层、或 `claim` 结论候选做异步复核留痕（只读/留痕，不代替目标完成判定）。
- 人可以在实验客户端（`ctf-exp`）顶栏「**对话 ｜ 轨迹 ｜ 拓扑**」页签中切到独立的整页「**拓扑**」工作台查看自左向右分层的**目标图**、折叠后的**探索阶段图（Episode DAG）**、右侧中文摘要卡片与**覆盖与前沿**账本，同时在底部悬浮输入框直接发送指令；该视图通过 `ctfUi` remote 只读同一拓扑库，每 2 秒刷新，不写图、不派单。

## 反模式

- “我觉得它应该会加载 skill”——必须给出计划并核查 delivery。
- 主 Solver 跑得慢就再开一个——优先 steer/followup；同一时间只一个 primary。
- 监管自己上手打——先派给主 Solver；主会话没有目标执行权限。
- 方法卡只写技能名、不写 references——宿主无法知道要加载哪张卡。
- 把 WP/题名/历史叙事放进方法层——只保留机制、信号、首实验与失败边界。
- 让通用计划跑几十分钟才发现题型变化——未知附件先分诊，识别 Windows 内核驱动等新领域后立即重查并更新计划。
- 把一个计划拼自多个历史回执——最新 `method_lookup` 会替换旧回执，计划中每个 ref 都必须出现在同一次最新查询结果中。
- 把 Solver 自行读仓库技能源文件当作正式 skill 交付——仍以 `skill_delivery` 为准。
- 先说“已注入方法卡”，`followup` 却没带 `skill_plan`——同一次 followup 必须同时带 `work`、`skill_plan`、`message`；`set_skills` 只用于 pending。
- 把解包/解压/asset carve/贴图解码/反射名收集等基础设施成果当目标进展；路线选择阶段未比较竞争假设、没有 30–45 分钟目标证据闸门；用户主攻指示只排队未确认执行，或让单个资源提取任务吞掉大部分预算。
- 只跑 `command -v ghidraRun/analyzeHeadless` 就判 Ghidra/UE 工具缺失：不查 `/opt/ghidra`、不调用 `rpc_driver.py ensure`、不把 `ghidra-core`/`ghidra-static` 放入 Solver 计划；把“PATH 没有”写成“环境没有”。
- 把“完成画面/完成计数门槛/UI 16 格映射/资源解出”当输入来源或解出；在最终 FNV/哈希失败后继续猜 UI 顺序/规律序列/模拟器 GPU，不在 20–30 分钟内切到块表/后继/seed/可逆变换输入生成器；复用已有产物却重做 p.bin/WASM/VM；clean-room 用 `find /root/src` 泛扫旧工作区。
- 把 learning/WP/旧产物 run 写成 clean-room 或 E3；未运行 clean-room 审计/未核对原始附件 hash 就宣称 clean-room；用 `find /root/src` 泛扫、指向工作区外 symlink、读取私有 postmortem/能力库；用审计通过替代真机/平台 E3 验收。
- 对已返回/已 adopted 的 Solver 调 `set_skills` 换卡——会被拒绝并可能错过唤醒时机；用带 `skill_plan` 的 `followup`。
- 本地 Web 靶场不隔离 Web 进程就开跑，或看到通过 `static_folder`/文件读拿到宿主 `/flag`（其他题遗留或私有台账）仍记为解出；或只跑预期链、不做捷径回归。
- 假设 flag 必在 `/flag`，未按 Dockerfile/启动脚本/后端 cwd 确认真实读取路径；或把本地 fake flag 放题目源码/`work/`/公共 `/srv` 路径。
- 单页 JS 密码门只用 Node 复刻或断点停用/step-0 旁路候选宣布解出，未做真实 Chrome/DevTools canonical + 负对照。
- 只泄漏 salt、只有旧 cookie 被接受但无失效负对照、只看到反序列化报错、只得到 XSS payload 反射，就断言拿到 flag。
- 一次 `followup` 塞入 4 张以上大卡、或漏算 `SKILL.md`/`skill-materials.json` required reference 导致超过当前上限（默认 128 KiB，`DSH_SKILL_BUNDLE_LIMIT_BYTES`）被宿主阻塞，重发时却丢掉最相关的大卡、保留低相关卡——先按总组成做 preflight 控制卡包体积，再按架构/运行时语义选卡。
- 把 TCG/KVM/沙箱仿真差异当成题目无解，或把修补仿真器后的成功说成原平台已验证；Solver 报告无设备时不区分宿主能力与沙箱限制、也不保留负对照与干预记录。
- Solver 已自行推出同一结论/正在做同一实验时仍发滞后 `steer`，并把“方向一致”的确认计为关键指导——先看最新 trace/events，区分确认与新增判别实验。
- 仓库刚补了方法卡却直接假定当前宿主已加载，`method_lookup` 仍返回旧 `catalog_hash`；或在 Solver 已接近收尾时才检索、既不 `followup` 又把检索回执当作已指导。
- 收到分诊报告就 review 后直接 finish/complete，未用 `followup` 进入利用阶段；或分诊完成前 Solver 仍在扩展却不用 `steer` 设阶段闸门。
- 多次 `method_lookup` 后只下发通用卡，既不解释与当前主假设直接相关的高分卡为何未选，也不核对 `skill_delivery`/ack；`followup` 参数错误后把无效调用当作已指导。
- 在 Solver `tools` 中写 `job_output`/`job_kill`/`job_list`——这些工具不可授予；改短命令/落盘/截图。
- 运行中记录 `analysis_session target` 后直接 `resume`——会因 `Target generation changed` 失败；用 `reopen options={work}` 刷新绑定。
- 猜“2 小时时限”提前收尾、关闭容器并标记 complete——平台没有返回 `invalid_state` 就不是时限结束。
- 把 `finish` 和 `complete` 当成同一件事；`finish` 只结束 run，任务 `complete` 是终态（可用显式 `reopen` 恢复）。
- 为了调用 `method_lookup` 而反复 `disable`/`enable`——协调者现在可以在 run 运行时调用 `method_lookup`；disable/enable 会切换 epoch 并使旧 works 不可访问。
- 每一步都 glob 整个工作目录或读取整个 flags 文件来追进度——优先用 `result`/`trace`/事件游标。
- 把 KDF 候选数量、标准 KDF 尝试或百万字典失败当成“结构已穷尽”；忽略 `key_length` 是输出、hex 字节与 ASCII 拼接不同、三槽 HMAC 与 salt 复用；未列未覆盖结构类就离开 KDF 线。
- 在废弃 token/debug/mTLS/备份/内部 vhost、无投递面 XSS、或臆测的“缺失查询端点”上连续消耗预算；路由扫描触发 429 后仍继续扩大路径枚举。
- 还有剩余时间且用户未停止时以 `inconclusive` 结束主回合，把“继续/换方向”交给用户推动；或在无新证据时频繁 steer/切换方向，不要求 Solver 的未覆盖结构清单。
