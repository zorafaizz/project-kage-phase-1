#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Command } from 'commander';
import { AccountManager, type AccountAlias } from '../accounts/manager.js';
import { pairAccountInteractive } from '../accounts/pairing-tty.js';
import { KageLabController } from '../controller/daemon.js';
import { callLocalUds } from '../ipc/uds.js';
import { JobOrchestrator } from '../jobs/orchestrator.js';
import { ApprovalAndTargetStore } from '../policy/approval-store.js';
import { PolicyEngine } from '../policy/engine.js';
import { seedFeaturesFromPhase0Registry } from '../registry/features.js';
import { seedScenarios } from '../scenarios/catalog.js';
import { KageLabDb } from '../storage/db.js';

export const EXIT_OK = 0;
export const EXIT_INVALID_INPUT = 2;
export const EXIT_POLICY_DENIED = 3;
export const EXIT_ASSERTION_FAILED = 4;
export const EXIT_INFRA_FAILURE = 5;
export const EXIT_BLOCKED_MANUAL = 6;

function resolveStateDir(explicitStateDir?: string): string {
  if (explicitStateDir) return path.resolve(explicitStateDir);
  if (process.env.KAGELAB_STATE_DIR) return path.resolve(process.env.KAGELAB_STATE_DIR);
  return path.resolve(import.meta.dirname, '../../state');
}

function resolveDbPath(explicitDb?: string, stateDir?: string): string {
  if (explicitDb) return explicitDb;
  if (process.env.KAGELAB_DB_PATH) return process.env.KAGELAB_DB_PATH;
  return path.join(resolveStateDir(stateDir), 'kagelab.sqlite');
}

function bootstrap(opts: { db?: string; stateDir?: string }) {
  const stateDir = resolveStateDir(opts.stateDir);
  const dbPath = resolveDbPath(opts.db, stateDir);
  const db = new KageLabDb(dbPath);
  seedFeaturesFromPhase0Registry(db);
  seedScenarios(db);
  const approvals = new ApprovalAndTargetStore(stateDir);
  const policy = new PolicyEngine(db);
  const accounts = new AccountManager(db);
  const orchestrator = new JobOrchestrator(db, policy);
  return { stateDir, dbPath, db, approvals, policy, accounts, orchestrator };
}

export async function runCli(argv: string[]): Promise<number> {
  let exitCode = EXIT_OK;
  const program = new Command();
  program
    .name('kagelab')
    .description('Project KAGE Phase 1.5 TypeScript control plane CLI')
    .option('--db <path>', 'SQLite WAL database path')
    .option('--state-dir <path>', 'State directory root (default ./state)');

  program
    .command('doctor')
    .option('--all', 'Run all environment diagnostics')
    .option('--json', 'JSON output')
    .action(() => {
      const ctx = bootstrap(program.opts());
      try {
        const recovered = ctx.db.recoverInterruptedRuns();
        const tables = ctx.db.listTables();
        const manifest = ctx.approvals.getSanitizedView();
        const sockPath = path.join(ctx.stateDir, 'locks/control.sock');
        const uid = typeof process.getuid === 'function' ? process.getuid() : null;
        const summary = {
          status: 'OK',
          nodeVersion: process.version,
          executionUid: uid,
          rootTrustModel: uid === 0 ? 'OWNER_ACCEPTED_RISK_SANDBOX_ONLY' : 'UNPRIVILEGED',
          approvalManifest: manifest,
          killSwitchActive: ctx.db.isKillSwitchActive(),
          controllerSocketPresent: fs.existsSync(sockPath),
          sqliteTableCount: tables.length,
          recoveredInterruptedRuns: recovered,
          builds: {
            candidate: ctx.orchestrator.getBuildSpec('candidate'),
            stable: ctx.orchestrator.getBuildSpec('stable'),
            upstream: ctx.orchestrator.getBuildSpec('upstream')
          }
        };
        process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  // Owner approval management
  const approvalCmd = program.command('approval').description('Owner-operated approval manifest lifecycle');
  approvalCmd.command('init').action(() => {
    const ctx = bootstrap(program.opts());
    try {
      const m = ctx.approvals.initDefaultManifest();
      process.stdout.write(`${JSON.stringify(m, null, 2)}\n`);
    } finally {
      ctx.db.close();
    }
  });
  approvalCmd
    .command('show')
    .option('--json', 'JSON output')
    .action(() => {
      const ctx = bootstrap(program.opts());
      try {
        process.stdout.write(`${JSON.stringify(ctx.approvals.getSanitizedView(), null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });
  approvalCmd.command('revoke').action(() => {
    const ctx = bootstrap(program.opts());
    try {
      const m = ctx.approvals.revokeApproval();
      process.stdout.write(`${JSON.stringify({ revoked: true, mode: m.mode }, null, 2)}\n`);
    } finally {
      ctx.db.close();
    }
  });
  approvalCmd
    .command('approve')
    .requiredOption('--mode <mode>', 'provisioning or live_approved')
    .option('--ttl-hours <hours>', 'Finite UTC validity window in hours', '4')
    .option('--accept-root-risk', 'Owner acknowledges residual root sandbox risk (ADR-107)')
    .option('--confirm-terms', 'Owner confirms service terms reviewed')
    .option('--confirm-dedicated-accounts', 'Owner confirms expendable dedicated test accounts only')
    .option('--scenarios <ids>', 'Comma-separated approved scenario IDs', 'MSG-TEXT-001')
    .option('--targets <aliases>', 'Comma-separated target aliases', 'wa-01,wa-02,wa-03,wa-04')
    .option('--allow-state-changes', 'Permit state-changing scenarios')
    .action((opts) => {
      if (opts.mode !== 'provisioning' && opts.mode !== 'live_approved') {
        process.stderr.write('Mode must be provisioning or live_approved\n');
        exitCode = EXIT_INVALID_INPUT;
        return;
      }
      if (!opts.acceptRootRisk || !opts.confirmTerms || !opts.confirmDedicatedAccounts) {
        process.stderr.write(
          'Refused: --accept-root-risk, --confirm-terms, and --confirm-dedicated-accounts are mandatory.\n'
        );
        exitCode = EXIT_POLICY_DENIED;
        return;
      }
      const hours = Number(opts.ttlHours);
      if (!Number.isFinite(hours) || hours <= 0 || hours > 72) {
        process.stderr.write('Invalid --ttl-hours (must be >0 and <=72)\n');
        exitCode = EXIT_INVALID_INPUT;
        return;
      }
      const ctx = bootstrap(program.opts());
      try {
        const cand = ctx.orchestrator.getBuildSpec('candidate');
        const stbl = ctx.orchestrator.getBuildSpec('stable');
        const upst = ctx.orchestrator.getBuildSpec('upstream');
        const saved = ctx.approvals.saveApprovedManifest({
          expiresAt: new Date(Date.now() + hours * 3_600_000).toISOString(),
          mode: opts.mode,
          ownerAck: {
            dedicatedTestAccounts: true,
            serviceTermsReviewed: true,
            residualRootRiskAccepted: true
          },
          engineBindings: {
            'wa-01': { engineRole: 'candidate', tarballSha256: cand.digestSha256 },
            'wa-02': { engineRole: 'stable', tarballSha256: stbl.digestSha256 },
            'wa-03': { engineRole: 'upstream', tarballSha256: upst.digestSha256 },
            'wa-04': { engineRole: 'observer', tarballSha256: null }
          },
          allowedScenarioIds: String(opts.scenarios)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          allowedTargetAliases: String(opts.targets)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          limits: {
            maxInFlightPerAccount: 1,
            minIntervalMs: 10_000,
            maxSendsPerAccountPerDay: 20,
            maxGlobalSendsPerDay: 60
          },
          allowStateChanges: Boolean(opts.allowStateChanges),
          manualActionsAllowed: ['pair', 'observer']
        });
        process.stdout.write(`${JSON.stringify(ctx.approvals.getSanitizedView(), null, 2)}\n`);
        void saved;
      } finally {
        ctx.db.close();
      }
    });

  // Accounts & TTY pairing
  const accountsCmd = program.command('accounts').description('Manage masked test account aliases');
  accountsCmd
    .command('setup')
    .option('--mode <mode>', 'hybrid or full', 'hybrid')
    .action((opts) => {
      if (opts.mode !== 'hybrid' && opts.mode !== 'full') {
        process.stderr.write(`Invalid mode: ${String(opts.mode)}\n`);
        exitCode = EXIT_INVALID_INPUT;
        return;
      }
      const ctx = bootstrap(program.opts());
      try {
        const res = ctx.accounts.setupAccounts(opts.mode);
        process.stdout.write(`${JSON.stringify({ mode: opts.mode, accounts: res }, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  accountsCmd
    .command('observer <alias>')
    .option('--device <context>', 'Device descriptor', 'official-client-observer')
    .action((alias: string, opts) => {
      if (!['wa-01', 'wa-02', 'wa-03', 'wa-04'].includes(alias)) {
        exitCode = EXIT_INVALID_INPUT;
        return;
      }
      const ctx = bootstrap(program.opts());
      try {
        const rec = ctx.accounts.registerObserverContext(alias as AccountAlias, String(opts.device));
        process.stdout.write(`${JSON.stringify(rec, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  accountsCmd
    .command('target <alias> <jid>')
    .description('Register local private target JID mapping outside engineering DB/logs')
    .action((alias: string, jid: string) => {
      const ctx = bootstrap(program.opts());
      try {
        ctx.approvals.setTargetMapping(alias, jid);
        process.stdout.write(`${JSON.stringify({ alias, mapped: true }, null, 2)}\n`);
      } catch (err) {
        process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
        exitCode = EXIT_INVALID_INPUT;
      } finally {
        ctx.db.close();
      }
    });

  accountsCmd
    .command('pair <alias>')
    .option('--method <method>', 'code or qr', 'code')
    .option('--custom-code <code>', 'Optional 8-char alphanumeric custom pairing code (e.g. MOCK-0001)')
    .option('--timeout-ms <ms>', 'Pairing timeout ms', '120000')
    .action(async (alias: string, opts) => {
      if (!['wa-01', 'wa-02', 'wa-03', 'wa-04'].includes(alias)) {
        exitCode = EXIT_INVALID_INPUT;
        return;
      }
      const ctx = bootstrap(program.opts());
      try {
        const res = await pairAccountInteractive({
          alias: alias as AccountAlias,
          method: opts.method === 'qr' ? 'qr' : 'code',
          mode: 'pair',
          customCode: opts.customCode ? String(opts.customCode) : undefined,
          stateDir: ctx.stateDir,
          db: ctx.db,
          accounts: ctx.accounts,
          timeoutMs: Number(opts.timeoutMs)
        });
        process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
        if (res.blocked) exitCode = EXIT_POLICY_DENIED;
        else if (!res.ok) exitCode = EXIT_INFRA_FAILURE;
      } finally {
        ctx.db.close();
      }
    });

  accountsCmd
    .command('resume <alias>')
    .description('Resume an existing persisted session without requesting a new pairing code')
    .option('--timeout-ms <ms>', 'Connect timeout ms', '120000')
    .action(async (alias: string, opts) => {
      if (!['wa-01', 'wa-02', 'wa-03', 'wa-04'].includes(alias)) {
        exitCode = EXIT_INVALID_INPUT;
        return;
      }
      const ctx = bootstrap(program.opts());
      try {
        const res = await pairAccountInteractive({
          alias: alias as AccountAlias,
          method: 'code',
          mode: 'resume',
          stateDir: ctx.stateDir,
          db: ctx.db,
          accounts: ctx.accounts,
          timeoutMs: Number(opts.timeoutMs)
        });
        process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
        if (res.blocked) exitCode = EXIT_POLICY_DENIED;
        else if (!res.ok) exitCode = EXIT_INFRA_FAILURE;
      } finally {
        ctx.db.close();
      }
    });

  accountsCmd
    .command('status')
    .option('--json', 'JSON output')
    .action(() => {
      const ctx = bootstrap(program.opts());
      try {
        process.stdout.write(`${JSON.stringify(ctx.accounts.getStatus(), null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  // Persistent controller & workers over UDS
  const ctrlCmd = program.command('controller').description('Manage local persistent KageLab controller');
  ctrlCmd.command('start').action(async () => {
    const ctx = bootstrap(program.opts());
    const ctrl = new KageLabController(ctx.db, ctx.stateDir, ctx.dbPath);
    const info = await ctrl.startController();
    process.stdout.write(`${JSON.stringify({ started: true, ...info }, null, 2)}\n`);
    const cleanup = async () => {
      await ctrl.stopController();
      ctx.db.close();
      process.exit(0);
    };
    process.once('SIGINT', () => void cleanup());
    process.once('SIGTERM', () => void cleanup());
  });
  ctrlCmd
    .command('status')
    .option('--json', 'JSON output')
    .action(async () => {
      const ctx = bootstrap(program.opts());
      const sockPath = path.join(ctx.stateDir, 'locks/control.sock');
      try {
        if (!fs.existsSync(sockPath)) {
          process.stdout.write(
            `${JSON.stringify({ running: false, killSwitchActive: ctx.db.isKillSwitchActive() }, null, 2)}\n`
          );
        } else {
          const resp = await callLocalUds(sockPath, {
            schemaVersion: 1,
            requestId: 'cli-ctrl-status',
            method: 'controller.status',
            params: {}
          });
          process.stdout.write(`${JSON.stringify({ running: true, ...(resp.data as object) }, null, 2)}\n`);
        }
      } finally {
        ctx.db.close();
      }
    });
  ctrlCmd.command('stop').action(async () => {
    const ctx = bootstrap(program.opts());
    const sockPath = path.join(ctx.stateDir, 'locks/control.sock');
    try {
      if (!fs.existsSync(sockPath)) {
        process.stdout.write(`${JSON.stringify({ running: false, stopped: true }, null, 2)}\n`);
      } else {
        const resp = await callLocalUds(sockPath, {
          schemaVersion: 1,
          requestId: 'cli-ctrl-stop',
          method: 'controller.stop',
          params: {}
        });
        process.stdout.write(`${JSON.stringify(resp.data, null, 2)}\n`);
      }
    } finally {
      ctx.db.close();
    }
  });

  const workersCmd = program.command('workers').description('Inspect or manage isolated child workers');
  workersCmd
    .command('status')
    .option('--json', 'JSON output')
    .action(async () => {
      const ctx = bootstrap(program.opts());
      const sockPath = path.join(ctx.stateDir, 'locks/control.sock');
      try {
        if (!fs.existsSync(sockPath)) {
          process.stdout.write(`${JSON.stringify({ controllerRunning: false, workers: [] }, null, 2)}\n`);
          return;
        }
        const resp = await callLocalUds(sockPath, {
          schemaVersion: 1,
          requestId: 'cli-workers-status',
          method: 'workers.status',
          params: {}
        });
        process.stdout.write(`${JSON.stringify({ controllerRunning: true, workers: resp.data }, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  program
    .command('capabilities')
    .command('list')
    .option('--engine <role>', 'Engine filter', 'candidate')
    .option('--json', 'JSON output')
    .action((opts) => {
      const ctx = bootstrap(program.opts());
      try {
        const rows = ctx.db.db.prepare('SELECT * FROM features ORDER BY feature_id').all();
        process.stdout.write(`${JSON.stringify({ engine: opts.engine, features: rows }, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  program
    .command('scenarios')
    .command('list')
    .option('--mode <mode>', 'Mode filter', 'offline')
    .option('--json', 'JSON output')
    .action((opts) => {
      const ctx = bootstrap(program.opts());
      try {
        const list = ctx.orchestrator.listScenarios(opts.mode);
        process.stdout.write(`${JSON.stringify(list, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  program
    .command('test')
    .option('--scenario <id>', 'Scenario ID')
    .option('--suite <suite>', 'Suite name')
    .option('--mode <mode>', 'offline | mock | live', 'mock')
    .option('--json', 'JSON output')
    .action(async (opts) => {
      const ctx = bootstrap(program.opts());
      try {
        if (!['offline', 'mock', 'live'].includes(opts.mode)) {
          process.stderr.write(`Invalid mode: ${String(opts.mode)}\n`);
          exitCode = EXIT_INVALID_INPUT;
          return;
        }
        const ids = opts.scenario
          ? [String(opts.scenario)]
          : ctx.orchestrator.listScenarios(opts.mode, opts.suite).map((s) => s.id);
        if (ids.length === 0) {
          process.stderr.write('No matching scenarios found\n');
          exitCode = EXIT_INVALID_INPUT;
          return;
        }
        const results = [];
        for (const id of ids) {
          const res = await ctx.orchestrator.runScenario({
            scenarioId: id,
            mode: opts.mode as 'offline' | 'mock' | 'live'
          });
          results.push(res);
          if (res.status === 'BLOCKED') exitCode = EXIT_POLICY_DENIED;
          else if (res.status === 'FAILED') exitCode = EXIT_ASSERTION_FAILED;
        }
        process.stdout.write(`${JSON.stringify(results.length === 1 ? results[0] : results, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  program
    .command('compare')
    .requiredOption('--scenario <id>', 'Scenario ID')
    .option('--engines <list>', 'Comma-separated engines', 'candidate,stable,upstream')
    .option('--mode <mode>', 'offline | mock', 'mock')
    .option('--json', 'JSON output')
    .action(async (opts) => {
      const ctx = bootstrap(program.opts());
      try {
        const engines = String(opts.engines)
          .split(',')
          .map((e) => e.trim()) as Array<'candidate' | 'stable' | 'upstream'>;
        const cmp = await ctx.orchestrator.compareEngines({
          scenarioId: String(opts.scenario),
          engines,
          mode: opts.mode === 'offline' ? 'offline' : 'mock'
        });
        process.stdout.write(`${JSON.stringify(cmp, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  program
    .command('jobs')
    .command('inspect <runId>')
    .option('--json', 'JSON output')
    .action((runId: string) => {
      const ctx = bootstrap(program.opts());
      try {
        const row = ctx.orchestrator.inspectRun(runId);
        if (!row) exitCode = EXIT_INVALID_INPUT;
        else process.stdout.write(`${JSON.stringify(row, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  program
    .command('evidence')
    .command('inspect <runId>')
    .option('--json', 'JSON output')
    .action((runId: string) => {
      const ctx = bootstrap(program.opts());
      try {
        process.stdout.write(`${JSON.stringify(ctx.orchestrator.inspectEvidence(runId), null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  program
    .command('report')
    .option('--format <fmt>', 'Format', 'json')
    .action(() => {
      const ctx = bootstrap(program.opts());
      try {
        process.stdout.write(`${JSON.stringify(ctx.orchestrator.generateReportSummary(), null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  const mrCmd = program.command('manual-review').description('Owner official-client verification queue');
  mrCmd
    .command('list')
    .option('--json', 'JSON output')
    .action(() => {
      const ctx = bootstrap(program.opts());
      try {
        process.stdout.write(`${JSON.stringify(ctx.orchestrator.listManualReviews(), null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });
  mrCmd
    .command('submit <ticketId>')
    .requiredOption('--outcome <outcome>', 'PASS | FAIL | NOT_OBSERVED | NOT_APPLICABLE')
    .option('--platform <str>', 'Client OS/app version')
    .option('--notes <str>', 'Redacted owner observation notes')
    .action((ticketId: string, opts) => {
      const ctx = bootstrap(program.opts());
      try {
        const updated = ctx.orchestrator.submitManualReview({
          ticketId,
          outcome: opts.outcome,
          platform: opts.platform,
          notes: opts.notes
        });
        process.stdout.write(`${JSON.stringify(updated, null, 2)}\n`);
      } catch (err) {
        process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
        exitCode = EXIT_INVALID_INPUT;
      } finally {
        ctx.db.close();
      }
    });

  program
    .command('emergency-stop')
    .option('--reason <reason>', 'Reason', 'cli-emergency-stop')
    .action(async (opts) => {
      const ctx = bootstrap(program.opts());
      try {
        const stopId = ctx.db.activateKillSwitch('cli', String(opts.reason));
        const sockPath = path.join(ctx.stateDir, 'locks/control.sock');
        if (fs.existsSync(sockPath)) {
          await callLocalUds(sockPath, {
            schemaVersion: 1,
            requestId: 'cli-kill-stop',
            method: 'controller.stop',
            params: {}
          }).catch(() => {});
        }
        process.stdout.write(`${JSON.stringify({ killSwitchActive: true, stopId }, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  program
    .command('rearm')
    .requiredOption('--operator <id>', 'Operator identifier')
    .requiredOption('--reason <reason>', 'Explicit rearm rationale')
    .action((opts) => {
      const ctx = bootstrap(program.opts());
      try {
        ctx.db.rearmKillSwitch(String(opts.operator), String(opts.reason));
        process.stdout.write(`${JSON.stringify({ killSwitchActive: false }, null, 2)}\n`);
      } finally {
        ctx.db.close();
      }
    });

  await program.parseAsync(argv);
  return exitCode;
}

if (import.meta.url === pathToFileURL(path.resolve(process.argv[1] ?? '')).href) {
  runCli(process.argv)
    .then((code) => process.exit(code))
    .catch((err) => {
      process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(EXIT_INFRA_FAILURE);
    });
}
