# Web 签名 Cookie KDF 会话复盘（2026-12-25）

本页复盘一场 2026-12-25 的授权 Web 安全评估会话：目标暴露公开 KDF 参数并使用自定义 HMAC 签名 Cookie，会话做完了侦察与大量负向实验，但始终没拿到管理员会话，最终没有从靶机取得 flag。赛后拿到 WP，离线复算证明：**只差一个可枚举的 HMAC 构造候选**，后续整条链路都因管理员门禁无法进入。记录用于把经验转成 [signed-cookie-kdf-recovery.md](../skills/ctf-web/references/signed-cookie-kdf-recovery.md) 方法卡与 `ctf-supervisor` 规则。

> 隐私边界：本页不写题名、WP 标题/链接、flag、密钥、实例地址或 `machine_id` 等目标值；证据与 WP 留在私有记录，公开卡只保留通用机制。

## 1. 会话概况

- 形式：`ctf-exp` supervised，主会话 + 单一持续型主 Solver；任务在开赛前开始、正式赛窗口结束（21:00）后收尾。
- 主会话：6 个 turn；前 3 个 turn 分别约 37.3 / 5.8 / 22.0 分钟，其中第 3 个 turn 由用户中止；主会话共 265 次 `dsh_orchestration` 调用；Solver 183 次 `bash`、27 次 `dsh_solver_feedback`。
- 宿主机/状态库/hook/路由/并发：**0 错误**。该会话开始时全局并发限制已经移除；不存在状态库损坏、路由死锁、hook 101 或限流以外的宿主拦截。
- 靶机：名义剩余时间 44:59（19:55 开始），但 21:01–21:04 仍有正常 200/403 响应；后半段失败不是靶机提前失效，而是 21:00 比赛结束与用户收尾。
- 最终：未从该实例取得 flag，未提交；赛后 WP 的 flag 属于另一实例，不能直接提交。

## 2. 对照 WP 的链路进度

| WP 步骤 | 本次会话 | 证据/卡点 |
|---|---|---|
| 任意账号登录拿低权限会话 | ✅ | 理解 Cookie 结构、payload、签名长度；保存了多份样本 Cookie |
| 公开接口泄露 KDF 参数 | ✅ | 拿到 `machine_id`、`kdf_salt`、`kdf_version`、`key_length`、版本等字段 |
| 推导会话签名密钥、伪造管理员 | ❌ 卡住 | 缺一个三槽 HMAC 候选；见 §3 |
| `/api/audit/export` 过滤值 SQLi | ❌ 未触达 | 端点已知但低权限一直 403；`filter` 语法与 UNION 读取未验证 |
| 读取配置表内部 API key | ❌ 未触达 | 被上一步门禁阻断 |
| `/api/documents/preview` SSRF、`method/body/api_key` 透传、回环 DNS 别名绕过 | ❌ 未触达 | 只知道 POST 端点与 403；请求模型与 DNS 别名未实测 |
| 内部诊断 → 命令执行 → 读 flag | ❌ 未触达 | 只碰到 `/internal/auth/rotate` 等干扰链；diagnostics/exec 未发现 |

**结论：会话只完成了第 1 步与第 2 步的前半；从第 3 步开始整条链不可达，不是多个独立失败。**

## 3. 直接原因：KDF 候选的结构性盲区

离线复算结果（赛后）：

- 用 WP 公式和**本次会话自己的**公开 `machine_id`（hex 解码后）与 salt，派生出的 32 字节 key 与本次会话保存的 **4 个不同用户的 Cookie 签名全部匹配**（analyst / continue_probe / round2_probe / sigprobe）。
- 也就是说：公开参数、已知签名 Cookie、离线校验条件全都具备；只要候选生成器包含该构造，就能当场伪造管理员 Cookie。

该构造的特征：`HMAC(key = salt, msg = bytes.fromhex(machine_id) + salt)`，再用派生 key 对 payload 的 base64 文本做 HMAC。会话脚本的真实覆盖是：

- 用 `bytes.fromhex(machine_id)` 做过 key、消息、PBKDF2/HKDF 输入、重复成 32 字节等；
- 用 `salt` 做过 key/消息；
- 用 **ASCII** `machine_id + salt`、带分隔符的多字段字符串做过 key/seed；
- 但 **没有**把 `hex(machine_id)` 的字节与 `salt` 的字节拼成消息、并用 `salt` 作 HMAC key。

因此，这不是“KDF 试得少”：会话至少覆盖了 10,000,000 + 5,189,453 个字典 key、38,979 个日期 KDF key、23,639 个 `.NET` key 变量 × 51 种消息、21,840 个多字段 key、924 个可控账号派生 key，以及 PBKDF2/HKDF/bcrypt/自定义迭代/弱 key/未加 key 哈希等；缺的是**结构类**，而不是数量。

为什么这类容易漏：

1. `kdf_salt`/`kdf_version`/`key_length` 让人优先想到标准 KDF；实际是手写 HMAC 组合。
2. `key_length=32` 是**输出**长度；会话多次把它当作输入/拼接长度的线索（如把 `id:salt` 凑成 32 字符），而该构造的 key 是 15 字节、消息是 8+15=23 字节。
3. 脚本按“字段原子”组织：两两 HMAC、字符串排列、加分隔符、加日期、加版本；三槽结构 `HMAC(A, concat(B,C))` 落在两个脚本之间。
4. “先试标准 KDF/弱 key/字典，再补自定义”的顺序，使后期即使想到拼接，也停留在 ASCII 字符串或“hex 当 key”。

## 4. 放大因素：过程、时间与干扰项

- **主会话把 KDF 线多次降级**：20:09 左右要求把 `mid:salt` 32 字符与 `key_length` 对齐；20:16 要求停止扩大 KDF、转查已废弃的 token/调试链；20:18 要求补版本/长度字符串；20:22 转弱签名；20:23 转内部 vhost/mTLS；20:24 转特权用户名。这些方向单看都有依据，但合起来让 Solver 始终没有做一次完整的“字节级 HMAC 构造语法”覆盖。
- **干扰链与错误假设吃掉大量时间**：
  - 反复查已废弃/需 mTLS/备份/调试类端点（WP 明确将这些归为干扰链）；
  - 找到 Dashboard username 未转义 XSS，但没有 bot/反馈/管理员查看入口，无法形成投递面，仍花时间做投递面核验；
  - 把题面里的“审计日志查询”当成一个尚未找到的独立 API，反复做 2,527 条路径的路由枚举；实际导出端点就是查询入口，没有第二个 query 路由；
  - 大范围路由枚举触发 152 次 429，扫描在 400/2527 中止；后续又做 104 条 429 重测与 194KB 全路径计划，仍未触达内部端点（它们本来就需要 SSRF 进入）。
- **回合/时间管理**：主会话第 1 轮在 20:33 以 `inconclusive` 结束，此时名义时间尚有约 7 分钟，用户被迫说“继续”；第 2 轮 20:39 又结束，用户说“换方向打”；之后第 3 轮被用户中止。用户成为继续/换方向的驱动者；实际靶机直到 21:01–21:04 仍存活，最后受限于 21:00 比赛结束。
- **Steer 密集但缺少收敛**：主会话有 265 次编排调用（大量 wait/trace/steer），短时间内在 KDF、角色注入、token、mTLS/SNI、用户名映射、密码喷洒、路由枚举、XSS、headers 之间切换；没有要求 Solver 先给出“候选构造矩阵 + 未覆盖结构类”，也没有设置干扰链止损。
- **可避免的“提前收尾”**：Solver 返回 `inconclusive` 后主会话直接结束 turn，而不是在剩余时间内要求一次系统性收尾（完整结构矩阵/未覆盖类），也没有明确“时间和剩余预算”。

## 5. 非原因

- 不是宿主状态库、hook、路由或并发问题：本会话相关失败计数为 0；全局并发槽位在它开始前已移除。
- 不是靶机提前失效：21:01–21:04 仍有正常响应。
- 不是 WP 里的 flag 可直接复用：WP 是另一实例（不同 target、不同 machine_id、不同 flag）；公式可移植，flag 不可移植。正确做法是用本实例公开参数离线验证/伪造，再跑完整链取本实例 flag；本会话没有做到。
- 不完全是“能力不足”：该 KDF 不是公开标准算法，没有 WP 时确实需要猜结构；但该三槽结构属于很小、可系统枚举的类别，且离线校验几乎零成本，所以主因仍是候选空间设计与过程分配。

## 6. 已落库的改进

- 新增通用方法卡 [signed-cookie-kdf-recovery.md](../skills/ctf-web/references/signed-cookie-kdf-recovery.md)（injectable；E2/本地离线验证 + version-bound；无题名/WP/flag/key/目标地址）。
  - 核心：公开 KDF 参数 + 有效低权限 Cookie 的离线 oracle；字段编码/角色/拼接三槽/输出形态矩阵；`key_length` 是输出；salt 复用；ASCII 与 hex 字节拼接不同；未命中必须列未覆盖结构类；
  - 并从 WP 提炼最小结构示例：`HMAC(salt, hex(id)||salt)`、`HMAC(derived, payload_b64)`，以及三个常见错误近似。
- 在 [ctf-web/SKILL.md](../skills/ctf-web/SKILL.md) 增加决策入口和通用卡链接；在 [sql-injection.md](../skills/ctf-web/references/sql-injection.md)、[url-parse-ssrf.md](../skills/ctf-web/references/url-parse-ssrf.md)、[cloud-ssrf-internal-chains.md](../skills/ctf-web/references/cloud-ssrf-internal-chains.md)、[web-multistage-auth-chain.md](../skills/ctf-web/references/web-multistage-auth-chain.md) 补通用边界：白名单字段/操作符但值拼接仍可注入、DNS 别名/尾点解析到回环、预览/代理透传 method/body/鉴权头到内部诊断/执行、公开 KDF 参数→管理员→过滤注入→SSRF→内部执行的链式检查。
- 在 [ctf-supervisor/SKILL.md](../skills/ctf-supervisor/SKILL.md) 新增规则 26/27 与反模式：
  - 公开 KDF/签名材料优先离线恢复；先结构覆盖再扩字典；要求未覆盖结构类清单；不得用候选数量冒充覆盖；不得仅凭 `key_length` 收窄；
  - 干扰链/无投递面 XSS/路由枚举止损；题面功能≠独立端点；429 后评估速率与优先级；剩余时间存在时主会话不得以 inconclusive 提前结束，优先要求 Solver 做结构收尾或明确停损理由；
  - steer 少而准，不反复在无证据方向间跳跃。
- 新增检索正/负例与测试守卫：`evals.yaml` 正例检索新卡、负例区分 JWT/普通认证；`tests/method-library.mjs` 卡索引/注入性检查；新增 `tests/signed-cookie-kdf.mjs`（卡片关键结构、无秘密/无地址、SKILL 入口、supervisor 规则、eval 守卫）；纳入 `tests/run.py`。
- 相关宿主维护（另见 CHANGELOG）：移除全局跨任务 Solver 并发上限（保留每 run 的 `max_parallel` 与 supervised 单主 Solver 约束），避免多会话互相阻塞。

## 7. 后续边界

- 新卡标记 **E2 / verified-local / version-bound**：只完成了离线 Cookie 复算（4 个样本匹配），未在赛后重跑完整远程链，也没有平台验收；不能写成 E3 或“已解出”。
- 下游 SQLi/SSRF/内部执行的 WP 结论只作为通用方法边界写入现有卡，未在本地复现；后续需独立验证。
- WP 与完整会话日志保留在私有记录，不进入仓库；公开卡/文档不包含目标、实例值、flag、密钥或 WP 标题。
