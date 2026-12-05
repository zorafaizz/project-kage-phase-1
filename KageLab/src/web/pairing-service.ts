import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AccountAlias, AccountManager } from '../accounts/manager.js';
import { inspectSessionCredsMetadata } from '../accounts/pairing-tty.js';
import { ApprovalAndTargetStore } from '../policy/approval-store.js';
import { ensureImmutableEngineStaged, type StagedRole } from '../runtime/stager.js';
import type { KageLabDb } from '../storage/db.js';
import { renderQrSvg } from './qr-svg.js';

export type PairableAlias = 'wa-01' | 'wa-02' | 'wa-03';

export interface WebPairingAdapter {
  onQr(cb: (qr: string) => void): () => void;
  subscribe(cb: (ev: { kind: string; metadata: Record<string, unknown> }) => void): () => void;
  startForPairing(ctx: { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }): Promise<void>;
  waitForConnected(ctx: { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }): Promise<void>;
  flushPendingCredsWrites(): Promise<void>;
  requestPairingCode(phoneNumber: string, customPairingCode?: string): Promise<string>;
  stop(ctx: { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }): Promise<void>;
}

export type WebPairingStage =
  | 'IDLE'
  | 'HANDSHAKE'
  | 'WAITING_QR'
  | 'CODE_READY'
  | 'QR_READY'
  | 'RESTART_515'
  | 'CONNECTED'
  | 'CANCELLED'
  | 'FAILED';

export interface ActivePairingSnapshot {
  alias: PairableAlias;
  active: boolean;
  stage: WebPairingStage;
  method: 'code' | 'qr' | 'resume';
  startedAt: string;
  lastMessage: string;
  pairingCodeFormatted?: string;
  qrSvg?: string;
  error?: string;
}

export interface WebActivityEvent {
  id: string;
  category: 'pairing' | 'lifecycle' | 'runs' | 'policy' | 'proto';
  type: string;
  timestamp: string;
  alias?: string;
  message: string;
  data?: Record<string, unknown>;
}

const ALIAS_TO_ENGINE: Record<PairableAlias, StagedRole> = {
  'wa-01': 'candidate',
  'wa-02': 'stable',
  'wa-03': 'upstream'
};

export interface WebPairingManagerOptions {
  stateDir: string;
  db: KageLabDb;
  accounts: AccountManager;
  workspaceRoot?: string;
  emitEvent: (event: Omit<WebActivityEvent, 'id' | 'timestamp'>) => void;
  adapterFactory?: (params: {
    alias: PairableAlias;
    engineRole: StagedRole;
    sessionDir: string;
    timeoutMs: number;
    version: string;
    tarballSha256: string;
    entryJsPath: string;
  }) => Promise<WebPairingAdapter>;
}

interface RunningSession {
  snapshot: ActivePairingSnapshot;
  abortController: AbortController;
  adapter: WebPairingAdapter | null;
}

export class WebPairingManager {
  private readonly workspaceRoot: string;
  private readonly sessions = new Map<PairableAlias, RunningSession>();

  constructor(private readonly opts: WebPairingManagerOptions) {
    this.workspaceRoot = opts.workspaceRoot ?? path.resolve(import.meta.dirname, '../../..');
  }

  public getSnapshots(): Record<PairableAlias, ActivePairingSnapshot | null> {
    return {
      'wa-01': this.sessions.get('wa-01')?.snapshot ?? null,
      'wa-02': this.sessions.get('wa-02')?.snapshot ?? null,
      'wa-03': this.sessions.get('wa-03')?.snapshot ?? null
    };
  }

  public getSessionMetadata(alias: AccountAlias) {
    const sessionDir = path.join(path.resolve(this.opts.stateDir), 'sessions', alias);
    return inspectSessionCredsMetadata(sessionDir);
  }

  private checkPolicyGate(): { ok: boolean; reason?: string } {
    if (this.opts.db.isKillSwitchActive()) {
      return { ok: false, reason: 'kill-switch-active' };
    }
    const approvals = new ApprovalAndTargetStore(this.opts.stateDir);
    const manifest = approvals.loadManifest();
    const expMs = manifest.expiresAt ? Date.parse(manifest.expiresAt) : NaN;
    if (manifest.mode === 'disabled' || !Number.isFinite(expMs) || expMs <= Date.now()) {
      return {
        ok: false,
        reason: `BLOCKED_LIVE: approval-manifest mode=${manifest.mode} must be 'provisioning' or 'live_approved' with valid future expiresAt.`
      };
    }
    if (!manifest.ownerAck.residualRootRiskAccepted || !manifest.ownerAck.serviceTermsReviewed || !manifest.ownerAck.dedicatedTestAccounts) {
      return {
        ok: false,
        reason: 'BLOCKED_LIVE: missing ownerAck (residualRootRiskAccepted, serviceTermsReviewed, dedicatedTestAccounts).'
      };
    }
    return { ok: true };
  }

  private async buildAdapter(params: {
    alias: PairableAlias;
    engineRole: StagedRole;
    sessionDir: string;
    timeoutMs: number;
    version: string;
    tarballSha256: string;
    entryJsPath: string;
  }): Promise<WebPairingAdapter> {
    if (this.opts.adapterFactory) {
      return this.opts.adapterFactory(params);
    }

    const engineMod = (await import(pathToFileURL(params.entryJsPath).href)) as Record<string, unknown>;
    const kagemdMod = (await import(pathToFileURL(path.join(this.workspaceRoot, 'KageMD/dist/index.js')).href)) as {
      RealZoBaileysAdapter: new (opts: Record<string, unknown>) => WebPairingAdapter;
    };
    return new kagemdMod.RealZoBaileysAdapter({
      sessionId: params.alias,
      authDir: params.sessionDir,
      engineModule: engineMod,
      useUpstreamMultiFileAuth: params.engineRole === 'upstream',
      resolveLatestWaVersion: true,
      connectTimeoutMs: params.timeoutMs,
      build: {
        engine: params.engineRole,
        commit: params.engineRole,
        digest: params.tarballSha256,
        version: params.version
      }
    });
  }

  public async startPairing(params: {
    alias: PairableAlias;
    method: 'code' | 'qr';
    phoneDigits?: string;
    customCode?: string;
    timeoutMs?: number;
  }): Promise<{ ok: boolean; statusCode: number; snapshot?: ActivePairingSnapshot; reason?: string }> {
    const gate = this.checkPolicyGate();
    if (!gate.ok) {
      this.opts.emitEvent({
        category: 'policy',
        type: 'pairing.blocked',
        alias: params.alias,
        message: gate.reason ?? 'Policy denied'
      });
      return { ok: false, statusCode: 403, reason: gate.reason };
    }

    const existing = this.sessions.get(params.alias);
    if (existing?.snapshot.active) {
      return { ok: false, statusCode: 409, reason: `Pairing already in progress for ${params.alias}` };
    }

    let cleanedDigits = '';
    if (params.method === 'code') {
      cleanedDigits = (params.phoneDigits ?? '').replace(/\D/g, '');
      if (cleanedDigits.length < 8 || cleanedDigits.length > 16) {
        return {
          ok: false,
          statusCode: 400,
          reason: 'Invalid E.164 digits for pairing code (expected 8..16 digits without +)'
        };
      }
    }

    const sessionDir = path.join(path.resolve(this.opts.stateDir), 'sessions', params.alias);
    fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 });
    const meta = inspectSessionCredsMetadata(sessionDir);
    if (meta.resumable) {
      return {
        ok: false,
        statusCode: 409,
        reason: `${params.alias} already has registered credentials; use Resume or Reset first.`
      };
    }

    return this.launchSession({
      alias: params.alias,
      method: params.method,
      phoneDigits: cleanedDigits,
      customCode: params.customCode,
      timeoutMs: params.timeoutMs ?? 120_000,
      sessionDir
    });
  }

  public async startResume(params: {
    alias: PairableAlias;
    timeoutMs?: number;
  }): Promise<{ ok: boolean; statusCode: number; snapshot?: ActivePairingSnapshot; reason?: string }> {
    const gate = this.checkPolicyGate();
    if (!gate.ok) {
      return { ok: false, statusCode: 403, reason: gate.reason };
    }

    const existing = this.sessions.get(params.alias);
    if (existing?.snapshot.active) {
      return { ok: false, statusCode: 409, reason: `Session connect already in progress for ${params.alias}` };
    }

    const sessionDir = path.join(path.resolve(this.opts.stateDir), 'sessions', params.alias);
    const meta = inspectSessionCredsMetadata(sessionDir);
    if (!meta.resumable) {
      return {
        ok: false,
        statusCode: 400,
        reason: `No resumable registered credentials found for ${params.alias}`
      };
    }

    return this.launchSession({
      alias: params.alias,
      method: 'resume',
      timeoutMs: params.timeoutMs ?? 120_000,
      sessionDir
    });
  }

  private async launchSession(params: {
    alias: PairableAlias;
    method: 'code' | 'qr' | 'resume';
    phoneDigits?: string;
    customCode?: string;
    timeoutMs: number;
    sessionDir: string;
  }): Promise<{ ok: boolean; statusCode: number; snapshot?: ActivePairingSnapshot; reason?: string }> {
    const engineRole = ALIAS_TO_ENGINE[params.alias];
    const runtimeRootDir = path.join(path.resolve(this.opts.stateDir), 'runtime');
    const staged = ensureImmutableEngineStaged({
      role: engineRole,
      runtimeRootDir,
      workspaceRoot: this.workspaceRoot
    });

    const adapter = await this.buildAdapter({
      alias: params.alias,
      engineRole,
      sessionDir: params.sessionDir,
      timeoutMs: params.timeoutMs,
      version: staged.version,
      tarballSha256: staged.tarballSha256,
      entryJsPath: staged.entryJsPath
    });

    const ac = new AbortController();
    const snapshot: ActivePairingSnapshot = {
      alias: params.alias,
      active: true,
      stage: 'HANDSHAKE',
      method: params.method,
      startedAt: new Date().toISOString(),
      lastMessage: `Initializing ${engineRole}@${staged.version} socket handshake...`
    };
    const running: RunningSession = { snapshot, abortController: ac, adapter };
    this.sessions.set(params.alias, running);

    this.opts.db.db
      .prepare("UPDATE accounts_aliases SET lifecycle_state = 'PAIRING', updated_at = ? WHERE alias = ?")
      .run(new Date().toISOString(), params.alias);

    this.opts.emitEvent({
      category: 'pairing',
      type: 'pairing.started',
      alias: params.alias,
      message: `${params.alias} started (${params.method}) on ${engineRole}@${staged.version}`,
      data: { method: params.method, engineRole, version: staged.version }
    });

    const unsubEvents = adapter.subscribe((ev) => {
      if (ev.kind === 'lifecycle.changed' && ev.metadata.reason === 'restartRequired-515') {
        snapshot.stage = 'RESTART_515';
        snapshot.lastMessage = `Server requested 515 restart (attempt ${String(ev.metadata.attempt ?? 1)}); reconnecting cleanly...`;
        this.opts.emitEvent({
          category: 'lifecycle',
          type: 'pairing.restart_515',
          alias: params.alias,
          message: snapshot.lastMessage
        });
      } else if (ev.kind === 'creds.saved') {
        this.opts.emitEvent({
          category: 'lifecycle',
          type: 'creds.saved',
          alias: params.alias,
          message: `Credentials persisted for ${params.alias} (gen ${String(ev.metadata.generation ?? '?')})`
        });
      } else if (ev.kind === 'creds.error') {
        this.opts.emitEvent({
          category: 'lifecycle',
          type: 'creds.error',
          alias: params.alias,
          message: `Credential persistence error: ${String(ev.metadata.error ?? 'unknown')}`
        });
      }
    });

    // Execute pairing lifecycle asynchronously in background while returning immediate snapshot
    void (async () => {
      const opCtx = {
        runId: `web-${params.method}-${params.alias}-${crypto.randomUUID().slice(0, 6)}`,
        caseId: `web-${params.method}`,
        signal: ac.signal,
        deadlineMs: params.timeoutMs
      };
      try {
        if (params.method === 'resume') {
          await adapter.startForPairing(opCtx);
          await adapter.waitForConnected(opCtx);
        } else if (params.method === 'code') {
          let unsubQrReady: (() => void) | undefined;
          let readyTimer: ReturnType<typeof setTimeout> | undefined;
          try {
            const qrReady = new Promise<void>((resolve) => {
              unsubQrReady = adapter.onQr(() => resolve());
            });
            await adapter.startForPairing(opCtx);
            const readyWait = adapter.waitForConnected(opCtx);
            readyWait.catch(() => {});
            const readyBudgetMs = Math.min(params.timeoutMs, 30_000);
            const readyTimeout = new Promise<never>((_res, rej) => {
              readyTimer = setTimeout(() => {
                rej(new Error(`Socket did not reach pairing readiness within ${readyBudgetMs}ms`));
              }, readyBudgetMs);
            });
            await Promise.race([qrReady, readyWait, readyTimeout]);
          } finally {
            if (readyTimer) clearTimeout(readyTimer);
            unsubQrReady?.();
          }

          if (ac.signal.aborted) {
            throw new Error('Pairing cancelled by owner');
          }
          const code = await adapter.requestPairingCode(params.phoneDigits ?? '', params.customCode);
          const formatted = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
          snapshot.stage = 'CODE_READY';
          snapshot.pairingCodeFormatted = formatted;
          snapshot.lastMessage = 'Pairing code ready — enter in WhatsApp Linked Devices';
          this.opts.emitEvent({
            category: 'pairing',
            type: 'pairing.code',
            alias: params.alias,
            message: `Pairing code generated for ${params.alias}`,
            data: { codeFormatted: formatted }
          });

          await adapter.waitForConnected(opCtx);
        } else {
          snapshot.stage = 'WAITING_QR';
          snapshot.lastMessage = 'Waiting for QR handshake from WhatsApp server...';
          adapter.onQr((qr) => {
            const svg = renderQrSvg(qr);
            snapshot.stage = 'QR_READY';
            snapshot.qrSvg = svg;
            snapshot.lastMessage = `QR ready (${qr.length}B payload) — scan with WhatsApp Linked Devices`;
            this.opts.emitEvent({
              category: 'pairing',
              type: 'pairing.qr',
              alias: params.alias,
              message: `QR SVG generated for ${params.alias} (${qr.length}B)`,
              data: { qrSvg: svg, qrLength: qr.length }
            });
          });
          await adapter.startForPairing(opCtx);
          await adapter.waitForConnected(opCtx);
        }

        await adapter.flushPendingCredsWrites();
        snapshot.active = false;
        snapshot.stage = 'CONNECTED';
        snapshot.qrSvg = undefined;
        snapshot.pairingCodeFormatted = undefined;
        snapshot.lastMessage = `${params.alias} linked & credentials persisted cleanly`;
        this.opts.db.db
          .prepare("UPDATE accounts_aliases SET lifecycle_state = 'CONNECTED', masked_identity = ?, updated_at = ? WHERE alias = ?")
          .run(`${params.alias}:linked`, new Date().toISOString(), params.alias);
        this.opts.emitEvent({
          category: 'pairing',
          type: 'pairing.connected',
          alias: params.alias,
          message: snapshot.lastMessage,
          data: { lifecycleState: 'CONNECTED' }
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        snapshot.active = false;
        snapshot.stage = ac.signal.aborted ? 'CANCELLED' : 'FAILED';
        snapshot.error = msg;
        snapshot.qrSvg = undefined;
        snapshot.lastMessage = ac.signal.aborted ? `Pairing cancelled for ${params.alias}` : `Pairing failed: ${msg}`;
        const nextDbState = inspectSessionCredsMetadata(params.sessionDir).resumable ? 'DISCONNECTED' : 'UNPROVISIONED';
        this.opts.db.db
          .prepare('UPDATE accounts_aliases SET lifecycle_state = ?, updated_at = ? WHERE alias = ?')
          .run(nextDbState, new Date().toISOString(), params.alias);
        this.opts.emitEvent({
          category: 'pairing',
          type: ac.signal.aborted ? 'pairing.cancelled' : 'pairing.failed',
          alias: params.alias,
          message: snapshot.lastMessage
        });
      } finally {
        unsubEvents();
        await adapter
          .stop({
            runId: `web-stop-${params.alias}`,
            caseId: 'web-pairing-stop',
            signal: new AbortController().signal,
            deadlineMs: 5000
          })
          .catch(() => {});
        running.adapter = null;
      }
    })();

    return { ok: true, statusCode: 202, snapshot: { ...snapshot } };
  }

  public async cancelPairing(alias: PairableAlias): Promise<{ cancelled: boolean }> {
    const running = this.sessions.get(alias);
    if (!running || !running.snapshot.active) {
      return { cancelled: false };
    }
    running.abortController.abort();
    if (running.adapter) {
      await running.adapter
        .stop({
          runId: `cancel-${alias}`,
          caseId: 'cancel',
          signal: new AbortController().signal,
          deadlineMs: 3000
        })
        .catch(() => {});
    }
    return { cancelled: true };
  }

  public async cancelAll(): Promise<void> {
    for (const alias of this.sessions.keys()) {
      await this.cancelPairing(alias);
    }
  }
}
