import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { z } from 'zod';

const MAX_UDS_FRAME_BYTES = 256 * 1024;

export const UdsRequestSchema = z.object({
  schemaVersion: z.literal(1),
  requestId: z.string().min(1).max(64),
  method: z.enum([
    'controller.status',
    'workers.status',
    'workers.start',
    'workers.stop',
    'scenario.run',
    'controller.stop'
  ]),
  params: z.record(z.unknown()).default({})
});
export type UdsRequest = z.infer<typeof UdsRequestSchema>;

export interface UdsResponse {
  schemaVersion: 1;
  requestId: string;
  ok: boolean;
  data?: unknown;
  error?: string;
}

export class LocalUdsServer {
  private server: net.Server | null = null;

  constructor(
    private readonly socketPath: string,
    private readonly handler: (req: UdsRequest) => Promise<unknown>
  ) {}

  public async start(): Promise<void> {
    const dir = path.dirname(this.socketPath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (fs.existsSync(this.socketPath)) {
      fs.unlinkSync(this.socketPath);
    }

    this.server = net.createServer((socket) => {
      let buf = '';
      socket.setEncoding('utf8');
      socket.on('data', async (chunk: string) => {
        buf += chunk;
        if (Buffer.byteLength(buf, 'utf8') > MAX_UDS_FRAME_BYTES) {
          socket.write(
            `${JSON.stringify({ schemaVersion: 1, requestId: 'overflow', ok: false, error: 'Request exceeds 256KB bound' })}\n`
          );
          socket.destroy();
          return;
        }
        const nl = buf.indexOf('\n');
        if (nl < 0) return;
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);

        let reqId = 'unknown';
        try {
          const parsed = UdsRequestSchema.parse(JSON.parse(line));
          reqId = parsed.requestId;
          const data = await this.handler(parsed);
          const resp: UdsResponse = { schemaVersion: 1, requestId: reqId, ok: true, data };
          socket.write(`${JSON.stringify(resp)}\n`);
        } catch (err) {
          const resp: UdsResponse = {
            schemaVersion: 1,
            requestId: reqId,
            ok: false,
            error: err instanceof Error ? err.message : String(err)
          };
          socket.write(`${JSON.stringify(resp)}\n`);
        }
      });
    });

    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(this.socketPath, () => {
        try {
          fs.chmodSync(this.socketPath, 0o600);
        } catch {
          // Best-effort socket ACL
        }
        resolve();
      });
    });
  }

  public async stop(): Promise<void> {
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
    if (fs.existsSync(this.socketPath)) {
      fs.unlinkSync(this.socketPath);
    }
  }
}

export async function callLocalUds(
  socketPath: string,
  req: UdsRequest,
  timeoutMs = 10_000
): Promise<UdsResponse> {
  return new Promise((resolve, reject) => {
    const client = net.createConnection({ path: socketPath });
    let buf = '';
    const timer = setTimeout(() => {
      client.destroy();
      reject(new Error(`UDS request ${req.method} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    client.setEncoding('utf8');
    client.once('connect', () => {
      client.write(`${JSON.stringify(req)}\n`);
    });
    client.on('data', (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf('\n');
      if (nl < 0) return;
      clearTimeout(timer);
      const line = buf.slice(0, nl);
      client.end();
      try {
        resolve(JSON.parse(line) as UdsResponse);
      } catch (err) {
        reject(err);
      }
    });
    client.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}
