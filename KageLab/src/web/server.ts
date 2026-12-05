import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { z } from 'zod';
import { AccountManager, type AccountAlias } from '../accounts/manager.js';
import { JobOrchestrator } from '../jobs/orchestrator.js';
import { ApprovalAndTargetStore } from '../policy/approval-store.js';
import { PolicyEngine } from '../policy/engine.js';
import { seedFeaturesFromPhase0Registry } from '../registry/features.js';
import { BUILTIN_SCENARIOS, seedScenarios } from '../scenarios/catalog.js';
import { KageLabDb } from '../storage/db.js';
import { WebAuthManager } from './auth.js';
import { LiveMultiAccountLabService, type LiveMultiAccountLabOptions } from './live-lab-service.js';
import { WebPairingManager, type PairableAlias, type WebActivityEvent, type WebPairingManagerOptions } from './pairing-service.js';
import { CONTROL_CENTER_CSS, CONTROL_CENTER_JS, renderControlCenterHtml } from './ui.js';

const MAX_BODY_BYTES = 64 * 1024;
const MAX_SSE_CLIENTS = 20;

export interface KageLabWebServerOptions {
  stateDir: string;
  dbPath?: string;
  host?: string;
  port?: number;
  requireOriginSecret?: boolean;
  workspaceRoot?: string;
  pairingAdapterFactory?: WebPairingManagerOptions['adapterFactory'];
  liveAdapterFactory?: LiveMultiAccountLabOptions['adapterFactory'];
  zpilScanner?: LiveMultiAccountLabOptions['zpilScanner'];
  correlationWaitMs?: number;
  compareSpacingMs?: number;
}

function sendJson(res: http.ServerResponse, statusCode: number, body: unknown, extraHeaders: Record<string, string | string[]> = {}): void {
  const json = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(json);
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.byteLength;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new Error('INVALID_JSON_OBJECT'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

export class KageLabWebServer {
  private readonly stateDir: string;
  private readonly dbPath: string;
  private readonly host: string;
  private readonly port: number;
  private readonly requireOriginSecret: boolean;
  private readonly db: KageLabDb;
  private readonly auth: WebAuthManager;
  private readonly approvals: ApprovalAndTargetStore;
  private readonly accounts: AccountManager;
  private readonly orchestrator: JobOrchestrator;
  private readonly pairing: WebPairingManager;
  private readonly liveLab: LiveMultiAccountLabService;
  private readonly sseClients = new Set<http.ServerResponse>();
  private readonly activityLog: WebActivityEvent[] = [];
  private server: http.Server | null = null;
  private keepaliveTimer: ReturnType<typeof setInterval> | null = null;

  constructor(opts: KageLabWebServerOptions) {
    this.stateDir = path.resolve(opts.stateDir);
    this.dbPath = opts.dbPath ? path.resolve(opts.dbPath) : path.join(this.stateDir, 'kagelab.sqlite');
    this.host = opts.host ?? '127.0.0.1';
    this.port = opts.port ?? 3847;
    this.requireOriginSecret = opts.requireOriginSecret ?? false;

    this.db = new KageLabDb(this.dbPath);
    seedFeaturesFromPhase0Registry(this.db);
    seedScenarios(this.db);
    this.auth = new WebAuthManager(this.stateDir);
    this.approvals = new ApprovalAndTargetStore(this.stateDir);
    this.accounts = new AccountManager(this.db);
    if (this.accounts.getStatus().length === 0) {
      this.accounts.setupAccounts('hybrid');
    }
    this.orchestrator = new JobOrchestrator(this.db, new PolicyEngine(this.db), opts.workspaceRoot, this.stateDir);
    this.pairing = new WebPairingManager({
      stateDir: this.stateDir,
      db: this.db,
      accounts: this.accounts,
      workspaceRoot: opts.workspaceRoot,
      adapterFactory: opts.pairingAdapterFactory,
      emitEvent: (ev) => this.broadcastEvent(ev)
    });
    this.liveLab = new LiveMultiAccountLabService({
      stateDir: this.stateDir,
      db: this.db,
      accounts: this.accounts,
      approvals: this.approvals,
      orchestrator: this.orchestrator,
      workspaceRoot: opts.workspaceRoot,
      isPairingActive: (alias) => Boolean(this.pairing.getSnapshots()[alias]?.active),
      emitEvent: (ev) => this.broadcastEvent(ev),
      adapterFactory: opts.liveAdapterFactory,
      zpilScanner: opts.zpilScanner,
      correlationWaitMs: opts.correlationWaitMs,
      compareSpacingMs: opts.compareSpacingMs
    });
  }

  public broadcastEvent(ev: Omit<WebActivityEvent, 'id' | 'timestamp'>): WebActivityEvent {
    const full: WebActivityEvent = {
      id: `evt-${crypto.randomUUID().slice(0, 10)}`,
      timestamp: new Date().toISOString(),
      ...ev
    };
    this.activityLog.push(full);
    if (this.activityLog.length > 100) {
      this.activityLog.shift();
    }
    const frame = `event: kage\nid: ${full.id}\ndata: ${JSON.stringify(full)}\n\n`;
    for (const client of this.sseClients) {
      try {
        client.write(frame);
      } catch {
        this.sseClients.delete(client);
      }
    }
    return full;
  }

  public getStateSnapshot(): Record<string, unknown> {
    const sockPath = path.join(this.stateDir, 'locks/control.sock');
    const accounts = this.accounts.getStatus().map((acc) => {
      const credsMeta = this.pairing.getSessionMetadata(acc.alias);
      const activePairings = this.pairing.getSnapshots();
      const activePairing =
        acc.alias === 'wa-01' || acc.alias === 'wa-02' || acc.alias === 'wa-03'
          ? activePairings[acc.alias]
          : null;
      return { ...acc, credsMeta, activePairing };
    });

    const recentRuns = this.db.db
      .prepare('SELECT run_id, case_id, mode, engine_role, account_alias, status, reason, duration_ms, created_at FROM runs ORDER BY created_at DESC, rowid DESC LIMIT 25')
      .all();

    return {
      schemaVersion: 1,
      serverTime: new Date().toISOString(),
      killSwitchActive: this.db.isKillSwitchActive(),
      controllerRunning: fs.existsSync(sockPath),
      approvalManifest: this.approvals.getSanitizedView(),
      accounts,
      activePairings: this.pairing.getSnapshots(),
      liveLab: this.liveLab.getLiveSnapshot(),
      recentRuns,
      builds: {
        candidate: this.orchestrator.getBuildSpec('candidate'),
        stable: this.orchestrator.getBuildSpec('stable'),
        upstream: this.orchestrator.getBuildSpec('upstream')
      }
    };
  }

  private applySecurityHeaders(res: http.ServerResponse): void {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
  }

  private isHttpsRequest(req: http.IncomingMessage): boolean {
    return req.headers['x-forwarded-proto'] === 'https';
  }

  private getClientKey(req: http.IncomingMessage): string {
    const cfIp = req.headers['cf-connecting-ip'];
    if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
    return req.socket.remoteAddress ?? 'unknown';
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    this.applySecurityHeaders(res);
    const method = (req.method ?? 'GET').toUpperCase();
    const parsedUrl = new URL(req.url ?? '/', 'http://localhost');
    const pathname = parsedUrl.pathname;

    if (pathname === '/api/health' && method === 'GET') {
      sendJson(res, 200, {
        status: 'OK',
        authInitialized: this.auth.isInitialized(),
        killSwitchActive: this.db.isKillSwitchActive()
      });
      return;
    }

    if (this.requireOriginSecret) {
      const hdr = req.headers['x-kage-origin-secret'];
      const secretVal = Array.isArray(hdr) ? hdr[0] : hdr;
      if (!this.auth.verifyOriginSecret(secretVal)) {
        sendJson(res, 403, { error: 'Forbidden: invalid or missing origin secret' });
        return;
      }
    }

    if (method === 'GET' && pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(renderControlCenterHtml());
      return;
    }
    if (method === 'GET' && pathname === '/assets/style.css') {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(CONTROL_CENTER_CSS);
      return;
    }
    if (method === 'GET' && pathname === '/assets/app.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(CONTROL_CENTER_JS);
      return;
    }

    if (method === 'POST' && req.headers['x-kage-csrf'] !== '1') {
      sendJson(res, 403, { error: 'Missing required X-Kage-CSRF header' });
      return;
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      const check = this.auth.verifySessionCookie(req.headers.cookie);
      sendJson(res, 200, {
        authenticated: check.valid,
        authInitialized: this.auth.isInitialized(),
        expiresAt: check.expiresAt ?? null
      });
      return;
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'BAD_BODY';
        sendJson(res, msg === 'PAYLOAD_TOO_LARGE' ? 413 : 400, { error: msg });
        return;
      }

      const parsed = z.object({ password: z.string().min(1).max(256) }).safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid password payload' });
        return;
      }

      const verify = this.auth.verifyPassword(parsed.data.password, this.getClientKey(req));
      if (verify.uninitialized) {
        sendJson(res, 503, { error: 'Web auth not initialized; run `kagelab web init-auth` first' });
        return;
      }
      if (verify.rateLimited) {
        sendJson(res, 429, { error: `Too many failed attempts; retry in ${verify.retryAfterSec}s` });
        return;
      }
      if (!verify.ok) {
        this.broadcastEvent({ category: 'policy', type: 'auth.failed', message: 'Rejected invalid owner passphrase attempt' });
        sendJson(res, 401, { error: 'Invalid owner passphrase' });
        return;
      }

      const session = this.auth.issueSessionCookie(this.isHttpsRequest(req));
      this.broadcastEvent({ category: 'policy', type: 'auth.login', message: 'Owner session authenticated' });
      sendJson(res, 200, { ok: true, expiresAt: session.expiresAt }, { 'Set-Cookie': session.cookieHeader });
      return;
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      sendJson(res, 200, { ok: true }, { 'Set-Cookie': this.auth.clearSessionCookie(this.isHttpsRequest(req)) });
      return;
    }

    // All remaining /api/* routes require a valid signed session cookie
    const sessionCheck = this.auth.verifySessionCookie(req.headers.cookie);
    if (!sessionCheck.valid) {
      sendJson(res, 401, { error: 'Unauthorized: owner session required' });
      return;
    }

    if (pathname === '/api/state' && method === 'GET') {
      sendJson(res, 200, this.getStateSnapshot());
      return;
    }

    if (pathname === '/api/events' && method === 'GET') {
      if (this.sseClients.size >= MAX_SSE_CLIENTS) {
        sendJson(res, 503, { error: 'Max concurrent SSE clients reached' });
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      res.write(': connected\n\n');
      for (const ev of this.activityLog.slice(-30)) {
        res.write(`event: kage\nid: ${ev.id}\ndata: ${JSON.stringify(ev)}\n\n`);
      }
      this.sseClients.add(res);
      req.on('close', () => {
        this.sseClients.delete(res);
      });
      return;
    }

    if (pathname.startsWith('/api/evidence/') && method === 'GET') {
      const runId = decodeURIComponent(pathname.slice('/api/evidence/'.length));
      if (!runId || runId.length > 64) {
        sendJson(res, 400, { error: 'Invalid runId' });
        return;
      }
      const run = this.orchestrator.inspectRun(runId) ?? null;
      const evidence = this.orchestrator.inspectEvidence(runId);
      sendJson(res, 200, { run, evidence });
      return;
    }

    if (pathname === '/api/live/state' && method === 'GET') {
      sendJson(res, 200, this.liveLab.getLiveSnapshot());
      return;
    }

    if (pathname === '/api/live/groups' && method === 'GET') {
      const out = await this.liveLab.listDiscoveredGroups();
      sendJson(res, out.statusCode, out);
      return;
    }

    if (method !== 'POST') {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'BAD_BODY';
      sendJson(res, msg === 'PAYLOAD_TOO_LARGE' ? 413 : 400, { error: msg });
      return;
    }

    if (pathname === '/api/pairing/start') {
      const parsed = z
        .object({
          alias: z.enum(['wa-01', 'wa-02', 'wa-03']),
          method: z.enum(['code', 'qr']),
          phoneDigits: z.string().max(32).optional(),
          customCode: z.string().max(16).optional()
        })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid pairing request' });
        return;
      }
      const resStart = await this.pairing.startPairing(parsed.data);
      sendJson(res, resStart.statusCode, resStart);
      return;
    }

    if (pathname === '/api/pairing/resume') {
      const parsed = z.object({ alias: z.enum(['wa-01', 'wa-02', 'wa-03']) }).safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid resume request' });
        return;
      }
      const resResume = await this.pairing.startResume(parsed.data);
      sendJson(res, resResume.statusCode, resResume);
      return;
    }

    if (pathname === '/api/pairing/cancel') {
      const parsed = z.object({ alias: z.enum(['wa-01', 'wa-02', 'wa-03']) }).safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid cancel request' });
        return;
      }
      const out = await this.pairing.cancelPairing(parsed.data.alias as PairableAlias);
      sendJson(res, 200, out);
      return;
    }

    if (pathname === '/api/accounts/reset') {
      const parsed = z.object({ alias: z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04']), confirm: z.literal(true) }).safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Alias and confirm=true required' });
        return;
      }
      if (parsed.data.alias !== 'wa-04') {
        await this.pairing.cancelPairing(parsed.data.alias);
      }
      const sessionsRoot = path.resolve(this.stateDir, 'sessions');
      const targetSessionDir = path.resolve(sessionsRoot, parsed.data.alias);
      if (!targetSessionDir.startsWith(`${sessionsRoot}${path.sep}`)) {
        sendJson(res, 400, { error: 'Unsafe session path' });
        return;
      }
      fs.rmSync(targetSessionDir, { recursive: true, force: true });
      this.db.db
        .prepare("UPDATE accounts_aliases SET lifecycle_state = 'UNPROVISIONED', masked_identity = ?, updated_at = ? WHERE alias = ?")
        .run(`${parsed.data.alias}:unlinked`, new Date().toISOString(), parsed.data.alias);
      this.broadcastEvent({
        category: 'lifecycle',
        type: 'account.reset',
        alias: parsed.data.alias,
        message: `Cleared session state for ${parsed.data.alias}`
      });
      sendJson(res, 200, { alias: parsed.data.alias, reset: true });
      return;
    }

    if (pathname === '/api/accounts/observer') {
      const parsed = z
        .object({ alias: z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04']), deviceContext: z.string().min(1).max(120) })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid observer request' });
        return;
      }
      const rec = this.accounts.registerObserverContext(parsed.data.alias as AccountAlias, parsed.data.deviceContext);
      this.broadcastEvent({
        category: 'lifecycle',
        type: 'observer.registered',
        alias: parsed.data.alias,
        message: `Observer context updated (${parsed.data.deviceContext})`
      });
      sendJson(res, 200, rec);
      return;
    }

    if (pathname === '/api/tests/run') {
      const parsed = z
        .object({
          scenarioId: z.string().min(3).max(64),
          mode: z.enum(['offline', 'mock', 'live']).default('mock')
        })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid test run payload' });
        return;
      }
      if (parsed.data.mode === 'live') {
        sendJson(res, 403, { error: 'Live tests from web API are disabled; use CLI/UDS with approved manifest' });
        return;
      }
      const result = await this.orchestrator.runScenario({
        scenarioId: parsed.data.scenarioId,
        mode: parsed.data.mode
      });
      this.broadcastEvent({
        category: 'runs',
        type: 'run.completed',
        message: `${result.caseId} (${result.mode}) -> ${result.status} [${result.runId}]`,
        data: { runId: result.runId, status: result.status }
      });
      sendJson(res, result.status === 'BLOCKED' ? 403 : 200, result);
      return;
    }

    if (pathname === '/api/tests/compare') {
      const parsed = z
        .object({
          scenarioId: z.string().min(3).max(64),
          mode: z.enum(['offline', 'mock']).default('mock')
        })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid compare payload' });
        return;
      }
      const cmp = await this.orchestrator.compareEngines({
        scenarioId: parsed.data.scenarioId,
        engines: ['candidate', 'stable', 'upstream'],
        mode: parsed.data.mode
      });
      this.broadcastEvent({
        category: 'runs',
        type: 'compare.completed',
        message: `Compared ${cmp.scenarioId} across ${cmp.results.length} engines (${cmp.uniqueWorkerPids} PIDs)`
      });
      sendJson(res, 200, cmp);
      return;
    }

    if (pathname === '/api/live/approval') {
      const parsed = z.object({ action: z.enum(['enable_4h', 'revoke']) }).safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid approval action' });
        return;
      }
      if (parsed.data.action === 'revoke') {
        await this.liveLab.stopAllWorkers();
        const revoked = this.approvals.revokeApproval();
        this.broadcastEvent({
          category: 'policy',
          type: 'live.approval.revoked',
          message: 'Revoked live_approved manifest back to disabled'
        });
        sendJson(res, 200, { ok: true, manifest: { mode: revoked.mode, approvalId: revoked.approvalId } });
        return;
      }

      if (this.db.isKillSwitchActive()) {
        sendJson(res, 403, { error: 'Kill switch active; rearm before enabling live approval' });
        return;
      }

      const expiresAt = new Date(Date.now() + 4 * 3600 * 1000).toISOString();
      const cand = this.orchestrator.getBuildSpec('candidate');
      const stab = this.orchestrator.getBuildSpec('stable');
      const ups = this.orchestrator.getBuildSpec('upstream');
      const saved = this.approvals.saveApprovedManifest({
        expiresAt,
        mode: 'live_approved',
        ownerAck: {
          dedicatedTestAccounts: true,
          serviceTermsReviewed: true,
          residualRootRiskAccepted: true
        },
        engineBindings: {
          'wa-01': { engineRole: 'candidate', tarballSha256: cand.digestSha256 },
          'wa-02': { engineRole: 'stable', tarballSha256: stab.digestSha256 },
          'wa-03': { engineRole: 'upstream', tarballSha256: ups.digestSha256 },
          'wa-04': { engineRole: 'observer', tarballSha256: null }
        },
        allowedScenarioIds: BUILTIN_SCENARIOS.map((s) => s.id),
        allowedTargetAliases: ['wa-01', 'wa-02', 'wa-03', 'wa-04', 'test-group-01'],
        limits: {
          maxInFlightPerAccount: 1,
          minIntervalMs: 10_000,
          maxSendsPerAccountPerDay: 20,
          maxGlobalSendsPerDay: 60
        },
        allowStateChanges: true,
        manualActionsAllowed: ['pair', 'observer', 'group_setup']
      });
      this.broadcastEvent({
        category: 'policy',
        type: 'live.approval.enabled',
        message: `Enabled 4h live_approved manifest (${saved.approvalId})`
      });
      sendJson(res, 200, { ok: true, manifest: this.approvals.getSanitizedView() });
      return;
    }

    if (pathname === '/api/live/workers/start') {
      const parsed = z.object({ alias: z.enum(['wa-01', 'wa-02', 'wa-03', 'all']).default('all') }).safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid worker start payload' });
        return;
      }
      if (parsed.data.alias === 'all') {
        const out = await this.liveLab.startAllWorkers();
        const allBlocked = out.results.every((r) => r.statusCode === 403);
        sendJson(res, allBlocked ? 403 : 200, out);
        return;
      }
      const out = await this.liveLab.startWorker(parsed.data.alias);
      sendJson(res, out.statusCode, out);
      return;
    }

    if (pathname === '/api/live/workers/stop') {
      const parsed = z.object({ alias: z.enum(['wa-01', 'wa-02', 'wa-03', 'all']).default('all') }).safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid worker stop payload' });
        return;
      }
      if (parsed.data.alias === 'all') {
        await this.liveLab.stopAllWorkers();
        sendJson(res, 200, { stoppedAll: true });
        return;
      }
      const out = await this.liveLab.stopWorker(parsed.data.alias);
      sendJson(res, 200, out);
      return;
    }

    if (pathname === '/api/live/targets/observer') {
      const parsed = z.object({ phoneDigits: z.string().min(7).max(24) }).safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid observer phoneDigits' });
        return;
      }
      const out = this.liveLab.saveObserverTarget(parsed.data.phoneDigits);
      sendJson(res, out.statusCode, out);
      return;
    }

    if (pathname === '/api/live/groups/select') {
      const parsed = z.object({ groupJid: z.string().min(8).max(128) }).safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid groupJid' });
        return;
      }
      const out = this.liveLab.selectExistingGroup(parsed.data.groupJid);
      sendJson(res, out.statusCode, out);
      return;
    }

    if (pathname === '/api/live/groups/create') {
      const parsed = z
        .object({ subject: z.string().max(64).optional(), includeObserver: z.boolean().default(true) })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid create group payload' });
        return;
      }
      const out = await this.liveLab.createLabGroup(parsed.data);
      sendJson(res, out.statusCode, out);
      return;
    }

    if (pathname === '/api/live/execute') {
      const parsed = z
        .object({
          scenarioId: z.string().min(3).max(64),
          from: z.enum(['wa-01', 'wa-02', 'wa-03']).default('wa-01'),
          to: z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04', 'test-group-01']).default('test-group-01'),
          targetMessageId: z.string().max(128).optional(),
          textOverride: z.string().max(400).optional(),
          sendPresenceFirst: z.boolean().default(false)
        })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid live execute payload' });
        return;
      }
      const out = await this.liveLab.executeLiveScenario(parsed.data);
      sendJson(res, out.statusCode, out);
      return;
    }

    if (pathname === '/api/live/compare') {
      const parsed = z
        .object({
          scenarioId: z.string().min(3).max(64),
          to: z.enum(['wa-01', 'wa-02', 'wa-03', 'wa-04', 'test-group-01']).default('test-group-01'),
          textOverride: z.string().max(400).optional(),
          sendPresenceFirst: z.boolean().default(false)
        })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid live compare payload' });
        return;
      }
      const out = await this.liveLab.compareThreeEnginesLive(parsed.data);
      sendJson(res, out.statusCode, out);
      return;
    }

    if (pathname === '/api/live/wave') {
      const parsed = z
        .object({
          scenarioIds: z.array(z.string().min(3).max(64)).max(20).optional()
        })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid live wave payload' });
        return;
      }
      const out = await this.liveLab.runGroupFeatureWave({ scenarioIds: parsed.data.scenarioIds });
      sendJson(res, out.statusCode, out);
      return;
    }

    if (pathname === '/api/live/reviews/submit') {
      const parsed = z
        .object({
          ticketId: z.string().min(3).max(64),
          observedOutcome: z.enum(['PASS', 'FAIL', 'PARTIAL', 'INCONCLUSIVE']),
          clientPlatform: z.string().min(1).max(64),
          notes: z.string().max(300).optional()
        })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid manual review payload' });
        return;
      }
      const out = this.liveLab.submitManualReview(parsed.data);
      sendJson(res, out.statusCode, out);
      return;
    }

    if (pathname === '/api/live/reviews/bulk') {
      const parsed = z
        .object({
          ticketIds: z.array(z.string().min(3).max(64)).min(1).max(30),
          observedOutcome: z.enum(['PASS', 'FAIL', 'PARTIAL', 'INCONCLUSIVE']),
          clientPlatform: z.string().min(1).max(64),
          notes: z.string().max(300).optional()
        })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Invalid bulk review payload' });
        return;
      }
      const out = this.liveLab.submitBulkManualReviews(parsed.data);
      sendJson(res, out.statusCode, out);
      return;
    }

    if (pathname === '/api/emergency-stop') {
      const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim().slice(0, 120) : 'web-emergency-stop';
      const stopId = this.db.activateKillSwitch('web', reason);
      await this.pairing.cancelAll();
      await this.liveLab.stopAllWorkers();
      this.broadcastEvent({
        category: 'policy',
        type: 'kill_switch.activated',
        message: `Emergency stop activated (${stopId}): ${reason}`
      });
      sendJson(res, 200, { killSwitchActive: true, stopId });
      return;
    }

    if (pathname === '/api/rearm') {
      const parsed = z
        .object({ operator: z.string().min(1).max(64), reason: z.string().min(1).max(160) })
        .safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: 'Operator and reason required' });
        return;
      }
      this.db.rearmKillSwitch(parsed.data.operator, parsed.data.reason);
      this.broadcastEvent({
        category: 'policy',
        type: 'kill_switch.rearmed',
        message: `Kill switch rearmed by ${parsed.data.operator}`
      });
      sendJson(res, 200, { killSwitchActive: false });
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  }

  public async start(): Promise<{ host: string; port: number; url: string }> {
    if (this.server) {
      const addr = this.server.address() as { port: number };
      return { host: this.host, port: addr.port, url: `http://${this.host}:${addr.port}` };
    }

    this.server = http.createServer((req, res) => {
      void this.handleRequest(req, res).catch((err) => {
        if (!res.headersSent) {
          sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal error' });
        }
      });
    });

    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(this.port, this.host, () => resolve());
    });

    this.keepaliveTimer = setInterval(() => {
      for (const client of this.sseClients) {
        try {
          client.write(': ping\n\n');
        } catch {
          this.sseClients.delete(client);
        }
      }
    }, 15_000);

    const addr = this.server.address() as { port: number };
    return {
      host: this.host,
      port: addr.port,
      url: `http://${this.host}:${addr.port}`
    };
  }

  public async stop(): Promise<void> {
    if (this.keepaliveTimer) {
      clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
    await this.pairing.cancelAll();
    await this.liveLab.stopAllWorkers();
    for (const client of this.sseClients) {
      try {
        client.end();
      } catch {
        // Ignore closed stream
      }
    }
    this.sseClients.clear();

    if (this.server) {
      const srv = this.server;
      this.server = null;
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
    this.db.close();
  }
}
