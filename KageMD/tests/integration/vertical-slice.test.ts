import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { KageError, KageRuntime, MockZoBaileysAdapter, type KagePlugin } from '../../src/index.js';
import { smokeEchoPlugin } from '../../plugins/smoke-echo/index.js';

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
});

describe('KageMD Offline Vertical Slice & Fault Isolation', () => {
  it('completes end-to-end offline vertical slice: pinned import -> command -> mock send -> SQLite audit -> clean shutdown', async () => {
    const dir = await makeTempDir('kagemd-vslice-');
    const adapter = new MockZoBaileysAdapter({ sessionId: 'vslice-01' });
    const runtime = new KageRuntime({
      adapter,
      roles: { '62811110001@s.whatsapp.net': 'owner' },
      config: {
        sessionId: 'vslice-01',
        mode: 'normal',
        transportMode: 'mock',
        authDir: path.join(dir, 'auth'),
        metadataDbPath: path.join(dir, 'meta.sqlite'),
        pinnedPluginIds: ['smoke-echo'],
        logLevel: 'silent'
      }
    });

    await runtime.start();
    const pluginRec = await runtime.loadPlugin(smokeEchoPlugin);
    expect(pluginRec.status).toBe('active');
    expect(runtime.getHealth().lifecycleState).toBe('READY');

    // Authorized command execution
    adapter.injectSyntheticInbound({
      sessionId: 'vslice-01',
      chatJid: '62811110001@s.whatsapp.net',
      senderJid: '62811110001@s.whatsapp.net',
      text: '!echo hello world',
      correlationId: 'corr-echo-1',
      messageId: 'msg-in-1'
    });

    // Wait briefly for queued async dispatch
    await new Promise((r) => setTimeout(r, 40));

    // Self-echo should never trigger a command reply loop
    adapter.injectSyntheticInbound({
      sessionId: 'vslice-01',
      chatJid: '62811110001@s.whatsapp.net',
      senderJid: '62811110001@s.whatsapp.net',
      text: '!echo should not echo',
      fromMe: true,
      messageId: 'msg-echo-self'
    });
    await new Promise((r) => setTimeout(r, 20));

    // Unauthorized sender fails closed
    adapter.injectSyntheticInbound({
      sessionId: 'vslice-01',
      chatJid: '62811110002@s.whatsapp.net',
      senderJid: '62811110002@s.whatsapp.net',
      text: '!status',
      correlationId: 'corr-denied-1',
      messageId: 'msg-in-2'
    });
    await new Promise((r) => setTimeout(r, 20));

    // Native flow builder operation via ValidatedOperation
    const nfRes = await runtime.perform({
      kind: 'send.native_flow',
      to: '62811110001@s.whatsapp.net',
      bodyText: 'Choose option',
      buttons: [{ id: 'btn-1', displayText: 'Confirm' }]
    });
    expect(nfRes.status).toBe('delivered');

    // Malformed op rejected before dispatch
    const badRes = await runtime.perform({ kind: 'send.text', to: 'invalid', text: '' });
    expect(badRes.status).toBe('rejected-before-dispatch');

    const sent = adapter.getDispatchedRecords();
    expect(sent).toHaveLength(2);
    expect(sent[0]?.toRedacted).not.toContain('62811110001');

    const audits = runtime.store.listCommandAudits(10);
    expect(audits.map((a) => [a.commandName, a.status])).toEqual([
      ['status', 'denied'],
      ['echo', 'allowed']
    ]);

    await runtime.closeResources();
    expect(runtime.getHealth().lifecycleState).toBe('STOPPED');
  });

  it('rejects concurrent double-start on the same auth custody directory', async () => {
    const dir = await makeTempDir('kagemd-lock-');
    const sharedAuthDir = path.join(dir, 'shared-auth');

    const r1 = new KageRuntime({
      adapter: new MockZoBaileysAdapter({ sessionId: 's1' }),
      config: {
        sessionId: 's1',
        authDir: sharedAuthDir,
        metadataDbPath: path.join(dir, 'm1.sqlite'),
        logLevel: 'silent'
      }
    });
    const r2 = new KageRuntime({
      adapter: new MockZoBaileysAdapter({ sessionId: 's2' }),
      config: {
        sessionId: 's2',
        authDir: sharedAuthDir,
        metadataDbPath: path.join(dir, 'm2.sqlite'),
        logLevel: 'silent'
      }
    });

    await r1.start();
    await expect(r2.start()).rejects.toMatchObject({ code: 'ERR_SESSION_LOCKED' });

    await r1.closeResources();
    await r2.start();
    expect(r2.getHealth().lifecycleState).toBe('READY');
    await r2.closeResources();
  });

  it('isolates two concurrent mock runtimes with independent state and identities', async () => {
    const dir = await makeTempDir('kagemd-concurrent-');
    const a1 = new MockZoBaileysAdapter({ sessionId: 'wa-01' });
    const a2 = new MockZoBaileysAdapter({ sessionId: 'wa-02' });

    const r1 = new KageRuntime({
      adapter: a1,
      roles: { '11111111@s.whatsapp.net': 'owner' },
      config: {
        sessionId: 'wa-01',
        authDir: path.join(dir, 'auth-01'),
        metadataDbPath: path.join(dir, 'meta-01.sqlite'),
        logLevel: 'silent'
      }
    });
    const r2 = new KageRuntime({
      adapter: a2,
      roles: { '22222222@s.whatsapp.net': 'owner' },
      config: {
        sessionId: 'wa-02',
        authDir: path.join(dir, 'auth-02'),
        metadataDbPath: path.join(dir, 'meta-02.sqlite'),
        logLevel: 'silent'
      }
    });

    await Promise.all([r1.start(), r2.start()]);
    a1.injectSyntheticInbound({
      sessionId: 'wa-01',
      chatJid: '11111111@s.whatsapp.net',
      senderJid: '11111111@s.whatsapp.net',
      text: '!echo worker1'
    });
    await new Promise((r) => setTimeout(r, 30));

    expect(a1.getDispatchedRecords()).toHaveLength(1);
    expect(a2.getDispatchedRecords()).toHaveLength(0);
    expect(r1.store.listCommandAudits(10)).toHaveLength(1);
    expect(r2.store.listCommandAudits(10)).toHaveLength(0);

    await Promise.all([r1.closeResources(), r2.closeResources()]);
  });

  it('isolates a broken plugin without crashing runtime and suppresses auto-replies in lab mode', async () => {
    const dir = await makeTempDir('kagemd-plugin-fault-');
    const adapter = new MockZoBaileysAdapter({ sessionId: 'lab-01' });
    const runtime = new KageRuntime({
      adapter,
      roles: { '62811110001@s.whatsapp.net': 'owner' },
      config: {
        sessionId: 'lab-01',
        mode: 'lab',
        authDir: path.join(dir, 'auth'),
        metadataDbPath: path.join(dir, 'meta.sqlite'),
        pinnedPluginIds: ['broken-loader', 'broken-handler'],
        logLevel: 'silent'
      }
    });

    await runtime.start();

    const brokenLoader: KagePlugin = {
      manifest: {
        id: 'broken-loader',
        version: '0.1.0',
        entrypoint: './broken.js',
        requiredCapabilities: [],
        subscribedEvents: [],
        commands: []
      },
      onLoad() {
        throw new Error('simulated plugin init crash');
      }
    };

    const brokenHandler: KagePlugin = {
      manifest: {
        id: 'broken-handler',
        version: '0.1.0',
        entrypoint: './broken-ev.js',
        requiredCapabilities: [],
        subscribedEvents: ['message.received'],
        commands: []
      },
      onLoad(ctx) {
        ctx.subscribeEvent('message.received', () => {
          throw new Error('simulated event callback throw');
        });
      }
    };

    const rec1 = await runtime.loadPlugin(brokenLoader);
    const rec2 = await runtime.loadPlugin(brokenHandler);
    expect(rec1.status).toBe('failed');
    expect(rec2.status).toBe('active');

    // Inbound message in lab mode must NOT auto-reply with !echo, and broken-handler throw stays contained
    adapter.injectSyntheticInbound({
      sessionId: 'lab-01',
      chatJid: '62811110001@s.whatsapp.net',
      senderJid: '62811110001@s.whatsapp.net',
      text: '!echo suppressed in lab mode'
    });
    await new Promise((r) => setTimeout(r, 30));

    expect(adapter.getDispatchedRecords()).toHaveLength(0);
    expect(runtime.getHealth().lifecycleState).toBe('READY');
    expect(runtime.plugins.listRecords().find((r) => r.manifest.id === 'broken-handler')?.errorCount).toBe(1);

    // Direct KageError check preserved
    expect(new KageError('x', 'ERR_PLUGIN_FAULT').code).toBe('ERR_PLUGIN_FAULT');
    await runtime.closeResources();
  });
});
