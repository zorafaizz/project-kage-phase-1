export interface Env {
  ORIGIN_URL: string;
  ORIGIN_SHARED_SECRET: string;
}

const MAX_BODY_BYTES = 64 * 1024;
const ALLOWED_METHODS = new Set(['GET', 'POST', 'HEAD', 'OPTIONS']);

function withSecurityHeaders(headers: Headers): Headers {
  const next = new Headers(headers);
  next.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next.set('X-Content-Type-Options', 'nosniff');
  next.set('X-Frame-Options', 'DENY');
  next.set('Referrer-Policy', 'no-referrer');
  return next;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!env.ORIGIN_URL || !env.ORIGIN_SHARED_SECRET) {
      return new Response(
        JSON.stringify({ error: 'Worker not configured: ORIGIN_URL and ORIGIN_SHARED_SECRET required' }),
        {
          status: 503,
          headers: withSecurityHeaders(new Headers({ 'Content-Type': 'application/json; charset=utf-8' }))
        }
      );
    }

    let originBase: URL;
    try {
      originBase = new URL(env.ORIGIN_URL);
      if (originBase.protocol !== 'https:') {
        throw new Error('ORIGIN_URL must use https://');
      }
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid ORIGIN_URL configuration' }), {
        status: 503,
        headers: withSecurityHeaders(new Headers({ 'Content-Type': 'application/json; charset=utf-8' }))
      });
    }

    if (!ALLOWED_METHODS.has(request.method.toUpperCase())) {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: withSecurityHeaders(new Headers({ 'Content-Type': 'application/json; charset=utf-8' }))
      });
    }

    const contentLength = Number(request.headers.get('content-length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return new Response(JSON.stringify({ error: 'Request payload exceeds 64KB limit' }), {
        status: 413,
        headers: withSecurityHeaders(new Headers({ 'Content-Type': 'application/json; charset=utf-8' }))
      });
    }

    const incomingUrl = new URL(request.url);
    const targetUrl = new URL(incomingUrl.pathname + incomingUrl.search, originBase);

    const upstreamHeaders = new Headers();
    for (const key of ['accept', 'content-type', 'cookie', 'x-kage-csrf', 'last-event-id']) {
      const val = request.headers.get(key);
      if (val) upstreamHeaders.set(key, val);
    }
    const cfIp = request.headers.get('cf-connecting-ip');
    if (cfIp) upstreamHeaders.set('cf-connecting-ip', cfIp);
    upstreamHeaders.set('x-forwarded-proto', 'https');
    upstreamHeaders.set('x-forwarded-host', incomingUrl.host);
    upstreamHeaders.set('x-kage-origin-secret', env.ORIGIN_SHARED_SECRET);

    let bodyBuf: ArrayBuffer | undefined;
    if (request.method === 'POST') {
      bodyBuf = await request.arrayBuffer();
      if (bodyBuf.byteLength > MAX_BODY_BYTES) {
        return new Response(JSON.stringify({ error: 'Request payload exceeds 64KB limit' }), {
          status: 413,
          headers: withSecurityHeaders(new Headers({ 'Content-Type': 'application/json; charset=utf-8' }))
        });
      }
    }

    const upstreamResp = await fetch(targetUrl.toString(), {
      method: request.method,
      headers: upstreamHeaders,
      body: bodyBuf,
      redirect: 'manual'
    });

    const respHeaders = withSecurityHeaders(upstreamResp.headers);
    const contentType = respHeaders.get('content-type') ?? '';
    if (contentType.includes('text/event-stream')) {
      respHeaders.set('Cache-Control', 'no-cache, no-transform');
    }

    return new Response(upstreamResp.body, {
      status: upstreamResp.status,
      statusText: upstreamResp.statusText,
      headers: respHeaders
    });
  }
};
