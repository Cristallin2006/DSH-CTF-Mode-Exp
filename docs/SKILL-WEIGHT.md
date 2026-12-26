# Skill 重量清单（2026-12-26，状态分片架构升级 + Supervisor 瘦身后）

本文件汇总当前仓库的 skill 资料总重量、可注入/不可注入分布、单题典型加载重量与容量边界（2026-12-26：按任务 SQLite 分片、路由持久化/热重载、`ctf-supervisor` 瘦身后）。统计基于 `method-index.json`（`catalog_hash = a55e46badfead4e60890582a36736e7214f01b4a39ee6bb18a93472d77e9d339`）与 `skills/` 目录实际文件；字节数按 UTF-8 文件大小，**不是 tokenizer token 数**。目录/版本变化后以重新统计为准。

## 1. 总量

| 维度 | 数量 | 字节 | 约 |
|---|---:|---:|---:|
| Skill 目录 | 18 个 | — | — |
| `skills/` 全部文件（tracked/可安装，清理生成缓存后） | 497 | 5,236,607 | **4.99 MiB** |
| `skills/` Markdown（技能/方法/案例） | 341 | 3,563,728 | **3.40 MiB** |
| ├ 方法卡（methods） | 315 | 3,222,748 | 3.07 MiB |
| │ ├ **可注入方法卡（injectable）** | **250** | **1,887,465** | **1.80 MiB** |
| │ └ root 旧卡（non-injectable，仅案例/发现） | 65 | 1,335,283 | 1.27 MiB |
| ├ 技能入口 SKILL.md（skill entries） | 18 | 135,413 | 132.2 KiB |
| └ 案例库（case libraries，不进 method_lookup） | 8 | 205,567 | 200.8 KiB |
| `skills/` 非 Markdown 文件（脚本/工具/资源） | 156 | 1,672,879 | 1.60 MiB |
| `method-index.json`（含全文，供检索/回执；内容确定性，无生成时间戳） | 1 | 3,555,261 | 3.39 MiB |
| `knowledge-catalog.json`（方法检索元数据；127 条，其中 70 条带 evidence/scope/verification/review：E2 12 / E1 58） | 1 | 192,976 | 188.5 KiB |
| `install-manifest.json` 文件条目 | 520 | — | — |
| 仓库 tracked 文件合计（含文档/工具/测试/技能；统计时点约值） | 约 751 | 约 13.9 MB | **约 13.2 MiB** |

- 方法卡中 **250/315（79.4%）可注入**；root 旧卡 65 张保持不可注入（22 张 `ctf-web`、19 张 `ctf-crypto`、14 张 `ctf-misc`、10 张 `ghidra-core` vendor 文档），不进入 `skill_plan`；root 均为有意保留的深度模板/索引/vendor 文档（见 [CONVERSION-CLOSURE.md](CONVERSION-CLOSURE.md)）。
- canonical sidecar 覆盖 **70 张**（截至 2026-12-25，新增 `web-signed-cookie-kdf-recovery` 等）；其余 **245 张**为 legacy 推断元数据（未补 sidecar）。知识库 catalog 共 **127 张**（70 张带 evidence/scope/verification/review/status 投影：E2 12 / E1 58）；正式 eval **136 正例 / 118 负例（118 唯一 expect，0 FP）**；其中 2026-12-25 新增正例检索 signed-cookie KDF 卡、负例区分 JWT/普通认证。
- `method-index.json` 与 Markdown 全文有重复（检索/回执需要），但**只有被选中的 SKILL + required refs + `skill_plan` 卡片会加载给 Solver**，不是整个 library 注入。

## 2. 按 skill 分布

| Skill | injectable | injectable KB | root | root KB | 方法合计 KB | skill 全部文件 KB |
|---|---:|---:|---:|---:|---:|---:|
| `pwn-exploit` | 67 | 728.2 | 0 | 0.0 | 728.2 | 1028.5 |
| `ctf-web` | 56 | 442.2 | 22 | 440.3 | 882.5 | 947.2 |
| `ctf-crypto` | 16 | 79.4 | 19 | 570.4 | 649.8 | 670.0 |
| `ctf-misc` | 11 | 49.5 | 14 | 248.1 | 297.6 | 302.0 |
| `ghidra-static` | 20 | 106.2 | 0 | 0.0 | 106.2 | 158.4 |
| `ghidra-core` | 8 | 43.9 | 10 | 45.2 | 89.1 | 1078.8 |
| `re-dynamic` | 20 | 123.0 | 0 | 0.0 | 123.0 | 378.9 |
| `re-triage` | 15 | 99.1 | 0 | 0.0 | 99.1 | 122.6 |
| `analysis-orchestration` | 8 | 52.1 | 0 | 0.0 | 52.1 | 63.5 |
| `vuln-audit` | 3 | 26.7 | 0 | 0.0 | 26.7 | 29.5 |
| `analysis-memory` | 4 | 22.2 | 0 | 0.0 | 22.2 | 29.8 |
| `traffic-analysis` | 6 | 22.8 | 0 | 0.0 | 22.8 | 109.0 |
| `android-re` | 4 | 16.7 | 0 | 0.0 | 16.7 | 107.5 |
| `analysis-session` | 4 | 13.3 | 0 | 0.0 | 13.3 | 24.6 |
| `ctf-attack-chain` | 6 | 12.1 | 0 | 0.0 | 12.1 | 15.0 |
| `re-unpack` | 2 | 5.8 | 0 | 0.0 | 5.8 | 28.4 |
| `ctf-supervisor` | 0 | 0.0 | 0 | 0.0 | 0.0 | 12.3 |
| `ctf-mode` | 0 | 0.0 | 0 | 0.0 | 0.0 | 7.9 |
| **合计** | **250** | **1,843.2** | **65** | **1,304.0** | **3,147.2** | **5,113.9** |

说明：统计口径为 **tracked/可安装文件**；本次复核发现此前 `skills/` 全文件统计把忽略的 `__pycache__`（约 0.36 MiB）也计入，已清理生成缓存并修正为当前值（此前写的 5.15/5.09 MiB 应作废）。`ghidra-core`、`re-dynamic`、`pwn-exploit` 的“全部文件”包含较大脚本/资源（非 Markdown），所以与 Markdown 重量差异大；`ctf-web` 的 root 旧卡 440.3 KB 均为不可注入案例/来源，不自动加载。逆向方向技术方法卡约 69 张/386.2 KB（全部 injectable），另有 10 张 ghidra-rpc vendor 文档在 root；详见 [REVERSE-CAPABILITY-GAP.md](REVERSE-CAPABILITY-GAP.md)。`ctf-web/SKILL.md` 现约 17.8 KB（新增 KDF/签名 Cookie 决策入口）。

## 3. Web 能力增长（B1–B4 + Wave A/B）

| 批次 | 新 injectable | 新增字节 | 约 KB | 内容 |
|---|---:|---:|---:|---|
| B1 | 4 | 68,544 | 66.9 | auth/access、JWT/JWE、OAuth/SAML/CORS、SQL/NoSQL |
| B2 | 4 | 29,998 | 29.3 | SSTI、XXE、LFI/路径穿越、GraphQL |
| B3 | 4 | 27,318 | 26.7 | 客户端 XSS/CSP、缓存/走私、Java/Python/.NET 反序列化、Node 原型链 |
| B4 | 4 | 25,530 | 24.9 | 语言代码执行、多阶段链、CVE 模式、Web3 |
| Wave A | 6 | 51,731 | 50.5 | HTTP desync/HTTP2-3、XS-Leaks、框架缓存链、ORM leaks、error-based SSTI、解析器/Unicode |
| Wave B | 6 | 53,723 | 52.5 | OAuth/SAML 高级、single-packet 竞态、账号接管/业务逻辑、.NET/SOAP、DB 协议/JDBC/Cypher、客户端签名/WebAuthn |
| Wave C | 4 | 33,444 | 32.7 | WebSocket/SSE、云 SSRF/内网链、依赖混淆/CI 供应链、浏览器扩展逆向 |
| GCTF 2025 复盘 | 7 | 56,753 | 55.4 | 本地隔离、类污染+Perl 符号表、JS safe/DevTools、XSSI/file、SCF salt 竞态、charset XSS、Java 自定义 readObject；三张短板卡已补资料/版本/工具链 |
| QWB 2026 Web 审计 | 1 | 15,423 | 15.1 | 诱饵/假旗/真值识别跨题卡；10 张既有 Web 卡补绕过/诱饵具体形态 |
| **Wave A–C 小计** | **32** | **262,131** | **256.0** | 全部 E1/source-derived |
| **Web 新增合计** | **41** | **344,120** | **336.0** | B1–C 32 + GCTF 7 + QWB 2026 诱饵/真值 1 + 2026-12-25 KDF 复盘 1；JS Safe/MYTHOS/Lost/KDF 离线有本地验证，其余 E1 |
| **2026-12-24 高难会话蒸馏** | **3** | **26,318** | **25.7** | Pwn Huffman stale 表 9.4 KB + Game Boy/SM83 8.7 KB + 状态派生加密 flag 8.2 KB（Pwn/Rev，不计入 Web 合计）；均对应已有本地 run |
| **2026-12-25 KDF 复盘** | **1** | **9,813** | **9.6** | 公开 KDF 参数 + 自定义签名 Cookie 离线密钥恢复（E2/本地离线/version-bound；无题名/WP/flag/key/地址）；详见 [SIGNED-COOKIE-KDF-POSTMORTEM-2026-12-25.md](SIGNED-COOKIE-KDF-POSTMORTEM-2026-12-25.md) |

- `ctf-web` 现为 **56 injectable（442.2 KB）+ 22 root（440.3 KB）**；`pwn-exploit` 67 injectable（728.2 KB）；`re-dynamic` 20 injectable（123.0 KB）；`re-triage` 15 injectable（99.1 KB，NES/Unity 已扩写）；`ghidra-core` 8 injectable（43.9 KB，含 2 张已扩写入口卡）；`ctf-crypto` 16 injectable（79.4 KB）+ 19 root（570.4 KB）；`ctf-misc` 11 injectable（49.5 KB）+ 14 root（248.1 KB）。
- 转化收尾新增 crypto/misc 共 **12 张 / 61,569 B（约 60.1 KB）**（含复核补遗）；加上 Web B1–C 的 32 张，本阶段共新增 **44 张 injectable 卡**（Web 32 + crypto/misc 12）；license 失败复盘再新增 **2 张 / 19,837 B（约 19.4 KB）**；GCTF 2025 Web 复盘再新增 **7 张 / 48,436 B**；QWB 2026 Web WP 二次审计新增 **1 张 / 15,423 B**；2026-12-25 KDF 复盘新增 **1 张 / 9,813 B**；累计新增 **55 张 injectable**。
- 2026-12-24 Step 1 新增 Pwn/Rev 3 张（26,318 B）：均为本地 run 蒸馏，非 Web；Pwn 1 张、re-dynamic 2 张。
- 新增 40 张 Web 卡平均 **8.36 KB/张**（334,307 B / 40）；GCTF 7 张平均 8.11 KB；最大的新卡为诱饵/真值卡 15.4 KB，其次约 13.3 KB（多阶段链），最小约 5.8 KB（原始 Java readObject 卡；资料补强后 8.1 KB）。

## 4. 单题典型加载重量（与 128/256 KiB 上限对比）

容量上限：specialist required-skill bundle 默认 **128 KiB（131,072 B）**；CTF total bundle 默认 **256 KiB（262,144 B）**。按当前文件大小：

| 场景 | 组成 | 字节 | 约 | 占 128 KiB |
|---|---|---:|---:|---:|
| **Web 典型** | `ctf-web/SKILL.md` 17,836 + required `core-observations` 2,057 + 2 张最大 Web injectable 卡 29,052 | 48,945 | 47.8 KiB | 37.4% |
| Web 1 张典型卡 | SKILL + core + 1 张平均约 7.9 KB | ~27.4 KB | 26.8 KiB | 21.0% |
| **Pwn 典型（大卡）** | `pwn-exploit/SKILL.md` 18,346 + required `core-preconditions` 3,204 + 2 张最大 Pwn 卡 68,298 | 89,848 | 87.7 KiB | 68.5% |
| Pwn 3 张最大卡 | 上述 + 第三大卡 33,258 | 123,106 | 120.2 KiB | 93.9% |
| Pwn 4 张最大卡 | > 128 KiB | ~156 KB | — | 超 specialist 上限，需拆分/换小卡或走 total/多阶段 |
| 全 `ctf-web` injectable | 56 卡 | 442.2 KB | 442.2 KiB | 超过 128/256 KiB（按任务选卡，不整域注入） |
| 全库 injectable | 250 卡 | 1.80 MiB | 1843 KiB | 不整库注入；按 `skill_plan` 选 1–3 张 |

> 结论：**典型单题加载仍很轻（Web 约 27–47 KB；Pwn 两张大卡约 90 KB）**；主要重量来自**全库资料/索引**（5.01 MiB 文件），不是单次 Solver 上下文。真正需要注意的上限是 **Pwn 3 张 30KB+ 大卡会逼近 128 KiB**；Web 新卡目前单卡 ≤15.4 KB（诱饵/真值卡；GCTF 7 张最大 10.1 KB；KDF 卡 9.6 KB），2 张 + SKILL + core 约 48 KB，离上限仍有空间。

## 5. 最大的 injectable 卡（Top 15）

| 卡片 | 字节 | 约 KB |
|---|---:|---:|
| `pwn-exploit/references/format-string` | 34,441 | 33.6 |
| `pwn-exploit/references/kernel` | 33,857 | 33.1 |
| `pwn-exploit/references/rop-advanced` | 33,258 | 32.5 |
| `pwn-exploit/references/heap-techniques` | 32,900 | 32.1 |
| `pwn-exploit/references/rop-and-shellcode` | 30,449 | 29.7 |
| `pwn-exploit/references/overflow-basics` | 27,048 | 26.4 |
| `ghidra-static/references/ctf-patterns` | 26,769 | 26.1 |
| `pwn-exploit/references/kernel-bypass` | 20,752 | 20.3 |
| `pwn-exploit/references/heap-techniques-2` | 20,469 | 20.0 |
| `pwn-exploit/references/kernel-techniques` | 19,762 | 19.3 |
| `vuln-audit/references/vuln-patterns` | 16,446 | 16.1 |
| `pwn-exploit/references/sandbox-escape` | 15,655 | 15.3 |
| `pwn-exploit/references/heap-fsop` | 15,421 | 15.1 |
| `pwn-exploit/references/advanced` | 14,851 | 14.5 |
| `pwn-exploit/references/windows-kernel-driver` | 13,839 | 13.5 |

## 6. 统计口径与注意

- 上述“重量”是**仓库文件字节**；`method-index.json` 保留全文（3.39 MiB）用于检索/哈希/回执，不直接发给 Solver；`knowledge-catalog.json` 只保留标题/信号/别名/边界元数据（188.5 KiB）。
- 实际 Solver 注入 = `ctf-supervisor` 选择的技能 SKILL + `skill-materials.json` 自动 required refs + `skill_plan` 批准的最新 lookup injectable refs；**root 旧卡、case libraries、未选中的方法卡不会注入**。
- 每个新卡带版本/适用性边界；统计不含私有 sidecar/source ledger（仓库外）与测试/文档。仓库 tracked 总量随文档/测试略增。
- 复核：在验证、新卡合并/退役或容量上限调整后重新统计本表。

## 7. 与开源 skill/知识库规模对比（2026-12-22 抓取）

统计口径：GitHub 仓库工作树 blob 字节（不含 `.git` 历史；仓库 `size` API 含历史/对象，可能更大）；课程/题库存放图片、实验二进制、challenge 文件，故“全部文件”和“Markdown 文本”差异很大。我们的对应值：仓库文件约 751 个/13.2 MiB（统计时点），`skills/` 约 4.99 MiB（tracked/可安装，已清缓存），Markdown 3.40 MiB。

| 项目 | 类型/许可 | 工作树 | Markdown | 说明 |
|---|---|---:|---:|---|
| [HackTricks](https://github.com/HackTricks-wiki/hacktricks) | 通用知识库；站点 CC BY-NC 4.0 | 173.6 MB（2,200 files） | 18.2 MB（1,158 md） | 大量图片/资产；非 skill 注入包，按页按需读 |
| [google/google-ctf](https://github.com/google/google-ctf) | 赛题源码；Apache-2.0 | 3.28 GB（46,906 files） | 54.3 MB（750 md） | challenge/附件/构建资产；不是方法论库 |
| [CTF Wiki](https://github.com/ctf-wiki/ctf-wiki) | CTF 知识库；CC BY-NC-SA 4.0 | 152.1 MB（1,962 files） | 6.28 MB（776 md） | 图片/构建资产为主 |
| [The Hacker Recipes](https://github.com/The-Hacker-Recipes/The-Hacker-Recipes) | 攻防指南；GPL-3.0 | 36.4 MB（474 files） | 1.24 MB（282 md） | 其他为文档站/资产 |
| [PayloadsAllTheThings](https://github.com/swisskyrepo/PayloadsAllTheThings) | Payload 参考；MIT | 13.0 MB（454 files） | 1.11 MB（144 md） | payload 文件/字典为主 |
| [Armour Infosec Web Course](https://github.com/armourinfosec/Offensive-Web-Application-Security) | Web 课程+实验；CC BY 4.0 | 9.51 MB（503 files） | 8.15 MB（492 md） | 491 笔记/36 实验，Web 专用深库 |
| **本仓库（DSH-CTF-Mode-Exp）** | CTF skill 库；MIT | **约 13.2 MiB tracked / skills 4.99 MiB** | **3.40 MiB（341 md）** | 315 方法卡（250 injectable）+ 8 案例库 + 知识库 127 条（E2 12 / E1 58）+ 工具/测试/文档 |
| [ljagiello/ctf-skills](https://github.com/ljagiello/ctf-skills) | Agent Skills；MIT | 5.34 MB（306 files） | 3.75 MB（202 md） | 我们 root Web 语料的上游；9 类 CTF skill |
| [NoorQureshi/security-skills](https://github.com/NoorQureshi/security-skills) | Agent Skills；MIT | 2.67 MB（334 files） | 1.09 MB（293 md） | 206 skills/23 域；Web 64 文件/197 KB |

**Web 方向对比**：本仓库 `ctf-web` 全部文件 **947.2 KB**（56 injectable 442.2 KB + 22 root 440.3 KB + SKILL/工具）；`ljagiello/ctf-skills` 的 `ctf-web` **577.6 KB**（25 files，含同源 root 语料）；`NoorQureshi` 的 `skills/web/` **197.1 KB**（64 文件/46 skills）；Armour Web 课程 **9.51 MB**（8.15 MB md）——是课程/实验体量，不是 skill 注入包。

**结论**：
- 在 **agent skill 格式** 项目里，我们不是“太轻”：方法卡数量/字节已大于 `ctf-skills`、`NoorQureshi/security-skills`（Web 方向约 1.4× / 4×），并加入了 `Armour`/`PortSwigger` 等外部蒸馏与版本管理；但远小于 HackTricks/PAT/ctf-wiki 这类**原始知识库/资产库**（它们也不是整库注入 prompt）。
- “上百 MB 的 super skill”通常是**整个仓库/知识库/工具/资产/题库**（含图片、二进制、字典、challenges）或**按需文件读取/RAG**；100 MB 纯文本约数千万 token，无法单次注入任何常规模型上下文。规模应看**可检索覆盖 + 可注入方法质量 + 实战验证**，不是单次 prompt 字节数。

## 8. 注入上限还能不能再提高

可以，且当前已经是**环境变量可调**（见 `plugins/analysis-orchestration/limits.mjs`）：

| 限制 | 默认 | 环境变量 | 说明 |
|---|---:|---|---|
| Solver required-skill / CTF specialist bundle | 128 KiB（131,072 B） | `DSH_SKILL_BUNDLE_LIMIT_BYTES` | 主/特化选卡与 required refs 总量 |
| CTF total material bundle | 256 KiB（默认 = 2× specialist） | `DSH_CTF_TOTAL_LIMIT_BYTES` | 整个 CTF 材料包上限 |
| 单文件材料/参考 | 128 KiB | `DSH_SKILL_MATERIAL_FILE_LIMIT_BYTES` | 单张卡/单文件中止阈值 |
| 其余固定上限（不改） | — | — | HTTP body 64 KiB、memory/observer 等独立预算；与 Solver skill 注入无关 |

**如果只调 env，无需改代码**，例如“深题模式”：
```bash
DSH_SKILL_BUNDLE_LIMIT_BYTES=262144      # 256 KiB specialist
DSH_CTF_TOTAL_LIMIT_BYTES=524288         # 512 KiB total
DSH_SKILL_MATERIAL_FILE_LIMIT_BYTES=262144
```
当前典型值：Web 约 39 KiB（占 128 KiB 的 30.8%）；Pwn 两张大卡约 88 KiB（68.5%）；Pwn 三张大卡约 120 KiB（93.9%）。提高到 256 KiB specialist 可容纳约 6–7 张 30KB+ Pwn 大卡，但总量 512 KiB 文本可达 10 万 token 级（中英混排粗估，可能 10–20 万），会明显挤压工具输出/推理上下文，并增加成本/注意力负担。

**建议**：
1. **默认保持 128/256 KiB**，普通 Web 题无需改；这是“方法密度/注意力”的甜点区。
2. 对 Pwn/内核/浏览器/多阶段或确实需要 3–5 张深卡的题，用上述 env 或增加 **按 task 的深度预算**（后续可做成配置/profile 选项）；不要对所有题默认放大。
3. 想达到“百 MB 级”的正确方式不是扩大 prompt 注入，而是**扩大按需知识库**：镜像/引用 Armour、PortSwigger、HackTricks（注意 CC BY-NC）、CTF Wiki（CC BY-NC-SA）、PAT（MIT）等原始资料 + 检索/按需 read；只把精选/验证过的方法卡注入 Solver。我们的 Solver 可按需读文件，注入上限不等于可读资料上限。
4. 真正的规模提升应优先：**增加高难方法卡/转化收尾 → 本地/实战验证 E1→E2 → 版本复核/淘汰旧 root → 扩充私有 WP/案例库**；目标可以是 20–50 MB 级按需语料 + 300–500 张 injectable 卡，而不是把 100 MB 塞进一次 prompt。

> 结论：**上限能提高（env 即可），但当前瓶颈不是 128 KiB 上限，而是“更多验证过的高难卡 + 按需大语料 + 检索质量”。** 如果你希望把默认值改成 256/512 KiB，我可以直接改默认、更新测试与文档并跑回归。
