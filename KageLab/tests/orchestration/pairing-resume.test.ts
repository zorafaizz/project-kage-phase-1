import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AccountManager,
  ApprovalAndTargetStore,
  EXIT_POLICY_DENIED,
  KageLabDb,
  inspectSessionCredsMetadata,
  pairAccountInteractive,
  runCli
} from '../../src/index.js';

const tmpDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kagelab-resume-'));
  tmpDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Pairing Resume & Session Readiness Metadata Check (BUG-LIVE-001)', () => {
  it('identifies resumable persisted registered creds without leaking secrets and blocks resume without TTY safely', async () => {
    const stateDir = await makeTempDir();
    const sessionDir = path.join(stateDir, 'sessions/wa-01');
    await fs.mkdir(sessionDir, { recursive: true });
    await fs.writeFile(
      path.join(sessionDir, 'creds.json'),
      JSON.stringify({
        registered: true,
        me: { id: '6289999999@s.whatsapp.net', lid: '1234@lid' },
        account: { details: 'secret-account' }
      })
    );

    const meta = inspectSessionCredsMetadata(sessionDir);
    expect(meta).toEqual({
      exists: true,
      validJson: true,
      registered: true,
      hasMeId: true,
      hasAccount: true,
      resumable: true
    });
    expect(JSON.stringify(meta)).not.toContain('6289999999');

    const db = new KageLabDb(path.join(stateDir, 'lab.sqlite'));
    const accounts = new AccountManager(db);
    accounts.setupAccounts('hybrid');
    const approvals = new ApprovalAndTargetStore(stateDir);
    approvals.saveApprovedManifest({
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      mode: 'provisioning',
      ownerAck: { dedicatedTestAccounts: true, serviceTermsReviewed: true, residualRootRiskAccepted: true },
      engineBindings: {
        'wa-01': { engineRole: 'candidate', tarballSha256: null },
        'wa-02': { engineRole: 'stable', tarballSha256: null },
        'wa-03': { engineRole: 'upstream', tarballSha256: null },
        'wa-04': { engineRole: 'observer', tarballSha256: null }
      },
      allowedScenarioIds: [],
      allowedTargetAliases: [],
      limits: { maxInFlightPerAccount: 1, minIntervalMs: 10_000, maxSendsPerAccountPerDay: 20, maxGlobalSendsPerDay: 60 },
      allowStateChanges: false,
      manualActionsAllowed: ['pair']
    });

    // In Vitest (non-TTY), resume fails closed on TTY gate WITHOUT modifying or deleting persisted creds.json
    const res = await pairAccountInteractive({
      alias: 'wa-01',
      method: 'code',
      mode: 'resume',
      stateDir,
      db,
      accounts
    });
    expect(res.blocked).toBe(true);
    expect(res.reason).toContain('requires an interactive owner TTY');
    const stillExists = await fs.readFile(path.join(sessionDir, 'creds.json'), 'utf8');
    expect(stillExists).toContain('"registered":true');
    db.close();
  });

  it('requires --confirm for accounts reset and clears only the targeted alias session while preserving approvals and sibling sessions', async () => {
    const stateDir = await makeTempDir();
    const wa01Dir = path.join(stateDir, 'sessions/wa-01');
    const wa02Dir = path.join(stateDir, 'sessions/wa-02');
    await fs.mkdir(wa01Dir, { recursive: true });
    await fs.mkdir(wa02Dir, { recursive: true });
    await fs.writeFile(path.join(wa01Dir, 'creds.json'), JSON.stringify({ registered: false }));
    await fs.writeFile(path.join(wa02Dir, 'creds.json'), JSON.stringify({ registered: true }));

    const db = new KageLabDb(path.join(stateDir, 'kagelab.sqlite'));
    const accounts = new AccountManager(db);
    accounts.setupAccounts('hybrid');
    db.db.prepare("UPDATE accounts_aliases SET lifecycle_state = 'CONNECTED' WHERE alias = 'wa-01'").run();
    const approvals = new ApprovalAndTargetStore(stateDir);
    const savedManifest = approvals.saveApprovedManifest({
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      mode: 'provisioning',
      ownerAck: { dedicatedTestAccounts: true, serviceTermsReviewed: true, residualRootRiskAccepted: true },
      engineBindings: {
        'wa-01': { engineRole: 'candidate', tarballSha256: null },
        'wa-02': { engineRole: 'stable', tarballSha256: null },
        'wa-03': { engineRole: 'upstream', tarballSha256: null },
        'wa-04': { engineRole: 'observer', tarballSha256: null }
      },
      allowedScenarioIds: [],
      allowedTargetAliases: [],
      limits: { maxInFlightPerAccount: 1, minIntervalMs: 10_000, maxSendsPerAccountPerDay: 20, maxGlobalSendsPerDay: 60 },
      allowStateChanges: false,
      manualActionsAllowed: ['pair']
    });
    db.close();

    const captureCli = async (args: string[]): Promise<{ code: number; stdout: string }> => {
      let out = '';
      const spy = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
        out += String(chunk);
        return true;
      });
      try {
        const code = await runCli(['node', 'kagelab', '--state-dir', stateDir, ...args]);
        return { code, stdout: out };
      } finally {
        spy.mockRestore();
      }
    };

    // Without --confirm -> EXIT_POLICY_DENIED and files remain untouched
    const denied = await captureCli(['accounts', 'reset', 'wa-01']);
    expect(denied.code).toBe(EXIT_POLICY_DENIED);
    await expect(fs.access(path.join(wa01Dir, 'creds.json'))).resolves.toBeUndefined();

    // With --confirm -> clears wa-01 only, resets lifecycle_state, preserves wa-02 and approval manifest
    const ok = await captureCli(['accounts', 'reset', 'wa-01', '--confirm']);
    expect(ok.code).toBe(0);
    expect(JSON.parse(ok.stdout)).toMatchObject({ alias: 'wa-01', reset: true, sessionCleared: true, lifecycleState: 'UNPROVISIONED' });
    await expect(fs.access(wa01Dir)).rejects.toThrow();
    await expect(fs.access(path.join(wa02Dir, 'creds.json'))).resolves.toBeUndefined();
    expect(approvals.loadManifest().approvalId).toBe(savedManifest.approvalId);

    const dbCheck = new KageLabDb(path.join(stateDir, 'kagelab.sqlite'));
    const status = new AccountManager(dbCheck).getStatus().find((a) => a.alias === 'wa-01');
    expect(status?.lifecycleState).toBe('UNPROVISIONED');
    expect(status?.maskedIdentity).toBe('wa-01:unlinked');
    dbCheck.close();
  });
});
