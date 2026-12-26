/**
 * Unified per-root SQLite StatePool with per-task database sharding.
 *
 * Architecture:
 * - Global Registry DB (<root>/state.sqlite3): holds only lightweight routing
 *   and cross-task coordination tables (sessions, task_shards, child_routes,
 *   orch_run_index, leases, control_*, mem_method_*), plus legacy base tables
 *   for backward compatibility with unsharded unit fixtures.
 * - Per-Task Shard DB (<root>/tasks/<safeTask>/state.sqlite3): holds 100% of a
 *   task's high-frequency tables (tasks, targets, artifacts, records, events,
 *   resources, reminders, analysis_job_*, mem_*, handoff_*, orch_*).
 * - Process-wide connection sharing: within the Node host process, all plugins
 *   share ONE DatabaseSync handle per SQLite file with SAVEPOINT-safe nested
 *   transactions, idle shard eviction + WAL checkpoint, and TRUNCATE checkpoint
 *   on shutdown.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';

const pools = new Map();
const txDepth = new WeakMap();

export function safeTaskId(task) {
  if (typeof task !== 'string' || !task || task.length > 200) {
    throw Error('Invalid task identifier');
  }
  if (/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(task) && task !== '.' && task !== '..') {
    return task;
  }
  return 'task-' + createHash('sha256').update(task).digest('hex').slice(0, 32);
}

export function shardDbPath(root, task) {
  return path.join(root, 'tasks', safeTaskId(task), 'state.sqlite3');
}

export function isShardingEnabled(root) {
  if (process.env.DSH_STATE_SHARDED === '1') return true;
  try {
    return fs.existsSync(path.join(root, 'sharding.json'));
  } catch {
    return false;
  }
}

export function enableShardingMarker(root) {
  fs.mkdirSync(path.join(root, 'tasks'), {recursive: true, mode: 0o700});
  fs.mkdirSync(path.join(root, 'sessions'), {recursive: true, mode: 0o700});
  const marker = path.join(root, 'sharding.json');
  if (!fs.existsSync(marker)) {
    const tmp = `${marker}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify({version: 1, mode: 'per-task'}) + '\n', {mode: 0o600});
    fs.renameSync(tmp, marker);
  }
}

const BASE_TASK_DDL = `
  CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, task TEXT, cwd TEXT);
  CREATE TABLE IF NOT EXISTS targets (task TEXT, id TEXT, generation INTEGER, data TEXT, PRIMARY KEY(task,id,generation));
  CREATE TABLE IF NOT EXISTS artifacts (hash TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, task TEXT, kind TEXT, data TEXT);
  CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, key TEXT UNIQUE, ts REAL, session TEXT, task TEXT, kind TEXT, data TEXT);
  CREATE TABLE IF NOT EXISTS leases (resource TEXT PRIMARY KEY, task TEXT, owner TEXT, token TEXT NOT NULL, expires REAL NOT NULL);
  CREATE TABLE IF NOT EXISTS resources (id TEXT PRIMARY KEY, task TEXT, data TEXT);
  CREATE TABLE IF NOT EXISTS reminders (key TEXT PRIMARY KEY, signature TEXT, ts REAL);
`;

const GLOBAL_INDEX_DDL = `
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
`;

export function checkpointDb(db, mode = 'PASSIVE') {
  try {
    if ((txDepth.get(db) ?? 0) === 0) {
      db.exec(`PRAGMA wal_checkpoint(${mode})`);
    }
  } catch {
    // Ignore read-only or busy checkpoint attempts during non-fatal maintenance.
  }
}

export function runInTransaction(db, fn) {
  const depth = txDepth.get(db) ?? 0;
  if (depth === 0) {
    db.exec('BEGIN IMMEDIATE');
    txDepth.set(db, 1);
    try {
      const value = fn();
      db.exec('COMMIT');
      return value;
    } catch (error) {
      try { db.exec('ROLLBACK'); } catch {}
      throw error;
    } finally {
      txDepth.set(db, 0);
    }
  }
  const sp = `dsh_sp_${depth}`;
  db.exec(`SAVEPOINT ${sp}`);
  txDepth.set(db, depth + 1);
  try {
    const value = fn();
    db.exec(`RELEASE SAVEPOINT ${sp}`);
    return value;
  } catch (error) {
    try { db.exec(`ROLLBACK TO SAVEPOINT ${sp}`); } catch {}
    try { db.exec(`RELEASE SAVEPOINT ${sp}`); } catch {}
    throw error;
  } finally {
    txDepth.set(db, depth);
  }
}

export class StatePool {
  constructor(root, {idleShardMs = 120000} = {}) {
    this.root = fs.realpathSync(root);
    this.globalFile = path.join(this.root, 'state.sqlite3');
    this.globalDb = new DatabaseSync(this.globalFile);
    this.globalDb.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=8000; PRAGMA foreign_keys=ON');
    this.globalDb.exec(GLOBAL_INDEX_DDL);
    this.shards = new Map();
    this.schemaInitializers = new Map();
    this.refs = 0;
    this.closed = false;
    this.idleShardMs = idleShardMs;
    this.sweepTimer = setInterval(() => this.evictIdleShards(), 60000);
    this.sweepTimer.unref?.();
  }

  hasTable(db, name) {
    return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  }

  registerTaskSchema(key, initFn, {applyGlobal = true} = {}) {
    this.schemaInitializers.set(key, initFn);
    if (applyGlobal) {
      initFn(this.globalDb);
    }
    for (const entry of this.shards.values()) {
      if (!entry.schemas.has(key)) {
        initFn(entry.db);
        entry.schemas.add(key);
      }
    }
  }

  isTaskSharded(task) {
    if (typeof task !== 'string' || !task) return false;
    if (this.shards.has(task)) return true;
    try {
      const file = shardDbPath(this.root, task);
      if (fs.existsSync(file)) return true;
      const row = this.globalDb.prepare('SELECT rel_path FROM task_shards WHERE task=?').get(task);
      return !!row && fs.existsSync(path.join(this.root, row.rel_path));
    } catch {
      return false;
    }
  }

  syncTaskSessions(task, shardDb) {
    if (!this.hasTable(this.globalDb, 'sessions') || !this.hasTable(shardDb, 'sessions')) return;
    const rows = this.globalDb.prepare('SELECT * FROM sessions WHERE task=?').all(task);
    for (const row of rows) {
      if ('cwd' in row) {
        shardDb.prepare('INSERT INTO sessions(id,task,cwd) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET task=excluded.task,cwd=excluded.cwd')
          .run(row.id, row.task, row.cwd ?? null);
      } else {
        shardDb.prepare('INSERT INTO sessions(id,task) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET task=excluded.task')
          .run(row.id, row.task);
      }
    }
  }

  openShard(task, {create = false} = {}) {
    const existing = this.shards.get(task);
    if (existing && !existing.closed) {
      existing.lastUsed = Date.now();
      this.syncTaskSessions(task, existing.db);
      return existing.db;
    }
    const file = shardDbPath(this.root, task);
    if (!create && !fs.existsSync(file)) return null;
    fs.mkdirSync(path.dirname(file), {recursive: true, mode: 0o700});
    const db = new DatabaseSync(file);
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=8000; PRAGMA foreign_keys=ON');
    db.exec(BASE_TASK_DDL);
    const schemas = new Set();
    for (const [key, initFn] of this.schemaInitializers) {
      initFn(db);
      schemas.add(key);
    }
    this.syncTaskSessions(task, db);
    this.shards.set(task, {db, file, lastUsed: Date.now(), schemas, closed: false});
    return db;
  }

  taskDb(task) {
    if (this.closed) throw Error('StatePool is closed');
    if (typeof task !== 'string' || !task) return this.globalDb;
    if (this.isTaskSharded(task)) {
      const shard = this.openShard(task);
      if (shard) return shard;
    }
    // If sharding is enabled on this state root and the task does not exist in legacy global tasks,
    // check again in case Python session.py just created the shard file.
    if (isShardingEnabled(this.root)) {
      const file = shardDbPath(this.root, task);
      if (fs.existsSync(file)) return this.openShard(task);
    }
    return this.globalDb;
  }

  tx(db, fn) {
    return runInTransaction(db, fn);
  }

  taskTx(task, fn) {
    const db = this.taskDb(task);
    return runInTransaction(db, () => fn(db));
  }

  sessionTask(sessionId) {
    if (typeof sessionId !== 'string' || !sessionId) return null;
    if (this.hasTable(this.globalDb, 'sessions')) {
      const row = this.globalDb.prepare('SELECT task FROM sessions WHERE id=?').get(sessionId);
      if (row?.task) return row.task;
    }
    const child = this.globalDb.prepare('SELECT task FROM child_routes WHERE child=?').get(sessionId);
    return child?.task ?? null;
  }

  registerChildRoute(child, kind, task, work = null, owner = null) {
    if (!child || !task) return;
    this.globalDb.prepare(
      `INSERT INTO child_routes(child,kind,task,work,owner,updated_at) VALUES(?,?,?,?,?,?)
       ON CONFLICT(child) DO UPDATE SET kind=excluded.kind,task=excluded.task,work=excluded.work,owner=COALESCE(excluded.owner,child_routes.owner),updated_at=excluded.updated_at`
    ).run(child, kind, task, work, owner, Date.now());
  }

  taskForChild(child, kind = null) {
    if (typeof child !== 'string' || !child) return null;
    const row = kind
      ? this.globalDb.prepare('SELECT task,work,owner FROM child_routes WHERE child=? AND kind=?').get(child, kind)
      : this.globalDb.prepare('SELECT task,work,owner FROM child_routes WHERE child=?').get(child);
    if (row?.task) return row;
    // Fallback for unindexed shards or legacy global tables
    if ((!kind || kind === 'orch') && this.hasTable(this.globalDb, 'orch_work')) {
      const legacy = this.globalDb.prepare("SELECT task,id FROM orch_work WHERE json_extract(data,'$.child')=? ORDER BY rowid DESC LIMIT 1").get(child);
      if (legacy?.task) return {task: legacy.task, work: legacy.id, owner: null};
    }
    if ((!kind || kind === 'mem') && this.hasTable(this.globalDb, 'mem_work')) {
      const legacy = this.globalDb.prepare('SELECT task,id FROM mem_work WHERE child=? ORDER BY rowid DESC LIMIT 1').get(child);
      if (legacy?.task) return {task: legacy.task, work: legacy.id, owner: null};
    }
    return null;
  }

  allChildIds(kind = 'mem') {
    const out = new Set();
    for (const row of this.globalDb.prepare('SELECT child FROM child_routes WHERE kind=?').all(kind)) {
      if (row.child) out.add(row.child);
    }
    if (kind === 'mem' && this.hasTable(this.globalDb, 'mem_work')) {
      for (const row of this.globalDb.prepare('SELECT DISTINCT child FROM mem_work WHERE child IS NOT NULL').all()) {
        if (row.child) out.add(row.child);
      }
    }
    return out;
  }

  updateOrchRunIndex(task, owner, state, epoch = null, host = null) {
    if (!task || !owner || !state) return;
    this.globalDb.prepare(
      `INSERT INTO orch_run_index(task,owner,state,epoch,host,updated_at) VALUES(?,?,?,?,?,?)
       ON CONFLICT(task) DO UPDATE SET owner=excluded.owner,state=excluded.state,epoch=excluded.epoch,host=excluded.host,updated_at=excluded.updated_at`
    ).run(task, owner, state, epoch, host, Date.now());
  }

  tasksForOwnerRuns(owner) {
    if (typeof owner !== 'string' || !owner) return [];
    const seen = new Set();
    const out = [];
    for (const row of this.globalDb.prepare('SELECT task FROM orch_run_index WHERE owner=? ORDER BY updated_at DESC').all(owner)) {
      if (row.task && !seen.has(row.task)) {
        seen.add(row.task);
        out.push(row.task);
      }
    }
    if (this.hasTable(this.globalDb, 'orch_runs')) {
      for (const row of this.globalDb.prepare('SELECT task FROM orch_runs WHERE owner=? ORDER BY rowid DESC').all(owner)) {
        if (row.task && !seen.has(row.task)) {
          seen.add(row.task);
          out.push(row.task);
        }
      }
    }
    return out;
  }

  allKnownRunTasks() {
    const seen = new Set();
    const out = [];
    for (const row of this.globalDb.prepare('SELECT task FROM orch_run_index ORDER BY updated_at ASC').all()) {
      if (row.task && !seen.has(row.task)) { seen.add(row.task); out.push(row.task); }
    }
    if (this.hasTable(this.globalDb, 'orch_runs')) {
      for (const row of this.globalDb.prepare('SELECT task FROM orch_runs ORDER BY rowid ASC').all()) {
        if (row.task && !seen.has(row.task)) { seen.add(row.task); out.push(row.task); }
      }
    }
    return out;
  }

  evictIdleShards(now = Date.now()) {
    if (this.closed) return 0;
    let evicted = 0;
    for (const [task, entry] of this.shards.entries()) {
      if (entry.closed) {
        this.shards.delete(task);
        continue;
      }
      if ((txDepth.get(entry.db) ?? 0) > 0) continue;
      if (now - entry.lastUsed >= this.idleShardMs) {
        checkpointDb(entry.db, 'PASSIVE');
        try { entry.db.close(); } catch {}
        entry.closed = true;
        this.shards.delete(task);
        evicted++;
      }
    }
    return evicted;
  }

  checkpointAll(mode = 'TRUNCATE') {
    for (const entry of this.shards.values()) {
      if (!entry.closed) checkpointDb(entry.db, mode);
    }
    checkpointDb(this.globalDb, mode);
  }

  closeNow() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.sweepTimer);
    for (const entry of this.shards.values()) {
      if (!entry.closed) {
        checkpointDb(entry.db, 'TRUNCATE');
        try { entry.db.close(); } catch {}
        entry.closed = true;
      }
    }
    this.shards.clear();
    checkpointDb(this.globalDb, 'TRUNCATE');
    try { this.globalDb.close(); } catch {}
    pools.delete(this.root);
  }
}

export function acquireStatePool(root, options = {}) {
  const realRoot = fs.realpathSync(root);
  let pool = pools.get(realRoot);
  if (!pool || pool.closed) {
    pool = new StatePool(realRoot, options);
    pools.set(realRoot, pool);
  }
  pool.refs++;
  let released = false;
  return {
    pool,
    release() {
      if (released) return;
      released = true;
      pool.refs = Math.max(0, pool.refs - 1);
      if (pool.refs === 0) {
        pool.closeNow();
      }
    },
  };
}

/**
 * Lightweight read-only multi-shard helper used by Topology AnalysisReader and
 * ReOwner so read-only observers never acquire write handles or interfere with
 * StatePool lifecycle when running standalone.
 */
export function openReadOnlyShardOrGlobal(root, task) {
  const realRoot = fs.realpathSync(root);
  if (task) {
    const shard = shardDbPath(realRoot, task);
    if (fs.existsSync(shard)) {
      const db = new DatabaseSync(shard, {readOnly: true});
      db.exec('PRAGMA busy_timeout=5000');
      return db;
    }
  }
  const globalFile = path.join(realRoot, 'state.sqlite3');
  if (!fs.existsSync(globalFile)) return null;
  const db = new DatabaseSync(globalFile, {readOnly: true});
  db.exec('PRAGMA busy_timeout=5000');
  return db;
}
