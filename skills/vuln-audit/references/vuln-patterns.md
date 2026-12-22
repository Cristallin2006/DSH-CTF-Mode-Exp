# 漏洞模式检查项清单（vuln-audit 主文档）

每项：**模式／识别信号／怎么查／判定标准／常见误报**。命令均以 `python "$SK/rpc_driver.py"` 为前缀（`SK="$HOME/.dsh/skills/ghidra-core/scripts"`），参数细节见 ghidra-core §5。

快速粗筛入口：`triage` 的 suspicious_imports 六组 + `imports` 全表 → 决定本清单哪些项需要深查。

## 1. 栈溢出（无边界拷贝）

**识别信号**：imports 含 `gets`/`strcpy`/`strcat`/`sprintf`/`scanf("%s")`/`vsprintf`；或伪码中向固定大小栈数组（`local_XX[32]` 类）拷贝的循环无长度判断。

**怎么查**：
```
imports <bin>                       # 先确认危险函数存在
xrefs-to <bin> strcpy               # 找调用点
decompile <bin> <调用者>            # 看源缓冲是否用户可控、有无长度检查
```

**判定标准**：目标缓冲在栈上（`local_*`）+ 源为用户输入 + 无 `strlen`/边界比较 → 命中。存在 `strncpy`/`snprintf`/`fgets` 且 n 来自 sizeof → 安全，不记。

**常见误报**：源是程序内部常量字符串；目标缓冲远大于任何可能输入；n 被正确计算。Canary（`__stack_chk_guard`/`_GS`）不消除漏洞，只降利用成功率——照记，备注保护情况。

## 2. 格式化字符串

**识别信号**：`printf`/`fprintf`/`snprintf`/`syslog` 的第一参数不是字符串字面量而是变量（伪码里 `printf(local_xx)` 或 `printf(param_1)`）。

**怎么查**：
```
xrefs-to <bin> printf
decompile <bin> <调用者>            # 确认 format 参数来源
search-decompiled <bin> "printf\([a-z]"   # 粗筛非字面量 format
```

**判定标准**：format 串含用户输入（read/recv/argv/环境变量）→ 命中。`printf(buf)` 中 buf 为纯内部日志模板 → 误报。Windows 上 `printf(user)` 可致崩溃泄信息，Linux 上 `%n` 可写内存。若 format 不是用于内存破坏，而是把用户字段在 quote/sanitize 之后展开成 shell 命令/日志，查看 §5 的“二次解释链”并参考 [格式展开与引号上下文逃逸](../../pwn-exploit/references/format-shell-quote-injection.md)。

**常见误报**：format 来自配置文件但配置不可控；`printf("%s", user)` 是安全写法（有格式符），别记。

## 3. 堆问题（UAF / double-free）

**识别信号**：伪码中 `free(p)` 之后同函数内继续使用 `p`（读写字段或再 free）；`free` 后指针未置 NULL 且该指针存在于长期存活结构体中。

**怎么查**：
```
xrefs-to <bin> free
decompile <bin> <调用者>            # 顺着 free 后的基本块看 p 的使用
basic-blocks <bin> <函数>           # free 后是否有路径重新引用 p
```

**判定标准**：free 后可达路径上存在解引用或二次 free（且无重新 malloc/置 NULL）→ 命中。free 后立即 `p = NULL` 或函数随即返回 → 安全。

**常见误报**：free 的是局部临时对象且作用域结束；自定义 allocator 的 "free" 语义不同（Go/Rust 二进制不适用本条）。

**利用边界**：崩溃/重复释放被检测不等于不可利用；若 UAF 写可覆盖已释放块的前 16 字节，核对 tcache `key` 检查是否可被清除（版本/布局相关，见 [堆版本证据](../../pwn-exploit/references/heap-version-evidence.md)）。固定地址/静态 glibc/无泄漏环境不要直接套泄漏路线，先按 [固定地址静态目标](../../pwn-exploit/references/fixed-address-static-pwn.md) 实测堆/栈；enclave/TEE 题还要先看宿主 OCALL/edgecall 边界（[RISC-V/Keystone enclave](../../pwn-exploit/references/riscv-keystone-enclave-ocall.md)）。

## 4. 整数溢出（分配前算术）

**识别信号**：`malloc(n)`/`calloc`/operator new 的 size 参数是用户可控值的乘/加运算（`malloc(count * 16)`），且 count 无上限检查；或比较用有符号、索引用无符号导致的回绕。

**怎么查**：
```
xrefs-to <bin> malloc
decompile <bin> <调用者>            # 看 size 表达式与上限检查
search-decompiled <bin> "malloc\(.*\*"    # 粗筛乘法分配
```

**判定标准**：size = f（用户输入） 且 f 可回绕（乘法溢出/加法回绕/负值转巨大无符号） → 分配小块拷贝大量 → 命中。

**常见误报**：count 来自本程序先前校验过的内部状态；表达式在 64 位下不会回绕且输入域已限幅。

## 5. 命令注入

**识别信号**：imports 含 `system`/`popen`/`ShellExecuteA/W`/`WinExec`/`CreateProcessA/W`/`execve` 系；伪码中命令行由 `sprintf`/`strcat`/字符串插值拼出且含用户输入。

**怎么查**：
```
xrefs-to <bin> system
decompile <bin> <调用者>            # 命令行来源是否拼接用户输入
search-decompiled <bin> "system\(|popen\(|ShellExecute"
```

**判定标准**：命令串任意片段来自用户输入且无白名单/转义 → 命中。命令串全为字面量、参数来自固定枚举 → 安全。

**常见误报**：拼接的是程序自身路径/安装目录（仍可能 PATH 劫持，降级为备注）；`CreateProcess` 用独立 argv 而非 shell 串（注入面小很多，降级）。

**二次解释链（quote/sanitize → format/template → shell）**：程序先把用户字段插入日志/审计模板，做了 shell 引号或转义，然后对整串调用 `format`/模板展开，最后交给 `system`/`popen`/shell。检查点：

- 模板里用户可控插槽与引号分支（单引号/双引号/转义规则）；format 在 quote 之前还是之后；
- format 指令是否来自用户输入、消耗哪些参数、输出是否带引号/空格/控制符；
- 是否可用跨请求状态先改变引号上下文、再由另一请求闭合注入；协议响应错误是否仍执行 shell；
- 注入输出是否污染协议 stdout，是否需要重定向/截断模板余部；
- 验证需在真实 `system`/shell 调用点捕获命令，并区分目标进程权限/文件 ACL。

这类缺陷可能完全没有 `%n` 内存破坏，不能因 checksec/内存保护强而漏报。完整方法见 [格式展开与引号上下文逃逸](../../pwn-exploit/references/format-shell-quote-injection.md)；若还需先恢复未知二进制协议/流变换，见 [流变换 oracle](../../pwn-exploit/references/stream-transform-oracle.md)。

## 6. 危险 API 组合（triage 六组升级版）

**识别信号**：triage `suspicious_imports` 的组合命中，而非单组单命中。

**怎么查**：`triage <bin>` 看六组；命中组合后 `xrefs-to` 到具体调用点确认语义。

**判定标准（攻击面信号）**：
- injection ≥2（如 OpenProcess+VirtualAllocEx+WriteProcessMemory+CreateRemoteThread 齐三个以上）→ 进程注入链
- dynamic_loading（LoadLibrary+GetProcAddress）+ network 任一项 → 下载/加载二段载荷嫌疑
- persistence 组任一项 + anti_debug 组任一项 → 驻留+反分析，恶意样本权重上调
- crypto 组 + network 组 → 加密信道/勒索行为候选

**常见误报**：安装程序/更新器天然命中 injection+persistence；调试器/性能工具命中 anti_debug（QueryPerformanceCounter 是计时不是反调试，单独命中降级）。

## 7. 不安全的随机数

**识别信号**：`srand(time(0))` 后 `rand()` 的输出用于密钥/token/验证码/挑战值；或 `GetTickCount` 直接当随机源。

**怎么查**：
```
xrefs-to <bin> srand
xrefs-to <bin> rand
decompile <bin> <调用者>            # rand 输出流向：安全用途 or 游戏逻辑
```

**判定标准**：rand 输出进入密钥派生/口令/token/会话 id → 可预测，命中。仅用于延迟抖动/游戏行为 → 不记。

**常见误报**：`CryptGenRandom`/`BCryptGenRandom`/`getrandom`/`/dev/urandom` 是安全源——看到它们说明作者知道怎么做，反而要重点查有没有**混用** rand 兜底的分支。

## 8. 硬编码密钥/口令

**识别信号**：`.rodata` 中紧邻 crypto 调用（AES/DES/RC4/XOR 循环）的 8/16/24/32 字节常量数组；字符串含 `key`/`pass`/`secret`/`-----BEGIN`/`AKIA` 前缀；XOR 循环里引用的单字节/多字节常量。

**怎么查**：
```
strings <bin> "key|pass|secret|BEGIN"
search-decompiled <bin> "\^ 0x|\^0x"     # XOR 解密例程
decompile <bin> <crypto调用者>            # key 参数来源地址
read-bytes <bin> <地址> <长度>            # 直接提取密钥字节
```

**判定标准**：密钥/口令以明文或可单步还原的编码（单字节 XOR、Base64）存在且用于保护实际数据 → 命中，直接提取为证据。

**常见误报**：字符串里的 "keyboard"/"passport" 等自然语言词；公钥/盐（设计就是公开的，不记）；CTF 题的假 flag 诱饵（多个候选时以最终比较点 xref 为准）。

---

## 9. 两遍解析/校验差异与数值序列化越界

**识别信号**：

- 同一输入存在两套解析/校验/规范化：例如第一遍 parser 建 AST 并检查范围/长度/白名单，第二遍 parser 重新解析并直接求值；或前置过滤器与下游消费者使用不同 lexer/解析库。
- 任意精度整数/大数值结果被逐字节/逐 limb 写入固定栈缓冲区或按结果长度拷贝，写入循环没有长度上限；或十进制/文本数字先被解析成大数，再转换成字节供后续结构使用。

**怎么查**：

```
# 定位两遍入口与检查点
search-decompiled <bin> "range|2147483647|0x7fffffff|strlen|len\|"   # 找范围/长度检查
xrefs-to <bin> <检查函数/回调>
decompile <bin> <调用者>              # 两遍 parser/evaluator 与检查的关系

# 确认数值→字节写入边界
xrefs-to <bin> malloc|memcpy|alloca
decompile <bin> <main/转换函数>        # bigint→bytes/serialize 循环、目标缓冲大小、返回地址偏移
```

**判定标准**：两遍解析对同一输入产生不同值/接受结果，且检查只作用于第一遍的值、危险消费使用第二遍的值 → 差分命中。数值→字节转换写入定长栈缓冲且无容量检查，或目标偏移可由数值大小决定 → 越界命中。需在原件/真实运行上验证；诊断副本不能替代。

**常见误报**：两遍共用同一错误算法（如相同错误除法/取整）时，两遍值一致，不是校验绕过；输入长度/缓冲容量检查可能先拦截，未到达解析或溢出路径；只观察到 P1/P2 数值不同但下游未使用第二遍值/重新校验 → 影响未成立；CET/SHSTK/IBT 的声明不等于实际强制执行。

**方法卡**：[两遍解析/校验差异](../../pwn-exploit/references/two-pass-parser-validator-desync.md)、[大整数/数值序列化溢出与两阶段 ROP](../../pwn-exploit/references/bigint-serializer-rop.md)、[格式化字符串与 GOT 泄漏](../../pwn-exploit/references/format-string.md)、[泄漏寻找](../../pwn-exploit/references/leak-finding.md)。

---

## 10. 固定数组越界、有符号计数/负索引与类型驱动写

**识别信号**：

- 回调/监听器/记录对象含固定长度数组与计数（如 `fields[16]`、`count++`、`fields[count++] = ...`），写入前没有上界检查；数组之后紧跟内嵌结构、计数器、类型表或指针。
- 字段按类型走不同分支（字符串/原始指针、整数经 `atoi` 等转成指针、布尔/枚举）；类型由原始文本/头字段决定，入口还有按原始字节做子串/正则的过滤器。
- 计数检查使用有符号比较（`count > MAX`）或指针计算 `base + stride * (count + k)`；计数可被前序越界写改成负值，从而把后续写入定位到更早的栈帧。

**怎么查**：

```
xrefs-to <bin> <解析回调/监听器构造函数/析构>
decompile <bin> <exitField/exitRow/addRow/print/类型判定函数>   # 写公式、计数更新、类型分支、指针消费
decompile <bin> <原始行过滤器>                                  # 子串/正则/黑名单 vs lexer 规范化
# GDB：在回调/消费者上打印对象基址、数组/嵌入结构偏移、计数、保存 EBP/EIP、canary 位置
```

**判定标准**：无界数组写能覆盖后续被消费的计数/指针/类型表，并构造出 steerable 输入（不是首次越界即崩）；有符号计数检查允许负值，`rowptr`/元素指针落到目标回调帧（canary-less），类型驱动写能写选定整数及程序生成指针，最终控制流/命令执行可重复 → 命中。需在原件与真实运行上验证，并给出正/负差分及 ASLR/清环境证据。

**常见误报**：首次越界崩溃可能是后续消费者读到 NULL/非法指针，不代表可控写；零长度/负长度可能在运行时抛异常，链到不了返回；负计数在 `print` 等循环中可能只是不执行，真正有效的是另一个 `addRow`/索引公式；`uid=0` 若父进程本来就是 root 不证明提权；本地链依赖固定回调帧偏移，换二进制/运行时库需重测。

**方法卡**：[对象数组越界、有符号计数与负索引栈写](../../pwn-exploit/references/object-array-negative-index.md)、[两遍解析/校验差异](../../pwn-exploit/references/two-pass-parser-validator-desync.md)、[自带运行时证据](../../pwn-exploit/references/bundled-runtime.md)、[ROP 与栈控制](../../pwn-exploit/references/rop-and-shellcode.md)。

---

## 11. SYSCALL 入口标志掩码（IA32_FMASK/MSR）篡改与反向复制

**识别信号**：

- 内核模块/驱动包含 `wrmsr` 写 `0xc0000084`（`IA32_FMASK` / `MSR_SYSCALL_MASK`），或允许按位索引/掩码修改它；常见是一次性翻转一位后返回 `-EALREADY`。
- 翻转后用户可置位的 DF/AC/TF/IF 不再在 `SYSCALL` 入口被清除；入口 `entry_SYSCALL_64` 在 copy 路径前没有额外 `cld`，copy_to_user/copy_from_user 的 `rep movsb` 方向随 DF 变化。
- 目标没有常规堆/栈内存破坏接口，只有该 MSR 写；或该原语与 `setxattr` 临时缓冲、IPC copy、pipe ring 等组合出现反向写/栈泄漏迹象。

**怎么查**：

```
# 模块/内核反汇编：wrmsr 0xc0000084、位索引校验、一次性标志、初始掩码
objdump -d -M intel <module>.ko | grep -B8 -A8 -E 'wrmsr|0xc0000084|c0000084'
# 内核入口与 copy 分派：entry_SYSCALL_64 是否有 cld；_copy_from_user 是否内联/out-of-line
objdump -d -M intel vmlinux | grep -n -A20 '<entry_SYSCALL_64>'
# QEMU/GDB：syscall 指令前用户 RFLAGS vs 入口 RFLAGS；root 调试可读 /dev/cpu/0/msr
# 反向复制验证：canary/相邻对象/页缓存回读；带/不带 FSRM 的 copy 分派对照
```

**判定标准**：确认翻转后目标位确实保留进内核（不是 TCG 丢标志/入口清理），且反向 copy 产生可控的栈泄漏/返回地址覆盖或同 cache 堆下溢，并接到明确终点（页缓存/root helper 或 commit_creds+KPTI 返回）；有负对照与多次 fresh boot 证据。若 msr 写不能影响入口、copy 方向不变或目标 panic 在 #DB/早期中断，则未成立。需区分硬件/KVM 与 TCG 仿真器修正，不把本地占位 flag 当真实 flag。

**常见误报**：把一次性原语第二次 `EALREADY` 当不可用；用 glibc 包装触发 DF（包装清 DF）；把 AC=1 当全局关闭 SMAP（CLAC/入口清理）；把 TF/IF 在 `panic_on_warn` 下的 panic 当原语无效；把 TCG 的 DF 丢失当题目不可解，或把修正 TCG 成功说成原平台复现；只命中返回地址标记/KASLR 泄漏就宣称全链成功。

**方法卡**：[IA32_FMASK 位篡改与 SYSCALL 入口标志走私](../../pwn-exploit/references/ia32-fmask-flag-smuggling.md)、[DF 反向复制堆下溢：页缓存写与 root 执行终点](../../pwn-exploit/references/df-backward-copy-pipe-cache.md)、[DF 反向复制栈攻击](../../pwn-exploit/references/df-backward-copy-stack-rop.md)、[内核保护绕过](../../pwn-exploit/references/kernel-bypass.md)。

---

## 通用判定纪律

1. **模式命中 ≠ 漏洞**：每项必须过"用户输入可达性"这关——用 `xrefs-to` 反查调用链，追到 main/recv/read/argv/环境变量才算实。
2. **保护机制记录但不豁免**：Canary/NX/DEP/ASLR/CFG 影响利用难度不影响漏洞存在性，逐项备注。
3. **证据格式**：每个命中 = 地址 + 伪码/汇编摘录 + 输入来源链 + 复现命令。
4. **静态存疑 → 动态验证**：给出建议入口（fuzz harness、Frida hook 点、angr 目标地址），别在静态层硬撑结论。
