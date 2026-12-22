> **Experimental standalone branch:** this repository is the isolated experiment for [DSH-CTF-Mode](https://github.com/Cristallin2006/DSH-CTF-Mode). It runs the dedicated `ctf-mod-exp` profile (default port 3081) with a pinned `supervised` route and `ctf-exp` preset, and adds `method_lookup`, same-Solver lifecycle `reopen` after delivery/finish, method-source receipts and topology identity invariants. See the [experimental profile guide](docs/CTF-MOD-EXP.md). The official profile, port 3080 and stable releases remain in the official repository; changes here do not flow there automatically.

# DSH-CTF-Skill

[简体中文](README.md) | **English** | [日本語](README.ja.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE) [![Platform: DSH](https://img.shields.io/badge/platform-DSH-blue)](https://www.npmjs.com/package/@deepseek-ai/dsh) [![Synthetic checks](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/actions/workflows/synthetic.yml/badge.svg)](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/actions/workflows/synthetic.yml)

> **Turn your DeepSeek into a full-stack CTF team.**

CTF and security analysis skills for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness). Covers Web, reverse engineering, cryptography, Pwn, Android and traffic forensics, with same-Solver continuation across stages, method-source receipts and topology identity constraints, optional continuable Solvers, structured memory and evidence review.

![Hacker Whale Girl: DSH-CTF-Skill full-stack CTF team](assets/social-preview.png)

[Capabilities](#capabilities) · [Recent updates](#recent-updates-experimental-branch) · [Quick start](#quick-start) · [Usage](#usage) · [Architecture](#architecture) · [Benchmark](#local-benchmark-records) · [Documentation](#documentation)

## Capabilities

**The model chooses the investigation. The runtime maintains reliable state. Skills supply specialist methods.** Work directly on simple tasks; enable orchestration when the work benefits from delegation.

| Capability | What it provides | Read more |
|---|---|---|
| Specialist skills | Web, reverse engineering, cryptography, Pwn, Android and forensics, with optional references | [Skills](skills/) |
| Solo or coordinated work | A CTF preset with mode selection and readiness controls in Web | [CTF mode](docs/CTF-MODE.md) |
| Continuable Solvers | Independent child sessions, progress updates and guidance; the same work keeps its history and can be woken again after delivery or finish | [Orchestration](skills/analysis-orchestration/SKILL.md) |
| Continue after finish / two-stage tasks | Same-epoch task/run reopen, target-generation refresh, dead-host takeover and reattachment of an older work epoch; a local-attachment stage followed by an online-target stage needs no new Solver | [Recovery and continuation](skills/analysis-orchestration/references/resolution.md) · [Agent operations](docs/AGENT-OPERATIONS.md) |
| Method source gate and receipts | `method_lookup` produces auditable receipts; every explicitly declared method card in a Solver plan must come from the latest injectable result; zero-hit, stale-receipt or partially grounded plans are rejected | [Method gate](docs/CTF-MOD-EXP.md#method-gate) · [Supervisor skill](skills/ctf-supervisor/SKILL.md) |
| Memory and reusable methods | Sources, conditions, conflicts and revisions; scoped recall and explicitly reviewed, redacted method cards | [Knowledge library](skills/analysis-memory/references/knowledge-library.md) |
| Target maps and long tasks | Component relationships, goal dependencies and work coverage; node kind and edge kind/endpoints are immutable, and review revision conflicts are guarded; complete paged assignments, followups and results | [Target map](skills/analysis-orchestration/references/target-map.md) · [Long tasks](skills/analysis-orchestration/references/long-tasks.md) |

<details>
<summary>Browse recent specialist additions</summary>

- **Web:** [WAF and allowlist differences](skills/ctf-web/references/waf-allowlist-differentials.md), [Elixir / BEAM applications](skills/ctf-web/references/elixir-beam-web.md).
- **Reverse engineering and artifacts:** [Static BEAM inventory](skills/re-triage/references/beam-artifacts.md), [saved-chunk assembly](skills/re-triage/references/evidence-chunks.md).
- **Cryptography and protocols:** [CRC models and oracle conditions](skills/ctf-crypto/references/crc-oracle-contracts.md), [layered protocols and connection state](skills/pwn-exploit/references/relay-session-contracts.md).
- **Local Pwn:** [SQLite extensions](skills/pwn-exploit/references/sqlite-extension.md), [seccomp evidence](skills/pwn-exploit/references/seccomp-evidence.md), [multi-stage experiments](skills/pwn-exploit/references/multi-stage-local.md), [stream-transform oracle](skills/pwn-exploit/references/stream-transform-oracle.md), [format-expansion quote-context escape](skills/pwn-exploit/references/format-shell-quote-injection.md).
- **Non-x86 and Enclaves:** [RISC-V/Keystone enclave and host OCALL](skills/pwn-exploit/references/riscv-keystone-enclave-ocall.md), [fixed-address static targets](skills/pwn-exploit/references/fixed-address-static-pwn.md).
- **Parsers and numeric serialization:** [two-pass parser/validator desynchronization](skills/pwn-exploit/references/two-pass-parser-validator-desync.md), [bigint/numeric serializer overflow and two-stage ROP](skills/pwn-exploit/references/bigint-serializer-rop.md).
- **Object arrays and negative-index stack writes:** [object-array overflow, signed counts, type-directed writes and negative-index stack writes](skills/pwn-exploit/references/object-array-negative-index.md).
- **SYSCALL flag smuggling and DF backward copies:** [IA32_FMASK bit flip and entry-flag smuggling](skills/pwn-exploit/references/ia32-fmask-flag-smuggling.md), [DF backward copy_from_user heap underflow and page-cache write](skills/pwn-exploit/references/df-backward-copy-pipe-cache.md), [DF backward-copy stack leak and return-address overwrite](skills/pwn-exploit/references/df-backward-copy-stack-rop.md).
- **Runtimes and lifetimes:** [Bundled runtimes](skills/pwn-exploit/references/bundled-runtime.md), [mallocng](skills/pwn-exploit/references/mallocng-evidence.md), [libxml2](skills/pwn-exploit/references/libxml2-state-lifetime.md), [nginx modules](skills/ghidra-static/references/nginx-module-analysis.md).
- **Windows:** [User-mode analysis](skills/pwn-exploit/references/windows-pwn.md), [native debug observation](skills/re-dynamic/references/windows-debug-channel.md).
- **Windows kernel:** [entry/route map](skills/pwn-exploit/references/windows-kernel-driver.md), [WDM/IOCTL/IRP](skills/pwn-exploit/references/windows-kernel-wdm-ioctl.md), [kernel pool](skills/pwn-exploit/references/windows-kernel-pool.md), [Pipe DQE/IRP route](skills/pwn-exploit/references/windows-kernel-pipe-dqe.md), [objects/Token](skills/pwn-exploit/references/windows-kernel-objects.md), [mitigations/control flow](skills/pwn-exploit/references/windows-kernel-mitigations.md), [build profile](skills/pwn-exploit/references/windows-kernel-build-profile.md), [lab/cache](skills/pwn-exploit/references/windows-kernel-lab.md).
- **Experimental branch workbench:** [Passive discovery, coordinates, saved evidence and MCP host checks](docs/RE-WORKBENCH.md). Device control and static writes have separate acceptance stages.

Choose topics for the current question. The host delivers required skills and references in full; other skills remain discoverable. See the [changelog](CHANGELOG.md) for details.

</details>

## Recent updates (experimental branch)

- **Wake the original Solver after finish**: a completed `analysis_session` can be explicitly reopened with `transition status=running, data={reopen:true, summary:"..."}`; `dsh_orchestration reopen` restores a `finished`/`disabled` run in the same epoch, refreshes the current target generation and rebinds objectives. Dead host metadata is taken over automatically; if an earlier `enable` already replaced the run, `reopen options={work:"originalWorkID"}` can switch back to the epoch containing the original work. A later `followup` wakes the same child with its history and evidence, and advances `result_revision`; `enable` still starts a new epoch.
- **Two-stage guidance**: after stage one is delivered, do not `finish` or complete early; review/adopt and then `followup`. If the run was already closed or the service restarted, use the reopen path instead of letting `enable` change the epoch.
- **Strict method source gate**: `method_lookup` returns `catalog_hash`; each lookup creates a receipt, atomically replaces the previous one and persists it to `analysis-state-exp/method-receipts/<session>.json`. Every explicit `references/*.md` in a Solver `skill_plan` must come from the latest injectable lookup result; zero injectable hits, root-only cards, stale route revisions or missing references are rejected. The main session's `dsh_ctf select`, loading of already admitted plans, automatic `skill-materials.json` required references and on-demand Solver `skill` calls are unaffected; the old “arbitrary base method card when lookup has no match” fallback no longer applies.
- **Topology identity invariants**: reusing a key cannot silently change a node `kind` or an edge's `kind/src/dst`; review updates guard against revision races.
- **Validation and open items**: the current suite passes 24 synthetic groups and 3 native DSH groups; the native test covers `finish → new target → reopen → followup`, waking the original child with `result_revision=2`. `dispatch` re-admission of previously queued work, explicit no-hit fallback/override and topology migration/projector rebuild remain unimplemented.

## Quick start

### 1. Run a local example

Requires Python 3.10+. Run these commands in a terminal; use `python` instead of `python3` on Windows.

```bash
git clone https://github.com/Cristallin2006/DSH-CTF-Mode-Exp.git
cd DSH-CTF-Mode-Exp
python3 examples/recovery/run.py
```

Expect `"ok": true`. This synthetic byte-recovery example needs no DSH, model service or live target. A native Solver and memory-permissions walkthrough is also available in [examples](examples/README.md).

### 2. Start the experimental profile (`ctf-mod-exp` / 3081)

This repository is an experimental branch that runs in a dedicated profile; it does not modify the official `web` profile, port 3080 or official state. Requires DSH **0.3.0-rc.3+**, Node.js **24.22.3+**, pnpm, Python 3.10+ and Linux/WSL.

```bash
git clone https://github.com/Cristallin2006/DSH-CTF-Mode-Exp.git
cd DSH-CTF-Mode-Exp
pnpm install --frozen-lockfile
# First-time creation or rebuild of the experimental profile (resets this profile only)
dsh --profile ctf-mod-exp --from-default-profile web --dump-config
dsh plugin --profile ctf-mod-exp add "$PWD"
# Start the experimental Web UI (port 3081 by default; add --no-open if desired)
dsh --profile ctf-mod-exp --port 3081
```

Open the local tokenized Web URL printed in the startup log (or use `./tools/dsh2 web`, equivalent to `dsh --profile ctf-mod-exp --port 3081`). The experimental profile uses dedicated state under `analysis-state-exp`, `control-vault-exp` and `topology-state-exp`, with the preset pinned to `supervised` / `ctf-exp`. See the [experimental profile guide](docs/CTF-MOD-EXP.md).

### 3. Stable releases and optional installation modes

This repository is not a stable release. For the stable plugin, install the current official [DSH-CTF-Mode](https://github.com/Cristallin2006/DSH-CTF-Mode) bundle (use the official repository's current tag, e.g. `github:Cristallin2006/DSH-CTF-Mode#v0.8.0`); the official bundle does not include this branch's reopen lifecycle, strict method source gate or topology identity invariants.

| Mode | Best for | Next step |
|---|---|---|
| Skills only | Existing DSH users who want specialist knowledge | Run the commands below |
| Legacy full mode (DSH 0.2.x) | The old manual profile, hooks and state installation | Use the [quick start](docs/QUICKSTART.md); DSH 0.3.0+ should use the experimental profile or official bundle |

Skills-only installation:

```bash
python3 tools/doctor.py --mode skills
python3 tools/setup.py --mode skills          # preview
python3 tools/setup.py --mode skills --apply  # install
```

These modes do not enable the `ctf-mod-exp` experimental profile. The legacy full mode requires Linux/WSL, Node.js 24+ and an installed DSH 0.2.x. It initializes state, requires your own model configuration and registers host plugins using the [quick start](docs/QUICKSTART.md). It must not be layered over DSH 0.3.0 profile rows with the same ids. Back up and pause/drain existing work before upgrading. See [plugin details](docs/PLUGIN.en.md) and the [quick start](docs/QUICKSTART.md); specialist tools are listed in [TOOLSET](TOOLSET.md).

> This page describes the experimental repository's **main**. The current experimental package version is `0.8.0-exp.10`; recent changes are recorded in the Unreleased section of [CHANGELOG](CHANGELOG.md) and no new tag has been cut yet. Stable versions and release notes live in the official [DSH-CTF-Mode](https://github.com/Cristallin2006/DSH-CTF-Mode) repository.

## Usage

After starting the experimental profile and opening port 3081, new sessions use the pinned `ctf-exp` preset; the main agent still confirms the route with `dsh_ctf select mode=supervised` as required by `ctf-mode`, after which the host loads the base supervisor skills and selected materials. With the official bundle, choose **CTF mode** in a new session's preset menu; see [CTF mode](docs/CTF-MODE.md) for setup.

Send a task to the main agent, for example:

| Scenario | Example prompt |
|---|---|
| One challenge | Analyze `<attachment path>`, choose relevant skills, and provide a reproduction script, evidence and validation results. The authorized scope is `<scope>`. |
| Independent targets | Use orchestration for `<challenge directory>`. Delegate by independent target, declare skills and tools, and report each target's status. |
| Two-stage task (local first, online second) | First analyze `<local attachment>` and deliver the local flag; do **not** finish or complete yet. When the online target `<address>` is ready, record it, `reopen` the run if it was already closed, and `followup` the original Solver instead of starting a new one. |
| Continue with new material or after finish | New material or a new stage is at `<path or target>`. If the original Solver already finished or the task is complete, restore the same epoch first as described in [Agent operations](docs/AGENT-OPERATIONS.md) (use the original work ID if an older epoch is needed), then follow up the same Solver; call `method_lookup` again before adding method cards. |

Send guidance to the main session for forwarding to the Solver. Delivery, understanding and experimental verification are separate. The [Agent operations guide](docs/AGENT-OPERATIONS.md) covers prompts, intervention, pause, recovery and continuation after finish.

## Architecture

The diagram shows coordinated work. In solo mode, the main agent uses specialist skills and its existing tools directly.

```mermaid
flowchart LR
    U["User goal and scope"] --> C["Main agent<br/>Strategy and review"]
    K["Specialist skills<br/>Full text and optional topics"] -.-> C
    C <-->|Assignments and progress| R["Runtime<br/>Dispatch and supervision"]
    R <-->|Work and feedback| S["Continuable Solvers<br/>Analysis and execution"]
    K -->|Selected material in full| S
    S --> T["Explicitly granted tools"]
    R <--> M[("State · memory · target map")]
    S -.->|Read-only granted scope| M
```

The main agent judges and reviews; Solvers do the assigned work. The runtime records state, delivery and permissions. Memory sharing is scoped, and changed premises require review. Full data flow, repository layout and operating boundaries are in [architecture](docs/ARCHITECTURE.md).

The experimental branch adds three checkable constraints on top of orchestration: **lifecycle reopen** (same-epoch task/run recovery, target refresh, dead-host takeover and older work-epoch reattachment), **method-source receipts** (the latest lookup must cover every explicitly declared method card in a Solver plan), and **topology identity invariants** (node kind and edge kind/endpoints are immutable).

## Local benchmark records

Historical **TSecBench v1 local-mode** result supplied by the user; model label: **Deepseek**.

| Test time | Points earned | Composite score | Displayed completion | Correct flags | Fully correct tasks |
|---|---:|---:|---:|---:|---:|
| **2026-10-18 18:48** | **22300** | **96.94** | **95.9%** | **71/74** | **61/63** |

This local record is not an official leaderboard claim. The screenshot does not identify an exact model version or code revision, so it cannot establish gains from current main or any specific change. See [category results, previous records and evaluation context](docs/BENCHMARKS.md).

## Compatibility and validation

The experimental profile and plugin bundle were validated on **Linux/WSL, DSH 0.3.0-rc.3, Node.js 24.22.3 and Python 3.10+** for installation, Web controls, skill delivery, native Solvers, read-only collaboration and reopen-based continuation after finish. Check compatibility on other host versions. The legacy Python full mode targets DSH 0.2.x and must not be layered over DSH 0.3.0 profile rows with the same ids. Native Windows observation tools are included; full host integration was validated on Linux/WSL.

- Orchestration, target maps and the project method library are optional experimental features. Delegation benefits depend on task independence and handoff cost.
- Concurrency and context capacity depend on configuration, model and host. Long material is paged in full, but upstream truncation cannot be repaired; a fixed 1M context is not guaranteed.
- Skills and memory do not grant execution permissions. Tool success, adoption and original-target acceptance remain separate. See [operating boundaries](docs/ARCHITECTURE.md#能力边界与已知限制) for optional HTTP control coverage.
- The method source gate only checks explicitly declared `references` in a Solver plan; loading of admitted plans, automatic `skill-materials.json` required references and on-demand Solver `skill` calls are not gated by receipts. `dispatch` re-admission of previously queued work, explicit no-hit fallback/override and topology migration/projector rebuild are not implemented yet.

Local checks use synthetic inputs and deterministic adapters, with no real model or target calls. The current suite covers 24 synthetic groups plus 3 native DSH groups (27 total); tests require Python 3.10+ and Node.js 24+:

```bash
python3 tests/run.py
# Optional: native host checks on Linux/WSL with DSH installed (skill delivery, native Solvers, read-only collaboration, reopen lifecycle)
export DSH_NATIVE_PACKAGE_ROOT="$(npm root -g)/@deepseek-ai/dsh"
python3 tests/run.py --native
```

These checks validate mechanisms; real solving quality needs separate evaluation. [CI](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/actions/workflows/synthetic.yml) covers installation, knowledge contracts, offline tools and orchestration regressions.

## Documentation

Detailed skills and linked guides are primarily in Chinese.

| I want to… | Read |
|---|---|
| Understand the experimental profile, lifecycle and method gate | [Experimental profile guide](docs/CTF-MOD-EXP.md) · [Experiment design](docs/CTF-MOD-EXP-DESIGN.md) |
| Install, configure or upgrade | [Quick start](docs/QUICKSTART.md) · [Plugin integration](plugins/README.md) |
| Assign work, guide Solvers, pause or continue | [Agent operations](docs/AGENT-OPERATIONS.md) · [CTF preset](docs/CTF-MODE.md) |
| Understand design and repository layout | [Architecture and boundaries](docs/ARCHITECTURE.md) |
| Prepare tools or run examples | [Tool environment](TOOLSET.md) · [Examples](examples/README.md) |
| Check results or version changes | [Benchmark records](docs/BENCHMARKS.md) · [Changelog](CHANGELOG.md) |
| Report an issue or contribute knowledge | [Contributing](CONTRIBUTING.md) · [Issues](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/issues) |

## License and credits

Original code is [MIT](LICENSE); incorporated or derived material retains its applicable upstream terms. Code sources, architecture references and knowledge credits are in [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES.md).
