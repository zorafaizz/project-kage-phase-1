import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  KageError,
  KageRuntime,
  MockZoBaileysAdapter,
  RolePermissionService,
  ValidatedOperationSchema,
  parsePrefixedCommand
} from '../../src/index.js';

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

describe('Contracts, RBAC & Live Gate unit checks', () => {
  it('rejects malformed or raw-node operations via ValidatedOperationSchema before dispatch', () => {
    const badTarget = ValidatedOperationSchema.safeParse({
      kind: 'send.text',
      to: 'not-a-valid-jid',
      text: 'hi'
    });
    expect(badTarget.success).toBe(false);

    const rawNodeAttempt = ValidatedOperationSchema.safeParse({
      kind: 'raw.node',
      tag: 'iq',
      content: []
    });
    expect(rawNodeAttempt.success).toBe(false);
  });

  it('enforces fail-closed RBAC hierarchy', () => {
    const rbac = new RolePermissionService({
      '10000001@s.whatsapp.net': 'owner',
      '10000002@s.whatsapp.net': 'user'
    });

    expect(rbac.authorize(undefined, 'user')).toEqual({ allowed: false, reason: 'missing-sender-identity' });
    expect(rbac.authorize('99999999@s.whatsapp.net', 'user').allowed).toBe(false);
    expect(rbac.authorize('10000002@s.whatsapp.net', 'operator').allowed).toBe(false);
    expect(rbac.authorize('10000001@s.whatsapp.net', 'operator')).toEqual({
      allowed: true,
      resolvedRole: 'owner'
    });
  });

  it('parses prefixed commands cleanly', () => {
    expect(parsePrefixedCommand('!echo one two', '!')).toEqual({
      name: 'echo',
      args: ['one', 'two'],
      rawArgs: 'one two'
    });
    expect(parsePrefixedCommand('plain chat', '!')).toBeNull();
  });

  it('blocks live transport construction when allowLive/liveGateToken are absent', async () => {
    const dir = await makeTempDir('kagemd-livegate-');
    const adapter = new MockZoBaileysAdapter({ sessionId: 'live-check' });

    expect(() =>
      new KageRuntime({
        adapter,
        config: {
          sessionId: 'live-check',
          transportMode: 'live',
          allowLive: false,
          authDir: path.join(dir, 'auth'),
          metadataDbPath: path.join(dir, 'meta.sqlite'),
          logLevel: 'silent'
        }
      })
    ).toThrowError(KageError);
  });
});
