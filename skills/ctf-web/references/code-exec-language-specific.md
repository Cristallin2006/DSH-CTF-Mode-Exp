# 语言特定代码执行与命令注入

用于 Web 题的语言/命令执行面：Ruby/Perl/LaTeX/PHP/JS/Python/Lisp/Prolog 的 eval/表达式/管道/参数注入，CLI 参数/换行/通配/编码注入，以及 PHP/Ruby 等运行环境边界。模板表达式求值见 [ssti-template-injection.md](ssti-template-injection.md)；Java/Python/.NET 对象反序列化见 [deserialization-java-python-dotnet.md](deserialization-java-python-dotnet.md)；上传到执行见 [file-inclusion-path-traversal.md](file-inclusion-path-traversal.md)、[web-parser-trust-and-upload.md](web-parser-trust-and-upload.md)；格式串→shell/引号逃逸参考 PWN `format-shell-quote-injection`。

> 边界：本卡由旧版语言/命令执行材料**精选重写**，尚未在单题会话中逐项复现；语言版本、函数禁用、沙箱/容器/权限与过滤差异大，必须实测。不写题名、WP、flag、固定 payload 或实例地址；使用最小命令/只读文件/受控回调，避免破坏性与无关数据读取。**能注入表达式/报错不等于任意命令执行**；需看到命令输出/文件/回调/权限/flag 的可重复证据。

## 1. 先定位执行面与语言

- 候选 sink：`eval`/`instance_eval`/`exec`/`system`/`popen`/backticks、`preg_replace` `/e`（旧 PHP）、`assert` 字符串、`open` 管道（Perl/Ruby）、`LaTeX` `\write18`/`\input`、JS `eval`/`Function`、Python `eval`/`f-string`/format、Lisp reader macro、Prolog goal、模板引擎内置函数、CLI 参数拼进 shell。
- 语言/运行时线索：错误信息/栈、版本、扩展/库、文件后缀、框架（Rails/Django/Flask/PHP/Laravel/Node）、`Server`/响应头；不要只凭后缀判断。
- 输入上下文：代码表达式、正则替换、shell 参数字符串、文件名、模板、配置文件、HTTP header/路径；引号/空格/换行/转义/编码决定注入方式。
- 与相邻类区分：SSTI 是模板求值；反序列化是对象构造；SQLi 是查询语言；命令参数注入是参数进入 CLI 而非代码 eval；先确认哪层在消费。

## 2. 语言特定分支

- **Ruby**：`instance_eval`/`eval`/backticks/`system`/`open` 管道；关键字黑名单/过滤器可能被编码/替代方法/反射绕过；`ObjectSpace` 等内存扫描只在确有权限与需要时用；Rails/ERB 模板另见 SSTI 卡。
- **Perl**：两参数 `open` 管道、反引号、`system`/`exec`、正则 `/e`、`eval`；参数分隔与 shell 元字符；检查 taint/过滤。
- **LaTeX**：`\write18`（shell escape）/\input/\openout 等；受 TeX 发行版/`shell_escape` 配置/过滤器影响；可通过文件读写/执行/外连观察；mpost/宏包限制需核对。
- **PHP**：`preg_replace` `/e`（旧版本）、`assert` 字符串、`eval`、反引号、`system`/`shell_exec`；`disable_functions`、`open_basedir`、扩展/版本；上传/日志/反序列化链见对应卡；不要假设 `disable_functions` 一定可绕。
- **JS/Node**：`eval`/`Function`/`vm`、模板/配置求值、子进程；Node VM 见 [node-prototype-pollution.md](node-prototype-pollution.md)；避免把客户端 JS 当服务端执行。
- **Python**：`eval`/`exec`、`format`/f-string 注入（可访问属性/下标）、`pickle`（见反序列化）、模板（见 SSTI）；`subprocess`/shell 参数注入。
- **Lisp/Prolog**：reader macro/`eval`/goal 注入依赖解释器与暴露的函数；先确认可调用能力。
- **CLI/参数注入**：换行/CRLF、空格/制表、引号、`--`/短选项、环境变量、`PATH`、URL/文件名中的选项注入；工具如 `git`、`sendmail`、`wget`、图像/文档处理器的参数/换行/代理行为；需确认命令构造与参数顺序。

## 3. 过滤与上下文绕过

- 黑名单/关键字：替代函数、等价表达式、嵌套/注释/大小写、编码/Unicode/转义、从请求参数/环境读取字符串、拼接构造；先确认过滤器看原始还是解码后值。
- Shell 上下文：引号/空格/分隔符/通配/大括号展开/变量替换/换行；格式串、引号逃逸可参考 PWN 格式串/引号卡；不要盲打不含空格/引号的固定 payload。
- 编码/包装：URL/HTML/Base64/hex/Unicode；应用可能二次解码；确认最终进入 sink 的字节。
- 输出/盲执行：回显、文件写入、出站回调、时间/错误；盲执行需可控回调/文件/可观察副作用，避免只靠延迟。
- WAF/前置代理：可能拦截关键字/引号/括号，先定位拒绝层，见 [waf-allowlist-differentials.md](waf-allowlist-differentials.md)。

## 4. 验证协议

1. 确认语言/运行时与 sink：基线输入、无害探针、错误栈；证明不可信输入进入执行/命令构造。
2. 用最小、只读或受控副作用验证：`id`/文件读/受控回连/权限或 flag；记录请求、输出、回调与命令/表达式。
3. 做负对照：移除输入/换无害表达式/转义/补丁/禁用函数；区分注入成功与仅仅报错。
4. 记录版本、禁用函数/沙箱/容器权限、引号/编码/参数顺序、WAF 边界；本地同环境复现更佳。
5. 若只能盲执行，使用允许范围内的受控回连/文件/时间并多轮确认；不依赖公网回调收集目标数据。
6. 先考虑更便宜路径（读文件、SSTI、SQLi、上传）；不要为了 RCE 做破坏性测试；本地/远端、占位/真实 flag 分开。

## 5. 失败边界与反例

- `disable_functions`、AppArmor/SELinux、seccomp、容器只读/无 shell、LaTeX `shell_escape` 禁用、语言沙箱/安全模式/过滤器会阻断；版本敏感。
- 只回显错误/500、只解析表达式但不输出/执行，不证明任意命令执行；盲执行可能需要出站/文件权限，出站被阻断不等于无注入。
- 引号/换行/空格被转义或 shell 使用参数数组而非 shell 时，元字符无效；需确认调用方式。
- 代码注入 ≠ 命令注入 ≠ SSTI/反序列化；语言/上下文不同，payload 不能跨类照搬。
- 命令成功但进程权限/容器/路径限制导致拿不到 flag；RCE 不等于读目标数据。
- 竞态/延迟/单次异常不能证明执行；避免 DoS、破坏数据、读取无关凭据。
- WAF 拦截/编码错误/语法错误不是成功；不要用公共外连服务接收数据。

## 6. 检查清单

- [ ] 已确定语言/运行时、sink、输入上下文与过滤/WAF 层；与 SSTI/反序列化/SQLi 区分。
- [ ] 已按语言分支检查 eval/管道/参数/文件/模板/扩展面，并核对版本/禁用配置。
- [ ] 已用最小只读/受控效果验证执行，记录请求/输出/回调与负对照。
- [ ] 已检查引号/空格/换行/编码/参数注入等上下文绕过；避免固定 payload 依赖。
- [ ] 记录权限/沙箱/网络/容器边界与本地/远端；未做破坏性/无关数据访问。
