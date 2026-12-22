# Skill 重量清单（2026-12-22，Wave B 后）

本文件汇总当前仓库的 skill 资料总重量、可注入/不可注入分布、单题典型加载重量与容量边界。统计基于 `method-index.json`（`catalog_hash = cf4aa106188d2792b124f7908b19fd64323f7fa5b7251db89db70d699aab743a`）与 `skills/` 目录实际文件；字节数按 UTF-8 文件大小，**不是 tokenizer token 数**。目录/版本变化后以重新统计为准。

## 1. 总量

| 维度 | 数量 | 字节 | 约 |
|---|---:|---:|---:|
| Skill 目录 | 18 个 | — | — |
| `skills/` 全部文件 | 480 | 5,305,692 | **5.06 MiB** |
| `skills/` Markdown（技能/方法/案例） | 309 | 3,264,321 | **3.11 MiB** |
| ├ 方法卡（methods） | 283 | 2,929,821 | 2.79 MiB |
| │ ├ **可注入方法卡（injectable）** | **218** | **1,594,538** | **1.52 MiB** |
| │ └ root 旧卡（non-injectable，仅案例/发现） | 65 | 1,335,283 | 1.27 MiB |
| ├ 技能入口 SKILL.md（skill entries） | 18 | 128,933 | 125.9 KiB |
| └ 案例库（case libraries，不进 method_lookup） | 8 | 205,567 | 200.8 KiB |
| `skills/` 非 Markdown 文件（脚本/工具/资源） | 171 | 2,041,371 | 1.95 MiB |
| `method-index.json`（含全文，供检索/回执） | 1 | 3,219,504 | 3.07 MiB |
| `knowledge-catalog.json`（方法检索元数据） | 1 | 101,909 | 99.5 KiB |
| `install-manifest.json` 文件条目 | 466 | — | — |
| 仓库 tracked 文件合计（含文档/工具/测试/技能与 Wave B 新文件/本清单） | 674 | 12,431,730 | **11.86 MiB** |

- 方法卡中 **218/283（77.0%）可注入**；root 旧卡 65 张保持不可注入（22 张 `ctf-web`、19 张 `ctf-crypto`、14 张 `ctf-misc`、10 张 `ghidra-core`），不进入 `skill_plan`。
- canonical sidecar 覆盖 **28 张**（B1–B4 16 张 + Wave A 6 张 + Wave B 6 张）；其余 255 张为 legacy 推断元数据。
- `method-index.json` 与 Markdown 全文有重复（检索/回执需要），但**只有被选中的 SKILL + required refs + `skill_plan` 卡片会加载给 Solver**，不是整个 library 注入。

## 2. 按 skill 分布

| Skill | injectable | injectable KB | root | root KB | 方法合计 KB | skill 全部文件 KB |
|---|---:|---:|---:|---:|---:|---:|
| `pwn-exploit` | 66 | 716.2 | 0 | 0.0 | 716.2 | 1032.6 |
| `ctf-web` | 43 | 303.8 | 22 | 440.3 | 744.1 | 798.8 |
| `ctf-crypto` | 9 | 43.0 | 19 | 570.4 | 613.4 | 632.8 |
| `ctf-misc` | 6 | 25.8 | 14 | 248.1 | 273.9 | 277.8 |
| `ghidra-static` | 20 | 104.9 | 0 | 0.0 | 104.9 | 157.1 |
| `ghidra-core` | 8 | 42.0 | 10 | 45.2 | 87.2 | 1205.7 |
| `re-dynamic` | 16 | 83.0 | 0 | 0.0 | 83.0 | 555.9 |
| `re-triage` | 13 | 70.1 | 0 | 0.0 | 70.1 | 93.0 |
| `analysis-orchestration` | 8 | 52.1 | 0 | 0.0 | 52.1 | 63.5 |
| `vuln-audit` | 3 | 26.7 | 0 | 0.0 | 26.7 | 29.5 |
| `analysis-memory` | 4 | 21.5 | 0 | 0.0 | 21.5 | 29.1 |
| `traffic-analysis` | 6 | 22.1 | 0 | 0.0 | 22.1 | 108.2 |
| `android-re` | 4 | 15.8 | 0 | 0.0 | 15.8 | 106.6 |
| `analysis-session` | 4 | 13.3 | 0 | 0.0 | 13.3 | 24.6 |
| `ctf-attack-chain` | 6 | 12.1 | 0 | 0.0 | 12.1 | 15.0 |
| `re-unpack` | 2 | 4.7 | 0 | 0.0 | 4.7 | 27.3 |
| `ctf-supervisor` | 0 | 0.0 | 0 | 0.0 | 0.0 | 17.4 |
| `ctf-mode` | 0 | 0.0 | 0 | 0.0 | 0.0 | 6.3 |
| **合计** | **218** | **1,594.5** | **65** | **1,335.3** | **2,929.8** | **5,305.7** |

说明：`ghidra-core`、`re-dynamic`、`pwn-exploit` 的“全部文件”包含较大脚本/资源（非 Markdown），所以与 Markdown 重量差异大；`ctf-web` 的 root 旧卡 440.3 KB 均为不可注入案例/来源，不自动加载。`ctf-web/SKILL.md` 已含 Wave A/B 路由（约 13.0 KB）。

## 3. Web 能力增长（B1–B4 + Wave A/B）

| 批次 | 新 injectable | 新增字节 | 约 KB | 内容 |
|---|---:|---:|---:|---|
| B1 | 4 | 68,544 | 66.9 | auth/access、JWT/JWE、OAuth/SAML/CORS、SQL/NoSQL |
| B2 | 4 | 29,998 | 29.3 | SSTI、XXE、LFI/路径穿越、GraphQL |
| B3 | 4 | 27,318 | 26.7 | 客户端 XSS/CSP、缓存/走私、Java/Python/.NET 反序列化、Node 原型链 |
| B4 | 4 | 25,530 | 24.9 | 语言代码执行、多阶段链、CVE 模式、Web3 |
| Wave A | 6 | 51,731 | 50.5 | HTTP desync/HTTP2-3、XS-Leaks、框架缓存链、ORM leaks、error-based SSTI、解析器/Unicode |
| Wave B | 6 | 53,723 | 52.5 | OAuth/SAML 高级、single-packet 竞态、账号接管/业务逻辑、.NET/SOAP、DB 协议/JDBC/Cypher、客户端签名/WebAuthn |
| **合计** | **28** | **228,687** | **223.3** | 全部 E1/source-derived，待本地/实战验证 |

- `ctf-web` 现为 **43 injectable（303.8 KB）+ 22 root（440.3 KB）**；新增 28 张卡已超过原 15 张 injectable 的总量；root 尚未清理（仍 22 张、440 KB）。
- 新增 28 张卡平均 **8.17 KB/张**；最大的新卡约 10.6 KB（SQLi/auth），最小约 6.0 KB（Node 原型链/Web3）。

## 4. 单题典型加载重量（与 128/256 KiB 上限对比）

容量上限：specialist required-skill bundle 默认 **128 KiB（131,072 B）**；CTF total bundle 默认 **256 KiB（262,144 B）**。按当前文件大小：

| 场景 | 组成 | 字节 | 约 | 占 128 KiB |
|---|---|---:|---:|---:|
| **Web 典型** | `ctf-web/SKILL.md` 12,999 + required `core-observations` 2,057 + 2 张最大 Web injectable 卡 21,053 | 36,109 | 35.3 KiB | 27.5% |
| Web 1 张典型卡 | SKILL + core + 1 张平均约 7.3 KB | ~22.4 KB | 21.8 KiB | 17.1% |
| **Pwn 典型（大卡）** | `pwn-exploit/SKILL.md` 18,346 + required `core-preconditions` 3,204 + 2 张最大 Pwn 卡 68,298 | 89,848 | 87.7 KiB | 68.5% |
| Pwn 3 张最大卡 | 上述 + 第三大卡 33,258 | 123,106 | 120.2 KiB | 93.9% |
| Pwn 4 张最大卡 | > 128 KiB | ~156 KB | — | 超 specialist 上限，需拆分/换小卡或走 total/多阶段 |
| 全 `ctf-web` injectable | 43 卡 | 303.8 KB | 296.7 KiB | 超过 128/256 KiB（按任务选卡，不整域注入） |
| 全库 injectable | 218 卡 | 1.52 MiB | 1557 KiB | 不整库注入；按 `skill_plan` 选 1–3 张 |

> 结论：**典型单题加载仍很轻（Web 约 22–36 KB；Pwn 两张大卡约 90 KB）**；主要重量来自**全库资料/索引**（5.06 MiB 文件），不是单次 Solver 上下文。真正需要注意的上限是 **Pwn 3 张 30KB+ 大卡会逼近 128 KiB**；Web 新卡目前单卡 ≤10.6 KB，2 张 + SKILL + core 仅约 36 KB，离上限很远。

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

- 上述“重量”是**仓库文件字节**；`method-index.json` 保留全文（3.07 MiB）用于检索/哈希/回执，不直接发给 Solver；`knowledge-catalog.json` 只保留标题/信号/别名/边界元数据（99.5 KiB）。
- 实际 Solver 注入 = `ctf-supervisor` 选择的技能 SKILL + `skill-materials.json` 自动 required refs + `skill_plan` 批准的最新 lookup injectable refs；**root 旧卡、case libraries、未选中的方法卡不会注入**。
- 每个新卡带版本/适用性边界；统计不含私有 sidecar/source ledger（仓库外）与测试/文档。仓库 tracked 总量随文档/测试略增。
- 复核：在 Wave C 验证、新卡合并/退役或容量上限调整后重新统计本表。
