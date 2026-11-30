# ZoBaileys Feature Readiness Matrix (`docs/FEATURE_READINESS.md`)

**Generated Automatically From:** [features.json](file:///root/projects/whatsapp/ZoBaileys/research/features.json) via `node scripts/generate-readiness.mjs`  
**Total Unique Capabilities (Denominator):** 42  
**Upstream Baseline:** `WhiskeySockets/Baileys@bb0a87e0326ca8f882fe716c7ee42da362f73fc0`

> **Status Vocabulary Note:** Offline verification (`PASSED`) validates behavior against synthetic fixtures, WAProto encoding/decoding, and modeled local transport only. Every capability remains `live_status: NOT_TESTED` until the owner-authorized Phase 1 live verification.

## Summary Counts (Unique Feature IDs)

### Implementation Status
- **IMPLEMENTED:** 39 / 42
- **SELECTED (not yet marked implemented):** 0 / 42
- **DEFERRED:** 2 / 42
- **REJECTED:** 1 / 42
- **Retained Upstream (`selected_strategy: upstream`):** 10 / 42

### Offline Verification Status
- **PASSED (Implemented Capabilities):** 38 / 42
- **EXCLUDED_VERIFIED (Security Exclusion Guards):** 1 / 42
- **PARTIAL:** 1 / 42
- **FAILED:** 0 / 42
- **BLOCKED:** 0 / 42
- **NOT_TESTED:** 2 / 42

### Live WhatsApp Status
- **NOT_TESTED (Live Pending):** 42 / 42

### Exposure Policy
- **DEFAULT:** 26 / 42
- **OPT_IN_EXPERIMENTAL:** 13 / 42
- **NOT_EXPORTED:** 3 / 42
- **DISABLED:** 0 / 42

## Complete Feature Matrix

| ID | Feature | Strategy / Origin | Implementation | Offline | Live WA | Exposure | Evidence & Tests |
|---|---|---|---|---|---|---|---|
| `TRN-WS-CORE` | WebSocket transport & Noise handshake | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | SOURCE_ONLY, UNIT_TEST, INTEGRATION_OFFLINE, src/__tests__/Utils/noise-handler.test.ts, tests/integration/offline-transport.test.ts |
| `TRN-WS-NON101-ABORT` | Abort non-101 WebSocket upgrades cleanly | `selective-port (U02)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | SOURCE_ONLY, UNIT_TEST, INTEGRATION_OFFLINE, tests/core/upstream-patches.test.ts |
| `TRN-LIFECYCLE-FSM` | Explicit connection lifecycle state machine & bounded backoff | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, INTEGRATION_OFFLINE, tests/core/core-extensions.test.ts, tests/fault/invariants.test.ts, tests/integration/offline-transport.test.ts |
| `TRN-TX-RELEASE-ON-CLOSE` | Release transaction storage when socket ends | `selective-port (U02)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, tests/core/upstream-patches.test.ts |
| `TRN-WIN-HYBRID-PLATFORM` | Advertise WIN_HYBRID instead of retired WIN32 platform | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | SOURCE_ONLY, UNIT_TEST, src/__tests__/binary/connection-deadlock.test.ts |
| `TRN-OFFLINE-CATCHUP-LOOP` | Continue requesting offline batches until catch-up ends | `defer` | `DEFERRED` | `NOT_TESTED` | `NOT_TESTED` | `NOT_EXPORTED` | SOURCE_ONLY |
| `AUTH-PAIRING-CREDS` | QR & pairing code registration + Noise credentials | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | SOURCE_ONLY, UNIT_TEST, src/__tests__/Utils/auth-utils.test.ts |
| `AUTH-STORAGE-CONTRACT` | Typed transactional AuthStorageAdapter & atomic file store | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, CONTRACT_TEST, tests/core/core-extensions.test.ts, tests/fault/invariants.test.ts |
| `AUTH-PROTO-POLLUTION-GUARD` | Prototype-pollution safe SignalKeyStore maps | `selective-port (F08)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | STATIC_ANALYSIS, UNIT_TEST, tests/core/upstream-patches.test.ts |
| `ID-JID-NORMALIZATION` | Canonical JID decode, normalization & user comparison | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | SOURCE_ONLY, UNIT_TEST, tests/fuzz/seeded-fuzz.test.ts |
| `ID-PN-LID-ISOLATION` | Per-session isolated IdentityResolver & bounded PN/LID cache | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, tests/core/core-extensions.test.ts, tests/fault/invariants.test.ts, src/__tests__/Signal/lid-mapping.test.ts |
| `MSG-CORE-SEND-RECV` | Core text, quote, edit, delete, reaction, forward & receipts | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | SOURCE_ONLY, UNIT_TEST, src/__tests__/Utils/process-message.test.ts, tests/messaging/builders.test.ts |
| `MSG-EVENT-BUFFER-HARDENING` | Prototype-safe event-buffer & send-timestamp preservation | `selective-port (F08)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, src/__tests__/Utils/event-buffer.test.ts, tests/core/upstream-patches.test.ts |
| `MSG-KEEP-IN-CHAT` | Keep-in-chat (pin/unpin disappearing message) relay | `selective-port (F04)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, CONTRACT_TEST, tests/messaging/builders.test.ts |
| `MSG-BROADCAST-RELAY` | Broadcast list sender-key relay option | `selective-port (F04)` | `DEFERRED` | `NOT_TESTED` | `NOT_TESTED` | `NOT_EXPORTED` | SOURCE_ONLY |
| `MSG-POLL-VOTE-HELPER` | Poll creation & encrypted poll vote helper | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, CONTRACT_TEST, tests/messaging/builders.test.ts |
| `MSG-EPHEMERAL-VIEWONCE-INTEGRITY` | Preserve view-once & ephemeral privacy semantics | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, tests/messaging/builders.test.ts |
| `RICH-NATIVE-FLOW-BUTTONS` | Native Flow quick-reply, CTA URL/copy/call, list, location, address & flow builders | `combine-complementary (F04)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, CONTRACT_TEST, BENCHMARK, tests/messaging/builders.test.ts, tests/fuzz/seeded-fuzz.test.ts |
| `RICH-CAROUSEL` | Interactive carousel message builder (extended card headers & footer audio) | `combine-complementary (F04)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, CONTRACT_TEST, BENCHMARK, tests/messaging/builders.test.ts |
| `RICH-ALBUM-CONTAINER` | Multi-media album container builder | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, CONTRACT_TEST, tests/messaging/builders.test.ts |
| `RICH-AI-RICH-RESPONSE` | AI Rich response builder (text, code, table, latex, map, grid) | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, CONTRACT_TEST, tests/messaging/builders.test.ts |
| `RICH-SEMANTIC-FALLBACK` | Pre-send caller-approved semantic fallback | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, tests/messaging/builders.test.ts, tests/fault/invariants.test.ts |
| `MED-CORE-CRYPT-STREAM` | Encrypted media stream upload/download & URL placeholder fix | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, src/__tests__/Utils/messages-media.test.ts, src/__tests__/Utils/messages-media-download.test.ts, tests/core/upstream-patches.test.ts |
| `MED-EXECFILE-REDOS-HARDENING` | Eliminate shell exec & base64 padding ReDoS in media utils | `selective-port (F08)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | STATIC_ANALYSIS, UNIT_TEST, tests/core/upstream-patches.test.ts |
| `MED-SSRF-BOUNDED-FETCH` | SSRF-safe URL validator & bounded streaming media fetcher | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, tests/media/media-safety.test.ts, tests/fault/invariants.test.ts, tests/fuzz/seeded-fuzz.test.ts |
| `MED-AUDIO-NORM-WAVEFORM` | Optional audio normalization & graceful optional peer-dep media wrappers | `combine-complementary (F04)` | `IMPLEMENTED` | `PARTIAL` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, tests/media/media-safety.test.ts |
| `MED-STICKER-PACK` | Sticker pack metadata & builder | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, CONTRACT_TEST, tests/messaging/builders.test.ts |
| `GRP-CORE-COMMUNITY` | Group & community metadata, membership & announcement operations | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, src/__tests__/Socket/groups.test.ts |
| `GRP-ROLE-PERMISSION-VALIDATOR` | Role-aware group/community permission & history-bundle helpers | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, tests/domain/protocol-domain.test.ts |
| `CH-NEWSLETTER-EXPLICIT` | Explicit caller-initiated newsletter/channel operations | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, tests/domain/protocol-domain.test.ts |
| `CH-STATUS-SCOPED-PUBLICATION` | Status publication helpers & scoped session awareness | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, tests/domain/protocol-domain.test.ts |
| `BIZ-PRIVACY-PROFILES` | Contacts, business profile/catalog, privacy settings & URL check hardening | `selective-port (F08)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | STATIC_ANALYSIS, UNIT_TEST, src/__tests__/Socket/chats.test.ts |
| `BIZ-PAYMENT-ORDER-DISPLAY` | Schema-backed order/payment display message builders (no execution) | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, CONTRACT_TEST, tests/messaging/builders.test.ts |
| `CALL-SIGNALING-SAFE` | Call signaling parser & explicit call rejection helper | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `OPT_IN_EXPERIMENTAL` | UNIT_TEST, tests/domain/protocol-domain.test.ts |
| `STR-APPSTATE-HISTORY` | App-state LTHash sync & history sync decoding | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, src/__tests__/Utils/history.test.ts, src/__tests__/Utils/app-state-sync-resilience.test.ts |
| `STR-EVENT-DEDUP` | Per-session bounded TTL event/message deduplicator | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, BENCHMARK, tests/core/core-extensions.test.ts, tests/fault/invariants.test.ts |
| `PRO-WAPROTO-CANONICAL` | Canonical WAProto schema, bindings & generator cwd fix | `upstream (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, CONTRACT_TEST, BENCHMARK, src/__tests__/proto-tojson-long.test.ts, tests/fuzz/seeded-fuzz.test.ts |
| `PRO-WABINARY-CODEC` | WABinary stanza encoder/decoder & typed IQ helpers | `combine-complementary (U01)` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, tests/domain/protocol-domain.test.ts, tests/fuzz/seeded-fuzz.test.ts |
| `DX-FEATURE-REGISTRY` | Typed FeatureRegistry, availability policy & compatibility shims | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, tests/core/core-extensions.test.ts |
| `DX-REDACTED-DIAGNOSTICS` | Typed ZoBaileysError hierarchy, secret-redacting logger & instance metrics | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | UNIT_TEST, tests/core/core-extensions.test.ts, tests/security/no-side-effects.test.ts |
| `SEC-NO-OUTBOUND-NO-AUTOFOLLOW` | Zero unsolicited outbound traffic & zero hidden account actions | `independent-implementation` | `IMPLEMENTED` | `PASSED` | `NOT_TESTED` | `DEFAULT` | STATIC_ANALYSIS, UNIT_TEST, tests/security/no-side-effects.test.ts |
| `REJ-ABUSE-WASM-VOIP` | Exclusion of unreviewed WASM VoIP, auto-follow & unbounded fetch patterns | `reject` | `REJECTED` | `EXCLUDED_VERIFIED` | `NOT_TESTED` | `NOT_EXPORTED` | STATIC_ANALYSIS |
