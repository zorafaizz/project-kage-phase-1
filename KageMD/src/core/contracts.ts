import { z } from 'zod';

export const AccountIdSchema = z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04']);
export type AccountId = z.infer<typeof AccountIdSchema>;

export const EngineRoleSchema = z.enum(['candidate', 'stable', 'upstream', 'observer']);
export type EngineRole = z.infer<typeof EngineRoleSchema>;

export type KageLifecycleState =
  | 'UNPROVISIONED'
  | 'INITIALIZING'
  | 'PAIRING_REQUIRED'
  | 'PAIRING_IN_PROGRESS'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'READY'
  | 'DEGRADED'
  | 'RECONNECTING'
  | 'DISCONNECTED'
  | 'LOGGED_OUT'
  | 'FAILED'
  | 'STOPPING'
  | 'STOPPED'
  | 'STARTING'
  | 'NEEDS_PAIRING';

export const BuildIdentitySchema = z.object({
  engine: z.string().min(1).max(64),
  commit: z.string().min(1).max(64),
  digest: z.string().min(1).max(128),
  version: z.string().min(1).max(64)
});
export type BuildIdentity = z.infer<typeof BuildIdentitySchema>;

export interface OperationContext {
  readonly runId: string;
  readonly caseId: string;
  readonly signal: AbortSignal;
  readonly deadlineMs: number;
}

export interface CapabilityResult {
  readonly featureId: string;
  readonly availability: 'supported' | 'unsupported' | 'unknown';
  readonly reason?: string;
}

const SafeRecipientSchema = z
  .string()
  .min(6)
  .max(128)
  .regex(/^[a-zA-Z0-9._-]+@(s\.whatsapp\.net|lid|g\.us|newsletter)$/, 'Invalid structured JID target');

export const ValidatedOperationSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('health.ping'),
    featureId: z.literal('TRN-WS-CORE').default('TRN-WS-CORE')
  }),
  z.object({
    kind: z.literal('send.text'),
    featureId: z.literal('MSG-TEXT-BASIC').default('MSG-TEXT-BASIC'),
    to: SafeRecipientSchema,
    text: z.string().min(1).max(4096),
    quoteId: z.string().min(1).max(128).optional()
  }),
  z.object({
    kind: z.literal('send.native_flow'),
    featureId: z.literal('RICH-NATIVE-FLOW-BUTTONS').default('RICH-NATIVE-FLOW-BUTTONS'),
    to: SafeRecipientSchema,
    bodyText: z.string().min(1).max(1024),
    fallbackAllowed: z.boolean().default(false),
    buttons: z
      .array(
        z.object({
          id: z.string().min(1).max(64),
          displayText: z.string().min(1).max(64)
        })
      )
      .min(1)
      .max(3)
  }),
  z.object({
    kind: z.literal('send.poll'),
    featureId: z.literal('MSG-POLL-CREATION').default('MSG-POLL-CREATION'),
    to: SafeRecipientSchema,
    name: z.string().min(1).max(255),
    options: z.array(z.string().min(1).max(100)).min(2).max(12),
    selectableCount: z.number().int().min(1).max(12).default(1)
  }),
  z.object({
    kind: z.literal('send.reaction'),
    featureId: z.literal('MSG-REACTION').default('MSG-REACTION'),
    to: SafeRecipientSchema,
    targetMessageId: z.string().min(1).max(128),
    emoji: z.string().min(1).max(16)
  }),
  z.object({
    kind: z.literal('send.media'),
    featureId: z.literal('MED-SSRF-BOUNDED-FETCH').default('MED-SSRF-BOUNDED-FETCH'),
    to: SafeRecipientSchema,
    mediaKind: z.enum(['image', 'audio', 'document']),
    mimeType: z.string().min(3).max(128),
    dataBase64: z.string().min(4).max(700_000),
    caption: z.string().max(1024).optional(),
    fileName: z.string().max(128).optional()
  }),
  z.object({
    kind: z.literal('send.edit'),
    featureId: z.literal('MSG-EDIT').default('MSG-EDIT'),
    to: SafeRecipientSchema,
    targetMessageId: z.string().min(1).max(128),
    newText: z.string().min(1).max(4096)
  }),
  z.object({
    kind: z.literal('send.delete'),
    featureId: z.literal('MSG-DELETE').default('MSG-DELETE'),
    to: SafeRecipientSchema,
    targetMessageId: z.string().min(1).max(128),
    fromMe: z.boolean().default(true)
  }),
  z.object({
    kind: z.literal('group.metadata'),
    featureId: z.literal('GRP-METADATA-READ').default('GRP-METADATA-READ'),
    to: SafeRecipientSchema
  })
]);
export type ValidatedOperation = z.infer<typeof ValidatedOperationSchema>;

export const NormalizedEventKindSchema = z.enum([
  'lifecycle.changed',
  'pairing.qr',
  'creds.saved',
  'creds.error',
  'message.received',
  'message.sent',
  'message.ack',
  'presence.updated',
  'error.isolated'
]);
export type NormalizedEventKind = z.infer<typeof NormalizedEventKindSchema>;

export interface NormalizedEvent {
  readonly eventId: string;
  readonly correlationId: string;
  readonly generationId?: number;
  readonly kind: NormalizedEventKind;
  readonly timestampMs: number;
  readonly sessionId: string;
  readonly chatJidRedacted?: string;
  readonly senderJidRedacted?: string;
  readonly chatRawJid?: string;
  readonly senderRawJid?: string;
  readonly messageId?: string;
  readonly fromMe?: boolean;
  readonly isEcho?: boolean;
  readonly ackStatus?: 'pending' | 'server_ack' | 'delivered' | 'read';
  readonly commandText?: string;
  readonly metadata: Readonly<Record<string, string | number | boolean>>;
}

export type OperationOutcomeStatus =
  | 'rejected-before-dispatch'
  | 'dispatched'
  | 'accepted'
  | 'delivered'
  | 'ambiguous'
  | 'failed'
  | 'unknown';

export type OperationStage =
  | 'validation'
  | 'build'
  | 'dispatched'
  | 'server_ack'
  | 'delivered'
  | 'ambiguous'
  | 'failed';

export interface OperationResult {
  readonly status: OperationOutcomeStatus;
  readonly stage?: OperationStage;
  readonly usedFallback?: boolean;
  readonly featureId: string;
  readonly messageId?: string;
  readonly latencyMs: number;
  readonly reasonCode?: string;
  readonly errorMessage?: string;
  readonly evidence: Readonly<Record<string, string | number | boolean>>;
}

export interface RuntimeAdapter {
  readonly build: BuildIdentity;
  start(ctx: OperationContext): Promise<void>;
  stop(ctx: OperationContext): Promise<void>; // Disconnect without logout
  ownerLogout?(ctx: OperationContext): Promise<void>; // Explicit owner-only logout
  requestPairingCode?(phoneNumber: string, customPairingCode?: string): Promise<string>;
  waitForConnected?(ctx: OperationContext): Promise<void>;
  flushPendingCredsWrites?(): Promise<void>;
  onQr?(handler: (qr: string) => void): () => void;
  capabilities(): Promise<CapabilityResult[]>;
  subscribe(handler: (event: NormalizedEvent) => void): () => void;
  perform(request: ValidatedOperation, ctx: OperationContext): Promise<OperationResult>;
}
