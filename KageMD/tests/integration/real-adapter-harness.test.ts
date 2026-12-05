import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  KageLifecycleController,
  KageRuntime,
  RealZoBaileysAdapter,
  type SocketLike
} from '../../src/index.js';
import { MemoryAuthAdapter, type AuthStorageAdapter } from 'zobaileys';

const tmpDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

class FakeRealSocket implements SocketLike {
  public readonly ev = new EventEmitter();
  public sentCalls: Array<{ jid: string; content: Record<string, unknown>; options?: Record<string, unknown> }> = [];
  public endedCount = 0;
  public logoutCount = 0;
  public nextSendMode: 'ok' | 'hang' | 'missing-id' = 'ok';

  async sendMessage(jid: string, content: Record<string, unknown>, options?: Record<string, unknown>) {
    this.sentCalls.push({ jid, content, options });
    if (this.nextSendMode === 'hang') {
      return new Promise<undefined>(() => {});
    }
    if (this.nextSendMode === 'missing-id') {
      return undefined;
    }
    return { key: { id: `real-mid-${this.sentCalls.length}`, remoteJid: jid, fromMe: true } } as any;
  }

  async requestPairingCode(phoneNumber: string): Promise<string> {
    return `KAGE-${phoneNumber.slice(-4)}`;
  }

  end(): void {
    this.endedCount += 1;
  }

  async logout(): Promise<void> {
    this.logoutCount += 1;
  }
}

describe('RealZoBaileysAdapter Integration with Injected Socket Harness', () => {
  it('exercises real makeWASocket path, pairing, creds error surfacing, receipt tracking, and listener cleanup', async () => {
    const dir = await makeTempDir('kagemd-real-');
    const sockets: FakeRealSocket[] = [];
    let failCredsSave = false;

    const baseMem = new MemoryAuthAdapter();
    const flakyAuth: AuthStorageAdapter = {
      adapterName: 'flaky-test-auth',
      schemaVersion: 1,
      getCreds: () => baseMem.getCreds(),
      setCreds: async (c) => {
        if (failCredsSave) throw new Error('disk-io-failure');
        await baseMem.setCreds(c);
      },
      getKeys: (t, ids) => baseMem.getKeys(t, ids),
      setKeys: (d) => baseMem.setKeys(d),
      beginTransaction: () => baseMem.beginTransaction(),
      clear: () => baseMem.clear()
    };

    const lc = new KageLifecycleController('wa-01');
    const adapter = new RealZoBaileysAdapter({
      sessionId: 'wa-01',
      authDir: path.join(dir, 'auth'),
      lifecycle: lc,
      authAdapter: flakyAuth,
      sendTimeoutMs: 80,
      build: {
        engine: 'candidate',
        commit: 'test-commit',
        digest: 'test-digest',
        version: '0.0.0-dev.2'
      },
      socketFactory: () => {
        const s = new FakeRealSocket();
        sockets.push(s);
        queueMicrotask(() => {
          s.ev.emit('connection.update', { qr: 'SYNTHETIC-QR-PAYLOAD' });
          s.ev.emit('connection.update', { connection: 'open' });
        });
        return s;
      }
    });

    const qrs: string[] = [];
    adapter.onQr((q) => qrs.push(q));

    const events: Array<{ kind: string; ackStatus?: string }> = [];
    adapter.subscribe((ev) => events.push({ kind: ev.kind, ackStatus: ev.ackStatus }));

    const runtime = new KageRuntime({
      adapter,
      config: {
        sessionId: 'wa-01',
        mode: 'lab',
        authDir: path.join(dir, 'auth'),
        metadataDbPath: path.join(dir, 'meta.sqlite'),
        logLevel: 'silent'
      }
    });

    await runtime.start();
    expect(sockets).toHaveLength(1);
    expect(qrs).toEqual(['SYNTHETIC-QR-PAYLOAD']);
    expect(adapter.getAttachedListenerCount()).toBe(5);

    const code = await adapter.requestPairingCode('10000000001');
    expect(code).toBe('KAGE-0001');

    // Text operation reaches real sock.sendMessage
    const txRes = await runtime.perform({
      kind: 'send.text',
      to: '62811110002@s.whatsapp.net',
      text: '[SYNTHETIC] real path check'
    });
    expect(txRes.status).toBe('accepted');
    expect(txRes.stage).toBe('server_ack');
    expect(txRes.messageId).toBe('real-mid-1');

    // Simulate real receipt update event
    sockets[0]!.ev.emit('message-receipt.update', [
      { key: { id: 'real-mid-1', remoteJid: '62811110002@s.whatsapp.net' }, receipt: { receiptTimestamp: 123 } }
    ]);
    await new Promise((r) => setTimeout(r, 20));
    expect(events.some((e) => e.kind === 'message.ack' && e.ackStatus === 'delivered')).toBe(true);

    // Rich NativeFlow with fallbackAllowed=false must reject cleanly; fallbackAllowed=true labels usedFallback=true
    const denyRich = await runtime.perform({
      kind: 'send.native_flow',
      to: '62811110002@s.whatsapp.net',
      bodyText: 'Pick',
      fallbackAllowed: false,
      buttons: [{ id: 'b1', displayText: 'Yes' }]
    });
    expect(denyRich.status).toBe('rejected-before-dispatch');

    const okFallback = await runtime.perform({
      kind: 'send.native_flow',
      to: '62811110002@s.whatsapp.net',
      bodyText: 'Pick',
      fallbackAllowed: true,
      buttons: [{ id: 'b1', displayText: 'Yes' }]
    });
    expect(okFallback.status).toBe('accepted');
    expect(okFallback.usedFallback).toBe(true);

    // Send timeout classifies ambiguous and never replays
    const sentCountBeforeTimeout = sockets[0]!.sentCalls.length;
    sockets[0]!.nextSendMode = 'hang';
    const timeoutRes = await runtime.perform({
      kind: 'send.text',
      to: '62811110002@s.whatsapp.net',
      text: 'timeout-check'
    });
    expect(timeoutRes.status).toBe('ambiguous');
    expect(timeoutRes.reasonCode).toBe('ERR_AMBIGUOUS_OUTCOME');
    expect(sockets[0]!.sentCalls.length).toBe(sentCountBeforeTimeout + 1);
    sockets[0]!.nextSendMode = 'ok';

    // Creds save failure surfaces visibly & refuses further sends until healthy
    failCredsSave = true;
    sockets[0]!.ev.emit('creds.update', {});
    await new Promise((r) => setTimeout(r, 20));
    expect(adapter.getCredsHealth().credsErrorCount).toBe(1);
    const blockedAfterCredsErr = await runtime.perform({
      kind: 'send.text',
      to: '62811110002@s.whatsapp.net',
      text: 'blocked'
    });
    expect(blockedAfterCredsErr.status).toBe('rejected-before-dispatch');
    expect(blockedAfterCredsErr.reasonCode).toBe('ERR_STORAGE_TX');

    // Stop disconnects without logout and detaches all listeners so stale events are ignored
    await runtime.closeResources();
    expect(sockets[0]!.endedCount).toBe(1);
    expect(sockets[0]!.logoutCount).toBe(0);
    expect(adapter.getAttachedListenerCount()).toBe(0);

    const eventsBeforeStale = events.length;
    sockets[0]!.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [{ key: { id: 'stale-msg', remoteJid: '62811110002@s.whatsapp.net' }, message: { conversation: 'late' } }]
    });
    expect(events.length).toBe(eventsBeforeStale);
  });

  it('applies Zod defaults in RealZoBaileysAdapter.perform() and supports quoteId, reaction, poll, and media payloads', async () => {
    const dir = await makeTempDir('kagemd-real-defaults-');
    const sockets: FakeRealSocket[] = [];
    const adapter = new RealZoBaileysAdapter({
      sessionId: 'wa-01',
      authDir: path.join(dir, 'auth'),
      authAdapter: new MemoryAuthAdapter(),
      build: {
        engine: 'candidate',
        commit: 'test-commit',
        digest: 'test-digest',
        version: '0.0.0-dev.2'
      },
      socketFactory: () => {
        const s = new FakeRealSocket();
        sockets.push(s);
        queueMicrotask(() => s.ev.emit('connection.update', { connection: 'open' }));
        return s;
      }
    });

    const ctx = { runId: 'defaults-run', caseId: 'defaults-case', signal: new AbortController().signal, deadlineMs: 2000 };
    await adapter.start(ctx);

    // Call adapter.perform directly with omitted defaulted fields (featureId, selectableCount, fallbackAllowed)
    const pingRes = await adapter.perform({ kind: 'health.ping' } as any, ctx);
    expect(pingRes.status).toBe('accepted');
    expect(pingRes.featureId).toBe('TRN-WS-CORE');

    const textQuoted = await adapter.perform(
      {
        kind: 'send.text',
        to: '62811110002@s.whatsapp.net',
        text: 'quoted-reply',
        quoteId: 'orig-msg-99'
      } as any,
      ctx
    );
    expect(textQuoted.status).toBe('accepted');
    expect(textQuoted.featureId).toBe('MSG-TEXT-BASIC');
    expect(sockets[0]!.sentCalls[0]!.options).toEqual({
      quoted: { key: { remoteJid: '62811110002@s.whatsapp.net', id: 'orig-msg-99' } }
    });

    const pollRes = await adapter.perform(
      {
        kind: 'send.poll',
        to: '62811110002@s.whatsapp.net',
        name: 'Vote',
        options: ['A', 'B']
      } as any,
      ctx
    );
    expect(pollRes.status).toBe('accepted');
    expect(pollRes.featureId).toBe('MSG-POLL-CREATION');
    expect(sockets[0]!.sentCalls[1]!.content).toEqual({
      poll: { name: 'Vote', values: ['A', 'B'], selectableCount: 1 }
    });

    const reactRes = await adapter.perform(
      {
        kind: 'send.reaction',
        to: '62811110002@s.whatsapp.net',
        targetMessageId: 'orig-msg-99',
        emoji: '✅'
      } as any,
      ctx
    );
    expect(reactRes.status).toBe('accepted');
    expect(reactRes.featureId).toBe('MSG-REACTION');
    expect(sockets[0]!.sentCalls[2]!.content).toEqual({
      react: { text: '✅', key: { remoteJid: '62811110002@s.whatsapp.net', id: 'orig-msg-99' } }
    });

    const imgRes = await adapter.perform(
      {
        kind: 'send.media',
        to: '62811110002@s.whatsapp.net',
        mediaKind: 'image',
        mimeType: 'image/png',
        dataBase64: Buffer.from('pngbytes').toString('base64'),
        caption: 'synthetic-img'
      } as any,
      ctx
    );
    expect(imgRes.status).toBe('accepted');
    expect(imgRes.featureId).toBe('MED-SSRF-BOUNDED-FETCH');
    expect(Buffer.isBuffer(sockets[0]!.sentCalls[3]!.content.image)).toBe(true);

    const docRes = await adapter.perform(
      {
        kind: 'send.media',
        to: '62811110002@s.whatsapp.net',
        mediaKind: 'document',
        mimeType: 'application/pdf',
        dataBase64: Buffer.from('pdfbytes').toString('base64'),
        fileName: 'report.pdf'
      } as any,
      ctx
    );
    expect(docRes.status).toBe('accepted');
    expect(sockets[0]!.sentCalls[4]!.content.fileName).toBe('report.pdf');

    const audioRes = await adapter.perform(
      {
        kind: 'send.media',
        to: '62811110002@s.whatsapp.net',
        mediaKind: 'audio',
        mimeType: 'audio/ogg',
        dataBase64: Buffer.from('oggbytes').toString('base64')
      } as any,
      ctx
    );
    expect(audioRes.status).toBe('accepted');
    expect(sockets[0]!.sentCalls[5]!.content.ptt).toBe(false);

    const nfDefaultDenied = await adapter.perform(
      {
        kind: 'send.native_flow',
        to: '62811110002@s.whatsapp.net',
        bodyText: 'Pick',
        buttons: [{ id: 'b1', displayText: 'Yes' }]
      } as any,
      ctx
    );
    expect(nfDefaultDenied.status).toBe('rejected-before-dispatch');
    expect(nfDefaultDenied.featureId).toBe('RICH-NATIVE-FLOW-BUTTONS');

    await adapter.stop(ctx);
  });

  it('resolves and caches latest WA Web version only when resolveLatestWaVersion is enabled, and classifies 405 cleanly', async () => {
    const dir = await makeTempDir('kagemd-wa-version-');

    const build = {
      engine: 'candidate' as const,
      commit: 'test-commit',
      digest: 'sha256:test',
      version: '1.0.0'
    };

    // 1) Default (resolveLatestWaVersion omitted/false): never fetches WA version or injects version
    let defaultFetchCount = 0;
    const defaultConfigs: Array<Record<string, unknown>> = [];
    const defaultAdapter = new RealZoBaileysAdapter({
      sessionId: 'wa-ver-default',
      authDir: path.join(dir, 'default'),
      build,
      engineModule: {
        fetchLatestWaWebVersion: async () => {
          defaultFetchCount += 1;
          return { version: [2, 3000, 1057516231], isLatest: true };
        }
      },
      socketFactory: (cfg) => {
        defaultConfigs.push(cfg as Record<string, unknown>);
        const s = new FakeRealSocket();
        queueMicrotask(() => s.ev.emit('connection.update', { connection: 'open' }));
        return s;
      }
    });

    const ctxDefault = {
      runId: 'run-ver-default',
      caseId: 'case-ver-default',
      signal: new AbortController().signal,
      deadlineMs: 2000
    };
    await defaultAdapter.start(ctxDefault);
    expect(defaultFetchCount).toBe(0);
    expect(defaultConfigs[0]?.version).toBeUndefined();
    await defaultAdapter.stop(ctxDefault);

    // 2) Enabled (resolveLatestWaVersion: true): fetches once, caches across 515 restart
    let enabledFetchCount = 0;
    const enabledConfigs: Array<Record<string, unknown>> = [];
    const enabledSockets: FakeRealSocket[] = [];
    const enabledAdapter = new RealZoBaileysAdapter({
      sessionId: 'wa-ver-enabled',
      authDir: path.join(dir, 'enabled'),
      build,
      resolveLatestWaVersion: true,
      engineModule: {
        fetchLatestWaWebVersion: async () => {
          enabledFetchCount += 1;
          return { version: [2, 3000, 1057516231], isLatest: true };
        }
      },
      socketFactory: (cfg) => {
        enabledConfigs.push(cfg as Record<string, unknown>);
        const s = new FakeRealSocket();
        enabledSockets.push(s);
        const genIdx = enabledSockets.length;
        queueMicrotask(() => {
          if (genIdx === 1) {
            s.ev.emit('connection.update', {
              connection: 'close',
              lastDisconnect: { error: { output: { statusCode: 515 } } }
            });
          } else {
            s.ev.emit('connection.update', { connection: 'open' });
          }
        });
        return s;
      }
    });

    const ctxEnabled = {
      runId: 'run-ver-enabled',
      caseId: 'case-ver-enabled',
      signal: new AbortController().signal,
      deadlineMs: 2000
    };
    await enabledAdapter.start(ctxEnabled);
    expect(enabledFetchCount).toBe(1);
    expect(enabledConfigs).toHaveLength(2);
    expect(enabledConfigs[0]?.version).toEqual([2, 3000, 1057516231]);
    expect(enabledConfigs[1]?.version).toEqual([2, 3000, 1057516231]);
    await enabledAdapter.stop(ctxEnabled);

    // 3) 405 disconnect maps to ERR_LIFECYCLE_INVALID with waVersion context
    const adapter405 = new RealZoBaileysAdapter({
      sessionId: 'wa-ver-405',
      authDir: path.join(dir, 'status405'),
      build,
      waVersion: [2, 3000, 1043857760],
      socketFactory: () => {
        const s = new FakeRealSocket();
        queueMicrotask(() =>
          s.ev.emit('connection.update', {
            connection: 'close',
            lastDisconnect: { error: { output: { statusCode: 405 } } }
          })
        );
        return s;
      }
    });
    const ctx405 = {
      runId: 'run-ver-405',
      caseId: 'case-ver-405',
      signal: new AbortController().signal,
      deadlineMs: 2000
    };
    await expect(adapter405.start(ctx405)).rejects.toMatchObject({
      code: 'ERR_LIFECYCLE_INVALID',
      message: expect.stringContaining('waVersion=2.3000.1043857760')
    });
    await adapter405.stop(ctx405);
  });
});
