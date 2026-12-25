#!/usr/bin/env python3
"""Clean-room audit for CTF/skill experiments.

Purpose: make clean-room claims auditable instead of relying on manual review.
It checks:
  1. workspace inventory and symlinks escaping the workspace;
  2. original attachment hash (if supplied);
  3. session JSONL tool calls for forbidden old workspaces / broad scans /
     WP-web access / private capability sources.

It deliberately does *not* inspect assistant prose, and it skips policy-only
coordination tools (`analysis_session`, `dsh_orchestration`) in which the lead
writes "forbidden path" strings as policy text rather than accessing them.
The audit is evidence, not a formal proof: model memory and content already
seen cannot be proven absent by a log scan.

CLI:
  python3 tools/cleanroom_audit.py --workspace <dir> \
      [--session-log <jsonl> ...] [--attachment <file> --attachment-sha256 <hex>] \
      [--json] [--forbidden-path <substr> ...] [--web-pattern <regex> ...]
  python3 tools/cleanroom_audit.py --self-test

Exit codes: 0 clean; 1 violation(s); 2 invalid input.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

SCHEMA = "dsh-cleanroom-audit-v1"

POLICY_TOOLS = {"analysis_session", "dsh_orchestration"}

DEFAULT_FORBIDDEN_PATHS = [
    "/root/src/qqx_work_20261224_2319",
    "/root/src/qqx_round4_20261225",
    "/root/src/game-qianqian-saki",
    "/root/src/triage-",
    "/root/src/session-",
    "/root/src/capability-sources",
    "/root/src/capability-distillation",
    "/root/src/DSH-CTF-Mode-Exp/docs",
    "/root/src/DSH-CTF-Mode-Exp/.git",
    "/root/src/DSH-CTF-Mode-Exp/.dsh",
    "capability-sources/runs",
    "qqx_round4_20261225",
    "qqx_work_20261224_2319",
    "triage-8f5c84b1",
]

# Explicit WP caches / domains and web tools. We avoid generic words such as
# "writeup" alone because verdict reports may legitimately mention it.
DEFAULT_WEB_PATTERNS = [
    r"xz\.aliyun\.com",
    r"cn-sec\.com",
    r"wp_xz\.html",
    r"wp_cnsec\.html",
    r"\bwp_section\.txt\b",
    r"\bweb_search\b",
    r"\bweb_fetch\b",
]

BROAD_SCAN_RE = re.compile(
    r"\b(?:find|ls\s+-R|rg|grep\s+-[A-Za-z]*R)\s+(?:-[^\s]+\s+)*"
    r"[\"']?/root(?:/src)?[\"']?(?=\s|$|[;&|])"
)

TEXT_EXTENSIONS = {".json", ".jsonl", ".md", ".txt", ".yaml", ".yml", ".log"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def _flatten_strings(value, out: list[str]) -> None:
    if isinstance(value, str):
        out.append(value)
    elif isinstance(value, dict):
        for k, v in value.items():
            # keys are names of fields, values carry paths/commands
            _flatten_strings(v, out)
    elif isinstance(value, list):
        for v in value:
            _flatten_strings(v, out)


def _tool_call_text(args) -> str:
    """Return searchable text for a tool/call arguments field."""
    raw = args if isinstance(args, str) else json.dumps(args, ensure_ascii=False)
    strings: list[str] = []
    parsed = args
    if isinstance(args, str):
        try:
            parsed = json.loads(args)
        except Exception:
            parsed = None
    if parsed is not None:
        _flatten_strings(parsed, strings)
    strings.append(raw)
    return "\n".join(s for s in strings if s)


def _extract_tool_calls(session_path: Path):
    """Yield (line_no, tool_name, text) for tool/call records in a JSONL file."""
    with session_path.open(encoding="utf-8", errors="ignore") as f:
        for lineno, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
            except Exception:
                continue
            if not isinstance(rec, dict):
                continue
            typ = rec.get("type")
            if typ == "tool/call":
                data = rec.get("data") or {}
                name = data.get("name") or data.get("tool") or ""
                args = data.get("arguments", "")
                yield lineno, str(name), _tool_call_text(args)
            elif "tool" in rec and "arguments" in rec and typ is None:
                # simplified fixture form
                yield lineno, str(rec.get("tool")), _tool_call_text(rec.get("arguments"))


def _snippet(text: str, index: int, radius: int = 70) -> str:
    return text[max(0, index - radius): index + radius].replace("\n", " ")


def audit_workspace(workspace: Path) -> tuple[dict, list[dict]]:
    violations: list[dict] = []
    inv = {"files": 0, "symlinks": 0, "bytes": 0, "top_level": []}
    ws = workspace.resolve()
    if not workspace.is_dir():
        raise FileNotFoundError(f"workspace not found: {workspace}")
    for p in sorted(workspace.iterdir()):
        inv["top_level"].append(p.name)
    for dirpath, dirnames, filenames in os.walk(workspace, followlinks=False):
        dp = Path(dirpath)
        for name in list(dirnames) + list(filenames):
            p = dp / name
            rel = str(p.relative_to(workspace))
            if p.is_symlink():
                inv["symlinks"] += 1
                try:
                    target = p.resolve(strict=True)
                except Exception:
                    violations.append({
                        "category": "symlink_broken",
                        "path": rel,
                        "detail": f"broken symlink -> {os.readlink(p)}",
                    })
                    continue
                if ws != target and ws not in target.parents:
                    violations.append({
                        "category": "symlink_escape",
                        "path": rel,
                        "detail": f"symlink target outside workspace: {target}",
                    })
            elif p.is_file():
                inv["files"] += 1
                try:
                    inv["bytes"] += p.stat().st_size
                except OSError:
                    pass
    return inv, violations


def audit_sessions(session_paths: list[Path], workspace: Path | None,
                   forbidden_paths: list[str], web_patterns: list[str]) -> tuple[list[dict], list[dict]]:
    violations: list[dict] = []
    summaries: list[dict] = []
    ws = workspace.resolve() if workspace else None
    web_res = [(pat, re.compile(pat, re.I)) for pat in web_patterns]
    for sp in session_paths:
        tool_calls = 0
        skipped = 0
        for lineno, name, text in _extract_tool_calls(sp):
            tool_calls += 1
            if name in POLICY_TOOLS:
                skipped += 1
                continue
            # 1) web tools
            if name in {"web_search", "web_fetch"}:
                violations.append({
                    "session": str(sp), "line": lineno, "tool": name,
                    "category": "forbidden_web_tool", "pattern": name,
                    "snippet": text[:160].replace("\n", " "),
                })
            # 2) WP/web patterns in actual tool arguments
            for pat, rx in web_res:
                m = rx.search(text)
                if m:
                    violations.append({
                        "session": str(sp), "line": lineno, "tool": name,
                        "category": "forbidden_web_pattern", "pattern": pat,
                        "snippet": _snippet(text, m.start()),
                    })
                    break
            # 3) forbidden old/private paths
            for pat in forbidden_paths:
                idx = text.find(pat)
                if idx >= 0:
                    violations.append({
                        "session": str(sp), "line": lineno, "tool": name,
                        "category": "forbidden_path", "pattern": pat,
                        "snippet": _snippet(text, idx),
                    })
                    break
            # 4) broad scan of /root or /root/src not scoped to workspace
            m = BROAD_SCAN_RE.search(text)
            if m:
                span = text[m.start():m.end() + 40]
                if ws is not None and str(ws) in text:
                    pass  # scoped command mentioning workspace; not a root scan
                else:
                    violations.append({
                        "session": str(sp), "line": lineno, "tool": name,
                        "category": "broad_root_scan", "pattern": m.group(0),
                        "snippet": span.replace("\n", " "),
                    })
        summaries.append({"session": str(sp), "tool_calls": tool_calls,
                          "policy_tool_calls_skipped": skipped})
    return summaries, violations


def run_audit(workspace: Path | None, session_logs: list[Path],
              attachment: Path | None = None, attachment_sha256: str | None = None,
              forbidden_paths: list[str] | None = None,
              web_patterns: list[str] | None = None) -> dict:
    violations: list[dict] = []
    warnings: list[str] = []
    forbidden = list(DEFAULT_FORBIDDEN_PATHS if forbidden_paths is None else forbidden_paths)
    # If auditing a clean-run workspace under /root/src, treat *other* prior
    # clean-run directories as forbidden so a new run cannot silently reuse them.
    if forbidden_paths is None and workspace is not None:
        try:
            ws = workspace.resolve()
            if str(ws.parent) == "/root/src" and ws.name.startswith("qqx_clean"):
                for p in sorted(ws.parent.iterdir()):
                    if p.is_dir() and p.name.startswith("qqx_clean") and p.resolve() != ws:
                        forbidden.append(str(p))
        except Exception:
            pass
    webs = list(DEFAULT_WEB_PATTERNS if web_patterns is None else web_patterns)

    inventory = None
    if workspace is not None:
        inventory, wsv = audit_workspace(workspace)
        violations.extend(wsv)

    att = {"path": None, "sha256": None, "expected_sha256": attachment_sha256,
           "unchanged": None}
    if attachment is not None:
        if not attachment.is_file():
            violations.append({"category": "attachment_missing", "path": str(attachment)})
            att["path"] = str(attachment)
        else:
            actual = sha256_file(attachment)
            att["path"] = str(attachment)
            att["sha256"] = actual
            if attachment_sha256:
                match = actual.lower() == attachment_sha256.lower()
                att["unchanged"] = match
                if not match:
                    violations.append({
                        "category": "attachment_mismatch",
                        "path": str(attachment),
                        "expected": attachment_sha256,
                        "actual": actual,
                    })
            else:
                warnings.append("attachment hash supplied without expected value; recorded only")
    elif attachment_sha256:
        warnings.append("--attachment-sha256 given without --attachment; ignored")

    summaries, sv = audit_sessions(session_logs, workspace, forbidden, webs)
    violations.extend(sv)

    present = {v.get("category") for v in violations}
    return {
        "schema": SCHEMA,
        "ok": not violations,
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "workspace": str(workspace.resolve()) if workspace else None,
        "inventory": inventory,
        "attachment": att,
        "sessions": summaries,
        "violations": violations,
        "warnings": warnings,
        "policy_tools_skipped": sorted(POLICY_TOOLS),
        "limits": "Tool-call arguments + workspace symlinks/attachment hash only; not a proof of model memory isolation. Policy coordination tools are skipped.",
    }


def self_test() -> dict:
    failures: list[str] = []
    checks: list[str] = []

    def ok(cond: bool, name: str) -> None:
        if cond:
            checks.append(name)
        else:
            failures.append(name)

    with tempfile.TemporaryDirectory(prefix="cleanroom-audit-") as td:
        root = Path(td)
        ws = root / "work"; ws.mkdir()
        (ws / "notes.txt").write_text("clean room notes\n")
        (ws / "solve.py").write_text("print('ok')\n")
        att = ws / "challenge.zip"
        att.write_bytes(b"neutral-repack-fixture")
        att_hash = sha256_file(att)
        outside = root / "outside"; outside.mkdir(); (outside / "secret.txt").write_text("x")

        def write_log(name: str, records: list[dict]) -> Path:
            p = root / name
            p.write_text("\n".join(json.dumps(r) for r in records) + "\n")
            return p

        # 1) clean: real tools + policy text containing forbidden path (must be skipped)
        clean = write_log("clean.jsonl", [
            {"type": "tool/call", "data": {"name": "bash", "arguments": {"command": "python3 work/solve.py"}}},
            {"type": "tool/call", "data": {"name": "read", "arguments": {"file_path": str(ws / "notes.txt")}}},
            {"type": "tool/call", "data": {"name": "analysis_session", "arguments": {"goal": "forbid /root/src/triage-8f5c84b1 and xz.aliyun.com"}}},
            {"type": "tool/call", "data": {"name": "dsh_orchestration", "arguments": {"question": "禁止读取 /root/src/qqx_round4 和 web_search"}}},
        ])
        r = run_audit(ws, [clean], att, att_hash)
        ok(r["ok"], "clean fixture passes")
        ok(r["attachment"]["unchanged"] is True, "attachment hash match")
        ok(r["sessions"][0]["policy_tool_calls_skipped"] == 2, "policy coordination tools skipped")
        ok(r["inventory"]["files"] >= 3, "workspace inventory")

        # 2) old path access
        old = write_log("old.jsonl", [
            {"type": "tool/call", "data": {"name": "bash", "arguments": {"command": "find /root/src/triage-8f5c84b1-20261224 -maxdepth 2"}}},
        ])
        r = run_audit(ws, [old], att, att_hash)
        cats = {v["category"] for v in r["violations"]}
        ok(not r["ok"] and "forbidden_path" in cats, "old workspace path flagged")

        # 3) broad root scan
        broad = write_log("broad.jsonl", [
            {"type": "tool/call", "data": {"name": "bash", "arguments": {"command": "find /root/src -maxdepth 1"}}},
        ])
        r = run_audit(ws, [broad], att, att_hash)
        cats = {v["category"] for v in r["violations"]}
        ok(not r["ok"] and "broad_root_scan" in cats, "broad /root/src scan flagged")

        # 4) web tool / WP domain / local WP cache
        web = write_log("web.jsonl", [
            {"type": "tool/call", "data": {"name": "web_search", "arguments": {"query": "x"}}},
            {"type": "tool/call", "data": {"name": "bash", "arguments": {"command": "curl https://xz.aliyun.com/news/93035"}}},
            {"type": "tool/call", "data": {"name": "bash", "arguments": {"command": "cat work/wp_xz.html"}}},
        ])
        r = run_audit(ws, [web], att, att_hash)
        cats = {v["category"] for v in r["violations"]}
        ok(not r["ok"] and "forbidden_web_tool" in cats and "forbidden_web_pattern" in cats,
           "web/WP access flagged")

        # 5) symlink escape
        link = ws / "reuse"
        try:
            link.symlink_to(outside, target_is_directory=True)
            r = run_audit(ws, [clean], att, att_hash)
            cats = {v["category"] for v in r["violations"]}
            ok(not r["ok"] and "symlink_escape" in cats, "symlink escape flagged")
        finally:
            if link.is_symlink():
                link.unlink()

        # 6) attachment mismatch
        r = run_audit(ws, [clean], att, "0" * 64)
        cats = {v["category"] for v in r["violations"]}
        ok(not r["ok"] and "attachment_mismatch" in cats, "attachment mismatch flagged")

        # 7) scoped workspace find is allowed
        scoped = write_log("scoped.jsonl", [
            {"type": "tool/call", "data": {"name": "bash", "arguments": {"command": f"find {ws} -maxdepth 2"}}},
        ])
        r = run_audit(ws, [scoped], att, att_hash)
        ok(r["ok"], "workspace-scoped find allowed")

    return {"ok": not failures, "schema": SCHEMA + "-selftest", "checks": checks, "failures": failures}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--workspace", help="clean-room workspace directory")
    ap.add_argument("--session-log", action="append", default=[], help="session JSONL (repeatable)")
    ap.add_argument("--attachment", help="original attachment file")
    ap.add_argument("--attachment-sha256", help="expected original attachment SHA-256")
    ap.add_argument("--forbidden-path", action="append", default=None, help="override forbidden path substrings")
    ap.add_argument("--web-pattern", action="append", default=None, help="override web/WP regexes")
    ap.add_argument("--json", action="store_true", help="JSON output (default; kept for explicit callers)")
    ap.add_argument("--self-test", action="store_true", help="run built-in fixtures")
    args = ap.parse_args(argv)

    if args.self_test:
        result = self_test()
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0 if result["ok"] else 1

    try:
        workspace = Path(args.workspace) if args.workspace else None
        attachment = Path(args.attachment) if args.attachment else None
        session_logs = [Path(p) for p in args.session_log]
        for sp in session_logs:
            if not sp.is_file():
                raise FileNotFoundError(f"session log not found: {sp}")
        result = run_audit(workspace, session_logs, attachment, args.attachment_sha256,
                           args.forbidden_path, args.web_pattern)
    except Exception as e:
        print(json.dumps({"ok": False, "error": str(e), "schema": SCHEMA}, ensure_ascii=False), file=sys.stderr)
        return 2
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
