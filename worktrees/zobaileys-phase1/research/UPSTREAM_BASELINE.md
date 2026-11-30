# Upstream Baseline Selection & Verification (`research/UPSTREAM_BASELINE.md`)

**Date:** 2026-11-29  
**Selected Upstream:** `WhiskeySockets/Baileys` (`U01`)  
**Selected Branch / Commit:** `master` @ `bb0a87e0326ca8f882fe716c7ee42da362f73fc0` (2026-11-14T00:24:42+02:00)  
**License:** `MIT` (`Copyright (c) 2026 Rajeh Taher/WhiskeySockets`)  
**Local ZoBaileys Identity:** `zobaileys@0.0.0-dev.0` (`private: true`, `type: "module"`)  
**Environment:** Linux x86_64 (`6.8.0-149-generic`), Node.js `v24.22.3` (`engines.node: >=20.0.0`), npm `11.19.1`

## Candidates Evaluated for Upstream Baseline

| Candidate | Revision | Date | Assessment |
|---|---|---|---|
| `v6.7.24` (`legacy`) | `e0629940ee2d335b0c0119367fd2a934e0fa3189` | 2026-07-29 | Legacy v6 line; lacks v7 LID/proto/runtime improvements |
| `v7.0.0-rc14` (`latest` npm tag) | `7e7b0757e3f9f3c7789fb1cfd2f241d5002a199a` | 2026-07-29 | Latest tagged RC on npm, but 5 commits behind `master` |
| **`master` HEAD (Selected)** | `bb0a87e0326ca8f882fe716c7ee42da362f73fc0` | 2026-11-14 | Includes all `v7.0.0-rc14` changes plus 5 clean fixes: `#2741` (`WIN_HYBRID` replacing retired `WIN32` web sub-platform), `#2900` (avoiding `a.whatsapp.net` placeholder host on media downloads), `#2868`, `#2846`, and example logging fix. Also serves as exact branch base for `F04` and `F08`. |

## Public API & Package Baseline

- Entry point: `lib/index.js` (`ESM`), types: `lib/index.d.ts`
- Runtime dependencies (11): `@cacheable/node-cache`, `@hapi/boom`, `async-mutex`, `libsignal@6.0.0` (`GPL-3.0`), `lru-cache`, `music-metadata`, `p-queue`, `pino`, `protobufjs@7.5.6`, `whatsapp-rust-bridge@0.5.4` (`MIT`), `ws`.
- Optional peer dependencies (4): `audio-decode`, `jimp`, `link-preview-js`, `sharp`.

## Reproducible Baseline Verification (Unmodified U01 Source)

| Check | Command | Result | Notes |
|---|---|---|---|
| Engine check | `node ./engine-requirements.js` | **PASSED** (exit 0) | Node `v24.22.3` satisfies `>=20` |
| Dependency install | `npm install --ignore-scripts` | **PASSED** (exit 0) | 799 packages installed with scripts disabled; Yarn `resolutions` mapped to npm `overrides` |
| Typecheck | `npx tsc --noEmit` | **PASSED** (exit 0) | Zero TypeScript errors |
| Build | `npm run build` (`tsc -P tsconfig.build.json && tsc-esm-fix ...`) | **PASSED** (exit 0) | Emits `lib/*.js`, `.d.ts`, sourcemaps cleanly |
| Unit/Integration tests | `npm test` (`node --experimental-vm-modules ./node_modules/.bin/jest --testMatch '**/*.test.ts'`) | **PASSED** (exit 0) | **29 / 29 suites passed, 410 / 410 tests passed** (14s) |
| ESLint (pre-existing baseline) | `npx eslint src --ext .js,.ts` | **127 pre-existing findings** (9 errors, 118 warnings) | Pre-existing upstream lint findings recorded separately so ZoBaileys additions maintain 0 new lint errors |
| Dependency audit | `npm audit --json` | **27 advisories (0 critical, 7 high, 20 moderate)** | All 27 advisories are in `devDependencies` (`jest`, `release-it`, `typedoc`, transitive `undici`/`basic-ftp`/`glob`/`minimatch`) or optional peer dep `link-preview-js <=4.0.3` (SSRF `GHSA-4gp8-rjrq-ch6q`, `GHSA-cpjf-6666-r8fx`). **0 advisories in core runtime dependencies.** |
