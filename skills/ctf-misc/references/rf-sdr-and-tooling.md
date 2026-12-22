# RF/SDR、CyberChef 与 CTFd 平台操作

用于 RF/IQ 信号处理题与确定性杂项工具链：IQ 解调/帧识别；CyberChef CLI 快速变换；CTFd 无浏览器 API 操作。编码/媒体见 [encodings-media.md](encodings-media.md)；DNS/Linux 见 [dns-linux-privesc.md](dns-linux-privesc.md)；流量分析见 [traffic-analysis](../../traffic-analysis/SKILL.md)。

> 说明：由仓库 legacy `ctf-misc/rf-sdr.md`、`cyberchef-cheatsheet.md`、`ctfd-navigation.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。CTFd 操作仅限用户授权/明确要求的平台；不扫描/攻击平台；不泄露 token/cookie。

## 1. RF/SDR/IQ

- **输入/格式**：`.iq`/`.cf32`/`.cu8`/`.cs16`/`.wav` 等复数 IQ；采样率/中心频率/带宽/格式（交错 float32/int16/int8）；先读元数据/文件大小/频谱。
- **处理管线**：
  1. 频谱/瀑布/功率谱找占用频带/载波/符号率；
  2. 频移到基带 + 低通滤波/降采样；
  3. 载波/定时恢复（PLL/环路、Gardner 等）、符号判决；
  4. 解映射（ASK/FSK/PSK/QAM；QAM-16 星座/旋转/相位模糊）；
  5. 成帧/同步字/差分/CRC/解扰/解压缩/解码（图片/文本/压缩包/flag）。
- **常见要求**：QAM 阶数/星座图、载波频偏/相偏、定时误差、符号率、帧头/前导/同步、位序/差分编码、加扰/CRC；用已知前导/同步验证参数。
- **工具**：Python/numpy/scipy、GNU Radio（可用时）、inspectrum/Universal Radio Hacker（按环境）；先做 FFT/谱峰，再逐级验证符号/比特/帧；不要在错误频带/符号率上盲目解调。
- **验证**：解调位流/帧/文件/flag；记录采样率/中心频率/符号率/调制/帧格式；负对照（错误参数/无信号/噪声）；仅处理题面信号/授权频率。

## 2. CyberChef CLI

- 用法：本地 `cyberchef`/CLI（按环境）或脚本；确定性变换（Base64/Hex/XOR/ROT/URL/压缩/解析）可快速验证/批量；记录 recipe/输入输出/参数；避免不可逆/有状态 recipe 误用。
- XOR 常见坑：`toggleString`/key 编码/UTF-8/hex/delimiter；根据输入类型选 byte/hex/UTF-8；交叉验证已知明文/长度；复杂/多层仍建议 Python 脚本。
- 限制：版本/操作可用性；不要把 CyberChef 自动 Magic 结果当结论；对编码/加密/二进制结构用 [encodings-media.md](encodings-media.md) 的分层验证。

## 3. CTFd 平台操作（仅授权）

- **识别**：CTFd 响应头/页面/`/api/v1/`（Swagger/JSON）/静态资源；登录页/CSRF；实例/base URL。
- **认证**：优先 API token（先 session 登录获取，再 `Authorization: Token ...`）；或 session cookie（先取 CSRF nonce 再登录）；不要泄露/持久化 token。
- **操作**：列 challenges/详情/附件/提示；下载文件；按题目生成/启动实例（若 API 支持）；提交 flag 并读取结果；注意分页/权限/得分/未解出状态。
- **验证**：按 API 返回/平台状态确认（列表/下载/提交结果）；仅用户明确要求平台操作时；不刷题/不干扰平台/不访问他人数据；遵守平台规则；完成/清理会话。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **RF/SDR**：IQ 格式（cf32/cu8/cs16/wav）、谱峰/带宽/符号率（cyclostationary `fft_x2`）、频移/LPF/降采样、载波/定时 PLL、QAM 星座/旋转/相位模糊、同步字/差分/CRC/解扰/成帧；GNU Radio/inspectrum/URH 按环境。
- **CyberChef**：常用 recipe（Base/Hex/XOR/ROT/URL/压缩/解析）、XOR `toggleString`/key 编码坑、批量/脚本化；复杂链用 Python 复核。
- **CTFd**：检测/API token 或 session+CSRF、挑战/详情/附件下载/实例/提示/提交/计分板/通知/用户团队/完整工作流/Python 客户端/故障排查；仅用户明确要求平台操作；不泄露 token/cookie。
- **验证**：逐级参数/格式/平台返回验证；仅题面/授权范围。

## 4. 边界与检查

- 常见失败：IQ 格式/采样率/中心频率/字节序/交错错；调制/符号率/载波/定时错；位序/差分/扰码/CRC/帧同步错；QAM 相位模糊/旋转；CyberChef key 编码/recipe 顺序；CTFd token/CSRF/分页/权限/实例状态。
- 边界：弱信号/有损/未知调制/加密信号可能需更多信息；CTFd 操作受权限/平台规则；仅授权范围；不保留/传播 token/cookie；不保留题名/flag/地址。
- 检查清单：
  - [ ] RF：已确认 IQ 格式/采样率/谱峰/符号率/调制/帧；逐级验证位/帧/flag。
  - [ ] CyberChef：已明确输入编码/recipe/key 参数并交叉验证；复杂链用脚本。
  - [ ] CTFd：仅授权/用户要求；token/cookie 安全；操作结果由平台返回验证。
  - [ ] 已记录参数/边界/负对照；未越权/未泄露凭据。
