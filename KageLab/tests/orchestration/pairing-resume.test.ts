import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AccountManager,
  ApprovalAndTargetStore,
  KageLabDb,
  inspectSessionCredsMetadata,
  pairAccountInteractive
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
});
