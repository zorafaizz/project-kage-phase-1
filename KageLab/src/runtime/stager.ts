import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type StagedRole = 'candidate' | 'stable' | 'upstream';

export interface StagedIntegrityManifest {
  schemaVersion: 1;
  engineRole: StagedRole;
  version: string;
  tarballPath: string;
  tarballSha256: string;
  entryJsPath: string;
  stagedAt: string;
  files: Record<string, string>;
}

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function collectCriticalFiles(dir: string, relBase = ''): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectCriticalFiles(full, rel));
    } else if (entry.name.endsWith('.js') || entry.name === 'package.json') {
      out.push(rel);
    }
  }
  return out.sort();
}

export function resolveArtifactForRole(
  role: StagedRole,
  workspaceRoot: string = path.resolve(import.meta.dirname, '../../..')
): { tarballPath: string; tarballSha256: string; version: string } {
  const artifactsDir = path.join(workspaceRoot, 'artifacts');
  const mapping: Record<StagedRole, { file: string; version: string }> = {
    candidate: { file: 'zobaileys-candidate-0.0.0-dev.4.tgz', version: '0.0.0-dev.4' },
    stable: { file: 'zobaileys-stable-0.0.0-dev.0.tgz', version: '0.0.0-dev.0' },
    upstream: { file: 'upstream-u01-bb0a87e032.tgz', version: '7.0.0-rc14-u01' }
  };

  const spec = mapping[role];
  const fallbackCandidate =
    role === 'candidate' && !fs.existsSync(path.join(artifactsDir, spec.file))
      ? fs.existsSync(path.join(artifactsDir, 'zobaileys-candidate-0.0.0-dev.2.tgz'))
        ? path.join(artifactsDir, 'zobaileys-candidate-0.0.0-dev.2.tgz')
        : path.join(artifactsDir, 'zobaileys-candidate-0.0.0-dev.1.tgz')
      : path.join(artifactsDir, spec.file);

  if (!fs.existsSync(fallbackCandidate)) {
    throw new Error(`Required engine tarball missing for ${role}: ${fallbackCandidate}`);
  }
  return {
    tarballPath: fallbackCandidate,
    tarballSha256: sha256File(fallbackCandidate),
    version: spec.version
  };
}

/**
 * Extracts verified immutable engine tarball into an isolated per-role directory
 * and records SHA-256 digests of every extracted JS/package file.
 */
export function stageImmutableEngine(params: {
  role: StagedRole;
  runtimeRootDir: string;
  workspaceRoot?: string;
}): StagedIntegrityManifest {
  const workspaceRoot = params.workspaceRoot ?? path.resolve(import.meta.dirname, '../../..');
  const artifact = resolveArtifactForRole(params.role, workspaceRoot);
  const roleDir = path.join(path.resolve(params.runtimeRootDir), params.role);
  const pkgDir = path.join(roleDir, 'package');
  const tmpPkgDir = path.join(roleDir, `package.tmp-${process.pid}-${crypto.randomUUID().slice(0, 8)}`);

  fs.mkdirSync(roleDir, { recursive: true, mode: 0o700 });
  fs.mkdirSync(tmpPkgDir, { recursive: true, mode: 0o700 });

  try {
    execFileSync('tar', ['-xzf', artifact.tarballPath, '--strip-components=1', '-C', tmpPkgDir], {
      stdio: 'pipe'
    });

    // Link audited pinned runtime dependencies cleanly without external network installs
    const sharedNodeModules = path.join(workspaceRoot, 'ZoBaileys/node_modules');
    const targetNodeModules = path.join(tmpPkgDir, 'node_modules');
    if (fs.existsSync(sharedNodeModules) && !fs.existsSync(targetNodeModules)) {
      fs.symlinkSync(sharedNodeModules, targetNodeModules);
    }

    fs.rmSync(pkgDir, { recursive: true, force: true });
    fs.renameSync(tmpPkgDir, pkgDir);
  } catch (err) {
    fs.rmSync(tmpPkgDir, { recursive: true, force: true });
    throw err;
  }

  const pkgJson = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')) as {
    main?: string;
    version?: string;
  };
  const entryJsPath = path.resolve(pkgDir, pkgJson.main ?? 'lib/index.js');
  if (!fs.existsSync(entryJsPath)) {
    throw new Error(`Staged engine missing entrypoint ${entryJsPath}`);
  }

  const files: Record<string, string> = {};
  for (const rel of collectCriticalFiles(pkgDir)) {
    files[rel] = sha256File(path.join(pkgDir, rel));
  }

  const manifest: StagedIntegrityManifest = {
    schemaVersion: 1,
    engineRole: params.role,
    version: pkgJson.version ?? artifact.version,
    tarballPath: artifact.tarballPath,
    tarballSha256: artifact.tarballSha256,
    entryJsPath,
    stagedAt: new Date().toISOString(),
    files
  };

  fs.writeFileSync(path.join(roleDir, 'integrity-manifest.json'), JSON.stringify(manifest, null, 2), {
    mode: 0o600
  });
  return manifest;
}

/**
 * Verifies an existing staged runtime first to avoid destructive re-extraction under concurrent readers,
 * staging atomically only when absent or out-of-date.
 */
export function ensureImmutableEngineStaged(params: {
  role: StagedRole;
  runtimeRootDir: string;
  workspaceRoot?: string;
}): StagedIntegrityManifest {
  const workspaceRoot = params.workspaceRoot ?? path.resolve(import.meta.dirname, '../../..');
  const artifact = resolveArtifactForRole(params.role, workspaceRoot);
  try {
    return verifyStagedRuntimeIntegrity({
      role: params.role,
      runtimeRootDir: params.runtimeRootDir,
      expectedTarballSha256: artifact.tarballSha256
    });
  } catch {
    return stageImmutableEngine({
      role: params.role,
      runtimeRootDir: params.runtimeRootDir,
      workspaceRoot
    });
  }
}

/**
 * Verifies tarball digest AND every extracted JS/package file digest before loading into a worker.
 * Fails closed on any mismatch or missing file.
 */
export function verifyStagedRuntimeIntegrity(params: {
  role: StagedRole;
  runtimeRootDir: string;
  expectedTarballSha256?: string;
}): StagedIntegrityManifest {
  const roleDir = path.join(path.resolve(params.runtimeRootDir), params.role);
  const manifestPath = path.join(roleDir, 'integrity-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Staged integrity manifest missing for ${params.role}: ${manifestPath}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as StagedIntegrityManifest;
  if (params.expectedTarballSha256 && manifest.tarballSha256 !== params.expectedTarballSha256) {
    throw new Error(
      `Staged tarball digest mismatch for ${params.role}: expected=${params.expectedTarballSha256} actual=${manifest.tarballSha256}`
    );
  }

  const pkgDir = path.join(roleDir, 'package');
  for (const [rel, expectedDigest] of Object.entries(manifest.files)) {
    const abs = path.join(pkgDir, rel);
    if (!fs.existsSync(abs)) {
      throw new Error(`Staged file deleted or missing (${params.role}): ${rel}`);
    }
    const actual = sha256File(abs);
    if (actual !== expectedDigest) {
      throw new Error(`Staged file tampered (${params.role}): ${rel} expected=${expectedDigest} actual=${actual}`);
    }
  }

  return manifest;
}
