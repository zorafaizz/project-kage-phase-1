import crypto from 'node:crypto';
import type { AuthStorageAdapter } from 'zobaileys';
import {
  CommandRegistry,
  parsePrefixedCommand,
  registerBuiltinCommands,
  type CommandContext
} from '../commands/registry.js';
import { MiddlewarePipeline } from '../middleware/pipeline.js';
import { createRedactedPinoLogger, type RedactedLogger } from '../observability/logger.js';
import { RolePermissionService, type KageRole } from '../permissions/rbac.js';
import { PluginManager, type KagePlugin, type LoadedPluginRecord } from '../plugins/manager.js';
import { acquireSessionCustodyLock, createIsolatedAuthAdapter, type SessionLockHandle } from '../session/custody.js';
import { MetadataSqliteStore } from '../storage/sqlite-store.js';
import { parseKageConfig, type KageConfig, type KageConfigInput } from './config.js';
import {
  ValidatedOperationSchema,
  type CapabilityResult,
  type KageLifecycleState,
  type NormalizedEvent,
  type OperationContext,
  type OperationResult,
  type RuntimeAdapter,
  type ValidatedOperation
} from './contracts.js';
import { KageError } from './errors.js';
import { TypedEventBus, type EventBusStats } from './event-bus.js';
import { KageLifecycleController } from './lifecycle.js';

export interface KageHealthReport {
  sessionId: string;
  mode: 'normal' | 'lab';
  transportMode: 'mock' | 'live';
  lifecycleState: KageLifecycleState;
  engine: string;
  engineVersion: string;
  buildCommit: string;
  buildDigest: string;
  reconnectCount: number;
  queueStats: EventBusStats;
  plugins: LoadedPluginRecord[];
  uptimeMs: number;
}

export class KageRuntime {
  public readonly config: KageConfig;
  public readonly eventBus: TypedEventBus;
  public readonly lifecycle: KageLifecycleController;
  public readonly permissions: RolePermissionService;
  public readonly commands: CommandRegistry;
  public readonly middleware: MiddlewarePipeline<{
    correlationId: string;
    senderJid: string;
    senderRole: KageRole;
    commandName: string;
    signal: AbortSignal;
  }>;
  public readonly plugins: PluginManager;
  public readonly store: MetadataSqliteStore;
  public readonly logger: RedactedLogger;
  public readonly authStorage: AuthStorageAdapter;

  private readonly adapter: RuntimeAdapter;
  private lockHandle: SessionLockHandle | null = null;
  private unsubscribeAdapter: (() => void) | null = null;
  private startedAtMs = 0;

  constructor(options: {
    config: KageConfigInput;
    adapter: RuntimeAdapter;
    roles?: Record<string, KageRole>;
    logger?: RedactedLogger;
  }) {
    this.config = parseKageConfig(options.config);
    if (this.config.transportMode === 'live' && (!this.config.allowLive || !this.config.liveGateToken)) {
      throw new KageError(
        'Live transport blocked: allowLive=true and verified liveGateToken required; default offline mock only.',
        'ERR_LIVE_GATE_BLOCKED'
      );
    }

    this.adapter = options.adapter;
    this.logger = options.logger ?? createRedactedPinoLogger(`kagemd:${this.config.sessionId}`, this.config.logLevel);
    this.eventBus = new TypedEventBus({
      maxQueueSize: this.config.maxEventQueueSize,
      dedupTtlMs: this.config.dedupTtlMs,
      dedupMaxEntries: this.config.dedupMaxEntries
    });
    this.lifecycle = new KageLifecycleController(this.config.sessionId);
    this.permissions = new RolePermissionService(options.roles);
    this.commands = new CommandRegistry();
    registerBuiltinCommands(this.commands);
    this.middleware = new MiddlewarePipeline();
    this.store = new MetadataSqliteStore(this.config.metadataDbPath);
    this.authStorage = createIsolatedAuthAdapter(this.config.authDir, this.config.transportMode);

    this.plugins = new PluginManager(
      new Set(this.config.pinnedPluginIds),
      this.commands,
      (kind, handler) => this.eventBus.subscribe(kind, handler),
      this.store,
      (level, msg, meta) => this.logger[level](msg, meta)
    );

    this.lifecycle.subscribe((next) => {
      this.store.upsertRuntimeCheckpoint(this.config.sessionId, next, this.adapter.build.commit);
      void this.eventBus.publish({
        eventId: `lifecycle:${next}:${crypto.randomUUID()}`,
        correlationId: this.config.sessionId,
        kind: 'lifecycle.changed',
        timestampMs: Date.now(),
        sessionId: this.config.sessionId,
        metadata: { state: next }
      });
    });
  }

  public async start(): Promise<void> {
    if (this.lifecycle.getState() === 'READY') return;
    if (!this.lockHandle) {
      this.lockHandle = await acquireSessionCustodyLock(this.config.authDir, this.config.sessionId);
    }
    this.startedAtMs = Date.now();

    if (!this.unsubscribeAdapter) {
      this.unsubscribeAdapter = this.adapter.subscribe((ev) => {
        void this.handleAdapterEvent(ev);
      });
    }

    try {
      await this.lifecycle.singleFlightStart(async (signal) => {
        await this.adapter.start({
          runId: `runtime:${this.config.sessionId}`,
          caseId: 'startup',
          signal,
          deadlineMs: 10_000
        });
      });
    } catch (err) {
      if (this.unsubscribeAdapter) {
        this.unsubscribeAdapter();
        this.unsubscribeAdapter = null;
      }
      await this.lockHandle.release();
      this.lockHandle = null;
      throw KageError.fromUnknown(err, 'ERR_LIFECYCLE_INVALID');
    }
  }

  public async stop(): Promise<void> {
    try {
      await this.plugins.unloadAll();
      await this.lifecycle.singleFlightStop(async () => {
        await this.adapter.stop({
          runId: `runtime:${this.config.sessionId}`,
          caseId: 'shutdown',
          signal: this.lifecycle.getAbortSignal(),
          deadlineMs: 5_000
        });
      });
    } finally {
      if (this.unsubscribeAdapter) {
        this.unsubscribeAdapter();
        this.unsubscribeAdapter = null;
      }
      if (this.lockHandle) {
        await this.lockHandle.release();
        this.lockHandle = null;
      }
    }
  }

  public async closeResources(): Promise<void> {
    await this.stop();
    this.eventBus.clear();
    this.store.close();
  }

  public async loadPlugin(plugin: KagePlugin): Promise<LoadedPluginRecord> {
    return this.plugins.loadPlugin(plugin);
  }

  public async perform(operationInput: unknown, ctx?: Partial<OperationContext>): Promise<OperationResult> {
    const parsed = ValidatedOperationSchema.safeParse(operationInput);
    if (!parsed.success) {
      return {
        status: 'rejected-before-dispatch',
        featureId: 'UNKNOWN',
        latencyMs: 0,
        reasonCode: 'ERR_VALIDATION_REJECTED',
        errorMessage: parsed.error.issues.map((i) => i.message).join('; '),
        evidence: { rejectedBeforeDispatch: true }
      };
    }

    const opCtx: OperationContext = {
      runId: ctx?.runId ?? `run-${crypto.randomUUID()}`,
      caseId: ctx?.caseId ?? 'direct',
      signal: ctx?.signal ?? this.lifecycle.getAbortSignal(),
      deadlineMs: ctx?.deadlineMs ?? 5000
    };
    return this.adapter.perform(parsed.data, opCtx);
  }

  public async capabilities(): Promise<CapabilityResult[]> {
    return this.adapter.capabilities();
  }

  public getHealth(): KageHealthReport {
    return {
      sessionId: this.config.sessionId,
      mode: this.config.mode,
      transportMode: this.config.transportMode,
      lifecycleState: this.lifecycle.getState(),
      engine: this.adapter.build.engine,
      engineVersion: this.adapter.build.version,
      buildCommit: this.adapter.build.commit,
      buildDigest: this.adapter.build.digest,
      reconnectCount: this.lifecycle.getReconnectCount(),
      queueStats: this.eventBus.getStats(),
      plugins: this.plugins.listRecords(),
      uptimeMs: this.startedAtMs > 0 ? Date.now() - this.startedAtMs : 0
    };
  }

  private async handleAdapterEvent(event: NormalizedEvent): Promise<void> {
    const published = await this.eventBus.publish(event);
    if (!published) return;

    if (event.kind !== 'message.received') return;
    if (event.fromMe || event.isEcho) return;

    // Lab mode explicitly suppresses automatic general command dispatch / replies.
    if (this.config.mode === 'lab') return;

    const parsed = parsePrefixedCommand(event.commandText, this.config.commandPrefix);
    if (!parsed) return;

    const cmdDef = this.commands.resolve(parsed.name);
    if (!cmdDef) return;

    const chatJid = event.chatRawJid;
    const senderJid = event.senderRawJid;
    if (!chatJid || !senderJid) return;

    const startMs = Date.now();
    const authDecision = this.permissions.authorize(senderJid, cmdDef.requiredRole);
    if (!authDecision.allowed || !authDecision.resolvedRole) {
      this.store.recordCommandAudit({
        correlationId: event.correlationId,
        commandName: cmdDef.name,
        senderRole: authDecision.resolvedRole ?? 'unknown',
        status: 'denied',
        durationMs: Date.now() - startMs,
        createdAt: new Date().toISOString()
      });
      return;
    }

    if (cmdDef.argsSchema) {
      const argCheck = cmdDef.argsSchema.safeParse(parsed.args);
      if (!argCheck.success) {
        this.store.recordCommandAudit({
          correlationId: event.correlationId,
          commandName: cmdDef.name,
          senderRole: authDecision.resolvedRole,
          status: 'failed',
          durationMs: Date.now() - startMs,
          createdAt: new Date().toISOString()
        });
        return;
      }
    }

    const controller = new AbortController();
    const capabilities = await this.adapter.capabilities();
    const cmdCtx: CommandContext = {
      correlationId: event.correlationId,
      chatJid,
      senderJid,
      senderRole: authDecision.resolvedRole,
      commandName: cmdDef.name,
      args: parsed.args,
      rawArgs: parsed.rawArgs,
      signal: controller.signal,
      capabilities,
      replyText: async (text: string) => {
        const op: ValidatedOperation = {
          kind: 'send.text',
          featureId: 'MSG-TEXT-BASIC',
          to: chatJid,
          text,
          quoteId: event.messageId
        };
        return this.perform(op, {
          runId: event.correlationId,
          caseId: `cmd:${cmdDef.name}`,
          signal: controller.signal,
          deadlineMs: this.config.defaultCommandTimeoutMs
        });
      },
      getHealth: () => ({ ...this.getHealth() })
    };

    try {
      await this.middleware.execute(
        {
          correlationId: event.correlationId,
          senderJid,
          senderRole: authDecision.resolvedRole,
          commandName: cmdDef.name,
          signal: controller.signal
        },
        async () => {
          await cmdDef.execute(cmdCtx);
        },
        this.config.defaultCommandTimeoutMs
      );
      this.store.recordCommandAudit({
        correlationId: event.correlationId,
        commandName: cmdDef.name,
        senderRole: authDecision.resolvedRole,
        status: 'allowed',
        durationMs: Date.now() - startMs,
        createdAt: new Date().toISOString()
      });
    } catch {
      controller.abort();
      this.store.recordCommandAudit({
        correlationId: event.correlationId,
        commandName: cmdDef.name,
        senderRole: authDecision.resolvedRole,
        status: 'failed',
        durationMs: Date.now() - startMs,
        createdAt: new Date().toISOString()
      });
    }
  }
}
