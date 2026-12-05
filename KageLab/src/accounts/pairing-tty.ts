import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import type { AccountAlias, AccountManager } from './manager.js';
import { ApprovalAndTargetStore } from '../policy/approval-store.js';
import { stageImmutableEngine, verifyStagedRuntimeIntegrity, type StagedRole } from '../runtime/stager.js';
import type { KageLabDb } from '../storage/db.js';

export interface TtyPairingOptions {
  alias: AccountAlias;
  method: 'qr' | 'code';
  mode?: 'pair' | 'resume';
  customCode?: string;
  stateDir: string;
  db: KageLabDb;
  accounts: AccountManager;
  timeoutMs?: number;
  workspaceRoot?: string;
}

const ALIAS_TO_ENGINE: Record<AccountAlias, StagedRole | null> = {
  'wa-01': 'candidate',
  'wa-02': 'stable',
  'wa-03': 'upstream',
  'wa-04': null
};

export interface SessionReadinessMeta {
  exists: boolean;
  validJson: boolean;
  registered: boolean;
  hasMeId: boolean;
  hasAccount: boolean;
  resumable: boolean;
}

export function inspectSessionCredsMetadata(sessionDir: string): SessionReadinessMeta {
  const credsPath = path.join(path.resolve(sessionDir), 'creds.json');
  try {
    const raw = fs.readFileSync(credsPath, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const me = parsed.me as Record<string, unknown> | undefined;
    const registered = Boolean(parsed.registered);
    const hasMeId = Boolean(me && typeof me.id === 'string' && me.id.length > 0);
    const hasAccount = Boolean(parsed.account);
    return {
      exists: true,
      validJson: true,
      registered,
      hasMeId,
      hasAccount,
      resumable: registered && hasMeId && hasAccount
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    return {
      exists: code !== 'ENOENT',
      validJson: false,
      registered: false,
      hasMeId: false,
      hasAccount: false,
      resumable: false
    };
  }
}

/**
 * Interactive owner-operated TTY pairing and resume manager.
 * Handles DisconnectReason.restartRequired (515) across replacement socket generations
 * and preserves persisted credentials on interrupted sessions.
 */
export async function pairAccountInteractive(opts: TtyPairingOptions): Promise<{
  ok: boolean;
  blocked?: boolean;
  resumedWithoutNewCode?: boolean;
  reason: string;
  alias: AccountAlias;
}> {
  if (opts.db.isKillSwitchActive()) {
    return { ok: false, blocked: true, alias: opts.alias, reason: 'kill-switch-active' };
  }

  const engineRole = ALIAS_TO_ENGINE[opts.alias];
  if (!engineRole) {
    return {
      ok: false,
      blocked: true,
      alias: opts.alias,
      reason: 'wa-04 is Observer by default; use `accounts observer wa-04` instead unless explicitly approved.'
    };
  }

  const approvals = new ApprovalAndTargetStore(opts.stateDir);
  const manifest = approvals.loadManifest();
  const expMs = manifest.expiresAt ? Date.parse(manifest.expiresAt) : NaN;
  if (manifest.mode === 'disabled' || !Number.isFinite(expMs) || expMs <= Date.now()) {
    return {
      ok: false,
      blocked: true,
      alias: opts.alias,
      reason: `BLOCKED_LIVE: Owner approval manifest must be in 'provisioning' or 'live_approved' mode with valid future expiresAt (current=${manifest.mode}).`
    };
  }

  if (!manifest.ownerAck.residualRootRiskAccepted || !manifest.ownerAck.serviceTermsReviewed) {
    return {
      ok: false,
      blocked: true,
      alias: opts.alias,
      reason: 'BLOCKED_LIVE: Missing ownerAck (residualRootRiskAccepted & serviceTermsReviewed).'
    };
  }

  if (!process.stdin.isTTY) {
    return {
      ok: false,
      blocked: true,
      alias: opts.alias,
      reason: 'BLOCKED_LIVE: Interactive pairing/resume requires an interactive owner TTY outside AI stdin.'
    };
  }

  const workspaceRoot = opts.workspaceRoot ?? path.resolve(import.meta.dirname, '../../..');
  const runtimeRootDir = path.join(path.resolve(opts.stateDir), 'runtime');
  const staged = stageImmutableEngine({ role: engineRole, runtimeRootDir, workspaceRoot });
  verifyStagedRuntimeIntegrity({ role: engineRole, runtimeRootDir, expectedTarballSha256: staged.tarballSha256 });

  const sessionDir = path.join(path.resolve(opts.stateDir), 'sessions', opts.alias);
  fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 });

  const meta = inspectSessionCredsMetadata(sessionDir);
  const shouldResume = opts.mode === 'resume' || meta.resumable;
  if (opts.mode === 'resume' && !meta.resumable) {
    return {
      ok: false,
      alias: opts.alias,
      reason: `No resumable registered credentials found for ${opts.alias}; run \`accounts pair ${opts.alias}\` first.`
    };
  }

  const engineMod = (await import(pathToFileURL(staged.entryJsPath).href)) as Record<string, unknown>;
  const kagemdMod = (await import(pathToFileURL(path.join(workspaceRoot, 'KageMD/dist/index.js')).href)) as {
    RealZoBaileysAdapter: new (opts: Record<string, unknown>) => {
      onQr(cb: (qr: string) => void): () => void;
      subscribe(cb: (ev: { kind: string; metadata: Record<string, unknown> }) => void): () => void;
      startForPairing(ctx: { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }): Promise<void>;
      waitForConnected(ctx: { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }): Promise<void>;
      flushPendingCredsWrites(): Promise<void>;
      requestPairingCode(phoneNumber: string, customPairingCode?: string): Promise<string>;
      stop(ctx: { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }): Promise<void>;
    };
  };

  const timeoutMs = opts.timeoutMs ?? 120_000;
  const adapter = new kagemdMod.RealZoBaileysAdapter({
    sessionId: opts.alias,
    authDir: sessionDir,
    engineModule: engineMod,
    useUpstreamMultiFileAuth: engineRole === 'upstream',
    resolveLatestWaVersion: true,
    connectTimeoutMs: timeoutMs,
    build: {
      engine: engineRole,
      commit: engineRole,
      digest: staged.tarballSha256,
      version: staged.version
    }
  });

  const ac = new AbortController();
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr });

  adapter.subscribe((ev) => {
    if (ev.kind === 'lifecycle.changed' && ev.metadata.reason === 'restartRequired-515') {
      process.stderr.write(
        `\n[KageLab] Server requested restart (515, attempt=${String(ev.metadata.attempt)}). Reconnecting cleanly with persisted auth state...\n`
      );
    } else if (ev.kind === 'creds.error') {
      process.stderr.write(`\n[KageLab] Credential persistence error: ${String(ev.metadata.error)}\n`);
    }
  });

  try {
    const opCtx = {
      runId: `${shouldResume ? 'resume' : 'pair'}-${opts.alias}`,
      caseId: shouldResume ? 'owner-resume' : 'owner-pairing',
      signal: ac.signal,
      deadlineMs: timeoutMs
    };

    if (shouldResume) {
      process.stderr.write(
        `\n[KageLab] Resuming persisted registered session for ${opts.alias} (${engineRole}@${staged.version}) without requesting a new pairing code...\n`
      );
      await adapter.startForPairing(opCtx);
      await adapter.waitForConnected(opCtx);
    } else if (opts.method === 'code') {
      const digits = (
        await rl.question(`Enter E.164 digits (country+number, no '+') locally for ${opts.alias}: `)
      ).replace(/\D/g, '');
      if (digits.length < 8) {
        return {
          ok: false,
          blocked: false,
          alias: opts.alias,
          reason: 'Invalid phone number digits entered locally.'
        };
      }

      let unsubQrReady: (() => void) | undefined;
      let readyTimer: ReturnType<typeof setTimeout> | undefined;
      try {
        const qrReady = new Promise<void>((resolve) => {
          unsubQrReady = adapter.onQr(() => resolve());
        });
        await adapter.startForPairing(opCtx);
        const readyWait = adapter.waitForConnected(opCtx);
        readyWait.catch(() => {});
        const readyBudgetMs = Math.min(timeoutMs, 30_000);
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

      const code = await adapter.requestPairingCode(digits, opts.customCode);
      const formatted = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
      process.stderr.write(
        `\n[LOCAL OWNER TTY ONLY] Pairing Code for ${opts.alias}: ${formatted}\n` +
          `[KageLab] Enter code on phone and wait for automatic 515 restart + connection completion...\n`
      );
      await adapter.waitForConnected(opCtx);
    } else {
      adapter.onQr((qr) => {
        process.stderr.write(`\n[LOCAL OWNER TTY ONLY] Scan QR Payload for ${opts.alias}:\n${qr}\n`);
      });
      await adapter.startForPairing(opCtx);
      await adapter.waitForConnected(opCtx);
    }

    await adapter.flushPendingCredsWrites();
    process.stderr.write(`\n[KageLab] Replacement/active socket reached CONNECTED state for ${opts.alias}.\n`);

    const confirm = await rl.question(`Confirm linked device is active in official WhatsApp app for ${opts.alias}? (yes/no): `);
    if (confirm.trim().toLowerCase() !== 'yes') {
      return { ok: false, blocked: false, alias: opts.alias, reason: 'Owner declined identity confirmation.' };
    }

    opts.db.db
      .prepare("UPDATE accounts_aliases SET lifecycle_state = 'CONNECTED', updated_at = ? WHERE alias = ?")
      .run(new Date().toISOString(), opts.alias);

    return {
      ok: true,
      resumedWithoutNewCode: shouldResume,
      alias: opts.alias,
      reason: `${shouldResume ? 'Resumed' : 'Paired'} and confirmed ${opts.alias} (${engineRole}@${staged.version}).`
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      blocked: false,
      alias: opts.alias,
      reason: `Connection/pairing interrupted cleanly (existing creds preserved): ${msg}`
    };
  } finally {
    rl.close();
    ac.abort();
    await adapter.stop({
      runId: `pair-stop-${opts.alias}`,
      caseId: 'owner-pairing-stop',
      signal: new AbortController().signal,
      deadlineMs: 5000
    });
  }
}
