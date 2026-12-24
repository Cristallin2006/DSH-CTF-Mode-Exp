# 本 skill 工具入口

按当前问题选择工具，用 --help 查参数；工具是否可用以发现/功能探针为准。

| 脚本 | 用途线索 |
|---|---|
| `scripts/cone_invert.py` | cone_invert.py - 通用锥形反向传播求解器（铁律 6 阶梯 ①'：peel 无递推段/段非目标时的下一档）。 |
| `scripts/peel_inverse.py` | peel_inverse.py - 掩码依赖图 + 滞后-k 可剥离递推判定（铁律 6 工具形态：先剥离，再考虑 z3/SMT）。 |

## Ghidra 外部入口（本机已注册，2026-12-24）

- Ghidra 安装：`/opt/ghidra`（12.1.3，JDK 21）；PATH 包装：`/usr/local/bin/analyzeHeadless`、`/usr/local/bin/ghidraRun`。
- RPC/daemon：`python3 skills/ghidra-core/scripts/rpc_driver.py ensure <sample>`（自动设置 `GHIDRA_INSTALL_DIR`/`JAVA_HOME`、启动 daemon）；host 重载后重新 ensure。`doctor.py --quick` 实测全绿。
- 结论边界：工具在 PATH 中/daemon 启动只证明工具可用，不证明目标分析完成；静态/仿真结果仍需原始语义或动态对照。
