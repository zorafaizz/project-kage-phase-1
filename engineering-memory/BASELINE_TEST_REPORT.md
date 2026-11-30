# Baseline Test Report (Phase 1A Revalidation)

**Date:** 2026-11-29  
**Baseline:** `ZoBaileys` @ `fef7fa628afd156111dfc9e6b73ea64e4c031dc8` (`phase0-baseline-fef7fa6`)  
**Scope:** Strictly offline (`Node v24.22.3`, `npm 11.19.1`, `Linux 6.8.0-149-generic x64`)

## 1. Execution Results

| Check | Command | Exit | Outcome | Coverage Distinction |
|---|---|---:|---|---|
| Typecheck | `npx tsc --noEmit` | `0` | PASSED | Full `src/` and `src/Extensions/` |
| Build | `npm run build` | `0` | PASSED | Generates `lib/` ESM JS + `.d.ts` declarations |
| Jest Suite | `npm test` | `0` | `38 passed, 38 total` suites / `447 passed, 447 total` tests (`15.781s`) | `29` upstream suites (`410` tests) verify core upstream helpers/crypto/binary/noise; `9` ZoBaileys suites (`37` tests) verify new extensions, fault injection, deterministic fuzz (`0x5A0BA11E`), and offline WebSocket transport |
| ESLint (`src/Extensions`) | `npx eslint src/Extensions` | `2` | FAILED_CONFIG | ESLint 9 reported `src/Extensions` matched project ignore configuration when passed directly |
| `scripts/schema-diff.mjs` | `node scripts/schema-diff.mjs` | `1` | FAILED (`RISK-001`) | Hardcoded `/root/projects/whatsapp/zobaileys-research` path missing after workspace move |
| `scripts/api-diff.mjs` | `node scripts/api-diff.mjs` | `1` | FAILED (`RISK-001`) | Hardcoded `/root/projects/whatsapp/ZoBaileys` path missing after workspace move |
| `scripts/generate-readiness.mjs` | `node scripts/generate-readiness.mjs` | `1` | FAILED (`RISK-001`) | Hardcoded `/root/projects/whatsapp/ZoBaileys` path missing |
| `scripts/benchmark.mjs` | `node scripts/benchmark.mjs` | `0` | PARTIAL / DEFECT (`RISK-001`) | `spawnSync` failed silently (`cwd` hardcoded) returning `coldImportMedianMs: 2.25`; in-process benchmarks executed (`buildNativeFlowButtonsMessage` `107,235 ops/s`, `EventDeduplicator` `1,297,745 ops/s`) |

## 2. Live Compatibility & Coverage Honest Assessment
- `0` live WhatsApp accounts or servers touched (`42/42` features `live_status: NOT_TESTED`).
- Upstream `410` tests prove baseline Baileys components, NOT new Phase 0/Phase 1 features.
- Phase 1 will add targeted regression tests in `KageMD`, `KageLab`, `ZPIL`, and `worktrees/zobaileys-phase1` (`RISK-001`..`RISK-004`).
