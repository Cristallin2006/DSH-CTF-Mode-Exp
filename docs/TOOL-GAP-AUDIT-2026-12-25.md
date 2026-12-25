# 工具缺口审计：Wine / 虚拟机 / Windows 宿主（2026-12-25）

针对用户问题：“看看还差不差什么工具，比如虚拟机之类的；我记得 WSL 有 Wine，不知道注没注册。”本页记录本机实测、注册状态、本轮补齐项与剩余缺口。只做工具层与 skill 工具入口，不操作微信/桌面客户端，不启动用户已有 VM。

## 1. 结论

- **Wine 一直在，且已注册**：`/usr/bin/wine`（wine-9.0，wine32/wine64 已装）；`doctor.py --quick` 的 `TOOL_REGISTRY_LINUX` 有 `wine`（tier A，`available`）；本轮之前它**没有**出现在 `/root/.dsh/runtime/environment.json` 与 `re-dynamic/references/tools.md`，容易“看起来没注册”，本轮已补齐。
- **WSL 的 VM 主力也在**：QEMU 8.2.2、KVM（`/dev/kvm`，48 个 vmx 标志）、OVMF、`qemu-img`、`qemu-user`（x86_64/aarch64/arm/riscv64）、`qemu-nbd`、`windows_vm_ctl.py`/`windows_lab_assets.py` 均已注册；本轮补装 `swtpm`、`qemu-system-arm/aarch64`、`winetricks` 并注册。
- **Windows 宿主 VMware 也可用**：VMware Workstation 已装；本轮新增 `/usr/local/bin/vmrun` 包装并注册；`vmrun list` 显示 0 个运行中 VM；已有 5 个 `.vmx`（Win11/Kali 等），**未启动/未挂起/未停止任何用户 VM**。
- **真正缺口不是“没有 VM 工具”**：
  1. Windows kernel lab 的 Win11 评估 ISO **不完整**（7.75/8.23 GB），损坏/部分 ISO、WIM、磁盘在隔离区；PDB/kernel 缓存可用；装 VM 前需重下并校验；
  2. Android ES3.2：仍无真机/兼容镜像，AVD guest GLES 最高 3.1；
  3. 可选：`libvirt/virt-install/virt-manager`、`virtiofsd`、`guestfish`、`VBoxManage`/Hyper-V CLI、Docker（WSL 不可用，Docker Desktop 停止）、FModel/UAssetAPI/UnrealPak——不影响当前 QEMU/Wine 路线。
- **注册修补**：doctor 新增 `winetricks`、`qemu-system-aarch64`、`qemu-nbd`、`vmrun(windows-host)`；`swtpm` 已装并从“未装”变为 available；`wine` 补“已实测”说明；runtime environment、`re-dynamic/references/tools.md`、`ctf-supervisor` 规则 23、`tests/toolchain-registration.mjs` 同步。

## 2. 实测清单

| 工具/能力 | 实测 | doctor | 备注 |
|---|---|---|---|
| Wine | `/usr/bin/wine` 9.0；`WINEPREFIX=/tmp/wine_audit wine cmd /c echo wine-ok` → `wine-ok`（已清理临时 prefix） | `wine` available（tier A） | 用隔离 prefix；GUI 需 Xvfb；PE 行为不等同原 Windows |
| winetricks | 20240105；`/usr/bin/winetricks` | 本轮新增 available（tier B） | 按需安装 DLL/字体；不要污染用户 prefix |
| Xvfb / xvfb-run | `/usr/bin/Xvfb`、`/usr/bin/xvfb-run` | available | Wine GUI/无头 oracle |
| QEMU 全系统 | `qemu-system-x86_64`、`qemu-system-aarch64`、`qemu-system-arm` 8.2.2 | `qemu`/`qemu-system-aarch64` available | KVM 优先；无 KVM 用 TCG |
| QEMU 用户态 | `qemu-x86_64`、`qemu-aarch64`、`qemu-arm`、`qemu-riscv64` | `qemu-user` available | 异架构 ELF；非全系统 |
| QEMU 磁盘/固件 | `qemu-img`、`qemu-nbd`、OVMF `/usr/share/OVMF/OVMF_CODE_4M.fd` | available | 本轮补 `qemu-nbd` 注册 |
| KVM | `/dev/kvm`，48 vmx；24 核 / 21 GiB / 758 GiB 可用 | `kvm` available | 宿主资源足够启 VM |
| TPM 模拟 | `swtpm` 0.7.3 | 本轮由 not installed → available（tier C） | Win11 TPM/Secure Boot 实验 |
| Windows kernel lab 辅助 | `windows_vm_ctl.py`（HMP 截图/按键）、`windows_lab_assets.py`（缓存校验） | 在 doctor refs/注册；`windows-lab-tools` 测试通过 | 不自动启动/停止 VM |
| Windows 宿主 VMware | `vmrun.exe`；`/usr/local/bin/vmrun`；`vmrun list` → 0 running；5 个 `.vmx` | 本轮新增 `vmrun(windows-host)` available | 现有用户 VM（Win11/Kali 等）；**未经许可不启动/挂起/停止** |
| Windows lab 缓存 | 13 条：Win11 ISO incomplete（7.75/8.23GB）；corrupt/partial ISO/WIM/disk quarantine；PDB/kernel preferred | `windows_lab_assets.py verify/list` | 暂不可用于完整 Win11 VM 安装；先重下校验 |
| Docker | WSL 内 `docker` 不可用；Windows Docker Desktop 停止 | — | 非当前必需 |
| Android ES3.2 | AVD guest GLES 最高 3.1；无真机 | 工具可用但运行时 blocked | 仍是真实缺口 |
| UE 可选工具 | FModel/UAssetAPI/UnrealPak 未装；`retoc`/`repak`/Oodle 已注册可用 | 已注册 | 当前 payload 提取够用 |

## 3. 本轮改动

- 安装：`winetricks`、`swtpm`、`qemu-system-arm`（带 `qemu-system-aarch64`）；apt update 代理 502 但安装成功；QEMU 8.2.2 小版本更新到 `+ds-0ubuntu1.20`。
- 入口：`/usr/local/bin/vmrun` → Windows VMware `vmrun.exe`；只读测试 `vmrun list`。
- 注册：
  - `skills/ghidra-core/scripts/doctor.py`：新增 `winetricks`、`qemu-system-aarch64`、`qemu-nbd`、`vmrun(windows-host)`；`swtpm` 已装；`wine` 标注实测；
  - `/root/.dsh/runtime/environment.json`：`tools.emulation`、`tools.windows_host_vmware`、`tools.windows_lab_assets`、`tools.missing_optional`；
  - `skills/re-dynamic/references/tools.md`：Wine/winetricks/QEMU/KVM/VMware/Windows lab 入口与边界；
  - `ctf-supervisor` 规则 23：已知安装/禁止“只凭 command -v 判缺失”，补 Wine/VM/VMware/缓存状态；
  - `tests/toolchain-registration.mjs`：检查新条目的 doctor/文档注册。
- 未做：未启动/挂起/停止任何用户 VM；未改 Windows VMware 配置；未下载 8GB ISO；未操作微信。

## 4. 仍缺/下一步（按需）

1. **Windows kernel lab VM**（如要做 Windows 内核/驱动）：重下官方 Win11 评估 ISO（约 8.23GB），校验后替换 incomplete/quarantine；用 QEMU/KVM + OVMF + swtpm + `windows_vm_ctl.py`；保留本地 VM 非远程目标的边界。已有用户 VMware VM 可复用，但需明确许可并优先快照。
2. **Android ES3.2 / 原程序 E3**：真机或 Windows 侧兼容模拟器；当前缺设备，不是缺工具。
3. **可选工具**：`libvirt/virt-install/virt-manager`（GUI 管理）、`virtiofsd`（共享目录）、`guestfish`、`VBoxManage`/Hyper-V CLI、FModel/UAssetAPI（深度 UE 资产）；按任务需要再装，不影响当前 QEMU/Wine 路线。
4. **Wine 使用规范**：隔离 `WINEPREFIX`、Xvfb 无头、记录 wine 版本/依赖；不把 Wine 当 Windows 内核/原平台验收。

## 5. 复现命令

```bash
python3 /root/src/DSH-CTF-Mode-Exp/skills/ghidra-core/scripts/doctor.py --quick
wine --version; WINEPREFIX=/tmp/wine_audit wine cmd /c echo wine-ok; rm -rf /tmp/wine_audit
winetricks --version; swtpm --version; qemu-system-aarch64 --version
vmrun list
python3 /root/src/DSH-CTF-Mode-Exp/skills/pwn-exploit/scripts/windows_lab_assets.py verify --json
node /root/src/DSH-CTF-Mode-Exp/tests/toolchain-registration.mjs
```
