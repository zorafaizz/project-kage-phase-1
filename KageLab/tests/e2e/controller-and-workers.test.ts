import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AccountManager,
  ApprovalAndTargetStore,
  EXIT_POLICY_DENIED,
  KageLabController,
  KageLabDb,
  callLocalUds,
  runCli,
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

    // Execute scenario over UDS IPC targeting wa-01 candidate and verify SQLite persistence
    const u1 = await callLocalUds(startInfo.socketPath, {
      schemaVersion: 1,
      requestId: 'uds-req-1',
      method: 'scenario.run',
      params: { scenarioId: 'MSG-TEXT-001', from: 'wa-01', to: 'wa-02', mode: 'mock' }
    });
    expect(u1.ok).toBe(true);
    const u1Data = u1.data as { status: string; runId: string; evidenceRefs: string[] };
    expect(u1Data.status).toBe('SUCCEEDED');
    expect(u1Data.runId).toMatch(/^run-/);
    expect(u1Data.evidenceRefs).toHaveLength(1);

    const runRow = db.db.prepare('SELECT status, engine_role FROM runs WHERE run_id = ?').get(u1Data.runId) as {
      status: string;
      engine_role: string;
    };
    expect(runRow).toEqual({ status: 'SUCCEEDED', engine_role: 'candidate' });
    const stepRows = db.db.prepare('SELECT step_name, status FROM steps WHERE run_id = ?').all(u1Data.runId);
    expect(stepRows).toHaveLength(1);
    const asrtRows = db.db.prepare('SELECT name, status FROM assertions WHERE run_id = ?').all(u1Data.runId);
    expect(asrtRows.length).toBeGreaterThanOrEqual(2);
    const evRows = db.db.prepare('SELECT evidence_id FROM evidence WHERE run_id = ?').all(u1Data.runId);
    expect(evRows).toHaveLength(1);

    // Live scenario through mock controller/worker fails closed immediately and records BLOCKED run
    const uLiveDenied = await callLocalUds(startInfo.socketPath, {
      schemaVersion: 1,
      requestId: 'uds-req-live-denied',
      method: 'scenario.run',
      params: { scenarioId: 'MSG-TEXT-001', from: 'wa-01', to: 'wa-02', mode: 'live' }
    });
    const uLiveData = uLiveDenied.data as { status: string; reason: string; runId: string };
    expect(uLiveData.status).toBe('BLOCKED');
    const blockedRow = db.db.prepare('SELECT status FROM runs WHERE run_id = ?').get(uLiveData.runId) as {
      status: string;
    };
    expect(blockedRow.status).toBe('BLOCKED');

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

  it('exercises CLI doctor, approval, mock test, live policy block, evidence latest/purge, report md, and workers start/stop without polluting repo state/', async () => {
    const { stateDir, dbPath } = await makeTempState();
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

    const docRes = await captureCli(['doctor', '--all', '--json']);
    expect(docRes.code).toBe(0);
    const docJson = JSON.parse(docRes.stdout) as { artifactsVerified: boolean; kageMdDistPresent: boolean };
    expect(docJson.artifactsVerified).toBe(true);
    expect(docJson.kageMdDistPresent).toBe(true);

    const initRes = await captureCli(['approval', 'init']);
    expect(initRes.code).toBe(0);
    const showRes = await captureCli(['approval', 'show', '--json']);
    expect(JSON.parse(showRes.stdout).mode).toBe('disabled');

    const mockRes = await captureCli(['test', '--scenario', 'MSG-TEXT-001', '--mode', 'mock', '--json']);
    expect(mockRes.code).toBe(0);
    const mockJson = JSON.parse(mockRes.stdout) as { status: string; runId: string };
    expect(mockJson.status).toBe('SUCCEEDED');

    const liveBlocked = await captureCli(['test', '--scenario', 'MSG-TEXT-001', '--mode', 'live', '--json']);
    expect(liveBlocked.code).toBe(EXIT_POLICY_DENIED);
    expect(JSON.parse(liveBlocked.stdout).status).toBe('BLOCKED');

    const latestRes = await captureCli(['evidence', 'latest', '--json']);
    expect(latestRes.code).toBe(0);
    const latestJson = JSON.parse(latestRes.stdout) as { run: { run_id: string }; evidence: unknown[] };
    expect(latestJson.run.run_id).toBe(mockJson.runId);
    expect(latestJson.evidence).toHaveLength(1);

    const purgeRes = await captureCli(['evidence', 'purge', '--json']);
    expect(purgeRes.code).toBe(0);
    expect(JSON.parse(purgeRes.stdout).purgedCount).toBe(0);

    const mdRes = await captureCli(['report', '--format', 'md']);
    expect(mdRes.code).toBe(0);
    expect(mdRes.stdout).toContain('# KageLab Summary Report');

    // Start in-process UDS controller and exercise CLI workers start/status/stop + UDS test routing
    const db = new KageLabDb(dbPath);
    const ctrl = new KageLabController(db, stateDir, dbPath);
    await ctrl.startController();
    try {
      const wsStart = await captureCli(['workers', 'start', 'wa-01', '--engine', 'candidate', '--mode', 'mock']);
      expect(wsStart.code).toBe(0);
      expect(JSON.parse(wsStart.stdout).started).toBe(true);

      const wsStatus = await captureCli(['workers', 'status', '--json']);
      expect(wsStatus.code).toBe(0);
      expect(JSON.parse(wsStatus.stdout).workers).toHaveLength(1);

      const udsTest = await captureCli([
        'test',
        '--scenario',
        'MSG-TEXT-001',
        '--from',
        'wa-01',
        '--to',
        'wa-02',
        '--mode',
        'mock',
        '--json'
      ]);
      expect(udsTest.code).toBe(0);
      expect(JSON.parse(udsTest.stdout).status).toBe('SUCCEEDED');

      const wsStop = await captureCli(['workers', 'stop', 'wa-01']);
      expect(wsStop.code).toBe(0);
      expect(JSON.parse(wsStop.stdout).stopped).toBe(true);
    } finally {
      await ctrl.stopController();
      db.close();
    }

    // Verify repo KageLab/state/ was NOT created by one-shot workers
    const repoStatePath = path.resolve(import.meta.dirname, '../../state');
    await expect(fs.access(repoStatePath)).rejects.toThrow();
  });
});
