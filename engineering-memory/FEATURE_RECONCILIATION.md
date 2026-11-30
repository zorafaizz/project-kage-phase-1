# Phase 0 Feature Registry Reconciliation (42 IDs across 14 Categories)

**Source:** `ZoBaileys/research/features.json` & `ZoBaileys/docs/FEATURE_READINESS.md`  
**Audit Date:** 2026-11-29

## 1. Raw Totals Observed in `features.json`
- **Total unique feature IDs:** `42` across `14` categories (`calling`, `contacts-business-privacy`, `core-messaging`, `developer-experience`, `group-community`, `identity-addressing`, `media`, `pairing-auth`, `performance-security`, `protocol-schema`, `rich-interactive`, `status-newsletter-channels`, `storage-sync`, `transport-connection`)
- **Implementation Status:** `39` `IMPLEMENTED`, `2` `DEFERRED`, `1` `REJECTED` (`39 + 2 + 1 = 42`)
- **Offline Verification Status:** `39` `PASSED`, `1` `PARTIAL`, `2` `NOT_TESTED`, `0` `FAILED` (`39 + 1 + 2 = 42`)
- **Exposure:** `26` `DEFAULT`, `14` `OPT_IN_EXPERIMENTAL`, `2` `NOT_EXPORTED` (`26 + 14 + 2 = 42`)
- **Live Verification Status (`live_status`):** `42` `NOT_TESTED` (`0` live tested)

## 2. Explicit Reconciliation of Historical Phase 0 Count Anomalies

### Anomaly A: Why `26 DEFAULT + 14 OPT_IN_EXPERIMENTAL = 40` exported against `39 IMPLEMENTED`
Inspection of all non-standard entries in `ZoBaileys/research/features.json` confirms the exact cause:
- **`MSG-BROADCAST-RELAY`** has `implementation_status: "DEFERRED"` and `offline_verification_status: "NOT_TESTED"`, **yet** carries `exposure: "OPT_IN_EXPERIMENTAL"`.
- Counting `exposure != "NOT_EXPORTED"` therefore sums `39` implemented features + `1` deferred broadcast entry (`MSG-BROADCAST-RELAY`) = **`40`**.
- **Phase 1 Remediation (`HYP-005`):** Separate `exposure` (whether a symbol/flag is exported) strictly from `implementation_status`, or normalize `MSG-BROADCAST-RELAY` to `NOT_EXPORTED` / `EXCLUSION_REVIEW` so export surface matches implemented features (`39`) and unimplemented deferred work (`2`: `TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY`) is never counted as opt-in runtime capability.

### Anomaly B: Why `39 PASSED` offline includes a `REJECTED` capability
Inspection of `ZoBaileys/research/features.json` confirms:
- Implemented features: `38` `PASSED` + `1` `PARTIAL` (`MED-AUDIO-NORM-WAVEFORM`) = `39` implemented.
- Deferred features: `2` `NOT_TESTED` (`TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY`).
- Rejected entry: **`REJ-ABUSE-WASM-VOIP`** has `implementation_status: "REJECTED"` and `exposure: "NOT_EXPORTED"`, **yet** carries `offline_verification_status: "PASSED"` because Phase 0 ran static/security tests verifying those malicious/unreviewed patterns remain absent (`tests/security/no-side-effects.test.ts` / static checks).
- Thus `38` implemented `PASSED` + `1` rejected exclusion check `PASSED` = **`39` `PASSED`**.
- **Critical Semantic Rule (Spec 01 / Rule 8):** A test proving an unsafe pattern is *excluded* is an **exclusion/security guard pass**, NOT proof that `REJ-ABUSE-WASM-VOIP` is implemented or supported.

## 3. Orthogonal Status Model Enforced in Phase 1 (`KageLab` & `worktrees/zobaileys-phase1`)
Every feature ID carries independent axes:
1. `implementation_status`: `IMPLEMENTED | DEFERRED | REJECTED`
2. `exposure`: `DEFAULT | OPT_IN_EXPERIMENTAL | NOT_EXPORTED`
3. `offline_verification_status`: `PASSED | PARTIAL | NOT_TESTED | EXCLUDED_VERIFIED | FAILED`
4. `live_status`: `NOT_TESTED | BLOCKED_LIVE | PASSED | FAILED` (all 42 currently `NOT_TESTED` / `BLOCKED_LIVE`)
5. `client_rendering_status`: `NOT_VERIFIED_ON_CLIENT | MOCK_VERIFIED | LIVE_CLIENT_VERIFIED`
