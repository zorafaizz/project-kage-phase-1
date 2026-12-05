import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  KageError,
  KageLifecycleController,
  RealZoBaileysAdapter,
  inspectAuthSessionMetadata,
  normalizeCustomPairingCode,
  type SocketLike
} from '../../src/index.js';
import { MemoryAuthAdapter, initAuthCreds, type AuthStorageAdapter } from 'zobaileys';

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

class RestartSimSocket implements SocketLike {
  public readonly ev = new EventEmitter();
  public pairingCalls: Array<{ phone: string; customCode?: string }> = [];
  public endedCount = 0;

  async sendMessage() {
    return { key: { id: 'm1' } } as any;
  }

  async requestPairingCode(phoneNumber: string, customPairingCode?: string): Promise<string> {
    this.pairingCalls.push({ phone: phoneNumber, customCode: customPairingCode });
    return customPairingCode ?? '12345678';
  }

  end(): void {
    this.endedCount += 1;
  }
}

describe('BUG-LIVE-001 Regression: Status 515 (restartRequired) Controlled Socket Restart & Zero Unhandled Rejections', () => {
  it('handles async creds.update + status 515 restartRequired, reloads latest creds onto replacement socket, and connects cleanly with custom code MOCK-0001', async () => {
    const dir = await makeTempDir('kagemd-515-ok-');
    let unhandledCount = 0;
    const onUnhandled = () => {
      unhandledCount += 1;
    };
    process.on('unhandledRejection', onUnhandled);

    try {
      let persistedReg = false;
      let slowSaveStarted = false;
      let slowSaveCompleted = false;
      const baseMem = new MemoryAuthAdapter();
      const baseCreds = initAuthCreds();
      await baseMem.setCreds(baseCreds);

      const trackedAuth: AuthStorageAdapter = {
        adapterName: 'tracked-mem',
        schemaVersion: 1,
        getCreds: () => baseMem.getCreds(),
        setCreds: async (c) => {
          slowSaveStarted = true;
          await new Promise((r) => setTimeout(r, 40)); // Slow async persistence before restart!
          persistedReg = Boolean((c as { registered?: boolean }).registered);
          await baseMem.setCreds(c);
          slowSaveCompleted = true;
        },
        getKeys: (t, ids) => baseMem.getKeys(t, ids),
        setKeys: (d) => baseMem.setKeys(d),
        beginTransaction: () => baseMem.beginTransaction(),
        clear: () => baseMem.clear()
      };

      const sockets: RestartSimSocket[] = [];
      const seenAuthRegisteredOnSocketStart: boolean[] = [];
      const lc = new KageLifecycleController('wa-01');
      const adapter = new RealZoBaileysAdapter({
        sessionId: 'wa-01',
        authDir: dir,
        lifecycle: lc,
        authAdapter: trackedAuth,
        connectTimeoutMs: 5000,
        build: { engine: 'candidate', commit: 'c1', digest: 'd1', version: '0.0.0-dev.2' },
        socketFactory: (cfg) => {
          seenAuthRegisteredOnSocketStart.push(Boolean(cfg.auth?.creds?.registered));
          const s = new RestartSimSocket();
          sockets.push(s);
          return s;
        }
      });

      const events: string[] = [];
      adapter.subscribe((ev) => {
        if (ev.kind === 'lifecycle.changed') events.push(String(ev.metadata.state));
      });

      const ac = new AbortController();
      await adapter.startForPairing({ runId: 'pair-1', caseId: 'pairing', signal: ac.signal, deadlineMs: 5000 });
      expect(sockets).toHaveLength(1);
      expect(seenAuthRegisteredOnSocketStart).toEqual([false]);

      const code = await adapter.requestPairingCode('62800000001', 'MOCK-0001');
      expect(code).toBe('MOCK0001');
      expect(sockets[0]!.pairingCalls[0]).toEqual({ phone: '62800000001', customCode: 'MOCK0001' });

      const waitPromise = adapter.waitForConnected({
        runId: 'pair-1',
        caseId: 'pairing',
        signal: ac.signal,
        deadlineMs: 5000
      });

      // Emit creds.update (registered=true) followed immediately by status 515 on socket #0
      sockets[0]!.ev.emit('creds.update', { registered: true });
      sockets[0]!.ev.emit('connection.update', {
        connection: 'close',
        lastDisconnect: { error: { output: { statusCode: 515 } } as any }
      });

      // Wait until replacement socket #1 is spawned after creds flush completes
      await new Promise((r) => setTimeout(r, 80));
      expect(slowSaveStarted).toBe(true);
      expect(slowSaveCompleted).toBe(true);
      expect(persistedReg).toBe(true);
      expect(sockets[0]!.endedCount).toBe(1);
      expect(sockets).toHaveLength(2);
      // Verify replacement socket loaded the freshly persisted registered=true creds!
      expect(seenAuthRegisteredOnSocketStart).toEqual([false, true]);
      // Still waiting until replacement socket opens!
      expect(adapter.isConnected()).toBe(false);

      // Now replacement socket #1 opens!
      sockets[1]!.ev.emit('connection.update', { connection: 'open' });
      await waitPromise;

      expect(adapter.isConnected()).toBe(true);
      expect(adapter.getRestartRequiredCount()).toBe(0);
      expect(adapter.getAttachedListenerCount()).toBe(5); // Only socket #1's 5 listeners attached!
      expect(events).toEqual(['RECONNECTING', 'CONNECTED']);
      expect(unhandledCount).toBe(0);

      await adapter.stop({ runId: 'stop-1', caseId: 'stop', signal: new AbortController().signal, deadlineMs: 1000 });
      expect(adapter.getAttachedListenerCount()).toBe(0);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('aborts fail-closed if creds.update persistence fails before status 515 restart', async () => {
    const dir = await makeTempDir('kagemd-515-crederr-');
    const baseMem = new MemoryAuthAdapter();
    const brokenAuth: AuthStorageAdapter = {
      adapterName: 'broken-creds',
      schemaVersion: 1,
      getCreds: () => baseMem.getCreds(),
      setCreds: async () => {
        throw new Error('simulated-disk-full');
      },
      getKeys: (t, ids) => baseMem.getKeys(t, ids),
      setKeys: (d) => baseMem.setKeys(d),
      beginTransaction: () => baseMem.beginTransaction(),
      clear: () => baseMem.clear()
    };

    const sockets: RestartSimSocket[] = [];
    const adapter = new RealZoBaileysAdapter({
      sessionId: 'wa-01',
      authDir: dir,
      authAdapter: brokenAuth,
      build: { engine: 'candidate', commit: 'c1', digest: 'd1', version: '0.0.0-dev.2' },
      socketFactory: () => {
        const s = new RestartSimSocket();
        sockets.push(s);
        return s;
      }
    });

    const ac = new AbortController();
    await adapter.startForPairing({ runId: 'r2', caseId: 'pairing', signal: ac.signal, deadlineMs: 3000 });
    const waitPromise = adapter.waitForConnected({ runId: 'r2', caseId: 'pairing', signal: ac.signal, deadlineMs: 3000 });

    sockets[0]!.ev.emit('creds.update', { registered: true });
    sockets[0]!.ev.emit('connection.update', {
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: 515 } } as any }
    });

    await expect(waitPromise).rejects.toMatchObject({ code: 'ERR_STORAGE_TX' });
    expect(sockets).toHaveLength(1); // Must NOT open replacement socket over failed creds write!
  });

  it('bounds repeated 515 loops, stops immediately on 401 loggedOut without unhandled rejections, and inspects session metadata safely', async () => {
    const dir = await makeTempDir('kagemd-515-bounds-');
    let unhandledCount = 0;
    const onUnhandled = () => {
      unhandledCount += 1;
    };
    process.on('unhandledRejection', onUnhandled);

    try {
      const sockets: RestartSimSocket[] = [];
      const adapter = new RealZoBaileysAdapter({
        sessionId: 'wa-01',
        authDir: dir,
        maxRestartRequiredAttempts: 2,
        build: { engine: 'candidate', commit: 'c1', digest: 'd1', version: '0.0.0-dev.2' },
        socketFactory: () => {
          const s = new RestartSimSocket();
          sockets.push(s);
          return s;
        }
      });

      const ac = new AbortController();
      await adapter.startForPairing({ runId: 'r3', caseId: 'p', signal: ac.signal, deadlineMs: 3000 });
      const waitPromise = adapter.waitForConnected({ runId: 'r3', caseId: 'p', signal: ac.signal, deadlineMs: 3000 });

      // Trigger 3 consecutive 515s when max is 2 -> cleanly fails without infinite loop
      sockets[0]!.ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: 515 } } as any } });
      await new Promise((r) => setTimeout(r, 30));
      sockets[1]!.ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: 515 } } as any } });
      await new Promise((r) => setTimeout(r, 30));
      sockets[2]!.ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: 515 } } as any } });

      await expect(waitPromise).rejects.toMatchObject({ code: 'ERR_LIFECYCLE_INVALID' });
      expect(sockets).toHaveLength(3);

      // 401 loggedOut during startForPairing without immediate waitForConnected never triggers UnhandledPromiseRejection!
      const adapter2 = new RealZoBaileysAdapter({
        sessionId: 'wa-01',
        authDir: dir,
        build: { engine: 'candidate', commit: 'c1', digest: 'd1', version: '0.0.0-dev.2' },
        socketFactory: () => {
          const s = new RestartSimSocket();
          queueMicrotask(() => {
            s.ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: 401 } } as any } });
          });
          return s;
        }
      });
      await adapter2.startForPairing({ runId: 'r4', caseId: 'p', signal: new AbortController().signal, deadlineMs: 1000 });
      await new Promise((r) => setTimeout(r, 30));
      await expect(
        adapter2.waitForConnected({ runId: 'r4', caseId: 'p', signal: new AbortController().signal, deadlineMs: 1000 })
      ).rejects.toMatchObject({
        code: 'ERR_LIFECYCLE_INVALID',
        message: expect.stringMatching(/logged out \(401\)/i)
      });
      expect(unhandledCount).toBe(0);

      // Verify custom code normalizer & metadata inspector
      expect(normalizeCustomPairingCode('mock-0001')).toBe('MOCK0001');
      await fs.writeFile(
        path.join(dir, 'creds.json'),
        JSON.stringify({ registered: true, me: { id: 'secret-jid' }, account: { details: 'x' }, signalIdentities: [1] })
      );
      const meta = await inspectAuthSessionMetadata(dir);
      expect(meta).toEqual({
        exists: true,
        validJson: true,
        registered: true,
        hasMeId: true,
        hasAccount: true,
        hasSignalIdentities: true,
        resumable: true
      });
      expect(JSON.stringify(meta)).not.toContain('secret-jid');
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });
});
