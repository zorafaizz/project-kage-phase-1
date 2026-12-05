import crypto from 'node:crypto';
import type { EventEmitter } from 'node:events';
import {
  AtomicFileAuthAdapter,
  DisconnectReason,
  IdentityResolver,
  buildAIRichResponseMessage,
  buildCarouselMessage,
  buildEventMessage,
  buildKeepInChatMessage,
  buildNativeFlowButtonsMessage,
  buildOrderDisplayMessage,
  buildPollCreationMessage,
  createDefaultFeatureRegistry,
  normalizeIdentityJid,
  redactJidForLog,
  toBaileysAuthState,
  type AuthStorageAdapter,
  type AuthenticationState,
  type ConnectionState,
  type FeatureRegistry,
  type UserFacingSocketConfig,
  type WAMessage,
  type WAMessageKey,
  type WAMessageUpdate
} from 'zobaileys';
import * as defaultZoBaileys from 'zobaileys';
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
import type { KageLifecycleController } from '../core/lifecycle.js';

export interface SocketLike {
  ev: {
    on(event: string, listener: (...args: any[]) => void): void;
    off?(event: string, listener: (...args: any[]) => void): void;
    removeListener?(event: string, listener: (...args: any[]) => void): void;
  };
  user?: { id?: string; lid?: string; name?: string };
  sendMessage(jid: string, content: Record<string, unknown>, options?: Record<string, unknown>): Promise<WAMessage | undefined>;
  requestPairingCode?(phoneNumber: string, customPairingCode?: string): Promise<string>;
  groupCreate?(
    subject: string,
    participants: string[]
  ): Promise<{ id: string; subject?: string; participants?: Array<{ id: string }> }>;
  groupFetchAllParticipating?(): Promise<
    Record<string, { id: string; subject?: string; participants?: Array<{ id: string }> }>
  >;
  groupMetadata?(jid: string): Promise<{
    id: string;
    subject?: string;
    size?: number;
    participants?: Array<{ id: string; admin?: string | null }>;
  }>;
  sendPresenceUpdate?(type: string, toJid?: string): Promise<void>;
  readMessages?(keys: WAMessageKey[]): Promise<void>;
  relayMessage?(jid: string, message: Record<string, unknown>, opts?: Record<string, unknown>): Promise<string>;
  waUploadToServer?: (...args: any[]) => Promise<Record<string, unknown>>;
  end(error?: Error): void;
  logout?(): Promise<void>;
}

export interface BaileysEngineModule {
  makeWASocket?: (config: Partial<UserFacingSocketConfig>) => SocketLike;
  default?: (config: Partial<UserFacingSocketConfig>) => SocketLike;
  useMultiFileAuthState?: (folder: string) => Promise<{ state: AuthenticationState; saveCreds: () => Promise<void> }>;
  fetchLatestWaWebVersion?: (options?: Record<string, unknown>) => Promise<{
    version: [number, number, number];
    isLatest: boolean;
    error?: unknown;
  }>;
  proto?: {
    Message?: {
      encode(m: Record<string, unknown>): { finish(): Uint8Array };
      decode(b: Uint8Array): Record<string, unknown>;
    };
  };
  generateWAMessageFromContent?: (
    jid: string,
    message: Record<string, unknown>,
    options?: Record<string, unknown>
  ) => { key?: WAMessageKey; message?: Record<string, unknown> };
  AtomicFileAuthAdapter?: typeof AtomicFileAuthAdapter;
  toBaileysAuthState?: typeof toBaileysAuthState;
  DisconnectReason?: Record<string, number>;
  createDefaultFeatureRegistry?: (opts?: Record<string, unknown>) => FeatureRegistry;
  buildNativeFlowButtonsMessage?: typeof buildNativeFlowButtonsMessage;
  buildPollCreationMessage?: typeof buildPollCreationMessage;
  buildCarouselMessage?: typeof buildCarouselMessage;
  buildAIRichResponseMessage?: typeof buildAIRichResponseMessage;
  buildEventMessage?: typeof buildEventMessage;
  buildKeepInChatMessage?: typeof buildKeepInChatMessage;
  buildOrderDisplayMessage?: typeof buildOrderDisplayMessage;
  buildPinInChatMessage?: (
    input: {
      messageKey: WAMessageKey;
      pin: boolean;
      durationSeconds?: 86400 | 604800 | 2592000;
      senderTimestampMs?: number;
    },
    policy?: Record<string, unknown>
  ) => {
    featureId: string;
    message: Record<string, unknown>;
    usedFallback: boolean;
    additionalNodes?: unknown[];
    encodedByteLength: number;
  };
  buildFormattedRichTextMessage?: (input: {
    text: string;
    mentions?: readonly string[];
    quoteKey?: WAMessageKey;
    quotedText?: string;
    isForwarded?: boolean;
    forwardingScore?: number;
    adReply?: {
      title: string;
      body?: string;
      sourceUrl?: string;
      renderLargerThumbnail?: boolean;
    };
  }) => {
    featureId: string;
    message: Record<string, unknown>;
    usedFallback: boolean;
    additionalNodes?: unknown[];
    encodedByteLength: number;
  };
  prepareWAMessageMedia?: (
    media: Record<string, unknown>,
    options: { upload: (...args: any[]) => Promise<Record<string, unknown>> }
  ) => Promise<Record<string, unknown>>;
  buildStickerPayload?: (buf: Buffer, opts?: { isAnimated?: boolean }) => Record<string, unknown>;
  buildViewOnceMediaPayload?: (input: Record<string, unknown>) => Record<string, unknown>;
  sendMediaAlbum?: (
    sock: SocketLike,
    jid: string,
    items: ReadonlyArray<Record<string, unknown>>
  ) => Promise<{
    parentKey: WAMessageKey;
    childMessageIds: string[];
    expectedImageCount: number;
    expectedVideoCount: number;
  }>;
  buildVoiceNotePayload?: (
    audioBuffer: Uint8Array,
    options?: { mimetype?: string; seconds?: number; bars?: number }
  ) => { audio: Buffer; mimetype: string; ptt: true; waveform: Uint8Array; seconds: number };
  parseInteractiveResponse?: (
    message: Record<string, unknown> | null | undefined
  ) => { kind: string; selectedId: string; displayText?: string; flowName?: string } | null;
}

export interface RealZoBaileysAdapterOptions {
  sessionId: string;
  authDir: string;
  build: BuildIdentity;
  lifecycle?: KageLifecycleController;
  engineModule?: BaileysEngineModule;
  socketFactory?: (config: Partial<UserFacingSocketConfig>) => SocketLike;
  authAdapter?: AuthStorageAdapter;
  useUpstreamMultiFileAuth?: boolean;
  waVersion?: [number, number, number];
  resolveLatestWaVersion?: boolean;
  connectTimeoutMs?: number;
  sendTimeoutMs?: number;
  maxRestartRequiredAttempts?: number;
  enabledExperimentalFeatures?: readonly string[];
}

interface PendingReceiptWaiter {
  resolve: (status: 'delivered' | 'server_ack') => void;
}

interface ConnectionWaiter {
  promise: Promise<void>;
  settled: boolean;
  resolve: () => void;
  reject: (err: Error) => void;
}

export function normalizeCustomPairingCode(rawCode: string): string {
  const cleaned = rawCode.replace(/[\s-]+/g, '').toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(cleaned)) {
    throw new KageError('Custom pairing code must normalize to exactly 8 alphanumeric characters', 'ERR_VALIDATION_REJECTED');
  }
  return cleaned;
}

/**
 * Genuine WhatsApp engine adapter integrating makeWASocket / auth state / real event streams / pairing
 * with zero implicit fallback to MockZoBaileysAdapter and full DisconnectReason.restartRequired (515) handling.
 */
export class RealZoBaileysAdapter implements RuntimeAdapter {
  public readonly build: BuildIdentity;
  private readonly sessionId: string;
  private readonly authDir: string;
  private readonly engine: BaileysEngineModule;
  private readonly socketFactory: (config: Partial<UserFacingSocketConfig>) => SocketLike;
  private readonly authAdapter?: AuthStorageAdapter;
  private readonly useUpstreamMultiFileAuth: boolean;
  private readonly lifecycle?: KageLifecycleController;
  private readonly registry?: FeatureRegistry;
  private readonly identityResolver: IdentityResolver;
  private readonly connectTimeoutMs: number;
  private readonly sendTimeoutMs: number;
  private readonly maxRestartRequiredAttempts: number;
  private readonly subscribers = new Set<(event: NormalizedEvent) => void>();
  private readonly qrListeners = new Set<(qr: string) => void>();
  private readonly rawMessageListeners = new Set<(msg: WAMessage, upsertType: string) => void>();
  private readonly sentMessageTracker = new Map<string, PendingReceiptWaiter>();

  private activeSocket: SocketLike | null = null;
  private activeGeneration = 0;
  private attachedListeners: Array<{ event: string; fn: (...args: any[]) => void }> = [];
  private credsWriteChain: Promise<void> = Promise.resolve();
  private credsErrorCount = 0;
  private lastCredsError: string | undefined;
  private saveCredsFn: (() => Promise<void>) | null = null;
  private connected = false;
  private intentionalStop = false;
  private restartRequiredCount = 0;
  private restartInFlight = false;
  private connectWaiter: ConnectionWaiter | null = null;
  private lastConnectError: Error | null = null;
  private activeConnectCtx: OperationContext | null = null;
  private readonly resolveLatestWaVersion: boolean;
  private resolvedWaVersion?: [number, number, number];

  constructor(options: RealZoBaileysAdapterOptions) {
    this.sessionId = options.sessionId;
    this.authDir = options.authDir;
    this.build = options.build;
    this.lifecycle = options.lifecycle;
    this.engine = options.engineModule ?? (defaultZoBaileys as unknown as BaileysEngineModule);
    const resolvedSocketFn = options.socketFactory ?? this.engine.makeWASocket ?? this.engine.default;
    if (typeof resolvedSocketFn !== 'function') {
      throw new KageError('Selected engine module does not export makeWASocket/default function', 'ERR_CONFIG_INVALID');
    }
    this.socketFactory = resolvedSocketFn;
    this.useUpstreamMultiFileAuth = options.useUpstreamMultiFileAuth ?? false;
    this.resolveLatestWaVersion = options.resolveLatestWaVersion ?? false;
    this.resolvedWaVersion = options.waVersion;

    const AdapterCtor = this.engine.AtomicFileAuthAdapter ?? AtomicFileAuthAdapter;
    this.authAdapter =
      options.authAdapter ?? (this.useUpstreamMultiFileAuth ? undefined : new AdapterCtor(options.authDir));
    this.connectTimeoutMs = options.connectTimeoutMs ?? 45_000;
    this.sendTimeoutMs = options.sendTimeoutMs ?? 15_000;
    this.maxRestartRequiredAttempts = options.maxRestartRequiredAttempts ?? 3;
    this.identityResolver = new IdentityResolver(options.sessionId);

    if (typeof this.engine.createDefaultFeatureRegistry === 'function') {
      this.registry = this.engine.createDefaultFeatureRegistry({
        enabledExperimentalFeatures: options.enabledExperimentalFeatures ?? []
      });
    } else if (this.build.engine !== 'upstream') {
      this.registry = createDefaultFeatureRegistry({
        enabledExperimentalFeatures: options.enabledExperimentalFeatures ?? []
      });
    }
  }

  public getCredsHealth(): { credsErrorCount: number; lastCredsError?: string } {
    return { credsErrorCount: this.credsErrorCount, lastCredsError: this.lastCredsError };
  }

  public getAttachedListenerCount(): number {
    return this.attachedListeners.length;
  }

  public getActiveGeneration(): number {
    return this.activeGeneration;
  }

  public getRestartRequiredCount(): number {
    return this.restartRequiredCount;
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public subscribe(handler: (event: NormalizedEvent) => void): () => void {
    this.subscribers.add(handler);
    return () => {
      this.subscribers.delete(handler);
    };
  }

  public onQr(handler: (qr: string) => void): () => void {
    this.qrListeners.add(handler);
    return () => {
      this.qrListeners.delete(handler);
    };
  }

  public onRawMessage(handler: (msg: WAMessage, upsertType: string) => void): () => void {
    this.rawMessageListeners.add(handler);
    return () => {
      this.rawMessageListeners.delete(handler);
    };
  }

  public getSelfIdentity(): { jid: string | null; lid: string | null } {
    const normalizeUserJid = (raw?: string): string | null => {
      if (!raw || typeof raw !== 'string') return null;
      const atIdx = raw.indexOf('@');
      if (atIdx <= 0) return null;
      const local = raw.slice(0, atIdx).split(':')[0] ?? '';
      const domain = raw.slice(atIdx + 1);
      if (!local || !domain) return null;
      return `${local}@${domain}`;
    };
    return {
      jid: normalizeUserJid(this.activeSocket?.user?.id),
      lid: normalizeUserJid(this.activeSocket?.user?.lid)
    };
  }

  public async listParticipatingGroups(): Promise<
    Array<{ id: string; subject: string; participantCount: number; participantJids: string[] }>
  > {
    if (!this.connected || !this.activeSocket || typeof this.activeSocket.groupFetchAllParticipating !== 'function') {
      throw new KageError('Active socket does not support groupFetchAllParticipating', 'ERR_LIFECYCLE_INVALID');
    }
    const raw = await this.activeSocket.groupFetchAllParticipating();
    return Object.values(raw ?? {}).map((g) => {
      const participants = Array.isArray(g.participants) ? g.participants.map((p) => p.id).filter(Boolean) : [];
      return {
        id: g.id,
        subject: g.subject ?? '(untitled group)',
        participantCount: participants.length,
        participantJids: participants
      };
    });
  }

  public async createTestGroup(
    subject: string,
    participantJids: string[]
  ): Promise<{ id: string; subject: string; participantCount: number }> {
    if (!this.connected || !this.activeSocket || typeof this.activeSocket.groupCreate !== 'function') {
      throw new KageError('Active socket does not support groupCreate', 'ERR_LIFECYCLE_INVALID');
    }
    const created = await this.activeSocket.groupCreate(subject, participantJids);
    if (!created?.id) {
      throw new KageError('groupCreate returned empty group ID', 'ERR_VALIDATION_REJECTED');
    }
    return {
      id: created.id,
      subject: created.subject ?? subject,
      participantCount: Array.isArray(created.participants) ? created.participants.length : participantJids.length
    };
  }

  public async markRead(key: WAMessageKey): Promise<void> {
    if (!this.connected || !this.activeSocket || typeof this.activeSocket.readMessages !== 'function') {
      return;
    }
    await this.activeSocket.readMessages([key]);
  }

  public async sendPresence(type: 'composing' | 'paused' | 'available', toJid: string): Promise<void> {
    if (!this.connected || !this.activeSocket || typeof this.activeSocket.sendPresenceUpdate !== 'function') {
      return;
    }
    await this.activeSocket.sendPresenceUpdate(type, toJid);
  }

  public async flushPendingCredsWrites(): Promise<void> {
    await this.credsWriteChain;
    if (this.credsErrorCount > 0) {
      throw new KageError(
        `Credential persistence failed prior to completion: ${this.lastCredsError ?? 'unknown'}`,
        'ERR_STORAGE_TX'
      );
    }
  }

  private emit(event: NormalizedEvent): void {
    for (const handler of this.subscribers) {
      try {
        handler(event);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  private detachListeners(sock: SocketLike | null): void {
    if (!sock) return;
    for (const { event, fn } of this.attachedListeners) {
      if (typeof sock.ev.off === 'function') {
        sock.ev.off(event, fn);
      } else if (typeof sock.ev.removeListener === 'function') {
        sock.ev.removeListener(event, fn);
      } else if (typeof (sock.ev as unknown as EventEmitter).removeListener === 'function') {
        (sock.ev as unknown as EventEmitter).removeListener(event, fn);
      }
    }
    this.attachedListeners = [];
  }

  private attachListener(sock: SocketLike, event: string, fn: (...args: any[]) => void): void {
    sock.ev.on(event, fn);
    this.attachedListeners.push({ event, fn });
  }

  private async resolveAuthState(): Promise<{ state: AuthenticationState; saveCreds: () => Promise<void> }> {
    if (this.useUpstreamMultiFileAuth) {
      if (typeof this.engine.useMultiFileAuthState !== 'function') {
        throw new KageError('Upstream engine missing useMultiFileAuthState', 'ERR_CONFIG_INVALID');
      }
      return this.engine.useMultiFileAuthState(this.authDir);
    }

    if (!this.authAdapter) {
      throw new KageError('No authAdapter configured for RealZoBaileysAdapter', 'ERR_CONFIG_INVALID');
    }
    const toStateFn = this.engine.toBaileysAuthState ?? toBaileysAuthState;
    return toStateFn(this.authAdapter);
  }

  private async resolveWaVersion(): Promise<[number, number, number] | undefined> {
    if (this.resolvedWaVersion) {
      return this.resolvedWaVersion;
    }
    if (!this.resolveLatestWaVersion) {
      return undefined;
    }
    const fetchFn = this.engine.fetchLatestWaWebVersion;
    if (typeof fetchFn !== 'function') {
      return undefined;
    }
    try {
      const res = await fetchFn();
      if (
        Array.isArray(res?.version) &&
        res.version.length === 3 &&
        res.version.every((n) => typeof n === 'number' && Number.isFinite(n))
      ) {
        const tuple: [number, number, number] = [res.version[0], res.version[1], res.version[2]];
        if (res.isLatest !== false) {
          this.resolvedWaVersion = tuple;
        }
        return tuple;
      }
    } catch {
      // Fall back cleanly to engine default version if live WA Web version lookup fails
    }
    return undefined;
  }

  private ensureConnectWaiter(): ConnectionWaiter {
    if (this.connectWaiter && !this.connectWaiter.settled) {
      return this.connectWaiter;
    }
    let resolveFn!: () => void;
    let rejectFn!: (err: Error) => void;
    const promise = new Promise<void>((res, rej) => {
      resolveFn = res;
      rejectFn = rej;
    });
    // Attach no-op rejection observer immediately so Node.js never raises UnhandledPromiseRejection
    // before waitForConnected() is awaited (e.g. during async pairing prompt).
    promise.catch(() => {});

    const waiter: ConnectionWaiter = {
      promise,
      settled: false,
      resolve: () => {
        if (waiter.settled) return;
        waiter.settled = true;
        resolveFn();
      },
      reject: (err: Error) => {
        if (waiter.settled) return;
        waiter.settled = true;
        rejectFn(err);
      }
    };
    this.connectWaiter = waiter;
    return waiter;
  }

  private settleWaiterError(err: Error): void {
    this.lastConnectError = err;
    const waiter = this.connectWaiter;
    this.connectWaiter = null;
    waiter?.reject(err);
  }

  private settleWaiterSuccess(): void {
    this.lastConnectError = null;
    const waiter = this.connectWaiter;
    this.connectWaiter = null;
    waiter?.resolve();
  }

  private async handleRestartRequired(oldGen: number, oldSock: SocketLike, ctx: OperationContext): Promise<void> {
    if (oldGen !== this.activeGeneration || this.intentionalStop || ctx.signal.aborted) {
      return;
    }
    if (this.restartInFlight) {
      return;
    }

    this.restartRequiredCount += 1;
    if (this.restartRequiredCount > this.maxRestartRequiredAttempts) {
      this.lifecycle?.setState('FAILED');
      this.settleWaiterError(
        new KageError(
          `Exceeded max DisconnectReason.restartRequired (515) attempts (${this.maxRestartRequiredAttempts})`,
          'ERR_LIFECYCLE_INVALID'
        )
      );
      return;
    }

    this.restartInFlight = true;
    try {
      this.lifecycle?.setState('RECONNECTING');
      this.emit({
        eventId: `restart-515:${oldGen}:${Date.now()}`,
        correlationId: ctx.runId,
        generationId: oldGen,
        kind: 'lifecycle.changed',
        timestampMs: Date.now(),
        sessionId: this.sessionId,
        metadata: {
          state: 'RECONNECTING',
          reason: 'restartRequired-515',
          attempt: this.restartRequiredCount
        }
      });

      // Ensure pending async creds.update writes finish cleanly before loading replacement socket auth state
      await this.flushPendingCredsWrites();

      if (oldGen !== this.activeGeneration || this.intentionalStop || ctx.signal.aborted) {
        return;
      }

      // Cleanly tear down old socket & its listeners before creating replacement
      this.detachListeners(oldSock);
      if (this.activeSocket === oldSock) {
        this.activeSocket = null;
      }
      try {
        oldSock.end(undefined);
      } catch {
        // Old socket already closed
      }

      await this.openSocketGeneration(ctx);
    } catch (err) {
      const kErr = KageError.fromUnknown(err, 'ERR_LIFECYCLE_INVALID');
      this.lifecycle?.markDegraded();
      this.settleWaiterError(kErr);
    } finally {
      this.restartInFlight = false;
    }
  }

  private async openSocketGeneration(ctx: OperationContext): Promise<void> {
    if (this.intentionalStop || ctx.signal.aborted) {
      throw new KageError('Socket connect aborted before socket creation', 'ERR_COMMAND_TIMEOUT');
    }

    this.activeGeneration += 1;
    const gen = this.activeGeneration;
    this.detachListeners(this.activeSocket);

    const { state, saveCreds } = await this.resolveAuthState();
    this.saveCredsFn = saveCreds;
    const waVersion = await this.resolveWaVersion();

    const silentLogger = {
      level: 'silent',
      trace: () => {},
      debug: () => {},
      info: () => {},
      warn: () => {},
      error: () => {},
      fatal: () => {},
      child: () => silentLogger
    };

    const sock = this.socketFactory({
      auth: state,
      printQRInTerminal: false,
      logger: silentLogger as unknown as UserFacingSocketConfig['logger'],
      connectTimeoutMs: this.connectTimeoutMs,
      ...(waVersion ? { version: waVersion } : {})
    });
    this.activeSocket = sock;

    const enqueueCredsSave = (update?: Partial<AuthenticationState['creds']>) => {
      if (update && typeof update === 'object') {
        Object.assign(state.creds, update);
      }
      const saveFn = this.saveCredsFn;
      this.credsWriteChain = this.credsWriteChain
        .then(async () => {
          await saveFn?.();
          if (gen === this.activeGeneration) {
            this.emit({
              eventId: `creds:${gen}:${Date.now()}`,
              correlationId: ctx.runId,
              generationId: gen,
              kind: 'creds.saved',
              timestampMs: Date.now(),
              sessionId: this.sessionId,
              metadata: { generation: gen }
            });
          }
        })
        .catch((err) => {
          this.credsErrorCount += 1;
          this.lastCredsError = err instanceof Error ? err.message : String(err);
          this.lifecycle?.markDegraded();
          this.emit({
            eventId: `creds-err:${gen}:${Date.now()}`,
            correlationId: ctx.runId,
            generationId: gen,
            kind: 'creds.error',
            timestampMs: Date.now(),
            sessionId: this.sessionId,
            metadata: { error: this.lastCredsError }
          });
        });
    };

    const onCredsUpdate = (update?: Partial<AuthenticationState['creds']>) => {
      if (gen !== this.activeGeneration) return;
      enqueueCredsSave(update);
    };

    const onConnectionUpdate = (update: Partial<ConnectionState>) => {
      if (gen !== this.activeGeneration) return;
      if (update.qr) {
        this.lifecycle?.markNeedsPairing();
        for (const cb of this.qrListeners) {
          try {
            cb(update.qr);
          } catch {
            // Isolate QR listener failure
          }
        }
        this.emit({
          eventId: `qr:${gen}:${Date.now()}`,
          correlationId: ctx.runId,
          generationId: gen,
          kind: 'pairing.qr',
          timestampMs: Date.now(),
          sessionId: this.sessionId,
          metadata: { hasQr: true }
        });
      }

      if (update.connection === 'open') {
        this.connected = true;
        this.restartRequiredCount = 0;
        this.lifecycle?.markConnected();
        this.lifecycle?.setState('CONNECTED');
        this.emit({
          eventId: `conn-open:${gen}:${Date.now()}`,
          correlationId: ctx.runId,
          generationId: gen,
          kind: 'lifecycle.changed',
          timestampMs: Date.now(),
          sessionId: this.sessionId,
          metadata: { state: 'CONNECTED', generation: gen }
        });
        this.settleWaiterSuccess();
        return;
      }

      if (update.connection === 'close') {
        this.connected = false;
        const statusCode = (update.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output
          ?.statusCode;
        const dr = this.engine.DisconnectReason ?? DisconnectReason;

        if (statusCode === dr.loggedOut) {
          this.lifecycle?.markLoggedOut();
          this.emit({
            eventId: `conn-logout:${gen}:${Date.now()}`,
            correlationId: ctx.runId,
            generationId: gen,
            kind: 'lifecycle.changed',
            timestampMs: Date.now(),
            sessionId: this.sessionId,
            metadata: { state: 'LOGGED_OUT', statusCode: statusCode ?? 401 }
          });
          this.settleWaiterError(
            new KageError('WhatsApp session logged out (401); manual re-pairing required', 'ERR_LIFECYCLE_INVALID')
          );
        } else if (statusCode === 403 || statusCode === 405) {
          this.lifecycle?.markLoggedOut();
          this.emit({
            eventId: `conn-restricted:${gen}:${Date.now()}`,
            correlationId: ctx.runId,
            generationId: gen,
            kind: 'lifecycle.changed',
            timestampMs: Date.now(),
            sessionId: this.sessionId,
            metadata: { state: 'FAILED', statusCode }
          });
          const err =
            statusCode === 405
              ? new KageError(
                  `WA client version/handshake rejected status=405 (waVersion=${
                    this.resolvedWaVersion ? this.resolvedWaVersion.join('.') : 'default'
                  })`,
                  'ERR_LIFECYCLE_INVALID'
                )
              : new KageError(`Restricted/auth disconnect status=${String(statusCode)}`, 'ERR_PERMISSION_DENIED');
          this.settleWaiterError(err);
        } else if (statusCode === dr.restartRequired && !this.intentionalStop) {
          void this.handleRestartRequired(gen, sock, ctx);
        } else if (!this.intentionalStop) {
          this.lifecycle?.markDegraded();
          this.emit({
            eventId: `conn-close:${gen}:${Date.now()}`,
            correlationId: ctx.runId,
            generationId: gen,
            kind: 'lifecycle.changed',
            timestampMs: Date.now(),
            sessionId: this.sessionId,
            metadata: { state: 'DEGRADED', statusCode: statusCode ?? 'unknown' }
          });
          this.settleWaiterError(
            new KageError(`Connection closed status=${String(statusCode ?? 'unknown')}`, 'ERR_LIFECYCLE_INVALID', {
              retryable: true
            })
          );
        }
      }
    };

    const onMessagesUpsert = (payload: { messages: WAMessage[]; type: string }) => {
      if (gen !== this.activeGeneration) return;
      for (const m of payload.messages ?? []) {
        for (const rawCb of this.rawMessageListeners) {
          try {
            rawCb(m, payload.type);
          } catch {
            // Isolate raw message listener failure
          }
        }
        const remoteJid = m.key?.remoteJid;
        const msgId = m.key?.id ?? `real-${crypto.randomUUID()}`;
        const text =
          m.message?.conversation ??
          m.message?.extendedTextMessage?.text ??
          m.message?.imageMessage?.caption ??
          undefined;
        this.emit({
          eventId: `upsert:${msgId}`,
          correlationId: ctx.runId,
          generationId: gen,
          kind: 'message.received',
          timestampMs: Date.now(),
          sessionId: this.sessionId,
          chatJidRedacted: remoteJid ? redactJidForLog(remoteJid) : undefined,
          chatRawJid: remoteJid ?? undefined,
          senderRawJid: (m.key?.participant ?? remoteJid) ?? undefined,
          senderJidRedacted: remoteJid ? redactJidForLog(m.key?.participant ?? remoteJid) : undefined,
          messageId: msgId,
          fromMe: Boolean(m.key?.fromMe),
          isEcho: Boolean(m.key?.fromMe),
          commandText: text,
          metadata: { upsertType: payload.type, generation: gen }
        });
      }
    };

    const onReceiptUpdate = (
      updates: Array<{ key: WAMessageKey; receipt?: { receiptTimestamp?: unknown; readTimestamp?: unknown } }>
    ) => {
      if (gen !== this.activeGeneration) return;
      for (const upd of updates ?? []) {
        const msgId = upd.key?.id;
        if (!msgId) continue;
        const isRead = Boolean(upd.receipt?.readTimestamp);
        const waiter = this.sentMessageTracker.get(msgId);
        if (waiter) {
          waiter.resolve('delivered');
          this.sentMessageTracker.delete(msgId);
        }
        this.emit({
          eventId: `rcpt:${msgId}:${isRead ? 'read' : 'deliv'}:${Date.now()}`,
          correlationId: ctx.runId,
          generationId: gen,
          kind: 'message.ack',
          timestampMs: Date.now(),
          sessionId: this.sessionId,
          chatJidRedacted: upd.key.remoteJid ? redactJidForLog(upd.key.remoteJid) : undefined,
          messageId: msgId,
          ackStatus: isRead ? 'read' : 'delivered',
          metadata: { generation: gen }
        });
      }
    };

    const onMessagesUpdate = (updates: WAMessageUpdate[]) => {
      if (gen !== this.activeGeneration) return;
      for (const upd of updates ?? []) {
        const msgId = upd.key?.id;
        if (!msgId) continue;
        const status = (upd.update as { status?: number } | undefined)?.status;
        if (typeof status === 'number' && status >= 2) {
          const ackStatus = status >= 4 ? 'read' : status === 3 ? 'delivered' : 'server_ack';
          this.emit({
            eventId: `msgupd:${msgId}:${status}`,
            correlationId: ctx.runId,
            generationId: gen,
            kind: 'message.ack',
            timestampMs: Date.now(),
            sessionId: this.sessionId,
            messageId: msgId,
            ackStatus,
            metadata: { waStatus: status, generation: gen }
          });
        }
      }
    };

    const onPresenceUpdate = (presence: { id?: string; presences?: Record<string, unknown> }) => {
      if (gen !== this.activeGeneration) return;
      const presencesCount = presence?.presences ? Object.keys(presence.presences).length : 0;
      this.emit({
        eventId: `pres:${presence?.id ?? 'unknown'}:${Date.now()}`,
        correlationId: ctx.runId,
        generationId: gen,
        kind: 'presence.updated',
        timestampMs: Date.now(),
        sessionId: this.sessionId,
        chatJidRedacted: presence?.id ? redactJidForLog(presence.id) : undefined,
        chatRawJid: presence?.id,
        metadata: { presencesCount, generation: gen }
      });
    };

    const onMessagesReaction = (
      reactions: Array<{ key?: WAMessageKey; reaction?: { key?: WAMessageKey; text?: string | null } }>
    ) => {
      if (gen !== this.activeGeneration) return;
      for (const item of reactions ?? []) {
        if (!item?.key?.id) continue;
        const syntheticMsg = {
          key: item.reaction?.key ?? item.key,
          message: {
            reactionMessage: {
              key: item.key,
              text: item.reaction?.text ?? ''
            }
          }
        } as unknown as WAMessage;
        for (const rawCb of this.rawMessageListeners) {
          try {
            rawCb(syntheticMsg, 'reaction');
          } catch {
            // Isolate raw message listener failure
          }
        }
      }
    };

    this.attachListener(sock, 'creds.update', onCredsUpdate);
    this.attachListener(sock, 'connection.update', onConnectionUpdate);
    this.attachListener(sock, 'messages.upsert', onMessagesUpsert);
    this.attachListener(sock, 'messages.reaction', onMessagesReaction);
    this.attachListener(sock, 'message-receipt.update', onReceiptUpdate);
    this.attachListener(sock, 'messages.update', onMessagesUpdate);
    this.attachListener(sock, 'presence.update', onPresenceUpdate);
  }

  public async waitForConnected(ctx: OperationContext): Promise<void> {
    if (this.connected) return;
    if (this.lastConnectError) {
      throw this.lastConnectError;
    }
    const waiter = this.ensureConnectWaiter();
    const budgetMs = Math.max(50, Math.min(ctx.deadlineMs, this.connectTimeoutMs));

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_res, rej) => {
      timer = setTimeout(() => {
        rej(new KageError(`Socket connect timed out after ${budgetMs}ms`, 'ERR_COMMAND_TIMEOUT'));
      }, budgetMs);
    });

    const abortPromise = new Promise<never>((_res, rej) => {
      if (ctx.signal.aborted) {
        rej(new KageError('Socket connect aborted by AbortSignal', 'ERR_COMMAND_TIMEOUT'));
        return;
      }
      ctx.signal.addEventListener(
        'abort',
        () => rej(new KageError('Socket connect aborted by AbortSignal', 'ERR_COMMAND_TIMEOUT')),
        { once: true }
      );
    });

    try {
      await Promise.race([waiter.promise, timeoutPromise, abortPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  public async connectSocket(ctx: OperationContext, options: { waitForOpen?: boolean } = {}): Promise<void> {
    this.intentionalStop = false;
    this.restartRequiredCount = 0;
    this.restartInFlight = false;
    this.lastConnectError = null;
    this.activeConnectCtx = ctx;
    this.ensureConnectWaiter();
    await this.openSocketGeneration(ctx);

    if (options.waitForOpen ?? true) {
      await this.waitForConnected(ctx);
    }
  }

  public async start(ctx: OperationContext): Promise<void> {
    await this.connectSocket(ctx, { waitForOpen: true });
  }

  public async startForPairing(ctx: OperationContext): Promise<void> {
    await this.connectSocket(ctx, { waitForOpen: false });
  }

  public async requestPairingCode(phoneNumber: string, customPairingCode?: string): Promise<string> {
    if (!this.activeSocket || typeof this.activeSocket.requestPairingCode !== 'function') {
      throw new KageError('Active socket does not support requestPairingCode', 'ERR_LIFECYCLE_INVALID');
    }
    this.lifecycle?.markPairingInProgress();
    const normalizedCustom = customPairingCode ? normalizeCustomPairingCode(customPairingCode) : undefined;
    const code = await this.activeSocket.requestPairingCode(phoneNumber, normalizedCustom);
    // Ensure any synchronous/async creds.update emitted inside requestPairingCode is safely persisted
    await this.flushPendingCredsWrites().catch(() => {});
    return code;
  }

  public async stop(_ctx: OperationContext): Promise<void> {
    this.intentionalStop = true;
    this.activeGeneration += 1;
    this.connected = false;
    const sock = this.activeSocket;
    this.activeSocket = null;
    this.detachListeners(sock);
    sock?.end(undefined);
    await this.credsWriteChain.catch(() => {});
    this.settleWaiterError(new KageError('Adapter stopped cleanly', 'ERR_LIFECYCLE_INVALID'));
    void this.activeConnectCtx;
  }

  public async ownerLogout(_ctx: OperationContext): Promise<void> {
    this.intentionalStop = true;
    this.activeGeneration += 1;
    this.connected = false;
    const sock = this.activeSocket;
    this.activeSocket = null;
    this.detachListeners(sock);
    await sock?.logout?.();
    await this.credsWriteChain.catch(() => {});
    this.lifecycle?.markLoggedOut();
    this.settleWaiterError(new KageError('Owner executed logout', 'ERR_LIFECYCLE_INVALID'));
  }

  public async capabilities(): Promise<CapabilityResult[]> {
    if (!this.registry) {
      return [
        { featureId: 'TRN-WS-CORE', availability: 'supported', reason: 'upstream-core' },
        { featureId: 'MSG-TEXT-BASIC', availability: 'supported', reason: 'upstream-core' },
        { featureId: 'MSG-POLL-CREATION', availability: 'supported', reason: 'upstream-core' },
        { featureId: 'MSG-REACTION', availability: 'supported', reason: 'upstream-core' },
        { featureId: 'RICH-NATIVE-FLOW-BUTTONS', availability: 'unsupported', reason: 'absent-in-upstream' }
      ];
    }
    return this.registry.list().map((d) => ({
      featureId: d.id,
      availability:
        d.stability === 'disabled' ? 'unsupported' : this.registry!.isEnabled(d.id) ? 'supported' : 'unsupported',
      reason: d.protocolState
    }));
  }

  private toNativeFlowButtonSpec(b: {
    type?: 'reply' | 'url' | 'copy' | 'call' | 'location';
    id: string;
    displayText: string;
    url?: string;
    copyCode?: string;
    phoneNumber?: string;
  }) {
    if (b.type === 'url') {
      return { type: 'url' as const, displayText: b.displayText, url: b.url ?? 'https://kgwa.itsfaiz.my.id' };
    }
    if (b.type === 'copy') {
      return { type: 'copy' as const, displayText: b.displayText, copyCode: b.copyCode ?? b.id };
    }
    if (b.type === 'call') {
      return { type: 'call' as const, displayText: b.displayText, phoneNumber: b.phoneNumber ?? '+00000000000' };
    }
    if (b.type === 'location') {
      return { type: 'location' as const, displayText: b.displayText };
    }
    return { type: 'reply' as const, id: b.id, displayText: b.displayText };
  }

  private async relayBuiltEnvelope(params: {
    to: string;
    featureId: string;
    built: {
      message: Record<string, unknown>;
      usedFallback: boolean;
      encodedByteLength: number;
      additionalNodes?: unknown[];
    };
    fallbackText: string;
    targetRedacted: string;
    startMs: number;
    ctx: OperationContext;
  }): Promise<OperationResult | { payload: Record<string, unknown>; usedFallback: boolean }> {
    const { built } = params;
    if (built.usedFallback) {
      return {
        payload: { text: String((built.message as { conversation?: unknown }).conversation ?? params.fallbackText) },
        usedFallback: true
      };
    }
    if (
      typeof this.activeSocket?.relayMessage !== 'function' ||
      typeof this.engine.generateWAMessageFromContent !== 'function'
    ) {
      return {
        status: 'failed',
        stage: 'build',
        featureId: params.featureId,
        latencyMs: Date.now() - params.startMs,
        reasonCode: 'ERR_VALIDATION_REJECTED',
        errorMessage: 'Direct arbitrary proto relay disabled outside explicit relay support',
        evidence: { encodedBytes: built.encodedByteLength }
      };
    }

    const waMsg = this.engine.generateWAMessageFromContent(params.to, built.message, {
      userJid: this.getSelfIdentity().jid ?? params.to
    });
    const additionalNodesCount = Array.isArray(built.additionalNodes) ? built.additionalNodes.length : 0;
    const relayMsgId = await this.activeSocket.relayMessage(
      params.to,
      (waMsg.message ?? built.message) as Record<string, unknown>,
      {
        messageId: waMsg.key?.id,
        ...(additionalNodesCount > 0 ? { additionalNodes: built.additionalNodes } : {})
      }
    );
    const finalMsgId = waMsg.key?.id ?? relayMsgId;
    if (!finalMsgId) {
      return {
        status: 'ambiguous',
        stage: 'ambiguous',
        usedFallback: false,
        featureId: params.featureId,
        latencyMs: Date.now() - params.startMs,
        reasonCode: 'ERR_AMBIGUOUS_OUTCOME',
        evidence: {
          targetRedacted: params.targetRedacted,
          encodedBytes: built.encodedByteLength,
          relayedInteractive: true,
          additionalNodesCount
        }
      };
    }

    this.emit({
      eventId: `sent:${finalMsgId}`,
      correlationId: params.ctx.runId,
      generationId: this.activeGeneration,
      kind: 'message.sent',
      timestampMs: Date.now(),
      sessionId: this.sessionId,
      chatJidRedacted: params.targetRedacted,
      messageId: finalMsgId,
      fromMe: true,
      ackStatus: 'server_ack',
      metadata: {
        featureId: params.featureId,
        usedFallback: false,
        realSocket: true,
        relayedInteractive: true,
        additionalNodesCount
      }
    });
    return {
      status: 'accepted',
      stage: 'server_ack',
      usedFallback: false,
      featureId: params.featureId,
      messageId: finalMsgId,
      latencyMs: Date.now() - params.startMs,
      evidence: {
        targetRedacted: params.targetRedacted,
        usedFallback: false,
        encodedBytes: built.encodedByteLength,
        relayedInteractive: true,
        additionalNodesCount
      }
    };
  }

  private async handleBuilderOperation(
    op: Extract<
      ValidatedOperation,
      {
        kind:
          | 'send.native_flow'
          | 'send.carousel'
          | 'send.ai_rich'
          | 'send.event'
          | 'send.keep_in_chat'
          | 'send.order'
          | 'send.pin_in_chat'
          | 'send.rich_card';
      }
    >,
    targetRedacted: string,
    startMs: number,
    ctx: OperationContext
  ): Promise<OperationResult | { payload: Record<string, unknown>; usedFallback: boolean }> {
    const policyOpts = {
      registry: this.registry,
      fallback: (
        op.kind === 'send.event' || op.kind === 'send.keep_in_chat' || op.kind === 'send.pin_in_chat' || op.kind === 'send.rich_card'
          ? 'none'
          : op.fallbackAllowed
            ? 'text'
            : 'none'
      ) as 'none' | 'text'
    };
    const optInCheck = (featureId: string, fallbackAllowed: boolean, fallbackText: string, hasBuilder: boolean) => {
      if (hasBuilder && this.registry?.isEnabled(featureId)) return null;
      if (!fallbackAllowed) {
        return {
          status: 'rejected-before-dispatch' as const,
          stage: 'build' as const,
          featureId,
          latencyMs: Date.now() - startMs,
          reasonCode: 'ERR_EXPERIMENTAL_OPT_IN_REQUIRED',
          errorMessage: `Builder ${featureId} unsupported or not opted in; fallback disallowed`,
          evidence: { fallbackAllowed: false }
        };
      }
      return { payload: { text: fallbackText }, usedFallback: true };
    };

    if (op.kind === 'send.native_flow') {
      const fn = this.engine.buildNativeFlowButtonsMessage;
      const denyOrFallback = optInCheck(
        op.featureId,
        op.fallbackAllowed,
        `${op.bodyText}\n${op.buttons.map((b) => `[${b.displayText}]`).join(' ')}`,
        typeof fn === 'function'
      );
      if (denyOrFallback) return denyOrFallback;
      const built = fn!(
        {
          ...(op.headerTitle ? { headerTitle: op.headerTitle } : {}),
          body: op.bodyText,
          ...(op.footer ? { footer: op.footer } : {}),
          ...(op.buttons.length > 0 ? { buttons: op.buttons.map((b) => this.toNativeFlowButtonSpec(b)) } : {}),
          ...(op.list ? { list: op.list } : {})
        },
        policyOpts
      );
      return this.relayBuiltEnvelope({
        to: op.to,
        featureId: op.featureId,
        built: built as unknown as { message: Record<string, unknown>; usedFallback: boolean; encodedByteLength: number; additionalNodes?: unknown[] },
        fallbackText: op.bodyText,
        targetRedacted,
        startMs,
        ctx
      });
    }

    if (op.kind === 'send.carousel') {
      const fn = this.engine.buildCarouselMessage;
      const denyOrFallback = optInCheck(op.featureId, op.fallbackAllowed, op.bodyText, typeof fn === 'function');
      if (denyOrFallback) return denyOrFallback;
      let uploadedCardImage: Record<string, unknown> | undefined;
      if (
        op.cardImageBase64 &&
        typeof this.engine.prepareWAMessageMedia === 'function' &&
        typeof this.activeSocket?.waUploadToServer === 'function'
      ) {
        try {
          const prepared = await this.engine.prepareWAMessageMedia(
            { image: Buffer.from(op.cardImageBase64, 'base64') },
            { upload: this.activeSocket.waUploadToServer }
          );
          if (prepared?.imageMessage && typeof prepared.imageMessage === 'object') {
            uploadedCardImage = prepared.imageMessage as Record<string, unknown>;
          }
        } catch {
          // Proceed without media attachment if pre-upload fails
        }
      }
      const built = (fn as unknown as (input: Record<string, unknown>, policy?: Record<string, unknown>) => any)(
        {
          body: op.bodyText,
          cards: op.cards.map((c) => ({
            ...(c.headerTitle ? { headerTitle: c.headerTitle } : {}),
            ...(uploadedCardImage ? { imageMessage: uploadedCardImage, hasMediaAttachment: true } : {}),
            body: c.body,
            ...(c.footer ? { footer: c.footer } : {}),
            buttons: c.buttons.map((b) => this.toNativeFlowButtonSpec(b))
          }))
        },
        policyOpts
      );
      return this.relayBuiltEnvelope({
        to: op.to,
        featureId: op.featureId,
        built: built as unknown as { message: Record<string, unknown>; usedFallback: boolean; encodedByteLength: number; additionalNodes?: unknown[] },
        fallbackText: op.bodyText,
        targetRedacted,
        startMs,
        ctx
      });
    }

    if (op.kind === 'send.ai_rich') {
      const fn = this.engine.buildAIRichResponseMessage;
      const denyOrFallback = optInCheck(op.featureId, op.fallbackAllowed, op.title, typeof fn === 'function');
      if (denyOrFallback) return denyOrFallback;
      const built = fn!(
        {
          blocks: [
            { type: 'text', text: op.title },
            { type: 'code', language: op.codeLanguage, code: op.code },
            { type: 'table', title: op.title, rows: op.tableRows }
          ]
        },
        policyOpts
      );
      return this.relayBuiltEnvelope({
        to: op.to,
        featureId: op.featureId,
        built: built as unknown as { message: Record<string, unknown>; usedFallback: boolean; encodedByteLength: number; additionalNodes?: unknown[] },
        fallbackText: op.title,
        targetRedacted,
        startMs,
        ctx
      });
    }

    if (op.kind === 'send.event') {
      const fn = this.engine.buildEventMessage;
      if (typeof fn !== 'function') {
        return {
          status: 'rejected-before-dispatch',
          stage: 'build',
          featureId: op.featureId,
          latencyMs: Date.now() - startMs,
          reasonCode: 'ERR_EXPERIMENTAL_OPT_IN_REQUIRED',
          errorMessage: 'Event builder unsupported on selected engine',
          evidence: { fallbackAllowed: false }
        };
      }
      const built = fn(
        {
          name: op.name,
          ...(op.description ? { description: op.description } : {}),
          startTimeSec: op.startTimeSec
        },
        { fallback: 'none' }
      );
      return this.relayBuiltEnvelope({
        to: op.to,
        featureId: op.featureId,
        built: built as unknown as { message: Record<string, unknown>; usedFallback: boolean; encodedByteLength: number; additionalNodes?: unknown[] },
        fallbackText: op.name,
        targetRedacted,
        startMs,
        ctx
      });
    }

    if (op.kind === 'send.keep_in_chat') {
      const fn = this.engine.buildKeepInChatMessage;
      const denyOrFallback = optInCheck(op.featureId, false, 'Keep in chat', typeof fn === 'function');
      if (denyOrFallback) return denyOrFallback;
      const built = fn!(
        {
          messageKey: {
            remoteJid: op.to,
            id: op.targetMessageId,
            fromMe: op.targetFromMe,
            ...(op.targetParticipant ? { participant: op.targetParticipant } : {})
          },
          keep: op.keep
        },
        { registry: this.registry, fallback: 'none' }
      );
      return this.relayBuiltEnvelope({
        to: op.to,
        featureId: op.featureId,
        built: built as unknown as { message: Record<string, unknown>; usedFallback: boolean; encodedByteLength: number; additionalNodes?: unknown[] },
        fallbackText: 'Keep in chat',
        targetRedacted,
        startMs,
        ctx
      });
    }

    if (op.kind === 'send.pin_in_chat') {
      const fn = this.engine.buildPinInChatMessage;
      if (typeof fn !== 'function') {
        return {
          status: 'rejected-before-dispatch',
          stage: 'build',
          featureId: op.featureId,
          latencyMs: Date.now() - startMs,
          reasonCode: 'ERR_EXPERIMENTAL_OPT_IN_REQUIRED',
          errorMessage: 'PinInChat builder requires ZoBaileys 0.0.0-dev.3+',
          evidence: { fallbackAllowed: false }
        };
      }
      const built = fn(
        {
          messageKey: {
            remoteJid: op.to,
            id: op.targetMessageId,
            fromMe: op.targetFromMe,
            ...(op.targetParticipant ? { participant: op.targetParticipant } : {})
          },
          pin: op.pin,
          durationSeconds: op.durationSeconds
        },
        { fallback: 'none' }
      );
      return this.relayBuiltEnvelope({
        to: op.to,
        featureId: op.featureId,
        built,
        fallbackText: 'PinInChat',
        targetRedacted,
        startMs,
        ctx
      });
    }

    if (op.kind === 'send.rich_card') {
      const fn = this.engine.buildFormattedRichTextMessage;
      if (typeof fn !== 'function') {
        return {
          status: 'rejected-before-dispatch',
          stage: 'build',
          featureId: op.featureId,
          latencyMs: Date.now() - startMs,
          reasonCode: 'ERR_EXPERIMENTAL_OPT_IN_REQUIRED',
          errorMessage: 'FormattedRichText builder requires ZoBaileys 0.0.0-dev.3+',
          evidence: { fallbackAllowed: false }
        };
      }
      const built = fn({
        text: op.text,
        mentions: op.mentions,
        isForwarded: op.isForwarded,
        adReply: {
          title: op.title,
          ...(op.body ? { body: op.body } : {}),
          ...(op.sourceUrl ? { sourceUrl: op.sourceUrl } : {}),
          renderLargerThumbnail: true
        }
      });
      return this.relayBuiltEnvelope({
        to: op.to,
        featureId: op.featureId,
        built,
        fallbackText: op.text,
        targetRedacted,
        startMs,
        ctx
      });
    }

    const fn = this.engine.buildOrderDisplayMessage;
    const denyOrFallback = optInCheck(op.featureId, op.fallbackAllowed, op.orderTitle, typeof fn === 'function');
    if (denyOrFallback) return denyOrFallback;
    const built = fn!(
      {
        orderId: op.orderId,
        orderTitle: op.orderTitle,
        itemCount: op.itemCount,
        ...(op.totalAmount1000 !== undefined ? { totalAmount1000: op.totalAmount1000 } : {}),
        ...(op.totalCurrencyCode ? { totalCurrencyCode: op.totalCurrencyCode } : {})
      },
      policyOpts
    );
    return this.relayBuiltEnvelope({
      to: op.to,
      featureId: op.featureId,
      built: built as unknown as { message: Record<string, unknown>; usedFallback: boolean; encodedByteLength: number; additionalNodes?: unknown[] },
      fallbackText: op.orderTitle,
      targetRedacted,
      startMs,
      ctx
    });
  }

  public async perform(request: ValidatedOperation, ctx: OperationContext): Promise<OperationResult> {
    const startMs = Date.now();
    const check = ValidatedOperationSchema.safeParse(request);
    if (!check.success) {
      return {
        status: 'rejected-before-dispatch',
        stage: 'validation',
        featureId: 'UNKNOWN',
        latencyMs: Date.now() - startMs,
        reasonCode: 'ERR_VALIDATION_REJECTED',
        errorMessage: check.error.message,
        evidence: { validated: false }
      };
    }

    const op = check.data;

    if (op.kind === 'health.ping') {
      return {
        status: this.connected ? 'accepted' : 'failed',
        stage: this.connected ? 'server_ack' : 'validation',
        featureId: op.featureId,
        latencyMs: Date.now() - startMs,
        evidence: {
          connected: this.connected,
          generationId: this.activeGeneration,
          credsErrorCount: this.credsErrorCount,
          restartRequiredCount: this.restartRequiredCount,
          engine: this.build.engine
        }
      };
    }

    if (!this.connected || !this.activeSocket) {
      return {
        status: 'rejected-before-dispatch',
        stage: 'validation',
        featureId: op.featureId,
        latencyMs: Date.now() - startMs,
        reasonCode: 'ERR_LIFECYCLE_INVALID',
        errorMessage: 'Real socket is not connected',
        evidence: { connected: false }
      };
    }

    if (ctx.signal.aborted) {
      return {
        status: 'rejected-before-dispatch',
        stage: 'validation',
        featureId: op.featureId,
        latencyMs: Date.now() - startMs,
        reasonCode: 'ERR_COMMAND_TIMEOUT',
        errorMessage: 'Operation aborted before dispatch',
        evidence: { aborted: true }
      };
    }

    if (this.credsErrorCount > 0) {
      return {
        status: 'rejected-before-dispatch',
        stage: 'validation',
        featureId: op.featureId,
        latencyMs: Date.now() - startMs,
        reasonCode: 'ERR_STORAGE_TX',
        errorMessage: `Refusing send while creds persistence degraded: ${this.lastCredsError ?? 'unknown'}`,
        evidence: { credsErrorCount: this.credsErrorCount }
      };
    }

    normalizeIdentityJid(op.to);
    const targetRedacted = redactJidForLog(op.to);

    if (op.kind === 'group.metadata') {
      if (typeof this.activeSocket.groupMetadata !== 'function') {
        return {
          status: 'failed',
          stage: 'validation',
          featureId: op.featureId,
          latencyMs: Date.now() - startMs,
          reasonCode: 'ERR_UNSUPPORTED_FEATURE',
          errorMessage: 'Active socket does not support groupMetadata',
          evidence: { targetRedacted }
        };
      }
      try {
        const meta = await this.activeSocket.groupMetadata(op.to);
        return {
          status: 'accepted',
          stage: 'server_ack',
          featureId: op.featureId,
          latencyMs: Date.now() - startMs,
          evidence: {
            targetRedacted,
            groupSubject: String(meta?.subject ?? ''),
            participantCount: Number(meta?.participants?.length ?? meta?.size ?? 0)
          }
        };
      } catch (err) {
        return {
          status: 'failed',
          stage: 'failed',
          featureId: op.featureId,
          latencyMs: Date.now() - startMs,
          reasonCode: 'ERR_PROTOCOL_INVALID',
          errorMessage: err instanceof Error ? err.message : String(err),
          evidence: { targetRedacted }
        };
      }
    }

    let payload: Record<string, unknown>;
    let sendOpts: Record<string, unknown> | undefined;
    let usedFallback = false;

    try {
      if (op.kind === 'send.text') {
        payload = {
          text: op.text,
          ...(op.mentions?.length ? { mentions: op.mentions } : {})
        };
        if (op.quoteId) {
          sendOpts = {
            quoted: {
              key: {
                remoteJid: op.to,
                id: op.quoteId,
                ...(op.quoteParticipant ? { participant: op.quoteParticipant } : {})
              },
              message: { conversation: op.quoteText ?? '[SYNTHETIC] quoted message' }
            }
          };
        }
      } else if (op.kind === 'send.voice_note') {
        const buf = Buffer.from(op.dataBase64, 'base64');
        if (typeof this.engine.buildVoiceNotePayload === 'function') {
          payload = this.engine.buildVoiceNotePayload(buf, { seconds: op.seconds }) as unknown as Record<
            string,
            unknown
          >;
        } else {
          payload = { audio: buf, mimetype: 'audio/ogg; codecs=opus', ptt: true, seconds: op.seconds };
        }
      } else if (op.kind === 'send.sticker') {
        const buf = Buffer.from(op.dataBase64, 'base64');
        if (typeof this.engine.buildStickerPayload === 'function') {
          payload = this.engine.buildStickerPayload(buf, { isAnimated: op.isAnimated });
        } else {
          payload = { sticker: buf, mimetype: 'image/webp', isAnimated: op.isAnimated };
        }
      } else if (op.kind === 'send.view_once') {
        const buf = Buffer.from(op.dataBase64, 'base64');
        if (typeof this.engine.buildViewOnceMediaPayload === 'function') {
          payload = this.engine.buildViewOnceMediaPayload({
            kind: op.mediaKind,
            buffer: buf,
            mimetype: op.mimeType,
            ...(op.caption ? { caption: op.caption } : {})
          });
        } else {
          payload = {
            [op.mediaKind]: buf,
            mimetype: op.mimeType,
            ...(op.caption ? { caption: op.caption } : {}),
            viewOnce: true
          };
        }
      } else if (op.kind === 'send.album') {
        const items = op.items.map((it) => ({
          kind: it.mediaKind,
          buffer: Buffer.from(it.dataBase64, 'base64'),
          mimetype: it.mimeType,
          ...(it.caption ? { caption: it.caption } : {})
        }));
        if (typeof this.engine.sendMediaAlbum === 'function') {
          const albRes = await this.engine.sendMediaAlbum(this.activeSocket, op.to, items);
          const msgId = albRes.parentKey.id ?? undefined;
          return {
            status: msgId ? 'accepted' : 'ambiguous',
            stage: msgId ? 'server_ack' : 'ambiguous',
            usedFallback: false,
            featureId: op.featureId,
            ...(msgId ? { messageId: msgId } : {}),
            latencyMs: Date.now() - startMs,
            evidence: {
              targetRedacted,
              expectedImageCount: albRes.expectedImageCount,
              childCount: albRes.childMessageIds.length
            }
          };
        }
        const expectedImageCount = items.filter((i) => i.kind === 'image').length;
        const expectedVideoCount = items.filter((i) => i.kind === 'video').length;
        const parentRes = await this.activeSocket.sendMessage(op.to, {
          album: { expectedImageCount, expectedVideoCount }
        });
        const parentId = parentRes?.key?.id;
        if (!parentId) {
          return {
            status: 'ambiguous',
            stage: 'ambiguous',
            featureId: op.featureId,
            latencyMs: Date.now() - startMs,
            reasonCode: 'ERR_AMBIGUOUS_OUTCOME',
            evidence: { targetRedacted }
          };
        }
        for (const it of items) {
          await this.activeSocket.sendMessage(op.to, {
            [it.kind]: it.buffer,
            mimetype: it.mimetype,
            ...(it.caption ? { caption: it.caption } : {}),
            albumParentKey: parentRes.key
          });
        }
        return {
          status: 'accepted',
          stage: 'server_ack',
          usedFallback: false,
          featureId: op.featureId,
          messageId: parentId,
          latencyMs: Date.now() - startMs,
          evidence: { targetRedacted, expectedImageCount, childCount: items.length }
        };
      } else if (op.kind === 'send.location') {
        payload = {
          location: {
            degreesLatitude: op.latitude,
            degreesLongitude: op.longitude,
            ...(op.name ? { name: op.name } : {}),
            ...(op.address ? { address: op.address } : {})
          }
        };
      } else if (op.kind === 'send.contact') {
        payload = {
          contacts: {
            displayName: op.displayName,
            contacts: [{ vcard: op.vcard }]
          }
        };
      } else if (op.kind === 'send.edit') {
        payload = {
          text: op.newText,
          edit: { remoteJid: op.to, id: op.targetMessageId, fromMe: true }
        };
      } else if (op.kind === 'send.delete') {
        payload = {
          delete: { remoteJid: op.to, id: op.targetMessageId, fromMe: op.fromMe }
        };
      } else if (op.kind === 'send.reaction') {
        payload = {
          react: {
            text: op.emoji,
            key: { remoteJid: op.to, id: op.targetMessageId }
          }
        };
      } else if (op.kind === 'send.poll') {
        payload = {
          poll: {
            name: op.name,
            values: op.options,
            selectableCount: op.selectableCount
          }
        };
      } else if (op.kind === 'send.media') {
        const buf = Buffer.from(op.dataBase64, 'base64');
        if (op.mediaKind === 'image') {
          payload = { image: buf, mimetype: op.mimeType, caption: op.caption };
        } else if (op.mediaKind === 'audio') {
          payload = { audio: buf, mimetype: op.mimeType, ptt: false };
        } else {
          payload = {
            document: buf,
            mimetype: op.mimeType,
            fileName: op.fileName ?? 'synthetic.bin',
            caption: op.caption
          };
        }
      } else if (
        op.kind === 'send.native_flow' ||
        op.kind === 'send.carousel' ||
        op.kind === 'send.ai_rich' ||
        op.kind === 'send.event' ||
        op.kind === 'send.keep_in_chat' ||
        op.kind === 'send.order' ||
        op.kind === 'send.pin_in_chat' ||
        op.kind === 'send.rich_card'
      ) {
        const mappedResult = await this.handleBuilderOperation(op, targetRedacted, startMs, ctx);
        if ('payload' in mappedResult) {
          usedFallback = mappedResult.usedFallback;
          payload = mappedResult.payload;
        } else {
          return mappedResult;
        }
      } else {
        return {
          status: 'rejected-before-dispatch',
          stage: 'validation',
          featureId: 'UNKNOWN',
          latencyMs: Date.now() - startMs,
          reasonCode: 'ERR_VALIDATION_REJECTED',
          evidence: {}
        };
      }
    } catch (err) {
      return {
        status: 'rejected-before-dispatch',
        stage: 'build',
        featureId: op.featureId,
        latencyMs: Date.now() - startMs,
        reasonCode: 'ERR_VALIDATION_REJECTED',
        errorMessage: err instanceof Error ? err.message : String(err),
        evidence: {}
      };
    }

    const timeoutMs = Math.min(ctx.deadlineMs, this.sendTimeoutMs);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const sendPromise = sendOpts
        ? this.activeSocket.sendMessage(op.to, payload, sendOpts)
        : this.activeSocket.sendMessage(op.to, payload);
      const sent = await Promise.race([
        sendPromise,
        new Promise<never>((_res, rej) => {
          timer = setTimeout(() => {
            rej(new KageError(`Send timed out after ${timeoutMs}ms (outcome ambiguous; do not replay)`, 'ERR_COMMAND_TIMEOUT'));
          }, timeoutMs);
        })
      ]);

      const msgId = sent?.key?.id ?? undefined;
      if (!msgId) {
        return {
          status: 'ambiguous',
          stage: 'ambiguous',
          usedFallback,
          featureId: op.featureId,
          latencyMs: Date.now() - startMs,
          reasonCode: 'ERR_AMBIGUOUS_OUTCOME',
          evidence: { targetRedacted, usedFallback, socketDispatched: true }
        };
      }

      this.emit({
        eventId: `sent:${msgId}`,
        correlationId: ctx.runId,
        generationId: this.activeGeneration,
        kind: 'message.sent',
        timestampMs: Date.now(),
        sessionId: this.sessionId,
        chatJidRedacted: targetRedacted,
        messageId: msgId,
        fromMe: true,
        ackStatus: 'server_ack',
        metadata: { featureId: op.featureId, usedFallback, realSocket: true }
      });

      return {
        status: 'accepted',
        stage: 'server_ack',
        usedFallback,
        featureId: op.featureId,
        messageId: msgId,
        latencyMs: Date.now() - startMs,
        evidence: { targetRedacted, usedFallback, realSocket: true }
      };
    } catch (err) {
      const isTimeout = err instanceof KageError && err.code === 'ERR_COMMAND_TIMEOUT';
      return {
        status: isTimeout ? 'ambiguous' : 'failed',
        stage: isTimeout ? 'ambiguous' : 'failed',
        usedFallback,
        featureId: op.featureId,
        latencyMs: Date.now() - startMs,
        reasonCode: isTimeout ? 'ERR_AMBIGUOUS_OUTCOME' : 'ERR_PROTOCOL_INVALID',
        errorMessage: err instanceof Error ? err.message : String(err),
        evidence: { targetRedacted, neverReplayed: true }
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
