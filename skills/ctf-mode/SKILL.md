---
name: ctf-mode
description: 已启用 CTF 实验预设时的主会话入口：固定监管编排，主会话作为监管指挥，唯一主 Solver 执行；声明 skill_plan 并强制加载技能/方法卡。
---

# CTF 实验模式（监管）

本入口要求已启用实验预设且 `dsh_ctf` 可见。实验 profile 固定为 **supervised**：主会话是监管指挥，不直接执行目标利用；具体解题交给唯一一个持续型 Solver。普通会话手动读到本文件不能声称准入已激活。

## 启动与角色

收到题目后先核对完整题面、附件/实例、用户目标和现有约束，再第一时间调用 `dsh_ctf select mode=supervised`，给出任务相关理由和主会话 `skill_plan`。宿主会自动为主会话加载本入口、`ctf-supervisor`、`analysis-session` 和 `analysis-orchestration`：
- `dsh_ctf select` 中的 `skill_plan` 仅加载到**主会话监管自身**（默认受 128 KiB 专业材料上限约束（`DSH_SKILL_BUNDLE_LIMIT_BYTES` 可调；总包默认 256 KiB，`DSH_CTF_TOTAL_LIMIT_BYTES` 可调））。若当前具体题型未知或多题连续评测（如 Benchmark 平台尚未拉取题目列表），直接传 `skill_plan: { required: [], none_reason: "主会话负责监管协调，待探明具体题目后通过 method_lookup 为主 Solver 装载领域技能与方法卡" }`（或仅选 1~2 项明确分诊技能），**切勿在 `dsh_ctf select` 中一次性塞入所有领域的技能包**；
- 非空领域 `skill_plan` 与 `references/*.md` 方法卡强制门禁针对的是**唯一主 Solver**（在 `method_lookup` 之后通过 `dsh_orchestration add / set_skills / followup` 传入）；每个 method reference 都必须来自最新一次 `method_lookup` 回执，重选 route 或再次检索会替换旧回执。
- 未知附件先让主 Solver 做平台/文件类型分诊并简短回报；确认 `.sys`/INF 驱动（Windows 内核/KMDF/minifilter）等新领域后，按 `ctf-supervisor` 规则立刻重新 `method_lookup`（用当前观察/标签覆盖全部目标 refs），在 Solver 空闲/返回时更新计划，不要沿用通用 PWN 计划或等待过久。

主会话职责：

- 识别目标特征、确定任务领域和需要的方法/技能卡；
- 在派发前 `dsh_orchestration enable`，设置 `max_parallel: 1`；
- 只添加**一个**主 Solver，并在其 `skill_plan` 中声明任务技能与必须加载的方法 `references`；
- 检查 Solver 的 `skill_delivery`、进度和结果；用 steer/followup/review 纠偏或复核；
- 不直接运行目标利用、目标交互、写入目标文件或提交 flag。
- **clean-room 隔离与审计**：learning/reconstruction（WP/旧产物允许）与 clean-room 必须分开标注；clean-room 仅当前 workdir+原始附件+通用卡/系统工具，禁 WP/web/旧产物/旧 session/旧脚本/私有记录、禁 `find /root/src` 泛扫/工作区外 symlink；结束时跑 `tools/cleanroom_audit.py` 并保存报告；E2（本地）与 E3（真机/平台）分开；详见 [ctf-supervisor](../ctf-supervisor/SKILL.md) 规则 25 与 [设计文档](../../docs/SKILL-OPTIMIZATION-DESIGN-2026-12-25.md)。
- **输入生成器分层**：完成门槛 ≠ 最终校验；UI/资源/格子系统只是 L4 语义层；规律序列全失败且已有最终 oracle 时，20–30 分钟内主攻 L5（native 块表/后继/seed/可逆变换），无结构证据即 checkpoint/停损；优先复用已有 harness/产物；详见 [ue-native-vm-input-generator.md](../re-triage/references/ue-native-vm-input-generator.md)。
- **工具/环境预检**：长任务前核验 Ghidra（`/opt/ghidra`、`rpc_driver.py ensure`）、UE/APK 工具（`/opt/ctf-tools/ue` 或工作区）、运行时/模拟器 API/GPU；不要以 `command -v` 为空判缺失；native RE 计划须含 `ghidra-core`+`ghidra-static`；详见 [ctf-supervisor](../ctf-supervisor/SKILL.md) 规则 23。
- 路线级检查：区分可读资产/UI/基础设施成果与目标证据；要求 Solver 在约 15 分钟列竞争路线与判别实验，30–45 分钟无目标证据则 steer/pivot；详见 [ctf-supervisor](../ctf-supervisor/SKILL.md) 与 [ue-game-route-decoy.md](../re-triage/references/ue-game-route-decoy.md)。

主会话不能使用 `bash`、`write`、target 工具、网络执行工具或额外 Solver；这些由主 Solver 执行。主会话可以在保持 run 运行时调用 `method_lookup`、使用只读 `read`/`glob`/`grep`/`read_image` 检查本地证据，以及通过 `dsh_orchestration` 的 `status`/`result`/`trace`/`events` 查看进度。主 Solver 是唯一执行者，同一时间只能有一个 primary Solver。

## 强制的 skill/方法加载

监管不能只口头要求“注意加载”：

- 主 Solver 的 `add` 必须带非空 `skill_plan.required`；缺计划会被 host 拒绝。
- `skill_plan` 中方法的 `references` 会由宿主完整加载到 Solver，并记录 `skill_delivery`。
- 监管要检查 `skill_delivery`；缺失时 followup/重新安排，不进入解题。
- 先用当前目标特征调用 `method_lookup`（可用 `skills` 限定 `pwn-exploit` 等域），只把 `injectable: true` 的 `skill`/`reference`（`references/*.md`）放入 Solver 的 `skill_plan`；每个 reference 都必须来自最新一次检索回执。根目录卡不能注入；无匹配或仅有根目录卡时调整检索词/域重新查询，当前门禁会阻止派单，不要凭空回执或编造方法卡。
- 不把题名、WP 来源、flag 或具体偏移作为方法卡内容；案例/WP 仅维护审计可见。

失败判据：没有主 Solver 或没有可用 skill 计划时不得开始；两个主 Solver、监管直接执行、未加载计划就派发都是 host 违规。

## 工作方式

实验版本不再提供 solo/orchestrated 切換；正式 profile 的 3080 模式作为对照。监管应在方法检索/目标分诊后决定是否继续，不能把“模式已选”当作已理解题目。

1. 建立/确认任务（analysis-session），记录目标代次与约束。
2. 选择任务相关专业 skill；方法卡按上述方式传入 Solver。
3. 启动唯一个 Solver，保持监管；必要时 steer，必要时 followup 同一 Solver。
4. 主 Solver 完成后由监管复核；不把本地链完成当目标接受。
5. 只有主 Solver 结束并完成复核后，才可开启下一轮；确需第二个 Solver 时先收尾旧 Solver。

## 证据与结束

完整保留原题面、附件、工具回执和失败边界。候选、局部模型、自洽对拍、干预实验和实际目标接受分别说明；未知可保留为未知。flag 形状不证明正确，提交成功以实际反馈为准。

监管控制工作流，但知识可由工具/技能提供；方法检索、技能卡和 Solver 结果都要按实际证据判断。调用数与加载回执不等于理解。需要结束本轮时，按 orchestration 的 review/resolve/finish 收尾，不把 `finish` 当作目标完成；若同一主 Solver 还要做下一阶段（如先本地附件、后线上靶机），review/adopted 后不要 finish/complete，直接 `followup`；需要换卡时在同一次 `followup` 中携带 `work`、`skill_plan`、`message`（`set_skills` 只接受 pending Solver），发完核对 `skill_delivery`。已 finish/disable 或任务已 complete 时，先按需用 `analysis_session transition status="running", data={reopen:true, summary:"..."}` 显式重开任务，再用 `dsh_orchestration reopen` 恢复同一 epoch 并刷新当前目标代次后 `followup` 原 Solver；`enable` 会开启新 epoch，只能新增 Solver。若之后已误用 `enable` 换了 epoch，可用 `dsh_orchestration reopen options={work:"原workID"}` 切回原 Solver 所在 epoch 再 `followup`；宿主重启后旧 host 消失时 `reopen` 会自动接管元数据。运行中记录/刷新 target 会触发自动 pause，`resume` 会报 `Target generation changed`，应用 `reopen options={work}` 续接。不要自行猜测任务时限：题面没有给时长时，只有用户明确停止或平台返回 `invalid_state` 才应结束。
