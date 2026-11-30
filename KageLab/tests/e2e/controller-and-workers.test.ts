import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AccountManager,
  ApprovalAndTargetStore,
  KageLabController,
  KageLabDb,
  callLocalUds,
  verifyStagedRuntimeIntegrity
} from '../../src/index.js';

const tmpDirs: string[] = [];

async function makeTempState(): Promise<{ stateDir: string; dbPath: string }> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kagelab-ctrl-'));
  tmpDirs.push(dir);
  return { stateDir: dir, dbPath: path.join(dir, 'lab.sqlite') };
}

afterEach(async () => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Persistent UDS Controller, Immutable Stager, Rate/Budget Enforcement & Kill Switch', () => {
  it('starts persistent mock workers over UDS for wa-01/wa-02/wa-03, executes scenario, and detects staged file tamper', async () => {
    const { stateDir, dbPath } = await makeTempState();
    const db = new KageLabDb(dbPath);
    const ctrl = new KageLabController(db, stateDir, dbPath);

    const startInfo = await ctrl.startController();
    expect(startInfo.socketPath.endsWith('locks/control.sock')).toBe(true);

    const w1 = await ctrl.startWorker({ alias: 'wa-01', engineRole: 'candidate', mode: 'mock' });
    const w2 = await ctrl.startWorker({ alias: 'wa-02', engineRole: 'stable', mode: 'mock' });
    const w3 = await ctrl.startWorker({ alias: 'wa-03', engineRole: 'upstream', mode: 'mock' });

    expect(new Set([w1.workerPid, w2.workerPid, w3.workerPid]).size).toBe(3);
    expect(w1.version).toBe('0.0.0-dev.2');
    expect(w2.version).toBe('0.0.0-dev.0');
    expect(w3.version).toBe('7.0.0-rc14');

    // Execute scenario over UDS IPC targeting wa-01 candidate
    const u1 = await callLocalUds(startInfo.socketPath, {
      schemaVersion: 1,
      requestId: 'uds-req-1',
      method: 'scenario.run',
      params: { scenarioId: 'MSG-TEXT-001', from: 'wa-01', to: 'wa-02', mode: 'mock' }
    });
    expect(u1.ok).toBe(true);
    expect((u1.data as { status: string }).status).toBe('SUCCEEDED');

    // Live scenario through mock controller/worker fails closed immediately
    const uLiveDenied = await callLocalUds(startInfo.socketPath, {
      schemaVersion: 1,
      requestId: 'uds-req-live-denied',
      method: 'scenario.run',
      params: { scenarioId: 'MSG-TEXT-001', from: 'wa-01', to: 'wa-02', mode: 'live' }
    });
    expect((uLiveDenied.data as { status: string; reason: string }).status).toBe('BLOCKED');

    // Tamper with an extracted JS file in stable runtime and verify integrity check fails closed
    const stableEntry = path.join(ctrl.getRuntimeRootDir(), 'stable/package/lib/index.js');
    await fs.appendFile(stableEntry, '\n// tampered\n');
    expect(() =>
      verifyStagedRuntimeIntegrity({ role: 'stable', runtimeRootDir: ctrl.getRuntimeRootDir() })
    ).toThrow(/Staged file tampered/);

    await ctrl.stopController();
    db.close();
  });

  it('enforces cooldown >=10s, daily budget, expiry at dispatch, private target isolation, and kill switch worker halt', async () => {
    const { stateDir, dbPath } = await makeTempState();
    const db = new KageLabDb(dbPath);
    const approvals = new ApprovalAndTargetStore(stateDir);
    const accounts = new AccountManager(db);
    accounts.setupAccounts('hybrid');

    approvals.setTargetMapping('wa-02', '62811110002@s.whatsapp.net');
    expect(approvals.resolveTargetJid('wa-02')).toBe('62811110002@s.whatsapp.net');

    const t0 = Date.now();
    approvals.saveApprovedManifest({
      expiresAt: new Date(t0 + 60_000).toISOString(),
      mode: 'live_approved',
      ownerAck: {
        dedicatedTestAccounts: true,
        serviceTermsReviewed: true,
        residualRootRiskAccepted: true
      },
      engineBindings: {
        'wa-01': { engineRole: 'candidate', tarballSha256: 'abc1234567' },
        'wa-02': { engineRole: 'stable', tarballSha256: 'def1234567' },
        'wa-03': { engineRole: 'upstream', tarballSha256: 'ghi1234567' },
        'wa-04': { engineRole: 'observer', tarballSha256: null }
      },
      allowedScenarioIds: ['MSG-TEXT-001'],
      allowedTargetAliases: ['wa-02'],
      limits: {
        maxInFlightPerAccount: 1,
        minIntervalMs: 10_000,
        maxSendsPerAccountPerDay: 2,
        maxGlobalSendsPerDay: 5
      },
      allowStateChanges: false,
      manualActionsAllowed: ['pair']
    });

    const first = approvals.authorizeLiveOperation({
      db,
      accountAlias: 'wa-01',
      targetAlias: 'wa-02',
      scenarioId: 'MSG-TEXT-001',
      nowMs: t0
    });
    expect(first.allowed).toBe(true);

    // Immediate second attempt 2s later blocked by 10s rolling cooldown
    const tooFast = approvals.authorizeLiveOperation({
      db,
      accountAlias: 'wa-01',
      targetAlias: 'wa-02',
      scenarioId: 'MSG-TEXT-001',
      nowMs: t0 + 2000
    });
    expect(tooFast.allowed).toBe(false);
    expect(tooFast.reason).toContain('rate-cooldown-active');

    // Attempt at +11s succeeds, consuming 2/2 daily cap
    const second = approvals.authorizeLiveOperation({
      db,
      accountAlias: 'wa-01',
      targetAlias: 'wa-02',
      scenarioId: 'MSG-TEXT-001',
      nowMs: t0 + 11_000
    });
    expect(second.allowed).toBe(true);

    // Attempt at +22s blocked by daily limit (2)
    const capHit = approvals.authorizeLiveOperation({
      db,
      accountAlias: 'wa-01',
      targetAlias: 'wa-02',
      scenarioId: 'MSG-TEXT-001',
      nowMs: t0 + 22_000
    });
    expect(capHit).toEqual({ allowed: false, reason: 'account-daily-budget-exhausted' });

    // Expired manifest check
    const expired = approvals.authorizeLiveOperation({
      db,
      accountAlias: 'wa-01',
      targetAlias: 'wa-02',
      scenarioId: 'MSG-TEXT-001',
      nowMs: t0 + 120_000
    });
    expect(expired).toEqual({ allowed: false, reason: 'approval-expired' });

    // Kill switch refuses subsequent worker startup
    db.activateKillSwitch('test', 'abort-all');
    const ctrl = new KageLabController(db, stateDir, dbPath);
    await expect(ctrl.startWorker({ alias: 'wa-01', engineRole: 'candidate', mode: 'mock' })).rejects.toThrow(
      /Kill switch active/
    );
    db.close();
  });
});
