import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { LocalUdsServer, type UdsRequest } from '../ipc/uds.js';
import { ApprovalAndTargetStore } from '../policy/approval-store.js';
import { BUILTIN_SCENARIOS } from '../scenarios/catalog.js';
import { stageImmutableEngine, type StagedIntegrityManifest, type StagedRole } from '../runtime/stager.js';
import type { KageLabDb } from '../storage/db.js';

export type WorkerAlias = 'wa-01' | 'wa-02' | 'wa-03';

interface ManagedWorker {
  alias: WorkerAlias;
  engineRole: StagedRole;
  mode: 'mock' | 'live';
  child: ChildProcessWithoutNullStreams;
  pid: number;
  manifest: StagedIntegrityManifest;
  pending: Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>;
  lastHeartbeatMs: number;
}

export class KageLabController {
  private readonly runtimeRootDir: string;
  private readonly socketPath: string;
  private readonly approvals: ApprovalAndTargetStore;
  private readonly workers = new Map<WorkerAlias, ManagedWorker>();
  private readonly uds: LocalUdsServer;
  private readonly persistentWorkerScript: string;

  constructor(
    private readonly db: KageLabDb,
    private readonly stateRootDir: string,
    private readonly dbPath: string,
    private readonly workspaceRoot: string = path.resolve(import.meta.dirname, '../../..')
  ) {
    this.runtimeRootDir = path.join(path.resolve(stateRootDir), 'runtime');
    this.socketPath = path.join(path.resolve(stateRootDir), 'locks/control.sock');
    this.approvals = new ApprovalAndTargetStore(stateRootDir);

    const localJs = path.resolve(import.meta.dirname, '../workers/persistent-worker.js');
    const distJs = path.resolve(import.meta.dirname, '../../dist/workers/persistent-worker.js');
    this.persistentWorkerScript = fs.existsSync(localJs) ? localJs : distJs;

    this.uds = new LocalUdsServer(this.socketPath, (req) => this.handleUdsRequest(req));
  }

  public getSocketPath(): string {
    return this.socketPath;
  }

  public getRuntimeRootDir(): string {
    return this.runtimeRootDir;
  }

  public async startController(): Promise<{ socketPath: string; recoveredRuns: number }> {
    const recoveredRuns = this.db.recoverInterruptedRuns();
    // Explicit reboot safety: never auto-open live connections on controller startup
    await this.uds.start();
    return { socketPath: this.socketPath, recoveredRuns };
  }

  public async stopController(): Promise<void> {
    await this.stopAllWorkers();
    await this.uds.stop();
  }

  public ensureEngineStaged(role: StagedRole): StagedIntegrityManifest {
    return stageImmutableEngine({
      role,
      runtimeRootDir: this.runtimeRootDir,
      workspaceRoot: this.workspaceRoot
    });
  }

  public async startWorker(params: {
    alias: WorkerAlias;
    engineRole: StagedRole;
    mode: 'mock' | 'live';
    expectedTarballSha256?: string;
  }): Promise<{ alias: WorkerAlias; workerPid: number; engineRole: StagedRole; mode: 'mock' | 'live'; version: string; digest: string }> {
    if (this.db.isKillSwitchActive()) {
      throw new Error('Kill switch active; refusing worker startup');
    }
    if (params.mode === 'live') {
      const m = this.approvals.loadManifest();
      const expMs = m.expiresAt ? Date.parse(m.expiresAt) : NaN;
      if (m.mode !== 'live_approved' || !Number.isFinite(expMs) || expMs <= Date.now()) {
        throw new Error(`Live worker refused: approval manifest mode=${m.mode}`);
      }
    }

    if (this.workers.has(params.alias)) {
      await this.stopWorker(params.alias);
    }

    const staged = this.ensureEngineStaged(params.engineRole);
    const expectedSha = params.expectedTarballSha256 ?? staged.tarballSha256;

    const initEnv = JSON.stringify({
      alias: params.alias,
      engineRole: params.engineRole,
      mode: params.mode,
      stateDir: path.resolve(this.stateRootDir),
      runtimeRootDir: this.runtimeRootDir,
      expectedTarballSha256: expectedSha,
      dbPath: this.dbPath
    });

    const child = spawn(process.execPath, [this.persistentWorkerScript], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, KAGELAB_WORKER_INIT: initEnv }
    });

    const pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

    const readyInfo = await new Promise<Record<string, unknown>>((resolve, reject) => {
      let settled = false;
      let errOut = '';
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          child.kill('SIGKILL');
          reject(new Error(`Worker ${params.alias} startup timeout: ${errOut}`));
        }
      }, 15_000);

      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk: string) => {
        errOut += chunk;
      });

      const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
      rl.on('line', (line) => {
        if (!line.trim()) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(line) as Record<string, unknown>;
        } catch {
          return;
        }
        if (msg.type === 'ready' && !settled) {
          settled = true;
          clearTimeout(timer);
          resolve(msg);
          return;
        }
        if (msg.type === 'reply' && typeof msg.id === 'string') {
          const waiter = pending.get(msg.id);
          if (waiter) {
            pending.delete(msg.id);
            if (msg.ok) waiter.resolve(msg.data);
            else waiter.reject(new Error(String(msg.error ?? 'Worker error')));
          }
        }
      });

      child.once('exit', (code) => {
        for (const [, waiter] of pending) {
          waiter.reject(new Error(`Worker ${params.alias} exited unexpectedly (${String(code)})`));
        }
        pending.clear();
        this.workers.delete(params.alias);
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Worker ${params.alias} failed before ready (exit=${String(code)}): ${errOut}`));
        }
      });
    });

    const managed: ManagedWorker = {
      alias: params.alias,
      engineRole: params.engineRole,
      mode: params.mode,
      child,
      pid: child.pid ?? Number(readyInfo.workerPid),
      manifest: staged,
      pending,
      lastHeartbeatMs: Date.now()
    };
    this.workers.set(params.alias, managed);

    return {
      alias: params.alias,
      workerPid: managed.pid,
      engineRole: params.engineRole,
      mode: params.mode,
      version: staged.version,
      digest: staged.tarballSha256
    };
  }

  public async callWorker(alias: WorkerAlias, cmd: Record<string, unknown>, timeoutMs = 15_000): Promise<unknown> {
    const worker = this.workers.get(alias);
    if (!worker) {
      throw new Error(`Worker ${alias} is not running`);
    }
    const id = crypto.randomUUID();
    const res = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        worker.pending.delete(id);
        reject(new Error(`Worker ${alias} command timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      worker.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        }
      });
      worker.child.stdin.write(`${JSON.stringify({ ...cmd, id })}\n`);
    });
    worker.lastHeartbeatMs = Date.now();
    return res;
  }

  public async stopWorker(alias: WorkerAlias): Promise<void> {
    const worker = this.workers.get(alias);
    if (!worker) return;
    try {
      await this.callWorker(alias, { type: 'shutdown' }, 3000);
    } catch {
      worker.child.kill('SIGKILL');
    } finally {
      this.workers.delete(alias);
    }
  }

  public async stopAllWorkers(): Promise<void> {
    for (const alias of [...this.workers.keys()]) {
      await this.stopWorker(alias);
    }
  }

  public getWorkersStatus(): Array<Record<string, unknown>> {
    const out: Array<Record<string, unknown>> = [];
    for (const w of this.workers.values()) {
      out.push({
        alias: w.alias,
        engineRole: w.engineRole,
        mode: w.mode,
        workerPid: w.pid,
        version: w.manifest.version,
        tarballSha256: w.manifest.tarballSha256,
        lastHeartbeatMs: w.lastHeartbeatMs
      });
    }
    return out;
  }

  private async handleUdsRequest(req: UdsRequest): Promise<unknown> {
    if (req.method === 'controller.status') {
      return {
        killSwitchActive: this.db.isKillSwitchActive(),
        manifest: this.approvals.getSanitizedView(),
        workers: this.getWorkersStatus()
      };
    }
    if (req.method === 'workers.status') {
      return this.getWorkersStatus();
    }
    if (req.method === 'workers.start') {
      const alias = String(req.params.alias ?? 'wa-01') as WorkerAlias;
      const role = String(req.params.engineRole ?? 'candidate') as StagedRole;
      const mode = (req.params.mode === 'live' ? 'live' : 'mock') as 'mock' | 'live';
      return this.startWorker({ alias, engineRole: role, mode });
    }
    if (req.method === 'workers.stop') {
      const alias = String(req.params.alias ?? 'wa-01') as WorkerAlias;
      await this.stopWorker(alias);
      return { alias, stopped: true };
    }
    if (req.method === 'controller.stop') {
      await this.stopAllWorkers();
      return { stoppedAll: true };
    }
    if (req.method === 'scenario.run') {
      const alias = String(req.params.from ?? 'wa-01') as WorkerAlias;
      const targetAlias = String(req.params.to ?? 'wa-02') as 'wa-01' | 'wa-02' | 'wa-03' | 'wa-04';
      const scenarioId = String(req.params.scenarioId ?? '');
      const mode = (req.params.mode === 'live' ? 'live' : 'mock') as 'mock' | 'live';
      const scenario = BUILTIN_SCENARIOS.find((s) => s.id === scenarioId);
      if (!scenario) throw new Error(`Unknown scenarioId: ${scenarioId}`);
      if (mode === 'live') {
        const auth = this.approvals.authorizeLiveOperation({
          db: this.db,
          accountAlias: alias,
          targetAlias,
          scenarioId
        });
        if (!auth.allowed) {
          return { status: 'BLOCKED', reason: auth.reason };
        }
      }
      return this.callWorker(alias, {
        type: 'execute',
        runId: `uds-${crypto.randomUUID().slice(0, 10)}`,
        caseId: scenarioId,
        mode,
        targetAlias,
        operation: scenario.operation
      });
    }
    throw new Error(`Unsupported UDS method: ${req.method}`);
  }
}
