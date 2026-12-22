# 编码、格式与媒体还原

用于编码/多层变换、IEEE754/UTF-16/BCD、Gray code、HDL/二进制树/RTF/SMS PDU、QR/音频/媒体等杂项题：先识别候选变换与顺序，再用已知输入验证。RF/SDR 见 [rf-sdr-and-tooling.md](rf-sdr-and-tooling.md)；pyjail/bashjail 见 [python-bash-jails.md](python-bash-jails.md)；pcap 流量交 traffic-analysis。

> 说明：由仓库 legacy `ctf-misc/encodings.md`、`encodings-advanced.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。

## 1. 常用编码与媒体

- **文本/二进制编码**：Base64（`A-Za-z0-9+/=`，可 URL-safe/无填充）、Base32（`A-Z2-7=`）、Hex、Base58/85、ASCII85、URL/HTML/Unicode 转义、ROT/Atbash、Morse、UUencode；先识别字符集/长度/填充，再按层逆序解码，记录每层中间产物与字节数。
- **数值/位布局**：IEEE754 float32/float64 藏字节（`struct` 打包/拆包，注意大小端与精度）；UTF-16 LE/BE 端序反转；BCD（每半字节十进制→字符串）；Gray code（循环序列/旋转偏移/位宽）；整数/浮点/定点/位域/有符号；字节序/位序。
- **专用格式**：QR/条码（纠错/掩码/分块/损坏重组）、音频（DTMF/频谱/摩尔斯/波形/字节）、图片（LSB/调色板/EXIF/尾随数据/拼接/通道）、ZIP/压缩包/Office/PDF 容器、SMS PDU（十六进制、分段序号、UDH/拼接、7-bit/16-bit 编码）、RTF 自定义 tag、Verilog/HDL 逻辑（转 Python/真值表/时序）、二进制树/key 编码、多图层/多文件。
- **多层/非标准**：自动识别工具只作候选；按“可打印性/长度/校验/文件头/结构”逐层验证；同一字节串可能有多种解释，保留多解。
- **工具**：CyberChef CLI（见 [rf-sdr-and-tooling.md](rf-sdr-and-tooling.md)）、Python `struct`/`base64`/`codecs`/PIL/`zbar`/`qrcode`/音频库；按环境选择；确定性变换可直接 CLI/脚本。

## 2. 方法

1. 先看原始材料的字节/文件类型/熵/字符串/魔数/长度；不要直接套 Base64。
2. 枚举候选编码/变换（字符集、填充、长度、头部/尾部），用已知片段/校验/目标格式验证；小样例脚本化，记录顺序。
3. 媒体题先分离层（容器/压缩/像素/音频/二维码/元数据），再做统计/频谱/纠错/分块；损坏数据先修复结构/校验/纠错。
4. 专用格式：先读规范和字段/位宽/端序/校验（Gray/Verilog/SMS PDU/RTF/二进制树），写解析器并验证已知样本；注意分段/排序/拼接/旋转/填充。
5. 验证：最终输出满足格式/校验/可读/目标接受；记录每层变换、参数、中间值；负对照/多解枚举。

## 3. 失败边界与检查

- 常见失败：编码字符集/填充/大小写/URL-safe 误判；层顺序错；字节序/位序/有符号/浮点精度；UTF-16 BOM/代理对；BCD 符号半字节；Gray 序列方向/旋转偏移；QR 纠错/掩码/分块；SMS PDU 分段号/UDH/编码；HDL 时序/复位；RTF 组/转义；二进制树遍历序。
- 边界：有损压缩/加密/强纠错/未知自定义格式不能仅靠“识别”解；需要格式/密钥/结构线索；工具可能误识别；不要暴力遍历不可行空间。
- 仅处理题面材料；不扫描无关主机/隐私；不保留题名/flag/地址；媒体/容器解析注意资源上限。

## 4. 检查清单

- [ ] 已做字节/文件类型/熵/结构初筛，列出候选编码/层与顺序。
- [ ] 已对每层用小样本/已知片段验证并记录中间产物；媒体/专用格式按规范解析。
- [ ] 已处理端序/位宽/校验/分段/旋转/压缩/纠错等边界并枚举多解。
- [ ] 最终输出按格式/目标验证；未把自动识别/单层解码当最终结果。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **文本/网络编码**：URL/ROT/Caesar 暴力、多阶段 URL 编码链、ROT/Base/Hex 组合；UTF-9/TOPKEK/base65536（CJK 二进制）等非标准编码。
- **QR/条码/音频**：QR 结构/finder/纠错/损坏修复/分块重组/索引目录、hex sudoku+QR、非ogram→QR、DTMF 多击键、音符间隔隐写、像素颜色/二进制网格、MaxiCode、音频/图片尾随/通道。
- **格式/语言**：Verilog/HDL 逻辑、Gray code 循环、二进制树 key、RTF 自定义 tag、SMS PDU（UDH/分段/7-bit/16-bit）、Whitespace/自定义 Brainfuck/多语言 esolang、Ruby unpack 下读类旧 CVE；先小样本验证再批量。
- **媒体/工具**：QR/条码解码、PIL/音频/`zbar`/`qrcode`、CyberChef CLI；有损/加密/强纠错需结构/密钥。
