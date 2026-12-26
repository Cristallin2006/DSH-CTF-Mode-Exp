#!/usr/bin/env python3
"""One-command pipeline to rebuild the content-deterministic method-index.json, sync adapter
expected_catalog_hash, and run capability-distillation build/lint/eval when external
capability-sources are present.

Eliminates the manual multi-repo hash copy/paste workflow.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ADAPTER = Path('/root/src/capability-sources/web/adapter.yaml')
DEFAULT_CDISTILL = Path('/root/src/capability-distillation/scripts/cdistill.py')


def run_cmd(cmd: list[str], cwd: Path) -> subprocess.CompletedProcess:
    proc = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if proc.returncode != 0:
        sys.stderr.write(f'Command failed ({proc.returncode}): {" ".join(cmd)}\n{proc.stdout}\n{proc.stderr}\n')
        raise SystemExit(proc.returncode)
    return proc


def update_adapter_hash(adapter_path: Path, digest: str) -> bool:
    text = adapter_path.read_text(encoding='utf-8')
    if not re.fullmatch(r'[0-9a-f]{64}', digest):
        raise ValueError(f'Invalid sha256 digest: {digest}')
    if re.search(r'^expected_catalog_hash:\s*[0-9a-fA-F]+\s*$', text, flags=re.M):
        updated = re.sub(
            r'^expected_catalog_hash:\s*.*$',
            f'expected_catalog_hash: {digest}',
            text,
            count=1,
            flags=re.M,
        )
    else:
        updated = text.rstrip() + f'\nexpected_catalog_hash: {digest}\n'
    changed = updated != text
    if changed:
        adapter_path.write_text(updated, encoding='utf-8')
    return changed


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--adapter', type=Path, default=DEFAULT_ADAPTER)
    ap.add_argument('--cdistill', type=Path, default=DEFAULT_CDISTILL)
    ap.add_argument('--apply', action='store_true', help='Apply cdistill build and update adapter hash')
    args = ap.parse_args()

    run_cmd([sys.executable, str(ROOT / 'tools/build_method_library.py')], cwd=ROOT)
    index_path = ROOT / 'method-library/method-index.json'
    digest = hashlib.sha256(index_path.read_bytes()).hexdigest()
    idx = json.loads(index_path.read_text(encoding='utf-8'))

    adapter_updated = False
    cdistill_ran = False
    if args.adapter.is_file() and args.cdistill.is_file():
        if args.apply:
            adapter_updated = update_adapter_hash(args.adapter, digest)
            run_cmd([sys.executable, str(args.cdistill), 'build', '--config', str(args.adapter), '--apply'], cwd=args.cdistill.parent.parent)
        run_cmd([sys.executable, str(args.cdistill), 'lint', '--config', str(args.adapter)], cwd=args.cdistill.parent.parent)
        run_cmd([sys.executable, str(args.cdistill), 'eval', '--config', str(args.adapter)], cwd=args.cdistill.parent.parent)
        cdistill_ran = True

    cat = json.loads((ROOT / 'plugins/analysis-memory/knowledge-catalog.json').read_text(encoding='utf-8'))
    man = json.loads((ROOT / 'tools/install-manifest.json').read_text(encoding='utf-8'))

    summary = {
        'ok': True,
        'catalog_hash': digest,
        'methods': len(idx['methods']),
        'injectable': sum(1 for m in idx['methods'] if m.get('injectable')),
        'root': sum(1 for m in idx['methods'] if not m.get('injectable')),
        'skill_entries': len(idx.get('skillEntries', [])),
        'case_libraries': len(idx.get('caseLibraries', [])),
        'supervisor_bytes': (ROOT / 'skills/ctf-supervisor/SKILL.md').stat().st_size,
        'knowledge_catalog': len(cat.get('cards', [])),
        'install_manifest': len(man),
        'adapter_hash_updated': adapter_updated,
        'cdistill_verified': cdistill_ran,
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
