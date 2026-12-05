import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { EngineRole } from '../accounts/manager.js';
import type { PolicyEngine } from '../policy/engine.js';
import { BUILTIN_SCENARIOS, type ScenarioManifest } from '../scenarios/catalog.js';
import type { KageLabDb, JobRunStatus, RunRow } from '../storage/db.js';

export interface BuildArtifactSpec {
  engineRole: 'candidate' | 'stable' | 'upstream';
  version: string;
  gitCommit: string;
  artifactPath: string;
  digestSha256: string;
}

export interface RunResultSummary {
  schemaVersion: 1;
  runId: string;
  caseId: string;
  mode: 'offline' | 'mock' | 'live';
  engineRole: string;
  status: JobRunStatus;
  build: { engine: string; commit: string; digest: string };
  workerPid?: number;
  latencyMs?: number;
  wireBytes?: number;
  assertions: Array<{ id: string; status: string; detail?: string }>;
  evidenceRefs: string[];
  limitations: string[];
  reason?: string;
}

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

export function resolveWorkspaceBuildSpecs(
  workspaceRoot: string = path.resolve(import.meta.dirname, '../../..')
): Record<'candidate' | 'stable' | 'upstream', BuildArtifactSpec> {
  const stableTgz = path.join(workspaceRoot, 'artifacts/zobaileys-stable-0.0.0-dev.0.tgz');
  const candidateDev4 = path.join(workspaceRoot, 'artifacts/zobaileys-candidate-0.0.0-dev.4.tgz');
  const candidateDev3 = path.join(workspaceRoot, 'artifacts/zobaileys-candidate-0.0.0-dev.3.tgz');
  const candidateDev2 = path.join(workspaceRoot, 'artifacts/zobaileys-candidate-0.0.0-dev.2.tgz');
  const candidateDev1 = path.join(workspaceRoot, 'artifacts/zobaileys-candidate-0.0.0-dev.1.tgz');
  const candidateActual = fs.existsSync(candidateDev4)
    ? candidateDev4
    : fs.existsSync(candidateDev3)
      ? candidateDev3
      : fs.existsSync(candidateDev2)
        ? candidateDev2
        : fs.existsSync(candidateDev1)
          ? candidateDev1
          : stableTgz;
  const candidateVer = fs.existsSync(candidateDev4)
    ? '0.0.0-dev.4'
    : fs.existsSync(candidateDev3)
      ? '0.0.0-dev.3'
      : fs.existsSync(candidateDev2)
        ? '0.0.0-dev.2'
        : fs.existsSync(candidateDev1)
          ? '0.0.0-dev.1'
          : '0.0.0-dev.0';

  const u01Tgz = path.join(workspaceRoot, 'artifacts/upstream-u01-bb0a87e032.tgz');
  const u01Fallback = path.join(workspaceRoot, 'ZoBaileys/lib/index.js');
  const upstreamArtifact = fs.existsSync(u01Tgz) ? u01Tgz : u01Fallback;

  const stableDigest = fs.existsSync(stableTgz) ? sha256File(stableTgz) : 'missing-stable-artifact';
  const candidateDigest = fs.existsSync(candidateActual) ? sha256File(candidateActual) : 'missing-candidate-artifact';
  const upstreamDigest = fs.existsSync(upstreamArtifact) ? sha256File(upstreamArtifact) : 'missing-upstream-artifact';

  return {
    stable: {
      engineRole: 'stable',
      version: '0.0.0-dev.0',
      gitCommit: 'fef7fa628afd156111dfc9e6b73ea64e4c031dc8',
      artifactPath: stableTgz,
      digestSha256: stableDigest
    },
    candidate: {
      engineRole: 'candidate',
      version: candidateVer,
      gitCommit: fs.existsSync(candidateDev4)
        ? '620eec5c82090bea7fdfea093614aaf2cee8d3bc'
        : fs.existsSync(candidateDev3)
          ? '47979124b345ac41e19ebb8b4ac68a7afcf1820b'
          : fs.existsSync(candidateDev2)
            ? 'e08027ebbd08c63fe4e157d928df5fbb259984de'
            : 'fef7fa628afd156111dfc9e6b73ea64e4c031dc8',
      artifactPath: candidateActual,
      digestSha256: candidateDigest
    },
    upstream: {
      engineRole: 'upstream',
      version: '7.0.0-rc14-u01',
      gitCommit: 'bb0a87e0326ca8f882fe716c7ee42da362f73fc0',
      artifactPath: upstreamArtifact,
      digestSha256: upstreamDigest
    }
  };
}

export class JobOrchestrator {
  private readonly specs: Record<'candidate' | 'stable' | 'upstream', BuildArtifactSpec>;
  private readonly workerScriptPath: string;
  private readonly runtimeRootDir: string;

  constructor(
    private readonly db: KageLabDb,
    private readonly policy: PolicyEngine,
    workspaceRoot?: string,
    stateDir?: string
  ) {
    this.specs = resolveWorkspaceBuildSpecs(workspaceRoot);
    const localJs = path.resolve(import.meta.dirname, '../workers/worker-process.js');
    const distJs = path.resolve(import.meta.dirname, '../../dist/workers/worker-process.js');
    this.workerScriptPath = fs.existsSync(localJs) ? localJs : distJs;
    const baseState = stateDir
      ? path.resolve(stateDir)
      : this.db.dbPath && this.db.dbPath !== ':memory:'
        ? path.dirname(this.db.dbPath)
        : os.tmpdir();
    this.runtimeRootDir = path.join(baseState, 'runtime-oneshot');
    this.recordBuildSpecs();
  }

  private recordBuildSpecs(): void {
    const now = new Date().toISOString();
    const stmt = this.db.db.prepare(
      `INSERT INTO builds (build_id, engine_role, version, git_commit, digest_sha256, artifact_path, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(build_id) DO UPDATE SET
         version = excluded.version,
         git_commit = excluded.git_commit,
         digest_sha256 = excluded.digest_sha256,
         artifact_path = excluded.artifact_path,
         recorded_at = excluded.recorded_at`
    );
    for (const spec of Object.values(this.specs)) {
      stmt.run(
        `${spec.engineRole}:${spec.version}`,
        spec.engineRole,
        spec.version,
        spec.gitCommit,
        spec.digestSha256,
        spec.artifactPath,
        now
      );
    }
  }

  public getBuildSpec(role: 'candidate' | 'stable' | 'upstream'): BuildArtifactSpec {
    return this.specs[role];
  }

  public listScenarios(modeFilter?: string, suiteFilter?: string): ScenarioManifest[] {
    return BUILTIN_SCENARIOS.filter((s) => {
      if (modeFilter && !s.modes.includes(modeFilter as 'offline' | 'mock' | 'live')) return false;
      if (suiteFilter && s.suite !== suiteFilter) return false;
      return true;
    });
  }

  private transitionRun(runId: string, status: JobRunStatus, reason?: string, durationMs?: number): void {
    this.db.db
      .prepare('UPDATE runs SET status = ?, reason = COALESCE(?, reason), duration_ms = COALESCE(?, duration_ms), updated_at = ? WHERE run_id = ?')
      .run(status, reason ?? null, durationMs ?? null, new Date().toISOString(), runId);
  }

  private recordStep(runId: string, stepName: string, status: string, durationMs: number, detail: Record<string, unknown>): void {
    this.db.db
      .prepare(
        'INSERT INTO steps (step_id, run_id, step_name, status, duration_ms, detail_json, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        `step-${crypto.randomUUID()}`,
        runId,
        stepName,
        status,
        durationMs,
        JSON.stringify(detail),
        new Date().toISOString()
      );
  }

  private async spawnIsolatedWorker(payload: Record<string, unknown>, timeoutMs: number): Promise<Record<string, unknown>> {
    return new Promise((resolve) => {
      const child = spawn(process.execPath, [this.workerScriptPath], {
        stdio: ['pipe', 'pipe', 'pipe']
      });
      let stdout = '';
      let stderr = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          child.kill('SIGKILL');
          resolve({ status: 'INCONCLUSIVE', reason: `worker-timeout-${timeoutMs}ms` });
        }
      }, timeoutMs);

      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        stdout += chunk;
      });
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk: string) => {
        stderr += chunk;
      });
      child.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({ status: 'FAILED', reason: err.message });
        }
      });
      child.on('close', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          resolve(JSON.parse(stdout) as Record<string, unknown>);
        } catch {
          resolve({ status: 'FAILED', reason: `worker-malformed-output:${stderr || stdout}` });
        }
      });

      child.stdin.write(JSON.stringify(payload));
      child.stdin.end();
    });
  }

  public async runScenario(params: {
    scenarioId: string;
    mode: 'offline' | 'mock' | 'live';
    engineRole?: 'candidate' | 'stable' | 'upstream';
    overrideDigest?: string;
    idempotencyKey?: string;
  }): Promise<RunResultSummary> {
    const scenario = BUILTIN_SCENARIOS.find((s) => s.id === params.scenarioId);
    if (!scenario) {
      throw new Error(`Unknown scenarioId: ${params.scenarioId}`);
    }

    const engineRole = params.engineRole ?? scenario.senderRole;
    const spec = this.specs[engineRole];
    const runId = `run-${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date().toISOString();
    const idemp = params.idempotencyKey ?? `${params.scenarioId}:${engineRole}:${params.mode}:${runId}`;
    const expectedDigest = params.overrideDigest ?? spec.digestSha256;

    this.db.db
      .prepare(
        `INSERT INTO runs (run_id, case_id, mode, engine_role, account_alias, build_commit, build_digest, status, idempotency_key, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'CREATED', ?, ?, ?)`
      )
      .run(runId, scenario.id, params.mode, engineRole, scenario.recipientAlias, spec.gitCommit, expectedDigest, idemp, now, now);

    const senderAlias = engineRole === 'candidate' ? 'wa-01' : engineRole === 'stable' ? 'wa-02' : 'wa-03';
    const policyAccountAlias =
      scenario.recipientAlias === 'test-group-01' ? senderAlias : scenario.recipientAlias;
    const policyDecision = this.policy.evaluateExecution({
      mode: params.mode,
      scenarioId: scenario.id,
      accountAlias: policyAccountAlias,
      targetAlias: scenario.recipientAlias,
      requiresStateChange: true
    });

    if (!policyDecision.allowed) {
      this.transitionRun(runId, 'BLOCKED', policyDecision.reason, 0);
      this.recordStep(runId, 'policy_gate', 'BLOCKED', 0, { reason: policyDecision.reason });
      return {
        schemaVersion: 1,
        runId,
        caseId: scenario.id,
        mode: params.mode,
        engineRole,
        status: 'BLOCKED',
        build: { engine: engineRole, commit: spec.gitCommit, digest: expectedDigest },
        assertions: [],
        evidenceRefs: [],
        limitations: ['Policy engine blocked execution before worker spawn'],
        reason: policyDecision.reason
      };
    }

    this.transitionRun(runId, 'VALIDATED');
    this.transitionRun(runId, 'QUEUED');
    this.transitionRun(runId, 'RUNNING');

    const startMs = Date.now();
    const workerOut = await this.spawnIsolatedWorker(
      {
        runId,
        caseId: scenario.id,
        mode: params.mode,
        engineRole,
        expectedDigest,
        artifactPath: spec.artifactPath,
        runtimeRootDir: this.runtimeRootDir,
        targetAlias: scenario.recipientAlias,
        operation: scenario.operation
      },
      scenario.timeoutMs
    );

    const elapsedMs = Date.now() - startMs;
    const workerStatus = (workerOut.status as JobRunStatus) ?? 'FAILED';
    const assertions = (workerOut.assertions as Array<{ id: string; status: string; detail?: string }>) ?? [];

    for (const a of assertions) {
      this.db.db
        .prepare('INSERT INTO assertions (assertion_id, run_id, name, status, detail, recorded_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(`asrt-${crypto.randomUUID().slice(0, 12)}`, runId, a.id, a.status, a.detail ?? null, new Date().toISOString());
    }

    const evidenceId = `ev-${runId}`;
    this.db.insertSanitizedEvidence({
      evidenceId,
      runId,
      kind: 'worker-execution-summary',
      quality: 'direct',
      payload: workerOut
    });

    let finalStatus: JobRunStatus = workerStatus;
    if (workerStatus === 'SUCCEEDED' && scenario.requiresManualReview && params.mode === 'live') {
      finalStatus = 'WAITING_MANUAL_REVIEW';
      this.requestManualReview(runId, 'wa-04');
    }

    this.transitionRun(runId, finalStatus, (workerOut.reason as string | undefined) ?? undefined, elapsedMs);
    this.recordStep(runId, 'worker_execute', finalStatus, elapsedMs, { workerPid: workerOut.workerPid ?? null });

    return {
      schemaVersion: 1,
      runId,
      caseId: scenario.id,
      mode: params.mode,
      engineRole,
      status: finalStatus,
      build: { engine: engineRole, commit: spec.gitCommit, digest: expectedDigest },
      workerPid: workerOut.workerPid as number | undefined,
      latencyMs: workerOut.latencyMs as number | undefined,
      wireBytes: workerOut.wireBytes as number | undefined,
      assertions,
      evidenceRefs: [evidenceId],
      limitations: (workerOut.limitations as string[]) ?? ['Mock/offline result; no live compatibility claim'],
      reason: workerOut.reason as string | undefined
    };
  }

  public async compareEngines(params: {
    scenarioId: string;
    engines: ReadonlyArray<'candidate' | 'stable' | 'upstream'>;
    mode: 'offline' | 'mock';
  }): Promise<{ scenarioId: string; mode: string; results: RunResultSummary[]; uniqueWorkerPids: number }> {
    const results: RunResultSummary[] = [];
    for (const engineRole of params.engines) {
      results.push(
        await this.runScenario({
          scenarioId: params.scenarioId,
          mode: params.mode,
          engineRole
        })
      );
    }
    const pids = new Set(results.map((r) => r.workerPid).filter((x): x is number => x !== undefined));
    return {
      scenarioId: params.scenarioId,
      mode: params.mode,
      results,
      uniqueWorkerPids: pids.size
    };
  }

  public requestManualReview(runId: string, observerAlias: 'wa-04' = 'wa-04'): string {
    const run = this.inspectRun(runId);
    if (!run) throw new Error(`Run not found: ${runId}`);
    const ticketId = `mr-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    this.db.db
      .prepare(
        `INSERT INTO manual_reviews (ticket_id, run_id, case_id, observer_alias, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'PENDING_OWNER_OBSERVATION', ?, ?)`
      )
      .run(ticketId, runId, run.case_id, observerAlias, now, now);
    return ticketId;
  }

  public submitManualReview(params: {
    ticketId: string;
    outcome: 'PASS' | 'FAIL' | 'NOT_OBSERVED' | 'NOT_APPLICABLE';
    platform?: string;
    notes?: string;
  }) {
    const now = new Date().toISOString();
    const info = this.db.db
      .prepare(
        `UPDATE manual_reviews
         SET status = 'REVIEWED', observed_outcome = ?, client_platform = COALESCE(?, client_platform), notes = COALESCE(?, notes), updated_at = ?
         WHERE ticket_id = ?`
      )
      .run(params.outcome, params.platform ?? null, params.notes ?? null, now, params.ticketId);
    if (Number(info.changes) === 0) {
      throw new Error(`Manual review ticket not found: ${params.ticketId}`);
    }
    return this.db.db.prepare('SELECT * FROM manual_reviews WHERE ticket_id = ?').get(params.ticketId);
  }

  public listManualReviews() {
    return this.db.db.prepare('SELECT * FROM manual_reviews ORDER BY created_at DESC LIMIT 50').all();
  }

  public inspectRun(runId: string): RunRow | undefined {
    return this.db.db.prepare('SELECT * FROM runs WHERE run_id = ?').get(runId) as RunRow | undefined;
  }

  public inspectEvidence(runId: string) {
    return this.db.db.prepare('SELECT * FROM evidence WHERE run_id = ?').all(runId);
  }

  public generateReportSummary() {
    const counts = this.db.db
      .prepare('SELECT status, COUNT(*) as count FROM runs GROUP BY status')
      .all() as Array<{ status: string; count: number }>;
    const featureCount = this.db.db.prepare('SELECT COUNT(*) as count FROM features').get() as { count: number };
    return {
      schemaVersion: 1,
      killSwitchActive: this.db.isKillSwitchActive(),
      liveMode: this.policy.getManifest().mode,
      seededFeatures: featureCount.count,
      runStatusCounts: counts,
      builds: this.specs
    };
  }
}
