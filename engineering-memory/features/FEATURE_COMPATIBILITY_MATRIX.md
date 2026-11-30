# Feature Compatibility Matrix (Reconciled 42 Phase 0 IDs)

**Authoritative Registries:** `ZoBaileys/research/features.json` (`0.0.0-dev.0`), `worktrees/zobaileys-phase1/research/features.json` (`0.0.0-dev.1`), `KageLab` SQLite `features` table.

## 1. Orthogonal Totals (`42` Unique Capability IDs across `14` Categories)
- **Implementation Dimension:** `39` `IMPLEMENTED`, `2` `DEFERRED`, `1` `REJECTED`
- **Exposure Dimension (`0.0.0-dev.1` Reconciled):** `26` `DEFAULT`, `13` `OPT_IN_EXPERIMENTAL`, `3` `NOT_EXPORTED` (`TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY`, `REJ-ABUSE-WASM-VOIP`)
  *(Note: In frozen `0.0.0-dev.0`, `MSG-BROADCAST-RELAY` carried `OPT_IN_EXPERIMENTAL`, yielding `26/14/2`; fixed in `0.0.0-dev.1` via `HYP-005`.)*
- **Offline Verification Dimension (`0.0.0-dev.1`):**
  - `38` `PASSED` (implemented capabilities verified offline via unit, builder, fault, fuzz, or loopback integration suites)
  - `1` `PARTIAL` (`MED-AUDIO-NORM-WAVEFORM` — graceful degradation when optional peer binaries absent)
  - `2` `NOT_TESTED` (`TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY` — deferred)
  - `1` `EXCLUDED_VERIFIED` (`REJ-ABUSE-WASM-VOIP` — static security tests prove exclusion; NOT an implemented capability)
- **Live Server & Recipient Delivery Dimensions:** `42` / `42` `NOT_TESTED` (`BLOCKED_LIVE`)
- **Official Client Rendering Dimension (`wa-04`):** `42` / `42` `NOT_VERIFIED_ON_CLIENT`

## 2. Non-Standard, Deferred, Partial & Excluded Capabilities Register
| Feature ID | Strategy / Source | Implementation | Exposure (`0.0.0-dev.1`) | Offline Status | Live / Render Status | Notes & Phase 1 Context |
|---|---|---|---|---|---|---|
| `MED-AUDIO-NORM-WAVEFORM` | `combine-complementary` (`F04`) | `IMPLEMENTED` | `OPT_IN_EXPERIMENTAL` | `PARTIAL` | `NOT_TESTED` / `NOT_VERIFIED_ON_CLIENT` | Optional `sharp`/`jimp`/`audio-decode` capability probing degrades cleanly offline. |
| `TRN-OFFLINE-CATCHUP-LOOP` | `defer` (`U02` PR `#2926`) | `DEFERRED` | `NOT_EXPORTED` | `NOT_TESTED` | `NOT_TESTED` / `NOT_VERIFIED_ON_CLIENT` | Pending upstream stabilization / live catch-up observation. |
| `MSG-BROADCAST-RELAY` | `selective-port` (`F04`) | `DEFERRED` | `NOT_EXPORTED` | `NOT_TESTED` | `NOT_TESTED` / `NOT_VERIFIED_ON_CLIENT` | Reconciled in `HYP-005`; strictly excluded from unsolicited bulk automation. |
| `REJ-ABUSE-WASM-VOIP` | `reject` (`F02`/`F07`/`F03`/`F01`) | `REJECTED` | `NOT_EXPORTED` | `EXCLUDED_VERIFIED` | `BLOCKED_LIVE` (Permanent Exclusion) | Verified absent in code & tarballs (`EXCL-001`..`EXCL-004`). |
