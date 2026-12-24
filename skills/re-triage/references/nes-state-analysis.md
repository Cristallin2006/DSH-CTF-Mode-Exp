# NES/6502 游戏状态分析：状态写点、帧步进与注入验证

用于 iNES/6502 游戏 ROM（胜利/失败/隐藏画面由 RAM、PPU、输入或存档状态决定）的逆向：先用带 CPU/RAM/PPU 调试器的模拟器建立可复现基线，再定位状态读写点与画面渲染路径，最后在**未修改 ROM**上做单变量注入/原程序显示验证与负对照。目标是证明“该状态能触发原程序校验/画面”，而不是只看到一张偶然截图。相关：[Game Boy/SM83 动态分析](../../re-dynamic/references/gameboy-sm83-mame.md)、[游戏状态派生加密 flag](../../re-dynamic/references/state-derived-encrypted-flag.md)、[Unity 运行态字段](unity-runtime-fields.md)、[游戏壳 pwn](../../pwn-exploit/references/game-pwn.md)、[验证/诱饵 triage](../../re-dynamic/references/verification-decoy-triage.md)。

> 边界：不写题名、ROM 哈希/地址、按键序列或目标字符串；不同 ROM/mapper/模拟器/PPU 行为不同，不能照搬地址。原地注入/补丁只作干预验证；正常输入可达性要单独证明；无平台/远端验收须标注。

## 1. 识别信号与前置

- `.nes`/iNES 文件（16B 头 + PRG/CHR、mapper 号、镜像方式）；游戏循环有输入读取、计分/生命/关卡/道具状态，或胜利/隐藏画面由某状态比较/渲染决定。
- 正常游玩难以达到状态（高门槛/不可达/隐藏触发）；字符串/图块/坐标/密码表/etc. 是线索但非明文答案。
- 可用模拟器：MAME（debugger/Lua、headless/脚本）、FCEUX/Mesen/RetroArch 等带 CPU/RAM/PPU 观察、存档与帧步进的实现；需要截图时用固定渲染环境与 ROM 副本。

## 2. 环境与基线（先固定可控条件）

1. 记录 ROM/文件名 SHA-256、iNES 头（mapper/PRG/CHR/镜像）、模拟器名称与版本、启动参数、是否 headless/显示后端；用只读副本。
2. 保存同一基线存档/即时存档；确认输入映射、帧率/步进、画面输出稳定；先运行**未修改游戏**，记录正常入口/移动/失败/胜利行为与画面。
3. 若只做 headless 加载/自动化，先确认模拟器可读 ROM、可推进帧并稳定退出（例如 MAME 0.264 可带 `-cart <rom> -seconds_to_run` 在无显示/无音频下运行 iNES；是否支持所需调试/Lua API 需按当前版本核对）。不要拿“能启动”当“能注入/能验证”。

## 3. 定位状态与比较/渲染路径

- **静态**：复位/NMI/IRQ 向量、主循环、输入读取（手柄寄存器/内存映射）、状态结构（计数器、生命、分数、关卡、标志位）、胜利/失败分支、字符串/图块/字体/tilemap/调色板数据；注意 6502 的间接寻址、零页/镜像 RAM、bank 切换。
- **动态**：在可疑 RAM/PPU 地址上设读/写 watchpoint；按帧记录 PC、读写值、计数器变化；从胜利画面/绘制写入/终止分支反向找状态读点，找谁更新、何时比较、比较门槛。
- **画面与字符**：nametable/OAM/pattern table/调色板、tile 索引→字符/图块映射；必要时导出 VRAM/nametable 或截图；滚动/窗口/隐藏区域可能使单张截图不完整。
- **可达性**：分析状态更新函数与输入路径，判断目标状态是否属于正常输入可达集合；无法达到时明确记录“注入/模拟验证”，不宣称自然通关。
- 若存在加密/派生目标（分数/状态→seed→解密显示），按 [state-derived-encrypted-flag.md](../../re-dynamic/references/state-derived-encrypted-flag.md) 处理，不在 NES 卡里重复。

## 4. 注入/补丁验证与原程序显示

1. 从同一基线存档出发，每次只改一个 RAM 地址/状态字段，其余输入、帧数、随机状态固定。
2. 做三组以上对照：未改、目标值、相邻值/错误值；步进足够帧让主循环执行比较与渲染（只跑三帧未见画面不能判“未通关”）。
3. 以**原 ROM 自身的比较/分支/渲染**结果为准：原游戏进入胜利/隐藏画面、屏幕出现目标文字/图案，保存截图与 RAM 差分；若用补丁推进场景/输入，记录补丁差异、原始副本与回滚，验收回到未修改 ROM 的校验/显示（必要时仅保留最小状态注入）。
4. 负对照：不注入/错误状态不胜利、不显示目标；仅改显示缓冲/字体而不满足校验不算通过；不要全 RAM 赋常数后用偶然画面推断规则。
5. 多次独立启动/存档复现；记录 ROM/模拟器版本、地址/读写点、帧数、截图与哈希。

## 5. 失败边界

- mapper/ROM 版本、PRG/CHR bank、镜像/内存映射、PPU 时序与模拟器实现不同 → 地址/画面/时序漂移；换 ROM 或模拟器需重测。
- 单张截图可能只有部分图块/滚动区域，或调色板/隐藏 OAM 导致误读；需要多视角/VRAM 导出/字体映射复核。
- 只改最终显示缓冲或单一胜利标志，可能绕过原程序校验；必须证明写点/比较/原程序路径，区分“显示出现”与“合法通关/平台接受”。
- 注入成功不等于自然输入可达；若输入/状态像集排除目标，明确写“注入验证 + 无法自然通关”，不伪造正常通关。
- 模拟器存档/状态可能包含旧状态；多帧后可能被覆盖；headless 无渲染但逻辑仍在运行，不能只看窗口/日志。

## 6. 检查清单

- [ ] ROM/mapper/模拟器版本与 SHA 已记录，使用只读副本与固定基线？
- [ ] 未修改原游戏基线（输入/画面/失败/胜利）已记录？
- [ ] 已定位状态读点/写点、比较门槛与胜利/隐藏画面渲染路径？
- [ ] 单变量注入/三组对照与足够帧步进完成，原程序校验/显示有证据？
- [ ] 负对照（未注入/错误值/仅改显示）不通过？
- [ ] 正常输入可达性/不可达边界已证明并写入结论？
- [ ] 环境/版本差异、注入 vs 自然通关、无平台验收已标注？

## 7. 相关卡

[Game Boy/SM83 动态分析](../../re-dynamic/references/gameboy-sm83-mame.md)、[游戏状态派生加密 flag](../../re-dynamic/references/state-derived-encrypted-flag.md)、[Unity 运行态字段](unity-runtime-fields.md)、[Unity 场景探索](unity-scene-exploration.md)、[游戏/VM/约束](../../ctf-misc/references/games-vms-constraints.md)、[游戏壳 pwn](../../pwn-exploit/references/game-pwn.md)、[验证/诱饵 triage](../../re-dynamic/references/verification-decoy-triage.md)、[固件与 OTA 校验链](firmware-keymat-ota.md)
