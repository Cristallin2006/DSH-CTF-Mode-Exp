# 加密算法识别：Ghidra/二进制侧入口

用于在静态 Ghidra 分析中从常量、API、表结构生成“加密算法候选”，再把候选交给 Ghidra 静态语义与动态/数学验证。本卡是 `ghidra-core` 的入口指针：**完整指纹、常量表、使用点核对与失败边界**见 [ghidra-static/crypto-ident.md](../../ghidra-static/references/crypto-ident.md)；需要动态 oracle/脚本时按需加载对应 re-dynamic 卡。

## 何时使用
- 二进制中出现大整数/模幂、AES S 盒/轮常量、SHA/MD 初始值、有限域/矩阵/置换表，需先给出候选算法；
- 有 Ghidra 项目/反编译结果，需要把“常量命中”转成可验证的调用点与参数假设。

## 边界
- 常量/API 命中只给候选，不证明算法、密钥派生或完整模型；必须结合消费者、参数、输出与独立复算核对。
- stripped/静态链接/自定义变体可能无符号或改常量；动态/数学验证与失败边界以 [ghidra-static/crypto-ident.md](../../ghidra-static/references/crypto-ident.md) 为准。
