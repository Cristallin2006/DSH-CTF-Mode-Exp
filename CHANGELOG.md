# Changelog

## Unreleased

- Audit `ctf-web` injectable coverage and design the Web retrieval evaluation: document 15 injectable vs 22 non-injectable root legacy cards, baseline misroutes/root-only gaps for auth/JWT/OAuth, SQLi, SSTI, XXE, GraphQL, LFI, client-side XSS/cache/smuggling, Java/Python/.NET deserialization, Node prototype pollution and multi-stage Web chains, prioritized B1–B4 conversion plan, and a machine-readable positive/confusable-negative query design (`docs/WEB-CAPABILITY-GAP.md`, `docs/web-eval-design.yaml`). This round is audit/design only; no cards or retrieval tests are changed.
- Raise skill/material bundle caps: Solver required-skill bundle and CTF specialist selection default from 64 KiB to 128 KiB; CTF total bundle default from 128 KiB to 256 KiB; per-file skill/reference material default from 64 KiB to 128 KiB. Limits are configurable via `DSH_SKILL_BUNDLE_LIMIT_BYTES`, `DSH_CTF_TOTAL_LIMIT_BYTES` and `DSH_SKILL_MATERIAL_FILE_LIMIT_BYTES` (invalid/non-positive values fall back to defaults). Add `plugins/analysis-orchestration/limits.mjs`, update tests for default/override behavior, and align `cdistill bundle` preflight guidance.
- Distill P006 blind session + post-hoc external-report comparison into `ia32-fmask-flag-smuggling` (one-shot IA32_FMASK bit flip, DF/AC/TF/IF entry-flag candidates, raw-syscall verification, TCG/KVM emulation fidelity and negative controls), `df-backward-copy-pipe-cache` (DF=1 backward `copy_from_user` heap underflow into a one-slot pipe ring, `PIPE_BUF_FLAG_CAN_MERGE`, page-cache write to a root-executed file and root-helper endpoint; locally verified with TCG correction and a timer-free KVM cross-check) and `df-backward-copy-stack-rop` (source-reported backward `copy_to_user` stack leak, frameless-helper return-address overwrite, FSRM copy-dispatch shift, `commit_creds(&init_cred)` and full KPTI return; explicitly untested locally). Cross-link `kernel.md`, `kernel-bypass.md`, `kernel-techniques.md`, `vuln-patterns` (§11), `pwn-exploit/SKILL.md`, READMEs, catalog, aliases, install manifest and retrieval tests. Extend `ctf-supervisor` with required-reference-aware 64 KiB bundle preflight and host/sandbox/emulation boundary rules after the observed bundle-cap followup refusal.
- Add same-epoch lifecycle recovery for delegated work: explicitly reopen completed tasks and finished/disabled orchestration runs, refresh target generations, rebind objectives, take over dead-host metadata and reattach an older work epoch via `reopen options={work|epoch}` so the original continuable Solver can be followed up after delivery, finish, complete or a host restart. `enable` remains a new-epoch operation.
- Persist auditable `method_lookup` receipts (`catalog_hash`, route revision, query, refs, result digest) under `receiptRoot` and enforce that every explicitly declared Solver `skill_plan` reference comes from the latest injectable lookup result; reject zero-hit, root-only, stale-route and partially grounded plans. Align supervisor skills and docs; explicit no-hit fallback/override and `dispatch` re-admission remain open.
- Enforce immutable topology node `kind` and edge `kind`/`src`/`dst` on key reuse, and guard review updates against revision races; add regression coverage for identity conflicts.
- Add Windows kernel method cards (`windows-kernel-driver`, `windows-kernel-pool`, `windows-kernel-lab`) for KMDF/WDM/minifilter driver reverse engineering, nonpaged-pool UAF/pipe DQE/IRP arbitrary read-write, and VM/PDB/KD lab workflow; scope existing Windows user-mode cards, add supervisor re-planning guidance, update the knowledge catalog and retrieval tests.
- Broaden Windows kernel coverage beyond the single pipe DQE/IRP route: add WDM/IOCTL/IRP, object/Token/privilege, kernel mitigation/control-flow, and build-profile cards; refactor `windows-kernel-pool` to generic pool exploitation and isolate the version-sensitive route in `windows-kernel-pipe-dqe`; add subsystem map/route hub and cross-build guidance.
- Register Windows kernel lab tools in the doctor toolchain and `TOOLSET.md`; add `windows_lab_assets.py` (offline cache scan/verify) and `windows_vm_ctl.py` (QEMU HMP screenshot/sendkey), plus a local asset manifest workflow so cached ISOs/PDBs/binaries are reused instead of downloaded again.
- Clarify supervisor follow-up/card-delivery requirements, mid-run target refresh via `reopen`, and Solver `job_*` tool limits after blind real-session validation; keep `windows-kernel-lab` aligned.
- Distill blind P002 session techniques into two method cards: `format-shell-quote-injection` (quote/sanitize then format/template expansion into shell, sanitizer oracle, cross-request quote-context escape, GDB sink verification) and `stream-transform-oracle` (local binary protocol checksum/serialization/transform/round-parameter recovery with controlled process sweeps and GDB known-plaintext validation). Cross-link `format-string`, `relay-session-contracts`, `multi-stage-local`, `two-stage-service`, `protocol-data-only`, `decoy-triage` and `vuln-patterns`; update catalog, aliases, install manifest and retrieval tests.
- Distill blind P003 session techniques into `riscv-keystone-enclave-ocall` (RISC-V/Keystone enclave↔host runner boundary, runtime syscall/edgecall enumeration, host OCALL callback targeting, local QEMU evidence) and `fixed-address-static-pwn` (deterministic layout derivation, instrumentation-only heap-base measurement, UAF tcache-key clearing, safe-linking tcache→stack, sparse RISC-V gadget/register-loader reuse, original-artifact validation). Cross-link `heap-version-evidence`, `bundled-runtime`, `multi-stage-local`, `two-stage-service`, `advanced-exploits-4`, `triage`, `vuln-patterns` and `pwn-exploit/SKILL.md`; add catalog/alias/install/test coverage. Also harden `ctf-supervisor`: require aligning `steer` with the latest Solver trace/events (confirmation vs new direction, queued-delivery awareness) and cap/select followup method-card bundles by host size limit and architecture/runtime relevance rather than lexical score alone.
- Distill P004 session + kore.one WP comparison into `two-pass-parser-validator-desync` (two-pass lexer/parser differential, GDB pass-value observation, diagnostic-copy isolation, range-check bypass, consumer validation) and `bigint-serializer-rop` (unbounded bigint→bytes stack write, decimal payload/trailing-zero encoding, GOT/`__printf_chk` leak with NUL retry, stack alignment and `main`/`_start` re-entry, sparse gadgets, CET/local/remote boundaries). Cross-link `constrained-polyglot`, `format-string`, `leak-finding`, `rop-and-shellcode`, `basic-chain`, `advanced-exploits-2`, `ctf-web` parser differentials and `vuln-patterns`; update catalog, aliases, install manifest and retrieval tests. Extend `ctf-supervisor` with method-catalog freshness checks (cached host index may miss newly added cards) and treat late lookups without followup as non-guidance.
- Distill P005 session + kore.one WP comparison into `object-array-negative-index` (unbounded fixed-array writes into adjacent embedded structures, type-directed integer/raw-pointer/bool field writes, raw-filter vs lexer normalization bypass, signed count check + negative-row pointer flattening onto a canary-less callback frame, fixed-PLT command execution without leak, runtime/libc mismatch and host-only boundaries). Extend `two-pass-parser-validator-desync` with the raw-filter/lexer-normalization pattern; update `bundled-runtime`, `rop-and-shellcode`, `leak-finding`, `basic-chain`, `vuln-patterns` (§10), `pwn-exploit/SKILL.md`, catalog, aliases, install manifest and tests. Extend `ctf-supervisor` with stage-gate triage→followup rules and rationale for cards retrieved but not delivered.
- Update READMEs and experimental profile/operator docs for lifecycle reopen, method-source gates, topology invariants and the current test groups.

## 0.8.0-exp.10 — V2 multi-source capture, archive/call lineage, Episode DAG, coverage/frontier, and layered UI, 2026-12-19

- Upgrade shell/file resolution (`shell.mjs`, `files.mjs`, `hints.mjs`): resolve literal shell variable bindings (`B=/path; readelf "$B"`) and `cd` transitions without command execution; preserve spaces in `sha256sum` paths; recognize `input_path`/`resolved_host_path`/`workspace` and TCP `host:port` service hints; add scope-gated read-only ELF/PE/OOXML/ZIP/ArkCompiler header & ZIP Central Directory inspection.
- Expand domain adapters (`web@2`, `reverse@3`, `artifact@2`, `service@1`): extract Python `requests`/`httpx`/`urllib` target requests, single-request HTTP status codes, and sensitive-endpoint review risk; parse `readelf -sW` FUNC symbols and `objdump` direct `CALLS` edges; extract archive/OOXML `CONTAINS` member lineage and workspace solver scripts (`TARGETS`); deduplicate extracted binaries across archive/reverse profiles; add non-HTTP TCP service (`net.service`) tracking.
- Close the topology store loop (`store.mjs`, `episodes.mjs`, `analysis.mjs`, `backfill.mjs`): conservatively merge attributes/labels/evidence without overwriting learned symbol names; project `analysis-state-exp` `targets`, workspace `artifacts`, and `records` (`claim`/`evidence`); populate `topo_coverage` automatically; add `frontier` supervisor action; fold chronological attempts into deterministic `Episode` / `tried_miss` phase clusters with cross-graph target touch summaries; add `tools/backfill-topology-exp.mjs` for isolated store backfill.
- Upgrade experimental UI (`plugins/ctf-ui/client.js`, `ctf-ui-client.js`, `translate.mjs`): move topology from a header modal dialog to a native `conversation.view` full-page tab (`对话 | 轨迹 | 拓扑`) with a two-column workspace and bottom floating-composer clearance; redesign the graph canvas into a React Flow / LangGraph Studio-style card DAG (`204×54` rounded two-line cards with semantic color bars, category icons, heat/step pills, port-to-port Cubic Bézier & serpentine Episode curves, hover/click upstream+downstream lineage highlighting with midpoint relation tags, dot-matrix canvas with HUD zoom controls, swimlane headers, 2-subcolumn wide fan-out wrapping, and CRT boilerplate function folding); pair with a sticky Chinese inspector card and deterministic offline EN→ZH step-label translation at projection time without mutating session logs.
- Harden `dsh_ctf select` for multi-challenge benchmarks (`plugins/ctf-mode/core.mjs`, `plugins/ctf-mode/index.mjs`, `skills/ctf-mode/SKILL.md`, `skills/ctf-supervisor/SKILL.md`): decouple the ~32 KiB host-mandated base coordination skills (`ctf-mode`, `analysis-session`, `analysis-orchestration`, `ctf-supervisor`) from the 64 KiB specialist selection cap (`128 KiB` total bundle ceiling); atomically pre-validate `assemble()` inside `dsh_ctf select` so oversized or unavailable specialist selections return a recoverable tool error without mutating session state or crashing `agent/pre-step`; clarify supervisor vs Solver `skill_plan` guidance for untriaged/multi-challenge tasks.

## 0.8.0-exp.9 — Heavy-task timeline, safe action labels, and target-file artifacts, 2026-12-19

- Add bounded non-command labels for generic Attempt/Observation nodes: Bash descriptions, read/write/edit basenames, glob/grep patterns, with tool name fallback. Labels are stored in the event payload and node label; raw commands and outputs are still not copied.
- Add an Artifact profile: explicit task/target file hints (attachment/sample/path with optional sha256/bytes) plus sha256sum observations produce `artifact.file` target nodes. Reverse binary deduplication avoids duplicate artifact/binary nodes for the same hash.
- Default the experimental UI exploration view to a scrollable action timeline when the subgraph exceeds 80 nodes; keep an explicit timeline/graph switch. Timeline rows show chronological action labels, tool names and success/error state; selecting an attempt also shows its observations. Meta counts now show current-view/scope totals.
- Fix the old-session replay parser to collect nested `tool-result` blocks. This specifically fixes the v3 QWB firmware reverse session, whose 297 calls were previously replayed with empty result text and therefore produced no target nodes.
- Verify the heavy QWB firmware reverse session after these changes: 297 calls, 4 binary nodes, 18 function nodes, 22 target nodes, 595 exploration nodes, all 595 selected by the UI snapshot; deterministic replay remains stable. Replay of the XLSX session with its attachment hint produces a target `artifact.file` node and 105 exploration nodes.
- Existing topology rows already recorded before this release keep their old labels and target coverage until new tool events or a future backfill; restart the experimental host to load the new code.

## 0.8.0-exp.8 — Topology follow-up: exploration results and static reverse coverage, 2026-12-19

- Fix the exploration snapshot selection bug: `YIELDS` observations were skipped because the selector required both endpoints to be already selected. Selected attempts now carry their observations, and the UI no longer shows a 20-attempt star with 20 hidden results.
- Extend the Reverse adapter to recognize `sha256sum`-identified binaries used by static tools (`nm`, `objdump`, `readelf`, `strings`, `file`). Defined `T/t` symbols and objdump function headers become `rev.function` nodes with binary→function and attempt→binary/function edges; undefined/data symbols are excluded. It does not copy raw commands or command output.
- Make the exploration graph legible: attempts are numbered in chronological order, observations are aligned with their parent attempt, edges carry direction arrows, and the UI explains that it records tool calls/results rather than internal reasoning or plain text.
- Improve target-mode empty-state copy and document that historical events already present in the topology store are not reprocessed by this change; a host restart plus a new Solver session is needed for static reverse target nodes.
- Add adapter and UI coverage for nm/objdump extraction, observation preservation, ordering, directed arrows, and target/exploration semantics.

## 0.8.0-exp.7 — Read-only topology web panel, 2026-12-19

- Extend the experimental `ctfUi` remote service with `topology`: validates session/mode/limit, resolves the current main-session orchestration run, and returns a bounded read-only snapshot from the isolated `topology-state-exp` store. Missing runs/store/scope return an explicit empty state instead of guessing or creating data.
- Add a `拓扑` header action for `ctf-exp` sessions: read-only dialog with `目标图`/`探索图` tabs, a deterministic SVG graph, selected-node evidence/detail panel, live/total/review-queue counts, and 2-second polling while open. The graph picker caps displayed domain/exploration nodes and reports truncation.
- Add read-only store mode and snapshot projection for target vs exploration scopes, including canonical keys, evidence references and review counts; no raw tool output or write path is added to the UI.
- Configure `dsh-ctf-ui` with `topologyStateRoot` in the exp patch and bundle builder; keep both client entrypoints synchronized and covered by the client codec/remote-contract tests.
- This is the first UI increment only. Coverage-ledger UI, Web packet-capture proxy, Solver read access, and Pwn/Crypto/Misc adapters remain unimplemented; the 3081 experiment host needs a restart to load the new host/client code.

## 0.8.0-exp.6 — Phase 1 Web/Reverse adapters and old-session replay, 2026-12-19

- Add conservative Web adapters: loop-aware Bash/curl command parsing, target-origin filtering from task/target hints, method/query/body parameter extraction, canonical origin/endpoint/parameter nodes, and attempt bridges. No tool execution and no raw query/cookie/header values in the map.
- Add conservative Reverse adapters: per-task sha256sum binary mapping, Ghidra RPC command parsing with shell-loop expansion, function-by-hash/VA nodes, binary membership edges, and attempt bridges. Non-function RPC subcommands (e.g. read-bytes) do not become function nodes.
- Extend host capture to run domain adapters with the current Solver result content and store derived nodes/edges in the event log/projections. Adapter state is scoped per task; no extra agent or Solver tool is created.
- Add `tools/evaluate-topology-sessions.mjs` to replay v3/v4 session logs locally, compare two replays structurally, and check a session expectation manifest without printing raw tool content.
- Local old-session evaluation (not committed as raw data): 10 Web/Reverse sessions replayed stably; 6 curated sessions passed required/forbidden node/edge checks using the prior solving logs. Coverage limits remain documented: Web extraction is limited to statically readable Bash/web-fetch requests; sessions without target metadata do not get guessed origins; UI and Solver read access remain unimplemented.

## 0.8.0-exp.5 — Phase 0 supervised topology service, 2026-12-19

- Add the experimental `ctf-topology` host plugin and `dsh_ctf_topology` supervisor tool. It automatically captures active primary-Solver tool results from DSH `tools/result` into a separate SQLite exploration map; every tool call becomes an Intent/Attempt/Observation DAG with evidence references. It does not store tool arguments/content, call a model, execute target tools, dispatch work, or grant permissions.
- Store state under `${DSH_HOME}/topology-state-exp/topology.sqlite3`; reject production `analysis-state` roots and roots inside the analysis state. The current phase provides health/schema/overview/view/diff/review_queue/review/coverage actions only; Web/Reverse domain adapters, UI, and Solver topology queries remain future phases.
- Allow `dsh_ctf_topology` for the existing main-session supervisor in the CTF coordination and orchestration gates, while continuing to reject Observer and secondary Solvers. Retain the existing single primary Solver and `max_parallel=1` gates.
- Add `tests/ctf-topology.mjs` synthetic coverage for host capture, supervisor self-call exclusion, duplicate idempotence, generic DAG/evidence, review revision checks, diff, main-only dispatch, experiment-root guard, raw-output exclusion and production-path non-creation. No external model or target requests were made.

## 0.8.0 — DSH 0.3.0 plugin bundle, 2026-12-17

- Package the suite as the installable `@cristallin2006/dsh-ctf-mode` DSH bundle: root `package.json`, generated `cordis.patch.yml`, locales, icon, detail documents and a package skill provider. Install from **Plugins → Add plugin** with the pinned Git tag; no manual file copy or `.agent-presets` directory on DSH 0.3.0. A generated CTF preset copies the installed Standard composition and adds only the CTF host plugin.
- Fix the self-check failure for required skill delivery. The native visibility guard now recognizes DSH runtime-context snapshots in the current `<system-reminder>` framing, and the native skill-delivery test covers direct delivery, follow-up content reload, compaction, hidden/missing/oversized/escaped/suppressed material, catalog use and Observer isolation on DSH 0.3.0.
- Migrate native child lifecycles to `startActivation`: persisted child identity, awaited child end, scoped persona and tool composition, read-only collaboration children restricted to `dsh_evidence`, and persistent resume guards. Native tests verify supervised Solver skill delivery and real read-only collaboration results.
- Create the analysis-state schema during hooks activation and make memory, control and orchestration wait for the base tables. A fresh profile now activates all seven components without a pre-created database. The hooks bridge and hook protocol are bundle dependencies (`0.3.0-rc.3`), removing the legacy global-install requirement.
- Replace the removed `ctx.settings.register` dependency with file-backed CTF preferences. Update Remote method markers, strict client codecs and the client contribution identity for DSH 0.3.0; verified the session route panel (status, route switches, Hook readiness) in a real Web host. Main-session forks now keep independent CTF state; native subagents remain isolated.
- Knowledge updates: mandatory reference policy for `ctf-attack-chain`, WSL credential/host/flag navigation cards, `ctf-crypto` runtime diagnostics, `ctf-web` offline differential observations, evidence-first VM guidance in `ghidra-static`, and triage tables in `re-triage` and `vuln-audit`. Update the install manifest for the new files.
- Tests: the synthetic suite passes; `tests/run.py --native` now runs the DSH 0.3.0 native checks (`skill-delivery`, `memory-collab-native`), while the legacy DSH 0.2.x native set remains available as `--native-legacy`. Browser validation used an isolated Web host with no external model calls.

## Experimental branch — Offline RE workbench foundation, 2026-10-27

- Correct residual universal anti-debug/emulation claims and fixed engine ordering; extend existing Android/static/dynamic entries with optional workbench routing. No required solving sequence, new task deadline or extra permissions.
- Add passive path/venv-metadata discovery, explicit ELF32/64 PT_LOAD/rebase coordinates, immutable saved-file evidence copies and offline verification. Coordinate results retain ambiguity and caller-declared runtime identity; local completeness is separate from stream coverage and target acceptance.
- Explicit trusted MCP stdio inspection initializes and pages the tool catalog without tool calls. Uses owned temporary processes; Windows cleanup covers the direct child only. No persistent job manager or Android capability claim.
- Authored offline, owned-host JNI and native material-delivery checks. External Kahlo is separately pinned and built only in an isolated lab; not bundled, installed or automatically registered by this distribution. See docs/RE-WORKBENCH.md for staged scope.

## Unreleased — Optional BEAM, CRC and saved evidence, 2026-10-27

- Add optional Elixir/BEAM Web, static BEAM/ETF subset, CRC oracle and saved-file chunk references; connect bilingual catalog, installation and selected native material delivery.
- Independently authored offline tools inventory BEAM without execution, check explicit CRC models/finite candidates without online queries, and assemble existing chunks without partial artifacts or overwrites. Bounds are configurable and failures explicit. Unknowns, conflicting evidence and multiple candidates remain visible.
- Correct the old CRC linearity/GF(2) example. Memory candidate schema 0.2 stays unchanged; validation now identifies missing/type/enum paths without echoing private values or bypassing lifecycle/permission checks.
- Synthetic malformed/known-vector/native material checks only; no real model, target request, full opcode disassembler, release bootstrap or new benchmark claim. Existing v0.7.0 archives remain unchanged.

## Unreleased — Optional WAF and allowlist diagnostics, 2026-10-27

- Integrate the publish copy's conditional Web reference on distinguishing application authorization, filtering, gateways, Bot challenges and rate limits; compare checkers with final consumers and verify actual business semantics.
- Connect skill/quick-reference/diagnostic routes, the public install manifest and bilingual knowledge search. The topic stays optional; existing core-only delivery, tool permissions and request controls remain unchanged.
- Verify installed discovery, exact paged reads and selected Solver material delivery with local synthetic adapters. No live target requests, external model calls or new benchmark claim.

## Unreleased — Native CTF preset controls, 2026-10-25

- Opt-in native custom CTF card, generated from the installed DSH Standard composition. No vendor patch, copied upstream bundle in this repository, or default-preset replacement.
- Separate soft per-session/new-session preferences from the actual route and current Hook/material receipts. Session controls use authenticated native Remote calls, strict inputs, idle-maintenance ownership, revision checks and existing orchestration drain guards.
- Compact reads never resume cold agents; controls do not dispatch or cancel work. Existing specialist plans and explicit legacy route pins remain effective. Runtime route state resets after host restart.
- Isolated browser interaction and deterministic native tests; no external model/target calls or benchmark claim. Main only, outside the existing v0.7.0 archive.

## Unreleased — Runtime plans, exact streams and lifetime knowledge, 2026-10-25

- Optional loader/libc, mallocng, libxml2 and nginx cards; extend existing protocol, decompiler, worker and memory guidance. No fixed solving sequence, all-call checklist, automatic seed-window expansion or new task limits.
- Standard-library ELF64-LE x86-64/AArch64 static inventory and explicit argv/environment plans. Missing/ambiguous dependencies remain visible; no target execution, library loading, downloads, original patches or claim of ABI/remote equivalence.
- Injected exact byte streams and explicit length/opcode layouts. Shared buffers, monotonic whole-operation deadlines, short-frame failures and confirmed/unknown write progress; existing relay defaults stay compatible. No connections, automatic replay or resource takeover.
- Publish previously installed VM semantics/saved-state comparison and restricted PE64 CALL-copy helpers, with original/derived observation and intervention boundaries. A corrected native CTF test checks the actual skill heading. These tools do not run challenge samples or prove complete equivalence/acceptance.
- Authored static/local I/O, harmless native environment and full material-delivery checks; no external model or challenge requests. Existing benchmark records and preview archives are unchanged.

## Unreleased — Relay sessions and read-only observations, 2026-10-24

- Optional layered-framing/session and process-observation references. Extend existing ABI, negative-evidence, method publication and heap-state guidance without a six-stage playbook or per-call solving gate.
- Named example16-LE codec with consistent injected Direct/Tunnel interfaces, exact boundaries/remainders, shared per-layer sequence state and explicit caller reconciliation. No connection, automatic retry, counter rollback or secret publication; previous uncertain outcomes stay recorded.
- Read-only Linux worker snapshots use explicit PID/root scope, exact tokens, process/image identity and PT_LOAD/maps correlation. No latest-worker selection, debugger attach, signals or descendant resource takeover.
- Saved-output receipts preserve multiple candidates and byte locators; caller expectations, echoes, execution status and repeated content stay separate from unknown program/platform acceptance. No exploit command execution or fixed cross-instance flag equality.
- Authored in-memory/native-worker tests and deterministic material delivery; no real models, challenge binaries or external target calls. Main only, with no new benchmark claim or change to existing v0.7.0 archives.

## Unreleased — Local multi-stage evidence, 2026-10-24

- Optional SQLite extension, seccomp and multi-stage local-analysis cards; extend existing decompiler guidance without universal solving checklists. Distinguish circular consistency from independent evidence, API objects from integers, and socket I/O from pipes.
- Independent stdlib BPF decoder/single-input evaluator and synthetic policy generator; read-only ELF64 LE x86-64 API-table candidates with explicit relocation/layout limits. No filter installation, library loading, fixed challenge offsets or automatic candidate adoption.
- Linux private-path supervisor: explicit argv, copied fixtures, raw socketpair I/O, owned-listener readiness without probe connections, pidfd cleanup of direct children and receipts. Mount/setuid/network isolation and DSH resource-adapter integration remain unsupported; existing resource preflight stays enforced.
- Non-running memory writes return structured non-persistence/recovery references without reopening tasks or copying bodies; terminal-state and completion checks stay enforced.
- Authored parser/lifecycle and deterministic native material checks, with no external model or target calls. Main only; no new benchmark claim or changes to the existing v0.7.0 archive.

## Unreleased — Windows user-mode evidence and native observation, 2026-10-23

- Standard-library PE32/PE32+ static triage: bounded metadata reads, version-sized Load Config, CLI-header hints and CET compatibility from the extended debug directory. Separate file declarations, unknown runtime policy and undetermined exploitability. Existing pwn_triage CLI routes PE to it; ELF behavior stays compatible.
- Optional Windows mitigation, heap/object, ABI/ROP and debugging references. Existing historical examples retain scope boundaries. No fixed backend order or automatic brute-force, policy, Page Heap or persistent debugger configuration.
- Native Windows x64 Python debug API observer for explicitly launched x64/WOW64 children: current exception contexts, raw stack snapshots, module bases, byte-preserving I/O, process-policy snapshots, caller-controlled experiment budgets and cleanup of only its own child. No attach, elevation, injection, symbols download or claim of full stack unwinding. Read-only PID policy query is separate.
- Authored malformed/controlled PE tests plus explicitly requested Windows-native fixture checks; Linux CI runs offline cases. Native material tests check full selected references, on-demand visibility and unchanged Solver permissions. Large acceptance receipts use the existing work_document fallback without weakening assertions.
- This update is on main, not in the existing v0.7.0 Preview archive. No external model/target calls or new benchmark claim.

## Unreleased — Optional knowledge library v1 / orchestration 0.8.1, 2026-10-22

- Bilingual, transparent lexical navigation for an initial 12 maintained specialist references. Original native skill visibility and local providers apply; exact Unicode pages retain hashes and snapshot checks. Unlisted skills remain discoverable.
- Workspace-scoped method cards explicitly distilled from reviewed method_candidate records. Private drafts, redaction review, immutable card bodies, versioned publish/reject/retire, source-change warnings and complete paged reads. No original task/source identifiers or evidence bodies are exported with cards.
- Lookup and adoption are optional. No new solving gate, background curator, vector service, automatic skill changes or Solver/global-project access. No total method-count cap or recent-history scan window.
- Additive method tables; memory candidate schema 0.2 and runtime 1.0.9 stay unchanged. Offline acceptance includes 505 methods and actual native coordinator/Solver boundaries, with no external model or target calls. Historical benchmark and v0.7.0 download archives are unchanged.

## Unreleased — Long tasks / orchestration 0.8.0, 2026-10-21

- Removed cumulative 64-work / 512-map-key limits. Database-paged status prioritizes active/pending/review work; map coverage exposes every objective-bound branch, with streaming scoped consistency checks.
- Long goals, task questions, handoffs, target descriptions and followups retain exact immutable text with bounded per-Solver material reads. Required reads gate execution; critical constraints and required skill/reference delivery remain complete or explicitly blocked. Large files remain explicit authorized input references.
- Complete received Solver result revisions are stored separately with hashes; inline previews are marked. New `work_document` pages preserve exact stored work JSON, and large native replies use explicit summary markers to avoid host truncation.
- Large unresolved sets are staged in CAS batches and frozen for resolution; all branches are checked consistently by JS and Python. Work basis v2 hashes stream metadata instead of retaining full history bodies. Runtime 1.0.9 reads previous decision bases without silently reclassifying them.
- Offline acceptance covers 100 works/issues, 700 map keys, multi-MiB referenced input, long native messages/results and same-child retry. No external model service or target requests. Existing v0.7.0 download archives and historical benchmark claims are unchanged.

## Unreleased — Target map v1 / orchestration 0.7.1, 2026-10-21

- Optional parent-only `dsh_target_map`: typed target structure, goal dependencies and coverage from real objective-bound work. The map stores reviewed memory revision references, not copied evidence or work state.
- Explicit endpoint revisions, per-target invalidation, original-file drift checks, conflict flags and bounded focused snapshot pages. Config references stay inferred; recorded observations are not independent verification.
- Additive SQLite index/history tables; existing memory 0.2 candidate schema, Solver grants, completion guards and resource authority remain unchanged. No automatic exploration, dispatch, credential sharing or global Solver map access.
- Isolated map and actual native-host permission regressions; no external model/target calls. This change has not been benchmarked and is not included in the existing v0.7.0 Preview archive.

## Unreleased — Knowledge update, 2026-10-21

- Four small professional core cards using the existing v1 reference policy; specialist topics remain on demand. No orchestration engine/schema/permission changes.
- Initial legacy references now state conditions instead of universal tool order, root-cause claims or broad daemon cleanup.
- `crypto_sanity.py`: explicit Base64 alphabet/padding; unknown padding exits 3; JSON diagnostics; preserved binary bytes and exact newline checks by default (`--strip-final-newline` opts into line-content checks). Legacy Base64 defaults and successful keys remain. See [compatibility](tests/knowledge/README.md).
- `model_diff.py`: pattern descriptions no longer exclude algorithm/model causes; output explicitly records an undetermined root cause for divergences.
- Fourteen format/diagnostic tests, 18 public samples (8 production-tool samples + 10 authored grader fixtures), and actual professional-card native delivery/cost checks. Synthetic checks are not model solving or routing scores.

## v0.7.0 Preview — 2026-10-21

Experimental distribution release. Runtime orchestration remains version 0.7.0; the new onboarding tools do not alter an existing installation automatically.

- Continuable native Solvers, explicit handoffs, supervision, review and durable task state.
- Required skill/reference delivery before child inference, while keeping other skills discoverable.
- Scoped read-only memory grants, separate source permissions, neutral review and premise invalidation.
- Finite byte-transform search with explicit ranges, coverage, candidate criteria and replay.
- New read-only installation preview, conflict backups, dependency doctor and separate full-mode overlay.
- Two reproducible synthetic examples, three-language README entry points, contribution guide and synthetic CI.

Distribution acceptance: 10 Linux installer tests (8 applicable tests on Windows, 2 Linux-only skips), 13 recovery tests, 15 existing synthetic/native regression groups, both examples, and a native-host boot using the installer-generated overlay. All model adapters were local/deterministic; no configured model service was called.

Validated host: Linux/WSL, DSH 0.1.5-rc.3, Node.js 24.21.0, Python 3.10+. Native Windows plugin integration is not accepted by this release. Specialist tools and model configuration are installed separately. Full installation requires the explicit database initialization and new-profile steps in [QUICKSTART](docs/QUICKSTART.md).

Synthetic tests exercise mechanisms without external model or target requests. They do not establish real-model solving quality. The **2026-10-18 TSecBench v1 local-mode** record (96.94, 22300 points, 71/74 flags) predates this distribution release; it is not a fresh v0.7.0 evaluation or a claim of benchmark improvement.

Orchestration remains opt-in and experimental. See the README for resource-control and lifecycle limitations. When upgrading, pause/drain work, inspect the installer preview and preserve current state; do not restore an old database over newer work.
