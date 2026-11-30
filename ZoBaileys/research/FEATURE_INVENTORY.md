# Semantic Feature Inventory (`research/FEATURE_INVENTORY.md`)

**Generated From:** [features.json](file:///root/projects/whatsapp/ZoBaileys/research/features.json)  
**Total Unique Capabilities:** 42 across 14 domains  
**Upstream Baseline:** `WhiskeySockets/Baileys` @ `bb0a87e0326ca8f882fe716c7ee42da362f73fc0`

Capabilities are deduplicated by observable protocol/library semantics rather than method aliases or README bullet counts.

| ID | Domain | Canonical Name | Upstream | Strategy | Impl Status | Offline | Exposure |
|---|---|---|---|---|---|---|---|
| `TRN-WS-CORE` | `transport-connection` | WebSocket transport & Noise handshake | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `TRN-WS-NON101-ABORT` | `transport-connection` | Abort non-101 WebSocket upgrades cleanly | `absent` | `selective-port` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `TRN-LIFECYCLE-FSM` | `transport-connection` | Explicit connection lifecycle state machine & bounded backoff | `partial` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `TRN-TX-RELEASE-ON-CLOSE` | `transport-connection` | Release transaction storage when socket ends | `absent` | `selective-port` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `TRN-WIN-HYBRID-PLATFORM` | `transport-connection` | Advertise WIN_HYBRID instead of retired WIN32 platform | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `TRN-OFFLINE-CATCHUP-LOOP` | `transport-connection` | Continue requesting offline batches until catch-up ends | `absent` | `defer` | `DEFERRED` | `NOT_TESTED` | `NOT_EXPORTED` |
| `AUTH-PAIRING-CREDS` | `pairing-auth` | QR & pairing code registration + Noise credentials | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `AUTH-STORAGE-CONTRACT` | `pairing-auth` | Typed transactional AuthStorageAdapter & atomic file store | `partial` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `AUTH-PROTO-POLLUTION-GUARD` | `pairing-auth` | Prototype-pollution safe SignalKeyStore maps | `absent` | `selective-port` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `ID-JID-NORMALIZATION` | `identity-addressing` | Canonical JID decode, normalization & user comparison | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `ID-PN-LID-ISOLATION` | `identity-addressing` | Per-session isolated IdentityResolver & bounded PN/LID cache | `partial` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `MSG-CORE-SEND-RECV` | `core-messaging` | Core text, quote, edit, delete, reaction, forward & receipts | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `MSG-EVENT-BUFFER-HARDENING` | `core-messaging` | Prototype-safe event-buffer & send-timestamp preservation | `partial` | `selective-port` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `MSG-KEEP-IN-CHAT` | `core-messaging` | Keep-in-chat (pin/unpin disappearing message) relay | `partial` | `selective-port` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `MSG-BROADCAST-RELAY` | `core-messaging` | Broadcast list sender-key relay option | `absent` | `selective-port` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `MSG-POLL-VOTE-HELPER` | `core-messaging` | Poll creation & encrypted poll vote helper | `partial` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `MSG-EPHEMERAL-VIEWONCE-INTEGRITY` | `core-messaging` | Preserve view-once & ephemeral privacy semantics | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `RICH-NATIVE-FLOW-BUTTONS` | `rich-interactive` | Native Flow quick-reply, CTA URL/copy/call, list, location, address & flow builders | `absent` | `combine-complementary` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `RICH-CAROUSEL` | `rich-interactive` | Interactive carousel message builder (extended card headers & footer audio) | `absent` | `combine-complementary` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `RICH-ALBUM-CONTAINER` | `rich-interactive` | Multi-media album container builder | `absent` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `RICH-AI-RICH-RESPONSE` | `rich-interactive` | AI Rich response builder (text, code, table, latex, map, grid) | `absent` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `RICH-SEMANTIC-FALLBACK` | `rich-interactive` | Pre-send caller-approved semantic fallback | `absent` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `MED-CORE-CRYPT-STREAM` | `media` | Encrypted media stream upload/download & URL placeholder fix | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `MED-EXECFILE-REDOS-HARDENING` | `media` | Eliminate shell exec & base64 padding ReDoS in media utils | `absent` | `selective-port` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `MED-SSRF-BOUNDED-FETCH` | `media` | SSRF-safe URL validator & bounded streaming media fetcher | `absent` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `MED-AUDIO-NORM-WAVEFORM` | `media` | Optional audio normalization & graceful optional peer-dep media wrappers | `partial` | `combine-complementary` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `MED-STICKER-PACK` | `media` | Sticker pack metadata & builder | `absent` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `GRP-CORE-COMMUNITY` | `group-community` | Group & community metadata, membership & announcement operations | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `GRP-ROLE-PERMISSION-VALIDATOR` | `group-community` | Role-aware group/community permission & history-bundle helpers | `absent` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `CH-NEWSLETTER-EXPLICIT` | `status-newsletter-channels` | Explicit caller-initiated newsletter/channel operations | `partial` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `CH-STATUS-SCOPED-PUBLICATION` | `status-newsletter-channels` | Status publication helpers & scoped session awareness | `partial` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `BIZ-PRIVACY-PROFILES` | `contacts-business-privacy` | Contacts, business profile/catalog, privacy settings & URL check hardening | `partial` | `selective-port` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `BIZ-PAYMENT-ORDER-DISPLAY` | `contacts-business-privacy` | Schema-backed order/payment display message builders (no execution) | `partial` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `CALL-SIGNALING-SAFE` | `calling` | Call signaling parser & explicit call rejection helper | `partial` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` |
| `STR-APPSTATE-HISTORY` | `storage-sync` | App-state LTHash sync & history sync decoding | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `STR-EVENT-DEDUP` | `storage-sync` | Per-session bounded TTL event/message deduplicator | `absent` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `PRO-WAPROTO-CANONICAL` | `protocol-schema` | Canonical WAProto schema, bindings & generator cwd fix | `present` | `upstream` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `PRO-WABINARY-CODEC` | `protocol-schema` | WABinary stanza encoder/decoder & typed IQ helpers | `present` | `combine-complementary` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `DX-FEATURE-REGISTRY` | `developer-experience` | Typed FeatureRegistry, availability policy & compatibility shims | `absent` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `DX-REDACTED-DIAGNOSTICS` | `developer-experience` | Typed ZoBaileysError hierarchy, secret-redacting logger & instance metrics | `partial` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `SEC-NO-OUTBOUND-NO-AUTOFOLLOW` | `performance-security` | Zero unsolicited outbound traffic & zero hidden account actions | `present` | `independent-implementation` | `SELECTED` | `NOT_TESTED` | `DEFAULT` |
| `REJ-ABUSE-WASM-VOIP` | `performance-security` | Exclusion of unreviewed WASM VoIP, auto-follow & unbounded fetch patterns | `absent` | `reject` | `REJECTED` | `PASSED` | `NOT_EXPORTED` |

## Detailed Capability Records

### `TRN-WS-CORE` — WebSocket transport & Noise handshake
- **Category:** `transport-connection` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** Core WhatsApp Web binary WebSocket client, Noise_XX_25519_AESGCM_SHA256 framing, keepalive, and IQ request correlation.
- **Decision Rationale:** Keep canonical U01 Noise/WebSocket transport; F05 is AGPL-3.0.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Socket/socket.ts` :: `makeSocket` (Upstream core + unit tests)
  - `F05` (`AGPL-3.0-only`, `09cdebced90f`) — `src/kernel/transport/ws-transport.ts` :: `WsTransport` (AGPL-3.0 independent transport class)

### `TRN-WS-NON101-ABORT` — Abort non-101 WebSocket upgrades cleanly
- **Category:** `transport-connection` | **Upstream:** `absent` | **Strategy:** `selective-port` (candidate: `U02`)
- **Summary:** Ensure ws client aborts HTTP upgrade responses that do not return 101 Switching Protocols instead of hanging.
- **Decision Rationale:** Small, clean reliability fix preventing hung upgrade sockets.
- **Inspected Candidates:**
  - `U02` (`MIT`, `snapshot-202`) — `PR #2922 (diffs/pr-2922.diff)` :: `WebSocketClient.connect` (Upstream open PR #2922)

### `TRN-LIFECYCLE-FSM` — Explicit connection lifecycle state machine & bounded backoff
- **Category:** `transport-connection` | **Upstream:** `partial` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Deterministic state machine (initial, connecting, authenticating, open, backoff, closing, closed, fatal) with serialized transitions, jittered backoff, single reconnect loop, and AbortController shutdown.
- **Decision Rationale:** Independently implement clean MIT LifecycleStateMachine in src/Extensions/session/lifecycle.ts without altering Noise/Signal invariants.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Socket/socket.ts` :: `makeSocket` (Implicit connection.update events)
  - `F02` (`GPL-3.0-or-later`, `a8f212d3cc6f`) — `lib/Utils/connection-watchdog.js` :: `createWatchdog` (GPL-3.0)
  - `F05` (`AGPL-3.0-only`, `09cdebced90f`) — `src/kernel/transport/transport.ts` :: `TransportStateMachine` (AGPL-3.0)

### `TRN-TX-RELEASE-ON-CLOSE` — Release transaction storage when socket ends
- **Category:** `transport-connection` | **Upstream:** `absent` | **Strategy:** `selective-port` (candidate: `U02`)
- **Summary:** Cleanly close/release transaction storage handles and avoid AsyncLocalStorage leaks when socket shuts down.
- **Decision Rationale:** Prevents resource/memory leaks across reconnects and multi-session lifecycles.
- **Inspected Candidates:**
  - `U02` (`MIT`, `snapshot-202`) — `PR #2911 (diffs/pr-2911.diff)` :: `end` (Upstream open PR #2911)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2722` :: `addTransactionCapability` (Upstream open PR #2722)

### `TRN-WIN-HYBRID-PLATFORM` — Advertise WIN_HYBRID instead of retired WIN32 platform
- **Category:** `transport-connection` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** Platform registration enum using WIN_HYBRID in validate-connection.
- **Decision Rationale:** Already integrated in selected U01 master baseline.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/validate-connection.ts` :: `getPlatformId` (U01 master commit 0af2386292 (#2741))

### `TRN-OFFLINE-CATCHUP-LOOP` — Continue requesting offline batches until catch-up ends
- **Category:** `transport-connection` | **Upstream:** `absent` | **Strategy:** `defer` (candidate: `None`)
- **Summary:** Continue offline stanza batch retrieval until server signals end of catch-up.
- **Decision Rationale:** Defer direct core messages-recv mutation to Phase 1 live verification unless isolated regression test confirms exact stanza sequence.
- **Inspected Candidates:**
  - `U02` (`MIT`, `snapshot-202`) — `PR #2926 (diffs/pr-2926.diff)` :: `makeMessagesRecvSocket` (Upstream open PR #2926)

### `AUTH-PAIRING-CREDS` — QR & pairing code registration + Noise credentials
- **Category:** `pairing-auth` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** Canonical registration state initialization, QR generation events, and 8-char phone pairing code generation.
- **Decision Rationale:** Preserve U01 crypto/pairing primitives; keep PR #2872 under live verification review.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/auth-utils.ts` :: `initAuthCreds` (Upstream baseline + auth-utils.test.ts)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2872` :: `requestPairingCode` (Upstream open PR #2872)
  - `F06` (`MIT-unverified-origin`, `npm:1.0.0`) — `lib/Extensions/pairing.js` :: `requestPairingCode` (MIT tarball, source 404)

### `AUTH-STORAGE-CONTRACT` — Typed transactional AuthStorageAdapter & atomic file store
- **Category:** `pairing-auth` | **Upstream:** `partial` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Minimal typed storage contract with atomic temp-file+rename writes (0o600), path-traversal guard, transactional commit/rollback, optional AES-256-GCM encryption hook, and MemoryAuthAdapter/AtomicFileAuthAdapter.
- **Decision Rationale:** Design clean MIT AuthStorageAdapter + AtomicFileAuthAdapter + MemoryAuthAdapter in src/Extensions/session/storage.ts with transactional rollback tests and atomic multi-file hardening.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/use-multi-file-auth-state.ts` :: `useMultiFileAuthState` (Upstream multi-file JSON store)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2855 (diffs/pr-2855.diff)` :: `useMultiFileAuthState` (Atomic file write PR)
  - `F03` (`MIT`, `b07993d7d2b3`) — `lib/Utils/use-single-file-auth-state.js` :: `useSingleFileAuthState` (MIT compiled JS)
  - `F06` (`MIT-unverified-origin`, `npm:1.0.0`) — `lib/Extensions/auth-adapter.js` :: `createAuthStateAdapter` (MIT tarball, source 404)

### `AUTH-PROTO-POLLUTION-GUARD` — Prototype-pollution safe SignalKeyStore maps
- **Category:** `pairing-auth` | **Upstream:** `absent` | **Strategy:** `selective-port` (candidate: `F08`)
- **Summary:** Use Object.create(null) maps inside addTransactionCapability cache and mutations to block __proto__ key poisoning.
- **Decision Rationale:** Clean MIT security hardening directly eliminating prototype-pollution vector.
- **Inspected Candidates:**
  - `F08` (`MIT`, `5b4a0f755e7f`) — `src/Utils/auth-utils.ts` :: `makeSignalDataSet / makeSignalDataMap` (MIT F08 security fix)

### `ID-JID-NORMALIZATION` — Canonical JID decode, normalization & user comparison
- **Category:** `identity-addressing` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** Decode user/server/device/agent fields, strip device suffixes, and compare user identity safely via WABinary helpers.
- **Decision Rationale:** Preserve U01 WABinary JID primitives.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/WABinary/jid-utils.ts` :: `jidDecode / jidNormalizedUser / areJidsSameUser` (Upstream core)
  - `F04` (`MIT`, `549dd53a76e4`) — `src/__tests__/binary/jid-utils.test.ts` :: `jid-utils tests` (MIT F04)

### `ID-PN-LID-ISOLATION` — Per-session isolated IdentityResolver & bounded PN/LID cache
- **Category:** `identity-addressing` | **Upstream:** `partial` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Session-scoped PN<->LID resolver with bounded LRU/TTL cache, explicit invalidation, explicit unknown semantics (no guessing), and phone-redacted diagnostics.
- **Decision Rationale:** Keep U01 LIDMappingStore intact and add clean session-isolated IdentityResolver in src/Extensions/identity/.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Signal/lid-mapping.ts` :: `LIDMappingStore` (Upstream lid-mapping.test.ts)
  - `F05` (`AGPL-3.0-only`, `09cdebced90f`) — `src/identity/identity.ts` :: `IdentityMap / resolveOutboundAddress` (AGPL-3.0)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2902 (diffs/pr-2902.diff)` :: `assertSessions` (Newly mapped LID session refresh)

### `MSG-CORE-SEND-RECV` — Core text, quote, edit, delete, reaction, forward & receipts
- **Category:** `core-messaging` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** Standard message generation, encryption, delivery, edit/revoke, reactions, forwarding, and read/delivery receipts.
- **Decision Rationale:** Preserve U01 core messaging.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/messages.ts` :: `generateWAMessageContent / generateForwardMessageContent` (Upstream core + tests)
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Socket/messages-send.ts` :: `sendMessage` (Upstream core)

### `MSG-EVENT-BUFFER-HARDENING` — Prototype-safe event-buffer & send-timestamp preservation
- **Category:** `core-messaging` | **Upstream:** `partial` | **Strategy:** `selective-port` (candidate: `F08`)
- **Summary:** Prevent prototype pollution in buffered maps (F08) and preserve original message send timestamps when absorbing buffered updates (U02 #2896).
- **Decision Rationale:** Port F08 prototype-safe makeRecord cleanly; inspect and apply #2896 timestamp preservation if minimal and safe.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/event-buffer.ts` :: `makeEventBuffer` (Upstream core)
  - `F08` (`MIT`, `5b4a0f755e7f`) — `src/Utils/event-buffer.ts` :: `makeRecord` (MIT F08 CodeQL fix + test)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2896 (diffs/pr-2896.diff)` :: `absorbUpdate` (Upstream open PR #2896)

### `MSG-KEEP-IN-CHAT` — Keep-in-chat (pin/unpin disappearing message) relay
- **Category:** `core-messaging` | **Upstream:** `partial` | **Strategy:** `selective-port` (candidate: `F04`)
- **Summary:** Build and relay KeepInChatMessage (KEEP_FOR_ALL / UNDO_KEEP_FOR_ALL) over existing WAProto schema.
- **Decision Rationale:** Clean MIT implementation backed by WAProto.Message.KeepInChatMessage and unit test.
- **Inspected Candidates:**
  - `F04` (`MIT`, `549dd53a76e4`) — `src/Utils/messages.ts` :: `generateWAMessageContent (keep)` (MIT F04 + messages-keep.test.ts)

### `MSG-BROADCAST-RELAY` — Broadcast list sender-key relay option
- **Category:** `core-messaging` | **Upstream:** `absent` | **Strategy:** `selective-port` (candidate: `F04`)
- **Summary:** Support explicit broadcastJidList recipient fanout for @broadcast JIDs without altering status behavior.
- **Decision Rationale:** Clean MIT fix scoped strictly to explicit broadcastJidList parameter.
- **Inspected Candidates:**
  - `F04` (`MIT`, `549dd53a76e4`) — `src/Socket/messages-send.ts` :: `relayMessage (broadcastJidList)` (MIT F04)

### `MSG-POLL-VOTE-HELPER` — Poll creation & encrypted poll vote helper
- **Category:** `core-messaging` | **Upstream:** `partial` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Poll creation builder + poll vote encryption/aggregation with decrypt-fail=hide safety.
- **Decision Rationale:** Provide deterministic PollCreation builder + vote helper in src/Extensions/messaging/; mark live vote sending as OPT_IN_EXPERIMENTAL.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/messages.ts` :: `getAggregateVotesInPollMessage` (Upstream aggregation)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2870 / #2927` :: `sendMessage (pollVote)` (Upstream open PRs)
  - `F06` (`MIT-unverified-origin`, `npm:1.0.0`) — `lib/Extensions/poll-edits.js` :: `buildPollVote` (MIT tarball)

### `MSG-EPHEMERAL-VIEWONCE-INTEGRITY` — Preserve view-once & ephemeral privacy semantics
- **Category:** `core-messaging` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** Respect viewOnce/ephemeral flags and tag view-once sends cleanly; strictly forbid view-once bypass or silent retention helpers.
- **Decision Rationale:** Enforce privacy preservation; reject any view-once bypass capability.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/messages.ts` :: `generateWAMessageContent` (Upstream core)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2837` :: `relayMessage (viewOnce meta)` (Upstream PR #2837)

### `RICH-NATIVE-FLOW-BUTTONS` — Native Flow quick-reply, CTA URL/copy/call, list, location, address & flow builders
- **Category:** `rich-interactive` | **Upstream:** `absent` | **Strategy:** `combine-complementary` (candidate: `F04`)
- **Summary:** Deterministic builders producing WAProto InteractiveMessage / NativeFlowMessage payloads (and optional <biz> addon metadata) with strict field/length/count bounds.
- **Decision Rationale:** Adopt F04 MIT native-flow schema mapping + <biz> node helper, wrapped in pure deterministic ZoBaileys builders in src/Extensions/messaging/ with strict validation and pre-send semantic text fallback.
- **Inspected Candidates:**
  - `F04` (`MIT`, `549dd53a76e4`) — `src/Utils/messages.ts` :: `generateWAMessageContent (buttons/list/interactive)` (MIT F04 + 577-line messages-buttons.test.ts)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2933 (diffs/pr-2933.diff)` :: `generateWAMessageContent` (MIT PR by RikPrmna)
  - `F01` (`GPL-3.0`, `856839791888`) — `src/Builders/index.js` :: `Button` (GPL-3.0)
  - `F02` (`GPL-3.0-or-later`, `a8f212d3cc6f`) — `lib/Builders/Button.js` :: `Button` (GPL-3.0-or-later)
  - `F06` (`MIT-unverified-origin`, `npm:1.0.0`) — `lib/Extensions/builders.js` :: `buildInteractiveButtons` (MIT tarball, source 404)

### `RICH-CAROUSEL` — Interactive carousel message builder (extended card headers & footer audio)
- **Category:** `rich-interactive` | **Upstream:** `absent` | **Strategy:** `combine-complementary` (candidate: `F04`)
- **Summary:** Build multi-card InteractiveMessage.CarouselMessage with text/image/video/document/location/product headers and strict card/button limits.
- **Decision Rationale:** Use F04 MIT carousel structure + ZoBaileys pure builder validation (bounded card count 1..10, safe URL validation, text fallback).
- **Inspected Candidates:**
  - `F04` (`MIT`, `549dd53a76e4`) — `src/Types/Message.ts / src/Utils/messages.ts` :: `CarouselInfo / CarouselCardInfo` (MIT F04 + unit tests)
  - `F01` (`GPL-3.0`, `856839791888`) — `src/Builders/index.js` :: `Carousel` (GPL-3.0)
  - `F02` (`GPL-3.0-or-later`, `a8f212d3cc6f`) — `lib/Builders/Carousel.js` :: `Carousel` (GPL-3.0-or-later)

### `RICH-ALBUM-CONTAINER` — Multi-media album container builder
- **Category:** `rich-interactive` | **Upstream:** `absent` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Deterministic builder for WAProto.Message.AlbumMessage associating child image/video items.
- **Decision Rationale:** Independently build schema-validated AlbumMessage container in src/Extensions/messaging/ from U01 WAProto.proto (avoid F07 quarantined code).
- **Inspected Candidates:**
  - `F07` (`MIT-quarantined`, `1c21e1a863a1`) — `lib/Builders/Album.js` :: `Album` (MIT-quarantined)
  - `F05` (`AGPL-3.0-only`, `09cdebced90f`) — `src/services/rich-message.ts` :: `buildAlbum` (AGPL-3.0)
  - `U01` (`MIT`, `bb0a87e0326c`) — `WAProto/WAProto.proto:2162` :: `AlbumMessage` (Schema present in U01)

### `RICH-AI-RICH-RESPONSE` — AI Rich response builder (text, code, table, latex, map, grid)
- **Category:** `rich-interactive` | **Upstream:** `absent` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Build schema-backed WAProto.AIRichResponseMessage submessages without forging bot verification proofs.
- **Decision Rationale:** Independently implement clean AIRichResponseMessage builder in src/Extensions/messaging/ without spoofing verification proofs (reject F03 proof injection).
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `WAProto/WAProto.proto:187` :: `AIRichResponseMessage` (Schema present in U01)
  - `F06` (`MIT-unverified-origin`, `npm:1.0.0`) — `lib/Extensions/rich-response.js` :: `buildAIRichResponse` (MIT tarball, source 404)
  - `F03` (`MIT`, `b07993d7d2b3`) — `lib/Utils/rich-message-utils.js` :: `prepareRichResponseMessage` (MIT compiled JS; injects fake verificationMetadata.proofs)
  - `F01` (`GPL-3.0`, `856839791888`) — `src/Utils/rich-messages.js` :: `sendRichMessage` (GPL-3.0)

### `RICH-SEMANTIC-FALLBACK` — Pre-send caller-approved semantic fallback
- **Category:** `rich-interactive` | **Upstream:** `absent` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Convert unsupported/unbuildable rich messages into readable plain-text equivalents before sending, reporting fallback metadata; never auto-resend after ambiguous timeouts.
- **Decision Rationale:** Implement pure pre-send fallback policy in src/Extensions/messaging/ returning { payload, usedFallback, fallbackReason, featureId }.
- **Inspected Candidates:**
  - `F05` (`AGPL-3.0-only`, `09cdebced90f`) — `src/services/unsupported.ts` :: `fallback` (AGPL-3.0 conceptual pattern)

### `MED-CORE-CRYPT-STREAM` — Encrypted media stream upload/download & URL placeholder fix
- **Category:** `media` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** HKDF media key expansion, AES-CBC encrypt/decrypt streams, and avoiding a.whatsapp.net placeholder host.
- **Decision Rationale:** Preserve U01 media crypto + #2900 fix; inspect #2923 pipeline fix.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/messages-media.ts` :: `encryptedStream / downloadContentFromMessage` (U01 baseline + commit a5c3ee753f (#2900))
  - `U02` (`MIT`, `snapshot-202`) — `PR #2923 (diffs/pr-2923.diff)` :: `downloadStream` (Pipeline error forwarding)

### `MED-EXECFILE-REDOS-HARDENING` — Eliminate shell exec & base64 padding ReDoS in media utils
- **Category:** `media` | **Upstream:** `absent` | **Strategy:** `selective-port` (candidate: `F08`)
- **Summary:** Replace child_process.exec with execFile and remove quadratic regex in encodeBase64EncodedStringForUpload.
- **Decision Rationale:** Direct MIT security hardening from F08 with unit regression test.
- **Inspected Candidates:**
  - `F08` (`MIT`, `5b4a0f755e7f`) — `src/Utils/messages-media.ts` :: `execFile / encodeBase64EncodedStringForUpload` (MIT F08 security fix + test)

### `MED-SSRF-BOUNDED-FETCH` — SSRF-safe URL validator & bounded streaming media fetcher
- **Category:** `media` | **Upstream:** `absent` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Validate URL schemes, resolve DNS, reject loopback/private/link-local/CGNAT/metadata IPs across redirects, enforce maxBytes/timeout/AbortSignal/concurrency, and guarantee temp-file cleanup.
- **Decision Rationale:** Build dedicated SSRF-safe bounded fetcher in src/Extensions/media/ to mitigate SSRF risks (including link-preview-js CVEs).
- **Inspected Candidates:**
  - `F01` (`GPL-3.0`, `856839791888`) — `src/Builders/index.js:139` :: `fetchBuffer` (Unbounded raw fetch — rejected)

### `MED-AUDIO-NORM-WAVEFORM` — Optional audio normalization & graceful optional peer-dep media wrappers
- **Category:** `media` | **Upstream:** `partial` | **Strategy:** `combine-complementary` (candidate: `F04`)
- **Summary:** Optional OGG/Opus normalization and waveform/thumbnail helpers that degrade cleanly when sharp/jimp/audio-decode/ffmpeg are absent.
- **Decision Rationale:** Provide optional-peer-safe media helpers in src/Extensions/media/ and clean compatibility with F04 normalizeAudio option.
- **Inspected Candidates:**
  - `F04` (`MIT`, `549dd53a76e4`) — `src/Utils/messages-media.ts` :: `normalizeAudio / toAudio` (MIT F04 + messages-audio-normalize.test.ts)
  - `F06` (`MIT-unverified-origin`, `npm:1.0.0`) — `lib/Extensions/sound-sticker.js` :: `buildSoundSticker` (MIT tarball)

### `MED-STICKER-PACK` — Sticker pack metadata & builder
- **Category:** `media` | **Upstream:** `absent` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Build sticker pack metadata/message payloads where schema-supported, bounded by size/count.
- **Decision Rationale:** Independently implement StickerPackMessage builder from U01 WAProto schema with strict sticker limits.
- **Inspected Candidates:**
  - `F01` (`GPL-3.0`, `856839791888`) — `src/Utils/sticker-pack.js` :: `prepareStickerPack` (GPL-3.0)
  - `F06` (`MIT-unverified-origin`, `npm:1.0.0`) — `lib/Extensions/sticker-pack.js` :: `buildStickerPack` (MIT tarball, source 404)
  - `U01` (`MIT`, `bb0a87e0326c`) — `WAProto/WAProto.proto` :: `StickerPackMessage` (Schema in U01)

### `GRP-CORE-COMMUNITY` — Group & community metadata, membership & announcement operations
- **Category:** `group-community` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** Group create/update/participants/invite and community linking/announcement management.
- **Decision Rationale:** Preserve U01 group & community sockets.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Socket/groups.ts / src/Socket/communities.ts` :: `makeGroupsSocket / makeCommunitiesSocket` (Upstream core + groups.test.ts)

### `GRP-ROLE-PERMISSION-VALIDATOR` — Role-aware group/community permission & history-bundle helpers
- **Category:** `group-community` | **Upstream:** `absent` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Pure validators checking admin/superadmin/owner permissions before group actions, plus group history bundle schema/helper inspection (U02 #2936).
- **Decision Rationale:** Implement pure role/permission validator & community-relation helper in src/Extensions/protocol/groups.ts.
- **Inspected Candidates:**
  - `U02` (`MIT`, `snapshot-202`) — `PR #2936 (diffs/pr-2936.diff)` :: `messageHistoryBundle` (Upstream open PR #2936)
  - `F02` (`GPL-3.0-or-later`, `a8f212d3cc6f`) — `lib/Utils/group-op-guard.js` :: `guard` (GPL-3.0)

### `CH-NEWSLETTER-EXPLICIT` — Explicit caller-initiated newsletter/channel operations
- **Category:** `status-newsletter-channels` | **Upstream:** `partial` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Explicit create/query/follow/unfollow/mute/react/invite builders and helpers — strictly caller-invoked, zero auto-follow.
- **Decision Rationale:** Keep U01 explicit newsletter socket and add pure invite/channel link parser + explicit query helpers in src/Extensions/protocol/channels.ts. Explicitly reject F07 auto-follow.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Socket/newsletter.ts` :: `makeNewsletterSocket` (Upstream core)
  - `F06` (`MIT-unverified-origin`, `npm:1.0.0`) — `lib/Extensions/channels.js / newsletter-invites.js` :: `resolveChannelJid / parseNewsletterInvite` (MIT tarball, source 404)
  - `F07` (`MIT-quarantined`, `1c21e1a863a1`) — `lib/Socket/newsletter.js:220-311` :: `triggerAutoFollow` (QUARANTINED hidden auto-follow)

### `CH-STATUS-SCOPED-PUBLICATION` — Status publication helpers & scoped session awareness
- **Category:** `status-newsletter-channels` | **Upstream:** `partial` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Validate status@broadcast recipient lists, media/text payloads, and preserve scoped session boundaries.
- **Decision Rationale:** Provide explicit status payload builder/validator in src/Extensions/protocol/status.ts.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Socket/messages-send.ts` :: `relayMessage (status@broadcast)` (Upstream core)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2904 (diffs/pr-2904.diff)` :: `relayMessage` (Scoped sessions for status)

### `BIZ-PRIVACY-PROFILES` — Contacts, business profile/catalog, privacy settings & URL check hardening
- **Category:** `contacts-business-privacy` | **Upstream:** `partial` | **Strategy:** `selective-port` (candidate: `F08`)
- **Summary:** Business profile/product queries, privacy settings, and strict hostname validation for WhatsApp media URLs.
- **Decision Rationale:** Preserve U01 business/privacy sockets + apply F08 exact hostname check; add typed query/privacy validation helpers.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Socket/business.ts / src/Socket/chats.ts` :: `makeBusinessSocket / makeChatsSocket` (Upstream core)
  - `F08` (`MIT`, `5b4a0f755e7f`) — `src/Utils/business.ts` :: `uploadingNecessaryImages` (MIT F08 hostname validation fix)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2914 (diffs/pr-2914.diff)` :: `UsyncBotProfileProtocol` (Bot profile node parsing)

### `BIZ-PAYMENT-ORDER-DISPLAY` — Schema-backed order/payment display message builders (no execution)
- **Category:** `contacts-business-privacy` | **Upstream:** `partial` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Build WAProto OrderMessage / Invoice / RequestPayment display structures only; explicitly do NOT fabricate payment execution.
- **Decision Rationale:** Provide pure schema-validated order/payment-request message builder in src/Extensions/messaging/ without claiming payment execution.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `WAProto/WAProto.proto` :: `OrderMessage / RequestPaymentMessage` (Schema in U01)
  - `F02` (`GPL-3.0-or-later`, `a8f212d3cc6f`) — `lib/Utils/payment-messages.js` :: `payment` (GPL-3.0)
  - `F05` (`AGPL-3.0-only`, `09cdebced90f`) — `src/services/payment.ts` :: `payment` (AGPL-3.0)

### `CALL-SIGNALING-SAFE` — Call signaling parser & explicit call rejection helper
- **Category:** `calling` | **Upstream:** `partial` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Parse incoming call offer/terminate/timeout events cleanly and build explicit rejectCall stanzas; exclude unreviewed VoIP WASM media engines.
- **Decision Rationale:** Implement pure typed call signaling event parser & summary helper in src/Extensions/protocol/calling.ts; quarantine and reject all F02/F07 VoIP WASM engines.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Socket/chats.ts / src/Socket/messages-recv.ts` :: `rejectCall / call events` (Upstream signaling)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2929 (diffs/pr-2929.diff)` :: `handleCall` (Keep caller PN across timeout->terminate)
  - `F02` (`GPL-3.0-or-later`, `a8f212d3cc6f`) — `lib/VoIP/index.js` :: `VoIP` (QUARANTINED unreviewed WASM + eval)
  - `F07` (`MIT-quarantined`, `1c21e1a863a1`) — `lib/VoIP/index.js` :: `VoIP` (QUARANTINED unreviewed WASM + vm.runInContext)

### `STR-APPSTATE-HISTORY` — App-state LTHash sync & history sync decoding
- **Category:** `storage-sync` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** App-state patch mac/LTHash verification and HistorySync protobuf decoding.
- **Decision Rationale:** Preserve U01 app-state and history sync logic.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/chat-utils.ts / src/Utils/history.ts` :: `processSyncAction / downloadAndProcessHistorySyncNotification` (Upstream core + resilience tests)

### `STR-EVENT-DEDUP` — Per-session bounded TTL event/message deduplicator
- **Category:** `storage-sync` | **Upstream:** `absent` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Idempotent bounded TTL deduplication cache keyed per session and message/event key without dropping distinct legitimate updates.
- **Decision Rationale:** Build pure session-scoped EventDeduplicator in src/Extensions/session/dedup.ts.
- **Inspected Candidates:**
  - `F02` (`GPL-3.0-or-later`, `a8f212d3cc6f`) — `lib/Utils/message-dedupe.js` :: `dedupe` (GPL-3.0)
  - `F05` (`AGPL-3.0-only`, `09cdebced90f`) — `src/store/bounded-map.ts` :: `BoundedMap` (AGPL-3.0)

### `PRO-WAPROTO-CANONICAL` — Canonical WAProto schema, bindings & generator cwd fix
- **Category:** `protocol-schema` | **Upstream:** `present` | **Strategy:** `upstream` (candidate: `U01`)
- **Summary:** WAProto.proto + pbjs/pbts generated ESM JS/TS bindings + fast BigInt Long helpers + working-dir-independent GenerateStatics.sh.
- **Decision Rationale:** Preserve U01 canonical WAProto.proto; fix GenerateStatics.sh cwd issue cleanly and add scripts/schema-diff.mjs + scripts/proto-inspect.mjs.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `WAProto/WAProto.proto / WAProto/fix-imports.js` :: `WAProto` (Upstream baseline + proto-tojson-long.test.ts)
  - `U02` (`MIT`, `snapshot-202`) — `PR #2937 / #2859 / #2860` :: `GenerateStatics.sh` (Working dir & proto3 required fix)
  - `F08` (`MIT`, `5b4a0f755e7f`) — `WAProto/GenerateStatics.js` :: `GenerateStatics` (MIT F08)

### `PRO-WABINARY-CODEC` — WABinary stanza encoder/decoder & typed IQ helpers
- **Category:** `protocol-schema` | **Upstream:** `present` | **Strategy:** `combine-complementary` (candidate: `U01`)
- **Summary:** WhatsApp binary XML stanza codec plus typed ZoBaileys IQ stanza builders, response parsers, and redacted node inspector.
- **Decision Rationale:** Preserve U01 WABinary codec verbatim and layer typed IQ & redacted inspection helpers in src/Extensions/protocol/.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/WABinary/encode.ts / decode.ts / generic-utils.ts` :: `encodeBinaryNode / decodeBinaryNode` (Upstream core)

### `DX-FEATURE-REGISTRY` — Typed FeatureRegistry, availability policy & compatibility shims
- **Category:** `developer-experience` | **Upstream:** `absent` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Machine-inspectable FeatureRegistry tracking stability, protocol state, prerequisites, fallback policy, and experimental opt-in guards plus clean compatibility aliases.
- **Decision Rationale:** Implement clean TypeScript FeatureRegistry in src/Extensions/registry/ and Compatibility aliases in src/Extensions/compatibility/.
- **Inspected Candidates:**
  - `F06` (`MIT-unverified-origin`, `npm:1.0.0`) — `lib/Extensions/index.js` :: `Extensions` (MIT tarball, source 404)

### `DX-REDACTED-DIAGNOSTICS` — Typed ZoBaileysError hierarchy, secret-redacting logger & instance metrics
- **Category:** `developer-experience` | **Upstream:** `partial` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Structured error codes, pino-compatible logger redacting auth/noise/signal/media keys and full phone JIDs, and local instance-scoped metrics.
- **Decision Rationale:** Implement clean MIT diagnostics module in src/Extensions/diagnostics/ with zero global singletons and zero telemetry.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/Utils/logger.ts` :: `logger` (Upstream pino logger)
  - `F05` (`AGPL-3.0-only`, `09cdebced90f`) — `src/diagnostics/blackbox.ts` :: `BlackBoxRecorder` (AGPL-3.0)
  - `F02` (`GPL-3.0-or-later`, `a8f212d3cc6f`) — `lib/Utils/secure-logger.js` :: `secureLogger` (GPL-3.0)

### `SEC-NO-OUTBOUND-NO-AUTOFOLLOW` — Zero unsolicited outbound traffic & zero hidden account actions
- **Category:** `performance-security` | **Upstream:** `present` | **Strategy:** `independent-implementation` (candidate: `None`)
- **Summary:** Guarantee package import, initialization, and builders perform zero network requests, zero telemetry, zero hidden newsletterFollow or groupAcceptInvite.
- **Decision Rationale:** Enforce by design + automated security test suite asserting no network calls and no hidden follow/join stanzas.
- **Inspected Candidates:**
  - `U01` (`MIT`, `bb0a87e0326c`) — `src/index.ts` :: `makeWASocket` (Upstream clean init)
  - `F07` (`MIT-quarantined`, `1c21e1a863a1`) — `lib/Socket/newsletter.js:220-311` :: `triggerAutoFollow` (QUARANTINED hidden auto-follow)

### `REJ-ABUSE-WASM-VOIP` — Exclusion of unreviewed WASM VoIP, auto-follow & unbounded fetch patterns
- **Category:** `performance-security` | **Upstream:** `absent` | **Strategy:** `reject` (candidate: `None`)
- **Summary:** Explicitly reject and exclude F07 auto-follow, F02/F07 unreviewed whatsapp.wasm + eval/vm VoIP loaders, F02 raw GitHub runtime fetch, F03 fake verification proofs, and F01 unbounded fetch.
- **Decision Rationale:** Rejected per security, provenance, and anti-abuse gates.
- **Inspected Candidates:**
  - `F07` (`MIT-quarantined`, `1c21e1a863a1`) — `lib/Socket/newsletter.js` :: `triggerAutoFollow` (Quarantined)
  - `F02` (`GPL-3.0-or-later`, `a8f212d3cc6f`) — `lib/VoIP/worker-bootstrap.js` :: `eval(code)` (Quarantined)
  - `F03` (`MIT`, `b07993d7d2b3`) — `lib/Utils/rich-message-utils.js` :: `prepareRichResponseMessage` (Spoofed verificationMetadata.proofs)
