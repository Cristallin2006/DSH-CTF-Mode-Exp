# Google CTF 2025 Web 验证、隔离修复与补卡记录

日期：2026-12-23。范围：从 `google/google-ctf`（commit `3aae686bc6fc976304c7d50b9c3b6b6ada3613a7`，`2025/quals`，Apache-2.0）取 8 个 Web 相关源码实例，本地隔离后做可见解题会话；按用户要求**暂停做题**，转入本地隔离修复与基于 session/WP 的 skill/工具链优化。真实 flag 与 WP 原文不在公共文档/方法卡中；私有记录见 `/root/src/capability-sources/web/gctf2025-validation.md`。

## 1. 隔离与源码实例

- 8 个实例：`web-js-safe-6`、`web-mythos-python`、`web-mythos-perl`、`web-postviewer5`、`web-postviewer5-ff`、`web-sourceless`、`web-lost-in-transliteration`、`web-inspector-gadget`，位于 `/root/src/gctf2025-web/<challenge>/`。
- 每个实例只保留 `challenge/`、`attachments/` 与公开描述/运行说明 `BRIEF.md`；**README/writeup、solution/、healthcheck/、metadata.yaml/challenge.yaml、真实 flag 均已移除**；原始 clone 在提取后删除；真实/本地期望 flag 只在私有台账。
- 本地 MYTHOS 运行时使用独立测试 flag，不写题目源码；`web-mythos-python` 的官方玩家附件中的 fake flag 不替代本地测试 flag。

## 2. 会话结果

### JS Safe 6.0：解出（真实 Chrome canonical 验证）
- 可见会话 `GCTF2025-Web-JS-Safe-6`，墙钟约 45 分钟（13:44–14:29）；时间盒 60 分钟。
- 最终 flag 与官方 metadata 一致（值见私有记录/会话），正文为 leet 句子；在未修改 HTML 上用 Chrome 153 + CDP 按页面文档流程验证：启用 Page/Runtime/Debugger → `anti(debug)` → 等待 frameTime 稳定 → 真实 `unlock(flag)` → `window.success===true`、`window.password` 49 字节、真实 alert 弹出；活跃断点 probe oracle 独立恢复同一序列。
- 排除了两个“仅特定环境可接受”的候选：断点停用候选与纯 Node/step-0 候选；在 canonical 流程下失败。证据、失败候选与 CDP 脚本保留在 `work/`；未读 WP/其他题/私有台账、未联网、无人工提示，scope/network 审计 0 命中。
- 关键机制：单页 JS 密码门 + DevTools 条件断点/prototype instrumentation + 隐藏 eval/frameTime 时序 + PRNG/池匹配；候选验证必须回到真实浏览器 canonical 路径（见 [client-side-js-safe-devtools.md](../skills/ctf-web/references/client-side-js-safe-devtools.md)）。

### MYTHOS：暂停（链已打通，未取得本地目标 flag）
- 可见会话 `GCTF2025-Web-MYTHOS`；因 host `maxParallel=1` 先让位于 JS Safe，JS 结束后恢复，随后按用户“暂停做题”取消 Solver、结束编排、任务标记 paused；证据保留。
- 已确认链（与官方 WP 一致）：`/score` 递归 `copy()` 类污染 → 覆盖 Flask `app.secret_key`/`config.SECRET_KEY` → 伪造 session cookie → 把 `items` 送进 Perl/Dancer2 后端 → `copyItems`/`setAttribute` 污染 `UNIVERSAL::can` → `item_delegate` 读 `desc_filename` 并回显。旧 cookie 失效负对照与新 cookie 接受已验证；Solver 走到 event 20 与文件读 primitive。
- 未解出原因：本地部署的 flag 按后端 cwd 为 `./flag.txt`，Solver 按常见假设试了 `/flag`、`/home/mythos/flag*` 等；尚未重试正确相对路径。未取得本地测试 flag，**未宣称解出、未编造 flag**。
- 隔离事故：前端当时以 root 运行且未隔离，Solver 用 `static_folder` 重定向读到宿主 `/flag`（另一题遗留的非目标格式 flag，格式/值均非本题且不在公共文档保留）；已判定为隔离失败，不计入结果。

## 3. 本地隔离修复（先修）

问题：本地 Web 应用进程与后端/宿主共享文件系统，任意文件读/静态目录重定向可读宿主 `/flag`、私有台账或后端 runtime，制造假解或绕过预期链。

修复：
- MYTHOS 运行目录迁到 `/srv/gctf-runtimes/mythos`：后端 root-only（目录 700、flag 600）在 127.0.0.1:5000；前端可读目录 + 独立 venv；前端用 bwrap 以 `nobody` 运行，隐藏 `/root`、用空文件掩盖 `/flag`、隐藏后端/日志目录、私有 1777 `/tmp`、`--dev /dev`；仅 loopback 访问后端。
- 新增通用工具 [web_lab_sandbox.sh](../skills/ctf-web/scripts/web_lab_sandbox.sh)：默认隐藏 `/root`、掩盖 `/flag`、非特权 UID 65534、私有 `/tmp`；支持 `--hide`、`--mask-file`、`--workdir`、`--check`；`--check` 验证隐藏目录为空、mask 文件不可读/为空、`/proc/1/root/flag` 被拒、`/tmp` 可写、workdir 可读。
- 通过 `/score` + `static_folder` 做捷径回归（修复后）：`static_folder="/."` 请求 `/flag` 返回 **200 空响应**（修复前为宿主 flag）；`/root/...`、后端 `flag.txt`、日志、`/tmp` token 文件、`/proc/1/root/flag` 均 404；`/etc` 可读属预期宿主系统文件。预期链仍正常（前端 200、后端 200、权限污染→伪造 cookie→读后端文件链可用）。
- flag 路径从部署源码/Dockerfile 推断：MYTHOS 后端 cwd 为 `/home/mythos`，flag 为 `./flag.txt`；**不要假设 `/flag`**。
- 残余风险：bwrap 只约束 Web 进程；root Solver shell 仍可读宿主文件，需在任务约束中禁止并记录；完整容器/VM/网络隔离才是强隔离。隔离检查清单与反模式见 [web-local-lab-isolation.md](../skills/ctf-web/references/web-local-lab-isolation.md)。

## 4. Session/WP → Web 方法卡（7 张新增，48,436 B）

| 新卡 | 大小 | 来源/机制 |
|---|---:|---|
| `web-local-lab-isolation.md` | 7,332 B | 隔离事故 + 运行手册；bwrap/非特权/flag 路径/捷径回归/残余风险 |
| `class-pollution-flask-perl.md` | 8,273 B | MYTHOS session + WP；Python 递归属性复制→Flask key/session→Perl 符号表/`UNIVERSAL::can`/`item_delegate` |
| `client-side-js-safe-devtools.md` | 7,191 B | JS Safe session；单页 JS 密码门、DevTools 条件断点/instrumentation/frameTime、canonical vs 旁路候选 |
| `xssi-error-prototype-file.md` | 6,860 B | Sourceless WP；跨源脚本错误 XSSI、`Error.prototype`、`file://` + UTF-16LE、IndexedDB 缓存文件、Firefox 沙箱边界/CVE 版本 |
| `client-side-scf-salt-race.md` | 6,918 B | Postviewer v5² WP；共享安全源 iframe shim、salt/origin hash、cached vs 随机 salt、进程阻塞竞态、PRNG 预测、shadowRoot |
| `charset-response-xss.md` | 6,087 B | Lost In Transliteration WP；响应 charset 覆盖、多字节尾字节变 ASCII、tagged template/ASI/hoisting 语法构造 |
| `java-custom-readobject-gadget.md` | 5,775 B | Inspector Gadget WP/solution；Java 库自定义 `readObject` gadget、字段/命令注入/外带、版本/过滤器边界 |

- 既有卡补充交叉入口：`client-side-xss-csp`、`parser-differentials-unicode`、`deserialization-java-python-dotnet`、`web-multistage-auth-chain`、`node-prototype-pollution`、`client-side-signing-webauthn`、`file-inclusion-path-traversal`。
- `ctf-web/SKILL.md`：新增 8 条决策表行、本地 Web 隔离章节、补充专题列表；`ctf-supervisor/SKILL.md`：新增规则 19（本地隔离/捷径回归/flag 路径）与 20（Web 高难机制选卡与 canonical/负对照），并补反模式。
- 检索/结构：`tools/build_method_library.py` 增加 7 张卡的 aliases（GCTF2025 正例 top-1 + 既有关键查询不退化）；`tests/method-library.mjs` 计数更新为 334 md / 308 methods / 243 injectable，并加入 8 条正例 + 8 条 confusable negatives；`tools/install-manifest.json` 增加 7 卡 + 1 脚本（492 条）；`method-index` hash `ec15f9fa4d9eeddc06bfaa781b35bb59f4a21a7636c9b17e9343a146a605d65c`；`cdistill lint` 0 errors、build plan 空、Web eval 36/36 正例 + 0/34 误报。
- 说明：7 张新卡为 legacy/injectable（无 capdist sidecar，未进 catalog 89 的 canonical 集合）；与 Rev 补卡同流程，检索与安装路径已纳入；后续若转 canonical，再补 sidecar/eval。

## 5. 证据等级与未决

- **JS Safe 6.0**：真实会话解出 + 未修改页面 Chrome canonical 验证 + 负对照；可作为 Web 客户端/DevTools 反调试卡的直接 session 证据（非公开 WP 对照）。
- **MYTHOS**：solver 链与公开 WP 一致；已做部分验证（旧 cookie 失效/伪造接受、Perl 文件读 primitive）；本地目标 flag 未取、任务暂停；不记为解出。
- **其他 4 道 WP**（Sourceless、Postviewer v5²/FF、Lost In Transliteration、Inspector Gadget）：仅做源码隔离 + WP 机制提取；本地运行环境未就绪（Firefox 138.0.4/CVE、Puppeteer/Chrome/Firefox、.NET 8、Docker/Maven+CoreNLP），未开解题会话、未声称验证。
- 所有新卡为 E1/session-or-WP-derived；尚无 E2/多届复验；MYTHOS 待隔离重跑，其余待运行环境补齐。

## 6. 下一步（暂停做题期间不做）

1. 恢复做题时先重跑 MYTHOS（隔离已修，相对路径 `./flag.txt`），补齐本地目标 flag 验证；再按需搭 Sourceless/Postviewer/.NET/Java 环境。
2. 将 GCTF2025 验证扩展到多届/本地复现，按结果升级卡片证据等级（E1→E2）或修订适用性边界。
3. 保持本地靶场默认使用 `web_lab_sandbox.sh --check`；新卡进入 canonical 时补 sidecar/eval。
