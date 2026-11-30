# Implementation Tournament 2.0 (`engineering-memory/reports/TOURNAMENT_V2.md`)

**Rubric Version:** Spec 07 §7.2 (Protocol/API correctness `25%`, Empirical compatibility `20%`, Reliability `15%`, Security `15%`, Performance `10%`, Maintainability `10%`, Public API ergonomics `5%`).  
**Honesty Rule:** Unmeasured live client/server compatibility dimensions are marked **`UNKNOWN`** (never coerced to `0` or `5`). Provisional offline rankings never count as live promotion proof.

## 1. Candidate Evaluation: `AtomicFileAuthAdapter` Persistence (`RISK-002` / `HYP-002`)
- **Hard Gates:** MIT-clean, zero forbidden patterns, preserves `0o600` permissions, backward-compatible `AuthStorageAdapter` contract.
- **Candidates:**
  - `A`: Phase 0 in-memory `backups` map only (`0.0.0-dev.0`)
  - `B`: Persistent `.tx-wal.json` + cross-process `O_EXCL` `.zobaileys.lock` (`0.0.0-dev.1`)
- **Scores (0–5 Offline):**
  - Protocol/API Correctness (`25%`): A `4.0`, B **`4.8`** (survives mid-commit process crash without stale-key replay)
  - Empirical Live Compatibility (`20%`): A `UNKNOWN`, B `UNKNOWN`
  - Reliability (`15%`): A `3.0` (loses rollback on crash / single-process mutex only), B **`4.8`**
  - Security (`15%`): A `4.0`, B **`4.6`** (`O_EXCL 0o600` cross-process lock prevents dual active writer)
  - Performance (`10%`): A `4.5`, B `4.2` (adds 1 WAL fsync per multi-file transaction; offline overhead bounded)
  - Maintainability (`10%`): A `4.5`, B `4.5`
  - Public API Ergonomics (`5%`): A `4.5`, B `4.7`
- **Decision:** Promote **Candidate B (`0.0.0-dev.1`)** as `OFFLINE_READY`; keep live compatibility `UNKNOWN` / `BLOCKED_LIVE`.

## 2. Candidate Evaluation: `BoundedMediaFetcher` SSRF Mitigation (`RISK-003` / `HYP-003`)
- **Candidates:**
  - `A`: Pre-fetch DNS check only via `globalThis.fetch` (`0.0.0-dev.0`)
  - `B`: Custom `lookup` IP pinning via Node `http`/`https` + `validateAndResolveSafeMediaUrl` (`0.0.0-dev.1`)
- **Hard Gate Failure on A for Live:** DNS rebinding TOCTOU (`RISK-003`).
- **Decision:** Promote **Candidate B (`0.0.0-dev.1`)** with `guardOptionalLinkPreviewUrl` (`HYP-004`).

## 3. Candidate Evaluation: Protobuf Unknown-Field Preservation (Spec 06 §6.2)
- **Candidates:**
  - `A`: Keep `protobufjs@7.5.6` default (drops unknown fields)
  - `B`: Wholesale replacement of `protobufjs` runtime across 498 generated types
  - `C`: Dual policy — keep `protobufjs@7.5.6` default for outbound builders, add scoped `UnknownFieldSidecar` / immutable `rawBytes` (`ZPIL`) at pass-through boundaries
- **Decision:** Select **Candidate C** (`ADR-106`); preserves 498 generated types with zero ecosystem blast radius and documented non-lossy pass-through boundary.
