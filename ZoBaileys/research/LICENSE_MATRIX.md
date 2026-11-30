# License & Provenance Matrix (`research/LICENSE_MATRIX.md`)

**Date:** 2026-11-29  
**ZoBaileys Target License:** `MIT` (preserving upstream `WhiskeySockets/Baileys` copyright `Copyright (c) 2026 Rajeh Taher/WhiskeySockets`).

## 1. Reference Candidate Licenses

| ID | Candidate | GitHub API License | `package.json` License | `LICENSE` File Header | Direct Code Reuse Allowed? | Notes |
|---|---|---|---|---|---|---|
| `U01` | WhiskeySockets/Baileys | `MIT` | `MIT` | `MIT License / Copyright (c) 2026 Rajeh Taher/WhiskeySockets` | **YES** (Base) | Canonical MIT baseline |
| `U02` | WhiskeySockets Open PRs | Inherited (`MIT`) | N/A | Repo `MIT` | **YES** (Reviewed PRs) | Individual PR diff audit required; attribution preserved in `patches/` |
| `U03` | `proto-extract/` | `MIT` | `MIT` (inherited) | Repo `MIT` | **Audited Tooling** | Not executed in Phase 0 (external web scraping) |
| `F01` | raoltech/baileys | `NOASSERTION` | `GPL-3.0` | `GNU GENERAL PUBLIC LICENSE Version 3` (`Copyright (C) 2026 raoltech`) | **NO** | Copyleft conflict with MIT; only independent clean-room design from public behavior |
| `F02` | JAPofc/baileys | `GPL-3.0` | `GPL-3.0-or-later` | `GNU GENERAL PUBLIC LICENSE Version 3` | **NO** | Copyleft conflict with MIT + quarantined VoIP WASM |
| `F03` | itsliaaa/baileys | `MIT` | `MIT` | `MIT License (Rajeh Taher + Lia Wynn)` | **Independent design preferred** | Compiled `lib/` only, no TS `src/` or tests; inspect behavior, write clean TS |
| `F04` | RikPrmna/Baileys | `MIT` | `MIT` | `MIT License (Rajeh Taher/WhiskeySockets)` | **YES** (Selective port) | Clean MIT TS fork on `U01 bb0a87e032`; preserve attribution |
| `F05` | AunuCore/AunuBaileys-lib | `AGPL-3.0` | `AGPL-3.0-only` | `GNU AFFERO GENERAL PUBLIC LICENSE Version 3` | **NO** | Strong copyleft conflict with MIT; architectural study only |
| `F06` | @cielstave/baileys | `N/A` (GitHub 404) | `MIT` | `MIT License (Rajeh Taher + Cielstave)` | **NO** | Unverifiable source repo (404) + compiled `lib/` only |
| `F07` | Lynxcode-id/elyra-baileys | `NOASSERTION` | `MIT` | `MIT License (Rajeh Taher + Lia Wynn)` | **NO (QUARANTINED)** | Quarantined due to hidden newsletter auto-follow & unreviewed WASM |
| `F08` | wppconnect-team/baileys | `MIT` | `MIT` | `MIT License (Rajeh Taher/WhiskeySockets)` | **YES** (Selective port) | Clean MIT fork on `U01 bb0a87e032` |

## 2. Direct Runtime Dependencies of ZoBaileys

| Package | Version / Range | License | Notice Requirement |
|---|---|---|---|
| `@cacheable/node-cache` | `^1.4.0` | `MIT` | Included in `THIRD_PARTY_NOTICES.md` |
| `@hapi/boom` | `^9.1.3` | `BSD-3-Clause` | Included in `THIRD_PARTY_NOTICES.md` |
| `async-mutex` | `^0.5.0` | `MIT` | Included in `THIRD_PARTY_NOTICES.md` |
| `libsignal` | `^6.0.0` | **`GPL-3.0`** | Inherited upstream Baileys runtime dependency (`WhiskeySockets/libsignal-node`); documented prominently in `THIRD_PARTY_NOTICES.md` and `KNOWN_LIMITATIONS.md` |
| `lru-cache` | `^11.1.0` | `ISC` | Included in `THIRD_PARTY_NOTICES.md` |
| `music-metadata` | `^11.12.3` | `MIT` | Included in `THIRD_PARTY_NOTICES.md` |
| `p-queue` | `^9.0.0` | `MIT` | Included in `THIRD_PARTY_NOTICES.md` |
| `pino` | `^9.6` | `MIT` | Included in `THIRD_PARTY_NOTICES.md` |
| `protobufjs` | `^7.5.6` | `BSD-3-Clause` | Included in `THIRD_PARTY_NOTICES.md` |
| `whatsapp-rust-bridge` | `0.5.4` | `MIT` | Included in `THIRD_PARTY_NOTICES.md` |
| `ws` | `^8.13.0` | `MIT` | Included in `THIRD_PARTY_NOTICES.md` |
