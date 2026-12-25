# 公开 KDF 参数与自定义签名 Cookie 的离线密钥恢复

用于“公开接口暴露 KDF 参数 + 应用使用自定义签名 Cookie/令牌 + 低权限有效凭证可作为离线校验 oracle”的 Web 题。典型形态：健康检查/状态/诊断接口公开 `machine_id`、`kdf_salt`、`kdf_version`、`key_length`、算法名等；登录/访客入口签发 `Base64(payload).signature` 形式的 Cookie；payload 里带 `role`/`user`/`exp` 等字段；高权限接口只按签名中的角色鉴权。目标是在**不触发在线限流、不跑无结构字典**的前提下，判断签名密钥是否可由公开材料复算，并验证能否伪造高权限会话。相关卡：[auth-access-control.md](auth-access-control.md)、[auth-jwt.md](auth-jwt.md)、[web-multistage-auth-chain.md](web-multistage-auth-chain.md)、[differential-diagnostics.md](differential-diagnostics.md)。

> 边界：本卡是通用方法，不写题名、WP、flag、密钥、实例地址或具体 `machine_id`；只对授权目标操作。签名密钥恢复成功只证明“能伪造该 Cookie/令牌”，不等于后面的业务漏洞或 flag；若目标使用未公开的服务端随机 secret、进程级随机密钥或非对称签名，离线恢复不成立，应记录边界并转其他表面。

## 1. 先确认信号与最小证据

- 公开接口（无 Cookie/无认证）返回 KDF/签名相关字段：salt/pepper、版本、输出长度、机器/实例标识、迭代参数或算法提示；同时能拿到一个低权限合法 Cookie（任意账号登录、访客会话或已有 viewer 凭证）。
- Cookie 是自定义结构而非标准 JWT：常见为 `base64(payload).base64(signature)`（可能 URL 编码、可能缺 padding）；payload 含角色/权限字段；被保护端点对 viewer 返回 `401/403`，错误信息可能透露**精确角色值**（如要求某个完整字符串，而不是简写）。
- 有至少两个合法样本，或能重新登录获取新样本：用不同 payload 的签名做交叉验证，可排除“固定签名/缓存/误判”。
- 先保存基线：响应头、Set-Cookie、payload 解码、目标端点状态/响应、角色报错原文；不要一开始就做广域路由枚举或密码喷洒。

## 2. 核心原则：候选构造的“结构覆盖”优先于数量

1. **有效 Cookie 就是离线 oracle。** 签名校验通常在本地完成：给定候选 key 与签名输入，直接算 HMAC 并与样本签名比较；不需要发请求，不受 429/延时影响。先用它验证构造假设，再谈线上利用。
2. **把公开字段当作语法原子，而不是“标准 KDF 的输入”。** `kdf_version`/`kdf_salt`/`key_length` 可能只是作者自定义构造的提示；`key_length` 是**派生输出**长度，不代表输入 key 或 HMAC 消息是 32 字节。
3. **枚举结构类，而非只堆候选数量。** 先覆盖少量“字段编码 × 角色 × 拼接/顺序 × 运算”的组合，再决定是否扩字典；声明“KDF 不可行”前必须列出未覆盖的结构类。

## 3. 解析签名并建立离线校验器

1. 从 Cookie/Authorization 中分离 payload 部分与签名部分；记录 URL 编码前/后原文、是否缺 padding、签名是 hex 还是 base64。
2. 解码 payload，记录字段与序列化形式（键顺序、空格、Unicode 转义、`exp` 数字/字符串）；高权限目标常用“已确认的精确角色字符串”，不要用 `admin` 代替 `administrator` 等猜测。
3. 列出可能的签名输入（逐项验证，不凭感觉只取一种）：
   - payload 的 base64 文本（原始、去 padding、URL 编码后）；
   - 解码后的原始 payload 字节；
   - `payload_b64 + "." + ...`、完整 Cookie 值等变体（若签名算法不同）；
   - 若签名明显不是 HMAC（RSA/ECC/AEAD），先转 `auth-jwt` 或密码学卡，不要硬套 HMAC。
4. 编写校验函数：对每个候选 key 与每种签名输入，计算 HMAC/哈希并比较；优先用常量时间比较；同时用 2 个不同 payload 的合法 Cookie 验证，避免单样本巧合。
5. 只有校验器通过后，才构造高权限 payload、签名并用一个低影响受保护端点验证；不要先大量在线探测。

## 4. 候选构造语法（按成本从低到高）

把公开字段转成字节原子，再组合：

| 维度 | 需要覆盖的形态 |
|---|---|
| 字段编码 | UTF-8 文本；**hex 解码后的原始字节**（如 16 位十六进制 ID → 8 字节）；大小写/尾随换行；base64/UTF-16LE（框架相关时） |
| 原子来源 | salt/pepper、machine/instance id、版本、输出长度、公开常量、host/应用名、固定字符串（如 KDF 标签） |
| 派生运算 | 原子直接作 key；`SHA/HMAC` 两两组合（两种角色方向）；**`HMAC(key=A, msg=B||C)` 三槽构造**；带分隔符的字符串拼接后哈希；PBKDF2/HKDF/迭代链（放在简单结构之后） |
| 消息形态 | `A`；`A||B`；`B||A`；带 `:`/`|`/`.` 等分隔符；hex 字节拼接 vs 文本拼接**是两类不同候选** |
| 输出形态 | 32 字节原始值；hex 文本；base64/base64url；截断/取前 32 字节（作为下一层 key 或签名 key） |
| 角色归属 | 同一字段可能既作 HMAC key 又作为消息后缀（salt 复用很常见）；ID 可能在 key、消息或 seed 中，各试一次 |

一个高价值但容易被漏掉的结构：

```text
derived = HMAC(key = salt_bytes, msg = hex_decode(instance_id) + salt_bytes)
signature = HMAC(key = derived, msg = payload_b64_text)
```

注意它与以下常见近似**不等价**：

- `HMAC(key = hex_decode(instance_id), msg = salt_bytes)`（角色和消息长度都不同）；
- `HMAC(key = salt_bytes, msg = hex_decode(instance_id))`（消息少了 salt）；
- `hash(instance_id_text + salt_text)` / `HMAC(key = instance_id_text + salt_text, msg = payload)`（文本拼接 vs 字节拼接、key 位置不同）。

## 5. 执行顺序与停损

1. **先最小结构矩阵**：字段 hex/文本 × key/消息/seed × 两两/三槽 × 分隔符/无分隔 × 输出形式；用已知 Cookie 校验，记录命中项与未覆盖面。
2. 未命中再扩：PBKDF2/HKDF/scrypt/bcrypt、日期/版本/环境绑定、多字段排列、可控字段（用户名/密码）派生、字典 key。字典与迭代必须建立在前面的结构覆盖之后。
3. 若公开字段只是 KDF 输出/展示，但 key 由未公开 secret 或进程随机数派生：记录“缺少可推导材料/无 oracle”并停止在该线加码，转向业务逻辑/SSRF/SQLi 等独立表面。
4. 一旦离线命中：用精确角色值伪造 Cookie，确认一个只读/低影响受保护响应；随后按 [web-multistage-auth-chain.md](web-multistage-auth-chain.md) 验证后续数据/动作为真，不把“Cookie 通过”当成整个任务完成。
5. 若目标有有效 Cookie 过期/轮换/绑定 IP/UA/nonce：优先用最新样本；离线命中的是构造，不等于跨实例/跨版本可移植。

## 6. 失败边界与反例

- **标准 KDF 假设遮蔽自定义构造**：只测 PBKDF2/HKDF/Argon2/bcrypt 或只扫百万字典，可能完全漏掉 `HMAC(salt, hex(id)||salt)` 这类手写组合。
- **数量幻觉**：测了 10M 候选不代表覆盖了结构；报告应区分“候选数量”和“构造类别/未覆盖类”。
- **`key_length` 误读**：输出 32 字节不要求输入 key 是 32 字符，也不要求拼接结果正好 32 字节。
- **文本/字节混淆**：`"6773..."`（16 字节 ASCII）与 `fromhex("6773...")`（8 字节）不同；把 ASCII 拼接结果当 key，不能覆盖 hex 字节拼接消息。
- **角色值不精确**：服务端报错写的是完整角色字符串时，用完整值；`admin`/`administrator`/`viewer` 的权限分支可能完全不同。
- **公开字段是诱饵/不完整**：健康检查里的 KDF 字段可能不参与实际签名、可能被截断/轮换；用已知 Cookie 验证候选，不要凭字段名直接断定。
- **签名不可伪造**：服务端 secret 足够随机且未泄露、签名绑定服务端会话/nonce、使用非对称签名或加密会话；此时离线密钥恢复不成立。
- **拿到管理 Cookie 仍失败**：后续端点可能还有二次授权、CSRF/来源校验、管理员 bot、IP 白名单或内部凭据；按下一层表面继续证明。
- **越界**：不要用其他实例/历史会话的真实密钥或 Cookie；不要为验证而破坏性修改目标状态；不把离线推导出的 secret 写进公开卡/报告。

## 7. 检查清单

- [ ] 已保存至少两个合法 Cookie/令牌、签名输入候选与角色报错原文。
- [ ] 已确认 key 是输出长度还是输入长度；已检查 hex 解码、文本、base64/框架编码。
- [ ] 已覆盖三槽 HMAC、salt 复用、消息拼接（文本/字节）、分隔符、角色方向、输出形态。
- [ ] 已用已知样本离线验证；命中后已用精确角色和低影响端点确认，再进入业务链。
- [ ] 未命中时已列出未覆盖结构类，未把“候选数量多”当成“结构已穷尽”。
- [ ] 无未公开 secret/随机/非对称签名时已停损；未使用其他实例密钥、未破坏目标。

## 8. 证据与适用边界

本卡从 2026-12-25 的公开复盘与授权 Web 会话整理：该次会话已拿到公开 KDF 参数与有效低权限 Cookie，并用大量标准 KDF、字典与弱 key 候选做离线尝试，但漏掉了“`salt` 作 HMAC key、`hex(id)` 字节 + `salt` 作消息”的三槽结构；赛后用该构造对会话保存的 4 个样本 Cookie 离线复算全部匹配。这属于**离线本地/版本绑定 E2** 验证，不等同于完整远程链或平台验收；具体目标是否采用同类构造、角色名与后续链需按实际响应验证。
