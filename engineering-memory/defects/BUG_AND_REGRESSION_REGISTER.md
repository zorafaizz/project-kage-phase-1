# Bug & Regression Register (`engineering-memory/defects/BUG_AND_REGRESSION_REGISTER.md`)

## `BUG-LIVE-001` — Status `515` (`DisconnectReason.restartRequired`) Unhandled Rejection & Missing Socket Restart During `wa-01` Pairing

- **Discovered:** 2026-11-29T21:58Z during Owner Stage D live pairing of `wa-01` (`zobaileys@0.0.0-dev.2`, Node.js `v24.22.3`).
- **Observed Symptom:** `wa-01` generated a valid pairing code and received WhatsApp registration credentials, then WhatsApp closed the initial socket with HTTP/stream status `515` (`DisconnectReason.restartRequired`). Node.js exited with `KageError: Connection closed status=515` (`code: ERR_LIFECYCLE_INVALID`, `retryable: true`) at `onConnectionUpdate`, leaving the official mobile client stuck on `"Logging in"`.
- **Root Causes (2 Compounding Defects):**
  1. **Missing `DisconnectReason.restartRequired` (`515`) Replacement Flow:** Upstream Baileys (`Example/example.ts:80-81`, `src/Types/index.ts:35`) expects a close with `515` after initial registration `creds.update` and immediately opens a replacement socket using updated persisted credentials. `RealZoBaileysAdapter.onConnectionUpdate` treated `515` as an ordinary `retryable` close failure instead of flushing `creds.update` and opening a new socket generation.
  2. **Fire-and-Forget Unhandled Promise Rejection (`startForPairing`) + Lifecycle State Mismatch:** `pairing-tty.ts` invoked `await adapter.startForPairing(...)` (`waitForOpen: false`), returning before `openPromise` settled with no `.catch()` handler; subsequent `rejectOpen(...)` in `onConnectionUpdate` triggered Node.js `UnhandledPromiseRejection`. Additionally, `KageLifecycleController.markConnected()` failed when transitioning directly from `initial` if `startForPairing()` bypassed `singleFlightStart()`.
- **Pre-Crash Credential Check (`/var/lib/kagelab/sessions/wa-01/creds.json`):** Metadata-only inspection verified `creds.json` (`1,751 B`, `0o600`) **was persisted intact** (`validJson: true`, `registered: true`, `hasMeId: true`, `hasMeLid: true`, `hasAccount: true`, `hasSignalIdentities: true`). Session is **resumable without deleting credentials or requesting a new pairing code**.
- **Implemented Fix & Commits:**
  - [`KageMD`](file:///root/projects/whatsapp/Project-KAGE-Phase-1/KageMD) (`main` @ `1d507359e3dc1db2eb071df3a84cc96ddbf0720c`):
    - Added serialized `credsWriteChain` + `flushPendingCredsWrites()`, preferring engine-supplied `AtomicFileAuthAdapter`/`toBaileysAuthState` cleanly.
    - Implemented single-flight `handleRestartRequired(oldGen, oldSock, ctx)` for `515` (bounded by `maxRestartRequiredAttempts = 3`), flushing pending credential writes fail-closed, tearing down old socket & listeners, and opening replacement socket reloading latest persisted auth state.
    - Replaced dangling `openPromise` with guarded `connectWaiter` + `waitForConnected(ctx)` (zero unhandled rejections on async close/`401`/`515`).
    - Fixed `KageLifecycleController.markConnected()` valid state transitions from `initial`/`closed`.
    - Added `normalizeCustomPairingCode()` + `customPairingCode` support and safe `inspectAuthSessionMetadata()`.
  - [`KageLab`](file:///root/projects/whatsapp/Project-KAGE-Phase-1/KageLab) (`main` @ `375c9f966d0c29bb1d24779853fdb7170d31a646`):
    - Updated `pairing-tty.ts` to auto-detect resumable persisted `registered: true` credentials, wait across `515` restarts via `adapter.waitForConnected()`, preserve creds cleanly on interruption, and support `accounts resume <alias>` + `--custom-code <code>`.
- **Verification (Offline Regressions):**
  - `KageMD`: `npx tsc --noEmit` (`rc=0`), `npm run build` (`rc=0`), `npm test` (`5/5` files, `13/13` tests passed in `1.74s` — including async slow `creds.update` + `515` socket replacement + custom pairing code, `creds` write failure abort, `515` retry loop bound, `401 loggedOut` zero unhandled rejections).
  - `KageLab`: `npx tsc --noEmit` (`rc=0`), `npm run build` (`rc=0`), `npm test` (`4/4` files, `9/9` tests passed in `2.06s` — including `pairing-resume.test.ts` preserving `creds.json`).
- **Remaining Uncertainty:** Real WhatsApp server acceptance of resuming the previously interrupted `wa-01` session (`creds.json` written prior to Node exit) vs requiring a fresh pairing attempt if WhatsApp expired the unacknowledged session handshake can only be observed when the Owner runs the verified `accounts resume wa-01` command live.
