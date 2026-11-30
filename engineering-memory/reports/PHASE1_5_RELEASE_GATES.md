# Phase 1.5 Release Gates Evaluation (`G0`–`G7`)

**Current Verdict:** **`OFFLINE_READY / BLOCKED_LIVE`** (Does **NOT** meet `READY_FOR_PHASE_2` until Stage D provisioning and Stage E live waves complete.)  
**Evaluated:** 2026-11-29T21:48:00Z

| Gate | Requirement Summary (Phase 1.5 §11.1) | Verdict | Evidence & Scope Notes |
|---|---|---|---|
| **G0** | Integrity / provenance, frozen baseline preserved, approved sources, scoped changes, documented risks | **PASS** | `ZoBaileys` @ `fef7fa62...` untouched; `0.0.0-dev.0`, `0.0.0-dev.2` (`e08027eb...`), and untouched `U01` (`7.0.0-rc14`, `254f5a11...`) verified; quarantined forks unexecuted; `libsignal` GPL-3.0 & `27` advisories documented. |
| **G1** | Build/typecheck/lint, public API compat, real adapters compile against pinned engines, zero secrets | **PASS** | `npm run lint:extensions` (`rc=0`), `tsc --noEmit` (`rc=0`), `npm run build` (`rc=0`), `api-diff.mjs` (`422` upstream exports intact, `108` additive -> `530`), `KageMD` `RealZoBaileysAdapter`, `KageLab`, `ZPIL` all clean. |
| **G2** | Offline regression/contract/property/security tests & real-adapter harness verified | **PASS** | `0.0.0-dev.2`: `40/40` suites (`453/453` tests); `KageMD`: `4/4` suites (`10/10` tests incl. `RealZoBaileysAdapter` socket harness); `ZPIL`: `2/2` suites (`6/6` tests incl. `100` `fast-check` nested/duplicate unknown-field runs). |
| **G3** | Persistent UDS controller, policy/expiry/cooldown/budget/kill-switch, tamper verification, doctor & runbook | **PASS** | `KageLab`: `3/3` suites (`8/8` tests), verified `control.sock` UDS workers, staged per-file SHA-256 tamper rejection, `>=10s` cooldown & daily budget cap, persistent emergency stop, CLI preflight smoke & 10-tool stdio MCP parity. |
| **G4** | Owner live authorization (`OWNER_ACCEPTED_RISK` + Terms review) & real provisioning (`wa-01..wa-04`) | **`BLOCKED`** | Awaiting owner execution of Stage D approval manifest & local TTY interactive pairing (`ACCOUNT_PROVISIONING_STATUS.md`). |
| **G5** | Live protocol compatibility across approved waves (`E0`–`E5`) & `wa-04` observer rendering | **`BLOCKED`** | Cannot run before Stage D (`G4`). `42/42` live/client dimensions remain `NOT_TESTED` / `NOT_VERIFIED_ON_CLIENT`. |
| **G6** | Comparable TS performance profile, bounded memory, 3-worker UDS soak stability | **PASS (Offline)** | `PERFORMANCE_PROFILE.md`: cold import `upstream 200.906ms`, `stable 217.207ms`, `candidate 222.445ms` (`+2.41%`); SQLite WAL `100` tx `0.015ms` median; 3-worker 30-op soak `0.818ms` median (`p95 4.217ms`). Live stability `NOT_TESTED`. |
| **G7** | Complete evidence matrix, rollback guide, owner handoff for Phase 2 | **`BLOCKED` (Pending Stage D–F Live)** | Offline checkpoint & rollback runbook ready; final Phase 2 release decision awaits Stage D/E/F live execution. |
