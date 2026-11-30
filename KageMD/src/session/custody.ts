import fs from 'node:fs/promises';
import path from 'node:path';
import { AtomicFileAuthAdapter, MemoryAuthAdapter, type AuthStorageAdapter } from 'zobaileys';
import { KageError } from '../core/errors.js';

export interface SessionLockHandle {
  readonly lockPath: string;
  readonly sessionId: string;
  release(): Promise<void>;
}

interface SessionLockData {
  pid: number;
  procStartTicks: string | null;
  sessionId: string;
  acquiredAt: string;
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function readProcStartTicks(pid: number): Promise<string | null> {
  try {
    const stat = await fs.readFile(`/proc/${pid}/stat`, 'utf8');
    const closeParen = stat.lastIndexOf(')');
    if (closeParen < 0) return null;
    const fields = stat.slice(closeParen + 2).trim().split(/\s+/);
    return fields[19] ?? null;
  } catch {
    return null;
  }
}

async function isLockStale(lockPath: string): Promise<boolean> {
  try {
    const parsed = JSON.parse(await fs.readFile(lockPath, 'utf8')) as Partial<SessionLockData>;
    if (typeof parsed.pid !== 'number') return false;
    if (!isPidAlive(parsed.pid)) return true;
    if (!parsed.procStartTicks) return false;
    const currentTicks = await readProcStartTicks(parsed.pid);
    return currentTicks !== null && currentTicks !== parsed.procStartTicks;
  } catch {
    return false;
  }
}

/**
 * Enforces single-active-process custody over an auth directory using atomic O_EXCL lockfile
 * `.kagemd-session.lock` (separate from ZoBaileys `.zobaileys.lock` per-tx lock so both layers do not deadlock).
 */
export async function acquireSessionCustodyLock(authDir: string, sessionId: string): Promise<SessionLockHandle> {
  const resolvedDir = path.resolve(authDir);
  await fs.mkdir(resolvedDir, { recursive: true, mode: 0o700 });
  const stat = await fs.lstat(resolvedDir);
  if (stat.isSymbolicLink() || !stat.isDirectory()) {
    throw new KageError(`Session auth directory cannot be a symlink: ${resolvedDir}`, 'ERR_SESSION_LOCKED');
  }

  const lockPath = path.join(resolvedDir, '.kagemd-session.lock');
  const payload: SessionLockData = {
    pid: process.pid,
    procStartTicks: await readProcStartTicks(process.pid),
    sessionId,
    acquiredAt: new Date().toISOString()
  };

  const writeLock = async () => {
    const fd = await fs.open(lockPath, 'wx', 0o600);
    await fd.writeFile(JSON.stringify(payload), 'utf8');
    await fd.sync();
    await fd.close();
  };

  try {
    await writeLock();
  } catch (err) {
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr.code === 'EEXIST') {
      if (await isLockStale(lockPath)) {
        await fs.unlink(lockPath).catch(() => {});
        await writeLock();
      } else {
        throw new KageError(`Session directory is already locked by an active owner at ${lockPath}`, 'ERR_SESSION_LOCKED', {
          details: { lockPath }
        });
      }
    } else {
      throw new KageError(`Failed to acquire session lock: ${nodeErr.message}`, 'ERR_SESSION_LOCKED', {
        cause: err
      });
    }
  }

  let released = false;
  return {
    lockPath,
    sessionId,
    async release() {
      if (released) return;
      released = true;
      try {
        const raw = await fs.readFile(lockPath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<SessionLockData>;
        if (parsed.pid === process.pid && parsed.sessionId === sessionId) {
          await fs.unlink(lockPath);
        }
      } catch {
        // Lock already removed
      }
    }
  };
}

export interface AuthSessionMetadata {
  readonly exists: boolean;
  readonly validJson: boolean;
  readonly registered: boolean;
  readonly hasMeId: boolean;
  readonly hasAccount: boolean;
  readonly hasSignalIdentities: boolean;
  readonly resumable: boolean;
}

/**
 * Inspects persisted session creds.json strictly for structural boolean readiness
 * without exposing or logging raw keys, JIDs, phone numbers, or pairing tokens.
 */
export async function inspectAuthSessionMetadata(authDir: string): Promise<AuthSessionMetadata> {
  const credsPath = path.join(path.resolve(authDir), 'creds.json');
  try {
    const raw = await fs.readFile(credsPath, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const me = parsed.me as Record<string, unknown> | undefined;
    const registered = Boolean(parsed.registered);
    const hasMeId = Boolean(me && typeof me.id === 'string' && me.id.length > 0);
    const hasAccount = Boolean(parsed.account);
    const hasSignalIdentities = Boolean(parsed.signalIdentities);
    return {
      exists: true,
      validJson: true,
      registered,
      hasMeId,
      hasAccount,
      hasSignalIdentities,
      resumable: registered && hasMeId && hasAccount
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    return {
      exists: code !== 'ENOENT',
      validJson: false,
      registered: false,
      hasMeId: false,
      hasAccount: false,
      hasSignalIdentities: false,
      resumable: false
    };
  }
}

export function createIsolatedAuthAdapter(
  authDir: string,
  transportMode: 'mock' | 'live'
): AuthStorageAdapter {
  if (transportMode === 'mock') {
    return new MemoryAuthAdapter();
  }
  return new AtomicFileAuthAdapter(path.resolve(authDir));
}
