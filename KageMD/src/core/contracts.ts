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

const SafeNativeFlowButtonSchema = z.object({
  type: z.enum(['reply', 'url', 'copy', 'call', 'location']).default('reply'),
  id: z.string().min(1).max(64),
  displayText: z.string().min(1).max(64),
  url: z.string().url().optional(),
  copyCode: z.string().max(128).optional(),
  phoneNumber: z.string().min(4).max(32).optional()
});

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
    quoteId: z.string().min(1).max(128).optional(),
    quoteParticipant: SafeRecipientSchema.optional(),
    quoteText: z.string().max(1024).optional(),
    mentions: z.array(SafeRecipientSchema).max(10).optional()
  }),
  z.object({
    kind: z.literal('send.native_flow'),
    featureId: z.literal('RICH-NATIVE-FLOW-BUTTONS').default('RICH-NATIVE-FLOW-BUTTONS'),
    to: SafeRecipientSchema,
    headerTitle: z.string().max(128).optional(),
    bodyText: z.string().min(1).max(1024),
    footer: z.string().max(120).optional(),
    fallbackAllowed: z.boolean().default(false),
    buttons: z.array(SafeNativeFlowButtonSchema).max(4).default([]),
    list: z
      .object({
        buttonText: z.string().min(1).max(64),
        sections: z
          .array(
            z.object({
              title: z.string().max(64).optional(),
              rows: z
                .array(
                  z.object({
                    id: z.string().min(1).max(64),
                    title: z.string().min(1).max(64),
                    description: z.string().max(128).optional()
                  })
                )
                .min(1)
                .max(5)
            })
          )
          .min(1)
          .max(3)
      })
      .optional()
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
  }),
  z.object({
    kind: z.literal('send.location'),
    featureId: z.literal('MSG-LOCATION').default('MSG-LOCATION'),
    to: SafeRecipientSchema,
    latitude: z.number(),
    longitude: z.number(),
    name: z.string().max(128).optional(),
    address: z.string().max(256).optional()
  }),
  z.object({
    kind: z.literal('send.contact'),
    featureId: z.literal('MSG-CONTACT-VCARD').default('MSG-CONTACT-VCARD'),
    to: SafeRecipientSchema,
    displayName: z.string().min(1).max(128),
    vcard: z.string().min(10).max(2048)
  }),
  z.object({
    kind: z.literal('send.event'),
    featureId: z.literal('MSG-CORE-SEND-RECV').default('MSG-CORE-SEND-RECV'),
    to: SafeRecipientSchema,
    name: z.string().min(1).max(128),
    description: z.string().max(512).optional(),
    startTimeSec: z.number().int().positive()
  }),
  z.object({
    kind: z.literal('send.keep_in_chat'),
    featureId: z.literal('MSG-KEEP-IN-CHAT').default('MSG-KEEP-IN-CHAT'),
    to: SafeRecipientSchema,
    targetMessageId: z.string().min(1).max(128),
    targetFromMe: z.boolean().default(true),
    targetParticipant: SafeRecipientSchema.optional(),
    keep: z.boolean().default(true)
  }),
  z.object({
    kind: z.literal('send.carousel'),
    featureId: z.literal('RICH-CAROUSEL').default('RICH-CAROUSEL'),
    to: SafeRecipientSchema,
    bodyText: z.string().min(1).max(512),
    cardImageBase64: z.string().min(4).max(200_000).optional(),
    cards: z
      .array(
        z.object({
          headerTitle: z.string().max(64).optional(),
          body: z.string().min(1).max(256),
          footer: z.string().max(64).optional(),
          buttons: z.array(SafeNativeFlowButtonSchema).min(1).max(3)
        })
      )
      .min(1)
      .max(4),
    fallbackAllowed: z.boolean().default(false)
  }),
  z.object({
    kind: z.literal('send.ai_rich'),
    featureId: z.literal('RICH-AI-RICH-RESPONSE').default('RICH-AI-RICH-RESPONSE'),
    to: SafeRecipientSchema,
    title: z.string().min(1).max(128),
    codeLanguage: z.string().min(1).max(32),
    code: z.string().min(1).max(512),
    tableRows: z
      .array(
        z.object({
          heading: z.boolean().optional(),
          cells: z.array(z.string().max(64)).min(1).max(4)
        })
      )
      .min(1)
      .max(5),
    fallbackAllowed: z.boolean().default(false)
  }),
  z.object({
    kind: z.literal('send.order'),
    featureId: z.literal('BIZ-PAYMENT-ORDER-DISPLAY').default('BIZ-PAYMENT-ORDER-DISPLAY'),
    to: SafeRecipientSchema,
    orderId: z.string().min(1).max(64),
    orderTitle: z.string().min(1).max(128),
    itemCount: z.number().int().min(1).max(20),
    totalAmount1000: z.number().int().min(0).optional(),
    totalCurrencyCode: z.string().max(8).optional(),
    fallbackAllowed: z.boolean().default(false)
  }),
  z.object({
    kind: z.literal('send.pin_in_chat'),
    featureId: z.literal('MSG-CORE-SEND-RECV').default('MSG-CORE-SEND-RECV'),
    to: SafeRecipientSchema,
    targetMessageId: z.string().min(1).max(128),
    targetFromMe: z.boolean().default(true),
    targetParticipant: SafeRecipientSchema.optional(),
    pin: z.boolean().default(true),
    durationSeconds: z.union([z.literal(86400), z.literal(604800), z.literal(2592000)]).default(86400)
  }),
  z.object({
    kind: z.literal('send.rich_card'),
    featureId: z.literal('MSG-CORE-SEND-RECV').default('MSG-CORE-SEND-RECV'),
    to: SafeRecipientSchema,
    text: z.string().min(1).max(2048),
    mentions: z.array(SafeRecipientSchema).max(10).optional(),
    title: z.string().min(1).max(128),
    body: z.string().max(256).optional(),
    sourceUrl: z.string().url().optional(),
    isForwarded: z.boolean().default(false)
  }),
  z.object({
    kind: z.literal('send.voice_note'),
    featureId: z.literal('MED-AUDIO-NORM-WAVEFORM').default('MED-AUDIO-NORM-WAVEFORM'),
    to: SafeRecipientSchema,
    dataBase64: z.string().min(4).max(700_000),
    seconds: z.number().int().min(1).max(60).default(2)
  }),
  z.object({
    kind: z.literal('send.sticker'),
    featureId: z.literal('MED-STICKER-WEBP').default('MED-STICKER-WEBP'),
    to: SafeRecipientSchema,
    dataBase64: z.string().min(4).max(1_400_000),
    isAnimated: z.boolean().default(false)
  }),
  z.object({
    kind: z.literal('send.view_once'),
    featureId: z.literal('MED-VIEW-ONCE').default('MED-VIEW-ONCE'),
    to: SafeRecipientSchema,
    mediaKind: z.enum(['image', 'audio']).default('image'),
    mimeType: z.string().min(3).max(64).default('image/png'),
    dataBase64: z.string().min(4).max(700_000),
    caption: z.string().max(512).optional()
  }),
  z.object({
    kind: z.literal('send.album'),
    featureId: z.literal('RICH-ALBUM-CONTAINER').default('RICH-ALBUM-CONTAINER'),
    to: SafeRecipientSchema,
    items: z
      .array(
        z.object({
          mediaKind: z.enum(['image', 'video']).default('image'),
          mimeType: z.string().min(3).max(64).default('image/png'),
          dataBase64: z.string().min(4).max(300_000),
          caption: z.string().max(512).optional()
        })
      )
      .min(2)
      .max(5)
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
