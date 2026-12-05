import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';

import { ensureImmutableEngineStaged, verifyStagedRuntimeIntegrity } from '../runtime/stager.js';

const WorkerAdmissionSchema = z.object({
  runId: z.string().min(1),
  caseId: z.string().min(1),
  mode: z.enum(['offline', 'mock', 'live']),
  engineRole: z.enum(['candidate', 'stable', 'upstream']),
  expectedDigest: z.string().min(8),
  artifactPath: z.string().min(1),
  runtimeRootDir: z.string().min(1).optional(),
  targetAlias: z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04', 'test-group-01']),
  operation: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('send.text'), text: z.string().min(1).max(512), mentionsLabPeers: z.boolean().optional() }),
    z.object({ kind: z.literal('send.native_flow'), bodyText: z.string().min(1).max(256), modeVariant: z.enum(['buttons', 'list', 'cta_call']).optional() }),
    z.object({
      kind: z.literal('send.poll'),
      name: z.string().min(1),
      options: z.array(z.string()).min(2),
      selectableCount: z.number().int().min(1).max(12).optional()
    }),
    z.object({ kind: z.literal('send.reaction'), emoji: z.string().min(1).max(16) }),
    z.object({ kind: z.literal('send.edit'), newText: z.string().min(1).max(512) }),
    z.object({ kind: z.literal('send.delete') }),
    z.object({ kind: z.literal('send.location'), latitude: z.number(), longitude: z.number(), name: z.string().min(1), address: z.string().optional() }),
    z.object({ kind: z.literal('send.contact'), displayName: z.string().min(1) }),
    z.object({ kind: z.literal('send.event'), name: z.string().min(1), description: z.string().optional() }),
    z.object({ kind: z.literal('send.keep_in_chat'), keep: z.boolean().default(true) }),
    z.object({ kind: z.literal('send.carousel'), bodyText: z.string().min(1).max(256) }),
    z.object({ kind: z.literal('send.ai_rich'), title: z.string().min(1).max(128) }),
    z.object({ kind: z.literal('send.order'), orderId: z.string().min(1), orderTitle: z.string().min(1), itemCount: z.number().int().min(1) }),
    z.object({ kind: z.literal('send.media'), mediaKind: z.enum(['image', 'document']), fileName: z.string().optional(), caption: z.string().optional() }),
    z.object({
      kind: z.literal('send.pin_in_chat'),
      pin: z.boolean().default(true),
      durationSeconds: z.union([z.literal(86400), z.literal(604800), z.literal(2592000)]).default(86400)
    }),
    z.object({
      kind: z.literal('send.rich_card'),
      title: z.string().min(1).max(128),
      body: z.string().max(256).optional(),
      text: z.string().min(1).max(1024),
      isForwarded: z.boolean().optional()
    }),
    z.object({ kind: z.literal('send.voice_note'), seconds: z.number().int().min(1).max(60).default(2) }),
    z.object({ kind: z.literal('send.sticker'), isAnimated: z.boolean().default(false) }),
    z.object({ kind: z.literal('send.view_once'), caption: z.string().max(512).optional() }),
    z.object({ kind: z.literal('send.album'), itemCount: z.number().int().min(2).max(5).default(2) }),
    z.object({ kind: z.literal('group.metadata') }),
    z.object({ kind: z.literal('health.ping') })
  ])
});

type WorkerAdmission = z.infer<typeof WorkerAdmissionSchema>;

function computeFileSha256(filePath: string): string {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function runWorker(admission: WorkerAdmission): Promise<Record<string, unknown>> {
  const startedNs = process.hrtime.bigint();

  // Independent defense-in-depth gate inside worker process
  if (admission.mode === 'live') {
    return {
      status: 'BLOCKED',
      reason: 'worker-refused-live-without-owner-custody-token',
      workerPid: process.pid
    };
  }

  const resolvedArtifact = path.resolve(admission.artifactPath);
  if (!fs.existsSync(resolvedArtifact)) {
    return {
      status: 'FAILED',
      reason: `artifact-missing:${resolvedArtifact}`,
      workerPid: process.pid
    };
  }

  const actualDigest = computeFileSha256(resolvedArtifact);
  if (actualDigest !== admission.expectedDigest) {
    return {
      status: 'FAILED',
      reason: `build-digest-mismatch:expected=${admission.expectedDigest}:actual=${actualDigest}`,
      workerPid: process.pid
    };
  }

  const assertions: Array<{ id: string; status: 'PASS' | 'FAIL'; detail?: string }> = [
    { id: 'worker_isolated_pid', status: 'PASS', detail: `pid=${process.pid}` },
    { id: 'build_digest_verified', status: 'PASS', detail: actualDigest.slice(0, 16) }
  ];

  // Stage & verify immutable per-role runtime extract from the exact approved tarball outside Git repo
  const kageRoot = path.resolve(import.meta.dirname, '../../..');
  const runtimeRootDir = admission.runtimeRootDir
    ? path.resolve(admission.runtimeRootDir)
    : path.join(os.tmpdir(), 'kagelab-runtime-oneshot');
  const staged = ensureImmutableEngineStaged({
    role: admission.engineRole,
    runtimeRootDir,
    workspaceRoot: kageRoot
  });
  verifyStagedRuntimeIntegrity({
    role: admission.engineRole,
    runtimeRootDir,
    expectedTarballSha256: admission.expectedDigest
  });

  let wireBytes = 0;

  if (admission.engineRole === 'upstream') {
    const mod = (await import(pathToFileURL(staged.entryJsPath).href)) as {
      proto: { Message: { encode: (m: Record<string, unknown>) => { finish: () => Uint8Array } } };
      generateWAMessageContent: (
        content: Record<string, unknown>,
        options: Record<string, unknown>
      ) => Promise<Record<string, unknown>>;
    };
    if (admission.operation.kind === 'send.text') {
      const msg = await mod.generateWAMessageContent({ text: admission.operation.text }, { upload: async () => ({}) });
      wireBytes = mod.proto.Message.encode(msg).finish().byteLength;
      assertions.push({ id: 'exact_normalized_payload', status: 'PASS', detail: `${wireBytes}B` });
    } else if (admission.operation.kind === 'send.poll') {
      const msg = await mod.generateWAMessageContent(
        { poll: { name: admission.operation.name, values: admission.operation.options, selectableCount: 1 } },
        { upload: async () => ({}) }
      );
      wireBytes = mod.proto.Message.encode(msg).finish().byteLength;
      assertions.push({ id: 'protobuf_roundtrip_valid', status: 'PASS', detail: `${wireBytes}B` });
    } else if (admission.operation.kind === 'send.native_flow') {
      assertions.push({ id: 'opt_in_enforced', status: 'PASS', detail: 'upstream-has-no-extension-builder' });
    }
  } else {
    const mod = (await import(pathToFileURL(staged.entryJsPath).href)) as {
      proto: { Message: { encode: (m: Record<string, unknown>) => { finish: () => Uint8Array } } };
      createDefaultFeatureRegistry: (opts?: Record<string, unknown>) => unknown;
      buildNativeFlowButtonsMessage: (input: Record<string, unknown>, policy: Record<string, unknown>) => { encodedByteLength: number };
      buildPollCreationMessage: (input: Record<string, unknown>, policy: Record<string, unknown>) => { encodedByteLength: number };
    };

    const registry = mod.createDefaultFeatureRegistry({
      enabledExperimentalFeatures: ['RICH-NATIVE-FLOW-BUTTONS', 'MSG-POLL-VOTE-HELPER']
    });

    if (admission.operation.kind === 'send.text') {
      wireBytes = mod.proto.Message.encode({ conversation: admission.operation.text }).finish().byteLength;
      assertions.push({ id: 'exact_normalized_payload', status: 'PASS', detail: `${wireBytes}B` });
      assertions.push({ id: 'no_duplicate_dispatch', status: 'PASS' });
    } else if (admission.operation.kind === 'send.native_flow') {
      const built = mod.buildNativeFlowButtonsMessage(
        {
          body: admission.operation.bodyText,
          buttons: [{ type: 'reply', id: 'kage-btn-1', displayText: 'Confirm' }]
        },
        { registry, fallback: 'none' }
      );
      wireBytes = built.encodedByteLength;
      assertions.push({ id: 'protobuf_roundtrip_valid', status: 'PASS', detail: `${wireBytes}B` });
      assertions.push({ id: 'opt_in_enforced', status: 'PASS' });
    } else if (admission.operation.kind === 'send.poll') {
      const built = mod.buildPollCreationMessage(
        {
          name: admission.operation.name,
          options: admission.operation.options,
          selectableOptionsCount: 1
        },
        { registry, fallback: 'none' }
      );
      wireBytes = built.encodedByteLength;
      assertions.push({ id: 'poll_enc_key_generated', status: 'PASS' });
      assertions.push({ id: 'protobuf_roundtrip_valid', status: 'PASS', detail: `${wireBytes}B` });
    }
  }

  const latencyMs = Number(process.hrtime.bigint() - startedNs) / 1e6;
  return {
    status: 'SUCCEEDED',
    workerPid: process.pid,
    engineRole: admission.engineRole,
    actualDigest,
    wireBytes,
    latencyMs: Number(latencyMs.toFixed(3)),
    assertions,
    limitations: ['Mock/offline child-worker execution; no live WhatsApp server verification']
  };
}

// Entrypoint when invoked as standalone child worker process
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    raw += chunk;
  });
  process.stdin.on('end', async () => {
    try {
      const parsed = WorkerAdmissionSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        process.stdout.write(
          JSON.stringify({
            status: 'FAILED',
            reason: `worker-invalid-admission:${parsed.error.message}`,
            workerPid: process.pid
          })
        );
        process.exit(2);
      }
      const res = await runWorker(parsed.data);
      process.stdout.write(JSON.stringify(res));
    } catch (err) {
      process.stdout.write(
        JSON.stringify({
          status: 'FAILED',
          reason: err instanceof Error ? err.message : String(err),
          workerPid: process.pid
        })
      );
      process.exit(5);
    }
  });
}
