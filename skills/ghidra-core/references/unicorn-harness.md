# Unicorn 整程序仿真 harness：工具入口

用于把 PE/ELF 映进 Unicorn、补 IAT/导入桩、从 main 或校验点跑程序、喂 stdin，并在成功/失败点断下；适合 Rust/Go 重内联、“main 即校验体”、需绕过真实环境噪声的逆向题。**完整决策边界、装载/桩/断点配方与失败边界**见 [re-dynamic/unicorn-harness.md](../../re-dynamic/references/unicorn-harness.md)；异常驱动自修改 VM/输入门恢复见 [unicorn-sigtrap-trace-gates.md](../../re-dynamic/references/unicorn-sigtrap-trace-gates.md)。

## 何时使用
- 程序可在无真实 OS/网络依赖下运行核心逻辑，需可重复地观察输入→约束/分支/输出；
- 需在函数/指令级打桩、捕获内存/寄存器轨迹或缩短真实运行路径。

## 边界
- 仿真结果只支持“该模型/该输入/该环境”；syscall/异常/TLS/线程/反调试/时间等语义可能与真实平台不同；
- 仿真候选必须回未修改原程序验证；注入/强制状态只作观察假设，不作最终接受证据。详见上述完整卡。
