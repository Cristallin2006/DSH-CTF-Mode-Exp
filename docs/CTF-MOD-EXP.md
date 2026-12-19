# Experimental CTF mode profile (`ctf-mod-exp`)

This repository is the standalone experimental version of `DSH-CTF-Mode`:
`https://github.com/Cristallin2006/DSH-CTF-Mode-Exp` (private by default).
supervised routing, one primary Solver, host method loading, `method_lookup`, and the complete
WP method-card coverage collected for the QWB 2026 review.

## What is included

- `plugins/ctf-mode/`: fixed `supervised` preset support, host gates, `method_lookup`.
- `plugins/ctf-topology/`: host-side exploration map for primary-Solver tool events, generic intent/attempt/observation DAG with bounded action labels, conservative Web/Reverse/Artifact adapters, isolated `topology-state-exp` storage, the main-session `dsh_ctf_topology` inspection tool, and a read-only `ctf-exp` client topology panel with a timeline view for large explorations supplied through the experimental `ctfUi` remote.
- `method-library/method-index.json`: read-only method catalog for `method_lookup`.
- `method-library/case-ledger.json`: private WP ledger (paths/hashes/method links; no WP text).
- `method-library/COMPLETENESS.md`: generated coverage report.
- `skills/`: all method cards, including the 24 WP-derived additions.
- `tools/build_method_library.py`: rebuild the catalog and coverage report.
- `tools/dsh2`: launcher for the `ctf-mod-exp` profile (default port 3081).

## Profile setup

Install the plugin's direct runtime dependencies in this checkout (the profile links
to this directory, so its own `node_modules` is used), create a fresh profile from the
shipped web profile, then attach the package:

```sh
cd /path/to/this/repository
pnpm install --frozen-lockfile
dsh --profile ctf-mod-exp --from-default-profile web --dump-config
dsh plugin --profile ctf-mod-exp add /path/to/this/repository
dsh2 web
```

`dsh2 web` runs `dsh --profile ctf-mod-exp --port 3081`. The official `web` profile is not modified.
The profile uses `analysis-state-exp` and `control-vault-exp`; the CTF preset is fixed to supervised and uses preset id `ctf-exp` (so sessions cannot be resumed under the official `ctf` preset).

## Method gate

Before adding the single primary Solver, the supervisor must call `method_lookup` with the current
observations. The host records the returned `skill`/`reference` pairs; when lookup returned results,
at least one Solver `skill_plan` method reference must be one of those results. The supervisor never
executes target tools directly.

## Rebuilding from the private WP archive

The case ledger is generated from the local QWB WP archive:

```sh
QWB_WP_REPO=/path/to/qwb2026-wp-repo python3 tools/build_method_library.py
```

Web1/Crypto6 have no solved writeup content and Misc6 is a survey; they remain ledger cases mapped to
base methods rather than fabricated method cards.

## Scope boundary

This is an experimental profile. The existing 17 PWN card bodies still contain some review/WP
narrative; the method/case boundary is enforced by the catalog, private ledger, and the 24 new cards.
Phase 3 UI/evaluation remains open.
