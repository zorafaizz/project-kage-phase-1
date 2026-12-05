import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { KageLabDb } from '../storage/db.js';

export const OwnerAckSchema = z.object({
  dedicatedTestAccounts: z.boolean(),
  serviceTermsReviewed: z.boolean(),
  residualRootRiskAccepted: z.boolean()
});

export const LiveLimitsSchema = z.object({
  maxInFlightPerAccount: z.number().int().min(1).max(1).default(1),
  minIntervalMs: z.number().int().min(10_000).default(10_000),
  maxSendsPerAccountPerDay: z.number().int().min(0).max(20).default(20),
  maxGlobalSendsPerDay: z.number().int().min(0).max(60).default(60)
});

export const PersistentApprovalManifestSchema = z.object({
  schemaVersion: z.literal(2),
  approvalId: z.string().nullable(),
  createdAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  mode: z.enum(['disabled', 'provisioning', 'live_approved']),
  ownerAck: OwnerAckSchema,
  engineBindings: z.record(z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04']), z.object({
    engineRole: z.enum(['candidate', 'stable', 'upstream', 'observer']),
    tarballSha256: z.string().min(8).nullable()
  })),
  allowedScenarioIds: z.array(z.string()),
  allowedTargetAliases: z.array(z.string()),
  limits: LiveLimitsSchema,
  allowStateChanges: z.boolean().default(false),
  manualActionsAllowed: z.array(z.enum(['pair', 'observer', 'logout', 'group_setup'])).default([])
});

export type PersistentApprovalManifest = z.infer<typeof PersistentApprovalManifestSchema>;

export const PrivateTargetMappingSchema = z.record(
  z.string().min(1).max(64),
  z.string().regex(/^[a-zA-Z0-9._-]+@(s\.whatsapp\.net|lid|g\.us|newsletter)$/)
);

export function maskJid(jid: string): string {
  const atIdx = jid.indexOf('@');
  if (atIdx <= 0) return 'redacted';
  const local = jid.slice(0, atIdx).split(':')[0] ?? '';
  const domain = jid.slice(atIdx + 1);
  if (local.length <= 4) {
    return `${local.slice(0, 1)}***@${domain}`;
  }
  const head = domain === 'g.us' ? local.slice(0, 4) : local.slice(0, 2);
  const tail = domain === 'g.us' ? local.slice(-3) : local.slice(-2);
  return `${head}***${tail}@${domain}`;
}

export function createDefaultManifest(): PersistentApprovalManifest {
  return {
    schemaVersion: 2,
    approvalId: null,
    createdAt: null,
    expiresAt: null,
    mode: 'disabled',
    ownerAck: {
      dedicatedTestAccounts: false,
      serviceTermsReviewed: false,
      residualRootRiskAccepted: false
    },
    engineBindings: {
      'wa-01': { engineRole: 'candidate', tarballSha256: null },
      'wa-02': { engineRole: 'stable', tarballSha256: null },
      'wa-03': { engineRole: 'upstream', tarballSha256: null },
      'wa-04': { engineRole: 'observer', tarballSha256: null }
    },
    allowedScenarioIds: [],
    allowedTargetAliases: [],
    limits: {
      maxInFlightPerAccount: 1,
      minIntervalMs: 10_000,
      maxSendsPerAccountPerDay: 20,
      maxGlobalSendsPerDay: 60
    },
    allowStateChanges: false,
    manualActionsAllowed: []
  };
}

export class ApprovalAndTargetStore {
  private readonly manifestPath: string;
  private readonly targetsPath: string;

  constructor(private readonly stateRootDir: string) {
    const configDir = path.join(path.resolve(stateRootDir), 'configuration');
    fs.mkdirSync(configDir, { recursive: true, mode: 0o700 });
    this.manifestPath = path.join(configDir, 'approval-manifest.json');
    this.targetsPath = path.join(configDir, 'targets.json');
  }

  public initDefaultManifest(): PersistentApprovalManifest {
    const def = createDefaultManifest();
    fs.writeFileSync(this.manifestPath, JSON.stringify(def, null, 2), { mode: 0o600 });
    return def;
  }

  public loadManifest(): PersistentApprovalManifest {
    if (!fs.existsSync(this.manifestPath)) {
      return createDefaultManifest();
    }
    return PersistentApprovalManifestSchema.parse(JSON.parse(fs.readFileSync(this.manifestPath, 'utf8')));
  }

  public saveApprovedManifest(input: Omit<PersistentApprovalManifest, 'schemaVersion' | 'approvalId' | 'createdAt'>): PersistentApprovalManifest {
    const full: PersistentApprovalManifest = PersistentApprovalManifestSchema.parse({
      ...input,
      schemaVersion: 2,
      approvalId: `apr-${crypto.randomUUID().slice(0, 12)}`,
      createdAt: new Date().toISOString()
    });
    fs.writeFileSync(this.manifestPath, JSON.stringify(full, null, 2), { mode: 0o600 });
    return full;
  }

  public revokeApproval(): PersistentApprovalManifest {
    return this.initDefaultManifest();
  }

  public getSanitizedView(): Record<string, unknown> {
    const m = this.loadManifest();
    return {
      schemaVersion: m.schemaVersion,
      approvalId: m.approvalId,
      mode: m.mode,
      expiresAt: m.expiresAt,
      ownerAck: m.ownerAck,
      allowedScenarioIds: m.allowedScenarioIds,
      allowedTargetAliases: m.allowedTargetAliases,
      limits: m.limits,
      allowStateChanges: m.allowStateChanges,
      manualActionsAllowed: m.manualActionsAllowed
    };
  }

  public setTargetMapping(alias: string, jid: string): void {
    const current = this.loadAllTargets();
    current[alias] = jid;
    const validated = PrivateTargetMappingSchema.parse(current);
    fs.writeFileSync(this.targetsPath, JSON.stringify(validated, null, 2), { mode: 0o600 });
  }

  public loadAllTargets(): Record<string, string> {
    if (!fs.existsSync(this.targetsPath)) return {};
    return PrivateTargetMappingSchema.parse(JSON.parse(fs.readFileSync(this.targetsPath, 'utf8')));
  }

  public resolveTargetJid(alias: string): string | null {
    const map = this.loadAllTargets();
    return map[alias] ?? null;
  }

  public getSanitizedTargetsSummary(): Record<
    string,
    { configured: boolean; kind: 'group' | 'user' | 'lid' | 'newsletter'; maskedJid: string }
  > {
    const map = this.loadAllTargets();
    const out: Record<string, { configured: boolean; kind: 'group' | 'user' | 'lid' | 'newsletter'; maskedJid: string }> =
      {};
    for (const [alias, jid] of Object.entries(map)) {
      const kind = jid.endsWith('@g.us')
        ? 'group'
        : jid.endsWith('@lid')
          ? 'lid'
          : jid.endsWith('@newsletter')
            ? 'newsletter'
            : 'user';
      out[alias] = { configured: true, kind, maskedJid: maskJid(jid) };
    }
    return out;
  }

  /**
   * Authoritative runtime check invoked at admission AND inside live worker right before dispatch.
   * Atomically reserves daily quota + enforces >=10s rolling cooldown per account in SQLite.
   */
  public authorizeLiveOperation(params: {
    db: KageLabDb;
    accountAlias: 'wa-01' | 'wa-02' | 'wa-03' | 'wa-04';
    targetAlias: string;
    scenarioId: string;
    requiresStateChange?: boolean;
    nowMs?: number;
  }): { allowed: boolean; reason: string; approvalId?: string | null } {
    if (params.db.isKillSwitchActive()) {
      return { allowed: false, reason: 'kill-switch-active' };
    }

    const m = this.loadManifest();
    if (m.mode !== 'live_approved') {
      return { allowed: false, reason: `manifest-mode-disallows-send:${m.mode}` };
    }

    if (!m.ownerAck.dedicatedTestAccounts || !m.ownerAck.serviceTermsReviewed || !m.ownerAck.residualRootRiskAccepted) {
      return { allowed: false, reason: 'missing-owner-acknowledgements' };
    }

    const now = params.nowMs ?? Date.now();
    const expMs = m.expiresAt ? Date.parse(m.expiresAt) : NaN;
    if (!Number.isFinite(expMs) || expMs <= now) {
      return { allowed: false, reason: 'approval-expired' };
    }

    if (!m.allowedScenarioIds.includes(params.scenarioId)) {
      return { allowed: false, reason: 'scenario-not-approved' };
    }

    if (!m.allowedTargetAliases.includes(params.targetAlias)) {
      return { allowed: false, reason: 'target-alias-not-approved' };
    }

    if (params.requiresStateChange && !m.allowStateChanges) {
      return { allowed: false, reason: 'state-changes-disallowed' };
    }

    const dayBucket = new Date(now).toISOString().slice(0, 10);
    const acctKey = `daily:${m.approvalId}:${dayBucket}:${params.accountAlias}`;
    const globalKey = `daily:${m.approvalId}:${dayBucket}:__global__`;
    const cooldownKey = `cooldown:${params.accountAlias}`;

    params.db.db.exec('BEGIN IMMEDIATE;');
    try {
      const lastRow = params.db.db
        .prepare('SELECT updated_at FROM budget_counters WHERE scope_key = ?')
        .get(cooldownKey) as { updated_at?: string } | undefined;
      if (lastRow?.updated_at) {
        const lastMs = Date.parse(lastRow.updated_at);
        if (Number.isFinite(lastMs) && now - lastMs < m.limits.minIntervalMs) {
          params.db.db.exec('COMMIT;');
          return { allowed: false, reason: `rate-cooldown-active:${m.limits.minIntervalMs}ms` };
        }
      }

      const acctRow = params.db.db
        .prepare('SELECT used_count FROM budget_counters WHERE scope_key = ?')
        .get(acctKey) as { used_count?: number } | undefined;
      if ((acctRow?.used_count ?? 0) >= m.limits.maxSendsPerAccountPerDay) {
        params.db.db.exec('COMMIT;');
        return { allowed: false, reason: 'account-daily-budget-exhausted' };
      }

      const globRow = params.db.db
        .prepare('SELECT used_count FROM budget_counters WHERE scope_key = ?')
        .get(globalKey) as { used_count?: number } | undefined;
      if ((globRow?.used_count ?? 0) >= m.limits.maxGlobalSendsPerDay) {
        params.db.db.exec('COMMIT;');
        return { allowed: false, reason: 'global-daily-budget-exhausted' };
      }

      const nowIso = new Date(now).toISOString();
      params.db.db
        .prepare(
          `INSERT INTO budget_counters (scope_key, used_count, updated_at) VALUES (?, 1, ?)
           ON CONFLICT(scope_key) DO UPDATE SET used_count = used_count + 1, updated_at = excluded.updated_at`
        )
        .run(acctKey, nowIso);
      params.db.db
        .prepare(
          `INSERT INTO budget_counters (scope_key, used_count, updated_at) VALUES (?, 1, ?)
           ON CONFLICT(scope_key) DO UPDATE SET used_count = used_count + 1, updated_at = excluded.updated_at`
        )
        .run(globalKey, nowIso);
      params.db.db
        .prepare(
          `INSERT INTO budget_counters (scope_key, used_count, updated_at) VALUES (?, 1, ?)
           ON CONFLICT(scope_key) DO UPDATE SET used_count = used_count + 1, updated_at = excluded.updated_at`
        )
        .run(cooldownKey, nowIso);

      params.db.db.exec('COMMIT;');
      return { allowed: true, reason: 'live-approved-and-reserved', approvalId: m.approvalId };
    } catch (err) {
      params.db.db.exec('ROLLBACK;');
      throw err;
    }
  }
}
