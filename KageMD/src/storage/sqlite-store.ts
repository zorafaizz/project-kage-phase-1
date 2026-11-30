import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface CommandAuditRecord {
  correlationId: string;
  commandName: string;
  senderRole: string;
  status: 'allowed' | 'denied' | 'failed';
  durationMs: number;
  createdAt: string;
}

/**
 * Metadata-only SQLite WAL storage for Kage MD.
 * Deliberately excludes WhatsApp credentials, keys, and raw chat message bodies.
 */
export class MetadataSqliteStore {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    const resolved = dbPath === ':memory:' ? ':memory:' : path.resolve(dbPath);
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
      CREATE TABLE IF NOT EXISTS command_audit (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        correlation_id TEXT NOT NULL,
        command_name TEXT NOT NULL,
        sender_role TEXT NOT NULL,
        status TEXT NOT NULL,
        duration_ms INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS plugin_states (
        plugin_id TEXT PRIMARY KEY,
        version TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS runtime_checkpoints (
        session_id TEXT PRIMARY KEY,
        lifecycle_state TEXT NOT NULL,
        build_commit TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
    const existing = this.db.prepare('SELECT version FROM schema_migrations WHERE version = 1').get();
    if (!existing) {
      this.db
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (1, ?)')
        .run(new Date().toISOString());
    }
  }

  public recordCommandAudit(entry: CommandAuditRecord): void {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.db
        .prepare(
          'INSERT INTO command_audit (correlation_id, command_name, sender_role, status, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(entry.correlationId, entry.commandName, entry.senderRole, entry.status, entry.durationMs, entry.createdAt);
      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  public upsertPluginState(pluginId: string, version: string, status: string): void {
    this.db
      .prepare(
        `INSERT INTO plugin_states (plugin_id, version, status, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(plugin_id) DO UPDATE SET version = excluded.version, status = excluded.status, updated_at = excluded.updated_at`
      )
      .run(pluginId, version, status, new Date().toISOString());
  }

  public upsertRuntimeCheckpoint(sessionId: string, lifecycleState: string, buildCommit: string): void {
    this.db
      .prepare(
        `INSERT INTO runtime_checkpoints (session_id, lifecycle_state, build_commit, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(session_id) DO UPDATE SET lifecycle_state = excluded.lifecycle_state, build_commit = excluded.build_commit, updated_at = excluded.updated_at`
      )
      .run(sessionId, lifecycleState, buildCommit, new Date().toISOString());
  }

  public listCommandAudits(limit = 50): CommandAuditRecord[] {
    const rows = this.db
      .prepare(
        'SELECT correlation_id, command_name, sender_role, status, duration_ms, created_at FROM command_audit ORDER BY id DESC LIMIT ?'
      )
      .all(limit) as Array<{
      correlation_id: string;
      command_name: string;
      sender_role: string;
      status: 'allowed' | 'denied' | 'failed';
      duration_ms: number;
      created_at: string;
    }>;

    return rows.map((r) => ({
      correlationId: r.correlation_id,
      commandName: r.command_name,
      senderRole: r.sender_role,
      status: r.status,
      durationMs: r.duration_ms,
      createdAt: r.created_at
    }));
  }

  public close(): void {
    this.db.close();
  }
}
