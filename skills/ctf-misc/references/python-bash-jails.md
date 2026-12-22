# Python / Bash 沙箱与受限解释器

用于 pyjail/bashjail/受限 shell/语言沙箱题：先识别版本、过滤与可达对象，再选逃逸/oracle/读文件路径。编码/媒体见 [encodings-media.md](encodings-media.md)；游戏/VM/约束见 [games-vms-constraints.md](games-vms-constraints.md)；Web 注入/认证见 [ctf-web](../../ctf-web/SKILL.md)。

> 说明：由仓库 legacy `ctf-misc/pyjails.md`、`bashjails.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。仅用于授权 CTF 沙箱/题面；不用于未授权主机逃逸。

## 1. Python jail

- **识别**：Python 版本/实现（CPython/PyPy）、`eval/exec` 或自定义解释器、禁用节点/名字/字符/括号/引号、builtins 裁剪、audit hook/沙箱、可读文件/环境/模块、超时/长度限制。
- **探测**：基础表达式/类型/属性/下标/推导式/异常/导入；允许的 builtins/模块；`().__class__.__base__.__subclasses__()`、`__globals__`、`__builtins__`、`__import__`、`open`、`os`/`sys`、warnings/help/breakpoint 等可达性；黑名单字符/关键词绕过。
- **构造**：无引号/无括号/无下划线等约束下构造字符串（hex/octal/chr/bytes/格式化/拼接/Unicode/转义）；通过类层级/函数闭包/模块对象取 `os`/`open`；`compile`/`exec`/`eval` 绕过 AST 过滤；NFKC/数学字母/Unicode 规范化差异；审计 hook/异常/oracle 交互。
- **Oracle 型**：不可直接回显时用布尔/时间/异常/输出 oracle 做二分/线性/编码搜索；控制请求预算并验证假设；区分“过滤拒绝”与“执行结果”。
- **验证**：读取目标文件/执行命令/获得 flag/目标接受；记录 Python 版本、过滤、可达链、请求/响应；负对照（原始过滤/无 builtins/严格白名单）。

## 2. Bash jail / 受限 shell

- **识别**：允许字符集/命令白名单/路径限制；`rbash`/`bash -r`/自定义 wrapper；`eval` 上下文；变量展开/通配/重定向/命令替换/算术/历史/环境；是否能执行内置命令/TCP/读文件；`$0`、`$#`、`${##}`、PID、ANSI-C 引号、八进制、`$IFS`、`$(<file)`、`source`/`.`、`printf`/`echo`、`HISTFILE`、`exec` 等。
- **构造**：受限字符下用 `$#`/`${##}`/PID/环境变量构造数字/字母/路径；通配/glob 拼命令；ANSI-C/八进制/十六进制；参数展开/子串/替换；内置命令替代外部命令；HISTFILE/错误信息/重定向读文件；受限 shell 内发现服务/flag 进程/可用二进制。
- **注意**：不同 bash 版本/配置（`rbash`、`POSIX`、`sh`/`dash`）行为不同；先发探测字符/命令；记录字符集与可用展开；不要把本地 shell 结论直接套目标。
- **验证**：读文件/执行/回连/flag；最小命令与可复现输出；负对照（字符白名单/无 eval/无读写权限）。

## 3. 边界与检查

- 常见失败：版本差异（f-string/walrus/Unicode/audit/`breakpoint`）；过滤器只挡字符串不挡对象；`open`/`os` 不可达但 `subprocess`/`__loader__` 可用；命令替换/引号/换行被过滤；rbash 限制 `cd`/`/`；环境变量/PATH/内置命令差异；oracle 噪声/超时/请求限制。
- 边界：真正无 eval/无文件权限/严格 seccomp/容器隔离可能阻断；沙箱逃逸≠宿主机逃逸；仅授权范围；不扫描无关主机/隐私；不保留题名/flag/地址。
- 检查清单：
  - [ ] 已识别语言/版本/过滤/可达对象/oracle 与限制。
  - [ ] 已系统探测绕过/对象链/字符串构造/受限 shell 展开，并记录可用面。
  - [ ] 已用最小 PoC 证明读文件/执行/flag 与目标接受；做过滤/版本负对照。
  - [ ] 未超出授权沙箱/题面；未保留无关凭据/数据。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **pyjail**：quine/上下文探测、name mangling、decorator-based escape（无调用/引号/等号）、`__loader__` 链、walrus 重赋值、octal/magic comment、`dir()` 绕过 `__class__` 黑名单、Mastermind 式字符/位置 oracle、服务端通信、magic file ReDoS、环境变量 RCE、多阶段类属性持久化；与 [games-vms-constraints.md](games-vms-constraints.md) 的 vim/Lua/Ruby/C 沙箱互补。
- **bash jail**：`$'\...'` 八进制、允许变量集的 `LD_PRELOAD`、`/dev/tcp` 外传、echo-only 逐层逃逸、关闭 stdout 的 `` 截断、受限 vim/rvim；先确认 bash/sh/dash 与可用展开。
- **边界**：版本/audit hook/容器/seccomp/只读文件系统可阻断；仅授权沙箱；不保留无关凭据。
