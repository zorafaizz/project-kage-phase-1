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

## `BUG-OFFLINE-001` — Early Connect Failure Lost Before `waitForConnected()`
- **Discovered:** 2026-12-05 during continuation source audit of `KageMD/src/adapters/real-zobaileys-adapter.ts`.
- **Root Cause:** When `connection.update` (`401 loggedOut` or early close) fired during `startForPairing()` before `waitForConnected()` was invoked, `settleWaiterError(err)` rejected and nulled `this.connectWaiter`; subsequent `waitForConnected()` created a brand-new `connectWaiter` that never settled and hit `ERR_COMMAND_TIMEOUT`.
- **Fix:** Added `lastConnectError` field to `RealZoBaileysAdapter`, cleared on `connectSocket()` / `settleWaiterSuccess()`, set in `settleWaiterError(err)`, and checked immediately in `waitForConnected()`.
- **Regression Test:** `KageMD/tests/integration/restart-515-regression.test.ts` (asserts `ERR_LIFECYCLE_INVALID` matching `/logged out \(401\)/i`).

## `BUG-OFFLINE-002` — Zod Defaults & `quoteId` Ignored in `RealZoBaileysAdapter.perform()`
- **Discovered:** 2026-12-05 during continuation source audit of `KageMD/src/adapters/real-zobaileys-adapter.ts`.
- **Root Cause:** `perform()` validated `request` with `ValidatedOperationSchema.safeParse(request)` but continued reading `request.*` instead of `check.data`, discarding Zod defaults (`featureId`, `selectableCount`, `fallbackAllowed`) on direct adapter calls, and ignored `quoteId` on `send.text`.
- **Fix:** Bound `const op = check.data` throughout `perform()` and forwarded `{ quoted: { key: { remoteJid: op.to, id: op.quoteId } } }` when `op.quoteId` is provided.
- **Regression Test:** `KageMD/tests/integration/real-adapter-harness.test.ts` (verifies omitted defaults, `quoteId`, `poll`, `reaction`, and `image`/`document`/`audio` media payloads).

## `BUG-OFFLINE-003` — One-Shot Worker Polluted Repo `KageLab/state/runtime-oneshot` & Non-Atomic `rmSync`
- **Discovered:** 2026-12-05 when running `KageLab` tests created untracked `KageLab/state/runtime-oneshot`.
- **Root Cause:** `worker-process.ts` hardcoded `KageLab/state/runtime-oneshot` inside the Git repo and `stageImmutableEngine` deleted `pkgDir` in-place before extracting.
- **Fix:** Added verify-first atomic `ensureImmutableEngineStaged()` in `KageLab/src/runtime/stager.ts` (staging via unique `package.tmp-*` + rename) and routed `JobOrchestrator`/`worker-process.ts` to `stateDir/runtime-oneshot` or `os.tmpdir()`.
- **Regression Test:** `KageLab/tests/e2e/controller-and-workers.test.ts` (asserts repo `KageLab/state` does not exist after CLI/orchestrator tests).

## `BUG-OFFLINE-004` — Persistent Worker `send.native_flow` Schema Mismatch, Incomplete Policy Revalidation & `ambiguous` Status Mapping
- **Discovered:** 2026-12-05 during audit of `KageLab/src/workers/persistent-worker.ts`.
- **Root Cause:** Worker schema lacked `buttons`/`fallbackAllowed` on `send.native_flow` and `requiresStateChange` on `execute`, did not revalidate `ownerAck`/`engineBindings` SHA-256/`allowStateChanges`, and mapped `ambiguous`/`unknown` adapter outcomes to `FAILED` instead of `INCONCLUSIVE`.
- **Fix:** Extended `WorkerCommandSchema`, added full manifest binding & state-change revalidation, and mapped `ambiguous`/`unknown` -> `INCONCLUSIVE`.

## `BUG-OFFLINE-005` — UDS Controller `scenario.run` Bypassed SQLite Run/Step/Assertion/Evidence Persistence
- **Discovered:** 2026-12-05 during audit of `KageLab/src/controller/daemon.ts`.
- **Root Cause:** `handleUdsRequest` for `scenario.run` forwarded directly to `callWorker` without recording rows in `runs`, `steps`, `assertions`, `evidence`, or `manual_reviews`.
- **Fix:** Implemented full SQLite run lifecycle (`CREATED -> VALIDATED -> QUEUED -> RUNNING -> SUCCEEDED/BLOCKED/FAILED/INCONCLUSIVE/WAITING_MANUAL_REVIEW`) and sanitized evidence storage inside `KageLabController.handleUdsRequest`.
- **Regression Test:** `KageLab/tests/e2e/controller-and-workers.test.ts` (queries `runs`, `steps`, `assertions`, and `evidence` tables after UDS `scenario.run`).

## `BUG-OFFLINE-006` — CLI & MCP Parity Gaps (`workers start/stop`, `test --from/--to`, `evidence latest/purge`, `report --format md`, MCP Kill-Switch & Error Sanitization)
- **Discovered:** 2026-12-05 during audit of `KageLab/src/cli/index.ts` and `KageLab/src/mcp/server.ts`.
- **Root Cause:** Missing CLI subcommands/flags promised by Spec 04 §4.2 and MCP `stop_all_tests` did not signal running UDS controller or sanitize stdio error strings.
- **Fix:** Added missing CLI subcommands/flags (`workers start/stop`, `test --from/--to`, `evidence latest/purge`, `report --format md`, `doctor` artifact verification) and updated `KageLabMcpServer` (`stop_all_tests` UDS stop + `ApprovalAndTargetStore` + `sanitizeEvidencePayload` on stdio errors).
- **Regression Tests:** `KageLab/tests/e2e/controller-and-workers.test.ts` & `KageLab/tests/orchestration/orchestrator-and-mcp.test.ts`.

## `BUG-LIVE-002` — Stale Bundled WA Web Version (`[2, 3000, 1043857760]`) Rejected with `status=405`
- **Discovered:** 2026-12-05 during live owner web-UI pairing attempt (`PAIR CODE` / `PAIR QR`) via `https://kgwa.itsfaiz.my.id`.
- **Root Cause:** `ZoBaileys/src/Defaults/baileys-version.json` bundles a static WA Web client revision (`[2, 3000, 1043857760]`), and `RealZoBaileysAdapter.openSocketGeneration` omitted `version` in `makeWASocket({...})`, while WhatsApp Web live servers expected the current revision (`[2, 3000, 1057516231]`) and terminated the handshake with `status=405`, which was also grouped under `ERR_PERMISSION_DENIED`.
- **Fix:** Added optional `resolveLatestWaVersion` (default `false` so offline suites remain zero-network) and `waVersion` support plus cached resolution across `515` restarts in `KageMD/src/adapters/real-zobaileys-adapter.ts`, mapped `405` cleanly to `ERR_LIFECYCLE_INVALID` with `waVersion` context, and enabled `resolveLatestWaVersion: true` at live `KageLab` call sites (`KageLab/src/web/pairing-service.ts`, `KageLab/src/accounts/pairing-tty.ts`, `KageLab/src/workers/persistent-worker.ts`).
- **Regression Test:** `KageMD/tests/integration/real-adapter-harness.test.ts` (verifies default `resolveLatestWaVersion: false` makes zero lookup calls, `resolveLatestWaVersion: true` resolves once and caches across a `515` socket restart, and `405` emits `ERR_LIFECYCLE_INVALID`).

## `BUG-LIVE-003` — Group Quote Failure on Minimal Synthetic `quoted` Object (`MSG-QUOTE-001`)
- **Discovered:** 2026-12-05 during bounded live Feature Expansion Wave into group `test-group-01` (`wa-03` `upstream`).
- **Root Cause:** `RealZoBaileysAdapter.perform` supplied `{ quoted: { key: { remoteJid, id } } }` without `quoted.message` or `quoted.key.participant` (for group messages), causing Baileys quote serialization to throw `Cannot read properties of undefined (reading 'undefined')`.
- **Fix & Verification (`FIXED`):** Updated `KageMD` (`contracts.ts`, `real-zobaileys-adapter.ts`) to forward normalized `quoteParticipant` + `quoteText` in `quoted`, updated `KageLab/src/web/live-lab-service.ts` to track bare `senderParticipantJid` + synthetic preview on `LiveCorrelationEntry`, added offline regression tests in `KageMD` & `KageLab`, and verified live in Wave 2 (`MSG-QUOTE-001` from `wa-02` -> `test-group-01` `SUCCEEDED`, `extendedTextMessage`, `237B`, tags `[2,6,35]`, 3 peer observers).

## `BUG-LIVE-004` — Extension-Only Scenarios Routed to `upstream` Worker in Round-Robin Wave
- **Discovered:** 2026-12-05 during bounded live Feature Expansion Wave (`RICH-LIST-001`, `RICH-CAROUSEL-001` dispatched from `wa-03`).
- **Root Cause:** `runGroupFeatureWave` rotated all scenarios uniformly across connected aliases (`wa-01..wa-03`), sending ZoBaileys extension-builder scenarios to `wa-03` (`upstream`), which correctly refused them with `ERR_EXPERIMENTAL_OPT_IN_REQUIRED`.
- **Fix & Verification (`FIXED`):** Updated `runGroupFeatureWave` in `KageLab/src/web/live-lab-service.ts` with engine-aware LRU routing (`MSG-PIN-001`/`MSG-RICH-CARD-001` pinned to `wa-01`; `RICH-*`/`BIZ-*`/`MSG-EVENT-001`/`MSG-KEEP-001`/`MED-PTT-001` routed only to `wa-01`/`wa-02`; never `wa-03`), added offline assertion in `live-lab-and-protobuf.test.ts`, and verified all 10 Wave 2 scenarios executed (`10/10`, `0` routed to `wa-03`).

## `BUG-LIVE-005` — Group Carousel Silent Drop & Target Metadata Gaps on Pin/Keep-in-Chat (`RICH-CAROUSEL-001`, `MSG-KEEP-001`, `MSG-PIN-001`)
- **Discovered:** 2026-12-05T08:21Z after Owner `wa-04` marked `RICH-CAROUSEL-001`, `MSG-PIN-001`, and `MSG-KEEP-001` as `FAIL` during Wave 2 inspection (`RICH-CAROUSEL-001` also had `0` sibling `upsert` deliveries in Wave 2).
- **Root Causes:**
  1. `buildCarouselMessage` omitted `carouselCardType: HSCROLL_CARDS`, card `header.hasMediaAttachment` / uploaded `imageMessage`, and used `native_flow name="carousel"` instead of `"mixed"`.
  2. `send.keep_in_chat` hardcoded `fromMe: true` without group `participant`, and `findTargetMessageForScenario` could pick a preceding interactive/carousel message instead of a normal text/media message.
- **Fix & Verification (`FIXED_FOR_CAROUSEL_PARTIAL_PENDING_OTHERS`):** Upgraded `worktrees/zobaileys-phase1` to `0.0.0-dev.4` (`42/42` suites, `461/461` tests passed), wired `prepareWAMessageMedia` image upload into `RealZoBaileysAdapter` `send.carousel`, added `targetFromMe`/`targetParticipant` on `send.keep_in_chat`, preferred standard text/media targets in `findTargetMessageForScenario`, and verified live in Wave 3 (`RICH-CAROUSEL-001` reached `2/2` peers at `2169B` `[45]` `MATCH` and passed visual `wa-04` check `REVIEWED_PASS` via `👍`; `MSG-KEEP-001` decoded at `95B` `[51]` `MATCH`; `MSG-PIN-001` targeted text message cleanly at `102B` `[35,63]` `MATCH`, with `MSG-KEEP-001`/`MSG-PIN-001` awaiting Bulk UI confirmation).

## `BUG-LIVE-006` — `wa-04` Emoji Reactions Not Delivered to `onRawMessage`
- **Discovered:** 2026-12-05T09:20Z when Owner reacted in `"Testing"` and reactions did not update `manual_reviews`.
- **Root Causes:** Baileys `process-message.ts` emits reactions on `ev.emit('messages.reaction', ...)` rather than `messages.upsert`, and `web-server` had no live WA sockets started.
- **Fix & Verification (`FIXED`):** Hooked `sock.ev.on('messages.reaction', ...)` in `KageMD/src/adapters/real-zobaileys-adapter.ts` (`5/5` Vitest files, `16/16` passed), then drained `wa-01` live for 15s and auto-verified `RICH-CAROUSEL-001`, `MED-STICKER-001`, `MED-ALBUM-001`, and `RICH-CTA-CALL-001` (`REVIEWED_PASS` via `👍`).
