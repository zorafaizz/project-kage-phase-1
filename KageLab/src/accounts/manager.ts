import type { KageLabDb } from '../storage/db.js';

export type AccountAlias = 'wa-01' | 'wa-02' | 'wa-03' | 'wa-04';
export type AccountRole = 'Alpha / candidate' | 'Beta / stable' | 'Reference' | 'Observer';
export type EngineRole = 'candidate' | 'stable' | 'upstream' | 'observer';

export interface AccountRecord {
  alias: AccountAlias;
  role: AccountRole;
  engineRole: EngineRole;
  lifecycleState:
    | 'UNPROVISIONED'
    | 'PENDING_OWNER'
    | 'PAIRING'
    | 'CONNECTED'
    | 'READY'
    | 'DEGRADED'
    | 'DISCONNECTED'
    | 'NEEDS_PAIRING'
    | 'RESTRICTED';
  maskedIdentity: string | null;
  deviceContext: string | null;
  updatedAt: string;
}

const DEFAULT_ROLES: ReadonlyArray<{ alias: AccountAlias; role: AccountRole; engineRole: EngineRole }> = [
  { alias: 'wa-01', role: 'Alpha / candidate', engineRole: 'candidate' },
  { alias: 'wa-02', role: 'Beta / stable', engineRole: 'stable' },
  { alias: 'wa-03', role: 'Reference', engineRole: 'upstream' },
  { alias: 'wa-04', role: 'Observer', engineRole: 'observer' }
];

export class AccountManager {
  constructor(private readonly db: KageLabDb) {}

  public setupAccounts(mode: 'hybrid' | 'full'): AccountRecord[] {
    const now = new Date().toISOString();
    const stmt = this.db.db.prepare(
      `INSERT INTO accounts_aliases (alias, role, engine_role, lifecycle_state, masked_identity, device_context, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(alias) DO UPDATE SET
         role = excluded.role,
         engine_role = excluded.engine_role,
         device_context = excluded.device_context,
         updated_at = excluded.updated_at`
    );

    const out: AccountRecord[] = [];
    for (const entry of DEFAULT_ROLES) {
      const ctx =
        entry.alias === 'wa-04'
          ? mode === 'hybrid'
            ? 'official-client-observer-only'
            : 'full-mode-observer-dual-context'
          : `isolated-${entry.engineRole}-worker`;
      stmt.run(entry.alias, entry.role, entry.engineRole, 'UNPROVISIONED', `${entry.alias}:unlinked`, ctx, now);
      out.push({
        alias: entry.alias,
        role: entry.role,
        engineRole: entry.engineRole,
        lifecycleState: 'UNPROVISIONED',
        maskedIdentity: `${entry.alias}:unlinked`,
        deviceContext: ctx,
        updatedAt: now
      });
    }
    return out;
  }

  public registerObserverContext(alias: AccountAlias, deviceContext: string): AccountRecord {
    const now = new Date().toISOString();
    this.db.db
      .prepare(
        `INSERT INTO accounts_aliases (alias, role, engine_role, lifecycle_state, masked_identity, device_context, updated_at)
         VALUES (?, 'Observer', 'observer', 'PENDING_OWNER', ?, ?, ?)
         ON CONFLICT(alias) DO UPDATE SET device_context = excluded.device_context, lifecycle_state = 'PENDING_OWNER', updated_at = excluded.updated_at`
      )
      .run(alias, `${alias}:observer-device`, deviceContext, now);

    return this.getStatus().find((a) => a.alias === alias)!;
  }

  public attemptPairing(alias: AccountAlias, method: 'code' | 'qr'): { blocked: true; reason: string } {
    return {
      blocked: true,
      reason: `BLOCKED_LIVE: Manual owner TTY & non-root session custody required to pair ${alias} via ${method}.`
    };
  }

  public getStatus(): AccountRecord[] {
    const rows = this.db.db
      .prepare(
        'SELECT alias, role, engine_role, lifecycle_state, masked_identity, device_context, updated_at FROM accounts_aliases ORDER BY alias'
      )
      .all() as Array<{
      alias: AccountAlias;
      role: AccountRole;
      engine_role: EngineRole;
      lifecycle_state: AccountRecord['lifecycleState'];
      masked_identity: string | null;
      device_context: string | null;
      updated_at: string;
    }>;

    return rows.map((r) => ({
      alias: r.alias,
      role: r.role,
      engineRole: r.engine_role,
      lifecycleState: r.lifecycle_state,
      maskedIdentity: r.masked_identity,
      deviceContext: r.device_context,
      updatedAt: r.updated_at
    }));
  }

  public transitionState(
    alias: AccountAlias,
    lifecycleState: AccountRecord['lifecycleState'],
    maskedIdentity?: string
  ): void {
    const now = new Date().toISOString();
    if (maskedIdentity) {
      this.db.db
        .prepare('UPDATE accounts_aliases SET lifecycle_state = ?, masked_identity = ?, updated_at = ? WHERE alias = ?')
        .run(lifecycleState, maskedIdentity, now, alias);
    } else {
      this.db.db
        .prepare('UPDATE accounts_aliases SET lifecycle_state = ?, updated_at = ? WHERE alias = ?')
        .run(lifecycleState, now, alias);
    }
  }
}
