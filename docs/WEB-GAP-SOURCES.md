# Web 短板补强资料清单与差距关闭计划

日期：2026-12-23。依据 [WEB-VALIDATION-GCTF2025.md](WEB-VALIDATION-GCTF2025.md) 的能力评估：中等 Web 已有多条本地解出记录，但三条高档短板缺证据/工具：**客户端进程隔离竞态 + PRNG 预测（Postviewer 类）**、**浏览器 CVE/XSSI + `file://` 本地文件（Sourceless 类）**、**Java 库自定义 `readObject` gadget 与离线构建（Inspector 类）**。本文件只做**资料筛选、许可记录、可复现条件与下一步计划**；不复制 WP/代码/flag，不把公开题解原文写入方法卡。方法和 payload 仍需原创综合与本地验证。

> 许可原则：**MIT/Apache-2.0** 可带声明参考/改编；**GPLv3**（如 CoreNLP）只作本地运行/参考，不搬代码进 MIT 仓库；**无许可证**仓库（`license: null`）与 CC BY-NC/版权博客只作参考或独立重实现，不复制代码/文本。公开 WP/CTFtime 页面仅作来源索引与交叉核对，不进入公共卡。

## 1. 缺口、资料与可用性

### A. 客户端共享安全源 shim、salt/竞态与 PRNG（Postviewer 类）

| 资料 | 用途 | 许可/使用边界 | 可用性 |
|---|---|---|---|
| [Postviewer v5² 官方 WP（Google CTF repo）](https://github.com/google/google-ctf/blob/3aae686bc6fc976304c7d50b9c3b6b6ada3613a7/2025/quals/web-postviewer5/README.md) | SCF shim、salt/origin hash、cached/non-cached、onload/reload 竞态、进程阻塞、PRNG 预测与「烧 salt」流程 | Apache-2.0（题源/WP）；仅机制对照，不抄 payload；卡中不写题名/WP | 可读；官方仓库 commit 固定 |
| [Postviewer v5² 解决方案目录](https://github.com/google/google-ctf/tree/3aae686bc6fc976304c7d50b9c3b6b6ada3613a7/2025/quals/web-postviewer5/solution) | 参考 `crack-random.py` / 浏览器竞态 exploit 的工程结构、验证步骤 | Apache-2.0；仅本地复现参考，不复制代码到公共卡 | 可读；`crack-random.py` 约 8 KB |
| [Beyond Sandbox Domains: Rendering Untrusted Web Content with SafeContentFrame（Google Bug Hunters）](https://bughunters.google.com/blog/beyond-sandbox-domains-rendering-untrusted-web-content-with-safecontentframe) | SCF 设计目标、origin/hash/salt 威胁模型、Postviewer 系列背景 | 公开博客，版权保留；只引用/原创改写 | 页面可访问（抓取超时一次） |
| [HackTricks: Blocking main page to steal postmessage](https://hacktricks.wiki/en/pentesting-web/postmessage-vulnerabilities/blocking-main-page-to-steal-postmessage.html) | 主线程阻塞、postMessage 竞争、进程隔离下的调度 | CC BY-NC 4.0；仅参考 | 可访问 |
| [V8 Math.random（V8 官方博客）](https://v8.dev/blog/math-random) | xorshift128+、53-bit 输出与实现的版本变化 | 公开文档；引用 | 200 |
| [mnk-works/non-csrng](https://github.com/mnk-works/non-csrng) | 现代 V8（13.6）4 个输出→z3 恢复 128-bit 状态；跨 64 项 cache-refill 预测 | 无 license（`null`）；**仅参考/独立重实现**；不抄代码 | commit `af581f6`；README 明确 64 输出 |
| [JorianWoltjer/v8_rand_buster](https://github.com/JorianWoltjer/v8_rand_buster) | `Math.floor(MULTIPLE*Math.random())` 黑盒预测、CLI 与样本处理 | 无 license；仅参考 | commit `cc4b9ff` |
| [PwnFunction/v8-randomness-predictor](https://github.com/PwnFunction/v8-randomness-predictor) | z3 教学与早期 V8 预测；注意 <64 输出/缓存限制 | 无 license；仅参考 | commit `f2f4731` |
| [mkutay/spidermonkey-randomness-predictor](https://github.com/mkutay/spidermonkey-randomness-predictor) | Firefox/SpiderMonkey `Math.random` 预测 | MIT；可带声明参考 | commit `24f797f` |
| [Kalmarunionen KalmarCTF 2025 spukhafte solution](https://github.com/kalmarunionenctf/kalmarctf/tree/main/2025/web/spukhafte/solution) | 可生成任意数量输出、处理 cache-refill 的 V8 预测实现 | 仓库无 license；**仅参考** | 可访问（`solve.py`、`send_payload.py`） |
| [Chrome for Testing](https://googlechromelabs.github.io/chrome-for-testing/) | 固定匹配的 Chrome/V8 版本，避免本地 Chrome 153 与原题环境 V8 差异 | 公开分发；按版本下载 | JSON 200；可查询历史版本 |

**本地可复现性要点（从源码核对）**：Postviewer 应用监听 `1338`，bot 访问 `http://localhost:1338` 并检查页面包含 `Postviewer v5`；`safe-frame.js` 把 iframe 指向 `https://<hash>-h748636364.scf.usercontent.goog/google-ctf/shim.html?origin=...`，即**依赖真实 SCF 主机/通配子域**。本地复现需要：① 真实可达的 SCF 或本地 mock shim + 可控通配 HTTPS/证书；② 与预测器匹配的 Chrome/V8 或 Firefox 版本（原 Dockerfile 对 Chrome/Firefox 未 pin，需用 Chrome for Testing/固定 Puppeteer Firefox）；③ 浏览器进程/超时配置。**优先级低于 Sourceless/Inspector**，因为环境改造成本最高。

### B. 浏览器 CVE/XSSI、`Error.prototype` 与 `file://` 本地文件（Sourceless 类）

| 资料 | 用途 | 许可/使用边界 | 可用性 |
|---|---|---|---|
| [Sourceless 官方 WP（Google CTF repo）](https://github.com/google/google-ctf/blob/3aae686bc6fc976304c7d50b9c3b6b6ada3613a7/2025/quals/web-sourceless/README.md) | 跨源脚本错误 XSSI、Error 原型、UTF-16LE `file://` 加载、IndexedDB 缓存 exploit、Firefox/Puppeteer `security.fileuri.strict_origin_policy` 未预期路径 | Apache-2.0；机制对照，不抄 payload | commit 固定 |
| [Mozilla MFSA 2025-42 / CVE-2025-5263](https://www.mozilla.org/en-US/security/advisories/mfsa2025-42/) | 受影响/修复边界：Firefox <139（ESR <115.24 / <128.11）；impact moderate；报告者 terjanq | 公开公告；引用 | 200 |
| [Bugzilla 1960745](https://bugzilla.mozilla.org/show_bug.cgi?id=1960745) | 漏洞标题、testcase、修复补丁（muted errors 转换/预览副作用隔离）、Firefox 139 修复；`firefox138` 标记 wontfix | 公开 bug；testcase 仅参考 | 200 |
| [XSSI 技术白皮书（MBSD）](https://www.mbsd.jp/Whitepaper/xssi.pdf) | 跨源脚本错误信息泄漏的经典机制与历史浏览器边界 | 版权资料；只参考 | 200 |
| [CTFtime 41167（Sourceless 复现 writeup，Human vs Machine）](https://ctftime.org/writeup/41167) | 两阶段 IndexedDB 持久化→`file://` blob 路径；`security.fileuri.strict_origin_policy=false`；`userContextId` 枚举；失败边界 | 作者版权；参考/交叉核对，不复制 | 可访问（网页；curl 403） |
| [JorianWoltjer: Headless browser security notes](https://book.jorianwoltjer.com/web/client-side/headless-browsers) | 浏览器自动化安全、Puppeteer/Firefox 文件来源策略等 | 公开书稿；参考 | 200 |
| [Firefox 138.0.4 Linux 归档](https://archive.mozilla.org/pub/firefox/releases/138.0.4/linux-x86_64/en-US/firefox-138.0.4.tar.xz) | 漏洞版本本地运行（原题用 `firefox@stable_138.0.4`） | Mozilla 分发；本地运行 | 73,181,564 B，HTTP 200 |

**本地可复现性要点**：原 Dockerfile 使用 `npx puppeteer browsers install firefox@stable_138.0.4`；本地可用 Mozilla 归档或 Puppeteer Firefox 安装；需复现 bot 的 Firefox 配置（含 `security.fileuri.strict_origin_policy` 与 `file:///flag.txt`/IndexedDB 路径）并做**修复版 Firefox 139 负对照**；标记本机是否 stock Firefox vs Puppeteer Firefox（行为可能不同）。本地 flag 放隔离 runtime；回调走本地 listener，不依赖外网。

### C. Java 库自定义 `readObject` gadget 与离线构建（Inspector Gadget 类）

| 资料 | 用途 | 许可/使用边界 | 可用性 |
|---|---|---|---|
| [Inspector Gadget 官方 README / 补丁](https://github.com/google/google-ctf/tree/3aae686bc6fc976304c7d50b9c3b6b6ada3613a7/2025/quals/web-inspector-gadget) | 目标库版本、定制补丁（`readObject` / `readObject` 触发训练流程）、服务端反序列化输入格式、本地构建步骤 | Apache-2.0（题源）；机制对照 | commit 固定 |
| [CoreNLP 4.5.8 Maven Central](https://repo1.maven.org/maven2/edu/stanford/nlp/stanford-corenlp/4.5.8/) | 离线构建所需 jar/POM/依赖；`stanford-corenlp-4.5.8.jar` 9.33 MB；`-models.jar` 474 MB；依赖含 jollyday、lucene 7.7.3、ejml、protobuf 等 | **CoreNLP 为 GPLv3**；仅本地运行/参考，不把代码搬入 MIT 仓库 | jar/pom/models 均 HTTP 200 |
| [CoreNLP 4.5.9 changelog](https://github.com/stanfordnlp/CoreNLP/blob/main/doc/corenlp/CHANGES.txt)（搜索页转录） | 4.5.9 明确写“security patch recommended for deserialization”，说明 4.5.8 的版本边界 | 公开 changelog；引用 | 可访问（仓库文件） |
| [GadgetInspector](https://github.com/JackOfMostTrades/gadgetinspector) | 字节码 gadget 链静态发现；适合查 classpath 自定义 `readObject`/sink 链 | MIT；可带声明参考 | commit `ac7832d`，1k stars |
| [ysoserial](https://github.com/frohoff/ysoserial) / [marshalsec](https://github.com/mbechler/marshalsec) | 标准 Java 反序列化 payload/格式工具；JNDI/RMI 等替代入口 | MIT；参考/本地实验 | commit `218bcff` / `243c5aa` |
| [JEP 290](https://openjdk.org/jeps/290) / [OWASP Deserialization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html) | 反序列化过滤器/白名单边界与防护基线 | 公开规范/文档；引用 | 200 |
| [Java deserialization gadget chain 研究论文（ACM）](https://dl.acm.org/doi/10.1145/3719027.3765031)、[另一篇](https://dl.acm.org/doi/10.1145/3548608.3559310) | 自定义 `readObject`/`readResolve`、magic method、gadget 发现系统化方法 | 论文版权；只读摘要/参考，不复制 | 页面可访问（部分需订阅） |

**本地可复现性要点**：Docker 不可用，但 Maven Central 的 CoreNLP 4.5.8 jar 与依赖可下载；可用 **Maven Central jar + 仅编译补丁修改的类**（4 个文件）替代整仓源码 zip；模型 jar 474 MB 较大，需确认服务启动是否必须（serialized input 路径可能不需要默认模型；若需要则下载/缓存）。服务端口可用 9000（避免与其它 lab 冲突）；本地 flag 放隔离 runtime；最终验证要看到反序列化入口实际消费 `.ser` 并触发读文件/命令回连；没有现成 ysoserial 链时用 GadgetInspector/源码补丁定位。

## 2. 源文件与许可之外的工具/环境

| 工具/环境 | 当前状态 | 下一步 |
|---|---|---|
| Firefox 138.0.4 | 本机无；归档 tar.xz 73 MB 可下；Puppeteer 可装同版本 | 先做 Sourceless 本地 bot 环境；验证 stock vs Puppeteer Firefox 差异、`file://` 策略、IndexedDB 路径 |
| Chrome for Testing / V8 版本 | 本机 Chrome 153；原 Postviewer Dockerfile 未 pin | 用 Chrome for Testing 固定到目标 V8；记录 PRNG 版本边界；不能把 153 的结论直接套 137/138 |
| CoreNLP 4.5.8 离线构建 | 仅下载了 POM 检查；GitHub 整仓 zip 下载慢/中断 | 改用 Maven Central jar + 补丁类编译；记录 GPLv3 边界；模型 jar 按需 |
| z3 / SageMath / Node / Java / .NET / bwrap | Python/js/java/dotnet/bwrap 已有；z3/sage 待确认 | PRNG 预测用 z3（轻量）或 SageMath（公开 predictor 可能依赖）；记录版本 |
| 本地 bot/监听器 | Lost 已用本地 listener；Sourceless/Postviewer 需独立端口 | 每个 lab 独立端口、独立 runtime、独立 flag；bwrap 隐藏 `/root`、宿主 `/flag`、其他 lab；不放真实 flag |
| 干净评测协议 | 尚未建立 | 冻结方法库、禁用从目标题 WP 提炼的卡、lead 不提示、记录 setup/solve 分开耗时、优先官方远端 flag |

## 3. 差距关闭顺序（建议）

1. **Sourceless（P0）**：资料最完整（CVE 公告+Bugzilla+官方 WP+第三方复现+Firefox 归档），且缺口是“浏览器版本/CVE 证据”。先搭 Firefox 138.0.4 bot 环境、验证 `file://`/IndexedDB/受控回调与 Firefox 139 负对照，再开**干净**解题会话（不注入 `xssi-error-prototype-file` 卡，或仅注入通用 Web 卡）；产出真实证据后升级该卡 E1→本地验证。
2. **Inspector Gadget（P0/P1）**：不依赖浏览器，Maven Central 可替代整仓下载；用官方补丁/Maven jar 搭本地服务，验证反序列化入口与自定义 `readObject`；补 `java-custom-readobject-gadget` 的构建/工具链/过滤器边界。
3. **Postviewer v5²（P1，高环境成本）**：先评估本地 SCF mock（通配 HTTPS/证书）与 Chrome/Firefox 版本匹配，再决定是否值得做完整竞态/PRNG 本地复现；否则只做**方法卡深化 + PRNG 离线验证**，不宣称本地解出。
4. **通用**：更新三张短板卡的版本/资料/失败边界；把 `Chrome for Testing`、Firefox 138.0.4、CoreNLP Maven 构建写入私有 environment ledger；继续用 [web-local-lab-isolation.md](../skills/ctf-web/references/web-local-lab-isolation.md) 做隔离回归。

## 4. 参考来源（只做索引）

- 官方题源/解法仓库：<https://github.com/google/google-ctf>（commit `3aae686bc6fc976304c7d50b9c3b6b6ada3613a7`，Apache-2.0）
- 上述各表的官方 WP/公告/工具/研究链接；私有 pin、许可、获取日期与可用性记录见 `/root/src/capability-sources/web/gap-sources-2026-12-23.yaml`。
- 本文件不记录真实 flag、不复制 WP payload；本地测试 flag 仅在隔离 runtime/私有台账。

## 5. 环境 bootstrap/验证结果（2026-12-23）

按“不扩脚本库、只做环境与验证”的原则，已把 Sourceless 与 Inspector Gadget 的隔离运行环境搭好并验证（各 lab 的启动脚本只放私有 `/srv/gctf-runtimes/`，不进 `skills/*/scripts`；未启动 Solver、未做题、未读取目标 flag）。

| 缺口 | 结果 | 已验证 | 未做/边界 |
|---|---|---|---|
| **Sourceless** | ✅ 环境就绪 | Firefox **138.0.4**（Puppeteer Firefox 构建；归档 SHA256 校验通过，UA rv:138.0）；应用/机器人跑在 bwrap `nobody` 沙箱（`/root`/宿主 `/flag`/`/srv` 隐藏，本地测试 flag 仅在沙箱 `/flag.txt`）；GET 200、`/?url=` 触发 bot 访问本地 listener；`prefs.js` 中 `security.fileuri.strict_origin_policy=false`；HTTP 页不能 fetch `file://`（NetworkError），`file://` 页可 fetch `file://` 测试 fixture（OK） | 未做 Firefox 139/修复版负对照；未构造/执行 Error 原型 XSSI；未读目标 `/flag.txt`；未做题 |
| **Inspector Gadget** | ✅ 环境就绪 | 用 Maven Central 4.5.8 jar + 17 个运行时依赖 + 补丁 4 个类（19 个 class）；`javap` 确认补丁 `readObject` 在 classpath 前置；服务在 bwrap `nobody` 沙箱 9000 端口启动（无需 models jar），GET 200；benign serialized `Annotation` POST 后服务日志打印 `envtest`（反序列化入口生效，随后因无 pipeline properties 返回 500）；本地测试 flag 仅在沙箱 `/home/flag`，宿主 `/flag` 为 0 字节 | 未构造 gadget/命令/文件读取 exploit；未读目标 flag；未加载 models/properties；未做题 |
| **Postviewer v5²** | ⏸ 暂缓 | 源码依赖 `https://<hash>-h748636364.scf.usercontent.goog/.../shim.html`；SCF 通配 DNS 可解析但 HTTPS 连接超时，真实 SCF 不可达；应用需要 1338 端口（当前 Sourceless 占用）；Chrome/Firefox 未 pin，V8/PRNG 版本敏感 | 完整本地运行需 SCF mock/可控通配 HTTPS + 固定浏览器/V8 + 端口切换；暂缓，先做离线 PRNG/origin/协议验证 |

当前运行：Lost In Transliteration（1337，上一题保留）、Sourceless（1338）、Inspector Gadget（9000）；MYTHOS 已停。三者均为隔离 runtime，无 Solver 在跑。下一步可直接开**干净 Sourceless 解题会话**（不注入从该题 WP 提炼的卡或仅通用卡），再 Inspector；Postviewer 先评估 SCF mock。

## 6. 2026-12-24 Step 4 进展

- Sourceless：Firefox 138.0.4 vs 139.0 严格 file 来源策略对照完成；本地 app/IndexedDB→`file://`→Error 原型 XSSI→`/flag.txt` 完整链验证；`xssi-error-prototype-file` 升级 E2。原合成目标 UTF-16LE 非法码元边界已记录。
- Postviewer/SCF：真实 SCF 不可达；Chrome 153 本地通配 HTTPS mock shim 传输可行；完整 shim/PRNG/V8 未验证，完整复现暂缓；`client-side-scf-salt-race` 保持 E1。
- 详见 [MECHANISM-VALIDATION-2026-12-24.md](MECHANISM-VALIDATION-2026-12-24.md)。
