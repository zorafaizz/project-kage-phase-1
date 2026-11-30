import { z } from 'zod';
import type { KageLabDb } from '../storage/db.js';

export const ApprovalManifestSchema = z.object({
  schemaVersion: z.literal(1),
  mode: z.enum(['disabled', 'live_approved']),
  approvalId: z.string().nullable(),
  expiresAt: z.string().nullable(),
  nonRootIdentityVerified: z.boolean().default(false),
  serviceTermsReviewed: z.boolean().default(false),
  accounts: z.array(z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04'])),
  allowedTargets: z.array(z.string()),
  allowedScenarioIds: z.array(z.string()),
  maxOperationsPerRun: z.number().int().min(0),
  maxOperationsPerAccount: z.number().int().min(0),
  maxConcurrentLiveJobs: z.number().int().min(1).default(1),
  retryBudget: z.number().int().min(0).default(0),
  allowStateChanges: z.boolean().default(false)
});

export type ApprovalManifest = z.infer<typeof ApprovalManifestSchema>;

export const DEFAULT_DISABLED_MANIFEST: ApprovalManifest = {
  schemaVersion: 1,
  mode: 'disabled',
  approvalId: null,
  expiresAt: null,
  nonRootIdentityVerified: false,
  serviceTermsReviewed: false,
  accounts: ['wa-01', 'wa-02', 'wa-03', 'wa-04'],
  allowedTargets: [],
  allowedScenarioIds: [],
  maxOperationsPerRun: 0,
  maxOperationsPerAccount: 0,
  maxConcurrentLiveJobs: 1,
  retryBudget: 0,
  allowStateChanges: false
};

export interface PolicyDecision {
  allowed: boolean;
  reason: string;
}

export class PolicyEngine {
  constructor(
    private readonly db: KageLabDb,
    private manifest: ApprovalManifest = DEFAULT_DISABLED_MANIFEST
  ) {}

  public setManifest(nextManifest: ApprovalManifest): void {
    this.manifest = ApprovalManifestSchema.parse(nextManifest);
  }

  public getManifest(): ApprovalManifest {
    return this.manifest;
  }

  private audit(decision: 'ALLOW' | 'DENY', reason: string, mode: string, account?: string, scenario?: string): void {
    this.db.db
      .prepare(
        `INSERT INTO approvals_audit (audit_id, approval_id, mode, decision, reason, account_alias, scenario_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        `aud-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        this.manifest.approvalId,
        mode,
        decision,
        reason,
        account ?? null,
        scenario ?? null,
        new Date().toISOString()
      );
  }

  public evaluateExecution(params: {
    mode: 'offline' | 'mock' | 'live';
    scenarioId: string;
    accountAlias: 'wa-01' | 'wa-02' | 'wa-03' | 'wa-04';
    targetAlias: string;
    requiresStateChange?: boolean;
    nowMs?: number;
  }): PolicyDecision {
    if (this.db.isKillSwitchActive()) {
      this.audit('DENY', 'kill-switch-active', params.mode, params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'kill-switch-active' };
    }

    if (params.mode === 'offline' || params.mode === 'mock') {
      this.audit('ALLOW', `permitted-${params.mode}-execution`, params.mode, params.accountAlias, params.scenarioId);
      return { allowed: true, reason: `permitted-${params.mode}-execution` };
    }

    // Live execution enforces every gate strictly at runtime
    if (this.manifest.mode !== 'live_approved') {
      this.audit('DENY', 'live-mode-disabled-in-manifest', 'live', params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'live-mode-disabled-in-manifest' };
    }
    if (!this.manifest.nonRootIdentityVerified) {
      this.audit('DENY', 'root-isolation-unverified', 'live', params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'root-isolation-unverified' };
    }
    if (!this.manifest.serviceTermsReviewed || !this.manifest.approvalId) {
      this.audit('DENY', 'missing-service-authorization-or-approval-id', 'live', params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'missing-service-authorization-or-approval-id' };
    }

    const now = params.nowMs ?? Date.now();
    const expiryMs = this.manifest.expiresAt ? Date.parse(this.manifest.expiresAt) : NaN;
    if (!Number.isFinite(expiryMs) || expiryMs <= now) {
      this.audit('DENY', 'approval-expired', 'live', params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'approval-expired' };
    }

    if (!this.manifest.accounts.includes(params.accountAlias)) {
      this.audit('DENY', 'account-not-in-approval-scope', 'live', params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'account-not-in-approval-scope' };
    }
    if (!this.manifest.allowedScenarioIds.includes(params.scenarioId)) {
      this.audit('DENY', 'scenario-not-approved', 'live', params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'scenario-not-approved' };
    }
    if (!this.manifest.allowedTargets.includes(params.targetAlias)) {
      this.audit('DENY', 'target-outside-allowlist', 'live', params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'target-outside-allowlist' };
    }
    if (params.requiresStateChange && !this.manifest.allowStateChanges) {
      this.audit('DENY', 'state-changes-disallowed', 'live', params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'state-changes-disallowed' };
    }

    const accountBudget = this.db.reserveBudgetAtomic(
      `live:${this.manifest.approvalId}:${params.accountAlias}`,
      this.manifest.maxOperationsPerAccount
    );
    if (!accountBudget.allowed) {
      this.audit('DENY', 'account-operation-budget-exhausted', 'live', params.accountAlias, params.scenarioId);
      return { allowed: false, reason: 'account-operation-budget-exhausted' };
    }

    this.audit('ALLOW', 'live-approved-and-budget-reserved', 'live', params.accountAlias, params.scenarioId);
    return { allowed: true, reason: 'live-approved-and-budget-reserved' };
  }
}
