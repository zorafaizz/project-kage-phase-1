import crypto from 'node:crypto';
import {
  IdentityResolver,
  buildNativeFlowButtonsMessage,
  buildPollCreationMessage,
  createDefaultFeatureRegistry,
  normalizeIdentityJid,
  proto,
  redactJidForLog,
  type FeatureRegistry
} from 'zobaileys';
import {
  ValidatedOperationSchema,
  type BuildIdentity,
  type CapabilityResult,
  type NormalizedEvent,
  type OperationContext,
  type OperationResult,
  type RuntimeAdapter,
  type ValidatedOperation
} from '../core/contracts.js';
import { KageError } from '../core/errors.js';

export interface MockDispatchRecord {
  readonly runId: string;
  readonly caseId: string;
  readonly featureId: string;
  readonly messageId: string;
  readonly wireBytes: number;
  readonly toRedacted: string;
}

/**
 * Offline adapter integrating genuine ZoBaileys builders, FeatureRegistry,
 * IdentityResolver, and WAProto round-trip encoding without external network calls.
 */
export class MockZoBaileysAdapter implements RuntimeAdapter {
  public readonly build: BuildIdentity;
  private readonly registry: FeatureRegistry;
  private readonly identityResolver: IdentityResolver;
  private readonly subscribers = new Set<(event: NormalizedEvent) => void>();
  private readonly dispatched: MockDispatchRecord[] = [];
  private connected = false;

  constructor(options: {
    sessionId: string;
    build?: BuildIdentity;
    enabledExperimentalFeatures?: readonly string[];
  }) {
    this.build = options.build ?? {
      engine: 'zobaileys-mock',
      commit: 'fef7fa628afd156111dfc9e6b73ea64e4c031dc8',
      digest: '475bc3df4320b330fb0470fd326e8cf6bd1487ab5a7724a82b3a0c50d7a8a8a4',
      version: '0.0.0-dev.0'
    };
    this.registry = createDefaultFeatureRegistry({
      enabledExperimentalFeatures: options.enabledExperimentalFeatures ?? ['RICH-NATIVE-FLOW-BUTTONS']
    });
    this.identityResolver = new IdentityResolver(options.sessionId);
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public getDispatchedRecords(): readonly MockDispatchRecord[] {
    return [...this.dispatched];
  }

  public registerIdentityMapping(pnJid: string, lidJid: string): void {
    this.identityResolver.registerMapping(pnJid, lidJid);
  }

  public resolveIdentityKind(rawJid: string) {
    return normalizeIdentityJid(rawJid);
  }

  public async start(ctx: OperationContext): Promise<void> {
    if (ctx.signal.aborted) {
      throw new KageError('Aborted before adapter start', 'ERR_COMMAND_TIMEOUT');
    }
    this.connected = true;
  }

  public async stop(_ctx: OperationContext): Promise<void> {
    this.connected = false;
  }

  public async capabilities(): Promise<CapabilityResult[]> {
    return this.registry.list().map((desc) => ({
      featureId: desc.id,
      availability:
        desc.stability === 'disabled'
          ? 'unsupported'
          : this.registry.isEnabled(desc.id)
            ? 'supported'
            : 'unsupported',
      reason: desc.protocolState
    }));
  }

  public subscribe(handler: (event: NormalizedEvent) => void): () => void {
    this.subscribers.add(handler);
    return () => {
      this.subscribers.delete(handler);
    };
  }

  private emit(event: NormalizedEvent): void {
    for (const handler of this.subscribers) {
      try {
        handler(event);
      } catch {
        // Isolate subscriber errors at adapter boundary
      }
    }
  }

  public injectSyntheticInbound(params: {
    sessionId: string;
    chatJid: string;
    senderJid: string;
    text: string;
    fromMe?: boolean;
    messageId?: string;
    correlationId?: string;
  }): NormalizedEvent {
    const normalizedChat = normalizeIdentityJid(params.chatJid);
    const normalizedSender = normalizeIdentityJid(params.senderJid);
    const event: NormalizedEvent = {
      eventId: `in:${params.messageId ?? crypto.randomUUID()}`,
      correlationId: params.correlationId ?? `corr-${crypto.randomUUID()}`,
      kind: 'message.received',
      timestampMs: Date.now(),
      sessionId: params.sessionId,
      chatJidRedacted: redactJidForLog(normalizedChat.normalized),
      senderJidRedacted: redactJidForLog(normalizedSender.normalized),
      chatRawJid: normalizedChat.normalized,
      senderRawJid: normalizedSender.normalized,
      messageId: params.messageId ?? `mock-msg-${crypto.randomUUID()}`,
      fromMe: params.fromMe ?? false,
      isEcho: params.fromMe ?? false,
      commandText: params.text,
      metadata: {
        chatKind: normalizedChat.kind,
        senderKind: normalizedSender.kind,
        offlineMock: true
      }
    };
    this.emit(event);
    return event;
  }

  public async perform(request: ValidatedOperation, ctx: OperationContext): Promise<OperationResult> {
    const startMs = Date.now();
    const check = ValidatedOperationSchema.safeParse(request);
    if (!check.success) {
      return {
        status: 'rejected-before-dispatch',
        featureId: 'UNKNOWN',
        latencyMs: Date.now() - startMs,
        reasonCode: 'ERR_VALIDATION_REJECTED',
        errorMessage: check.error.message,
        evidence: { validated: false }
      };
    }

    if (!this.connected) {
      return {
        status: 'rejected-before-dispatch',
        featureId: request.featureId,
        latencyMs: Date.now() - startMs,
        reasonCode: 'ERR_LIFECYCLE_INVALID',
        errorMessage: 'Adapter is not connected',
        evidence: { connected: false }
      };
    }

    if (ctx.signal.aborted) {
      return {
        status: 'rejected-before-dispatch',
        featureId: request.featureId,
        latencyMs: Date.now() - startMs,
        reasonCode: 'ERR_COMMAND_TIMEOUT',
        errorMessage: 'Operation aborted before dispatch',
        evidence: { aborted: true }
      };
    }

    const msgId = `zbm-${crypto.randomUUID()}`;
    let wireBytes = 0;

    if (request.kind === 'health.ping') {
      return {
        status: 'accepted',
        featureId: request.featureId,
        latencyMs: Date.now() - startMs,
        evidence: { engine: this.build.engine, digest: this.build.digest }
      };
    }

    normalizeIdentityJid(request.to);

    if (request.kind === 'send.text') {
      const encoded = proto.Message.encode({ conversation: request.text }).finish();
      wireBytes = encoded.byteLength;
    } else if (request.kind === 'send.native_flow') {
      const built = buildNativeFlowButtonsMessage(
        {
          body: request.bodyText,
          buttons: request.buttons.map((b) => ({ type: 'reply', id: b.id, displayText: b.displayText }))
        },
        { registry: this.registry, fallback: 'none' }
      );
      wireBytes = built.encodedByteLength;
    } else if (request.kind === 'send.poll') {
      const built = buildPollCreationMessage(
        {
          name: request.name,
          options: request.options,
          selectableOptionsCount: request.selectableCount
        },
        { registry: this.registry, fallback: 'none' }
      );
      wireBytes = built.encodedByteLength;
    } else if (request.kind === 'send.reaction') {
      const encoded = proto.Message.encode({
        reactionMessage: {
          key: { id: request.targetMessageId, remoteJid: request.to },
          text: request.emoji
        }
      }).finish();
      wireBytes = encoded.byteLength;
    } else if (request.kind === 'send.media') {
      const rawBuf = Buffer.from(request.dataBase64, 'base64');
      wireBytes = rawBuf.byteLength;
    }

    const redactedTarget = redactJidForLog(request.to);
    this.dispatched.push({
      runId: ctx.runId,
      caseId: ctx.caseId,
      featureId: request.featureId,
      messageId: msgId,
      wireBytes,
      toRedacted: redactedTarget
    });

    this.emit({
      eventId: `sent:${msgId}`,
      correlationId: ctx.runId,
      kind: 'message.sent',
      timestampMs: Date.now(),
      sessionId: this.identityResolver.sessionId,
      chatJidRedacted: redactedTarget,
      messageId: msgId,
      fromMe: true,
      ackStatus: 'server_ack',
      metadata: { featureId: request.featureId, wireBytes, offlineMock: true }
    });

    return {
      status: 'delivered',
      featureId: request.featureId,
      messageId: msgId,
      latencyMs: Date.now() - startMs,
      evidence: { wireBytes, mockDelivered: true, targetRedacted: redactedTarget }
    };
  }
}
