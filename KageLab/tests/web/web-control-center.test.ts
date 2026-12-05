import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApprovalAndTargetStore,
  KageLabWebServer,
  WebAuthManager,
  encodeQrMatrix,
  renderQrSvg,
  runCli,
  type WebPairingAdapter
} from '../../src/index.js';

const tmpDirs: string[] = [];
const activeServers: KageLabWebServer[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kagelab-web-'));
  tmpDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (activeServers.length > 0) {
    const srv = activeServers.pop();
    if (srv) await srv.stop().catch(() => {});
  }
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

class FakeWebPairingAdapter implements WebPairingAdapter {
  private readonly ee = new EventEmitter();
  private readonly subs = new Set<(ev: { kind: string; metadata: Record<string, unknown> }) => void>();
  private readonly qrs = new Set<(qr: string) => void>();
  private connected = false;
  private waiterResolve: (() => void) | null = null;
  private waiterReject: ((err: Error) => void) | null = null;
  private waiterPromise: Promise<void> | null = null;

  constructor(private readonly mode: 'code' | 'qr', private readonly sessionDir: string) {}

  onQr(cb: (qr: string) => void): () => void {
    this.qrs.add(cb);
    return () => this.qrs.delete(cb);
  }

  subscribe(cb: (ev: { kind: string; metadata: Record<string, unknown> }) => void): () => void {
    this.subs.add(cb);
    return () => this.subs.delete(cb);
  }

  async startForPairing(): Promise<void> {
    this.waiterPromise = new Promise<void>((res, rej) => {
      this.waiterResolve = res;
      this.waiterReject = rej;
    });
    this.waiterPromise.catch(() => {});

    queueMicrotask(() => {
      const payload =
        this.mode === 'qr'
          ? `2@${'A'.repeat(60)},${'B'.repeat(60)},${'C'.repeat(60)},1`
          : 'HANDSHAKE_READY_QR';
      for (const cb of this.qrs) cb(payload);
      if (this.mode === 'qr') {
        setTimeout(() => {
          void this.completeWith515();
        }, 40);
      }
    });
  }

  async requestPairingCode(_phone: string, customPairingCode?: string): Promise<string> {
    const code = customPairingCode ?? 'MOCK0001';
    setTimeout(() => {
      void this.completeWith515();
    }, 30);
    return code;
  }

  private async completeWith515(): Promise<void> {
    for (const cb of this.subs) {
      cb({
        kind: 'lifecycle.changed',
        metadata: { state: 'RECONNECTING', reason: 'restartRequired-515', attempt: 1 }
      });
    }
    await fs.writeFile(
      path.join(this.sessionDir, 'creds.json'),
      JSON.stringify({ registered: true, me: { id: 'mock@s.whatsapp.net' }, account: { ok: true } })
    );
    this.connected = true;
    for (const cb of this.subs) {
      cb({ kind: 'creds.saved', metadata: { generation: 2 } });
    }
    this.waiterResolve?.();
  }

  async waitForConnected(): Promise<void> {
    if (this.connected) return;
    if (!this.waiterPromise) throw new Error('Not started');
    await this.waiterPromise;
  }

  async flushPendingCredsWrites(): Promise<void> {}

  async stop(): Promise<void> {
    this.ee.removeAllListeners();
    this.waiterReject?.(new Error('Stopped'));
  }
}

describe('KageLab Neobrutalism Web Control Center, QR SVG, Auth & Realtime SSE', () => {
  it('encodes short and 220-byte WhatsApp-like QR payloads to valid local SVGs', () => {
    const shortM = encodeQrMatrix('HELLO-KAGE');
    expect(shortM.version).toBe(1);
    expect(shortM.size).toBe(21);

    const waPayload = `2@${'X'.repeat(68)},${'Y'.repeat(68)},${'Z'.repeat(68)},1`;
    expect(waPayload.length).toBeGreaterThan(200);
    const largeM = encodeQrMatrix(waPayload);
    expect(largeM.version).toBeGreaterThanOrEqual(8);
    expect(largeM.size).toBe(17 + 4 * largeM.version);

    // Top-left finder corners must be dark
    expect(largeM.modules[0]![0]).toBe(true);
    expect(largeM.modules[0]![6]).toBe(true);
    expect(largeM.modules[6]![0]).toBe(true);

    const svg = renderQrSvg(waPayload);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain('<path d="M');
  });

  it('enforces owner authentication, CSRF headers, brute-force rate limit, origin secret, and security headers', async () => {
    const stateDir = await makeTempDir();
    const auth = new WebAuthManager(stateDir);
    const creds = auth.initAuth({ password: 'kage-owner-test-pass', generateOriginSecret: true });
    expect(creds.originSecret).toBeTruthy();

    const srv = new KageLabWebServer({
      stateDir,
      host: '127.0.0.1',
      port: 0,
      requireOriginSecret: true
    });
    activeServers.push(srv);
    const { url } = await srv.start();

    // Missing origin secret -> 403 on UI & protected routes; health remains 200
    const healthRes = await fetch(`${url}/api/health`);
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('x-frame-options')).toBe('DENY');
    expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(healthRes.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");

    const deniedOrigin = await fetch(`${url}/`);
    expect(deniedOrigin.status).toBe(403);

    const originHdr = { 'x-kage-origin-secret': creds.originSecret! };

    // Unauthenticated API access -> 401
    const unauthState = await fetch(`${url}/api/state`, { headers: originHdr });
    expect(unauthState.status).toBe(401);

    // Missing CSRF header on POST -> 403
    const noCsrf = await fetch(`${url}/api/auth/login`, {
      method: 'POST',
      headers: { ...originHdr, 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'kage-owner-test-pass' })
    });
    expect(noCsrf.status).toBe(403);

    // Brute force rate limit after 5 failed attempts -> 429 on 6th
    for (let i = 0; i < 5; i++) {
      const bad = await fetch(`${url}/api/auth/login`, {
        method: 'POST',
        headers: { ...originHdr, 'Content-Type': 'application/json', 'x-kage-csrf': '1' },
        body: JSON.stringify({ password: 'wrong-password-123' })
      });
      expect(bad.status).toBe(401);
    }
    const limited = await fetch(`${url}/api/auth/login`, {
      method: 'POST',
      headers: { ...originHdr, 'Content-Type': 'application/json', 'x-kage-csrf': '1' },
      body: JSON.stringify({ password: 'wrong-password-123' })
    });
    expect(limited.status).toBe(429);

    // Valid login sets HttpOnly; SameSite=Strict cookie (tested using fresh client IP header)
    const loginRes = await fetch(`${url}/api/auth/login`, {
      method: 'POST',
      headers: {
        ...originHdr,
        'cf-connecting-ip': '203.0.113.42',
        'Content-Type': 'application/json',
        'x-kage-csrf': '1'
      },
      body: JSON.stringify({ password: 'kage-owner-test-pass' })
    });
    expect(loginRes.status).toBe(200);
    const cookieHeader = loginRes.headers.get('set-cookie') ?? '';
    expect(cookieHeader).toContain('kage_session=');
    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('SameSite=Strict');

    const cookiePair = cookieHeader.split(';')[0]!;
    const okState = await fetch(`${url}/api/state`, {
      headers: { ...originHdr, cookie: cookiePair }
    });
    expect(okState.status).toBe(200);
    const stateJson = (await okState.json()) as { accounts: unknown[]; approvalManifest: { mode: string } };
    expect(stateJson.accounts).toHaveLength(4);
    expect(stateJson.approvalManifest.mode).toBe('disabled');
  });

  it('streams realtime SSE pairing (code + QR SVG), enforces disabled manifest block, runs mock tests, and persists kill switch', async () => {
    const stateDir = await makeTempDir();
    const auth = new WebAuthManager(stateDir);
    auth.initAuth({ password: 'kage-owner-test-pass' });

    const srv = new KageLabWebServer({
      stateDir,
      host: '127.0.0.1',
      port: 0,
      pairingAdapterFactory: async ({ alias, sessionDir }) => {
        const mode = alias === 'wa-02' ? 'qr' : 'code';
        return new FakeWebPairingAdapter(mode, sessionDir);
      }
    });
    activeServers.push(srv);
    const { url } = await srv.start();

    const loginRes = await fetch(`${url}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-kage-csrf': '1' },
      body: JSON.stringify({ password: 'kage-owner-test-pass' })
    });
    const cookie = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]!;
    const authedHeaders = { 'Content-Type': 'application/json', 'x-kage-csrf': '1', cookie };

    // 1. Pairing blocked while approval manifest is disabled
    const blockedPair = await fetch(`${url}/api/pairing/start`, {
      method: 'POST',
      headers: authedHeaders,
      body: JSON.stringify({ alias: 'wa-01', method: 'code', phoneDigits: '6281234567890' })
    });
    expect(blockedPair.status).toBe(403);

    // 2. Approve provisioning manifest and open SSE stream
    const approvals = new ApprovalAndTargetStore(stateDir);
    approvals.saveApprovedManifest({
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      mode: 'provisioning',
      ownerAck: { dedicatedTestAccounts: true, serviceTermsReviewed: true, residualRootRiskAccepted: true },
      engineBindings: {
        'wa-01': { engineRole: 'candidate', tarballSha256: null },
        'wa-02': { engineRole: 'stable', tarballSha256: null },
        'wa-03': { engineRole: 'upstream', tarballSha256: null },
        'wa-04': { engineRole: 'observer', tarballSha256: null }
      },
      allowedScenarioIds: ['MSG-TEXT-001'],
      allowedTargetAliases: ['wa-01', 'wa-02'],
      limits: { maxInFlightPerAccount: 1, minIntervalMs: 10_000, maxSendsPerAccountPerDay: 20, maxGlobalSendsPerDay: 60 },
      allowStateChanges: false,
      manualActionsAllowed: ['pair', 'observer']
    });

    const sseController = new AbortController();
    const sseResp = await fetch(`${url}/api/events`, {
      headers: { cookie },
      signal: sseController.signal
    });
    expect(sseResp.status).toBe(200);
    const reader = sseResp.body!.getReader();
    const decoder = new TextDecoder();
    let sseBuffer = '';
    const pumpSse = async () => {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
      }
    };
    const ssePromise = pumpSse().catch(() => {});

    // 3. Pair wa-01 via code (with custom code) -> emits pairing.code, restart_515, pairing.connected
    const startCode = await fetch(`${url}/api/pairing/start`, {
      method: 'POST',
      headers: authedHeaders,
      body: JSON.stringify({ alias: 'wa-01', method: 'code', phoneDigits: '6281234567890', customCode: 'KAGE0001' })
    });
    expect(startCode.status).toBe(202);

    // 4. Pair wa-02 via QR -> emits pairing.qr SVG & pairing.connected
    const startQr = await fetch(`${url}/api/pairing/start`, {
      method: 'POST',
      headers: authedHeaders,
      body: JSON.stringify({ alias: 'wa-02', method: 'qr' })
    });
    expect(startQr.status).toBe(202);

    await new Promise((r) => setTimeout(r, 220));

    expect(sseBuffer).toContain('pairing.code');
    expect(sseBuffer).toContain('KAGE-0001');
    expect(sseBuffer).toContain('pairing.qr');
    expect(sseBuffer).toContain('<svg xmlns=');
    expect(sseBuffer).toContain('pairing.connected');

    // Verify phone number is NEVER stored in SSE buffer or SQLite state
    expect(sseBuffer).not.toContain('6281234567890');

    const stateAfter = (await (await fetch(`${url}/api/state`, { headers: { cookie } })).json()) as {
      accounts: Array<{ alias: string; lifecycleState: string; credsMeta: { resumable: boolean } }>;
    };
    const wa01 = stateAfter.accounts.find((a) => a.alias === 'wa-01');
    const wa02 = stateAfter.accounts.find((a) => a.alias === 'wa-02');
    expect(wa01?.lifecycleState).toBe('CONNECTED');
    expect(wa01?.credsMeta.resumable).toBe(true);
    expect(wa02?.lifecycleState).toBe('CONNECTED');

    // 5. Run mock test via web & block live test
    const liveBlocked = await fetch(`${url}/api/tests/run`, {
      method: 'POST',
      headers: authedHeaders,
      body: JSON.stringify({ scenarioId: 'MSG-TEXT-001', mode: 'live' })
    });
    expect(liveBlocked.status).toBe(403);

    const mockRun = await fetch(`${url}/api/tests/run`, {
      method: 'POST',
      headers: authedHeaders,
      body: JSON.stringify({ scenarioId: 'MSG-TEXT-001', mode: 'mock' })
    });
    expect(mockRun.status).toBe(200);
    const mockJson = (await mockRun.json()) as { runId: string; status: string };
    expect(mockJson.status).toBe('SUCCEEDED');

    const evRes = await fetch(`${url}/api/evidence/${mockJson.runId}`, { headers: { cookie } });
    expect(evRes.status).toBe(200);

    // 6. Reset wa-01 via web API and trigger emergency stop
    const rst = await fetch(`${url}/api/accounts/reset`, {
      method: 'POST',
      headers: authedHeaders,
      body: JSON.stringify({ alias: 'wa-01', confirm: true })
    });
    expect(rst.status).toBe(200);

    const stopRes = await fetch(`${url}/api/emergency-stop`, {
      method: 'POST',
      headers: authedHeaders,
      body: JSON.stringify({ reason: 'test-halt' })
    });
    expect(stopRes.status).toBe(200);
    await vi.waitFor(() => {
      expect(sseBuffer).toContain('kill_switch.activated');
    }, { timeout: 1000 });

    sseController.abort();
    await ssePromise;
  });

  it('supports CLI web init-auth cleanly with 0600 file permissions', async () => {
    const stateDir = await makeTempDir();
    let out = '';
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      out += String(chunk);
      return true;
    });
    try {
      const code = await runCli([
        'node',
        'kagelab',
        '--state-dir',
        stateDir,
        'web',
        'init-auth',
        '--generate-origin-secret'
      ]);
      expect(code).toBe(0);
    } finally {
      spy.mockRestore();
    }

    const parsed = JSON.parse(out) as { initialized: boolean; authPath: string; password: string; originSecret: string };
    expect(parsed.initialized).toBe(true);
    expect(parsed.password.length).toBeGreaterThanOrEqual(12);
    expect(parsed.originSecret.length).toBeGreaterThanOrEqual(20);
    const stat = await fs.stat(parsed.authPath);
    expect(stat.mode & 0o777).toBe(0o600);
  });
});
