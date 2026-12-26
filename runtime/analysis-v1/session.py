#!/usr/bin/env python3
"""DSH analysis state, v1. Standard library; SQLite owns atomic state and events.

Supports per-task SQLite sharding (<STATE>/tasks/<task>/state.sqlite3) and
per-session unbound scratch event logs (<STATE>/sessions/<sid>.sqlite3) when
<STATE>/sharding.json is present (or when a task shard already exists), while
remaining 100% compatible with legacy single-DB fixtures.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import sqlite3
import subprocess
import sys
import time
import uuid
from contextlib import contextmanager

VERSION = '1.1.0'
ROOT = Path(os.environ.get('DSH_HOME', str(Path.home() / '.dsh')))
STATE = Path(os.environ.get('DSH_ANALYSIS_STATE', str(ROOT / 'analysis-state')))
TRANSITIONS = {
    'running': {'waiting', 'paused', 'blocked', 'complete', 'cancelled'},
    'waiting': {'running', 'paused', 'blocked', 'cancelled'},
    'paused': {'running', 'cancelled'},
    'blocked': {'running', 'paused', 'cancelled'},
    # A completed task stays terminal unless the caller explicitly reopens it
    # (status=running with data.reopen=true).  This lets a supervising session
    # continue a benchmark task after a finished round without allowing an
    # accidental transition.
    'complete': {'running'}, 'cancelled': set(),
}

BASE_SCHEMA_SQL = '''
CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, task TEXT, cwd TEXT);
CREATE TABLE IF NOT EXISTS targets (task TEXT, id TEXT, generation INTEGER, data TEXT,
                                  PRIMARY KEY(task,id,generation));
CREATE TABLE IF NOT EXISTS artifacts (hash TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, task TEXT, kind TEXT, data TEXT);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, key TEXT UNIQUE, ts REAL,
                                 session TEXT, task TEXT, kind TEXT, data TEXT);
CREATE TABLE IF NOT EXISTS leases (resource TEXT PRIMARY KEY, task TEXT, owner TEXT,
                                  token TEXT NOT NULL, expires REAL NOT NULL);
CREATE TABLE IF NOT EXISTS resources (id TEXT PRIMARY KEY, task TEXT, data TEXT);
CREATE TABLE IF NOT EXISTS reminders (key TEXT PRIMARY KEY, signature TEXT, ts REAL);
'''

GLOBAL_INDEX_SQL = '''
CREATE TABLE IF NOT EXISTS task_shards (
    task TEXT PRIMARY KEY,
    rel_path TEXT NOT NULL,
    status TEXT NOT NULL,
    owner TEXT,
    created_at REAL NOT NULL,
    updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS child_routes (
    child TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    task TEXT NOT NULL,
    work TEXT,
    owner TEXT,
    updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS child_routes_task ON child_routes(task);
CREATE TABLE IF NOT EXISTS orch_run_index (
    task TEXT PRIMARY KEY,
    owner TEXT NOT NULL,
    state TEXT NOT NULL,
    epoch TEXT,
    host TEXT,
    updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS orch_run_index_owner ON orch_run_index(owner);
'''


def packed(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True)


def is_sharded(state_dir=None):
    base = Path(state_dir) if state_dir is not None else STATE
    if os.environ.get('DSH_STATE_SHARDED') == '1':
        return True
    return (base / 'sharding.json').is_file()


def safe_task_id(task):
    if not isinstance(task, str) or not task or len(task) > 200:
        raise ValueError('invalid task id')
    if re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]{0,127}', task) and task not in ('.', '..'):
        return task
    return 'task-' + hashlib.sha256(task.encode('utf-8')).hexdigest()[:32]


def shard_rel_path(task):
    return f'tasks/{safe_task_id(task)}/state.sqlite3'


def shard_db_path(task, state_dir=None):
    base = Path(state_dir) if state_dir is not None else STATE
    return base / shard_rel_path(task)


def session_scratch_db_path(sid, state_dir=None):
    base = Path(state_dir) if state_dir is not None else STATE
    digest = hashlib.sha256(sid.encode('utf-8')).hexdigest()[:32]
    return base / 'sessions' / f'sid-{digest}.sqlite3'


def task_has_shard(task, state_dir=None):
    if not task:
        return False
    return shard_db_path(task, state_dir).is_file()


def _open_sqlite(db_file, *, extra_ddl='', synchronous='FULL', write_tx=True):
    db_file = Path(db_file)
    db_file.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    stamp = db_file.parent / f'.{db_file.name}.schema-v110.ok'
    need_init = not db_file.is_file() or not stamp.is_file()
    con = sqlite3.connect(db_file, timeout=8)
    con.row_factory = sqlite3.Row
    con.execute('PRAGMA busy_timeout=8000')
    if need_init:
        con.execute('PRAGMA journal_mode=WAL')
        con.execute(f'PRAGMA synchronous={synchronous}')
        con.executescript(BASE_SCHEMA_SQL + extra_ddl)
        con.commit()
        try:
            stamp.write_text(VERSION + '\n', encoding='utf-8')
        except OSError:
            pass
    else:
        con.execute(f'PRAGMA synchronous={synchronous}')
    if write_tx:
        con.execute('BEGIN IMMEDIATE')
    return con


@contextmanager
def database(task=None, *, create_shard=False, write_tx=True, synchronous='FULL'):
    """Open either the per-task shard DB (when task is sharded or create_shard=True)
    or the global registry DB (<STATE>/state.sqlite3).
    """
    STATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    if task and (create_shard or task_has_shard(task)):
        target_file = shard_db_path(task)
        extra_ddl = ''
    else:
        target_file = STATE / 'state.sqlite3'
        extra_ddl = GLOBAL_INDEX_SQL
    con = _open_sqlite(target_file, extra_ddl=extra_ddl, synchronous=synchronous, write_tx=write_tx)
    try:
        yield con
        if write_tx:
            con.commit()
    except BaseException:
        if write_tx:
            try:
                con.rollback()
            except sqlite3.Error:
                pass
        raise
    finally:
        con.close()


@contextmanager
def global_database(*, write_tx=True, synchronous='NORMAL'):
    STATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    con = _open_sqlite(STATE / 'state.sqlite3', extra_ddl=GLOBAL_INDEX_SQL, synchronous=synchronous, write_tx=write_tx)
    try:
        yield con
        if write_tx:
            con.commit()
    except BaseException:
        if write_tx:
            try:
                con.rollback()
            except sqlite3.Error:
                pass
        raise
    finally:
        con.close()


@contextmanager
def session_scratch_database(sid, *, write_tx=True):
    STATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    con = _open_sqlite(session_scratch_db_path(sid), extra_ddl='', synchronous='NORMAL', write_tx=write_tx)
    try:
        yield con
        if write_tx:
            con.commit()
    except BaseException:
        if write_tx:
            try:
                con.rollback()
            except sqlite3.Error:
                pass
        raise
    finally:
        con.close()


def resolve_session_task(sid, cwd=None):
    """Look up (and lightly register if needed) session->task in global registry.
    Also resolves Solver/memory child sessions via child_routes.
    """
    global_path = STATE / 'state.sqlite3'
    task = None
    need_upsert = True
    if global_path.is_file() and (STATE / '.state.sqlite3.schema-v110.ok').is_file():
        try:
            ro = sqlite3.connect(global_path.as_uri() + '?mode=ro', uri=True, timeout=4)
            ro.row_factory = sqlite3.Row
            try:
                row = ro.execute('SELECT task, cwd FROM sessions WHERE id=?', (sid,)).fetchone()
                if row is not None:
                    task = row['task']
                    if row['cwd'] == cwd:
                        need_upsert = False
                if not task:
                    crow = ro.execute('SELECT task FROM child_routes WHERE child=?', (sid,)).fetchone()
                    if crow is not None:
                        task = crow['task']
            finally:
                ro.close()
        except sqlite3.Error:
            need_upsert = True
    if need_upsert:
        with global_database(write_tx=True, synchronous='NORMAL') as gcon:
            gcon.execute('INSERT INTO sessions(id,cwd) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET cwd=excluded.cwd',
                         (sid, cwd))
            row = gcon.execute('SELECT task FROM sessions WHERE id=?', (sid,)).fetchone()
            task = row[0] if row else None
            if not task:
                crow = gcon.execute('SELECT task FROM child_routes WHERE child=?', (sid,)).fetchone()
                if crow:
                    task = crow[0]
    return task


def get_task(con, task):
    row = con.execute('SELECT data FROM tasks WHERE id=?', (task,)).fetchone()
    if not row:
        raise ValueError('unknown task: ' + str(task))
    return json.loads(row[0])


def save_task(con, task, data):
    con.execute('UPDATE tasks SET data=? WHERE id=?', (packed(data), task))


def event(con, kind, data, session='', task=None, key=None):
    con.execute('INSERT OR IGNORE INTO events(key,ts,session,task,kind,data) VALUES(?,?,?,?,?,?)',
                (key, time.time(), session, task, kind, packed(data)))


def load_data(args):
    value = Path(args.file).read_text(encoding='utf-8') if getattr(args, 'file', None) else args.data
    data = json.loads(value)
    if not isinstance(data, dict):
        raise ValueError('data must be a JSON object')
    return data


def valid_target(con, task, target, generation):
    row = con.execute('SELECT MAX(generation) FROM targets WHERE task=? AND id=?', (task, target)).fetchone()
    if row[0] is None or row[0] != generation:
        raise ValueError('target generation is stale or absent')


def orchestration_premises(con, task, bindings):
    """Mirror the restricted premise projection in orchestration/premises.mjs."""
    from datetime import datetime
    nodes, sources = {}, {}
    def source(ident):
        if ident in sources:
            return
        out = {'id': ident, 'sha256': None, 'valid': False}
        try:
            row = con.execute('SELECT * FROM mem_sources WHERE task=? AND id=?', (task, ident)).fetchone()
            if row is None and ident.startswith('doc-') and con.execute("SELECT name FROM sqlite_master WHERE name='handoff_documents'").fetchone():
                row = con.execute('SELECT * FROM handoff_documents WHERE task=? AND id=?', (task, ident)).fetchone()
            owner = con.execute('SELECT workspace FROM mem_owners WHERE task=?', (task,)).fetchone()
            if row:
                out['sha256'] = row['sha256']
                root, file = Path(owner['workspace']).resolve(strict=True), Path(row['path']).resolve(strict=True)
                chunks = row['chunks'] if 'chunks' in row.keys() else None
                generation = 0 if row['target'] is None else con.execute('SELECT MAX(generation) FROM targets WHERE task=? AND id=?', (task, row['target'])).fetchone()[0]
                out['valid'] = (file.is_relative_to(root) and not file.is_relative_to(STATE.resolve())
                                and not any(re.fullmatch(r'(\.dsh|\.ssh|\.aws|\.git|\.env(?:\..*)?|credentials?)', p, re.I) for p in file.parts)
                                and file.is_file() and file.stat().st_size <= (2097152 if chunks else 131072) and generation == row['generation']
                                and (not chunks or str(file) == row['path'] and hashlib.sha256(''.join(json.loads(chunks)).encode()).hexdigest() == row['sha256'])
                                and hashlib.sha256(file.read_bytes()).hexdigest() == row['sha256'])
        except (OSError, TypeError, KeyError):
            pass
        sources[ident] = out
    def visit(ident):
        if ident in nodes:
            return
        node = {'id': ident, 'revision': None, 'review_state': None, 'applicability': 'unavailable', 'generation_valid': False, 'time_valid': False, 'dependencies': [], 'sources': []}
        nodes[ident] = node
        if len(nodes) > 256:
            raise ValueError('Premise closure exceeds supported bound')
        row = con.execute('SELECT r.data FROM mem_objects o JOIN mem_revisions r ON r.id=o.id AND r.task=o.task AND r.rev=o.head WHERE o.task=? AND o.id=?', (task, ident)).fetchone()
        if not row:
            return
        data = json.loads(row[0])
        def timestamp(key):
            return datetime.fromisoformat(data[key].replace('Z', '+00:00')).timestamp() if data.get(key) else None
        generation = 0 if data['target_id'] is None else con.execute('SELECT MAX(generation) FROM targets WHERE task=? AND id=?', (task, data['target_id'])).fetchone()[0]
        now = time.time()
        time_valid = not ((timestamp('recheck_after') is not None and timestamp('recheck_after') <= now)
                          or (timestamp('valid_from') is not None and timestamp('valid_from') > now)
                          or (timestamp('valid_to') is not None and timestamp('valid_to') <= now))
        node.update(revision=data['revision'], review_state=data['review_state'], applicability=data['applicability'],
                    generation_valid=generation == data['expected_generation'], time_valid=time_valid,
                    dependencies=data.get('dependency_refs', []), sources=sorted({r['source_id'] for r in data.get('evidence_refs', []) + data.get('details', {}).get('input_refs', []) + data.get('acceptance_source_refs', [])}))
        for ref in node['dependencies']:
            visit(ref['record_id'])
        for ident in node['sources']:
            source(ident)
    for binding in bindings:
        visit(binding['record_id'])
    def effective(ident, seen=None):
        seen = set() if seen is None else set(seen)
        node = nodes.get(ident)
        if node is None or ident in seen:
            return 'needs_recheck'
        if node['applicability'] in ('revoked', 'superseded', 'unavailable'):
            return node['applicability']
        seen.add(ident)
        if (not node['generation_valid'] or not node['time_valid']
                or any(not sources.get(ident, {}).get('valid') for ident in node['sources'])
                or any(nodes.get(ref['record_id'], {}).get('revision') != ref['revision'] or effective(ref['record_id'], seen) != 'current' for ref in node['dependencies'])):
            return 'needs_recheck'
        return node['applicability']
    for node in nodes.values():
        node['effective_applicability'] = effective(node['id'])
    return {'bindings': bindings, 'nodes': sorted(nodes.values(), key=lambda n: n['id']), 'sources': sorted(sources.values(), key=lambda s: s['id'])}


def orchestration_work_rows(con, task, epoch):
    # Project metadata in SQLite; never load all historical task/result bodies.
    query = """SELECT id,json_extract(data,'$.state') AS state,
        json_extract(data,'$.result_revision') AS result_revision,json_extract(data,'$.review') AS review,
        json_extract(data,'$.checkpoint.outcome') AS outcome,json_extract(data,'$.checkpoint.evidence_refs') AS refs
        FROM orch_work WHERE task=? AND epoch=? ORDER BY id"""
    for row in con.execute(query, (task, epoch)):
        review = json.loads(row['review']) if row['review'] else None
        yield {'id': row['id'], 'state': row['state'], 'result_revision': row['result_revision'] or 0,
               'review': {'decision': review['decision'], 'result_revision': review.get('result_revision', 0)} if review else None,
               'feedback': {'outcome': row['outcome'], 'evidence_refs': sorted(set(json.loads(row['refs'] or '[]')), key=lambda x: x.encode('utf-16-be', 'surrogatepass'))}}


def orchestration_basis(con, task, run):
    data = get_task(con, task)
    targets = [dict(row) for row in con.execute('SELECT id,MAX(generation) AS generation FROM targets WHERE task=? GROUP BY id ORDER BY id', (task,))]
    previous = ((run.get('resolution_review') or {}).get('basis') or {}).get('works')
    if not isinstance(previous, list):
        digest, count = hashlib.sha256(), 0
        for work in orchestration_work_rows(con, task, run['epoch']):
            digest.update((json.dumps(work, ensure_ascii=True, sort_keys=True, separators=(',', ':')) + '\n').encode('ascii'))
            count += 1
        works = {'version': 2, 'count': count, 'sha256': digest.hexdigest()}
    else:
        # Read-only compatibility with existing 0.7 decisions; new JS decisions use v2.
        works = list(orchestration_work_rows(con, task, run['epoch']))
    return {**({'premises': orchestration_premises(con, task, run['decision_premises'])} if run.get('decision_premises') else {}),
            'epoch': run['epoch'], 'goal': data.get('goal'), 'constraints': data.get('constraints') if data.get('constraints') is not None else {},
            'targets': targets, 'works': works}


def _require_orchestration_resolution_on(con, task):
    if not con.execute("SELECT 1 FROM sqlite_master WHERE name='orch_runs'").fetchone():
        return
    row = con.execute('SELECT data FROM orch_runs WHERE task=?', (task,)).fetchone()
    if not row:
        return
    run = json.loads(row[0])
    if run.get('state') not in ('finished', 'disabled'):
        raise ValueError('finish or explicitly disable orchestration before completing the task')
    review = run.get('resolution_review') or {}
    if review.get('state') != 'resolved' or review.get('basis') != orchestration_basis(con, task, run):
        raise ValueError('current orchestration goal resolution required; read dsh_orchestration status and resolve against its decision_review.signature; finish/disable alone is not goal completion')
    resolution = review.get('resolution') or {}
    if resolution.get('decision') != 'complete' or resolution.get('goal_status') != 'fulfilled' or not resolution.get('completion_scope') or not resolution.get('evidence_refs'):
        raise ValueError('goal is not recorded fulfilled with delivery scope and evidence; retain checkpoint and pause/block, or supply a grounded complete resolution')
    inline = resolution.get('unresolved')
    if not isinstance(inline, list):
        raise ValueError('unresolved issues must be explicit')
    snapshot = resolution.get('issue_set')
    if snapshot:
        row = con.execute('SELECT * FROM orch_issue_snapshots WHERE id=? AND task=? AND epoch=?', (snapshot['id'], task, run['epoch'])).fetchone()
        if not row or any(row[field] != snapshot[key] for field, key in [('basis', 'basis_key'), ('revision', 'revision'), ('count', 'count'), ('sha256', 'sha256')]):
            raise ValueError('issue snapshot unavailable or changed')
        digest, count = hashlib.sha256(), 0
        for item in con.execute('SELECT key,data FROM orch_issue_snapshot_items WHERE snapshot=? ORDER BY key', (snapshot['id'],)):
            digest.update((item['key'] + '\0' + item['data'] + '\n').encode('utf-8'))
            count += 1
        if count != row['count'] or digest.hexdigest() != row['sha256']:
            raise ValueError('issue snapshot integrity check failed')
    def issues():
        yield from inline
        if snapshot:
            for item in con.execute('SELECT data FROM orch_issue_snapshot_items WHERE snapshot=? ORDER BY key', (snapshot['id'],)):
                yield json.loads(item[0])
    targets = review['basis']['targets']
    def validate_ref(ref):
        if not isinstance(ref, str):
            raise ValueError('invalid resolution evidence reference')
        if ref.startswith('work:') and '@' in ref:
            ident, revision = ref[5:].rsplit('@', 1)
            row = con.execute('SELECT data FROM orch_work WHERE task=? AND id=? AND epoch=?', (task, ident, run['epoch'])).fetchone()
            work = json.loads(row[0]) if row else None
            if not work or not revision.isdigit() or int(revision) != work.get('result_revision', 0) or not work.get('result') or run.get('targets') != targets:
                raise ValueError('stale resolution work evidence')
            if work.get('result_external'):
                full = con.execute('SELECT body,sha256 FROM orch_results WHERE work=? AND revision=?', (ident, int(revision))).fetchone()
                if not full or full['sha256'] != work.get('result_sha256') or hashlib.sha256(full['body'].encode('utf-8')).hexdigest() != full['sha256']:
                    raise ValueError('full resolution result unavailable or changed')
        elif ref.startswith('record:'):
            evidence = con.execute('SELECT data FROM records WHERE task=? AND id=?', (task, ref[7:])).fetchone()
            if not evidence:
                raise ValueError('resolution evidence is absent or belongs to another task')
            data = json.loads(evidence[0])
            if data.get('target') and not any(t['id'] == data['target'] and t['generation'] == data.get('generation') for t in targets):
                raise ValueError('resolution evidence target generation is stale')
        else:
            raise ValueError('resolution evidence must be record:ID or work:ID@RESULT_REVISION')
    covered = set()
    for item in issues():
        if not isinstance(item, dict) or item.get('disposition') != 'out_of_scope' or not item.get('reason'):
            raise ValueError('in-scope unresolved objectives cannot be silently completed')
        if item.get('work'):
            if not con.execute('SELECT 1 FROM orch_work WHERE task=? AND epoch=? AND id=?', (task, run['epoch'], item['work'])).fetchone():
                raise ValueError('issue work outside current epoch')
            covered.add(item['work'])
        for ref in item.get('evidence_refs', []): validate_ref(ref)
    if con.execute("SELECT 1 FROM orch_work WHERE task=? AND epoch=? AND json_extract(data,'$.state') IN ('launching','running','stopping','cleanup_unknown','pending','returned') LIMIT 1", (task, run['epoch'])).fetchone():
        raise ValueError('unresolved orchestration branches remain; review or explicitly retire them')
    for row in con.execute("SELECT id FROM orch_work WHERE task=? AND epoch=? AND json_extract(data,'$.state')='needs_more_evidence'", (task, run['epoch'])):
        if row['id'] not in covered:
            raise ValueError('needs_more_evidence branch must remain explicit in resolution')
    for ref in resolution['evidence_refs']: validate_ref(ref)


def require_orchestration_resolution(con, task):
    # If caller opened global database() with 0 args while task lives in a shard, redirect transparently.
    if task_has_shard(task) and not con.execute('SELECT 1 FROM tasks WHERE id=?', (task,)).fetchone():
        with database(task, write_tx=False) as shard_con:
            return _require_orchestration_resolution_on(shard_con, task)
    return _require_orchestration_resolution_on(con, task)


def process_identity(pid):
    try:
        raw = Path('/proc') / str(pid) / 'stat'
        parts = raw.read_text().rsplit(')', 1)[1].split()
        if parts[0] == 'Z':
            return None
        boot = Path('/proc/sys/kernel/random/boot_id').read_text().strip()
        return boot + ':' + parts[19]
    except (OSError, IndexError):
        return None


def inspect_status(con, task, leases_con=None):
    data = get_task(con, task)
    def rows(c, table):
        return [dict(x) for x in c.execute('SELECT * FROM ' + table + ' WHERE task=?', (task,))]
    resources = reconcile_resources(con, task)
    leases = rows(leases_con or con, 'leases')
    for item in leases:
        item['expired'] = item['expires'] <= time.time()
    targets = rows(con, 'targets')
    for item in targets:
        item['data'] = json.loads(item['data'])
        latest = con.execute('SELECT MAX(generation) FROM targets WHERE task=? AND id=?', (task, item['id'])).fetchone()[0]
        item['current'] = item['generation'] == latest
    records = rows(con, 'records')
    for item in records:
        item['data'] = json.loads(item['data'])
    result = {'task': data, 'targets': targets, 'resources': resources, 'leases': leases, 'records': records}
    if con.execute("SELECT 1 FROM sqlite_master WHERE name='orch_runs'").fetchone():
        row = con.execute('SELECT data FROM orch_runs WHERE task=?', (task,)).fetchone()
        if row:
            run = json.loads(row[0]); review = run.get('resolution_review') or {}
            result['orchestration_decision'] = {'state': review.get('state', 'pending'), 'current': review.get('basis') == orchestration_basis(con, task, run),
                                               'resolution': review.get('resolution'), 'delivery': review.get('delivery'), 'authority': 'coordinator assessment, not verified goal completion'}
    return result


def reconcile_resources(con, task):
    resources = [dict(x) for x in con.execute('SELECT * FROM resources WHERE task=?', (task,))]
    for item in resources:
        data = json.loads(item['data'])
        pid = data.get('pid')
        if pid:
            item['identity_matches'] = process_identity(int(pid)) == data.get('process_identity')
            if data.get('status') == 'active' and not item['identity_matches']:
                data['status'] = 'inactive'
                data['outcome'] = 'unknown-reconcile-before-retry'
                con.execute('UPDATE resources SET data=? WHERE id=?', (packed(data), item['id']))
                event(con, 'resource-observed-inactive', {'id': item['id'], 'pid': pid}, task=task)
        item['data'] = data
    return resources


def active_resource_count(con, task, exclude=None):
    return sum(item['id'] != exclude and item['data'].get('status') == 'active' for item in reconcile_resources(con, task))


def require_native_jobs_stopped(con, task, target=None):
    if con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='orch_work'").fetchone():
        active = con.execute("SELECT id FROM orch_work WHERE task=? AND json_extract(data,'$.state') IN ('launching','running','stopping','cleanup_unknown') LIMIT 1", (task,)).fetchone()
        if active:
            raise ValueError('orchestrated Solver cleanup unconfirmed; pause/cancel in its owning host before changing task/target')
    if not con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='analysis_native_jobs'").fetchone():
        return
    rows = con.execute('SELECT data FROM analysis_native_jobs WHERE task=?', (task,))
    for row in rows:
        data = json.loads(row[0])
        if (target is None or data.get('target_id') == target or data.get('kind') == 're_owner' and any(t['id'] == target for t in data.get('target_basis', []))) and data.get('status') in ('launching', 'running', 'stopping', 'cleanup_unknown'):
            raise ValueError('native job cleanup unconfirmed; use owning host analysis_session lifecycle entry before changing task/target')


def check_lease(con, resource, task, owner, token):
    row = con.execute('SELECT * FROM leases WHERE resource=?', (resource,)).fetchone()
    if not row or row['task'] != task or row['owner'] != owner or row['token'] != token or row['expires'] <= time.time():
        raise ValueError('write lease absent, expired, or owned by another actor')
    return row


def _health_report():
    sharded = is_sharded()
    with global_database(write_tx=False) as gcon:
        g_integrity = gcon.execute('PRAGMA quick_check').fetchone()[0]
        counts = {table: gcon.execute('SELECT COUNT(*) FROM ' + table).fetchone()[0]
                  for table in ('tasks', 'sessions', 'events', 'records', 'leases', 'resources')}
        last_event_at = gcon.execute('SELECT MAX(ts) FROM events').fetchone()[0]
        shard_rows = gcon.execute('SELECT task, rel_path, status FROM task_shards').fetchall()
        legacy_task_ids = {r[0] for r in gcon.execute('SELECT id FROM tasks')}
    bad_shards = []
    shard_count = 0
    for srow in shard_rows:
        stask = srow['task']
        spath = STATE / srow['rel_path']
        if not spath.is_file():
            bad_shards.append(f'{stask}:missing')
            continue
        shard_count += 1
        try:
            scon = sqlite3.connect(spath.as_uri() + '?mode=ro', uri=True, timeout=3)
            try:
                if srow['status'] == 'running':
                    chk = scon.execute('PRAGMA quick_check').fetchone()[0]
                    if chk != 'ok':
                        bad_shards.append(f'{stask}:{chk}')
                if stask not in legacy_task_ids:
                    counts['tasks'] += scon.execute('SELECT COUNT(*) FROM tasks').fetchone()[0]
                counts['events'] += scon.execute('SELECT COUNT(*) FROM events').fetchone()[0]
                counts['records'] += scon.execute('SELECT COUNT(*) FROM records').fetchone()[0]
                counts['resources'] += scon.execute('SELECT COUNT(*) FROM resources').fetchone()[0]
                ts = scon.execute('SELECT MAX(ts) FROM events').fetchone()[0]
                if ts is not None and (last_event_at is None or ts > last_event_at):
                    last_event_at = ts
            finally:
                scon.close()
        except sqlite3.Error as exc:
            bad_shards.append(f'{stask}:{exc}')
    ok = g_integrity == 'ok' and not bad_shards
    integrity = 'ok' if ok else (g_integrity if g_integrity != 'ok' else '; '.join(bad_shards))
    return {
        'status': 'ok' if ok else 'degraded',
        'integrity': integrity,
        'state': str(STATE),
        'runtime_version': VERSION,
        'sharded': sharded or shard_count > 0,
        'shard_count': shard_count,
        'counts': counts,
        'last_event_at': last_event_at,
    }


def _list_tasks():
    out = []
    seen = set()
    with global_database(write_tx=False) as gcon:
        shard_rows = gcon.execute('SELECT task, rel_path FROM task_shards ORDER BY created_at ASC').fetchall()
        legacy_rows = [json.loads(r[0]) for r in gcon.execute('SELECT data FROM tasks')]
    for srow in shard_rows:
        spath = STATE / srow['rel_path']
        if not spath.is_file():
            continue
        scon = sqlite3.connect(spath.as_uri() + '?mode=ro', uri=True, timeout=3)
        try:
            row = scon.execute('SELECT data FROM tasks WHERE id=?', (srow['task'],)).fetchone()
            if row:
                seen.add(srow['task'])
                out.append(json.loads(row[0]))
        finally:
            scon.close()
    for item in legacy_rows:
        if item.get('id') not in seen:
            out.append(item)
    return out


def execute(args):
    if args.command == 'discover':
        return discover(args)
    if args.command == 'guard':
        return guard(args)
    if args.command == 'health':
        return _health_report()
    if args.command == 'list':
        return _list_tasks()

    if args.command == 'init':
        task = args.id or uuid.uuid4().hex
        now = time.time()
        data = {'id': task, 'goal': args.goal, 'status': 'running', 'created_at': now,
                'constraints': load_data(args), 'checkpoint': {}, 'schema_version': 1}
        cwd_str = str(Path.cwd())
        if is_sharded():
            with global_database(write_tx=True) as gcon:
                if gcon.execute('SELECT 1 FROM task_shards WHERE task=?', (task,)).fetchone() or gcon.execute('SELECT 1 FROM tasks WHERE id=?', (task,)).fetchone():
                    raise ValueError('task already exists: ' + str(task))
                if args.session:
                    existing = gcon.execute('SELECT task FROM sessions WHERE id=?', (args.session,)).fetchone()
                    if existing and existing[0] and existing[0] != task:
                        raise ValueError('session already bound; use bind to explicitly reassign')
                    gcon.execute('INSERT INTO sessions(id,task,cwd) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET task=excluded.task,cwd=excluded.cwd',
                                 (args.session, task, cwd_str))
                gcon.execute('INSERT INTO task_shards(task,rel_path,status,owner,created_at,updated_at) VALUES(?,?,?,?,?,?)',
                             (task, shard_rel_path(task), 'running', args.session, now, now))
            with database(task, create_shard=True) as scon:
                scon.execute('INSERT INTO tasks VALUES(?,?)', (task, packed(data)))
                if args.session:
                    scon.execute('INSERT INTO sessions(id,task,cwd) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET task=excluded.task,cwd=excluded.cwd',
                                 (args.session, task, cwd_str))
                event(scon, 'task-created', data, args.session or '', task)
            return data
        with database() as con:
            con.execute('INSERT INTO tasks VALUES(?,?)', (task, packed(data)))
            if args.session:
                existing = con.execute('SELECT task FROM sessions WHERE id=?', (args.session,)).fetchone()
                if existing and existing[0] and existing[0] != task:
                    raise ValueError('session already bound; use bind to explicitly reassign')
                con.execute('INSERT INTO sessions(id,task,cwd) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET task=excluded.task',
                            (args.session, task, cwd_str))
            event(con, 'task-created', data, args.session or '', task)
            return data

    task = getattr(args, 'task', None)
    sharded_task = task_has_shard(task)

    if args.command == 'bind':
        cwd_str = str(Path.cwd())
        if sharded_task or is_sharded():
            with global_database(write_tx=True) as gcon:
                old = gcon.execute('SELECT task FROM sessions WHERE id=?', (args.session,)).fetchone()
                old_task = old[0] if old else None
            if old_task and old_task != task:
                with database(old_task, write_tx=False) as old_con:
                    require_native_jobs_stopped(old_con, old_task)
            with database(task) as scon:
                get_task(scon, task)
                scon.execute('INSERT INTO sessions(id,task,cwd) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET task=excluded.task,cwd=excluded.cwd',
                             (args.session, task, cwd_str))
                event(scon, 'session-bound', {}, args.session, task)
            with global_database(write_tx=True) as gcon:
                gcon.execute('INSERT INTO sessions(id,task,cwd) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET task=excluded.task,cwd=excluded.cwd',
                             (args.session, task, cwd_str))
                gcon.execute('UPDATE task_shards SET owner=?, updated_at=? WHERE task=?', (args.session, time.time(), task))
            return {'bound': args.session, 'task': task}

    if args.command == 'lease' and sharded_task:
        if args.ttl <= 0:
            raise ValueError('ttl must be positive')
        with database(task, write_tx=False) as scon:
            t_data = get_task(scon, task)
        with global_database(write_tx=True) as gcon:
            row = gcon.execute('SELECT * FROM leases WHERE resource=?', (args.resource,)).fetchone()
            if args.action == 'acquire':
                if t_data['status'] != 'running':
                    raise ValueError('only running tasks acquire leases')
                if row and row['expires'] > time.time():
                    raise ValueError('resource already leased; renew with its current token')
                token = uuid.uuid4().hex
                gcon.execute('INSERT OR REPLACE INTO leases VALUES(?,?,?,?,?)',
                             (args.resource, task, args.owner, token, time.time() + args.ttl))
            else:
                check_lease(gcon, args.resource, task, args.owner, args.token)
                token = args.token
                if args.action == 'release':
                    gcon.execute('DELETE FROM leases WHERE resource=?', (args.resource,))
                else:
                    gcon.execute('UPDATE leases SET expires=? WHERE resource=?', (time.time() + args.ttl, args.resource))
        with database(task) as scon:
            event(scon, 'lease-' + args.action, {'resource': args.resource, 'owner': args.owner}, task=task)
        return {'resource': args.resource, 'token': token, 'action': args.action}

    with database(task) as con:
        get_task(con, task)
        if args.command == 'status':
            if sharded_task:
                with global_database(write_tx=False) as gcon:
                    return inspect_status(con, task, leases_con=gcon)
            return inspect_status(con, task)
        if args.command == 'bind':
            old = con.execute('SELECT task FROM sessions WHERE id=?', (args.session,)).fetchone()
            if old and old[0] and old[0] != task:
                require_native_jobs_stopped(con, old[0])
            con.execute('INSERT INTO sessions(id,task,cwd) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET task=excluded.task',
                        (args.session, task, str(Path.cwd())))
            event(con, 'session-bound', {}, args.session, task)
            return {'bound': args.session, 'task': task}
        if args.command in ('checkpoint', 'transition'):
            data = get_task(con, task)
            checkpoint = load_data(args)
            status_changed = False
            if args.command == 'transition':
                if args.status != 'running':
                    require_native_jobs_stopped(con, task)
                if data['status'] == 'complete' and args.status == 'running':
                    if checkpoint.get('reopen') is not True:
                        raise ValueError('reopening a completed task requires data.reopen=true')
                    if not checkpoint.get('summary'):
                        raise ValueError('reopening a completed task requires a summary')
                if args.status != data['status'] and args.status not in TRANSITIONS[data['status']]:
                    raise ValueError('invalid task transition')
                if args.status != 'running' and not checkpoint.get('summary'):
                    raise ValueError('non-running transition needs a checkpoint summary')
                active = [x['data'] for x in reconcile_resources(con, task) if x['data'].get('status') == 'active']
                if args.status in ('paused', 'complete', 'cancelled') and active and not checkpoint.get('resource_plan'):
                    raise ValueError('active resources need explicit resource_plan; they are not terminated automatically')
                if args.status == 'complete' and con.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='mem_work'").fetchone():
                    pending = con.execute("SELECT id FROM mem_work WHERE task=? AND state NOT IN ('adopted','retired') LIMIT 1", (task,)).fetchone()
                    if pending:
                        raise ValueError('unresolved collaboration work remains; review or retire it explicitly')
                if args.status == 'complete' and checkpoint.get('unresolved'):
                    raise ValueError('unresolved objective remains; save checkpoint and pause/block as appropriate')
                if args.status == 'complete':
                    require_orchestration_resolution(con, task)
                status_changed = data['status'] != args.status
                data['status'] = args.status
            data['checkpoint'] = checkpoint
            data['updated_at'] = time.time()
            save_task(con, task, data)
            event(con, args.command, checkpoint, task=task)
            if sharded_task and status_changed:
                with global_database(write_tx=True) as gcon:
                    gcon.execute('UPDATE task_shards SET status=?, updated_at=? WHERE task=?',
                                 (data['status'], data['updated_at'], task))
            return data
        if args.command == 'target':
            require_native_jobs_stopped(con, task, args.id)
            data = load_data(args)
            current = con.execute('SELECT MAX(generation) FROM targets WHERE task=? AND id=?', (task, args.id)).fetchone()[0] or 0
            generation = current + 1
            con.execute('INSERT INTO targets VALUES(?,?,?,?)', (task, args.id, generation, packed(data)))
            event(con, 'target-generation', {'id': args.id, 'generation': generation, 'data': data}, task=task)
            return {'target': args.id, 'generation': generation}
        if args.command == 'artifact':
            path = Path(args.path).resolve(strict=True)
            h = hashlib.sha256()
            with path.open('rb') as stream:
                for chunk in iter(lambda: stream.read(1048576), b''):
                    h.update(chunk)
            digest = h.hexdigest()
            data = {'path': str(path), 'sha256': digest, 'size': path.stat().st_size}
            con.execute('INSERT OR IGNORE INTO artifacts VALUES(?,?)', (digest, packed(data)))
            event(con, 'artifact-linked', data, task=task)
            return data
        if args.command == 'record':
            data = load_data(args)
            if data.get('target'):
                valid_target(con, task, data['target'], data.get('generation'))
            if args.kind == 'claim':
                if data.get('origin') not in ('observed', 'inferred'):
                    raise ValueError('claim needs origin: observed|inferred')
                if data.get('verification') not in ('untested', 'tested', 'accepted'):
                    raise ValueError('claim needs verification: untested|tested|accepted')
                evidence = data.get('evidence', [])
                if not isinstance(evidence, list):
                    raise ValueError('evidence must be an array of evidence record IDs')
                for evidence_id in evidence:
                    row = con.execute('SELECT kind,data FROM records WHERE id=? AND task=?', (evidence_id, task)).fetchone()
                    if not row or row[0] != 'evidence':
                        raise ValueError('unknown evidence record: ' + str(evidence_id))
                    linked = json.loads(row[1])
                    if data.get('target') and (linked.get('target'), linked.get('generation')) != (data['target'], data.get('generation')):
                        raise ValueError('evidence from another target/generation must be explicitly revalidated')
                if data['verification'] != 'untested' and not evidence:
                    raise ValueError('tested/accepted claim needs evidence references')
                if data['verification'] == 'accepted':
                    raise ValueError('trusted acceptance-receipt adapter not configured; new accepted promotion refused')
            if args.kind == 'evidence':
                path = Path(data['path']).resolve(strict=True)
                if not path.is_file():
                    raise ValueError('evidence must be a real file')
                data['path'] = str(path)
                data['sha256'] = hashlib.sha256(path.read_bytes()).hexdigest()
            ident = uuid.uuid4().hex
            con.execute('INSERT INTO records VALUES(?,?,?,?)', (ident, task, args.kind, packed(data)))
            event(con, args.kind, {'id': ident, 'data': data}, task=task)
            return {'id': ident, 'kind': args.kind, 'data': data}
        if args.command == 'lease':
            if args.ttl <= 0:
                raise ValueError('ttl must be positive')
            row = con.execute('SELECT * FROM leases WHERE resource=?', (args.resource,)).fetchone()
            if args.action == 'acquire':
                if get_task(con, task)['status'] != 'running':
                    raise ValueError('only running tasks acquire leases')
                if row and row['expires'] > time.time():
                    raise ValueError('resource already leased; renew with its current token')
                token = uuid.uuid4().hex
                con.execute('INSERT OR REPLACE INTO leases VALUES(?,?,?,?,?)',
                            (args.resource, task, args.owner, token, time.time() + args.ttl))
            else:
                check_lease(con, args.resource, task, args.owner, args.token)
                token = args.token
                if args.action == 'release':
                    con.execute('DELETE FROM leases WHERE resource=?', (args.resource,))
                else:
                    con.execute('UPDATE leases SET expires=? WHERE resource=?', (time.time() + args.ttl, args.resource))
            event(con, 'lease-' + args.action, {'resource': args.resource, 'owner': args.owner}, task=task)
            return {'resource': args.resource, 'token': token, 'action': args.action}
        if args.command == 'resource':
            data = load_data(args)
            if data.get('pid'):
                identity = process_identity(int(data['pid']))
                if not identity:
                    raise ValueError('PID is not a live Linux process')
                data['process_identity'] = identity
            data.setdefault('status', 'active')
            old = con.execute('SELECT task FROM resources WHERE id=?', (args.id,)).fetchone()
            if old and old[0] != task:
                raise ValueError('resource belongs to another task')
            cap = get_task(con, task).get('constraints', {}).get('max_active_resources')
            if cap is not None and data['status'] == 'active':
                active = active_resource_count(con, task, exclude=args.id)
                if active >= int(cap):
                    raise ValueError('explicit max_active_resources budget exhausted')
            con.execute('INSERT OR REPLACE INTO resources VALUES(?,?,?)', (args.id, task, packed(data)))
            event(con, 'resource-registered', {'id': args.id, 'data': data}, task=task)
            return data
        if args.command == 'events':
            return [dict(row) for row in con.execute('SELECT * FROM events WHERE task=? ORDER BY id DESC LIMIT ?', (task, args.limit))]
    raise ValueError('unsupported command')


def discover(args):
    tools = args.tools or ['python3', 'node', 'java', 'file', 'gdb', 'tshark', 'ffuf', 'sage', 'wine']
    result = {'checked_at': time.time(), 'system': platform.platform(), 'architecture': platform.machine(),
              'python': sys.executable, 'tools': {t: shutil.which(t) for t in tools}, 'venvs': {},
              'proxy_variable_names': sorted(k for k in os.environ if k.lower() in ('http_proxy', 'https_proxy', 'all_proxy', 'no_proxy')),
              'invalidate_on': ['environment/path change', 'interpreter/package update', 'execution failure']}
    for name in ('ghidra-rpc-venv', 're-tools-venv', 're-pwn-venv', 'ctf-venv', 'unpacker-venv'):
        path = Path.home() / name / 'bin/python3'
        if path.exists():
            result['venvs'][name] = str(path)
    if args.python and args.module:
        probe = subprocess.run([args.python, '-c', 'import importlib,sys; importlib.import_module(sys.argv[1]); print("import-ok")', args.module],
                               capture_output=True, text=True, timeout=15)
        result['import_probe'] = {'interpreter': args.python, 'module': args.module, 'returncode': probe.returncode,
                                  'stdout': probe.stdout[-1000:], 'stderr': probe.stderr[-1000:]}
    return result


def guard(args):
    cmd = args.argv[1:] if args.argv and args.argv[0] == '--' else args.argv
    if not cmd:
        raise ValueError('guard needs a command after --')
    sharded_task = task_has_shard(args.task)
    if args.timeout <= 0:
        raise ValueError('timeout must be positive')
    # Reserve the lease across the operation. Expired old tokens cannot recover it.
    with database(args.task) as con:
        if get_task(con, args.task)['status'] != 'running':
            raise ValueError('task is not running')
        if args.target:
            valid_target(con, args.task, args.target, args.generation)
        if sharded_task:
            with global_database(write_tx=True) as gcon:
                check_lease(gcon, args.resource, args.task, args.owner, args.token)
                gcon.execute('UPDATE leases SET expires=? WHERE resource=?', (time.time() + args.timeout + 30, args.resource))
        else:
            check_lease(con, args.resource, args.task, args.owner, args.token)
            con.execute('UPDATE leases SET expires=? WHERE resource=?', (time.time() + args.timeout + 30, args.resource))
        event(con, 'guard-dispatch', {'resource': args.resource, 'command_hash': hashlib.sha256(packed(cmd).encode()).hexdigest()}, task=args.task)
    proc = subprocess.Popen(cmd, start_new_session=True)
    deadline = time.monotonic() + args.timeout
    def stop_tree():
        import signal
        try:
            os.killpg(proc.pid, signal.SIGTERM)
        except ProcessLookupError:
            return
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            pass
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        proc.wait()
    try:
        while proc.poll() is None:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                stop_tree()
                rc = 124
                break
            try:
                rc = proc.wait(timeout=min(1, remaining))
            except subprocess.TimeoutExpired:
                with database(args.task, write_tx=False) as con:
                    if sharded_task:
                        with global_database(write_tx=False) as gcon:
                            check_lease(gcon, args.resource, args.task, args.owner, args.token)
                    else:
                        check_lease(con, args.resource, args.task, args.owner, args.token)
                    if get_task(con, args.task)['status'] != 'running':
                        raise ValueError('task changed state during guarded operation; outcome needs reconciliation')
                    if args.target:
                        valid_target(con, args.task, args.target, args.generation)
        else:
            rc = proc.returncode
        stop_tree()
    except BaseException:
        stop_tree()
        with database(args.task) as con:
            event(con, 'guard-interrupted', {'resource': args.resource, 'outcome': 'unknown-reconcile-before-retry'}, task=args.task)
        raise
    with database(args.task) as con:
        event(con, 'guard-result', {'resource': args.resource, 'returncode': rc,
                                  'outcome': 'unknown-reconcile-before-retry' if rc == 124 else 'returned'}, task=args.task)
    return {'returncode': rc}


def parser():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--version', action='version', version=VERSION)
    commands = ap.add_subparsers(dest='command', required=True)
    def data(p):
        group = p.add_mutually_exclusive_group()
        group.add_argument('--file')
        group.add_argument('--data', default='{}')
    p = commands.add_parser('init'); p.add_argument('--goal', required=True); p.add_argument('--id'); p.add_argument('--session'); data(p)
    commands.add_parser('list')
    commands.add_parser('health')
    for name in ('status', 'bind', 'checkpoint', 'transition', 'target', 'artifact', 'record', 'lease', 'resource', 'events', 'guard'):
        p = commands.add_parser(name); p.add_argument('task')
        if name in ('checkpoint', 'transition', 'target', 'record', 'resource'): data(p)
        if name in ('target', 'resource'): p.add_argument('--id', required=True)
        if name == 'bind': p.add_argument('--session', required=True)
        if name == 'transition': p.add_argument('--status', required=True, choices=list(TRANSITIONS))
        if name == 'artifact': p.add_argument('--path', required=True)
        if name == 'record': p.add_argument('--kind', required=True, choices=['experiment', 'evidence', 'claim', 'hypothesis', 'handoff', 'note'])
        if name == 'events': p.add_argument('--limit', type=int, default=50)
        if name in ('lease', 'guard'):
            p.add_argument('--resource', required=True); p.add_argument('--owner', required=True); p.add_argument('--token')
        if name == 'lease':
            p.add_argument('--action', required=True, choices=['acquire', 'renew', 'release']); p.add_argument('--ttl', type=float, default=300)
        if name == 'guard':
            p.add_argument('--target'); p.add_argument('--generation', type=int); p.add_argument('--timeout', type=float, default=300)
    p = commands.add_parser('discover'); p.add_argument('--tools', nargs='*'); p.add_argument('--python'); p.add_argument('--module')
    return ap


if __name__ == '__main__':
    try:
        cli = sys.argv[1:]
        separator = cli.index('--') if '--' in cli else len(cli)
        args = parser().parse_args(cli[:separator])
        args.argv = cli[separator + 1:]
        result = execute(args)
        print(packed({'ok': True, 'result': result}))
        sys.exit(result['returncode'] if args.command == 'guard' else 0)
    except (ValueError, OSError, sqlite3.Error, subprocess.TimeoutExpired) as exc:
        print(packed({'ok': False, 'error': str(exc)}), file=sys.stderr)
        sys.exit(2)
