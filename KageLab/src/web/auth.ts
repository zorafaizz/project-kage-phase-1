import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const WebAuthFileSchema = z.object({
  schemaVersion: z.literal(1),
  saltHex: z.string().min(16),
  passwordHashHex: z.string().min(64),
  sessionSecretHex: z.string().min(64),
  originSecretHashHex: z.string().min(64).nullable().default(null),
  createdAt: z.string().min(1)
});

export type WebAuthRecord = z.infer<typeof WebAuthFileSchema>;

const SESSION_COOKIE_NAME = 'kage_session';
const SESSION_TTL_MS = 4 * 3_600_000;
const RATE_LIMIT_WINDOW_MS = 5 * 60_000;
const RATE_LIMIT_MAX_ATTEMPTS = 5;

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function parseCookieHeader(headerValue: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headerValue) return out;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

export class WebAuthManager {
  private readonly authPath: string;
  private readonly failedAttempts = new Map<string, { count: number; windowStartMs: number }>();

  constructor(stateDir: string) {
    const configDir = path.join(path.resolve(stateDir), 'configuration');
    fs.mkdirSync(configDir, { recursive: true, mode: 0o700 });
    this.authPath = path.join(configDir, 'web-auth.json');
  }

  public getAuthFilePath(): string {
    return this.authPath;
  }

  public isInitialized(): boolean {
    return fs.existsSync(this.authPath);
  }

  public initAuth(opts: {
    password?: string;
    originSecret?: string;
    generateOriginSecret?: boolean;
  } = {}): {
    authPath: string;
    password: string;
    originSecret: string | null;
    createdAt: string;
  } {
    const password =
      opts.password && opts.password.length > 0
        ? opts.password
        : crypto.randomBytes(18).toString('base64url');
    if (password.length < 8) {
      throw new Error('Owner password must be at least 8 characters');
    }

    const existing = this.loadRecord();
    const originSecret =
      opts.originSecret && opts.originSecret.length > 0
        ? opts.originSecret
        : opts.generateOriginSecret
          ? crypto.randomBytes(32).toString('base64url')
          : null;

    const salt = crypto.randomBytes(16);
    const derived = crypto.scryptSync(password, salt, 64);
    const sessionSecretHex = crypto.randomBytes(32).toString('hex');
    const createdAt = new Date().toISOString();

    const record: WebAuthRecord = WebAuthFileSchema.parse({
      schemaVersion: 1,
      saltHex: salt.toString('hex'),
      passwordHashHex: derived.toString('hex'),
      sessionSecretHex,
      originSecretHashHex: originSecret ? sha256Hex(originSecret) : existing?.originSecretHashHex ?? null,
      createdAt
    });

    fs.writeFileSync(this.authPath, JSON.stringify(record, null, 2), { mode: 0o600 });
    this.failedAttempts.clear();

    return {
      authPath: this.authPath,
      password,
      originSecret,
      createdAt
    };
  }

  private loadRecord(): WebAuthRecord | null {
    if (!fs.existsSync(this.authPath)) return null;
    return WebAuthFileSchema.parse(JSON.parse(fs.readFileSync(this.authPath, 'utf8')));
  }

  public hasOriginSecretConfigured(): boolean {
    const rec = this.loadRecord();
    return Boolean(rec?.originSecretHashHex);
  }

  public verifyOriginSecret(headerValue: string | undefined): boolean {
    const rec = this.loadRecord();
    if (!rec?.originSecretHashHex) return false;
    if (!headerValue) return false;
    const actualBuf = Buffer.from(sha256Hex(headerValue), 'hex');
    const expectedBuf = Buffer.from(rec.originSecretHashHex, 'hex');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  }

  public verifyPassword(
    candidate: string,
    clientKey: string,
    nowMs: number = Date.now()
  ): { ok: boolean; rateLimited?: boolean; retryAfterSec?: number; uninitialized?: boolean } {
    const rec = this.loadRecord();
    if (!rec) {
      return { ok: false, uninitialized: true };
    }

    const entry = this.failedAttempts.get(clientKey);
    if (entry) {
      if (nowMs - entry.windowStartMs > RATE_LIMIT_WINDOW_MS) {
        this.failedAttempts.delete(clientKey);
      } else if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
        const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (nowMs - entry.windowStartMs)) / 1000));
        return { ok: false, rateLimited: true, retryAfterSec };
      }
    }

    const salt = Buffer.from(rec.saltHex, 'hex');
    const expected = Buffer.from(rec.passwordHashHex, 'hex');
    const actual = crypto.scryptSync(candidate, salt, 64);

    if (actual.length === expected.length && crypto.timingSafeEqual(actual, expected)) {
      this.failedAttempts.delete(clientKey);
      return { ok: true };
    }

    const cur = this.failedAttempts.get(clientKey);
    if (!cur || nowMs - cur.windowStartMs > RATE_LIMIT_WINDOW_MS) {
      this.failedAttempts.set(clientKey, { count: 1, windowStartMs: nowMs });
    } else {
      cur.count += 1;
    }
    return { ok: false };
  }

  public issueSessionCookie(isHttps: boolean, nowMs: number = Date.now()): { cookieHeader: string; expiresAt: string } {
    const rec = this.loadRecord();
    if (!rec) {
      throw new Error('Web auth is not initialized');
    }
    const expMs = nowMs + SESSION_TTL_MS;
    const nonce = crypto.randomBytes(12).toString('hex');
    const payload = `v1.${expMs}.${nonce}`;
    const sig = crypto
      .createHmac('sha256', Buffer.from(rec.sessionSecretHex, 'hex'))
      .update(payload)
      .digest('base64url');
    const token = `${payload}.${sig}`;
    const parts = [
      `${SESSION_COOKIE_NAME}=${token}`,
      'HttpOnly',
      'SameSite=Strict',
      'Path=/',
      `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
    ];
    if (isHttps) parts.push('Secure');
    return {
      cookieHeader: parts.join('; '),
      expiresAt: new Date(expMs).toISOString()
    };
  }

  public verifySessionCookie(
    cookieHeader: string | undefined,
    nowMs: number = Date.now()
  ): { valid: boolean; expiresAt?: string } {
    const rec = this.loadRecord();
    if (!rec) return { valid: false };
    const cookies = parseCookieHeader(cookieHeader);
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token) return { valid: false };

    const segs = token.split('.');
    if (segs.length !== 4 || segs[0] !== 'v1') return { valid: false };
    const [ver, expStr, nonce, sig] = segs;
    const expMs = Number(expStr);
    if (!Number.isFinite(expMs) || expMs <= nowMs || !nonce || !sig) {
      return { valid: false };
    }

    const payload = `${ver}.${expStr}.${nonce}`;
    const expectedSig = crypto
      .createHmac('sha256', Buffer.from(rec.sessionSecretHex, 'hex'))
      .update(payload)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false };
    }
    return { valid: true, expiresAt: new Date(expMs).toISOString() };
  }

  public clearSessionCookie(isHttps: boolean): string {
    const parts = [
      `${SESSION_COOKIE_NAME}=`,
      'HttpOnly',
      'SameSite=Strict',
      'Path=/',
      'Max-Age=0'
    ];
    if (isHttps) parts.push('Secure');
    return parts.join('; ');
  }
}
