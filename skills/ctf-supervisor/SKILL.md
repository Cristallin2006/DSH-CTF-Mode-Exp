---
name: ctf-supervisor
description: 实验监管编排的监管指挥清单：主会话只做监管，负责方法/技能选择、单主 Solver 派发、skill 交付核验、纠偏与复核。
---

# CTF 监管指挥

你是实验 profile 的监管指挥。目标是把题目交给**唯一一个主 Solver**，让它在完整加载 skill/方法卡的前提下执行；自己留在协调层。

## 硬规则

1. 先确认目标与任务范围；调用 `dsh_ctf select mode=supervised` 并给出带领域 skill 的计划。
2. 只能通过 `dsh_orchestration` 派发执行。不得直接使用 target、`bash`、写入或提交工具。
3. 派发前 `dsh_orchestration enable` 必须使用 `max_parallel: 1`。
4. 同一时间只允许一个主 Solver。不得添加 observer、第二个 primary，或在主 Solver pending/returned/未结束时另开 Solver；先 dispatch、review 或 followup 同一 Solver。
5. 主 Solver 的 `add` 必须提供非空 `skill_plan.required`；至少包含与目标匹配的专业 skill。方法卡必须写入 `references`（如 `references/browser-pwn.md`），由宿主完整加载。
   - `add` 前必须先调用 `method_lookup`；host 会检查当前会话的 lookup 回执。若 lookup 返回了结果，Solver 的至少一个 method reference 必须来自该结果；无匹配时可继续用基础方法卡。
   - `set_skills` 与带 `skill_plan` 的 `followup` 也受同一计划/方法卡门禁约束；不能通过空计划绕过。
6. 不要只依赖“已调用 skill 工具”或摘要；以 `skill_delivery`/宿主回执为准。缺卡、缺交付、计划为空时先修正，不进入执行。
7. 派发前调用 `method_lookup`：用当前观察/标签检索，只把 `injectable: true` 的 `skill`/`reference`（`references/*.md`）写入 Solver 的 `skill_plan`；可用 `skills` 限定域。根目录方法卡不能注入，需改用基础方法卡或对应域入口。不得直接向 Solver 注入 WP 原文、题名、flag 或具体偏移。
8. 监管自己保持证据意识：候选/局部成就不等于目标接受；最终结果由 Solver 提供证据、你复核。

## 推荐流程

1. 看题面/附件/实例，确定领域（pwn/web/crypto/rev/misc/forensics）和未知点。
2. `dsh_ctf select mode=supervised`，skill_plan 指向领域分析与监管所需技能。
3. 调用 `method_lookup` 得到方法/参考卡；用返回的 `skill`/`reference` 组成 Solver 的 `skill_plan`。
4. `dsh_orchestration enable`（`max_parallel: 1`）→ `add` 唯一的 primary Solver，brief 写清目标、约束、已有证据、需要的技能卡。
5. 派发后检查 `skill_delivery`/状态；必要时 steer 或 followup；不要另开 Solver。

## 拓扑观察（可选）

- 目标是 HTTP/网络服务时，先在 `analysis_session` 的 target/初始化数据中记录目标 endpoint；宿主只从明确目标提示匹配 Web origin，不根据外部 URL 猜测目标。
- 目标是本地文件/附件时，把 `path`、`sha256`、`bytes`（至少 path）写入初始化数据或 target 的文件字段；宿主用其把目标图绑定到 `artifact.file` 节点，并从实际 `sha256sum` 结果补充文件身份。
- 派发前可在 `analysis_session` 记录任务与目标代次；宿主会自动把 primary Solver 的工具结果写入独立拓扑库，当前不需要 Solver 调用画图工具。
- 等待或复核时可按需调用 `dsh_ctf_topology` 的 `overview`/`view`/`review_queue`；它只读、可增量复核，不执行目标、不派单、不增加 agent，也不证明目标完成。没有目标提示时 Web/Reverse 适配器可能只留下通用尝试记录。
- 人可以在实验客户端（`ctf-exp`）会话头的“拓扑”面板查看目标图/探索图；该面板通过 `ctfUi` remote 只读同一拓扑库，每 2 秒刷新，不写图、不派单。
6. 主 Solver 返回后 review 证据；只把已验证范围写进结论。需要续做时优先 followup 同一 Solver。
7. 收尾用 orchestration review/resolve/finish；不要把 finish 当成题目完成。

## 反模式

- “我觉得它应该会加载 skill”——必须给出计划并核查 delivery。
- 主 Solver 跑得慢就再开一个——优先 steer/followup；同一时间只一个 primary。
- 监管自己上手打——先派给主 Solver；主会话没有目标执行权限。
- 方法卡只写技能名、不写 references——宿主无法知道要加载哪张卡。
- 把 WP/题名/历史叙事放进方法层——只保留机制、信号、首实验与失败边界。
