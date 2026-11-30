import { z } from 'zod';
import type { KageLabDb } from '../storage/db.js';

export const ScenarioManifestSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(3),
  suite: z.enum(['messaging', 'rich-interactive', 'identity', 'lifecycle', 'security']),
  revision: z.number().int().min(1),
  featureId: z.string().min(3),
  modes: z.array(z.enum(['offline', 'mock', 'live'])).min(1),
  senderRole: z.enum(['candidate', 'stable', 'upstream']),
  recipientAlias: z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04']),
  fixtureId: z.string().min(1),
  operation: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('send.text'), text: z.string().min(1).max(512) }),
    z.object({ kind: z.literal('send.native_flow'), bodyText: z.string().min(1).max(256) }),
    z.object({
      kind: z.literal('send.poll'),
      name: z.string().min(1),
      options: z.array(z.string()).min(2)
    }),
    z.object({ kind: z.literal('health.ping') })
  ]),
  assertions: z.array(z.string()).min(1),
  timeoutMs: z.number().int().min(500).max(30_000),
  requiresManualReview: z.boolean().default(false)
});

export type ScenarioManifest = z.infer<typeof ScenarioManifestSchema>;

export const BUILTIN_SCENARIOS: readonly ScenarioManifest[] = [
  {
    schemaVersion: 1,
    id: 'MSG-TEXT-001',
    suite: 'messaging',
    revision: 1,
    featureId: 'MSG-TEXT-BASIC',
    modes: ['offline', 'mock'],
    senderRole: 'candidate',
    recipientAlias: 'wa-02',
    fixtureId: 'text-basic-v1',
    operation: { kind: 'send.text', text: '[SYNTHETIC] KageLab MSG-TEXT-001 verification payload' },
    assertions: ['exact_normalized_payload', 'no_duplicate_dispatch', 'build_digest_verified'],
    timeoutMs: 5000,
    requiresManualReview: false
  },
  {
    schemaVersion: 1,
    id: 'RICH-NF-001',
    suite: 'rich-interactive',
    revision: 1,
    featureId: 'RICH-NATIVE-FLOW-BUTTONS',
    modes: ['offline', 'mock'],
    senderRole: 'candidate',
    recipientAlias: 'wa-04',
    fixtureId: 'native-flow-buttons-v1',
    operation: { kind: 'send.native_flow', bodyText: '[SYNTHETIC] Select action option' },
    assertions: ['protobuf_roundtrip_valid', 'opt_in_enforced'],
    timeoutMs: 5000,
    requiresManualReview: true
  },
  {
    schemaVersion: 1,
    id: 'MSG-POLL-001',
    suite: 'messaging',
    revision: 1,
    featureId: 'MSG-POLL-CREATION',
    modes: ['offline', 'mock'],
    senderRole: 'candidate',
    recipientAlias: 'wa-02',
    fixtureId: 'poll-creation-v1',
    operation: { kind: 'send.poll', name: '[SYNTHETIC] Readiness poll', options: ['Pass', 'Hold'] },
    assertions: ['poll_enc_key_generated', 'protobuf_roundtrip_valid'],
    timeoutMs: 5000,
    requiresManualReview: false
  },
  {
    schemaVersion: 1,
    id: 'LIFE-HEALTH-001',
    suite: 'lifecycle',
    revision: 1,
    featureId: 'TRN-WS-CORE',
    modes: ['offline', 'mock'],
    senderRole: 'candidate',
    recipientAlias: 'wa-02',
    fixtureId: 'health-ping-v1',
    operation: { kind: 'health.ping' },
    assertions: ['worker_isolated_pid', 'build_digest_verified'],
    timeoutMs: 5000,
    requiresManualReview: false
  }
];

export function seedScenarios(db: KageLabDb): void {
  const stmt = db.db.prepare(
    `INSERT INTO scenarios (scenario_id, revision, feature_id, modes_json, requires_manual_review, timeout_ms, manifest_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(scenario_id) DO UPDATE SET
       revision = excluded.revision,
       modes_json = excluded.modes_json,
       requires_manual_review = excluded.requires_manual_review,
       manifest_json = excluded.manifest_json`
  );
  for (const s of BUILTIN_SCENARIOS) {
    stmt.run(
      s.id,
      s.revision,
      s.featureId,
      JSON.stringify(s.modes),
      s.requiresManualReview ? 1 : 0,
      s.timeoutMs,
      JSON.stringify(s)
    );
  }
}
