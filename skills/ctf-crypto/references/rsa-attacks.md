# RSA 攻击：条件、泄漏与验证

用于 RSA 题的分诊与攻击选择：先确认参数/泄漏/oracle，再选对应数学攻击；不把“试一遍工具”当分析。密码通用条件/接口见 [core-contracts.md](core-contracts.md)、[crypto-attack-contracts.md](crypto-attack-contracts.md)；格/小根见 [lattice-lwe-pq.md](lattice-lwe-pq.md)；二进制里的算法恢复见 [ghidra-static](../../ghidra-static/SKILL.md)。

> 说明：本卡由仓库 legacy `ctf-crypto/rsa-attacks.md`、`rsa-attacks-2.md` 等材料**原创浓缩**为可注入方法卡；详细代码/模式仍可按需读 root 文件。未在单题会话中逐项复现；卡片不保留题名/WP/flag/地址。

## 1. 先做参数与泄漏分诊

- **基本量**：`n, e, c`；多组 `(n,e,c)` 或同一 `n` 多密文；私钥参数 `d, p, q, dp, dq, qinv`；模数位数/平滑性/是否多素数。
- **泄漏/条件**：
  - 小 `e`（`m^e < n` 或小根）、共模（同 `n` 不同 `e`）、小 `d`（Wiener / Boneh-Durfee）。
  - 已知部分因子/高位/低位（Coppersmith）、`dp/dq` 或 `phi(n)` 的倍数、同余/关系、广播/相关消息。
  - `gcd(e, φ(n)) > 1`、`p=q`/非互素参数校验、错误签名/解密 oracle、LSB/parity oracle、故障/差分、共享素数（批量 GCD）。
  - 签名同态/乘法伪造、弱密钥生成（基表示/小因子/特殊结构）、padding/编码错误导致的可区分性。
- 先做低成本检查：`gcd(n, e)`、`gcd(n1,n2)`、小因子试除、`e` 很小/很大、密文是否可开小次方、是否存在多密文/多公钥、是否给了额外参数；记录实际可用条件，不盲套攻击。

## 2. 攻击家族与适用条件

- **小公钥指数/小根**：`m^e < n` 直接整数根；`m^e` 略大于 `n` 用 Coppersmith（需界/多项式条件）；Håstad 广播需多模数且同一小 `e`/线性填充；相关消息/线性填充按格条件。
- **共模**：同 `n`、不同互素 `e1/e2`，用 Bézout 组合 `c1^a c2^b` 恢复 `m`；需无额外随机化或已知关系。
- **小私钥**：Wiener（连分数，`d` 小）；Boneh-Durfee（`d < N^0.292` 量级，二元格/Howgrave-Graham，参数 `m/t/delta` 需调）；用已知测试向量核验。
- **部分信息/Coppersmith**：已知 `p` 高位/低位、`m` 或 `d` 位、`dp`/`dq`；按未知比例选 univariate/bivariate、格维/界；根必须验证，不能只看 LLL 短向量。
- **`gcd(e, φ)>1` / 非互素**：按 `g` 分情况：整数根、分圆/CRT + 小根、先恢复因子再枚举；不能直接求逆。
- **参数/实现弱点**：`p=q`/重复素数、错误校验/未检查 `e`、批量共享素数、弱随机/小因子、签名或解密 oracle（parity/LSB/时间/错误）；oracle 需请求预算与可区分响应。
- **同态/伪造**：RSA 乘法同态可组合签名；目标消息可分解/编码可控时评估；不是“任意伪造”。
- **多素数/特殊结构**：分解方法/已知因子关系；先验证 `n` 的构成。

## 3. 工具与计算策略

- **SageMath**（`factor`、`inverse_mod`、格/多项式/`small_roots`）、**fpylll**（LLL/BKZ，较大维）、**sympy**（小整数/因数分解/数论）、`RsaCtfTool`（候选攻击枚举，结果必须独立验证）；`coppersmith` 库/自实现按环境。
- 分解前先估算：`n` 位数、已知因子比例、`d` 界、格维/运行时间；Sage/fpylll 不可用时用等价方法并说明限制；避免无界枚举。
- 保留中间值：因子、`φ(n)`、`d`、恢复的 `m`、多项式根、格基/参数；用独立方程验证。

## 4. 验证与失败边界

- **数学验证**：`p*q==n`、`e*d≡1 mod φ`、`pow(m,e,n)==c`、签名/解密与目标一致；多解时枚举并交给目标接受判据（padding/格式/flag）。
- **目标验证**：用恢复的私钥/明文验证服务/题目；区分“数学解”与“目标接受”，不把候选/乱码当 flag。
- **负对照**：参数不满足条件/去掉泄漏/oracle 不提供信息/换 padding 时应失败；记录条件以解释为何某攻击适用/不适用。
- **常见失败**：把 `m^e<n` 条件忽略；Coppersmith 界/多项式不对；Wiener 边界外仍试；Boneh-Durfee 参数/格缩放错；`gcd(e,φ)>1` 直接求逆；oracle 响应混入随机/重试/限流；编码/padding/字节序错；多解未枚举。
- **工具边界**：`RsaCtfTool` 未命中不代表无解；它只作候选；需要自己建模泄漏/oracle；大规模格/分解可能超时/内存。
- 仅使用授权目标/oracle 预算；不攻击真实证书/账号；不把题解 flag/地址/题名写入卡；root 文件中的详细模板按需读。

## 5. 检查清单

- [ ] 已列全参数/泄漏/oracle/多密文/多公钥；完成低成本检查并记录条件。
- [ ] 已按条件选攻击家族（小根/共模/Wiener/Boneh-Durfee/部分信息/非互素/参数/签名/oracle）。
- [ ] 已用 Sage/fpylll/sympy/工具实现并独立数学验证；有目标接受判据。
- [ ] 已做负对照/边界记录；未把工具输出/候选乱码当结果；root 细节按需读。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **padding/实现类**：Bleichenbacher PKCS#1 v1.5 与 Manger OAEP 的 padding/timing oracle；RSA-CRT 故障/位翻转与 `dp/dq/qinv` 部分密钥；Montgomery/实现计时；`p=q`/非互素参数校验绕过；低指数签名伪造与消息分解/乘法同态伪造；解密 oracle 同态绕过。
- **因子/结构类**：Pollard `p-1`、Fermat/相邻素数、多素数、受限数字素数/结构化素数、基表示弱密钥生成、共享素数批量 GCD、`φ(n)` 倍数分解、`gcd(e,φ)>1` 的整数根/CRT 小根、`p=q` 校验绕过。
- **小根/关系类**：Håstad 广播（含线性 padding）、Franklin-Reiter 相关消息、线性相关素数、Coppersmith close keys/部分位；与 [lattice-lwe-pq.md](lattice-lwe-pq.md) 配合。
- **工程**：先低成本试除/gcd/小次方/多密文；`RsaCtfTool` 仅枚举候选；Sage/fpylll/sympy 求解后独立验证；保留多解与 padding/编码假设。
