import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { sanitizeEvidencePayload, type EvidenceQuality } from '../evidence/sanitizer.js';

export type JobRunStatus =
  | 'CREATED'
  | 'VALIDATED'
  | 'QUEUED'
  | 'RUNNING'
  | 'WAITING_MANUAL_REVIEW'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'BLOCKED'
  | 'INCONCLUSIVE';

export const TERMINAL_JOB_STATUSES = new Set<JobRunStatus>([
  'SUCCEEDED',
  'FAILED',
  'CANCELLED',
  'BLOCKED',
  'INCONCLUSIVE'
]);

export interface RunRow {
  run_id: string;
  case_id: string;
  mode: string;
  engine_role: string;
  account_alias: string;
  build_commit: string;
  build_digest: string;
  status: JobRunStatus;
  reason: string | null;
  idempotency_key: string;
  duration_ms: number | null;
  created_at: string;
  updated_at: string;
}

/**
 * 15-table Spec 05 SQLite WAL evidence and orchestration database using Node built-in node:sqlite.
 */
export class KageLabDb {
  public readonly db: DatabaseSync;
  public readonly dbPath: string;

  constructor(dbPath: string) {
    const resolved = dbPath === ':memory:' ? ':memory:' : path.resolve(dbPath);
    this.dbPath = resolved;
    if (resolved !== ':memory:') {
      fs.mkdirSync(path.dirname(resolved), { recursive: true, mode: 0o700 });
    }
    this.db = new DatabaseSync(resolved);
    if (resolved !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.db.exec('PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS builds (
        build_id TEXT PRIMARY KEY,
        engine_role TEXT NOT NULL,
        version TEXT NOT NULL,
        git_commit TEXT NOT NULL,
        digest_sha256 TEXT NOT NULL,
        artifact_path TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS accounts_aliases (
        alias TEXT PRIMARY KEY,
        role TEXT NOT NULL,
        engine_role TEXT NOT NULL,
        lifecycle_state TEXT NOT NULL,
        masked_identity TEXT,
        device_context TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS features (
        feature_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        implementation_status TEXT NOT NULL,
        exposure TEXT NOT NULL,
        offline_status TEXT NOT NULL,
        live_status TEXT NOT NULL,
        client_rendering_status TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS scenarios (
        scenario_id TEXT PRIMARY KEY,
        revision INTEGER NOT NULL,
        feature_id TEXT NOT NULL,
        modes_json TEXT NOT NULL,
        requires_manual_review INTEGER NOT NULL DEFAULT 0,
        timeout_ms INTEGER NOT NULL,
        manifest_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS runs (
        run_id TEXT PRIMARY KEY,
        case_id TEXT NOT NULL,
        mode TEXT NOT NULL,
        engine_role TEXT NOT NULL,
        account_alias TEXT NOT NULL,
        build_commit TEXT NOT NULL,
        build_digest TEXT NOT NULL,
        status TEXT NOT NULL,
        reason TEXT,
        idempotency_key TEXT NOT NULL UNIQUE,
        duration_ms INTEGER,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS steps (
        step_id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES runs(run_id) ON DELETE CASCADE,
        step_name TEXT NOT NULL,
        status TEXT NOT NULL,
        duration_ms INTEGER NOT NULL,
        detail_json TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS assertions (
        assertion_id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES runs(run_id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        status TEXT NOT NULL,
        detail TEXT,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS evidence (
        evidence_id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES runs(run_id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        quality TEXT NOT NULL,
        digest_sha256 TEXT NOT NULL,
        byte_length INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS capability_contexts (
        context_id TEXT PRIMARY KEY,
        engine_role TEXT NOT NULL,
        feature_id TEXT NOT NULL,
        availability TEXT NOT NULL,
        evidence_level TEXT NOT NULL,
        reason TEXT,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS manual_reviews (
        ticket_id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES runs(run_id) ON DELETE CASCADE,
        case_id TEXT NOT NULL,
        observer_alias TEXT NOT NULL,
        status TEXT NOT NULL,
        observed_outcome TEXT,
        client_platform TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS hypotheses (
        hypothesis_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        target_component TEXT NOT NULL,
        summary TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS decisions (
        decision_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        rationale TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS benchmarks (
        benchmark_id TEXT PRIMARY KEY,
        engine_role TEXT NOT NULL,
        build_commit TEXT NOT NULL,
        metric_name TEXT NOT NULL,
        median_ms REAL NOT NULL,
        p95_ms REAL NOT NULL,
        ops_per_sec REAL,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS approvals_audit (
        audit_id TEXT PRIMARY KEY,
        approval_id TEXT,
        mode TEXT NOT NULL,
        decision TEXT NOT NULL,
        reason TEXT NOT NULL,
        account_alias TEXT,
        scenario_id TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS stop_events (
        stop_id TEXT PRIMARY KEY,
        active INTEGER NOT NULL,
        triggered_by TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL,
        cleared_at TEXT
      );

      CREATE TABLE IF NOT EXISTS budget_counters (
        scope_key TEXT PRIMARY KEY,
        used_count INTEGER NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    const existing = this.db.prepare('SELECT version FROM schema_migrations WHERE version = 1').get();
    if (!existing) {
      this.db
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (1, ?)')
        .run(new Date().toISOString());
    }

    try {
      this.db.exec('ALTER TABLE manual_reviews ADD COLUMN message_id TEXT');
    } catch {
      // Column already exists on upgraded SQLite DBs
    }
  }

  public listTables(): string[] {
    const rows = this.db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as Array<{ name: string }>;
    return rows.map((r) => r.name);
  }

  public isKillSwitchActive(): boolean {
    const row = this.db
      .prepare('SELECT active FROM stop_events ORDER BY rowid DESC LIMIT 1')
      .get() as { active?: number } | undefined;
    return row?.active === 1;
  }

  public activateKillSwitch(triggeredBy: string, reason: string): string {
    const stopId = `stop-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.db
        .prepare('INSERT INTO stop_events (stop_id, active, triggered_by, reason, created_at) VALUES (?, 1, ?, ?, ?)')
        .run(stopId, triggeredBy, reason, new Date().toISOString());
      this.db.exec('COMMIT;');
      return stopId;
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  public rearmKillSwitch(operatorId: string, reason: string): void {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.db
        .prepare(
          'INSERT INTO stop_events (stop_id, active, triggered_by, reason, created_at, cleared_at) VALUES (?, 0, ?, ?, ?, ?)'
        )
        .run(
          `rearm-${Date.now()}`,
          operatorId,
          reason,
          new Date().toISOString(),
          new Date().toISOString()
        );
      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  /**
   * Atomically reserves a single budget unit within BEGIN IMMEDIATE transaction so concurrent workers cannot exceed cap.
   */
  public reserveBudgetAtomic(scopeKey: string, limit: number): { allowed: boolean; used: number } {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const row = this.db
        .prepare('SELECT used_count FROM budget_counters WHERE scope_key = ?')
        .get(scopeKey) as { used_count?: number } | undefined;
      const current = row?.used_count ?? 0;
      if (current >= limit) {
        this.db.exec('COMMIT;');
        return { allowed: false, used: current };
      }
      const next = current + 1;
      this.db
        .prepare(
          `INSERT INTO budget_counters (scope_key, used_count, updated_at) VALUES (?, ?, ?)
           ON CONFLICT(scope_key) DO UPDATE SET used_count = excluded.used_count, updated_at = excluded.updated_at`
        )
        .run(scopeKey, next, new Date().toISOString());
      this.db.exec('COMMIT;');
      return { allowed: true, used: next };
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  public insertSanitizedEvidence(params: {
    evidenceId: string;
    runId: string;
    kind: string;
    quality: EvidenceQuality;
    payload: unknown;
    retentionDays?: number;
  }): { digestSha256: string; byteLength: number; redactedCount: number } {
    const clean = sanitizeEvidencePayload(params.payload);
    const now = new Date();
    const expires = new Date(now.getTime() + (params.retentionDays ?? 7) * 86_400_000);
    this.db
      .prepare(
        `INSERT INTO evidence (evidence_id, run_id, kind, quality, digest_sha256, byte_length, payload_json, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        params.evidenceId,
        params.runId,
        params.kind,
        params.quality,
        clean.digestSha256,
        clean.byteLength,
        JSON.stringify(clean.sanitized),
        expires.toISOString(),
        now.toISOString()
      );
    return {
      digestSha256: clean.digestSha256,
      byteLength: clean.byteLength,
      redactedCount: clean.redactedCount
    };
  }

  public purgeExpiredEvidence(nowIso: string = new Date().toISOString()): number {
    const info = this.db.prepare('DELETE FROM evidence WHERE expires_at < ?').run(nowIso);
    return Number(info.changes);
  }

  public recoverInterruptedRuns(): number {
    const now = new Date().toISOString();
    const info = this.db
      .prepare(
        `UPDATE runs
         SET status = 'INCONCLUSIVE',
             reason = COALESCE(reason || '; ', '') || 'recovered-non-terminal-on-restart',
             updated_at = ?
         WHERE status IN ('CREATED', 'VALIDATED', 'QUEUED', 'RUNNING')`
      )
      .run(now);
    return Number(info.changes);
  }

  public close(): void {
    this.db.close();
  }
}
