# Live Adapter Verification Report (`Stage B` — Offline Harness Only)

**Verified Workspace:** `/home/ubuntu/projects/project-kage-phase-1/KageMD`  
**Verification Mode:** Injected local socket harness (`FakeRealSocket` / `RestartSimSocket` passed to `RealZoBaileysAdapter.socketFactory`), **zero live WhatsApp network traffic**.

## 1. Verified Real-Adapter Code Paths (`KageMD/src/adapters/real-zobaileys-adapter.ts`)
- **`makeWASocket` & Auth Binding:** `RealZoBaileysAdapter` binds `AtomicFileAuthAdapter` via `toBaileysAuthState` (or `useMultiFileAuthState` for pure upstream `U01`), never falling back implicitly to `MockZoBaileysAdapter`.
- **Single Subscription Per Generation & `515` Restart Flow:** Attaches 5 listeners (`creds.update`, `connection.update`, `messages.upsert`, `message-receipt.update`, `messages.update`) tied to `activeGeneration`, detaching all 5 on `stop()` (`getAttachedListenerCount() === 0`) and ignoring late events from previous generations. Handles `DisconnectReason.restartRequired` (`515`) via single-flight `handleRestartRequired()` bounded by `maxRestartRequiredAttempts = 3` after flushing `credsWriteChain`.
- **Early Connect Error Propagation (`BUG-OFFLINE-001`):** Preserves early `401 loggedOut` / close errors in `lastConnectError` so `waitForConnected()` fails immediately with `ERR_LIFECYCLE_INVALID` rather than hanging until `ERR_COMMAND_TIMEOUT`.
- **Validated Zod Defaults & Quote/Media Routing (`BUG-OFFLINE-002`):** `perform()` consumes parsed `check.data` (`op`) so defaulted `featureId`, `selectableCount`, and `fallbackAllowed` are preserved, and forwards `{ quoted: { key: { remoteJid, id } } }` when `quoteId` is set.
- **`creds.update` Failure Surfacing & Outcome Separation:** Auth persistence exceptions increment `credsErrorCount`, transition lifecycle to `DEGRADED`, emit `creds.error`, and reject subsequent outbound sends (`ERR_STORAGE_TX`). Outcomes distinguish validation/build failures (`rejected-before-dispatch`), server ack (`stage: 'server_ack'`), receipt delivery (`delivered`), and timeout (`ambiguous`, never replayed).

## 2. Commands & Results
- `npx tsc --noEmit` -> `rc=0`
- `npm run build` -> `rc=0`
- `npm test` (`vitest run`) -> `5 passed (5)` files, `14 passed (14)` tests
- **Live Connectivity Dimension (`L5`–`L8`):** `BLOCKED_LIVE` pending Stage D owner authorization and local TTY pairing.
