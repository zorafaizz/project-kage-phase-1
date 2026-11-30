# Phase 1.5 Risk Register (Pre-Stage D View)

| Risk ID | Severity | Component | Current Status | Evidence & Notes |
|---|---|---|---|---|
| `RISK-001` | High -> Closed | `ZoBaileys/scripts/*.mjs` | **FIXED (`0.0.0-dev.1/2`)** | Relative paths + exit-code assertion; all 4 scripts `rc=0`. |
| `RISK-002` | High -> Hardened Offline | `AtomicFileAuthAdapter` & `KageMD` lock | **FIXED_OFFLINE (`0.0.0-dev.2`)** | `/proc/<pid>/stat` PID+start-time lock token, torn WAL fail-closed `ERR_STORAGE_TX`, dir fsync. Live multi-device concurrency pending Stage E. |
| `RISK-003` | High -> Hardened Offline | `BoundedMediaFetcher` & SSRF | **FIXED_OFFLINE (`0.0.0-dev.2`)** | Custom `lookup` IP pinning + IPv6-mapped / loopback HTTP stream cap verified offline. |
| `RISK-004` | **Accepted Residual / Gate Blocker** | Host Root Identity (`uid=0`) & Terms/Approval | **`OWNER_ACCEPTED_RISK` (Pending Stage D sign-off)** | Per Phase 1.5 §0.3 (`ADR-107`): `0700`/`0600` & UDS ACLs do NOT isolate secrets from root. Requires explicit `--accept-root-risk` + dedicated expendable accounts + manual TTY pairing. |
| `RISK-005` | Medium | `protobufjs@7.5.6` Unknown Fields | **DOCUMENTED & VERIFIED (`ZPIL`)** | `7B -> 4B` drop confirmed; 100 `fast-check` runs on nested/duplicate/overflow sidecar (`ZPIL`); outbound builders keep default behavior (`ADR-106`). |
| `RISK-006` | Medium -> Closed | Registry 42 IDs & ESLint | **FIXED (`0.0.0-dev.2`)** | Orthogonal statuses reconciled (`FEATURE_COMPATIBILITY_MATRIX.md`); `npm run lint:extensions` exits `0`. |
| `RISK-007` | Medium | Dependency Advisories (`27`) & `libsignal` GPL-3.0 | **CONTAINED (Private Only)** | `link-preview-js <=4.0.3` guarded by default (`HYP-004`); `dev` advisories non-runtime; `private: true` prevents npm publish. |
| `RISK-008` | Low | `MED-AUDIO-NORM-WAVEFORM` | **IMPROVED OFFLINE (`0.0.0-dev.2`)** | Deterministic `computeDeterministicWaveform` implemented without native binaries; client visual playback pending Stage E. |
