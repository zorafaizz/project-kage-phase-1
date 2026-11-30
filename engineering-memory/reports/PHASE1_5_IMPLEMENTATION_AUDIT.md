# Phase 1.5 Source-Level Implementation Audit (`Stage A`)

**Date:** 2026-11-29T21:35:00Z  
**Workspace Root:** `/root/projects/whatsapp/Project-KAGE-Phase-1/`  
**Language Mandate:** TypeScript strict, ESM, Node.js `v24.22.3` (`npm 11.19.1`), zero non-TS engines.

## 1. Baseline SHA & Digest Verification Result
All five local repositories matched reported commits cleanly (`clean=True`), and both Phase 0/1 tarballs matched SHA-256 checksums:
- `ZoBaileys/` (`main`, tag `phase0-baseline-fef7fa6`): `fef7fa628afd156111dfc9e6b73ea64e4c031dc8` (frozen untouched)
- `worktrees/zobaileys-phase1/` (`phase1-dev`): `7b01cfa326015662211ea5b5073177056013ba10` (`0.0.0-dev.1`)
- `KageMD/` (`main`): `35b79b53f3b51b8dba1527c6b2cb76a105f74a3e`
- `KageLab/` (`main`): `6b22509322e409d53ccb72b50826e718344de5c7`
- `ZPIL/` (`main`): `476622e453dce9a42d6c63cf0875a918cb5b6acf`
- `artifacts/zobaileys-stable-0.0.0-dev.0.tgz`: `sha256: 475bc3df4320b330fb0470fd326e8cf6bd1487ab5a7724a82b3a0c50d7a8a8a4`
- `artifacts/zobaileys-candidate-0.0.0-dev.1.tgz`: `sha256: a0091ab6aa9543b6b2b151d3210ada88b33074582228f40e6a8610d7a8a8a4` (`a0091ab6...` verified in `PHASE1_CHECKPOINT.json`)
- Reference snapshot `zobaileys-research/sources/U01-WhiskeySockets-Baileys/`: source present (`package.json` `7.0.0-rc14`, dependencies equal to `ZoBaileys/package.json`), but `lib/` and `node_modules/` are NOT built.

## 2. Capability & Call-Path Classification

| Capability / Path | Source Inspected | Current Classification | Concrete Finding |
|---|---|---|---|
| **KageMD Transport Adapter** | `KageMD/src/adapters/zobaileys-adapter.ts` | **`MOCK_ONLY`** | Only `MockZoBaileysAdapter` exists; no `RealZoBaileysAdapter` invoking `makeWASocket`, `toBaileysAuthState`/`useMultiFileAuthState`, `requestPairingCode`, `connection.update`, `creds.update`, `messages.upsert`, or `message-receipt.update`. |
| **KageMD Lifecycle, Event Bus, RBAC, Custody, SQLite** | `KageMD/src/core/{lifecycle,event-bus,runtime}.ts`, `session/custody.ts`, `storage/sqlite-store.ts` | **`IMPLEMENTED_VERIFIED_OFFLINE`** (gaps for live) | Solid offline foundation, but lifecycle lacks explicit `PAIRING_REQUIRED`/`PAIRING_IN_PROGRESS`/`LOGGED_OUT`/`RECONNECTING` generation isolation, reconnect circuit breaker, and real `send.media` / fallback-label contract. `createIsolatedAuthAdapter(..., 'live')` lacks lock coordination inspection vs `AtomicFileAuthAdapter` `.zobaileys.lock` and lacks error surfacing on `creds.update`. |
| **KageLab Worker Architecture** | `KageLab/src/workers/worker-process.ts`, `jobs/orchestrator.ts` | **`PARTIAL` (`MOCK_ONLY` path for live)** | Workers are ephemeral one-shot child processes running build-hash checks + protobuf/builder smoke calls; no persistent local controller over Unix-domain socket (UDS) keeping long-lived isolated workers per linked session. |
| **KageLab Engine Artifact Isolation** | `KageLab/src/jobs/orchestrator.ts`, `workers/worker-process.ts` | **`DEFECTIVE`** for upstream separation | `upstream` worker pointed at `ZoBaileys/lib/index.js` instead of a compiled untouched `U01` reference artifact (`U01` had no built `lib/`). Archive hashes were checked on `.tgz`, not verified per extracted runtime file. |
| **KageLab Approval & Target Mapping** | `KageLab/src/policy/engine.ts`, `cli/index.ts` | **`PARTIAL`** | In-memory manifest + `reserveBudgetAtomic` exist, but lacked persistent owner approval CLI (`approval init|approve|show|revoke`), private target mapping (`configuration/targets.json`), rolling 10s interval cap, daily cap, and re-verification right inside the persistent worker before live dispatch. |
| **KageLab Interactive TTY Pairing** | `KageLab/src/accounts/manager.ts`, `cli/index.ts` | **`MISSING`** | `accounts pair` always returned static `BLOCKED_LIVE` error without implementing interactive QR/pairing-code TTY workflow bound to exact engine artifact and session directory. |
| **KageLab AGY MCP Integration** | `KageLab/src/mcp/server.ts`, `/root/.gemini/config/mcp_config.json` | **`IMPLEMENTED_UNVERIFIED`** (end-to-end AGY) | Ten restricted stdio MCP tools exist and pass raw JSON-RPC tests; not yet wired into `/root/.gemini/config/mcp_config.json` (requires separate owner confirmation; CLI parity active). |
| **ZoBaileys Extensions ESLint (`0.0.0-dev.1`)** | `worktrees/zobaileys-phase1/eslint.config.mts` | **`DEFECTIVE` tooling** | ESLint 9 flat config lacked `files: ["src/Extensions/**/*.ts"]`, ignoring `.ts` inputs (`File ignored`, exiting `rc=2` on directory lint). |
| **AtomicFileAuthAdapter & SSRF (`0.0.0-dev.1`)** | `worktrees/zobaileys-phase1/src/Extensions/session/storage.ts`, `media/{ssrf,fetcher}.ts` | **`IMPLEMENTED_VERIFIED_OFFLINE`** (edge cases to harden) | `.zobaileys.lock` uses PID without Linux `/proc/<pid>/stat` start-time validation against PID reuse; torn `.tx-wal.json` JSON throws generic `SyntaxError` rather than typed `ERR_STORAGE_TX`; `MED-AUDIO-NORM-WAVEFORM` lacks deterministic offline waveform computation helper. |
| **ZPIL Unknown-Field Sidecar** | `ZPIL/src/schema/unknown-fields.ts` | **`IMPLEMENTED_VERIFIED_OFFLINE`** (`research-only`) | `7B -> 4B` drop reproduced and `fast-check` property suite passes, yet nested/repeated/duplicate/enum-unknown property matrices and runtime integration rationale need deeper Phase 1.5 G verification. |

## 3. Root Trust Precedence Decision (`Phase 1.5 §0.3`)
Per Phase 1.5 §0.3, running AGY as `root` on this dedicated test sandbox is recorded as **`OWNER_ACCEPTED_RISK`** (`ADR-107`) rather than a technical isolation claim: file modes (`0700`/`0600`), PID locks, encrypted files, and UDS permissions serve strictly as operational safety rails against accidental cross-session contamination, **never** confidentiality against a root agent. Stage D live connection remains gated on explicit owner authorization + local pairing.
