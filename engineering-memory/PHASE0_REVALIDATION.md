# Phase 0 Revalidation Report

**Timestamp:** 2026-11-29T17:30:00Z  
**Verified Baseline:** `ZoBaileys` @ `main` (`fef7fa628afd156111dfc9e6b73ea64e4c031dc8`), immutable tag `phase0-baseline-fef7fa6`  
**Artifact Package:** `artifacts/zobaileys-stable-0.0.0-dev.0.tgz` (`sha256: 475bc3df4320b330fb0470fd326e8cf6bd1487ab5a7724a82b3a0c50d7a8a8a4`, `486` files, `1.0 MB` packed / `8.7 MB` unpacked)

## 1. Git & Provenance Verification
- Working tree confirmed clean (`git status --short` empty).
- Checkpoints `b334086` (W0) -> `7ac8523` (W1) -> `775f344` (W2) -> `e282f44` (W3) -> `c39c23f` (W4) -> `1983e5b` (W5) -> `8d5aacc` (W6) -> `fef7fa6` (W7) verified in `git log`.
- Created non-destructive local tag `phase0-baseline-fef7fa6`. No remote origin is configured; no push performed.

## 2. Build, Typecheck, Tests & Script Revalidation
| Check | Command | Exit Code | Observed Result & Notes |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | `0` | Passed cleanly |
| Build | `npm run build` | `0` | Built `lib/*.js` and `lib/*.d.ts` |
| Unit/Integration/Fault/Fuzz/Security Tests | `npm test` | `0` | `38 passed, 38 total` suites; `447 passed, 447 total` tests in `15.781s` (strictly offline) |
| ESLint (`src/Extensions`) | `npx eslint src/Extensions` | `2` | ESLint `9.39.5` reported `src/Extensions` files match ignore pattern |
| Schema Diff Script | `node scripts/schema-diff.mjs` | `1` | **Failed due to relocation (`RISK-001`)**: hardcoded `/root/projects/whatsapp/zobaileys-research` / `ZoBaileys` paths (`node:fs:483`) |
| API Diff Script | `node scripts/api-diff.mjs` | `1` | **Failed due to relocation (`RISK-001`)**: hardcoded `/root/projects/whatsapp/ZoBaileys` path (`node:internal/modules/cjs/loader:1564`) |
| Readiness Generator | `node scripts/generate-readiness.mjs` | `1` | **Failed due to relocation (`RISK-001`)**: hardcoded `/root/projects/whatsapp/ZoBaileys` path (`node:fs:483`) |
| Benchmark Script | `node scripts/benchmark.mjs` | `0` | **Silent path defect (`RISK-001`)**: `spawnSync` hardcoded `cwd: '/root/projects/whatsapp/ZoBaileys'`, errored silently, producing invalid `coldImportMedianMs: 2.25` instead of ~`192.75 ms`. In-process benchmarks ran via relative `'../lib/index.js'` (`buildNativeFlowButtonsMessage` `107,235 ops/s`, `EventDeduplicator.seenOrRecord` `1,297,745 ops/s`) |
| NPM Pack | `npm pack --ignore-scripts --pack-destination ../artifacts` | `0` | Produced `486` files (`1.0 MB` packed / `8.7 MB` unpacked) |
| NPM Audit | `npm audit --json` | `1` | `27` total (`7` high, `20` moderate, `0` low, `0` critical); saved to `engineering-memory/reports/phase0-npm-audit.json` |

## 3. Schema & Binary Digests
- `package-lock.json` SHA-256: `80190d437a684eba044bb36efe70d90b24da7a0eb5537234a1eedf2436865022`
- `WAProto/WAProto.proto` SHA-256: `4bab5324186daf8de5ab592548ee80dfc753651667fa9411e0666837f90e4c8d` (reported `498` message types, `174` enums; verified empirically in Phase 1E ZPIL)
- `WAProto/index.js` SHA-256: `87c18c860e17ec66ecd5e1e5d4cf95a901bc4968d3318ad9238a66e20eee1684`
- `WAProto/index.d.ts` SHA-256: `30c550766e030bb4c7a2e2eab03e91e23e6710e70a178ea31701ebcfe7d1bc30`

## 4. Phase 0 Preservation Decision
Phase 0 `ZoBaileys` (`main` @ `fef7fa6`) stays **frozen and untouched**. All Phase 1 fixes (`RISK-001` script path resolution, `RISK-002` WAL/locking hardening, `RISK-003` SSRF IP pinning, `RISK-004` registry classification separation) will be implemented in local worktree `worktrees/zobaileys-phase1` on branch `phase1-dev`.
