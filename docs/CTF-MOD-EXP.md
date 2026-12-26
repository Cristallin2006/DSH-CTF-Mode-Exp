# Experimental CTF mode profile (`ctf-mod-exp`)

This repository is the standalone experimental branch of `DSH-CTF-Mode`:
`https://github.com/Cristallin2006/DSH-CTF-Mode-Exp` (private by default). It runs a dedicated
`ctf-mod-exp` profile with fixed `supervised` routing, one primary Solver, host-loaded method
cards, `method_lookup`, auditable lookup receipts, same-epoch lifecycle reopen, topology identity
invariants, and the complete WP method-card coverage collected for the QWB 2026 review. The
official `web` profile, port 3080 and stable releases remain in `DSH-CTF-Mode`; changes here do
not flow there automatically.

## What is included

- `plugins/state-pool.mjs`: per-`stateRoot` shared SQLite connection pool (`DatabaseSync` handle
  deduplication across Node plugins, `SAVEPOINT`-safe nested transactions, idle shard checkpoint &
  eviction) plus per-task (`tasks/<task>/state.sqlite3`) and unbound per-session
  (`sessions/sid-*.sqlite3`) database sharding (`sharded: true` in `hooks-claude-code`).
- `plugins/ctf-mode/`: fixed `supervised` preset support, host skill/plan gates, `method_lookup`
  (with automatic `method-index.json` `mtime/size` hot-reload and `merge_prior` multi-domain receipt
  union), persisted `route-receipts/<session>.json` and `method-receipts/<session>.json`, and
  supervisor route delivery.
- `plugins/analysis-orchestration/`: continuable single-Solver orchestration with task/run reopen,
  target-generation refresh, dead-host takeover, older work-epoch reattachment
  (`reopen options={work|epoch}`), `dsh_ctf` coordinator allowlist across `enabled`/`paused` runs,
  and event/decision supervision.
- `plugins/ctf-topology/`: host-side exploration map for primary-Solver tool events, generic
  intent/attempt/observation DAG with bounded action labels, conservative Web/Reverse/Artifact
  adapters, isolated `topology-state-exp` storage, immutable node kinds and edge kind/endpoints,
  review revision conflict guards, the main-session `dsh_ctf_topology` inspection tool, and a
  read-only `ctf-exp` client topology panel with a timeline view for large explorations supplied
  through the experimental `ctfUi` remote.
- Windows kernel method cards: `windows-kernel-driver` (route hub/subsystem map), `windows-kernel-wdm-ioctl`,
  `windows-kernel-pool`, `windows-kernel-pipe-dqe` (one version-sensitive route), `windows-kernel-objects`,
  `windows-kernel-mitigations`, `windows-kernel-build-profile`, and `windows-kernel-lab` (VM/PDB/KD plus
  cached-asset reuse). Helper scripts `windows_lab_assets.py`/`windows_vm_ctl.py` and doctor toolchain
  entries support the lab workflow; existing Windows user-mode cards remain scoped to user mode.
- `method-library/method-index.json`: read-only method catalog for `method_lookup`.
- `method-library/case-ledger.json`: private WP ledger (paths/hashes/method links; no WP text).
- `method-library/COMPLETENESS.md`: generated coverage report.
- `skills/`: all method cards, including the 24 WP-derived additions.
- `tools/build_method_library.py`: rebuild the catalog and coverage report.
- `tools/sync_method_pipeline.py`: one-command method index rebuild, `adapter.yaml` hash sync, and
  `cdistill` build/lint/eval pipeline runner.
- `tools/migrate_state_shards.py`: split a legacy monolithic `state.sqlite3` into per-task and
  per-session shards with optional global table pruning.
- `tools/dsh_exp_rpc.py`: experimental profile loopback RPC inspection helper.
- `tools/dsh2`: launcher for the `ctf-mod-exp` profile (default port 3081).

## Profile setup

Install the plugin's direct runtime dependencies in this checkout (the profile links to this
directory, so its own `node_modules` is used), create a fresh profile from the shipped web
profile, then attach the package:

```sh
cd /path/to/this/repository
pnpm install --frozen-lockfile
dsh --profile ctf-mod-exp --from-default-profile web --dump-config
dsh plugin --profile ctf-mod-exp add "$PWD"
dsh --profile ctf-mod-exp --port 3081   # or ./tools/dsh2 web
```

`--from-default-profile` creates or resets only the experimental profile; skip it on routine
starts. The official `web` profile is not modified. The profile uses `analysis-state-exp`,
`control-vault-exp` and `topology-state-exp`; the CTF preset is fixed to supervised and uses
preset id `ctf-exp` (so sessions cannot be resumed under the official `ctf` preset). The Web UI
prints a local tokenized URL on startup; open that link.

## Lifecycle: reopen and same-Solver continuation

The original Solver is not lost when a stage is delivered, a run finishes or the host restarts.
`analysis_session` completion and orchestration `finish` remain explicit stage ends, but they no
longer require a new epoch and a new Solver:

- **Normal two-stage work** (for example, a local attachment first and an online target later):
  review/adopt the returned work and keep the run enabled; do not `finish` or complete between
  stages. Record the new target and `followup` the same work. A new `skill_plan` must still pass
  the method gate.
- **Run already finished/disabled** while the task is running: call `dsh_orchestration reopen`.
  It restores the same epoch, refreshes the current target generation into the run scope and
  rebinds objective mappings, then allows `followup` of the original continuable child. If the
  original host process is gone, `reopen` takes over its interrupted metadata automatically.
- **A later `enable` replaced the run**: the original work remains in its older epoch.
  `dsh_orchestration reopen options={work:"<original work ID>"}` (or an explicit `epoch`)
  switches the active run back to that work's epoch, rebuilds objective mappings and enables
  followup. `enable` itself always creates a new epoch.
- **Task already complete**: first reopen the task explicitly, then reopen the run:

```json
{"action":"transition","task":"TASK_ID","options":{"status":"running","data":{"reopen":true,"summary":"Continue the second stage with the original Solver"}}}
{"action":"reopen","task":"TASK_ID","options":{"work":"ORIGINAL_WORK_ID","reason":"Reattach the original work epoch"}}
{"action":"followup","task":"TASK_ID","options":{"work":"ORIGINAL_WORK_ID","message":"Stage 2: continue with the online target"}}
```

`reopen` requires that no live Solver remains, the task is running, and the supervision budget is
not exhausted. Reopening an older epoch uses the current run's concurrency/heartbeat settings and
does not inherit the old epoch's lost time or wakeup caps. Evidence tied to obsolete target
generations may become stale; record current-generation evidence when finishing the second stage.

## Method gate

Before adding or changing the single primary Solver's plan, the supervisor must call
`method_lookup` with the current observations (optionally constrained by tags/skills). The host
records the returned injectable `skill`/`reference` pairs, a catalog hash, the query, the route
revision and an auditable receipt; when `receiptRoot` is configured (as in the experimental
bundle), the receipt is written atomically to
`analysis-state-exp/method-receipts/<session>.json`.

- Every `references/*.md` explicitly declared in a Solver `skill_plan` must appear in the
  **latest** lookup's injectable matches. The skill name in `skill_plan` must match the returned
  pair (`skill:reference`).
- Zero injectable hits, root-level-only cards, stale route revisions and partially grounded plans
  are denied. By default each new lookup atomically replaces the previous receipt (pass
  `merge_prior: true` within the same `route_revision` to union multi-domain lookup matches), and
  re-selecting the route with a changed plan clears it.
- Route selections are also persisted to `analysis-state-exp/route-receipts/<session>.json` and
  restored automatically after host restarts or idle agent disposal; `dsh_ctf` remains callable on
  `enabled`/`paused` coordinator tasks so restarts cannot deadlock route recovery.
- `method-library/method-index.json` is monitored by file `mtime` and `size`, hot-reloading updated
  cards and `catalog_hash` on the next `method_lookup` without requiring a host restart.
- `method-index.json` is content-deterministic: it carries no build timestamp, so rebuilding the same
  cards yields the same `catalog_hash`. Rebuild and sync the external adapter/cdistill pipeline with
  `python3 tools/sync_method_pipeline.py --apply`; the adapter hash is the bare sha256 of the index.
- The gate applies to `dsh_orchestration` `add`, `set_skills`, and `followup` when a
  `skill_plan` is supplied. It does not gate the supervisor's own `dsh_ctf select` plan, loading
  of an already admitted plan, automatic `skill-materials.json` required references, or a
  Solver's on-demand `skill` calls.
- The supervisor never executes target tools directly.

The former permissive fallback (“when lookup has no injectable match, any base method card is
allowed”) is no longer available: adjust observations/tags/skills and query again. Explicit
no-hit fallback/override and re-admission of previously queued work at `dispatch` are still open
items.

## Tests

The current regression contains 29 synthetic groups and 3 native DSH groups:

```sh
python3 tests/run.py                       # 29 synthetic groups
DSH_NATIVE_PACKAGE_ROOT="$(npm root -g)/@deepseek-ai/dsh" \
  python3 tests/run.py --native            # + skill delivery, read-only collaboration, reopen lifecycle
```

The native lifecycle test exercises `finish → add target generation → reopen → followup` and
confirms that the original continuable child resumes with its history and produces
`result_revision=2`. The synthetic suite covers per-task SQLite sharding & `StatePool` sharing,
post-restart route/receipt recovery & hot-reload, method receipt persistence, zero-hit/stale-route
rejection, partially grounded plans, Windows kernel card retrieval and topology identity conflicts. The current package version
is `0.8.0-exp.10`; recent changes are recorded under Unreleased in `CHANGELOG.md`.

## Rebuilding from the private WP archive

The case ledger is generated from the local QWB WP archive:

```sh
QWB_WP_REPO=/path/to/qwb2026-wp-repo python3 tools/build_method_library.py
```

Web1/Crypto6 have no solved writeup content and Misc6 is a survey; they remain ledger cases mapped
to base methods rather than fabricated method cards.

## Scope boundary

This is an experimental profile. The existing 17 PWN card bodies still contain some review/WP
narrative; the method/case boundary is enforced by the catalog, private ledger, and the 24 new
cards. Remaining open work includes `dispatch` re-admission of queued work, explicit no-hit
fallback/override, topology schema migration and projector rebuild, receipt retention/privacy
policy, and real-task A/B evaluation.
