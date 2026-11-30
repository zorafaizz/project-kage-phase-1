import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_DISABLED_MANIFEST,
  KageLabDb,
  PolicyEngine,
  sanitizeEvidencePayload
} from '../../src/index.js';

const tempDirs: string[] = [];

async function makeTempDb(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kagelab-policy-'));
  tempDirs.push(dir);
  return path.join(dir, 'lab.sqlite');
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('PolicyEngine, Atomic Budget & Evidence Sanitizer', () => {
  it('blocks live execution by default and enforces every approval boundary', async () => {
    const db = new KageLabDb(await makeTempDb());
    const engine = new PolicyEngine(db, DEFAULT_DISABLED_MANIFEST);

    expect(
      engine.evaluateExecution({
        mode: 'live',
        scenarioId: 'MSG-TEXT-001',
        accountAlias: 'wa-01',
        targetAlias: 'wa-02'
      })
    ).toEqual({ allowed: false, reason: 'live-mode-disabled-in-manifest' });

    // Missing non-root verification blocks live
    engine.setManifest({
      schemaVersion: 1,
      mode: 'live_approved',
      approvalId: 'apr-1',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      nonRootIdentityVerified: false,
      serviceTermsReviewed: true,
      accounts: ['wa-01', 'wa-02'],
      allowedTargets: ['wa-02'],
      allowedScenarioIds: ['MSG-TEXT-001'],
      maxOperationsPerRun: 2,
      maxOperationsPerAccount: 2,
      maxConcurrentLiveJobs: 1,
      retryBudget: 0,
      allowStateChanges: true
    });
    expect(
      engine.evaluateExecution({
        mode: 'live',
        scenarioId: 'MSG-TEXT-001',
        accountAlias: 'wa-01',
        targetAlias: 'wa-02'
      }).reason
    ).toBe('root-isolation-unverified');

    // Expired manifest blocked
    engine.setManifest({
      ...engine.getManifest(),
      nonRootIdentityVerified: true,
      expiresAt: new Date(Date.now() - 10_000).toISOString()
    });
    expect(
      engine.evaluateExecution({
        mode: 'live',
        scenarioId: 'MSG-TEXT-001',
        accountAlias: 'wa-01',
        targetAlias: 'wa-02'
      }).reason
    ).toBe('approval-expired');

    // Out-of-scope target & scenario blocked, plus atomic budget cap
    engine.setManifest({
      ...engine.getManifest(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      maxOperationsPerAccount: 1
    });
    expect(
      engine.evaluateExecution({
        mode: 'live',
        scenarioId: 'MSG-TEXT-001',
        accountAlias: 'wa-01',
        targetAlias: 'wa-03'
      }).reason
    ).toBe('target-outside-allowlist');

    expect(
      engine.evaluateExecution({
        mode: 'live',
        scenarioId: 'RICH-NF-001',
        accountAlias: 'wa-01',
        targetAlias: 'wa-02'
      }).reason
    ).toBe('scenario-not-approved');

    expect(
      engine.evaluateExecution({
        mode: 'live',
        scenarioId: 'MSG-TEXT-001',
        accountAlias: 'wa-01',
        targetAlias: 'wa-02'
      }).allowed
    ).toBe(true);
    expect(
      engine.evaluateExecution({
        mode: 'live',
        scenarioId: 'MSG-TEXT-001',
        accountAlias: 'wa-01',
        targetAlias: 'wa-02'
      })
    ).toEqual({ allowed: false, reason: 'account-operation-budget-exhausted' });

    db.close();
  });

  it('persists kill switch across DB reopen and requires explicit operator rearm', async () => {
    const dbPath = await makeTempDb();
    const db1 = new KageLabDb(dbPath);
    db1.activateKillSwitch('operator', 'incident-test');
    expect(db1.isKillSwitchActive()).toBe(true);
    db1.close();

    const db2 = new KageLabDb(dbPath);
    expect(db2.isKillSwitchActive()).toBe(true);
    const engine = new PolicyEngine(db2);
    expect(
      engine.evaluateExecution({
        mode: 'mock',
        scenarioId: 'MSG-TEXT-001',
        accountAlias: 'wa-01',
        targetAlias: 'wa-02'
      })
    ).toEqual({ allowed: false, reason: 'kill-switch-active' });

    db2.rearmKillSwitch('owner', 'verified-safe');
    expect(db2.isKillSwitchActive()).toBe(false);
    db2.close();
  });

  it('redacts forbidden nested fields/phones, caps payload size, and purges expired evidence', async () => {
    const clean = sanitizeEvidencePayload(
      {
        runId: 'r1',
        nested: {
          creds: { noiseKey: 'secret-abc' },
          privateKey: 'priv-123',
          qr: '2@fakeqrstring',
          pairingCode: '1234-5678',
          jidText: 'sent to 6281234567890@s.whatsapp.net and +6289876543210'
        }
      },
      { maxBytes: 4096 }
    );
    const jsonStr = JSON.stringify(clean.sanitized);
    expect(jsonStr).not.toContain('secret-abc');
    expect(jsonStr).not.toContain('priv-123');
    expect(jsonStr).not.toContain('fakeqrstring');
    expect(jsonStr).not.toContain('1234-5678');
    expect(jsonStr).not.toContain('6281234567890');
    expect(jsonStr).not.toContain('+6289876543210');

    const capped = sanitizeEvidencePayload({ blob: 'x'.repeat(2000) }, { maxBytes: 120 });
    expect((capped.sanitized as { truncated?: boolean }).truncated).toBe(true);

    const db = new KageLabDb(await makeTempDb());
    db.db
      .prepare(
        `INSERT INTO runs (run_id, case_id, mode, engine_role, account_alias, build_commit, build_digest, status, idempotency_key, created_at, updated_at)
         VALUES ('r-old', 'MSG-TEXT-001', 'mock', 'candidate', 'wa-01', 'c1', 'd1', 'SUCCEEDED', 'k1', ?, ?)`
      )
      .run(new Date().toISOString(), new Date().toISOString());
    db.insertSanitizedEvidence({
      evidenceId: 'ev-exp',
      runId: 'r-old',
      kind: 'test',
      quality: 'direct',
      payload: { ok: true },
      retentionDays: -1
    });
    expect(db.purgeExpiredEvidence()).toBe(1);
    db.close();
  });
});
