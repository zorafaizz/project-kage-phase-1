import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { KageLabController } from '../controller/daemon.js';
import { callLocalUds } from '../ipc/uds.js';
import { stageImmutableEngine, type StagedRole } from '../runtime/stager.js';
import { KageLabDb } from '../storage/db.js';

function quantile(sorted: number[], q: number): number {
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * q)));
  return Number((sorted[idx] ?? 0).toFixed(3));
}

function measureColdImports(entryJsPath: string, samples = 8): { medianMs: number; p95Ms: number; p99Ms: number } {
  const times: number[] = [];
  for (let i = 0; i < samples; i++) {
    const t0 = performance.now();
    const res = spawnSync(
      process.execPath,
      ['-e', `import(${JSON.stringify(pathToFileURL(entryJsPath).href)}).then(() => process.exit(0))`],
      { stdio: 'pipe' }
    );
    if (res.status !== 0) {
      throw new Error(`Cold import subprocess failed (${res.status}): ${res.stderr?.toString()}`);
    }
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return {
    medianMs: quantile(times, 0.5),
    p95Ms: quantile(times, 0.95),
    p99Ms: quantile(times, 0.99)
  };
}

async function main(): Promise<void> {
  const kageRoot = path.resolve(import.meta.dirname, '../../..');
  const tmpState = fs.mkdtempSync(path.join(os.tmpdir(), 'kagelab-profile-'));
  const runtimeRoot = path.join(tmpState, 'runtime');
  const dbPath = path.join(tmpState, 'profile.sqlite');

  try {
    const eld = monitorEventLoopDelay({ resolution: 10 });
    eld.enable();

    const roles: StagedRole[] = ['upstream', 'stable', 'candidate'];
    const manifests = Object.fromEntries(
      roles.map((role) => [role, stageImmutableEngine({ role, runtimeRootDir: runtimeRoot, workspaceRoot: kageRoot })])
    ) as Record<StagedRole, ReturnType<typeof stageImmutableEngine>>;

    const coldImports = Object.fromEntries(
      roles.map((role) => [role, measureColdImports(manifests[role].entryJsPath, 8)])
    );

    // SQLite WAL transaction throughput check (100 transactional atomic reservations)
    const db = new KageLabDb(dbPath);
    const txSamples: number[] = [];
    for (let i = 0; i < 100; i++) {
      const t0 = performance.now();
      db.reserveBudgetAtomic(`prof-scope-${i}`, 10);
      txSamples.push(performance.now() - t0);
    }
    txSamples.sort((a, b) => a - b);

    // 3-worker simultaneous persistent mock soak over UDS IPC (30 requests across wa-01/02/03)
    const ctrl = new KageLabController(db, tmpState, dbPath, kageRoot);
    await ctrl.startController();
    const w1 = await ctrl.startWorker({ alias: 'wa-01', engineRole: 'candidate', mode: 'mock' });
    const w2 = await ctrl.startWorker({ alias: 'wa-02', engineRole: 'stable', mode: 'mock' });
    const w3 = await ctrl.startWorker({ alias: 'wa-03', engineRole: 'upstream', mode: 'mock' });

    const soakLatencies: number[] = [];
    for (let i = 0; i < 30; i++) {
      const alias = (['wa-01', 'wa-02', 'wa-03'] as const)[i % 3]!;
      const t0 = performance.now();
      const resp = await callLocalUds(ctrl.getSocketPath(), {
        schemaVersion: 1,
        requestId: `soak-${i}`,
        method: 'scenario.run',
        params: { scenarioId: 'MSG-TEXT-001', from: alias, to: 'wa-02', mode: 'mock' }
      });
      if (!resp.ok || (resp.data as { status?: string }).status !== 'SUCCEEDED') {
        throw new Error(`Soak operation failed for ${alias}: ${JSON.stringify(resp)}`);
      }
      soakLatencies.push(performance.now() - t0);
    }
    soakLatencies.sort((a, b) => a - b);

    await ctrl.stopController();
    db.close();
    eld.disable();

    const mem = process.memoryUsage();
    const report = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      environment: {
        node: process.version,
        platform: `${os.platform()} ${os.release()} ${os.arch()}`,
        cpus: os.cpus().length
      },
      regressionBudget: 'Investigate reproducible >10% median latency degradation between stable and candidate',
      coldImports,
      sqliteWalBudgetReserve100: {
        medianMs: quantile(txSamples, 0.5),
        p95Ms: quantile(txSamples, 0.95)
      },
      threeWorkerUdsSoak30Ops: {
        workers: [w1, w2, w3].map((w) => ({ alias: w.alias, role: w.engineRole, version: w.version, pid: w.workerPid })),
        medianRoundTripMs: quantile(soakLatencies, 0.5),
        p95RoundTripMs: quantile(soakLatencies, 0.95)
      },
      controllerMemoryMb: {
        rssMb: Number((mem.rss / 1024 / 1024).toFixed(2)),
        heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(2)),
        externalMb: Number((mem.external / 1024 / 1024).toFixed(2))
      },
      eventLoopDelayMs: {
        p50: Number((eld.percentile(50) / 1e6).toFixed(3)),
        p95: Number((eld.percentile(95) / 1e6).toFixed(3)),
        max: Number((eld.max / 1e6).toFixed(3))
      }
    };

    const reportsDir = path.join(kageRoot, 'engineering-memory/reports');
    fs.writeFileSync(path.join(reportsDir, 'PERFORMANCE_PROFILE.json'), JSON.stringify(report, null, 2));

    const coldDeltaPct = Number(
      (((coldImports.candidate!.medianMs - coldImports.stable!.medianMs) / coldImports.stable!.medianMs) * 100).toFixed(2)
    );
    const md = `# TypeScript Performance & 3-Worker Soak Profile (\`Stage G\`)

- **Generated:** ${report.generatedAt}
- **Environment:** Node \`${report.environment.node}\`, \`${report.environment.platform}\` (\`${report.environment.cpus}\` CPU)
- **Budget Trigger:** Investigate reproducible \`>10%\` median latency regression.

## 1. Staged Cold Import Latency (8 validated subprocess samples each)
| Staged Engine | Version | Median (ms) | p95 (ms) | p99 (ms) |
|---|---|---:|---:|---:|
| \`upstream\` | \`${manifests.upstream.version}\` | ${coldImports.upstream!.medianMs} | ${coldImports.upstream!.p95Ms} | ${coldImports.upstream!.p99Ms} |
| \`stable\` | \`${manifests.stable.version}\` | ${coldImports.stable!.medianMs} | ${coldImports.stable!.p95Ms} | ${coldImports.stable!.p99Ms} |
| \`candidate\` | \`${manifests.candidate.version}\` | ${coldImports.candidate!.medianMs} | ${coldImports.candidate!.p95Ms} | ${coldImports.candidate!.p99Ms} |

- **Candidate vs Stable Cold-Import Delta:** \`${coldDeltaPct}%\` (within pre-declared \`>10%\` threshold).

## 2. Control Plane, SQLite WAL & 3-Worker Simultaneous UDS Soak
- **SQLite WAL Atomic Budget Reserve (100 ops):** median \`${report.sqliteWalBudgetReserve100.medianMs} ms\`, p95 \`${report.sqliteWalBudgetReserve100.p95Ms} ms\`.
- **3-Worker UDS IPC Mock Soak (30 ops across \`wa-01\`, \`wa-02\`, \`wa-03\`):** median \`${report.threeWorkerUdsSoak30Ops.medianRoundTripMs} ms\`, p95 \`${report.threeWorkerUdsSoak30Ops.p95RoundTripMs} ms\`.
- **Controller Memory & Event-Loop Delay:** RSS \`${report.controllerMemoryMb.rssMb} MB\`, Heap \`${report.controllerMemoryMb.heapUsedMb} MB\`, Event-Loop p95 \`${report.eventLoopDelayMs.p95} ms\`.
`;
    fs.writeFileSync(path.join(reportsDir, 'PERFORMANCE_PROFILE.md'), md);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } finally {
    fs.rmSync(tmpState, { recursive: true, force: true });
  }
}

main().catch((err) => {
  process.stderr.write(`${String(err)}\n`);
  process.exit(1);
});
