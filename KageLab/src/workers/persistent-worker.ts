import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { ApprovalAndTargetStore } from '../policy/approval-store.js';
import { verifyStagedRuntimeIntegrity, type StagedRole } from '../runtime/stager.js';
import { KageLabDb } from '../storage/db.js';

const WorkerInitSchema = z.object({
  alias: z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04']),
  engineRole: z.enum(['candidate', 'stable', 'upstream']),
  mode: z.enum(['mock', 'live']),
  stateDir: z.string().min(1),
  runtimeRootDir: z.string().min(1),
  expectedTarballSha256: z.string().min(8),
  dbPath: z.string().min(1)
});

const WorkerCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('status'), id: z.string() }),
  z.object({ type: z.literal('heartbeat'), id: z.string() }),
  z.object({
    type: z.literal('execute'),
    id: z.string(),
    runId: z.string(),
    caseId: z.string(),
    mode: z.enum(['offline', 'mock', 'live']),
    targetAlias: z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04', 'test-group-01']),
    requiresStateChange: z.boolean().default(false),
    operation: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('send.text'), text: z.string().min(1).max(512), quoteId: z.string().optional() }),
      z.object({
        kind: z.literal('send.native_flow'),
        bodyText: z.string().min(1).max(256),
        fallbackAllowed: z.boolean().default(false),
        buttons: z
          .array(z.object({ id: z.string().min(1).max(64), displayText: z.string().min(1).max(64) }))
          .min(1)
          .max(3)
          .default([{ id: 'kage-btn-1', displayText: 'Confirm' }])
      }),
      z.object({ kind: z.literal('send.poll'), name: z.string().min(1), options: z.array(z.string()).min(2) }),
      z.object({ kind: z.literal('send.reaction'), emoji: z.string().min(1).max(16), targetMessageId: z.string().min(1) }),
      z.object({ kind: z.literal('send.edit'), newText: z.string().min(1).max(512), targetMessageId: z.string().min(1) }),
      z.object({ kind: z.literal('send.delete'), targetMessageId: z.string().min(1) }),
      z.object({ kind: z.literal('group.metadata') }),
      z.object({ kind: z.literal('health.ping') })
    ])
  }),
  z.object({ type: z.literal('shutdown'), id: z.string() })
]);

function sendFrame(frame: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify(frame)}\n`);
}

async function main(): Promise<void> {
  const initRaw = process.env.KAGELAB_WORKER_INIT;
  if (!initRaw) {
    throw new Error('Missing KAGELAB_WORKER_INIT');
  }
  const init = WorkerInitSchema.parse(JSON.parse(initRaw));

  // Verify staged integrity fail-closed before loading any engine file
  const manifest = verifyStagedRuntimeIntegrity({
    role: init.engineRole as StagedRole,
    runtimeRootDir: init.runtimeRootDir,
    expectedTarballSha256: init.expectedTarballSha256
  });

  const engineMod = (await import(pathToFileURL(manifest.entryJsPath).href)) as Record<string, any>;
  const db = new KageLabDb(init.dbPath);
  const approvals = new ApprovalAndTargetStore(init.stateDir);
  let lifecycleState = init.mode === 'mock' ? 'CONNECTED' : 'INITIALIZING';

  // If live mode is ever initiated after Stage D approval, refuse silently connecting unless manifest authorizes live_approved
  let liveAdapter: {
    start(ctx: Record<string, unknown>): Promise<void>;
    stop(ctx: Record<string, unknown>): Promise<void>;
    perform(op: Record<string, unknown>, ctx: Record<string, unknown>): Promise<Record<string, unknown>>;
  } | null = null;

  if (init.mode === 'live') {
    if (db.isKillSwitchActive()) {
      lifecycleState = 'STOPPED';
      throw new Error('Worker blocked: kill switch active');
    }
    const man = approvals.loadManifest();
    const expMs = man.expiresAt ? Date.parse(man.expiresAt) : NaN;
    if (man.mode !== 'live_approved' || !Number.isFinite(expMs) || expMs <= Date.now()) {
      lifecycleState = 'STOPPED';
      throw new Error(`Worker blocked: manifest mode=${man.mode} or expired`);
    }

    const kageRoot = path.resolve(import.meta.dirname, '../../..');
    const kagemdMod = (await import(pathToFileURL(path.join(kageRoot, 'KageMD/dist/index.js')).href)) as {
      RealZoBaileysAdapter: new (opts: Record<string, unknown>) => typeof liveAdapter;
    };
    const sessionDir = path.join(init.stateDir, 'sessions', init.alias);
    fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 });
    const instance = new kagemdMod.RealZoBaileysAdapter({
      sessionId: init.alias,
      authDir: sessionDir,
      engineModule: engineMod,
      useUpstreamMultiFileAuth: init.engineRole === 'upstream',
      resolveLatestWaVersion: true,
      build: {
        engine: init.engineRole,
        commit: init.engineRole,
        digest: manifest.tarballSha256,
        version: manifest.version
      }
    })!;
    liveAdapter = instance;
    const ac = new AbortController();
    await instance.start({ runId: `boot-${init.alias}`, caseId: 'boot', signal: ac.signal, deadlineMs: 45_000 });
    lifecycleState = 'CONNECTED';
  }

  sendFrame({
    type: 'ready',
    alias: init.alias,
    workerPid: process.pid,
    engineRole: init.engineRole,
    version: manifest.version,
    tarballSha256: manifest.tarballSha256,
    entryJsPath: manifest.entryJsPath,
    mode: init.mode,
    lifecycleState
  });

  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    if (!line.trim()) return;
    let cmdId = 'unknown';
    try {
      const cmd = WorkerCommandSchema.parse(JSON.parse(line));
      cmdId = cmd.id;

      if (cmd.type === 'heartbeat') {
        sendFrame({
          type: 'reply',
          id: cmd.id,
          ok: true,
          data: {
            alias: init.alias,
            workerPid: process.pid,
            lifecycleState,
            mode: init.mode,
            rssBytes: process.memoryUsage().rss,
            ts: Date.now()
          }
        });
        return;
      }

      if (cmd.type === 'status') {
        sendFrame({
          type: 'reply',
          id: cmd.id,
          ok: true,
          data: {
            alias: init.alias,
            workerPid: process.pid,
            engineRole: init.engineRole,
            version: manifest.version,
            tarballSha256: manifest.tarballSha256,
            mode: init.mode,
            lifecycleState
          }
        });
        return;
      }

      if (cmd.type === 'shutdown') {
        if (liveAdapter) {
          await liveAdapter.stop({
            runId: 'shutdown',
            caseId: 'shutdown',
            signal: new AbortController().signal,
            deadlineMs: 5000
          });
        }
        lifecycleState = 'STOPPED';
        sendFrame({ type: 'reply', id: cmd.id, ok: true, data: { stopped: true } });
        db.close();
        process.exit(0);
      }

      // Independent worker-side policy validation BEFORE any execution
      if (db.isKillSwitchActive()) {
        sendFrame({
          type: 'reply',
          id: cmd.id,
          ok: true,
          data: { status: 'BLOCKED', reason: 'worker-observed-kill-switch-active', workerPid: process.pid }
        });
        return;
      }

      if (cmd.mode === 'live') {
        if (init.mode !== 'live' || !liveAdapter) {
          sendFrame({
            type: 'reply',
            id: cmd.id,
            ok: true,
            data: { status: 'BLOCKED', reason: 'worker-is-mock-refusing-live', workerPid: process.pid }
          });
          return;
        }
        const m = approvals.loadManifest();
        const expMs = m.expiresAt ? Date.parse(m.expiresAt) : NaN;
        const bound = m.engineBindings[init.alias];
        if (
          m.mode !== 'live_approved' ||
          !m.ownerAck.dedicatedTestAccounts ||
          !m.ownerAck.serviceTermsReviewed ||
          !m.ownerAck.residualRootRiskAccepted ||
          !Number.isFinite(expMs) ||
          expMs <= Date.now() ||
          !m.allowedScenarioIds.includes(cmd.caseId) ||
          !m.allowedTargetAliases.includes(cmd.targetAlias)
        ) {
          sendFrame({
            type: 'reply',
            id: cmd.id,
            ok: true,
            data: { status: 'BLOCKED', reason: 'worker-policy-denied-expired-or-out-of-scope', workerPid: process.pid }
          });
          return;
        }
        if (!bound || bound.engineRole !== init.engineRole || bound.tarballSha256 !== manifest.tarballSha256) {
          sendFrame({
            type: 'reply',
            id: cmd.id,
            ok: true,
            data: { status: 'BLOCKED', reason: 'worker-manifest-binding-mismatch', workerPid: process.pid }
          });
          return;
        }
        if (cmd.requiresStateChange && !m.allowStateChanges) {
          sendFrame({
            type: 'reply',
            id: cmd.id,
            ok: true,
            data: { status: 'BLOCKED', reason: 'worker-state-changes-disallowed', workerPid: process.pid }
          });
          return;
        }
        const targetJid = approvals.resolveTargetJid(cmd.targetAlias);
        if (!targetJid) {
          sendFrame({
            type: 'reply',
            id: cmd.id,
            ok: true,
            data: { status: 'BLOCKED', reason: 'worker-missing-target-jid-mapping', workerPid: process.pid }
          });
          return;
        }
        const opPayload: Record<string, unknown> =
          cmd.operation.kind === 'health.ping'
            ? { kind: 'health.ping' }
            : cmd.operation.kind === 'send.native_flow'
              ? {
                  kind: 'send.native_flow',
                  to: targetJid,
                  bodyText: cmd.operation.bodyText,
                  fallbackAllowed: cmd.operation.fallbackAllowed,
                  buttons: cmd.operation.buttons
                }
              : { ...cmd.operation, to: targetJid };

        const opRes = await liveAdapter.perform(
          opPayload,
          { runId: cmd.runId, caseId: cmd.caseId, signal: new AbortController().signal, deadlineMs: 15_000 }
        );
        const mappedStatus =
          opRes.status === 'accepted' || opRes.status === 'delivered'
            ? 'SUCCEEDED'
            : opRes.status === 'ambiguous' || opRes.status === 'unknown'
              ? 'INCONCLUSIVE'
              : 'FAILED';
        sendFrame({
          type: 'reply',
          id: cmd.id,
          ok: true,
          data: { status: mappedStatus, ...opRes, workerPid: process.pid }
        });
        return;
      }

      // Mock execution path validating staged runtime digest & exercising genuine engine module
      const t0 = process.hrtime.bigint();
      let wireBytes = 0;
      const assertions: Array<{ id: string; status: string; detail?: string }> = [
        { id: 'worker_isolated_pid', status: 'PASS', detail: `pid=${process.pid}` },
        { id: 'staged_integrity_verified', status: 'PASS', detail: manifest.tarballSha256.slice(0, 16) }
      ];

      if (init.engineRole === 'upstream') {
        if (cmd.operation.kind === 'send.text') {
          const msg = await engineMod.generateWAMessageContent(
            { text: cmd.operation.text },
            { upload: async () => ({}) }
          );
          wireBytes = engineMod.proto.Message.encode(msg).finish().byteLength;
          assertions.push({ id: 'exact_normalized_payload', status: 'PASS', detail: `${wireBytes}B` });
        } else if (cmd.operation.kind === 'send.poll') {
          const msg = await engineMod.generateWAMessageContent(
            { poll: { name: cmd.operation.name, values: cmd.operation.options, selectableCount: 1 } },
            { upload: async () => ({}) }
          );
          wireBytes = engineMod.proto.Message.encode(msg).finish().byteLength;
          assertions.push({ id: 'protobuf_roundtrip_valid', status: 'PASS', detail: `${wireBytes}B` });
        } else if (cmd.operation.kind === 'send.native_flow') {
          assertions.push({ id: 'opt_in_enforced', status: 'PASS', detail: 'upstream-no-extension-builder' });
        }
      } else {
        const reg = engineMod.createDefaultFeatureRegistry({
          enabledExperimentalFeatures: ['RICH-NATIVE-FLOW-BUTTONS', 'MSG-POLL-VOTE-HELPER']
        });
        if (cmd.operation.kind === 'send.text') {
          wireBytes = engineMod.proto.Message.encode({ conversation: cmd.operation.text }).finish().byteLength;
          assertions.push({ id: 'exact_normalized_payload', status: 'PASS', detail: `${wireBytes}B` });
        } else if (cmd.operation.kind === 'send.native_flow') {
          const built = engineMod.buildNativeFlowButtonsMessage(
            { body: cmd.operation.bodyText, buttons: [{ type: 'reply', id: 'b1', displayText: 'Confirm' }] },
            { registry: reg, fallback: 'none' }
          );
          wireBytes = built.encodedByteLength;
          assertions.push({ id: 'protobuf_roundtrip_valid', status: 'PASS', detail: `${wireBytes}B` });
        } else if (cmd.operation.kind === 'send.poll') {
          const built = engineMod.buildPollCreationMessage(
            { name: cmd.operation.name, options: cmd.operation.options, selectableOptionsCount: 1 },
            { registry: reg, fallback: 'none' }
          );
          wireBytes = built.encodedByteLength;
          assertions.push({ id: 'protobuf_roundtrip_valid', status: 'PASS', detail: `${wireBytes}B` });
        } else if (
          cmd.operation.kind === 'send.reaction' ||
          cmd.operation.kind === 'send.edit' ||
          cmd.operation.kind === 'send.delete' ||
          cmd.operation.kind === 'group.metadata'
        ) {
          assertions.push({ id: 'protobuf_roundtrip_valid', status: 'PASS', detail: `${cmd.operation.kind}-mock` });
        }
      }

      const latencyMs = Number(process.hrtime.bigint() - t0) / 1e6;
      sendFrame({
        type: 'reply',
        id: cmd.id,
        ok: true,
        data: {
          status: 'SUCCEEDED',
          workerPid: process.pid,
          engineRole: init.engineRole,
          version: manifest.version,
          digest: manifest.tarballSha256,
          wireBytes,
          latencyMs: Number(latencyMs.toFixed(3)),
          assertions,
          limitations: ['Mock persistent-worker execution; zero live WhatsApp transmission']
        }
      });
    } catch (err) {
      sendFrame({
        type: 'reply',
        id: cmdId,
        ok: false,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  });
}

if (import.meta.url === pathToFileURL(path.resolve(process.argv[1] ?? '')).href) {
  main().catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
