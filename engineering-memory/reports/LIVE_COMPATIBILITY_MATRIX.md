# Live & Client Compatibility Matrix (`Phase 1.5`)

**Machine-Readable Source:** [`FEATURE_COMPATIBILITY_MATRIX.json`](../features/FEATURE_COMPATIBILITY_MATRIX.json)  
**Overall Live Verdict:** **`BLOCKED_LIVE`** (Stage D Owner Authorization & Four-Account Provisioning not yet executed in `/home/ubuntu/projects/project-kage-phase-1`).

## 1. Evidence Ladder Summary (`L0`–`L8` Across `42` Capability IDs)

| Dimension | Level | `IMPLEMENTED` (`39`) | `DEFERRED` (`2`) | `REJECTED` (`1`) | Status Notes |
|---|---|---:|---:|---:|---|
| Discovered / Mapped | `L0` | 39 | 2 | 1 | Reconciled across `ZoBaileys/research/features.json` & `KageLab` SQLite `features` |
| Code Implemented | `L1` | 39 | 0 | 0 | `DEFERRED`: `TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY`; `REJECTED`: `REJ-ABUSE-WASM-VOIP` |
| Unit / Property Verified | `L2` | 38 PASSED, 1 PARTIAL | 0 (`NOT_TESTED`) | 1 (`EXCLUDED_VERIFIED`) | `MED-AUDIO-NORM-WAVEFORM` is `PARTIAL` offline (optional peer deps absent) |
| Wire / Codec Verified | `L3` | Verified in Jest + ZPIL | `NOT_TESTED` | `EXCLUDED_VERIFIED` | `WAProto.proto` (`498` msgs, `174` enums) + WABinary round-trip + 100 `fast-check` runs |
| Offline Adapter / Mock Harness | `L4` | Verified (`KageMD` + `KageLab`) | `NOT_TESTED` | `EXCLUDED_VERIFIED` | `RealZoBaileysAdapter` (`14/14` Vitest) + `KageLab` 3-engine compare (`10/10` Vitest) |
| Server Acceptance | `L5` | `39 NOT_TESTED` | `2 NOT_TESTED` | `BLOCKED_PERMANENT_EXCLUSION` | `42/42` `NOT_TESTED` pending Stage D/E |
| Recipient Delivery | `L6` | `39 NOT_TESTED` | `2 NOT_TESTED` | `BLOCKED_PERMANENT_EXCLUSION` | `42/42` `NOT_TESTED` pending Stage D/E |
| Official Client Rendering (`wa-04`) | `L7` | `39 NOT_VERIFIED_ON_CLIENT` | `2 NOT_VERIFIED_ON_CLIENT` | `1 NOT_VERIFIED_ON_CLIENT` | Requires owner `manual-review submit` on `wa-04` |
| Interaction & Stability | `L8` | `39 NOT_TESTED` | `2 NOT_TESTED` | `BLOCKED_PERMANENT_EXCLUSION` | Offline 3-worker UDS soak passed (`30` ops); live stability `NOT_TESTED` |

## 2. Exposure Breakdown (`0.0.0-dev.2` Reconciled)
- **`DEFAULT` (`26`):** Core transport, auth custody, JID/PN-LID isolation, standard text/quote/reaction/media, group/channel/call primitives.
- **`OPT_IN_EXPERIMENTAL` (`13`):** Rich interactive builders (`RICH-NATIVE-FLOW-BUTTONS`, `MSG-CAROUSEL`, `MSG-ALBUM`, `MSG-AI-RICH-RESPONSE`, `MSG-POLL-VOTE-HELPER`, `MSG-EVENT`, `MSG-KEEP-IN-CHAT`, `MSG-STICKER-PACK`, `MSG-ORDER-DISPLAY`, `MED-AUDIO-NORM-WAVEFORM`, `MED-LINK-PREVIEW-SAFE`, etc.). Disabled unless explicitly opted in.
- **`NOT_EXPORTED` (`3`):** `TRN-OFFLINE-CATCHUP-LOOP` (`DEFERRED`), `MSG-BROADCAST-RELAY` (`DEFERRED`, reconciled via `HYP-005`), `REJ-ABUSE-WASM-VOIP` (`REJECTED`, `EXCLUDED_VERIFIED`).

## 3. Live Wave Readiness (`E0`–`E5`)
| Wave | Scenario IDs Seeded | Offline Status | Live Status | Blocker |
|---|---|---|---|---|
| **E0** Connection | `LIFE-HEALTH-001` | `PASSED` (mock & real harness) | `BLOCKED_LIVE` | Stage D owner approval + pairing |
| **E1** Text | `MSG-TEXT-001` | `PASSED` (mock & real harness) | `BLOCKED_LIVE` | Stage D owner approval + pairing |
| **E2** Poll / Media | `MSG-POLL-001` | `PASSED` (mock & real harness) | `BLOCKED_LIVE` | Stage D + live manifest scope |
| **E3** Interactive | `RICH-NF-001` (`requiresManualReview=true`) | `PASSED` (opt-in / pre-send fallback labeled) | `BLOCKED_LIVE` | Stage D + `wa-04` manual review |
| **E4–E5** Group / Sync | Registry mapped (`ID-PN-LID-ISOLATION`, `TRN-*`) | `PASSED` offline | `NOT_TESTED` | Pending Stage D & E0–E3 completion |
