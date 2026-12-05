import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AccountAlias, AccountManager } from '../accounts/manager.js';
import { inspectSessionCredsMetadata } from '../accounts/pairing-tty.js';
import {
  compareProtoInspections,
  inspectProtoMessage,
  loadZpilWireScanner,
  type EngineProtoMessageCodec,
  type EngineProtoObservation,
  type ProtoDiffReport,
  type ZpilScanRawWireFieldsFn
} from '../evidence/protobuf-inspector.js';
import type { JobOrchestrator } from '../jobs/orchestrator.js';
import { ApprovalAndTargetStore, maskJid } from '../policy/approval-store.js';
import { ensureImmutableEngineStaged, type StagedRole } from '../runtime/stager.js';
import { BUILTIN_SCENARIOS } from '../scenarios/catalog.js';
import type { KageLabDb, JobRunStatus } from '../storage/db.js';
import type { WebActivityEvent } from './pairing-service.js';

export type LiveWorkerAlias = 'wa-01' | 'wa-02' | 'wa-03';

export type InteractiveResponseSummary = {
  kind: string;
  selectedId?: string;
  displayText?: string;
  paramsJson?: string;
};

function normalizeBareJid(jid: string | null | undefined): string | undefined {
  if (!jid || !jid.includes('@')) return undefined;
  const atIdx = jid.indexOf('@');
  const localPart = jid.slice(0, atIdx).split(':')[0] ?? '';
  if (!localPart) return undefined;
  return `${localPart}${jid.slice(atIdx)}`;
}

const SYNTHETIC_1X1_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const SYNTHETIC_1X1_WEBP_B64 = 'UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';

const REACTION_OUTCOME_MAP: Record<string, 'PASS' | 'PARTIAL' | 'FAIL'> = {
  '✅': 'PASS',
  '👍': 'PASS',
  '👍🏻': 'PASS',
  '👍🏼': 'PASS',
  '👍🏽': 'PASS',
  '👍🏾': 'PASS',
  '👍🏿': 'PASS',
  '👌': 'PASS',
  '⚠️': 'PARTIAL',
  '⚠': 'PARTIAL',
  '🟡': 'PARTIAL',
  '🤔': 'PARTIAL',
  '❌': 'FAIL',
  '👎': 'FAIL',
  '👎🏻': 'FAIL',
  '👎🏼': 'FAIL',
  '👎🏽': 'FAIL',
  '👎🏾': 'FAIL',
  '👎🏿': 'FAIL',
  '🚫': 'FAIL'
};

// Minimal valid Ogg/Opus header + tag + silent packet payload (~74B) for synthetic PTT tests
const SYNTHETIC_OGG_OPUS_B64 = Buffer.concat([
  Buffer.from('OggS\x00\x02', 'binary'),
  Buffer.alloc(20, 0),
  Buffer.from('\x01\x13OpusHead\x01\x01\x38\x01\x80\xbb\x00\x00\x00\x00\x00', 'binary'),
  Buffer.from('OggS\x00\x00', 'binary'),
  Buffer.alloc(20, 0),
  Buffer.from('\x01\x10OpusTags\x04\x00\x00\x00KAGE\x00\x00\x00\x00', 'binary'),
  Buffer.from('OggS\x00\x04', 'binary'),
  Buffer.alloc(20, 0),
  Buffer.from('\x01\x03\xf8\xff\xfe', 'binary')
]).toString('base64');

export interface LiveWorkerAdapter {
  start(ctx: { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }): Promise<void>;
  stop(ctx: { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }): Promise<void>;
  subscribe(
    cb: (ev: {
      kind: string;
      messageId?: string;
      ackStatus?: string;
      chatJidRedacted?: string;
      metadata: Record<string, unknown>;
    }) => void
  ): () => void;
  onRawMessage(cb: (msg: { key?: { id?: string | null; remoteJid?: string | null; fromMe?: boolean | null; participant?: string | null }; message?: Record<string, unknown> | null }, upsertType: string) => void): () => void;
  getSelfIdentity(): { jid: string | null; lid: string | null };
  listParticipatingGroups(): Promise<
    Array<{ id: string; subject: string; participantCount: number; participantJids: string[] }>
  >;
  createTestGroup(subject: string, participantJids: string[]): Promise<{ id: string; subject: string; participantCount: number }>;
  markRead(key: { id?: string | null; remoteJid?: string | null; participant?: string | null }): Promise<void>;
  sendPresence(type: 'composing' | 'paused' | 'available', toJid: string): Promise<void>;
  perform(
    request: Record<string, unknown>,
    ctx: { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }
  ): Promise<{
    status: string;
    stage?: string;
    usedFallback?: boolean;
    featureId: string;
    messageId?: string;
    latencyMs: number;
    reasonCode?: string;
    errorMessage?: string;
    evidence: Record<string, string | number | boolean>;
  }>;
}

export interface LiveWorkerHandle {
  adapter: LiveWorkerAdapter;
  engineProtoMessage?: EngineProtoMessageCodec;
  parseInteractiveResponse?: (msg: unknown) => InteractiveResponseSummary | null;
  version: string;
  tarballSha256: string;
}

export interface LiveCorrelationEntry {
  messageId: string;
  runId: string;
  scenarioId: string;
  senderAlias: LiveWorkerAlias;
  senderParticipantJid?: string;
  previewText?: string;
  targetAlias: string;
  sentAt: string;
  deleted: boolean;
  acks: Array<{ alias: string; status: string; at: string }>;
  observations: EngineProtoObservation[];
  diff: ProtoDiffReport;
}

export interface DiscoveredGroupView {
  groupJid: string;
  maskedJid: string;
  subject: string;
  participantCount: number;
  labMemberOverlapCount: number;
  isSelected: boolean;
}

export interface LiveMultiAccountLabOptions {
  stateDir: string;
  db: KageLabDb;
  accounts: AccountManager;
  approvals: ApprovalAndTargetStore;
  orchestrator: JobOrchestrator;
  workspaceRoot?: string;
  isPairingActive: (alias: LiveWorkerAlias) => boolean;
  emitEvent: (ev: Omit<WebActivityEvent, 'id' | 'timestamp'>) => void;
  correlationWaitMs?: number;
  compareSpacingMs?: number;
  zpilScanner?: ZpilScanRawWireFieldsFn;
  adapterFactory?: (params: {
    alias: LiveWorkerAlias;
    engineRole: StagedRole;
    sessionDir: string;
    version: string;
    tarballSha256: string;
    entryJsPath: string;
  }) => Promise<LiveWorkerHandle>;
}

interface ActiveWorker {
  alias: LiveWorkerAlias;
  engineRole: StagedRole;
  adapter: LiveWorkerAdapter;
  engineProtoMessage?: EngineProtoMessageCodec;
  parseInteractiveResponse?: (msg: unknown) => InteractiveResponseSummary | null;
  version: string;
  tarballSha256: string;
  connectedAt: string;
  rxCount: number;
  txCount: number;
  lastError: string | null;
  unsubs: Array<() => void>;
}

const ALIAS_TO_ROLE: Record<LiveWorkerAlias, StagedRole> = {
  'wa-01': 'candidate',
  'wa-02': 'stable',
  'wa-03': 'upstream'
};

const MAX_CORRELATIONS = 50;

export class LiveMultiAccountLabService {
  private readonly workspaceRoot: string;
  private readonly correlationWaitMs: number;
  private readonly compareSpacingMs: number;
  private readonly workers = new Map<LiveWorkerAlias, ActiveWorker>();
  private readonly correlations = new Map<string, LiveCorrelationEntry>();
  private readonly correlationOrder: string[] = [];

  constructor(private readonly opts: LiveMultiAccountLabOptions) {
    this.workspaceRoot = opts.workspaceRoot ?? path.resolve(import.meta.dirname, '../../..');
    this.correlationWaitMs = opts.correlationWaitMs ?? 3500;
    this.compareSpacingMs = opts.compareSpacingMs ?? 1200;
  }

  private async getScanner(): Promise<ZpilScanRawWireFieldsFn> {
    if (this.opts.zpilScanner) return this.opts.zpilScanner;
    return loadZpilWireScanner(this.workspaceRoot);
  }

  private assertLiveGateOpen(): { ok: boolean; statusCode: number; reason?: string } {
    if (this.opts.db.isKillSwitchActive()) {
      return { ok: false, statusCode: 403, reason: 'kill-switch-active' };
    }
    const m = this.opts.approvals.loadManifest();
    if (m.mode !== 'live_approved') {
      return {
        ok: false,
        statusCode: 403,
        reason: `BLOCKED_LIVE: approval-manifest mode=${m.mode} (enable 4h live_approved first)`
      };
    }
    const expMs = m.expiresAt ? Date.parse(m.expiresAt) : NaN;
    if (!Number.isFinite(expMs) || expMs <= Date.now()) {
      return { ok: false, statusCode: 403, reason: 'BLOCKED_LIVE: approval-manifest expired' };
    }
    if (!m.ownerAck.dedicatedTestAccounts || !m.ownerAck.serviceTermsReviewed || !m.ownerAck.residualRootRiskAccepted) {
      return { ok: false, statusCode: 403, reason: 'BLOCKED_LIVE: missing mandatory ownerAck flags' };
    }
    return { ok: true, statusCode: 200 };
  }

  private async buildWorkerHandle(params: {
    alias: LiveWorkerAlias;
    engineRole: StagedRole;
    sessionDir: string;
    version: string;
    tarballSha256: string;
    entryJsPath: string;
  }): Promise<LiveWorkerHandle> {
    if (this.opts.adapterFactory) {
      return this.opts.adapterFactory(params);
    }

    const engineMod = (await import(pathToFileURL(params.entryJsPath).href)) as Record<string, any>;
    const kagemdMod = (await import(pathToFileURL(path.join(this.workspaceRoot, 'KageMD/dist/index.js')).href)) as {
      RealZoBaileysAdapter: new (opts: Record<string, unknown>) => LiveWorkerAdapter;
    };

    const adapter = new kagemdMod.RealZoBaileysAdapter({
      sessionId: params.alias,
      authDir: params.sessionDir,
      engineModule: engineMod,
      useUpstreamMultiFileAuth: params.engineRole === 'upstream',
      resolveLatestWaVersion: true,
      connectTimeoutMs: 45_000,
      sendTimeoutMs: 15_000,
      enabledExperimentalFeatures:
        params.engineRole === 'upstream'
          ? []
          : [
              'RICH-NATIVE-FLOW-BUTTONS',
              'RICH-CAROUSEL',
              'RICH-AI-RICH-RESPONSE',
              'MSG-KEEP-IN-CHAT',
              'MSG-POLL-VOTE-HELPER',
              'BIZ-PAYMENT-ORDER-DISPLAY'
            ],
      build: {
        engine: params.engineRole,
        commit: params.engineRole,
        digest: params.tarballSha256,
        version: params.version
      }
    });

    return {
      adapter,
      engineProtoMessage: engineMod.proto?.Message as EngineProtoMessageCodec | undefined,
      parseInteractiveResponse:
        typeof engineMod.parseInteractiveResponse === 'function'
          ? (engineMod.parseInteractiveResponse as (msg: unknown) => InteractiveResponseSummary | null)
          : undefined,
      version: params.version,
      tarballSha256: params.tarballSha256
    };
  }

  private isAllowlistedChatJid(remoteJid: string | null | undefined): boolean {
    if (!remoteJid) return false;
    const normalized = remoteJid.includes(':') && remoteJid.includes('@')
      ? `${remoteJid.slice(0, remoteJid.indexOf('@')).split(':')[0]}@${remoteJid.slice(remoteJid.indexOf('@') + 1)}`
      : remoteJid;
    const targets = Object.values(this.opts.approvals.loadAllTargets());
    return targets.includes(normalized) || targets.includes(remoteJid);
  }

  private ensureCorrelationEntry(params: {
    messageId: string;
    runId: string;
    scenarioId: string;
    senderAlias: LiveWorkerAlias;
    senderParticipantJid?: string;
    previewText?: string;
    targetAlias: string;
  }): LiveCorrelationEntry {
    const existing = this.correlations.get(params.messageId);
    if (existing) {
      if (params.senderParticipantJid && !existing.senderParticipantJid) {
        existing.senderParticipantJid = params.senderParticipantJid;
      }
      if (params.previewText && !existing.previewText) {
        existing.previewText = params.previewText;
      }
      return existing;
    }

    const entry: LiveCorrelationEntry = {
      messageId: params.messageId,
      runId: params.runId,
      scenarioId: params.scenarioId,
      senderAlias: params.senderAlias,
      ...(params.senderParticipantJid ? { senderParticipantJid: params.senderParticipantJid } : {}),
      ...(params.previewText ? { previewText: params.previewText } : {}),
      targetAlias: params.targetAlias,
      sentAt: new Date().toISOString(),
      deleted: false,
      acks: [],
      observations: [],
      diff: compareProtoInspections([])
    };
    this.correlations.set(params.messageId, entry);
    this.correlationOrder.push(params.messageId);
    if (this.correlationOrder.length > MAX_CORRELATIONS) {
      const oldest = this.correlationOrder.shift();
      if (oldest) this.correlations.delete(oldest);
    }
    return entry;
  }

  private recordProtoObservation(
    entry: LiveCorrelationEntry,
    observation: EngineProtoObservation
  ): void {
    const idx = entry.observations.findIndex((o) => o.alias === observation.alias);
    if (idx >= 0) {
      entry.observations[idx] = observation;
    } else {
      entry.observations.push(observation);
    }
    entry.diff = compareProtoInspections(entry.observations);
  }

  private async handleInboundRawMessage(
    worker: ActiveWorker,
    msg: {
      key?: { id?: string | null; remoteJid?: string | null; fromMe?: boolean | null; participant?: string | null };
      message?: Record<string, unknown> | null;
    },
    upsertType: string
  ): Promise<void> {
    const remoteJid = msg.key?.remoteJid;
    const msgId = msg.key?.id;
    if (!remoteJid || !msgId) return;
    if (!this.isAllowlistedChatJid(remoteJid)) return;

    worker.rxCount += 1;

    let scanner: ZpilScanRawWireFieldsFn | undefined;
    try {
      scanner = await this.getScanner();
    } catch {
      scanner = undefined;
    }

    const inspection = inspectProtoMessage({
      messageObj: msg.message ?? undefined,
      engineProtoMessage: worker.engineProtoMessage,
      scanRawWireFieldsFn: scanner
    });

    const entry = this.correlations.get(msgId);
    const observation: EngineProtoObservation = {
      alias: worker.alias,
      engineRole: worker.engineRole,
      detectedAt: new Date().toISOString(),
      inspection
    };

    const inboundParticipantJid = normalizeBareJid(
      msg.key?.participant ?? (msg.key?.fromMe ? worker.adapter.getSelfIdentity().jid : msg.key?.remoteJid)
    );

    if (entry) {
      if (inboundParticipantJid && !entry.senderParticipantJid) {
        entry.senderParticipantJid = inboundParticipantJid;
      }
      this.recordProtoObservation(entry, observation);
    } else {
      const syntheticEntry = this.ensureCorrelationEntry({
        messageId: msgId,
        runId: `rx-${msgId.slice(0, 12)}`,
        scenarioId: 'INBOUND-DETECTED',
        senderAlias: worker.alias,
        senderParticipantJid: inboundParticipantJid,
        targetAlias: remoteJid.endsWith('@g.us') ? 'test-group-01' : worker.alias
      });
      this.recordProtoObservation(syntheticEntry, observation);
    }

    const targetEntry = this.correlations.get(msgId);
    if (targetEntry && !msg.key?.fromMe && upsertType === 'notify') {
      targetEntry.acks.push({
        alias: worker.alias,
        status: 'received',
        at: new Date().toISOString()
      });
      void worker.adapter.markRead(msg.key ?? {}).catch(() => {});
    }

    if (worker.parseInteractiveResponse && msg.message) {
      try {
        const parsedInteractive = worker.parseInteractiveResponse(msg.message);
        if (parsedInteractive) {
          this.opts.emitEvent({
            category: 'proto',
            type: 'live.interactive.response',
            alias: worker.alias,
            message: `${worker.alias} parsed interactive response (${parsedInteractive.kind}: ${parsedInteractive.selectedId ?? parsedInteractive.displayText ?? 'none'})`,
            data: {
              messageId: msgId,
              kind: parsedInteractive.kind,
              selectedId: parsedInteractive.selectedId ?? null,
              displayText: parsedInteractive.displayText ?? null
            }
          });
        }
      } catch {
        // Ignore parser errors on unsupported inbound frames
      }
    }

    // Auto-verify pending wa-04 manual review when wa-04 reacts with ✅/👍 (PASS), ⚠️ (PARTIAL), or ❌/👎 (FAIL)
    const rxReaction = (msg.message as { reactionMessage?: { text?: string | null; key?: { id?: string | null } | null } } | null | undefined)
      ?.reactionMessage;
    const rxEmoji = typeof rxReaction?.text === 'string' ? rxReaction.text.trim() : '';
    const rxTargetMsgId = typeof rxReaction?.key?.id === 'string' ? rxReaction.key.id : '';
    const mappedOutcome = rxEmoji && rxTargetMsgId ? REACTION_OUTCOME_MAP[rxEmoji] : undefined;
    if (mappedOutcome && !msg.key?.fromMe) {
      const targetsMap = this.opts.approvals.loadAllTargets();
      const botIds = new Set<string>();
      for (const a of ['wa-01', 'wa-02', 'wa-03'] as const) {
        const mapped = normalizeBareJid(targetsMap[a]);
        if (mapped) botIds.add(mapped);
        const w = this.workers.get(a);
        if (w) {
          const id = w.adapter.getSelfIdentity();
          const j = normalizeBareJid(id.jid);
          const l = normalizeBareJid(id.lid);
          if (j) botIds.add(j);
          if (l) botIds.add(l);
        }
      }
      const reactorJid = normalizeBareJid(msg.key?.participant ?? msg.key?.remoteJid);
      if (!reactorJid || !botIds.has(reactorJid)) {
        let pendingRow = this.opts.db.db
          .prepare(
            `SELECT ticket_id, case_id FROM manual_reviews
             WHERE message_id = ? AND status = 'PENDING_OWNER_OBSERVATION'
             ORDER BY created_at DESC LIMIT 1`
          )
          .get(rxTargetMsgId) as { ticket_id: string; case_id: string } | undefined;

        if (!pendingRow) {
          const corr = this.correlations.get(rxTargetMsgId);
          if (corr?.runId) {
            pendingRow = this.opts.db.db
              .prepare(
                `SELECT ticket_id, case_id FROM manual_reviews
                 WHERE run_id = ? AND status = 'PENDING_OWNER_OBSERVATION'
                 ORDER BY created_at DESC LIMIT 1`
              )
              .get(corr.runId) as { ticket_id: string; case_id: string } | undefined;
          }
        }

        if (pendingRow) {
          const submitted = this.submitManualReview({
            ticketId: pendingRow.ticket_id,
            observedOutcome: mappedOutcome,
            clientPlatform: 'wa-04 Reaction Auto-Verdict',
            notes: `Auto-verified via WA emoji (${rxEmoji})`
          });
          if (submitted.ok) {
            this.opts.emitEvent({
              category: 'runs',
              type: 'live.review.auto_verified',
              alias: 'wa-04',
              message: `Auto-verified ${pendingRow.case_id} (${pendingRow.ticket_id}) as ${mappedOutcome} via WA reaction ${rxEmoji}`,
              data: { ticketId: pendingRow.ticket_id, caseId: pendingRow.case_id, observedOutcome: mappedOutcome, emoji: rxEmoji }
            });
          }
        }
      }
    }

    this.opts.emitEvent({
      category: 'proto',
      type: 'live.message.detected',
      alias: worker.alias,
      message: `${worker.alias} (${worker.engineRole}) detected ${inspection.primaryType} [${inspection.encodedBytes}B, tags=${inspection.wireFieldNumbers.join(',') || 'none'}]`,
      data: {
        messageId: msgId,
        primaryType: inspection.primaryType,
        encodedBytes: inspection.encodedBytes,
        wireFieldNumbers: inspection.wireFieldNumbers,
        unknownFieldNumbers: inspection.unknownFieldNumbers,
        parity: targetEntry?.diff.parity ?? 'SINGLE_OBSERVER',
        fromMe: Boolean(msg.key?.fromMe),
        upsertType
      }
    });
  }

  public async startWorker(alias: LiveWorkerAlias): Promise<{
    ok: boolean;
    statusCode: number;
    alias: LiveWorkerAlias;
    engineRole?: StagedRole;
    maskedSelfJid?: string | null;
    error?: string;
  }> {
    const gate = this.assertLiveGateOpen();
    if (!gate.ok) {
      return { ok: false, statusCode: gate.statusCode, alias, error: gate.reason };
    }
    if (this.opts.isPairingActive(alias)) {
      return { ok: false, statusCode: 409, alias, error: `${alias} pairing session currently active` };
    }

    const sessionDir = path.join(path.resolve(this.opts.stateDir), 'sessions', alias);
    const meta = inspectSessionCredsMetadata(sessionDir);
    if (!meta.resumable) {
      return { ok: false, statusCode: 400, alias, error: `${alias} has no linked credentials yet` };
    }

    if (this.workers.has(alias)) {
      await this.stopWorker(alias);
    }

    const engineRole = ALIAS_TO_ROLE[alias];
    const staged = ensureImmutableEngineStaged({
      role: engineRole,
      runtimeRootDir: path.join(path.resolve(this.opts.stateDir), 'runtime'),
      workspaceRoot: this.workspaceRoot
    });

    const m = this.opts.approvals.loadManifest();
    const binding = m.engineBindings[alias];
    if (binding?.tarballSha256 && binding.tarballSha256 !== staged.tarballSha256) {
      return {
        ok: false,
        statusCode: 403,
        alias,
        error: `BLOCKED_LIVE: engineBindings digest mismatch for ${alias}`
      };
    }

    const handle = await this.buildWorkerHandle({
      alias,
      engineRole,
      sessionDir,
      version: staged.version,
      tarballSha256: staged.tarballSha256,
      entryJsPath: staged.entryJsPath
    });

    const worker: ActiveWorker = {
      alias,
      engineRole,
      adapter: handle.adapter,
      engineProtoMessage: handle.engineProtoMessage,
      parseInteractiveResponse: handle.parseInteractiveResponse,
      version: handle.version,
      tarballSha256: handle.tarballSha256,
      connectedAt: new Date().toISOString(),
      rxCount: 0,
      txCount: 0,
      lastError: null,
      unsubs: []
    };

    const unsubRaw = handle.adapter.onRawMessage((msg, upsertType) => {
      void this.handleInboundRawMessage(worker, msg, upsertType);
    });
    const unsubEvents = handle.adapter.subscribe((ev) => {
      if (ev.kind === 'message.ack' && ev.messageId && ev.ackStatus) {
        const entry = this.correlations.get(ev.messageId);
        if (entry) {
          entry.acks.push({ alias, status: ev.ackStatus, at: new Date().toISOString() });
          this.opts.emitEvent({
            category: 'runs',
            type: 'live.receipt.correlated',
            alias,
            message: `${alias} observed receipt=${ev.ackStatus} for ${ev.messageId.slice(0, 14)}`,
            data: { messageId: ev.messageId, ackStatus: ev.ackStatus }
          });
        }
      } else if (ev.kind === 'presence.updated') {
        this.opts.emitEvent({
          category: 'lifecycle',
          type: 'live.presence.observed',
          alias,
          message: `${alias} observed presence.update`,
          data: { chatJidRedacted: ev.chatJidRedacted }
        });
      }
    });
    worker.unsubs.push(unsubRaw, unsubEvents);

    try {
      const ac = new AbortController();
      await handle.adapter.start({
        runId: `live-worker-${alias}-${Date.now()}`,
        caseId: 'live-worker-boot',
        signal: ac.signal,
        deadlineMs: 45_000
      });

      const identity = handle.adapter.getSelfIdentity();
      const bareSelfJid = normalizeBareJid(identity.jid);
      if (bareSelfJid) {
        this.opts.approvals.setTargetMapping(alias, bareSelfJid);
      }

      this.workers.set(alias, worker);
      this.opts.accounts.transitionState(alias, 'CONNECTED');
      this.opts.emitEvent({
        category: 'lifecycle',
        type: 'live.worker.started',
        alias,
        message: `${alias} (${engineRole}) live worker connected (${identity.jid ? maskJid(identity.jid) : 'jid-pending'})`
      });

      return {
        ok: true,
        statusCode: 200,
        alias,
        engineRole,
        maskedSelfJid: identity.jid ? maskJid(identity.jid) : null
      };
    } catch (err) {
      for (const fn of worker.unsubs) fn();
      const message = err instanceof Error ? err.message : String(err);
      await handle.adapter
        .stop({
          runId: `live-worker-err-${alias}`,
          caseId: 'cleanup',
          signal: new AbortController().signal,
          deadlineMs: 3000
        })
        .catch(() => {});
      this.opts.emitEvent({
        category: 'lifecycle',
        type: 'live.worker.failed',
        alias,
        message: `${alias} live worker start failed: ${message}`
      });
      return { ok: false, statusCode: 500, alias, error: message };
    }
  }

  public async startAllWorkers(): Promise<{ results: Array<Awaited<ReturnType<LiveMultiAccountLabService['startWorker']>>> }> {
    const results: Array<Awaited<ReturnType<LiveMultiAccountLabService['startWorker']>>> = [];
    for (const alias of ['wa-01', 'wa-02', 'wa-03'] as const) {
      results.push(await this.startWorker(alias));
    }
    return { results };
  }

  public async stopWorker(alias: LiveWorkerAlias): Promise<{ alias: LiveWorkerAlias; stopped: boolean }> {
    const worker = this.workers.get(alias);
    if (!worker) return { alias, stopped: false };
    this.workers.delete(alias);
    for (const fn of worker.unsubs) fn();
    try {
      await worker.adapter.stop({
        runId: `live-stop-${alias}-${Date.now()}`,
        caseId: 'live-worker-stop',
        signal: new AbortController().signal,
        deadlineMs: 5000
      });
    } catch {
      // Ignore stop failures on already-closed socket
    }
    this.opts.emitEvent({
      category: 'lifecycle',
      type: 'live.worker.stopped',
      alias,
      message: `${alias} live worker disconnected cleanly`
    });
    return { alias, stopped: true };
  }

  public async stopAllWorkers(): Promise<void> {
    for (const alias of [...this.workers.keys()]) {
      await this.stopWorker(alias);
    }
  }

  public async listDiscoveredGroups(): Promise<{ ok: boolean; statusCode: number; groups?: DiscoveredGroupView[]; error?: string }> {
    const gate = this.assertLiveGateOpen();
    if (!gate.ok) return { ok: false, statusCode: gate.statusCode, error: gate.reason };

    const worker = this.workers.get('wa-01') ?? [...this.workers.values()][0];
    if (!worker) {
      return { ok: false, statusCode: 400, error: 'Start at least one live worker before scanning WhatsApp groups' };
    }

    const rawGroups = await worker.adapter.listParticipatingGroups();
    const targets = this.opts.approvals.loadAllTargets();
    const knownAccountJids = new Set(
      (['wa-01', 'wa-02', 'wa-03', 'wa-04'] as const)
        .map((a) => targets[a])
        .filter((v): v is string => Boolean(v))
    );
    const currentGroupJid = targets['test-group-01'] ?? null;

    const groups: DiscoveredGroupView[] = rawGroups
      .map((g) => {
        const overlap = g.participantJids.filter((jid) => knownAccountJids.has(jid)).length;
        return {
          groupJid: g.id,
          maskedJid: maskJid(g.id),
          subject: g.subject,
          participantCount: g.participantCount,
          labMemberOverlapCount: overlap,
          isSelected: currentGroupJid === g.id
        };
      })
      .sort((a, b) => b.labMemberOverlapCount - a.labMemberOverlapCount || a.subject.localeCompare(b.subject));

    return { ok: true, statusCode: 200, groups };
  }

  public selectExistingGroup(groupJid: string): { ok: boolean; statusCode: number; maskedJid?: string; error?: string } {
    if (!/^[a-zA-Z0-9._-]+@g\.us$/.test(groupJid.trim())) {
      return { ok: false, statusCode: 400, error: 'Invalid group JID (expected ...@g.us)' };
    }
    const clean = groupJid.trim();
    this.opts.approvals.setTargetMapping('test-group-01', clean);
    this.opts.emitEvent({
      category: 'lifecycle',
      type: 'live.group.selected',
      message: `Registered shared lab group test-group-01 (${maskJid(clean)})`
    });
    return { ok: true, statusCode: 200, maskedJid: maskJid(clean) };
  }

  public saveObserverTarget(phoneDigits: string): { ok: boolean; statusCode: number; maskedJid?: string; error?: string } {
    const cleanDigits = phoneDigits.replace(/\D/g, '');
    if (cleanDigits.length < 7 || cleanDigits.length > 15) {
      return { ok: false, statusCode: 400, error: 'Phone digits must contain 7 to 15 numeric digits' };
    }
    const jid = `${cleanDigits}@s.whatsapp.net`;
    this.opts.approvals.setTargetMapping('wa-04', jid);
    this.opts.emitEvent({
      category: 'lifecycle',
      type: 'live.observer.target_saved',
      alias: 'wa-04',
      message: `Saved wa-04 observer target (${maskJid(jid)})`
    });
    return { ok: true, statusCode: 200, maskedJid: maskJid(jid) };
  }

  public async createLabGroup(params: { subject?: string; includeObserver?: boolean }): Promise<{
    ok: boolean;
    statusCode: number;
    maskedJid?: string;
    subject?: string;
    participantCount?: number;
    error?: string;
  }> {
    const gate = this.assertLiveGateOpen();
    if (!gate.ok) return { ok: false, statusCode: gate.statusCode, error: gate.reason };

    const m = this.opts.approvals.loadManifest();
    if (!m.allowStateChanges || !m.manualActionsAllowed.includes('group_setup')) {
      return { ok: false, statusCode: 403, error: 'BLOCKED_LIVE: group_setup state change not authorized in manifest' };
    }

    const wa01 = this.workers.get('wa-01');
    if (!wa01) {
      return { ok: false, statusCode: 400, error: 'wa-01 live worker must be connected to create closed lab group' };
    }

    const targets = this.opts.approvals.loadAllTargets();
    const participants: string[] = [];
    for (const alias of ['wa-02', 'wa-03'] as const) {
      if (targets[alias]) participants.push(targets[alias]!);
    }
    if (params.includeObserver !== false && targets['wa-04']) {
      participants.push(targets['wa-04']);
    }
    const uniqueParticipants = [...new Set(participants)];
    if (uniqueParticipants.length === 0) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Start wa-02 / wa-03 workers (or save wa-04 observer number) first so lab group includes only lab members'
      };
    }

    const subject = (params.subject?.trim() || 'KAGE Lab Protobuf Test').slice(0, 64);
    const created = await wa01.adapter.createTestGroup(subject, uniqueParticipants);
    this.opts.approvals.setTargetMapping('test-group-01', created.id);
    this.opts.emitEvent({
      category: 'lifecycle',
      type: 'live.group.created',
      alias: 'wa-01',
      message: `Created closed lab group test-group-01 (${maskJid(created.id)}, ${created.participantCount} members)`
    });
    return {
      ok: true,
      statusCode: 200,
      maskedJid: maskJid(created.id),
      subject: created.subject,
      participantCount: created.participantCount
    };
  }

  private findTargetMessageForScenario(scenarioId: string, senderAlias: LiveWorkerAlias, explicitId?: string): string | null {
    if (explicitId?.trim()) return explicitId.trim();
    const orderedIds = [...this.correlationOrder].reverse();
    if (scenarioId === 'MSG-EDIT-001' || scenarioId === 'MSG-DELETE-001') {
      for (const id of orderedIds) {
        const entry = this.correlations.get(id);
        if (!entry || entry.deleted) continue;
        if (entry.senderAlias === senderAlias) return entry.messageId;
      }
      return null;
    }

    // Prefer visible text/rich-card/image messages over interactive/protocol frames when pinning, keeping, quoting, or reacting
    const PREFERRED_TARGET_SCENARIOS = new Set(['MSG-TEXT-001', 'MSG-QUOTE-001', 'MSG-MENTION-001', 'MSG-RICH-CARD-001', 'MED-IMAGE-001']);
    for (const id of orderedIds) {
      const entry = this.correlations.get(id);
      if (!entry || entry.deleted) continue;
      if (PREFERRED_TARGET_SCENARIOS.has(entry.scenarioId)) return entry.messageId;
    }
    for (const id of orderedIds) {
      const entry = this.correlations.get(id);
      if (entry && !entry.deleted) return entry.messageId;
    }
    return null;
  }

  public async executeLiveScenario(params: {
    scenarioId: string;
    from: LiveWorkerAlias;
    to: 'wa-01' | 'wa-02' | 'wa-03' | 'wa-04' | 'test-group-01';
    targetMessageId?: string;
    textOverride?: string;
    sendPresenceFirst?: boolean;
  }): Promise<{ ok: boolean; statusCode: number; run?: Record<string, unknown>; error?: string }> {
    const scenario = BUILTIN_SCENARIOS.find((s) => s.id === params.scenarioId);
    if (!scenario) {
      return { ok: false, statusCode: 400, error: `Unknown scenarioId: ${params.scenarioId}` };
    }

    const gate = this.assertLiveGateOpen();
    if (!gate.ok) {
      return { ok: false, statusCode: gate.statusCode, error: gate.reason };
    }

    const worker = this.workers.get(params.from);
    if (!worker) {
      return { ok: false, statusCode: 400, error: `Live worker ${params.from} is not running` };
    }

    const targetJid = this.opts.approvals.resolveTargetJid(params.to);
    if (!targetJid) {
      return {
        ok: false,
        statusCode: 400,
        error: `Target alias ${params.to} is not configured yet (start worker or select/create test-group-01)`
      };
    }

    const needsTargetMsg =
      params.scenarioId === 'MSG-QUOTE-001' ||
      params.scenarioId === 'MSG-REACT-001' ||
      params.scenarioId === 'MSG-KEEP-001' ||
      params.scenarioId === 'MSG-PIN-001' ||
      params.scenarioId === 'MSG-EDIT-001' ||
      params.scenarioId === 'MSG-DELETE-001';
    const resolvedTargetMsgId = needsTargetMsg
      ? this.findTargetMessageForScenario(params.scenarioId, params.from, params.targetMessageId)
      : null;

    if (needsTargetMsg && !resolvedTargetMsgId) {
      return {
        ok: false,
        statusCode: 400,
        error: `No prior correlated message found for ${params.scenarioId} from ${params.from}; send MSG-TEXT-001 first`
      };
    }

    const targetCorrelation = resolvedTargetMsgId ? this.correlations.get(resolvedTargetMsgId) : undefined;
    const targetsMap = this.opts.approvals.loadAllTargets();
    const resolvedTargetParticipant = normalizeBareJid(
      targetCorrelation?.senderParticipantJid ??
        (targetCorrelation ? targetsMap[targetCorrelation.senderAlias] : undefined)
    );

    const requiresStateChange =
      scenario.operation.kind !== 'health.ping' && scenario.operation.kind !== 'group.metadata';

    const auth = this.opts.approvals.authorizeLiveOperation({
      db: this.opts.db,
      accountAlias: params.from,
      targetAlias: params.to,
      scenarioId: scenario.id,
      requiresStateChange
    });
    if (!auth.allowed) {
      return { ok: false, statusCode: 403, error: `BLOCKED_LIVE: ${auth.reason}` };
    }

    const runId = `run-${crypto.randomUUID().slice(0, 12)}`;
    const nowIso = new Date().toISOString();
    const spec = this.opts.orchestrator.getBuildSpec(worker.engineRole);

    this.opts.db.db
      .prepare(
        `INSERT INTO runs (run_id, case_id, mode, engine_role, account_alias, build_commit, build_digest, status, idempotency_key, created_at, updated_at)
         VALUES (?, ?, 'live', ?, ?, ?, ?, 'RUNNING', ?, ?, ?)`
      )
      .run(
        runId,
        scenario.id,
        worker.engineRole,
        params.to,
        spec.gitCommit,
        spec.digestSha256,
        `live:${scenario.id}:${params.from}:${runId}`,
        nowIso,
        nowIso
      );

    let opPayload: Record<string, unknown>;
    if (scenario.operation.kind === 'send.text') {
      const mentions = scenario.operation.mentionsLabPeers
        ? (['wa-01', 'wa-02', 'wa-03', 'wa-04'] as const)
            .filter((a) => a !== params.from && Boolean(targetsMap[a]))
            .map((a) => targetsMap[a]!)
        : undefined;
      opPayload = {
        kind: 'send.text',
        to: targetJid,
        text: params.textOverride?.trim() || `${scenario.operation.text} (${params.from}/${worker.engineRole})`,
        ...(resolvedTargetMsgId
          ? {
              quoteId: resolvedTargetMsgId,
              ...(resolvedTargetParticipant ? { quoteParticipant: resolvedTargetParticipant } : {}),
              quoteText: targetCorrelation?.previewText ?? '[SYNTHETIC] quoted message'
            }
          : {}),
        ...(mentions && mentions.length > 0 ? { mentions } : {})
      };
    } else if (scenario.operation.kind === 'send.poll') {
      opPayload = {
        kind: 'send.poll',
        to: targetJid,
        name: `${scenario.operation.name} (${params.from})`,
        options: scenario.operation.options,
        selectableCount: scenario.operation.selectableCount ?? 1
      };
    } else if (scenario.operation.kind === 'send.native_flow') {
      if (scenario.operation.modeVariant === 'list') {
        opPayload = {
          kind: 'send.native_flow',
          to: targetJid,
          headerTitle: 'ZoBaileys NativeFlow List',
          bodyText: `${scenario.operation.bodyText} (${params.from}/${worker.engineRole})`,
          footer: 'Project KAGE Lab',
          fallbackAllowed: false,
          buttons: [],
          list: {
            buttonText: 'Open Menu',
            sections: [
              {
                title: 'Feature Checks',
                rows: [
                  { id: 'row-nf', title: 'NativeFlow Buttons', description: 'Verify interactive buttons' },
                  { id: 'row-car', title: 'Carousel Cards', description: 'Verify card container' }
                ]
              }
            ]
          }
        };
      } else if (scenario.operation.modeVariant === 'cta_call') {
        opPayload = {
          kind: 'send.native_flow',
          to: targetJid,
          headerTitle: 'ZoBaileys NativeFlow CTA',
          bodyText: `${scenario.operation.bodyText} (${params.from}/${worker.engineRole})`,
          footer: 'Project KAGE Lab',
          fallbackAllowed: false,
          buttons: [
            { type: 'call', id: 'kage-call-1', displayText: 'Call Lab Test', phoneNumber: '+628000000000' },
            { type: 'location', id: 'kage-loc-1', displayText: 'Share Location' },
            { type: 'reply', id: 'kage-cta-ok', displayText: 'Confirm CTA' }
          ]
        };
      } else {
        opPayload = {
          kind: 'send.native_flow',
          to: targetJid,
          headerTitle: 'ZoBaileys NativeFlow Buttons',
          bodyText: `${scenario.operation.bodyText} (${params.from}/${worker.engineRole})`,
          footer: 'Project KAGE Lab',
          fallbackAllowed: false,
          buttons: [
            { type: 'reply', id: 'kage-opt-pass', displayText: 'Pass Render' },
            { type: 'copy', id: 'kage-opt-copy', displayText: 'Copy Code', copyCode: 'KAGE-PROTO-OK' },
            { type: 'url', id: 'kage-opt-url', displayText: 'Control Panel', url: 'https://kgwa.itsfaiz.my.id' }
          ]
        };
      }
    } else if (scenario.operation.kind === 'send.carousel') {
      opPayload = {
        kind: 'send.carousel',
        to: targetJid,
        bodyText: `${scenario.operation.bodyText} (${params.from}/${worker.engineRole})`,
        cardImageBase64: SYNTHETIC_1X1_PNG_B64,
        fallbackAllowed: false,
        cards: [
          {
            headerTitle: 'Card 1 — Core Protobuf',
            body: 'Verify multi-card InteractiveMessage schema',
            footer: 'wa-04 visual check',
            buttons: [{ type: 'reply', id: 'car-1', displayText: 'Rendered OK' }]
          },
          {
            headerTitle: 'Card 2 — Control Center',
            body: 'Verify CTA URL inside carousel card',
            footer: 'Project KAGE',
            buttons: [{ type: 'url', id: 'car-2', displayText: 'Open Lab', url: 'https://kgwa.itsfaiz.my.id' }]
          }
        ]
      };
    } else if (scenario.operation.kind === 'send.ai_rich') {
      opPayload = {
        kind: 'send.ai_rich',
        to: targetJid,
        title: `${scenario.operation.title} (${params.from}/${worker.engineRole})`,
        codeLanguage: 'ts',
        code: 'export const status = "ZoBaileys AI Rich Block OK";',
        tableRows: [
          { heading: true, cells: ['Engine', 'Role', 'Status'] },
          { cells: [params.from, worker.engineRole, 'LIVE_TEST'] }
        ],
        fallbackAllowed: false
      };
    } else if (scenario.operation.kind === 'send.location') {
      opPayload = {
        kind: 'send.location',
        to: targetJid,
        latitude: scenario.operation.latitude,
        longitude: scenario.operation.longitude,
        name: `${scenario.operation.name} (${params.from})`,
        ...(scenario.operation.address ? { address: scenario.operation.address } : {})
      };
    } else if (scenario.operation.kind === 'send.contact') {
      opPayload = {
        kind: 'send.contact',
        to: targetJid,
        displayName: scenario.operation.displayName,
        vcard: 'BEGIN:VCARD\nVERSION:3.0\nFN:KAGE Synthetic Lab Bot\nORG:Project KAGE Lab;\nTEL;type=CELL;type=VOICE;waid=00000000000:+00000000000\nEND:VCARD'
      };
    } else if (scenario.operation.kind === 'send.event') {
      opPayload = {
        kind: 'send.event',
        to: targetJid,
        name: `${scenario.operation.name} (${params.from})`,
        ...(scenario.operation.description ? { description: scenario.operation.description } : {}),
        startTimeSec: Math.floor(Date.now() / 1000) + 3600
      };
    } else if (scenario.operation.kind === 'send.keep_in_chat') {
      opPayload = {
        kind: 'send.keep_in_chat',
        to: targetJid,
        targetMessageId: resolvedTargetMsgId!,
        targetFromMe: targetCorrelation ? targetCorrelation.senderAlias === params.from : true,
        ...(resolvedTargetParticipant ? { targetParticipant: resolvedTargetParticipant } : {}),
        keep: scenario.operation.keep
      };
    } else if (scenario.operation.kind === 'send.order') {
      opPayload = {
        kind: 'send.order',
        to: targetJid,
        orderId: scenario.operation.orderId,
        orderTitle: `${scenario.operation.orderTitle} (${params.from})`,
        itemCount: scenario.operation.itemCount,
        totalAmount1000: 15000,
        totalCurrencyCode: 'IDR',
        fallbackAllowed: false
      };
    } else if (scenario.operation.kind === 'send.media') {
      if (scenario.operation.mediaKind === 'image') {
        opPayload = {
          kind: 'send.media',
          to: targetJid,
          mediaKind: 'image',
          mimeType: 'image/png',
          dataBase64: SYNTHETIC_1X1_PNG_B64,
          caption: `${scenario.operation.caption ?? '[SYNTHETIC] Image'} (${params.from})`
        };
      } else {
        opPayload = {
          kind: 'send.media',
          to: targetJid,
          mediaKind: 'document',
          mimeType: 'text/plain',
          dataBase64: Buffer.from(
            `Project KAGE Synthetic Lab Document (${params.from}/${worker.engineRole})\nVerified inside test-group-01.\n`,
            'utf8'
          ).toString('base64'),
          fileName: scenario.operation.fileName ?? 'kage-synthetic.txt',
          caption: `${scenario.operation.caption ?? '[SYNTHETIC] Document'} (${params.from})`
        };
      }
    } else if (scenario.operation.kind === 'send.pin_in_chat') {
      opPayload = {
        kind: 'send.pin_in_chat',
        to: targetJid,
        targetMessageId: resolvedTargetMsgId!,
        targetFromMe: targetCorrelation ? targetCorrelation.senderAlias === params.from : true,
        ...(resolvedTargetParticipant ? { targetParticipant: resolvedTargetParticipant } : {}),
        pin: scenario.operation.pin,
        durationSeconds: scenario.operation.durationSeconds
      };
    } else if (scenario.operation.kind === 'send.rich_card') {
      const mentions = (['wa-01', 'wa-02', 'wa-03', 'wa-04'] as const)
        .filter((a) => a !== params.from && Boolean(targetsMap[a]))
        .map((a) => targetsMap[a]!);
      opPayload = {
        kind: 'send.rich_card',
        to: targetJid,
        text: params.textOverride?.trim() || `${scenario.operation.text} (${params.from}/${worker.engineRole})`,
        title: scenario.operation.title,
        ...(scenario.operation.body ? { body: scenario.operation.body } : {}),
        sourceUrl: 'https://kgwa.itsfaiz.my.id',
        isForwarded: scenario.operation.isForwarded ?? true,
        ...(mentions.length > 0 ? { mentions } : {})
      };
    } else if (scenario.operation.kind === 'send.voice_note') {
      opPayload = {
        kind: 'send.voice_note',
        to: targetJid,
        dataBase64: SYNTHETIC_OGG_OPUS_B64,
        seconds: scenario.operation.seconds
      };
    } else if (scenario.operation.kind === 'send.sticker') {
      opPayload = {
        kind: 'send.sticker',
        to: targetJid,
        dataBase64: SYNTHETIC_1X1_WEBP_B64,
        isAnimated: scenario.operation.isAnimated
      };
    } else if (scenario.operation.kind === 'send.view_once') {
      opPayload = {
        kind: 'send.view_once',
        to: targetJid,
        mediaKind: 'image',
        mimeType: 'image/png',
        dataBase64: SYNTHETIC_1X1_PNG_B64,
        caption: `${scenario.operation.caption ?? '[SYNTHETIC] ViewOnce Photo'} (${params.from})`
      };
    } else if (scenario.operation.kind === 'send.album') {
      opPayload = {
        kind: 'send.album',
        to: targetJid,
        items: Array.from({ length: scenario.operation.itemCount }, (_v, idx) => ({
          mediaKind: 'image',
          mimeType: 'image/png',
          dataBase64: SYNTHETIC_1X1_PNG_B64,
          caption: `[SYNTHETIC] Album item ${idx + 1} (${params.from})`
        }))
      };
    } else if (scenario.operation.kind === 'send.reaction') {
      opPayload = {
        kind: 'send.reaction',
        to: targetJid,
        targetMessageId: resolvedTargetMsgId!,
        emoji: scenario.operation.emoji
      };
    } else if (scenario.operation.kind === 'send.edit') {
      opPayload = {
        kind: 'send.edit',
        to: targetJid,
        targetMessageId: resolvedTargetMsgId!,
        newText: params.textOverride?.trim() || `${scenario.operation.newText} (${params.from})`
      };
    } else if (scenario.operation.kind === 'send.delete') {
      opPayload = {
        kind: 'send.delete',
        to: targetJid,
        targetMessageId: resolvedTargetMsgId!,
        fromMe: true
      };
    } else if (scenario.operation.kind === 'group.metadata') {
      opPayload = { kind: 'group.metadata', to: targetJid };
    } else {
      opPayload = { kind: 'health.ping' };
    }

    const t0 = Date.now();
    if (params.sendPresenceFirst && scenario.operation.kind !== 'health.ping' && scenario.operation.kind !== 'group.metadata') {
      await worker.adapter.sendPresence('composing', targetJid).catch(() => {});
    }

    const res = await worker.adapter.perform(opPayload, {
      runId,
      caseId: scenario.id,
      signal: new AbortController().signal,
      deadlineMs: 15_000
    });

    if (params.sendPresenceFirst && scenario.operation.kind !== 'health.ping' && scenario.operation.kind !== 'group.metadata') {
      await worker.adapter.sendPresence('paused', targetJid).catch(() => {});
    }

    worker.txCount += 1;

    let correlation: LiveCorrelationEntry | null = null;
    if (res.messageId) {
      const selfParticipantJid = normalizeBareJid(worker.adapter.getSelfIdentity().jid) ?? normalizeBareJid(targetsMap[params.from]);
      const sentPreviewText =
        typeof opPayload.text === 'string'
          ? opPayload.text.slice(0, 240)
          : undefined;
      correlation = this.ensureCorrelationEntry({
        messageId: res.messageId,
        runId,
        scenarioId: scenario.id,
        senderAlias: params.from,
        ...(selfParticipantJid ? { senderParticipantJid: selfParticipantJid } : {}),
        ...(sentPreviewText ? { previewText: sentPreviewText } : {}),
        targetAlias: params.to
      });
      if (scenario.operation.kind === 'send.delete' && resolvedTargetMsgId) {
        const deletedEntry = this.correlations.get(resolvedTargetMsgId);
        if (deletedEntry) deletedEntry.deleted = true;
      }

      const expectedPeerCount = Math.max(0, this.workers.size - 1);
      if (expectedPeerCount > 0 && this.correlationWaitMs > 0) {
        const deadline = Date.now() + this.correlationWaitMs;
        while (Date.now() < deadline) {
          const peerDetections = correlation.observations.filter((o) => o.alias !== params.from).length;
          if (peerDetections >= expectedPeerCount) break;
          await new Promise((r) => setTimeout(r, 80));
        }
      }
    }

    const elapsedMs = Date.now() - t0;
    const baseStatus: JobRunStatus =
      res.status === 'accepted' || res.status === 'delivered'
        ? 'SUCCEEDED'
        : res.status === 'ambiguous' || res.status === 'unknown'
          ? 'INCONCLUSIVE'
          : 'FAILED';

    let finalStatus: JobRunStatus = baseStatus;
    let manualTicketId: string | null = null;
    if (baseStatus === 'SUCCEEDED' && scenario.requiresManualReview) {
      finalStatus = 'WAITING_MANUAL_REVIEW';
      manualTicketId = `mr-${crypto.randomUUID().slice(0, 10)}`;
      const mrNow = new Date().toISOString();
      this.opts.db.db
        .prepare(
          `INSERT INTO manual_reviews (ticket_id, run_id, case_id, observer_alias, status, message_id, created_at, updated_at)
           VALUES (?, ?, ?, 'wa-04', 'PENDING_OWNER_OBSERVATION', ?, ?, ?)`
        )
        .run(manualTicketId, runId, scenario.id, res.messageId ?? null, mrNow, mrNow);
    }

    const assertions = [
      {
        id: 'live_dispatch',
        status: baseStatus === 'SUCCEEDED' ? 'PASS' : 'FAIL',
        detail: res.reasonCode ?? res.stage ?? res.status
      }
    ];
    if (correlation) {
      const peerObs = correlation.observations.filter((o) => o.alias !== params.from);
      assertions.push({
        id: 'cross_engine_mutual_detection',
        status: peerObs.length > 0 ? 'PASS' : 'WARN',
        detail: `peers=${peerObs.length} parity=${correlation.diff.parity}`
      });
    }

    for (const a of assertions) {
      this.opts.db.db
        .prepare('INSERT INTO assertions (assertion_id, run_id, name, status, detail, recorded_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(`asrt-${crypto.randomUUID().slice(0, 12)}`, runId, a.id, a.status, a.detail ?? null, new Date().toISOString());
    }

    const evidenceId = `ev-${runId}`;
    this.opts.db.insertSanitizedEvidence({
      evidenceId,
      runId,
      kind: 'live-multi-account-execution',
      quality: 'direct',
      payload: {
        senderAlias: params.from,
        senderEngine: worker.engineRole,
        targetAlias: params.to,
        operationKind: scenario.operation.kind,
        status: finalStatus,
        stage: res.stage ?? null,
        messageId: res.messageId ?? null,
        usedFallback: Boolean(res.usedFallback),
        reasonCode: res.reasonCode ?? null,
        errorMessage: res.errorMessage ?? null,
        evidence: res.evidence,
        protoDiff: correlation?.diff ?? null,
        observations: correlation?.observations ?? [],
        acks: correlation?.acks ?? [],
        manualTicketId
      }
    });

    this.opts.db.db
      .prepare('UPDATE runs SET status = ?, reason = ?, duration_ms = ?, updated_at = ? WHERE run_id = ?')
      .run(finalStatus, res.errorMessage ?? res.reasonCode ?? null, elapsedMs, new Date().toISOString(), runId);

    this.opts.db.db
      .prepare('INSERT INTO steps (step_id, run_id, step_name, status, duration_ms, detail_json, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(
        `step-${crypto.randomUUID()}`,
        runId,
        'live_cross_account_execute',
        finalStatus,
        elapsedMs,
        JSON.stringify({ from: params.from, to: params.to, messageId: res.messageId ?? null }),
        new Date().toISOString()
      );

    if (baseStatus === 'SUCCEEDED') {
      const peerCount = correlation ? correlation.observations.filter((o) => o.alias !== params.from).length : 0;
      this.opts.db.db
        .prepare("UPDATE features SET live_status = ?, updated_at = ? WHERE feature_id = ?")
        .run(peerCount > 0 ? 'DELIVERED_CROSS_ENGINE' : 'SERVER_ACCEPTED', new Date().toISOString(), scenario.featureId);
    }

    this.opts.emitEvent({
      category: 'runs',
      type: 'live.run.completed',
      alias: params.from,
      message: `${scenario.id} from ${params.from} -> ${params.to}: ${finalStatus}${correlation ? ` (peers=${correlation.observations.filter((o) => o.alias !== params.from).length}, parity=${correlation.diff.parity})` : ''}`,
      data: {
        runId,
        scenarioId: scenario.id,
        status: finalStatus,
        messageId: res.messageId ?? null,
        manualTicketId
      }
    });

    return {
      ok: true,
      statusCode: 200,
      run: {
        runId,
        scenarioId: scenario.id,
        from: params.from,
        to: params.to,
        status: finalStatus,
        reason: res.errorMessage ?? res.reasonCode ?? null,
        messageId: res.messageId ?? null,
        manualTicketId,
        correlation,
        evidenceRef: evidenceId
      }
    };
  }

  public async compareThreeEnginesLive(params: {
    scenarioId: string;
    to: 'wa-01' | 'wa-02' | 'wa-03' | 'wa-04' | 'test-group-01';
    textOverride?: string;
    sendPresenceFirst?: boolean;
  }): Promise<{ ok: boolean; statusCode: number; results?: Array<Record<string, unknown>>; error?: string }> {
    const activeAliases = (['wa-01', 'wa-02', 'wa-03'] as const).filter((a) => this.workers.has(a));
    if (activeAliases.length === 0) {
      return { ok: false, statusCode: 400, error: 'Start live workers before running 3-engine live comparison' };
    }

    const results: Array<Record<string, unknown>> = [];
    for (let i = 0; i < activeAliases.length; i++) {
      const alias = activeAliases[i]!;
      if (i > 0 && this.compareSpacingMs > 0) {
        await new Promise((r) => setTimeout(r, this.compareSpacingMs));
      }
      const single = await this.executeLiveScenario({
        scenarioId: params.scenarioId,
        from: alias,
        to: params.to,
        textOverride: params.textOverride,
        sendPresenceFirst: params.sendPresenceFirst
      });
      results.push(single.run ?? { from: alias, status: 'BLOCKED', error: single.error });
    }
    return { ok: true, statusCode: 200, results };
  }

  public async runGroupFeatureWave(params: {
    scenarioIds?: readonly string[];
    perStepDelayMs?: number;
  } = {}): Promise<{
    ok: boolean;
    statusCode: number;
    results?: Array<Record<string, unknown>>;
    haltedReason?: string;
    error?: string;
  }> {
    const gate = this.assertLiveGateOpen();
    if (!gate.ok) return { ok: false, statusCode: gate.statusCode, error: gate.reason };

    const groupJid = this.opts.approvals.resolveTargetJid('test-group-01');
    if (!groupJid) {
      return { ok: false, statusCode: 400, error: 'Select or create test-group-01 first before running group feature wave' };
    }

    const activeAliases = (['wa-01', 'wa-02', 'wa-03'] as const).filter((a) => this.workers.has(a));
    if (activeAliases.length === 0) {
      return { ok: false, statusCode: 400, error: 'Start live workers before running group feature wave' };
    }

    const defaultWaveIds = [
      'GRP-META-001',
      'MSG-TEXT-001',
      'MSG-MENTION-001',
      'MSG-QUOTE-001',
      'MSG-REACT-001',
      'MSG-LOCATION-001',
      'MSG-CONTACT-001',
      'MSG-POLL-MULTI-001',
      'MSG-EVENT-001',
      'MED-IMAGE-001',
      'RICH-NF-001',
      'RICH-LIST-001',
      'MED-DOC-001',
      'RICH-CAROUSEL-001',
      'RICH-AI-001'
    ];
    const requested = params.scenarioIds && params.scenarioIds.length > 0 ? params.scenarioIds : defaultWaveIds;
    const stepDelayMs = params.perStepDelayMs ?? this.compareSpacingMs;
    const minIntervalMs = this.opts.approvals.loadManifest().limits.minIntervalMs;

    const CANDIDATE_V3_ONLY_SCENARIOS = new Set([
      'MSG-PIN-001',
      'MSG-RICH-CARD-001',
      'RICH-CAROUSEL-001',
      'MED-STICKER-001',
      'MED-VIEWONCE-001',
      'MED-ALBUM-001',
      'RICH-CTA-CALL-001'
    ]);
    const ZOB_EXTENSION_SCENARIOS = new Set([
      'RICH-NF-001',
      'RICH-LIST-001',
      'RICH-AI-001',
      'BIZ-ORDER-001',
      'MSG-EVENT-001',
      'MSG-KEEP-001',
      'MED-PTT-001'
    ]);
    const zobAliases = activeAliases.filter((a) => a !== 'wa-03');
    const results: Array<Record<string, unknown>> = [];
    const lastSentByAlias = new Map<LiveWorkerAlias, number>();
    const pickLru = (candidates: readonly LiveWorkerAlias[]): LiveWorkerAlias | null => {
      if (candidates.length === 0) return null;
      return [...candidates].sort((a, b) => (lastSentByAlias.get(a) ?? 0) - (lastSentByAlias.get(b) ?? 0))[0]!;
    };
    let haltedReason: string | undefined;

    for (let i = 0; i < requested.length; i++) {
      if (this.opts.db.isKillSwitchActive()) {
        haltedReason = 'kill-switch-active';
        break;
      }

      const scenarioId = requested[i]!;
      let sender: LiveWorkerAlias | null = null;
      if (CANDIDATE_V3_ONLY_SCENARIOS.has(scenarioId)) {
        sender = activeAliases.includes('wa-01') ? 'wa-01' : null;
      } else if (ZOB_EXTENSION_SCENARIOS.has(scenarioId)) {
        sender = pickLru(zobAliases);
      } else if (scenarioId === 'MSG-EDIT-001' || scenarioId === 'MSG-DELETE-001') {
        const owners = activeAliases.filter((a) => Boolean(this.findTargetMessageForScenario(scenarioId, a)));
        sender = pickLru(owners.length > 0 ? owners : activeAliases);
      } else {
        sender = pickLru(activeAliases);
      }

      if (!sender) {
        results.push({
          scenarioId,
          from: 'none',
          ok: false,
          statusCode: 400,
          error: 'SKIPPED: requires ZoBaileys candidate/stable worker (not upstream)'
        });
        continue;
      }

      if (stepDelayMs > 0) {
        const lastAt = lastSentByAlias.get(sender);
        if (lastAt !== undefined) {
          const elapsed = Date.now() - lastAt;
          if (elapsed < minIntervalMs + 500) {
            await new Promise((r) => setTimeout(r, minIntervalMs + 500 - elapsed));
          }
        } else if (i > 0) {
          await new Promise((r) => setTimeout(r, stepDelayMs));
        }
      }

      const res = await this.executeLiveScenario({
        scenarioId,
        from: sender,
        to: 'test-group-01',
        sendPresenceFirst: scenarioId === 'MSG-TEXT-001'
      });
      lastSentByAlias.set(sender, Date.now());

      const item = res.run ?? { scenarioId, from: sender, to: 'test-group-01', status: 'BLOCKED', error: res.error };
      results.push(item);

      const errStr = String(res.error ?? (res.run as { reason?: string } | undefined)?.reason ?? '');
      if (/status=(401|403|405)|restricted|logged out/i.test(errStr)) {
        haltedReason = errStr;
        break;
      }
    }

    this.opts.emitEvent({
      category: 'runs',
      type: 'live.wave.completed',
      message: `Group feature wave finished (${results.length}/${requested.length} scenarios${haltedReason ? `, halted: ${haltedReason}` : ''})`
    });

    return { ok: true, statusCode: 200, results, ...(haltedReason ? { haltedReason } : {}) };
  }

  public buildFeatureScorecard(): Array<Record<string, unknown>> {
    const liveRuns = this.opts.db.db
      .prepare(
        `SELECT r.run_id, r.case_id, r.engine_role, r.status, r.reason, r.created_at,
                mr.status AS mr_status, mr.observed_outcome AS mr_outcome
         FROM runs r
         LEFT JOIN manual_reviews mr ON mr.run_id = r.run_id
         WHERE r.mode = 'live' AND r.account_alias = 'test-group-01'
         ORDER BY r.created_at DESC, r.rowid DESC`
      )
      .all() as Array<{
      run_id: string;
      case_id: string;
      engine_role: string;
      status: string;
      reason: string | null;
      mr_status: string | null;
      mr_outcome: string | null;
    }>;

    const latestByScenario = new Map<string, (typeof liveRuns)[number]>();
    for (const row of liveRuns) {
      if (!latestByScenario.has(row.case_id)) {
        latestByScenario.set(row.case_id, row);
      }
    }

    return BUILTIN_SCENARIOS.map((sc) => {
      const latest = latestByScenario.get(sc.id);
      const corr = [...this.correlations.values()].reverse().find((c) => c.scenarioId === sc.id && c.targetAlias === 'test-group-01');
      return {
        scenarioId: sc.id,
        featureId: sc.featureId,
        lastStatus: latest?.status ?? 'UNTESTED',
        lastEngine: latest?.engine_role ?? '-',
        reason: latest?.reason ?? null,
        crossEnginePeers: corr ? corr.observations.length : 0,
        wireParity: corr ? corr.diff.parity : '-',
        wireTags: corr ? corr.diff.discoveredWireTags : [],
        wa04ReviewStatus: latest?.mr_outcome ?? latest?.mr_status ?? (sc.requiresManualReview ? 'NEEDS_LIVE_RUN' : 'N/A')
      };
    });
  }

  public listManualReviews(): Array<Record<string, unknown>> {
    const rows = this.opts.db.db
      .prepare(
        `SELECT mr.ticket_id, mr.run_id, mr.case_id, mr.observer_alias, mr.status, mr.observed_outcome,
                mr.client_platform, mr.notes, mr.message_id, mr.created_at, mr.updated_at,
                r.engine_role
         FROM manual_reviews mr
         LEFT JOIN runs r ON r.run_id = mr.run_id
         ORDER BY CASE WHEN mr.status = 'PENDING_OWNER_OBSERVATION' THEN 0 ELSE 1 END, mr.created_at DESC, mr.rowid DESC
         LIMIT 30`
      )
      .all() as Array<Record<string, unknown>>;

    return rows.map((row) => {
      const sc = BUILTIN_SCENARIOS.find((s) => s.id === row.case_id);
      return {
        ...row,
        title: sc?.title ?? String(row.case_id ?? ''),
        lookFor: sc?.lookFor ?? null,
        expectedVisual: sc?.expectedVisual ?? null
      };
    });
  }

  public submitBulkManualReviews(params: {
    ticketIds: readonly string[];
    observedOutcome: 'PASS' | 'FAIL' | 'PARTIAL' | 'INCONCLUSIVE';
    clientPlatform: string;
    notes?: string;
  }): { ok: boolean; statusCode: number; updatedCount: number; reviews: Array<Record<string, unknown>> } {
    const reviews: Array<Record<string, unknown>> = [];
    for (const ticketId of params.ticketIds) {
      const out = this.submitManualReview({
        ticketId,
        observedOutcome: params.observedOutcome,
        clientPlatform: params.clientPlatform,
        notes: params.notes
      });
      if (out.ok && out.review) {
        reviews.push(out.review);
      }
    }
    return {
      ok: true,
      statusCode: 200,
      updatedCount: reviews.length,
      reviews
    };
  }

  public submitManualReview(params: {
    ticketId: string;
    observedOutcome: 'PASS' | 'FAIL' | 'PARTIAL' | 'INCONCLUSIVE';
    clientPlatform: string;
    notes?: string;
  }): { ok: boolean; statusCode: number; review?: Record<string, unknown>; error?: string } {
    const row = this.opts.db.db
      .prepare('SELECT ticket_id, run_id, case_id, status FROM manual_reviews WHERE ticket_id = ?')
      .get(params.ticketId) as { ticket_id: string; run_id: string; case_id: string; status: string } | undefined;

    if (!row) {
      return { ok: false, statusCode: 404, error: `Unknown ticketId: ${params.ticketId}` };
    }

    const nowIso = new Date().toISOString();
    const reviewStatus = `REVIEWED_${params.observedOutcome}`;
    const cleanNotes = params.notes?.trim().slice(0, 300) ?? '';
    const cleanPlatform = params.clientPlatform.trim().slice(0, 64);

    this.opts.db.db
      .prepare(
        `UPDATE manual_reviews
         SET status = ?, observed_outcome = ?, client_platform = ?, notes = ?, updated_at = ?
         WHERE ticket_id = ?`
      )
      .run(reviewStatus, params.observedOutcome, cleanPlatform, cleanNotes, nowIso, params.ticketId);

    const runStatus: JobRunStatus =
      params.observedOutcome === 'PASS'
        ? 'SUCCEEDED'
        : params.observedOutcome === 'FAIL'
          ? 'FAILED'
          : 'INCONCLUSIVE';
    this.opts.db.db
      .prepare('UPDATE runs SET status = ?, updated_at = ? WHERE run_id = ?')
      .run(runStatus, nowIso, row.run_id);

    const scenario = BUILTIN_SCENARIOS.find((s) => s.id === row.case_id);
    if (scenario) {
      this.opts.db.db
        .prepare('UPDATE features SET client_rendering_status = ?, updated_at = ? WHERE feature_id = ?')
        .run(`OWNER_${params.observedOutcome}`, nowIso, scenario.featureId);
    }

    this.opts.emitEvent({
      category: 'runs',
      type: 'live.review.submitted',
      alias: 'wa-04',
      message: `Observer wa-04 marked ${row.case_id} (${params.ticketId}) as ${params.observedOutcome} on ${cleanPlatform}`
    });

    return {
      ok: true,
      statusCode: 200,
      review: {
        ticketId: params.ticketId,
        runId: row.run_id,
        caseId: row.case_id,
        observedOutcome: params.observedOutcome,
        clientPlatform: cleanPlatform,
        runStatus
      }
    };
  }

  public getLiveSnapshot(): Record<string, unknown> {
    const workers = (['wa-01', 'wa-02', 'wa-03'] as const).map((alias) => {
      const active = this.workers.get(alias);
      return {
        alias,
        engineRole: ALIAS_TO_ROLE[alias],
        running: Boolean(active),
        connectedAt: active?.connectedAt ?? null,
        rxCount: active?.rxCount ?? 0,
        txCount: active?.txCount ?? 0,
        lastError: active?.lastError ?? null
      };
    });

    const correlations = [...this.correlationOrder]
      .reverse()
      .slice(0, 30)
      .map((id) => this.correlations.get(id))
      .filter((x): x is LiveCorrelationEntry => Boolean(x));

    const manifest = this.opts.approvals.loadManifest();
    const todayPrefix = `daily:${manifest.approvalId}:${new Date().toISOString().slice(0, 10)}:`;
    const budgetRows = manifest.approvalId
      ? (this.opts.db.db
          .prepare('SELECT scope_key, used_count FROM budget_counters WHERE scope_key LIKE ?')
          .all(`${todayPrefix}%`) as Array<{ scope_key: string; used_count: number }>)
      : [];

    const dailyUsage: Record<string, number> = {};
    for (const r of budgetRows) {
      dailyUsage[r.scope_key.slice(todayPrefix.length)] = r.used_count;
    }

    return {
      workers,
      targets: this.opts.approvals.getSanitizedTargetsSummary(),
      correlations,
      manualReviews: this.listManualReviews(),
      dailyUsage,
      featureScorecard: this.buildFeatureScorecard()
    };
  }
}
