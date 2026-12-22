# 分组模式、AEAD 与哈希/自研密码

用于分组密码模式、padding/bitflip oracle、AEAD nonce 重用、哈希长度扩展/碰撞、CRC/自研 SPN 题：先确定模式/编码/oracle，再选攻击。通用条件见 [core-contracts.md](core-contracts.md)、[crypto-attack-contracts.md](crypto-attack-contracts.md)；CRC/校验 oracle 见 [crc-oracle-contracts.md](crc-oracle-contracts.md)；PRNG 见 [prng-lfsr-stream.md](prng-lfsr-stream.md)。

> 说明：由仓库 legacy `ctf-crypto/modern-ciphers*.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。

## 1. 识别协议与 oracle

- **模式**：ECB（块重复/图案）、CBC（IV/bitflip/padding oracle/截断）、CFB/OFB/CTR（状态/keystream 重用/位翻转）、GCM（nonce 重用/forbidden attack、tag 校验）、ChaCha20-Poly1305（nonce 重用/Poly1305 多项式恢复）、CBC-MAC/OFB-MAC、AEAD 密钥派生链。
- **观测/接口**：加密/解密/验证 oracle、padding 错误与其它错误可区分性、tag 校验/截断、IV/nonce 是否可控/复用、明文格式/填充、密钥派生（哈希/KDF）与传输编码。
- **哈希/完整性**：MD5/SHA1/SHA2/SHA3/自研哈希/CRC/MAC；长度扩展（Merkle-Damgård）、碰撞/MITM/sponge 部分状态、压缩函数/状态反转、自定义 hash 中间态、GF(2) 线性/高斯消元、CRC 可辨识性。
- **自研分组/SPN**：S 盒/线性层/轮密钥、非置换 S 盒碰撞、部分密钥恢复、差分/线性/积分、密钥调度；先做结构识别/小例验证。

## 2. 攻击路径

- **ECB**：相同明文块→相同密文；构造/重排块、跨块替换、图像/图案泄漏；泄露结构而非直接解密。
- **CBC/IV**：bitflip 修改下一块；padding oracle 逐字节恢复（需可区分 padding 正确/错误、请求预算）；IV 伪造/块截断/前缀认证绕过；注意 padding 格式/错误消息/重试。
- **CTR/CFB/OFB/流式**：nonce/IV 重用→keystream XOR 恢复明文；位翻转；状态/计数溢出/回绕；OFB 可逆 RNG 反向解密；密钥/nonce 派生链错误。
- **GCM/ChaCha20-Poly1305**：同一 key+nonce 重用→CTR 重用 + 认证标签恢复/伪造（GCM 在 GF(2^128)、ChaCha 在 GF(2^130-5) 多项式恢复 `r,s`）；需两条及以上消息/已知关系/AD；验证伪造 tag 被目标接受。
- **哈希/MAC**：长度扩展（已知 `H(secret||msg)`、长度、填充规则）；碰撞/MITM（sponge 部分状态、弱压缩）；自定义 hash 状态反转/已知中间态/小空间；CRC 线性/差分、CRC 与加密组合；哈希作为 MAC 的缺陷。
- **自研 SPN/分组**：非置换 S 盒/碰撞、弱密钥调度、部分轮密钥、差分/线性、积分、已知中间态/密钥恢复；用已知向量验证模型。
- **Oracle 工程**：区分错误类型、限流/重试、请求预算、编码/padding 边界；padding oracle 逐字节/逐块；先小样本确认 oracle 真提供信息。

## 3. 验证与边界

- 验证：恢复明文/密钥/tag/伪造密文使目标解密/接受或触发目标行为；用独立加密/验证确认；记录 nonce/IV/明文/tag、请求数/成功率；flag 与中间数据分开。
- 常见失败：padding/编码/长度字段错；CBC 块边界/IV 位置错；GCM 多项式/字节序/AD/截断 tag 错；ChaCha 多项式/常数/字节序错；哈希填充/长度扩展基础长度错；自研模式轮数/密钥调度误判；oracle 有速率/随机错误被当确定信号。
- **边界**：安全模式（随机 IV/nonce、AEAD 正确使用、认证加密）不可直接破；padding oracle 需可区分错误与预算；nonce 重用/实现缺陷才是入口；自研密码需验证模型；不要对真实服务无授权刷 oracle/DoS。
- 工具：Python（pycryptodome/cryptography/ecdsa）、Sage（GF 多项式）、hashpumpy、自写；Sage/sympy/库可用性按环境；不保留题名/flag/地址。

## 4. 检查清单

- [ ] 已识别模式/填充/IV/nonce/密钥派生/哈希/MAC/自研结构及 oracle 可区分性。
- [ ] 已选 ECB/CBC/CTR/GCM/ChaCha/长度扩展/碰撞/CRC/自研路径，并在小例验证。
- [ ] 已用独立加密/目标接受证明明文/密钥/伪造 tag/flag；记录请求预算与成功率。
- [ ] 已做安全使用/随机 nonce/认证等负对照与边界；未盲刷 oracle/DoS。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **RSA/分组 oracle**：Bleichenbacher PKCS#1 v1.5、Manger OAEP/timing、Rabin LSB、AES-CBC/CFB/OFB 错误 oracle、Unicode/解码错误侧信道、padding oracle→CBC bitflip 命令注入；与 [rsa-attacks.md](rsa-attacks.md) 配合。
- **模式/MAC**：ECB byte-at-a-time/cut-and-paste/图像图案、CBC IV 伪造/块截断/已知明文/CBC-MAC vs OFB-MAC、CTR 常量计数器/位翻转、AES-CFB 静态 IV/时间种子 IV、自定义 MAC/XOR 块抵消、HMAC-CRC 线性、SHA-256 XOR 聚合哈希、PBKDF2 预哈希绕过。
- **哈希/自研**：Blum-Goldwasser 位扩展、哈希时间反转/周期检测、OFB 可逆 RNG 反向、弱 KDF 公钥哈希 XOR、SHA-1 chosen-prefix/PDF、MD5 多碰撞、GHASH 素模恢复、SPN 部分密钥/S 盒/square/零化 oracle、AES-CBC 时间/矩阵泄漏、ChaCha 故障 ARX、partitioning oracle/key-committing AEAD、Trivium/Grain cube。
- **完整性**：CRC 线性/碰撞、自定义哈希中间态、sponge MITM、长度扩展与 UTF-8 高位绕过；证据需目标接受。
