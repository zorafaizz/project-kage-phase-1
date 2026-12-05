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
import {
  MemoryAuthAdapter,
  buildAIRichResponseMessage,
  buildCarouselMessage,
  buildEventMessage,
  buildKeepInChatMessage,
  buildNativeFlowButtonsMessage,
  buildOrderDisplayMessage,
  type AuthStorageAdapter
} from 'zobaileys';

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
    expect(adapter.getAttachedListenerCount()).toBe(7);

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
      quoted: {
        key: { remoteJid: '62811110002@s.whatsapp.net', id: 'orig-msg-99' },
        message: { conversation: '[SYNTHETIC] quoted message' }
      }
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

  it('supports edit, delete, group operations, self identity normalization, raw message listener, read receipt, and opt-in native flow relay', async () => {
    const dir = await makeTempDir('kagemd-live-ops-');
    const relayCalls: Array<{ jid: string; msg: Record<string, unknown>; opts?: Record<string, unknown> }> = [];
    const readKeys: Array<{ id?: string | null; remoteJid?: string | null }> = [];
    const presenceCalls: Array<{ type: string; toJid?: string }> = [];

    class ExtendedFakeSocket extends FakeRealSocket {
      public user = { id: '62811110001:42@s.whatsapp.net', lid: '99887766:1@lid' };
      async groupCreate(subject: string, participants: string[]) {
        return {
          id: '120363999000111@g.us',
          subject,
          participants: participants.map((id) => ({ id }))
        };
      }
      async groupFetchAllParticipating() {
        return {
          '120363999000111@g.us': {
            id: '120363999000111@g.us',
            subject: 'KAGE Lab Protobuf Test',
            participants: [{ id: '62811110001@s.whatsapp.net' }, { id: '62811110002@s.whatsapp.net' }]
          }
        };
      }
      async groupMetadata(jid: string) {
        return {
          id: jid,
          subject: 'KAGE Lab Protobuf Test',
          size: 2,
          participants: [{ id: '62811110001@s.whatsapp.net', admin: 'superadmin' }, { id: '62811110002@s.whatsapp.net' }]
        };
      }
      async sendPresenceUpdate(type: string, toJid?: string) {
        presenceCalls.push({ type, toJid });
      }
      async readMessages(keys: Array<{ id?: string | null; remoteJid?: string | null }>) {
        readKeys.push(...keys);
      }
      async relayMessage(jid: string, msg: Record<string, unknown>, opts?: Record<string, unknown>) {
        relayCalls.push({ jid, msg, opts });
        return String(opts?.messageId ?? 'relayed-nf-1');
      }
    }

    let sockRef!: ExtendedFakeSocket;
    const adapter = new RealZoBaileysAdapter({
      sessionId: 'wa-01',
      authDir: path.join(dir, 'auth'),
      authAdapter: new MemoryAuthAdapter(),
      enabledExperimentalFeatures: [
        'RICH-NATIVE-FLOW-BUTTONS',
        'RICH-CAROUSEL',
        'RICH-AI-RICH-RESPONSE',
        'MSG-KEEP-IN-CHAT',
        'BIZ-PAYMENT-ORDER-DISPLAY'
      ],
      build: {
        engine: 'candidate',
        commit: 'test-commit',
        digest: 'sha256:test',
        version: '0.0.0-dev.2'
      },
      engineModule: {
        buildNativeFlowButtonsMessage,
        buildCarouselMessage,
        buildAIRichResponseMessage,
        buildEventMessage,
        buildKeepInChatMessage,
        buildOrderDisplayMessage,
        generateWAMessageFromContent: (_jid, message) => ({
          key: { id: 'nf-msg-100', remoteJid: '120363999000111@g.us', fromMe: true },
          message
        })
      },
      socketFactory: () => {
        sockRef = new ExtendedFakeSocket();
        queueMicrotask(() => sockRef.ev.emit('connection.update', { connection: 'open' }));
        return sockRef as unknown as SocketLike;
      }
    });

    const events: Array<{ kind: string; ackStatus?: string }> = [];
    const rawMsgs: string[] = [];
    adapter.subscribe((e) => events.push({ kind: e.kind, ackStatus: e.ackStatus }));
    adapter.onRawMessage((m) => {
      if (m.key?.id) rawMsgs.push(m.key.id);
    });

    const ctx = {
      runId: 'run-live-ops',
      caseId: 'case-live-ops',
      signal: new AbortController().signal,
      deadlineMs: 2000
    };
    await adapter.start(ctx);

    expect(adapter.getSelfIdentity()).toEqual({
      jid: '62811110001@s.whatsapp.net',
      lid: '99887766@lid'
    });

    const created = await adapter.createTestGroup('KAGE Lab Protobuf Test', ['62811110002@s.whatsapp.net']);
    expect(created.id).toBe('120363999000111@g.us');
    const groups = await adapter.listParticipatingGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0]?.participantCount).toBe(2);

    const metaRes = await adapter.perform(
      { kind: 'group.metadata', to: '120363999000111@g.us' } as any,
      ctx
    );
    expect(metaRes.status).toBe('accepted');
    expect(metaRes.evidence.groupSubject).toBe('KAGE Lab Protobuf Test');
    expect(metaRes.evidence.participantCount).toBe(2);

    const editRes = await adapter.perform(
      {
        kind: 'send.edit',
        to: '120363999000111@g.us',
        targetMessageId: 'orig-1',
        newText: '[SYNTHETIC] edited'
      } as any,
      ctx
    );
    expect(editRes.status).toBe('accepted');
    expect(sockRef.sentCalls[0]?.content).toEqual({
      text: '[SYNTHETIC] edited',
      edit: { remoteJid: '120363999000111@g.us', id: 'orig-1', fromMe: true }
    });

    const delRes = await adapter.perform(
      {
        kind: 'send.delete',
        to: '120363999000111@g.us',
        targetMessageId: 'orig-1'
      } as any,
      ctx
    );
    expect(delRes.status).toBe('accepted');
    expect(sockRef.sentCalls[1]?.content).toEqual({
      delete: { remoteJid: '120363999000111@g.us', id: 'orig-1', fromMe: true }
    });

    const nfRes = await adapter.perform(
      {
        kind: 'send.native_flow',
        to: '120363999000111@g.us',
        bodyText: '[SYNTHETIC] Choose button',
        fallbackAllowed: false,
        buttons: [{ id: 'b1', displayText: 'Opt 1' }]
      } as any,
      ctx
    );
    expect(nfRes.status).toBe('accepted');
    expect(nfRes.messageId).toBe('nf-msg-100');
    expect(nfRes.usedFallback).toBe(false);
    expect(nfRes.evidence.relayedInteractive).toBe(true);
    expect(relayCalls).toHaveLength(1);

    await adapter.sendPresence('composing', '120363999000111@g.us');
    expect(presenceCalls).toEqual([{ type: 'composing', toJid: '120363999000111@g.us' }]);

    await adapter.markRead({ remoteJid: '120363999000111@g.us', id: 'rx-1' });
    expect(readKeys).toHaveLength(1);

    sockRef.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [{ key: { id: 'rx-raw-1', remoteJid: '120363999000111@g.us' }, message: { conversation: 'hi' } }]
    });
    sockRef.ev.emit('message-receipt.update', [
      { key: { id: 'nf-msg-100', remoteJid: '120363999000111@g.us' }, receipt: { readTimestamp: 999 } }
    ]);
    sockRef.ev.emit('presence.update', {
      id: '120363999000111@g.us',
      presences: { '62811110002@s.whatsapp.net': { lastKnownPresence: 'composing' } }
    });
    sockRef.ev.emit('messages.reaction', [
      {
        key: { id: 'target-msg-1', remoteJid: '120363999000111@g.us' },
        reaction: { key: { id: 'rx-react-1', remoteJid: '120363999000111@g.us', fromMe: false }, text: '✅' }
      }
    ]);

    expect(rawMsgs).toEqual(['rx-raw-1', 'rx-react-1']);
    expect(events.some((e) => e.kind === 'message.ack' && e.ackStatus === 'read')).toBe(true);
    expect(events.some((e) => e.kind === 'presence.updated')).toBe(true);
    expect(relayCalls[0]?.opts?.additionalNodes).toBeDefined();

    // Exercise ZoBaileys expanded builders & group features (mentions, location, contact, list, carousel, ai_rich, event, keep, order)
    const mentionRes = await adapter.perform(
      { kind: 'send.text', to: '120363999000111@g.us', text: 'Ping', mentions: ['62811110002@s.whatsapp.net'] } as any,
      ctx
    );
    expect(mentionRes.status).toBe('accepted');

    const locRes = await adapter.perform(
      { kind: 'send.location', to: '120363999000111@g.us', latitude: -6.175392, longitude: 106.827153, name: 'Monas' } as any,
      ctx
    );
    expect(locRes.status).toBe('accepted');

    const vcardRes = await adapter.perform(
      {
        kind: 'send.contact',
        to: '120363999000111@g.us',
        displayName: 'KAGE Bot',
        vcard: 'BEGIN:VCARD\nVERSION:3.0\nFN:KAGE Bot\nEND:VCARD'
      } as any,
      ctx
    );
    expect(vcardRes.status).toBe('accepted');

    const listRes = await adapter.perform(
      {
        kind: 'send.native_flow',
        to: '120363999000111@g.us',
        bodyText: '[SYNTHETIC] List test',
        buttons: [],
        list: { buttonText: 'Open', sections: [{ title: 'Sec', rows: [{ id: 'r1', title: 'Row 1' }] }] }
      } as any,
      ctx
    );
    expect(listRes.status).toBe('accepted');
    expect(listRes.evidence.additionalNodesCount).toBe(1);

    for (const op of [
      {
        kind: 'send.carousel',
        to: '120363999000111@g.us',
        bodyText: 'Carousel',
        cards: [{ body: 'Card 1', buttons: [{ type: 'reply', id: 'c1', displayText: 'Yes' }] }]
      },
      {
        kind: 'send.ai_rich',
        to: '120363999000111@g.us',
        title: 'AI Report',
        codeLanguage: 'ts',
        code: 'console.log(1)',
        tableRows: [{ heading: true, cells: ['Engine', 'Status'] }, { cells: ['candidate', 'OK'] }]
      },
      {
        kind: 'send.event',
        to: '120363999000111@g.us',
        name: 'KAGE Check',
        startTimeSec: 1_800_000_000
      },
      {
        kind: 'send.keep_in_chat',
        to: '120363999000111@g.us',
        targetMessageId: 'orig-1',
        keep: true
      },
      {
        kind: 'send.order',
        to: '120363999000111@g.us',
        orderId: 'ORD-01',
        orderTitle: 'Lab Inquiry',
        itemCount: 2
      }
    ]) {
      const res = await adapter.perform(op as any, ctx);
      expect(res.status).toBe('accepted');
      expect(res.evidence.relayedInteractive).toBe(true);
    }

    // BUG-LIVE-003 regression: group quote carries participant + non-empty quoted message
    const grpQuote = await adapter.perform(
      {
        kind: 'send.text',
        to: '120363999000111@g.us',
        text: 'Group reply',
        quoteId: 'orig-g-1',
        quoteParticipant: '62811110002@s.whatsapp.net',
        quoteText: 'Quoted group msg'
      } as any,
      ctx
    );
    expect(grpQuote.status).toBe('accepted');
    const lastSent = sockRef.sentCalls[sockRef.sentCalls.length - 1]!;
    expect(lastSent.options).toEqual({
      quoted: {
        key: {
          remoteJid: '120363999000111@g.us',
          id: 'orig-g-1',
          participant: '62811110002@s.whatsapp.net'
        },
        message: { conversation: 'Quoted group msg' }
      }
    });

    // Fallback check when v0.0.0-dev.3 builders absent on mocked engineModule -> voice_note falls back to plain ptt, pin rejects cleanly
    const pttFallback = await adapter.perform(
      {
        kind: 'send.voice_note',
        to: '120363999000111@g.us',
        dataBase64: Buffer.from('OggS-test').toString('base64'),
        seconds: 3
      } as any,
      ctx
    );
    expect(pttFallback.status).toBe('accepted');
    expect(sockRef.sentCalls[sockRef.sentCalls.length - 1]!.content.ptt).toBe(true);

    // Exercise v0.0.0-dev.3 builders directly via staged candidate adapter
    const v3RelayCalls: Array<{ jid: string; msg: Record<string, unknown> }> = [];
    const v3Adapter = new RealZoBaileysAdapter({
      sessionId: 'wa-01-v3',
      authDir: path.join(dir, 'auth-v3'),
      authAdapter: new MemoryAuthAdapter(),
      build: {
        engine: 'candidate',
        commit: 'test-commit',
        digest: 'sha256:test',
        version: '0.0.0-dev.3'
      },
      engineModule: {
        buildPinInChatMessage: () => ({
          featureId: 'MSG-CORE-SEND-RECV',
          message: { pinInChatMessage: { key: { id: 'p1' }, type: 1 } },
          usedFallback: false,
          encodedByteLength: 18
        }),
        buildFormattedRichTextMessage: () => ({
          featureId: 'MSG-CORE-SEND-RECV',
          message: { extendedTextMessage: { text: 'Rich card', contextInfo: { isForwarded: true } } },
          usedFallback: false,
          encodedByteLength: 32
        }),
        buildVoiceNotePayload: (buf, o) => ({
          audio: Buffer.from(buf),
          mimetype: 'audio/ogg; codecs=opus',
          ptt: true,
          waveform: new Uint8Array(64).fill(50),
          seconds: o?.seconds ?? 2
        }),
        buildStickerPayload: (buf, o) => ({
          sticker: Buffer.from(buf),
          mimetype: 'image/webp',
          isAnimated: Boolean(o?.isAnimated)
        }),
        buildViewOnceMediaPayload: (inp) => ({
          [String(inp.kind)]: Buffer.from(inp.buffer as Buffer),
          mimetype: String(inp.mimetype),
          viewOnce: true
        }),
        sendMediaAlbum: async (_sock, _jid, items) => ({
          parentKey: { remoteJid: '120363999000111@g.us', id: 'alb-parent-1', fromMe: true },
          childMessageIds: ['alb-c1', 'alb-c2'],
          expectedImageCount: items.length,
          expectedVideoCount: 0
        }),
        generateWAMessageFromContent: (_jid, msg) => ({
          key: { id: 'v3-relayed-1', remoteJid: '120363999000111@g.us', fromMe: true },
          message: msg
        })
      },
      socketFactory: () => {
        const s = new ExtendedFakeSocket();
        s.relayMessage = async (jid, msg, opts) => {
          v3RelayCalls.push({ jid, msg });
          return String(opts?.messageId ?? 'v3-relayed-1');
        };
        queueMicrotask(() => s.ev.emit('connection.update', { connection: 'open' }));
        return s as unknown as SocketLike;
      }
    });
    await v3Adapter.start(ctx);
    const pinRes = await v3Adapter.perform(
      { kind: 'send.pin_in_chat', to: '120363999000111@g.us', targetMessageId: 'orig-g-1' } as any,
      ctx
    );
    expect(pinRes.status).toBe('accepted');
    const cardRes = await v3Adapter.perform(
      { kind: 'send.rich_card', to: '120363999000111@g.us', text: 'Card', title: 'KAGE' } as any,
      ctx
    );
    expect(cardRes.status).toBe('accepted');
    expect(v3RelayCalls).toHaveLength(2);
    const v3Ptt = await v3Adapter.perform(
      { kind: 'send.voice_note', to: '120363999000111@g.us', dataBase64: Buffer.from('OggS').toString('base64'), seconds: 2 } as any,
      ctx
    );
    expect(v3Ptt.status).toBe('accepted');
    const stickerRes = await v3Adapter.perform(
      {
        kind: 'send.sticker',
        to: '120363999000111@g.us',
        dataBase64: 'UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
        isAnimated: false
      } as any,
      ctx
    );
    expect(stickerRes.status).toBe('accepted');
    const viewOnceRes = await v3Adapter.perform(
      {
        kind: 'send.view_once',
        to: '120363999000111@g.us',
        mediaKind: 'image',
        mimeType: 'image/png',
        dataBase64: Buffer.from([137, 80, 78, 71]).toString('base64'),
        caption: 'VO test'
      } as any,
      ctx
    );
    expect(viewOnceRes.status).toBe('accepted');
    const albumRes = await v3Adapter.perform(
      {
        kind: 'send.album',
        to: '120363999000111@g.us',
        items: [
          { mediaKind: 'image', mimeType: 'image/png', dataBase64: Buffer.from([1, 2, 3, 4]).toString('base64') },
          { mediaKind: 'image', mimeType: 'image/png', dataBase64: Buffer.from([5, 6, 7, 8]).toString('base64') }
        ]
      } as any,
      ctx
    );
    expect(albumRes.status).toBe('accepted');
    expect(albumRes.messageId).toBe('alb-parent-1');
    await v3Adapter.stop(ctx);

    await adapter.stop(ctx);
  });
});
