#!/usr/bin/env python3
"""Migrate a monolithic DSH analysis-state/state.sqlite3 into per-task SQLite shards.

Usage:
  python3 tools/migrate_state_shards.py --state-root /root/.dsh/analysis-state-exp           # dry-run
  python3 tools/migrate_state_shards.py --state-root /root/.dsh/analysis-state-exp --apply --prune-global
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import sqlite3
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'runtime/analysis-v1'))
import session as analysis_session  # noqa: E402


TASK_SCOPED_TABLES = [
    # (table_name, where_sql, param_kind)
    ('tasks', 'id=?', 'task'),
    ('sessions', 'task=?', 'task'),
    ('targets', 'task=?', 'task'),
    ('records', 'task=?', 'task'),
    ('events', 'task=?', 'task'),
    ('resources', 'task=?', 'task'),
    ('analysis_job_scopes', 'task=?', 'task'),
    ('analysis_native_jobs', 'task=?', 'task'),
    ('mem_owners', 'task=?', 'task'),
    ('mem_sources', 'task=?', 'task'),
    ('mem_objects', 'task=?', 'task'),
    ('mem_revisions', 'task=?', 'task'),
    ('mem_audit', 'task=?', 'task'),
    ('mem_ops', 'task=?', 'task'),
    ('mem_relations', 'task=?', 'task'),
    ('mem_reads', 'task=?', 'task'),
    ('mem_contexts', 'task=?', 'task'),
    ('mem_work', 'task=?', 'task'),
    ('handoff_documents', 'task=?', 'task'),
    ('handoff_manifests', 'task=?', 'task'),
    ('mem_map_entries', 'task=?', 'task'),
    ('mem_map_history', 'task=?', 'task'),
    ('mem_solver_grants', 'task=?', 'task'),
    ('orch_runs', 'task=?', 'task'),
    ('orch_work', 'task=?', 'task'),
    ('orch_events', 'task=?', 'task'),
    ('orch_objectives', 'task=?', 'task'),
    ('orch_packets', 'task=?', 'task'),
    ('orch_issue_sets', 'task=?', 'task'),
    ('orch_issues', 'task=?', 'task'),
    ('orch_issue_snapshots', 'task=?', 'task'),
]


def safe_task_id(task: str) -> str:
    if re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]{0,127}', task) and task not in ('.', '..'):
        return task
    return 'task-' + hashlib.sha256(task.encode('utf-8')).hexdigest()[:32]


def existing_tables(con: sqlite3.Connection) -> dict[str, str]:
    rows = con.execute(
        "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'mem_fts%'"
    ).fetchall()
    return {r[0]: r[1] for r in rows if r[1]}


def existing_indexes(con: sqlite3.Connection) -> list[tuple[str, str, str]]:
    rows = con.execute(
        "SELECT name, tbl_name, sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL AND tbl_name NOT LIKE 'mem_fts%'"
    ).fetchall()
    return [(r[0], r[1], r[2]) for r in rows]


def copy_rows(src: sqlite3.Connection, dst: sqlite3.Connection, table: str, where_sql: str, params: tuple) -> int:
    rows = src.execute(f'SELECT * FROM "{table}" WHERE {where_sql}', params).fetchall()
    if not rows:
        return 0
    placeholders = ','.join(['?'] * len(rows[0]))
    dst.executemany(f'INSERT OR REPLACE INTO "{table}" VALUES ({placeholders})', [tuple(r) for r in rows])
    return len(rows)


def migrate(state_root: Path, *, apply: bool = False, prune_global: bool = False) -> dict:
    state_root = state_root.resolve(strict=True)
    global_db_path = state_root / 'state.sqlite3'
    if not global_db_path.is_file():
        raise SystemExit(f'Missing state.sqlite3 in {state_root}')

    ro = sqlite3.connect(global_db_path.as_uri() + '?mode=ro', uri=True, timeout=8)
    ro.row_factory = sqlite3.Row
    try:
        integrity = ro.execute('PRAGMA integrity_check').fetchone()[0]
        if integrity != 'ok':
            raise SystemExit(f'Source DB failed integrity_check: {integrity}')
        tables = existing_tables(ro)
        indexes = existing_indexes(ro)
        if 'tasks' not in tables:
            raise SystemExit('Source DB has no tasks table')

        task_rows = ro.execute('SELECT id, data FROM tasks').fetchall()
        already_sharded = set()
        if 'task_shards' in tables:
            already_sharded = {
                r[0] for r in ro.execute('SELECT task, rel_path FROM task_shards').fetchall()
                if (state_root / r[1]).is_file()
            }

        plan = []
        for trow in task_rows:
            tid = trow['id']
            tdata = json.loads(trow['data'])
            rel = f'tasks/{safe_task_id(tid)}/state.sqlite3'
            owner = None
            if 'mem_owners' in tables:
                mrow = ro.execute('SELECT actor FROM mem_owners WHERE task=?', (tid,)).fetchone()
                if mrow:
                    owner = mrow[0]
            if not owner and 'sessions' in tables:
                srow = ro.execute('SELECT id FROM sessions WHERE task=? LIMIT 1', (tid,)).fetchone()
                if srow:
                    owner = srow[0]
            plan.append({
                'task': tid,
                'rel_path': rel,
                'status': tdata.get('status', 'running'),
                'owner': owner,
                'created_at': float(tdata.get('created_at') or time.time()),
                'updated_at': float(tdata.get('updated_at') or tdata.get('created_at') or time.time()),
                'already_exists': (state_root / rel).is_file() and tid in already_sharded,
            })

        if not apply:
            return {
                'ok': True,
                'dry_run': True,
                'state_root': str(state_root),
                'tasks_found': len(plan),
                'tasks_to_migrate': sum(1 for p in plan if not p['already_exists']),
                'prune_global': prune_global,
            }

        # Backup global DB before writing
        backup_path = state_root / f'state.pre-shard-{int(time.time())}.sqlite3.bak'
        bcon = sqlite3.connect(backup_path)
        try:
            ro.backup(bcon)
        finally:
            bcon.close()
        os.chmod(backup_path, 0o600)

        (state_root / 'tasks').mkdir(parents=True, exist_ok=True, mode=0o700)
        (state_root / 'sessions').mkdir(parents=True, exist_ok=True, mode=0o700)

        global_only_tables = {'control_meta', 'control_pins', 'control_environments', 'control_grants', 'control_attempts',
                              'mem_method_entries', 'mem_method_revisions', 'task_shards', 'child_routes', 'orch_run_index'}
        shard_table_ddls = {k: v for k, v in tables.items() if k not in global_only_tables}

        migrated_tasks = []
        child_routes = []
        run_indexes = []

        for item in plan:
            tid = item['task']
            dest = state_root / item['rel_path']
            dest.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            tmp_dest = dest.parent / f'.tmp-{os.getpid()}-state.sqlite3'
            if tmp_dest.exists():
                tmp_dest.unlink()

            scon = sqlite3.connect(tmp_dest, timeout=8)
            try:
                scon.execute('PRAGMA journal_mode=WAL')
                scon.execute('PRAGMA synchronous=FULL')
                scon.executescript(analysis_session.BASE_SCHEMA_SQL)
                for tname, ddl in shard_table_ddls.items():
                    if not scon.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (tname,)).fetchone():
                        scon.execute(ddl)
                for idx_name, tbl_name, idx_sql in indexes:
                    if tbl_name in shard_table_ddls:
                        scon.execute(idx_sql.replace('CREATE INDEX ', 'CREATE INDEX IF NOT EXISTS ', 1)
                                            .replace('CREATE UNIQUE INDEX ', 'CREATE UNIQUE INDEX IF NOT EXISTS ', 1))

                scon.execute('BEGIN IMMEDIATE')
                if 'mem_meta' in tables:
                    copy_rows(ro, scon, 'mem_meta', "key IN ('schema','target-map','solver-broker')", ())

                for tname, where_sql, _ in TASK_SCOPED_TABLES:
                    if tname in shard_table_ddls:
                        copy_rows(ro, scon, tname, where_sql, (tid,))

                # Copy secondary tables keyed by work / snapshot / artifact hash
                if 'orch_work' in tables:
                    work_rows = ro.execute('SELECT id, data FROM orch_work WHERE task=?', (tid,)).fetchall()
                    work_ids = [r[0] for r in work_rows]
                    for wrow in work_rows:
                        wdata = json.loads(wrow[1])
                        if wdata.get('child'):
                            child_routes.append((wdata['child'], 'orch', tid, wrow[0], item['owner'], int(time.time() * 1000)))
                    if work_ids:
                        qmarks = ','.join(['?'] * len(work_ids))
                        for wtable in ('orch_results', 'orch_packet_reads', 'mem_solver_receipts', 'mem_solver_changes'):
                            if wtable in shard_table_ddls:
                                copy_rows(ro, scon, wtable, f'work IN ({qmarks})', tuple(work_ids))

                if 'orch_runs' in tables:
                    rrow = ro.execute('SELECT owner, host, data FROM orch_runs WHERE task=?', (tid,)).fetchone()
                    if rrow:
                        rdata = json.loads(rrow['data'])
                        run_indexes.append((tid, rrow['owner'], rdata.get('state', 'disabled'), rdata.get('epoch'), rrow['host'], int(time.time() * 1000)))

                if 'orch_issue_snapshots' in tables and 'orch_issue_snapshot_items' in shard_table_ddls:
                    snaps = [r[0] for r in ro.execute('SELECT id FROM orch_issue_snapshots WHERE task=?', (tid,)).fetchall()]
                    if snaps:
                        qmarks = ','.join(['?'] * len(snaps))
                        copy_rows(ro, scon, 'orch_issue_snapshot_items', f'snapshot IN ({qmarks})', tuple(snaps))

                if 'mem_work' in tables:
                    mworks = ro.execute('SELECT id, child FROM mem_work WHERE task=?', (tid,)).fetchall()
                    mw_ids = [r[0] for r in mworks]
                    for mrow in mworks:
                        if mrow['child']:
                            child_routes.append((mrow['child'], 'mem', tid, mrow['id'], item['owner'], int(time.time() * 1000)))
                    if mw_ids:
                        qmarks = ','.join(['?'] * len(mw_ids))
                        for mtable in ('mem_child_reads', 'handoff_reads'):
                            if mtable in shard_table_ddls:
                                copy_rows(ro, scon, mtable, f'work IN ({qmarks})', tuple(mw_ids))
                    if 'handoff_reads' in shard_table_ddls and item['owner']:
                        copy_rows(ro, scon, 'handoff_reads', "work='main' AND actor=?", (item['owner'],))

                # Copy referenced artifacts
                if 'artifacts' in shard_table_ddls:
                    hashes = set()
                    if 'mem_sources' in tables:
                        hashes.update(r[0] for r in ro.execute('SELECT sha256 FROM mem_sources WHERE task=?', (tid,)))
                    if 'events' in tables:
                        for erow in ro.execute("SELECT data FROM events WHERE task=? AND kind='artifact-linked'", (tid,)):
                            try:
                                h = json.loads(erow[0]).get('sha256')
                                if h:
                                    hashes.add(h)
                            except ValueError:
                                pass
                    if hashes:
                        qmarks = ','.join(['?'] * len(hashes))
                        copy_rows(ro, scon, 'artifacts', f'hash IN ({qmarks})', tuple(hashes))

                # Rebuild FTS5 index if mem_revisions exists
                if 'mem_objects' in shard_table_ddls and 'mem_revisions' in shard_table_ddls:
                    try:
                        scon.execute("CREATE VIRTUAL TABLE IF NOT EXISTS mem_fts USING fts5(id UNINDEXED,task UNINDEXED,body,tokenize='trigram')")
                        for obj in scon.execute('SELECT r.id, r.task, r.data FROM mem_objects o JOIN mem_revisions r ON r.id=o.id AND r.task=o.task AND r.rev=o.head').fetchall():
                            d = json.loads(obj[2])
                            scon.execute('INSERT INTO mem_fts(id,task,body) VALUES(?,?,?)',
                                         (obj[0], obj[1], f"{d.get('title','')}\n{d.get('body','')}"))
                    except sqlite3.Error:
                        pass

                scon.commit()
                chk = scon.execute('PRAGMA quick_check').fetchone()[0]
                if chk != 'ok':
                    raise RuntimeError(f'Shard {tid} failed quick_check: {chk}')
                scon.execute('PRAGMA wal_checkpoint(TRUNCATE)')
            finally:
                scon.close()

            if dest.exists():
                for suffix in ('', '-wal', '-shm'):
                    p = Path(str(dest) + suffix)
                    if p.exists():
                        p.unlink()
            tmp_dest.rename(dest)
            for suffix in ('-wal', '-shm'):
                tp = Path(str(tmp_dest) + suffix)
                if tp.exists():
                    tp.unlink()
            os.chmod(dest, 0o600)
            (dest.parent / f'.{dest.name}.schema-v110.ok').write_text(analysis_session.VERSION + '\n', encoding='utf-8')
            migrated_tasks.append(item)
    finally:
        ro.close()

    # Update global registry DB
    gcon = sqlite3.connect(global_db_path, timeout=10)
    try:
        gcon.execute('PRAGMA journal_mode=WAL')
        gcon.execute('PRAGMA busy_timeout=8000')
        gcon.executescript(analysis_session.BASE_SCHEMA_SQL + analysis_session.GLOBAL_INDEX_SQL)
        gcon.execute('BEGIN IMMEDIATE')
        for item in migrated_tasks:
            gcon.execute(
                '''INSERT INTO task_shards(task,rel_path,status,owner,created_at,updated_at) VALUES(?,?,?,?,?,?)
                   ON CONFLICT(task) DO UPDATE SET rel_path=excluded.rel_path,status=excluded.status,owner=excluded.owner,updated_at=excluded.updated_at''',
                (item['task'], item['rel_path'], item['status'], item['owner'], item['created_at'], item['updated_at'])
            )
        for croute in child_routes:
            gcon.execute(
                '''INSERT INTO child_routes(child,kind,task,work,owner,updated_at) VALUES(?,?,?,?,?,?)
                   ON CONFLICT(child) DO UPDATE SET kind=excluded.kind,task=excluded.task,work=excluded.work,owner=excluded.owner,updated_at=excluded.updated_at''',
                croute
            )
        for ridx in run_indexes:
            gcon.execute(
                '''INSERT INTO orch_run_index(task,owner,state,epoch,host,updated_at) VALUES(?,?,?,?,?,?)
                   ON CONFLICT(task) DO UPDATE SET owner=excluded.owner,state=excluded.state,epoch=excluded.epoch,host=excluded.host,updated_at=excluded.updated_at''',
                ridx
            )

        # Migrate unbound session events to per-session scratch DBs if pruning global
        unbound_sessions_migrated = 0
        if prune_global:
            unbound_sids = [r[0] for r in gcon.execute("SELECT DISTINCT session FROM events WHERE (task IS NULL OR task='') AND session IS NOT NULL AND session<>''").fetchall()]
            for sid in unbound_sids:
                sfile = analysis_session.session_scratch_db_path(sid, state_root)
                sfile.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
                ucon = sqlite3.connect(sfile, timeout=8)
                try:
                    ucon.execute('PRAGMA journal_mode=WAL')
                    ucon.executescript(analysis_session.BASE_SCHEMA_SQL)
                    ucon.execute('BEGIN IMMEDIATE')
                    ev_rows = gcon.execute("SELECT key,ts,session,task,kind,data FROM events WHERE (task IS NULL OR task='') AND session=?", (sid,)).fetchall()
                    ucon.executemany('INSERT OR IGNORE INTO events(key,ts,session,task,kind,data) VALUES(?,?,?,?,?,?)', ev_rows)
                    ucon.commit()
                    ucon.execute('PRAGMA wal_checkpoint(TRUNCATE)')
                finally:
                    ucon.close()
                (sfile.parent / f'.{sfile.name}.schema-v110.ok').write_text(analysis_session.VERSION + '\n', encoding='utf-8')
                unbound_sessions_migrated += 1

            prune_tables = [
                'events', 'targets', 'records', 'resources', 'artifacts', 'reminders',
                'analysis_job_scopes', 'analysis_native_jobs',
                'mem_owners', 'mem_sources', 'mem_objects', 'mem_revisions', 'mem_audit',
                'mem_ops', 'mem_relations', 'mem_reads', 'mem_contexts', 'mem_work', 'mem_child_reads',
                'handoff_documents', 'handoff_manifests', 'handoff_reads',
                'mem_map_entries', 'mem_map_history',
                'mem_solver_grants', 'mem_solver_receipts', 'mem_solver_changes',
                'orch_runs', 'orch_work', 'orch_events', 'orch_objectives', 'orch_results',
                'orch_packets', 'orch_packet_reads',
                'orch_issue_sets', 'orch_issues', 'orch_issue_snapshots', 'orch_issue_snapshot_items',
                'tasks',
            ]
            existing_now = {r[0] for r in gcon.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
            for pt in prune_tables:
                if pt in existing_now:
                    gcon.execute(f'DELETE FROM "{pt}"')
            if 'mem_fts' in existing_now:
                gcon.execute('DELETE FROM mem_fts')

        gcon.commit()
        if prune_global:
            gcon.execute('VACUUM')
        gcon.execute('PRAGMA wal_checkpoint(TRUNCATE)')
        g_chk = gcon.execute('PRAGMA integrity_check').fetchone()[0]
        if g_chk != 'ok':
            raise RuntimeError(f'Global DB failed post-migration integrity_check: {g_chk}')
    finally:
        gcon.close()

    (state_root / '.state.sqlite3.schema-v110.ok').write_text(analysis_session.VERSION + '\n', encoding='utf-8')
    marker = state_root / 'sharding.json'
    tmp_marker = state_root / f'sharding.json.tmp-{os.getpid()}'
    tmp_marker.write_text(json.dumps({'version': 1, 'mode': 'per-task', 'migrated_at': time.time()}) + '\n', encoding='utf-8')
    os.chmod(tmp_marker, 0o600)
    tmp_marker.rename(marker)

    return {
        'ok': True,
        'dry_run': False,
        'state_root': str(state_root),
        'backup': str(backup_path),
        'migrated_tasks': len(migrated_tasks),
        'child_routes': len(child_routes),
        'orch_run_indexes': len(run_indexes),
        'unbound_sessions_migrated': unbound_sessions_migrated,
        'pruned_global': prune_global,
        'global_db_bytes': global_db_path.stat().st_size,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--state-root', required=True, help='Path to analysis-state or analysis-state-exp')
    ap.add_argument('--apply', action='store_true', help='Execute migration (default is dry-run)')
    ap.add_argument('--prune-global', action='store_true', help='Remove migrated task rows from global state.sqlite3 and VACUUM')
    args = ap.parse_args()
    report = migrate(Path(args.state_root), apply=args.apply, prune_global=args.prune_global)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
