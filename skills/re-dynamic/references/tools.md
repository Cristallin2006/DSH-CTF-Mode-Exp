# 本 skill 工具入口

按当前问题选择工具，用 --help 查参数；工具是否可用以发现/功能探针为准。

| 脚本 | 用途线索 |
|---|---|
| `scripts/worker_snapshot.py` | Linux 明确 PID/根进程的只读身份、socket inode 与 ELF load-bias 观察；不选最新 PID、不 attach/kill。 |
| `scripts/observation_receipt.py` | 整理已保存输出的候选及来源；不执行命令、无默认 flag 格式或接受升级。 |
| `scripts/windows_debug.py` | 原生 Windows x64 Python 调试自建 x64/WOW64 进程；寄存器/栈快照/模块/异常与只读策略查询，不 attach 或修改策略。 |
| `scripts/frida_time_hook.py` | 覆写指定时间 API；自检与目标命中分开，不覆盖全部随机源。 |
| `scripts/gdbkit.py` | gdbkit.py - gdb python 插桩公共库（re-dynamic）。 |
| `scripts/layer_dump.py` | layer_dump.py — 分层运行时解密样本的「gdb 断点 dump → objdump → strings」一条龙。 |
| `scripts/nes_state_probe.py` | Validate a debugger-assisted NES one-byte RAM experiment and hash artifacts. |
| `scripts/oracle.py` | oracle.py - function-level oracle + breakpoint memory dump. |
| `scripts/oracle_family.py` | oracle_family.py - 打桩 oracle 家族：单因子隔离（铁律 14 判定性实验的批量形态）。 |
| `scripts/program_oracle.py` | Verify one unchanged target with baseline, positive and negative controls. |
| `scripts/win_gui_drive.py` | win_gui_drive.py - Windows GUI 消息驱动 oracle（驱动模态对话框 GUI 批量试输入）。 |
| `scripts/windows_oracle_receipt.py` | Bind observed Windows runs to a sample and evidence files; never infer acceptance. |

## 可查询契约与回执

- `oracle.py`、`frida_time_hook.py`、`layer_dump.py`、`local_bv_check.py --describe`：离线查询支持范围和结论边界。
- `oracle.py --check`：验证本次调用，并在所选解释器探测 Qiling/rootfs；不执行目标。配置见 function-oracle.md。
- `frida_time_hook.py --check`：保留所选运行模式/参数，检查参数与 Frida 导入；不附加进程或探测设备。`--list` 仍只生成脚本。
- `layer_dump.py --check`：验证本次路径、地址与工具发现；不启动 GDB。地址是运行时 VA，不自动重定位。
- `local_bv_check.py`：只求解声明的模型，无二进制执行；`ok=true` 仍需检查具体 status。

Frida 回执分开 installed、selfcheck、hits、selfcheck_hits、js_errors、cleanup_errors。零目标命中只表示未观察到；等待窗口到期为 partial/inconclusive。只清理本次 spawn 的进程，attach 不终止既有进程。非 Windows spawn 不捕获 stdout，pattern_match 无法据此判断。`--out` 保持生成物目录含义。

layer_dump stdout 改为 JSON 回执，退出码保留 0/2/3/4。`--out` 可保存回执；旧的人类文本消费者需改为读取 artifacts。只将本次临时目录中、断点命中后生成且长度正确的文件登记为 observed。部分 dump 可交付，但退出 4；未产生的输出路径可能仍有旧文件，不能当作本次证据。`--disasm-machine` 默认 i386:x86-64，其他架构须显式选择；线性反汇编不证明 CFG。

这些工具不会自行决定下一种分析方法或判断目标接受。简单实验无需强制绑定项目状态库。

## 外部运行时 / Wine / 虚拟机 / Windows 宿主（2026-12-25 本机已注册）

| 工具 | 入口 | 用途与边界 |
|---|---|---|
| Wine 9.0 + winetricks | `/usr/bin/wine`、`/usr/bin/winetricks`、`/usr/bin/wineserver`；`Xvfb`/`xvfb-run` | WSL 运行 PE 原程序/console oracle（`wine cmd /c echo` 已实测）；用隔离 `WINEPREFIX`，不污染用户 prefix；GUI 需 Xvfb；不把 Wine 行为等同原 Windows |
| QEMU/KVM | `/usr/bin/qemu-system-x86_64`、`qemu-system-aarch64`、`qemu-img`、`qemu-nbd`、`qemu-user-*`、`/dev/kvm`、OVMF、`swtpm` | 隔离 VM/固件/异架构；KVM 可用优先 `-enable-kvm`；`windows_vm_ctl.py` 走 QEMU HMP；不把本地 VM 当远程目标 |
| Windows 宿主 VMware | `/usr/local/bin/vmrun` → `vmrun.exe`；已有 Win11/Kali VM；当前 0 运行 | 可 `vmrun list`/按需操作；**未经明确许可不得启动/挂起/停止用户已有 VM**；优先快照；不把 Windows VMware 与 WSL QEMU 混作同一环境 |
| Windows kernel lab 缓存 | `windows_lab_assets.py` / `windows_vm_ctl.py` | 13 条缓存：PDB/kernel 可用；Win11 ISO 不完整（7.75/8.23GB）、损坏/部分 ISO/WIM/disk 隔离；装 VM 前先重下校验；`swtpm` 已装 |
| 其它 | `libvirt/virt-install`、`virtiofsd`、`guestfish` 未装（QEMU 直接启动已够用）；Docker 在 WSL 不可用；Android ES3.2 仍需真机/兼容镜像 | 缺失是可选能力，不是“没有 VM 工具” |

工具可用性以 `doctor.py --quick` 与 `analysis-session discover` 实测为准；VM/Wine 结果仍受版本/宿主/原程序差异限制。
