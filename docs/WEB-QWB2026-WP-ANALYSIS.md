# QWB 2026 Web WP 复盘：绕过与诱饵识别学习地图

本文件把第十届“强网杯”全国网络安全挑战赛（QWB 2026，2026-11-01 线上初赛）Web 方向的公开 Writeup 做二次核对，重点提炼**绕过（checker vs consumer）**与**诱饵/真值识别**两类可迁移能力，并映射到本仓库 `ctf-web` 方法卡。只做原创归纳，不复制 WP 正文/exp/flag；挑战名与解题统计只在本文件出现，方法卡保持题名/WP/flag/实例地址中性。

## 1. 来源、覆盖与许可

| 来源 | 用途 | 版本/说明 |
|---|---|---|
| 本地 WP 仓 `/root/src/qwb2026-wp-repo`（`github.com/ThanatosXingYu/qwb2026s10_writeups`） | 主来源：41 题、含题目描述/WP/exp | commit `aa15e7b`（2026-11-02）；无显式 LICENSE，**仅参考、不复制** |
| [aihaiqi/helium-ctf](https://github.com/aihaiqi/helium-ctf) `强网杯/Web` | 交叉核对（cwp/ezphp/ezstar/Crack/fault/vaultlink/revenge；ezcms、BlindReview 待补） | 仓库 license 标 `NOASSERTION`；仅参考 |
| [chizuru666/qwb2026-writeups](https://github.com/chizuru666/qwb2026-writeups) | 解出队数/索引、BlindReview 状态（stub） | 无显式 LICENSE；解出队数来自其记录的 CN-SEC 统计 |
| [ruidexiaomi/qwb2026-ctf-writeups](https://github.com/ruidexiaomi/qwb2026-ctf-writeups) | cwp/ezphp 交叉核对 | 无显式 LICENSE |
| [CTF-Archives/2026-qwbs10-quals](https://github.com/CTF-Archives/2026-qwbs10-quals) | 题目清单/公开描述；附件见 release | 无显式 LICENSE |
| [先知社区：2026强网杯部分题目题解及相关知识点](https://xz.aliyun.com/news/93394) | 部分题（misc/crypto/reverse）与公开题面交叉核对 | 版权文章；仅参考 |
| [CN-SEC：Web&Reverse WP（二）](https://cn-sec.com/archives/5548848.html) | Web/Reverse 题解镜像;与本地 WP 交叉核对 | 版权文章；仅参考 |

**覆盖**：9 道 Web 中 **8 道有可参考 WP**（cwp、ezphp、ezstar、ezcms、Crack a Little Smile、fault_web_and_fault_hash、vaultlink、vaultlink_revenge）；**Web1 BlindReview 在已查找的本地/外部 WP 仓均为未解出/stub**（公开统计 12 队解出），未找到可靠公开题解，**本文件不对其技术路线臆测**。解出队数为第三方索引记录：BlindReview 12、cwp 1340、ezphp 760、ezstar 279、ezcms 467、Crack 231、fault 133、vaultlink 1065、vaultlink_revenge 150。

**已有基础**：本仓库在 2026-12-18 的 WP 蒸馏（commit `2d8388b`）已把 8 道 Web WP 的机制分别落入 8 张方法卡，并建立 `method-library/COMPLETENESS.md` 的 WP→卡映射。本轮是**二次审计**：保留原映射，补上缺失的**诱饵/真值识别跨题卡**、把“绕过类别”做成可学习索引、给既有卡补具体可操作形态，并新增本学习地图与私有来源台账。

**隐私/版权**：不记录任何真实 flag/凭据/实例地址；不复制 WP 代码/exp；卡内不写题名/WP URL；只蒸馏机制、验证与边界。动态靶机题各队细节可能不同，本文按公开 WP 的共性归纳。

## 2. 九题速览（链、绕过、诱饵、卡）

| 题目（解出队数） | 核心链 | 关键绕过 | 诱饵/真值点 | 主卡（+副卡） |
|---|---|---|---|---|
| **BlindReview**（12） | 公开信息仅：论文投稿/评审平台，可注册、发补充材料、提交公开链接，编辑自动浏览器访问 | **无公开 WP，未验证** | **未知**；不要按“评审/浏览器”猜测为已知漏洞 | 通用 `core-observations`、`differential-diagnostics` |
| **cwp**（1340） | `/api/bulk` 数组错位 → 参数白名单/内部路由绕过 → SQLi → 快照/Hook 伪造 staff 身份 → 模板写 PHP → 内网管理服务源码/会话/命令注入 → root | ①失败操作只进 `checked` 不进 `matched`，执行仍按原下标；②嵌套 bulk 放大；③数组分支安全/字符串分支拼接；④伪造缓存行触发 `pending_changeset`/`api_reload` 重放；⑤空 scramble 令会话近似明文 + Basic Auth 换行注入；⑥写后缓存未失效，用 zone 不匹配触发重解析；`sudo_until` 短路 | WebShell 只是中间能力（Web 账户读不到目标）；真正目标在更高权限的内部服务；不能把“写入成功/管理员登录”当解出；空壳/名字直白端点不是链 | `web-batch-trust-boundaries` |
| **ezphp**（760） | 源码泄露 → 仅环回 SSRF + 协议黑名单漏 gopher → Redis RESP → 写 PHP Session → 依赖 POP 链文件写 → Session 反序列化 → 选可执行落点 → WebShell | ①`in_array` 黑名单穷举漏 `gopher://`；②本机-only 限制反而把 SSRF 压到本机 Redis/应用；③Session SID 字符集/`use_strict_mode`；④文件写 Gadget 经 JSON 编码，引号/反斜杠被转义；⑤落点需可写+HTTP可达+PHP解析+不被路由/ACL；⑥先写小文件验证再正式写 | **“仅本机可读”分支返回固定、像 flag 的字符串**：任务题面要 shell，应把只读结果当中间提示；构建期固定诱饵 vs 运行期目标；平台是否接受 | `php-ssrf-session-pop`（+`web-decoy-identification`） |
| **ezstar**（279） | OpenMCT 静态源码/`/proxyUrl` 转发回环 → 内网 `sgdecode` → 定长 hex dump 泄露堆/libc → Golay 长度 0 触发无界堆写 → 覆写 shared_ptr 控制块/虚表 → setcontext → dup2+system | ①代理允许回环/非标准端口，保留方法/Content-Type/请求体；②内层 URL 需整体百分号编码；③bit-per-byte 帧格式/同步字/Golay(24,12) 全零码字合法且解码为 0；④写入终止条件 `d_cnt == d_len`，长度 0 永不终止；⑤复用堆块响应不清空；⑥同进程 ASLR | **外层 Web 不是漏洞所在**：不要把时间花在 OpenMCT 框架；真正目标是附件/runbook 指向的内层二进制；无显式假 flag；协议/附件是入口线索 | `web-proxy-internal-binary` |
| **ezcms**（467） | `%00` 必错触发诊断页拿到 SQL 模板 → `E'...'` 反斜杠转义绕过单引号翻倍 → 关键词黑名单下用谓词盲注外带 → 离线破解管理员 → 图片马 PNG+JSP 上传 → WebShell → SUID `easycms-restore` 命令替换 → `chmod` 读 `/flag` | ①NUL 诊断页泄露 SQLSTATE/完整语句；②应用 `'`→`''` 与 PG `E'...'` 反斜杠冲突；③禁 `and/or/union/like/; / < / >`/`substr/ascii/char` → 用 `=`、`IS NOT NULL`、`lpad/length/replace`、`$$...$$`、`OFFSET`；④登录名归一化共用锁定计数，应离线确认后单次请求；⑤MIME/`filename` 内容不互校 + 多语种文件；⑥SUID 包装器 `exec cp` 下 `;` 被吞、`$()` 在 exec 前以 euid=root 求值；`..` 过滤不挡命令替换；⑦上传目录周期清理，重传后立即请求 | **登录后 `/admin/flag`、`/admin/console`、`/admin/export` 返回 404 = 空壳诱饵**；真实链在上传/提权/内网；`/flag` root-only；`;` 无效是语法/上下文失败而非“无命令注入” | `web-parser-trust-and-upload`（+`web-decoy-identification`） |
| **Crack a Little Smile**（231） | Drupal 11/PHP 8.3 导出/导入：base64 频录码 → provider 文本黑名单 → `unserialize` → 错误分类 → 构造 Drupal 原生 POP 链（YamlCacheCollectorDiscovery/Container::get → file_put_contents）→ 写 webshell → `/readflag` | ①provider 黑名单是对解码后序列化文本的**原始子串扫描**（大小写/前导 `\`/字符串字面量/`C:` 类名都会命中），只能换允许类族（Drupal/Twig/PEAR 等）；②强类型字段挡住业务字段，动态属性 `x` 可挂 gadget（PHP 8.2+ 仅弃用）；③vendor 加固：FileCookieJar `__wakeup` 关自动保存、FnStream `__wakeup` 抛异常；④`unreadable_preset`/TypeError 后 `__destruct` 仍可写文件；⑤`.htaccess` 只对 Apache 生效，nginx 按 `.php` 解析 `files/` | **错误响应 ≠ 无副作用**：业务返回“不可读”但对象图已构造/析构已执行；**provider 黑名单与 vendor 加固是“看似无链”的假死路**（需换允许类族/链入口）；root-only `/flag` 由 setuid `/readflag` 解决；`formatVersion/字段/类型` 是解析与定位信息的 oracle | `php-unserialize-lifecycle`（+`web-decoy-identification`） |
| **fault_web_and_fault_hash**（133） | CyberStrike 静态后缀白名单绕 `/auth` → 远程 wellknown 配置源/环境变量展开 → JSON 报错回显凭据 → Basic → `/pty`+WS 进入 root 容器 → 选对网卡 ARP 欺骗 runner → 伪造 artifact cache 响应 → 含 restore-hook 的 tar.gz → 读 runner `/flag` | ①静态资源放行只看后缀、不限 API 前缀/方法：`/auth/<provider>.js`；②provider 可为外部 URL（SSRF 式拉取）+ base64 反射端点，路径尾 `.js`、查询放 nonce；③配置先展开 `{env:VAR}` 再 JSON 解析，故意破坏 JSON 让异常回显整段；④目录串用 `./`/`.//` 等 64 段组合，规范化到同一目录但字符串不同以绕配置/实例缓存；⑤PTY 进 root + `CAP_NET_RAW`；UDP connect 选到 cache 的业务网卡再匹配接口 MAC，而不是默认路由；ARP 只针对 runner、其余帧转发真 cache MAC；⑥runner 已带 token，直接拦截并返回受控 `archiveLocation`，解包执行 `restore-hook.sh`；flag 末尾换行，比较摘要前 `strip()` | **filehub 静态首页是诱饵**；runner 的 HTTP API 是死路/非利用面；真正入口是 runner 自动恢复缓存流程；应用“健康/正常页面”不代表无配置漏洞；内网服务存在 ≠ 可利用；flag 不可读时回传诊断而非直接失败 | `web-auth-config-ci-cache`（+`web-decoy-identification`） |
| **vaultlink**（1065） | 网关 `/api/proxy` URL 白名单 → `\@` 解析差异 → 维护口拿 seed/relay → WebSocket relay 绑定 → 阿里云 ECI 元数据 `/latest/user-data` → base64→gunzip→Pod spec `ICQ_FLAG` | ①校验器遇 `\` 截断 host，命中白名单域名；连接器按 RFC 3986 从最后 `@` 切 userinfo，实际连回环维护口/元数据；②scheme 检查仅字符串前缀；未校验端口/解析后 IP/egress；③WebSocket 升级复用同一白名单；④元数据地址为环境专用（非通用 link-local），user-data 编码 Pod spec 的 env | **HTML 注释里的 staging 假 flag**；`.git/config` 里的 staging `ADMIN_TOKEN` 不被 live relay 加载/校验；**只试常见元数据地址会误判“无元数据”**；relay 的 seed 不是万能钥匙（合作方会话仍被禁 `AUTH`）；`/flag` 不需要读，metadata env 即可 | `url-parse-ssrf` + `cloud-ssrf-internal-chains`（+`web-decoy-identification`） |
| **vaultlink_revenge**（150） | 同网关 → `\@` 白名单绕过 → 31337 拿动态 seed → WS relay → **`\x0b` 绕过管理帧过滤** → `AUTH admin <seed>` → `DIAG` 下标反射到 `os` → 读环境变量 flag | ①`\@` 同前；②网关检查原始帧是否以 `AUTH` 开头，relay 先 strip/split；`\x0b` 在 Python/C 是空白但不在网关清理集；分片/大小写/普通空格会撞其他检查；③`DIAG` 禁 `.`/危险函数名，但下标字符串优先取属性且结果可调用：`__class__→__base__→__subclasses__`→`Popen.__init__.__globals__`→`os.environ`；子类下标随运行时导入顺序变化，先用 `__name__` 核对再取；④`/flag` 为 root:root 0400，relay 为 `svc` 用户读不到，改读进程自身 env | **明确两处诱饵**：HTML 注释假 flag + staging `ADMIN_TOKEN`；**seed 的边界**：拿到 seed 也不能从合作方会话直接 `AUTH`，必须先过管理帧过滤；`/flag` 读不到 ≠ 无 flag（env 载体；`stat` 大小仅旁证）；`os.access`/权限拒绝要与“文件不存在/内容为空”区分 | `gateway-session-boundary`（+`web-decoy-identification`） |

## 3. 绕过（Bypass）分类与学习要点

**统一模型**：绕过 = **检查者（validator/gateway/app filter）看到的语义** 与 **最终消费者（HTTP client、DB、shell、PHP/模板引擎、relay、eval）执行的语义** 不一致。先定位“谁在检查、谁在执行、中间做了几次解码/规范化”，再构造最小差异；不要从 payload 字典开始。

| # | 类别 | 机制 | QWB 2026 例 | 学习/练习 | 卡 |
|---|---|---|---|---|---|
| B1 | 解析器权威差异 | 两层用不同规则解析同一 authority：反斜杠截断 vs userinfo 最后一个 `@` | **vaultlink/revenge** `\@`；ezstar 代理编码 | 用 Python `urllib.parse`、Node `URL`、curl 对比同一串；HTTP/WS 两条路径 | `url-parse-ssrf`、`gateway-session-boundary`、`waf-allowlist-differentials` |
| B2 | 路径/后缀/方法策略 | 静态后缀放行未限制 API 前缀/方法；认证只看 path 正则 | **fault** `/auth/<provider>.js`；ezcms 路径规范化未绕成 | 建鉴权矩阵：路径×方法×身份×后缀；确认命中业务 handler | `web-auth-config-ci-cache`、`waf-allowlist-differentials` |
| B3 | 空白/控制字符规范化 | 网关按原始字节前缀/黑名单，后端按 `strip/split/isspace` 归一化 | **revenge** `\x0bAUTH`；fault 配置/目录串 | 用空格/tab/VT/FF/CR/LF/NBSP 等最小集合对照；后端必须独立鉴权 | `gateway-session-boundary` |
| B4 | 字符串转义/语法语境 | 应用级转义与 DB/shell 语法层不一致（`'` 翻倍 vs `E''` 反斜杠；`exec` vs `;` vs `$()`） | **ezcms** E-string + 关键词黑名单；SUID `$()`；ezphp JSON 转义 | 先读源码/报错恢复拼接模板；构造“逃出字符串但避开关键词”的表达式；区分语法/上下文失败 | `web-parser-trust-and-upload`、`waf-allowlist-differentials` |
| B5 | 多解析器/多语种 | 同一文件对图片解码器合法、对脚本/模板引擎也合法；MIME/后缀/落盘名各看一半 | **ezcms** PNG+JSP + `type`/`filename`；Crack `.htaccess` vs nginx | 画“校验器→落盘名→分发器→解释器”链；用无执行标记验证每层 | `web-parser-trust-and-upload` |
| B6 | 索引/数组/类型分支 | 构建与校验数组因失败项错位；执行仍用原始下标；数组安全/字符串危险 | **cwp** bulk 错位 + SQL 类型分支；嵌套 bulk | 无害只读实验找“参数落到别的 handler”；画操作队列/数组变化 | `web-batch-trust-boundaries` |
| B7 | 状态/缓存/时序 | 写后缓存未失效、空密钥/换行注入会话、规范化目录串绕缓存、缓存/制品恢复信任 | **cwp** 会话/缓存/Hook 重放；**fault** `./`/`.//` 目录串 + runner artifact cache | 对照写前/写后、缓存暖/冷、规范化路径；确认副作用与代次 | `web-batch-trust-boundaries`、`web-auth-config-ci-cache` |
| B8 | 表达式/反射沙箱逃逸 | 语法黑名单与运行时对象图能力不一致；下标优先取属性且能调用 | **revenge** DIAG → `Popen.__init__.__globals__` → `os.environ` | 建求值器能力矩阵；先输出类型/名称再取敏感载体；别把语法拒绝当沙箱 | `gateway-session-boundary` |
| B9 | 协议/黑名单穷举遗漏 | 协议黑名单漏 `gopher`，SSRF 升级任意 TCP；白名单只查字符串 host/不查解析后 IP/端口 | **ezphp** gopher→Redis；**vaultlink** 端口/egress 未校验 | 列客户端支持的 scheme/重定向/头能力；核验“最终连接目标” | `php-ssrf-session-pop`、`cloud-ssrf-internal-chains`、`url-parse-ssrf` |
| B10 | 失败响应与副作用时序 | 业务校验/类型检查在对象图构造/析构/Hook/写文件之后；错误响应误导 | **Crack** `unreadable_preset` 仍写 webshell；cwp 快照 Hook | 读对象生命周期；错误后查文件/缓存/状态变化；无害负对照 | `php-unserialize-lifecycle`、`web-decoy-identification` |

## 4. 诱饵与真值（Decoy / Ground Truth）分类

诱饵的核心不是“字符串像不像 flag”，而是**来源、载体权限、任务验收、副作用时序**四问。完整方法见新卡 [web-decoy-identification.md](../skills/ctf-web/references/web-decoy-identification.md)。

| 诱饵/误区 | QWB 2026 例 | 正确动作 |
|---|---|---|
| HTML 注释/静态内容里的假 flag | vaultlink/revenge 首页注释 `flag{...}` | 查是否当前实例动态生成/被校验/平台接受；降级为线索 |
| `.git/config`/备份里的 staging 凭据 | vaultlink/revenge staging `ADMIN_TOKEN` | 核对 live 实例是否加载/校验；真正 seed 动态生成且用于 relay `AUTH` |
| 仅本机可读的固定“像 flag”字符串 | **ezphp** 只读分支；题面要求 shell | 结合标题/目标/平台验收判断是中间提示还是目标；继续找命令执行/数据载体 |
| 空壳管理端点 | **ezcms** 登录后 `/admin/flag`、`/admin/console`、`/admin/export` 404 | 按功能/状态变化分类，不被名字带偏；转上传/提权/内网 |
| 诱饵服务/死路 API | **fault** `filehub` 静态页；runner HTTP API 非利用面 | 画服务依赖与信任边界；找被后台自动恢复/缓存/维护面 |
| 默认元数据地址失败 | **vaultlink** 常见 link-local 不可达，实际为 ECI 元数据；user-data 含 Pod spec env | 用环境指纹/配置/文档换地址与载体；单地址失败 ≠ 无元数据 |
| 错误响应但已副作用 | **Crack** 导入返回 `unreadable_preset` 仍写 webshell；cwp 校验/Hook 重放 | 错误后检查文件/缓存/状态；对象生命周期/析构时机；无害输入对照 |
| `/flag` 不可读 | **ezcms/Crack** root-only；**revenge** root:root 0400 | 查合法 env/元数据/提权 helper/其他载体；`stat` 大小仅旁证；不越界读无关数据 |
| 失败 payload 误判 | **ezcms** `;` 无效但 `$()` 有效；上传被清理/登录锁定 | 归因语法/上下文/时序/清理/限流；本地模型/无害命令；不要重试同一 payload |
| 元数据/协议单点误判 | **vaultlink** 只试常见地址；**ezphp** 只测 HTTP 不考虑 gopher | 列全载体/协议能力；本地/受控测试确认；失败边界明确写“未验证/不可达” |
| “自然路径不可达” | 题面写 unfinished/输入集达不到校验目标（如离线/交互类题，本批 Web 未涉及；参见其他批次复盘） | 区分“原程序显示/注入验证”与“自然通关”；记录可达性边界，不宣称自然成功 |

**真值闭环**：本地复现/原始响应/原程序显示/平台接受分级；`flag` 格式匹配只是弱证据；测试 flag 与官方远端分开；最终结论必须有可核对的接受证据与负对照。

## 5. 学习路线（建议）

1. **先读“绕过总图”**：`waf-allowlist-differentials.md`（本轮新增常见类别速查）→ `web-decoy-identification.md`。
2. **基础四题**：cwp（数组错位/状态链）→ ezcms（SQL 转义/黑名单/上传/SUID）→ ezphp（SSRF/gopher/Session/POP）→ vaultlink（URL 解析/元数据/诱饵）。
3. **进阶四题**：Crack a Little Smile（PHP 对象生命周期/黑名单/框架链/错误响应）→ ezstar（代理+内层二进制）→ fault（鉴权/配置/PTY/ARP/CI 缓存）→ vaultlink_revenge（同输入多层规范化/表达式反射/权限载体）。
4. **BlindReview**：公开 WP 缺失；保留为未知，不把猜测当知识；若要做，先自行从题面/实例做差分与真值验证，再等可靠公开资料。
5. **练法**：每读一题，填三张表：①“检查者/最终消费者/差异”；②“候选 flag 的来源/载体/验收/时序”；③“负对照 + 原始证据”。重点练习把 payload 失败拆成语法/上下文/时序/清理/修复，而不是背 payload。

## 6. 本轮落地与边界

- 新增卡：`skills/ctf-web/references/web-decoy-identification.md`（诱饵/假旗/真值四问 + 12 类模式 + 检查清单）。
- 既有卡补具体形态：`waf-allowlist-differentials`（常见绕过类别速查）、`url-parse-ssrf`、`cloud-ssrf-internal-chains`、`gateway-session-boundary`、`web-auth-config-ci-cache`、`web-parser-trust-and-upload`、`php-unserialize-lifecycle`、`php-ssrf-session-pop`、`web-batch-trust-boundaries`、`web-proxy-internal-binary`。
- 路由：`ctf-web/SKILL.md` 决策表新增诱饵/真值行；`ctf-supervisor/SKILL.md` 新增规则 21（先辨诱饵与真值再交卷）。
- WP/卡映射：`NON_PWN_MAP` 把 `web-decoy-identification` 作为 Web3/5/6/7/8/9 的副卡（主卡不变）；`ALIASES`/检索测试新增诱饵查询与反例；`COMPLETENESS.md` 由构建脚本更新。
- 私有来源台账：`capability-sources/web/qwb2026-wp-sources.yaml`（repo/commit/许可证/覆盖/BlindReview 缺口；不含 flag）。
- 边界：仅对公开 WP 做静态归纳，未在本地重放 QWB 2026 动态靶机；解出队数来自第三方索引；BlindReview 无公开 WP；WP 仓许可不明确，只作参考不复制；真实 flag/凭据不落公开仓库；卡保持无题名/WP/flag/实例地址。
- 当前计数（Step 1/2 后）：312 methods / 338 md / 247 injectable / 65 root；catalog 113（56 条带证据元数据）；manifest 508；`ctf-web` 55 injectable + 22 root；eval 125 正 / 107 负（Web 覆盖 48 张；非 Web 63 张）；`method-index` hash `952b5f0b6c955242596fab2b598bd0585a3579420f761c2cda1b09cc85d1213a`；构建与测试记录见 commit/CI。Step 2 已将 QWB Web 8 + decoy + GCTF 7 + Step1/2 Pwn/Rev 卡的首批 24 张纳入 knowledge-catalog/sidecar/eval。
