# Live Adapter Verification Report (`Stage B` — Offline Harness Only)

**Commit:** `KageMD/main` @ `feb6bbd34984703cfbe6298914b211311bc9f13b`  
**Verification Mode:** Injected local socket harness (`FakeRealSocket` passed to `RealZoBaileysAdapter.socketFactory`), **zero live WhatsApp network traffic**.

## 1. Verified Real-Adapter Code Paths (`KageMD/src/adapters/real-zobaileys-adapter.ts`)
- **`makeWASocket` & Auth Binding:** `RealZoBaileysAdapter` binds `AtomicFileAuthAdapter` via `toBaileysAuthState` (or `useMultiFileAuthState` for pure upstream `U01`), never falling back implicitly to `MockZoBaileysAdapter`.
- **Single Subscription Per Generation:** Attaches 5 listeners (`creds.update`, `connection.update`, `messages.upsert`, `message-receipt.update`, `messages.update`) tied to `activeGeneration`, detaching all 5 on `stop()` (`getAttachedListenerCount() === 0`) and ignoring late events from previous generations.
- **`creds.update` Failure Surfacing:** Auth persistence exceptions increment `credsErrorCount`, transition lifecycle to `DEGRADED`, emit `creds.error`, and reject subsequent outbound sends (`ERR_STORAGE_TX`) instead of continuing silently.
- **Outcome Separation & Explicit Fallback Labeling:** Distinguishes validation/build failures (`rejected-before-dispatch`), `sock.sendMessage` acceptance (`stage: 'server_ack'`), `message-receipt.update` delivery (`message.ack` -> `'delivered'`), and timeout (`stage: 'ambiguous'`, `ERR_AMBIGUOUS_OUTCOME`, never replayed). NativeFlow falls back to plain text pre-send **only** when `fallbackAllowed: true`, explicitly marking `usedFallback: true`.
- **Lifecycle Separation:** `stop()` closes WebSocket without logout (`logoutCount === 0`); `ownerLogout()` invokes explicit logout and marks `LOGGED_OUT` (permanent reconnect halt).
- **Authoritative FSM (`lifecycle.ts`) & Custody Lock (`custody.ts`):** Verified bounded jittered reconnect, circuit breaker after `maxReconnectAttempts`, timer cancellation on stop/logout, and Linux `/proc/<pid>/stat` start-time verification on `.kagemd-session.lock` (separate from `.zobaileys.lock`).

## 2. Commands & Results
- `npx tsc --noEmit` -> `rc=0`
- `npm run build` -> `rc=0`
- `npm test` (`vitest run`) -> `4 passed (4)` files, `10 passed (10)` tests (`1.07s`)
- **Live Connectivity Dimension (`L5`–`L8`):** `BLOCKED_LIVE` pending Stage C completion & Stage D owner authorization/pairing.
