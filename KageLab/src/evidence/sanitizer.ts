import crypto from 'node:crypto';

export type EvidenceQuality = 'direct' | 'inferred' | 'manual' | 'unavailable';

const FORBIDDEN_KEYS = new Set([
  'auth',
  'creds',
  'privatekey',
  'privkey',
  'noisekey',
  'signedidentitykey',
  'signedprekey',
  'advsecretkey',
  'senderkey',
  'mediakey',
  'enckey',
  'mackey',
  'sessionkey',
  'password',
  'token',
  'tctoken',
  'otp',
  'qr',
  'pairingcode',
  'phonenumber',
  'rawphone',
  'conversation',
  'caption',
  'rawauth',
  'cookie',
  'cookies'
]);

const PHONE_JID_RE = /(\d{4,15})(?::\d+)?@(s\.whatsapp\.net|lid|c\.us)/gi;
const E164_PHONE_RE = /\+\d{7,15}/g;

export interface SanitizeResult {
  sanitized: unknown;
  digestSha256: string;
  byteLength: number;
  redactedCount: number;
}

export function sanitizeEvidencePayload(
  input: unknown,
  options: { maxBytes?: number; maxDepth?: number } = {}
): SanitizeResult {
  const maxBytes = options.maxBytes ?? 64 * 1024;
  const maxDepth = options.maxDepth ?? 12;
  let redactedCount = 0;

  const walk = (val: unknown, depth: number): unknown => {
    if (depth > maxDepth) {
      redactedCount += 1;
      return '[DEPTH_TRUNCATED]';
    }
    if (val === null || val === undefined) return val;
    if (typeof val === 'boolean' || typeof val === 'number') return val;
    if (typeof val === 'string') {
      let next = val.replace(PHONE_JID_RE, (_m, digits: string, domain: string) => {
        redactedCount += 1;
        return `${digits.slice(0, 2)}***${digits.slice(-2)}@${domain}`;
      });
      next = next.replace(E164_PHONE_RE, () => {
        redactedCount += 1;
        return '[REDACTED_PHONE]';
      });
      if (next.length > 2048) {
        return `${next.slice(0, 2048)}...[TRUNCATED]`;
      }
      return next;
    }
    if (val instanceof Uint8Array || Buffer.isBuffer(val)) {
      redactedCount += 1;
      return `[BINARY:${val.byteLength}B:sha256=${crypto.createHash('sha256').update(val).digest('hex').slice(0, 16)}]`;
    }
    if (Array.isArray(val)) {
      return val.slice(0, 200).map((item) => walk(item, depth + 1));
    }
    if (typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(k.toLowerCase())) {
          redactedCount += 1;
          out[k] = '[REDACTED_FORBIDDEN_FIELD]';
        } else {
          out[k] = walk(v, depth + 1);
        }
      }
      return out;
    }
    return String(val);
  };

  let sanitized = walk(input, 0);
  let serialized = JSON.stringify(sanitized);
  if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
    sanitized = {
      truncated: true,
      originalBytes: Buffer.byteLength(serialized, 'utf8'),
      maxBytes,
      preview: serialized.slice(0, Math.min(1024, maxBytes))
    };
    serialized = JSON.stringify(sanitized);
  }

  return {
    sanitized,
    digestSha256: crypto.createHash('sha256').update(serialized, 'utf8').digest('hex'),
    byteLength: Buffer.byteLength(serialized, 'utf8'),
    redactedCount
  };
}
