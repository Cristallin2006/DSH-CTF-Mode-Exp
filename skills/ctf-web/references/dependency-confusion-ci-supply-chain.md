# 依赖混淆与 CI/构建链供应链攻击

用于高难度 Web/CI/供应链题：利用内部包名/私有 registry/构建缓存/制品/仓库配置，让他方构建拉取攻击者包或污染产物，进而读构建环境/密钥/代码/flag；含依赖混淆、typosquatting、namespace/registry 接管、CI 缓存/artifact、PR/Workflow/Webhook 链。CI 配置/鉴权缓存基础见 [web-auth-config-ci-cache.md](web-auth-config-ci-cache.md)；多阶段链见 [web-multistage-auth-chain.md](web-multistage-auth-chain.md)；Web3/合约供应链见 [web3-blockchain.md](web3-blockchain.md)。

> 边界：本卡综合 Armour Infosec CC BY 4.0、NoorQureshi/security-skills MIT 与供应链研究（Alex Birsan 等）并**原创改写**；未在单题会话中逐项复现。依赖混淆/构建链攻击会影响真实构建系统与第三方 registry，**只可在自有/授权测试 registry、隔离 CI 或明确授权的 bug bounty/CTF 环境验证**；不写题名/WP/flag/实例地址/凭据；不发布恶意/持久包、不攻击无关构建系统、不窃取真实凭据；仅用无害 marker/受控 OOB 证明并清理。

## 1. 版本与适用性（先核对）

- **生态/解析器**：npm（scoped/unscoped、`.npmrc`、`@scope:registry`、Workspaces）、PyPI（`--index-url`/`extra-index-url`、pip 配置、依赖混淆优先级）、Maven/Gradle（repository order/settings）、NuGet（package sources）、RubyGems、Go modules 等；不同包管理器/版本对“最高版本跨源优先/源顺序/锁文件”的行为不同；**有锁文件/registry pinning/私有 scope/namespace 认领**可阻断。
- **构建/CI**：GitHub Actions/GitLab CI/Jenkins/Azure DevOps/内部构建机；触发器（PR、push、tag、定时、webhook）、缓存（依赖/构建缓存/artifacts）、secrets/环境变量、OIDC token、制品库、部署凭据、构建日志/测试输出、工作流权限（`GITHUB_TOKEN` 读/写、pull_request_target）；版本/托管/配置决定可利用性。
- **包仓库/批准**：公共 registry 是否允许同名发布、内部名称是否可猜测/泄漏、包发布是否需审批/命名空间保护、是否允许 install scripts（npm postinstall、pip setup.py）；现在许多 registry/组织默认防护（scope、private registry 强制、allowlist）；不要假设依赖混淆默认成功。
- **仓库/供应链**：内部包名/版本可从 `package.json`/lockfile/requirements/pom.xml/Go.mod、JS bundle/source map、错误、公开仓库、CI 日志、`.npmrc`/registry 配置泄漏；typosquatting/品牌名/依赖混淆；PR 分支/依赖 bot/上游包接管；版本/审计工具；无单 CVE；复核触发：registry 配置/包管理器版本、CI 平台策略、包发布权限、构建配置变化。
- **不适用/已防护**：registry pinning、scoped registry、私有 namespace、禁止公共源、锁文件+完整性、禁止 install scripts、审批/allowlist、CI 最小权限/无 secret/隔离、只读构建；不要对真实用户/组织发布包。

## 2. 找内部包名/构建面

- 泄漏源：公开仓库/manifest/lockfile/`requirements`/`pom.xml`/Go.mod、JS bundle/source map、错误/堆栈、CI 配置/日志、构建产物/缓存、`.npmrc`/pip.conf/Gradle settings、README/文档、包名模式（`@company/*`、`internal-*`、公司域名反转）。
- 判断内部 vs 公开：名称在公共 registry 是否未认领/可发布；内部版本/依赖范围；是否 scoped/namespace 受保护；目标是否真会从公共源解析；构建/安装触发点。
- 构建面：CI 配置（workflow/pipeline）、触发条件与权限、缓存 key/恢复、artifact 上传/下载、secrets 使用、部署步骤、PR/分支保护、第三方 action/plugin/依赖、构建日志可见性、OIDC/云角色。
- 基线：在自有测试 registry/CI 复现正常构建/依赖解析；记录包管理器/版本/源顺序/锁文件/缓存/权限；不要直接对目标构建系统做破坏性实验。

## 3. 利用路径

- **依赖混淆（授权/良性证明）**：识别未认领内部包名；在自有/授权测试环境（或明确允许的 bounty/CTF 靶场）发布**良性 marker 包**（高版本；install hook 只做 OOB/写唯一标记，不执行破坏）；触发/等待目标构建解析 → 证明构建拉取并执行/回调；记录实际构建上下文（主机/用户/环境标记），不外传真实 secrets；测试后删除包/版本并清理。
- **namespace/typosquatting**：scoped 包 scope 未认领、包名同形/拼写/分隔符（`-`/`_`/大小写）混淆、私有包上游被接管/放置同名公共包；仅在授权范围与规则允许下验证；不冒充真实供应商/用户。
- **CI 缓存/artifact 污染**：缓存 key 可预测/跨分支共享、artifact 未签名/校验、依赖缓存可投毒、构建产物可被替换、PR 可写缓存/artifact；污染后验证下游构建/部署使用被污染产物；只做最小标记/受控构建，不破坏真实部署。
- **工作流/触发器**：PR 触发权限、`pull_request_target`/工作流注入、分支/标签保护、webhook/仓库权限、CI token 过度权限、secrets 输出到日志/测试；结合 [web-auth-config-ci-cache.md](web-auth-config-ci-cache.md)、[gateway-session-boundary.md](gateway-session-boundary.md)；证明读/写权限/flag。
- **包/依赖入口到执行**：install scripts（npm/pip/setup.py）、构建插件、代码生成、测试框架、依赖工具；注意现代防护/沙箱/审批；目标是证明构建链接受/执行或污染，不是无差别投毒。
- **仓库/发布链**：内部 registry 认证弱、token 泄漏、发布权限缺失、包版本/制品签名缺失、上游依赖/维护者被接管；只在授权环境验证；不要攻击真实维护者/公共包。
- **与 Web/云链结合**：构建环境通常含云凭据/registry token/部署权限/源码；拿到构建后按 [cloud-ssrf-internal-chains.md](cloud-ssrf-internal-chains.md)、[web-multistage-auth-chain.md](web-multistage-auth-chain.md) 验证；仅取题面所需。

## 4. 验证协议

1. 明确授权/范围/规则（尤其包发布/CI/真实构建）；优先自有 registry/隔离 CI/题面靶场；记录生态/版本/源配置/锁文件/CI 平台/权限。
2. 证明内部包名/解析路径：包在公共源未认领、构建会从公共源解析、install script 可执行；负对照（registry pinning/scoped/锁文件/禁止 scripts/审批）使回调消失。
3. 良性 marker/OOB：只证明解析/执行/构建上下文，不执行破坏性代码/不窃取真实 secrets；不把真实凭据写入包/日志/报告；测试后删除包/版本、清理缓存/artifacts。
4. CI 缓存/artifact/PR 链：用最小标记验证污染路径与下游使用；负对照（隔离缓存/签名/只读/最小权限/审批）；不破坏真实部署/数据。
5. 记录实际影响（构建执行/凭据权限/源码/flag）、时间线、版本/配置、清理与边界；本地/隔离 vs 目标、占位/真实 flag 分开。
6. 不攻击无关组织/公共包/维护者；不留下持久包/后门；发现真实漏洞按授权流程报告并谨慎处理。

## 5. 失败边界与反例

- 严格 registry pinning、scoped registry、私有 namespace、公共源禁用、锁文件/完整性、禁止 install scripts、审批/allowlist 会阻断依赖混淆；不要假设“版本高就必拉”。
- 构建环境可能无网络/无 secret/只读/沙箱/无 install scripts；CI 缓存分区/签名/权限收紧/PR 隔离会阻断；版本/平台敏感。
- 包名泄漏不等于可利用；需要公共源未认领 + 解析优先级 + 触发构建；目标可能不安装该包/不执行 scripts。
- CI/PR 注入依赖平台配置/权限/事件类型；现代托管 CI 有缓解；单次失败/构建失败不证明利用。
- SSRF/供应链的 OOB 可能来自 scanner/安全工具/缓存；需唯一 marker 与目标构建证据；不要误判。
- 不要发布真实恶意包/持久后门/攻击公共 registry；不要读取无关 secrets/源码/用户数据；不要 DoS/破坏构建。
- 研究/课程中的包名/组织/构建系统仅作方法参考；不要套用旧漏洞/未授权目标；旧依赖混淆示例不代表现代默认。

## 6. 检查清单

- [ ] 已确认授权/规则、生态/包管理器/源配置/锁文件/CI 平台/权限与版本边界。
- [ ] 已找内部包名/公共源状态/构建触发/缓存/artifact/PR 面，并验证解析路径。
- [ ] 已用良性 marker/隔离 CI 证明构建拉取/执行或污染，做 pinning/锁/权限/隔离负对照。
- [ ] 已最小化收集/保留数据，证明影响/flag；未发布恶意持久包/攻击无关系统。
- [ ] 已清理包/缓存/artifacts/测试状态；本地/隔离 vs 目标、占位/真实 flag 分开。
