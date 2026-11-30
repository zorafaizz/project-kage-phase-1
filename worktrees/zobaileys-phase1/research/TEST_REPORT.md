# Offline Test & Verification Report (`research/TEST_REPORT.md`)

**Date:** 2026-11-29  
**Machine-Readable Results:** [test-results.json](file:///root/projects/whatsapp/ZoBaileys/research/test-results.json)  
**Environment:** Linux `6.8.0-149-generic` x86_64, Node.js `v24.22.3`, npm `11.19.1`

> **Boundary Note:** All tests in Phase 0 run strictly offline using synthetic fixtures, `WAProto` schemas, local loopback HTTP/WebSocket servers, and injected spies. No live WhatsApp server or real session credentials were contacted.

## Summary Matrix

| Layer | Command | Result | Scope & Details |
|---|---|---|---|
| TypeScript check | `npx tsc --noEmit` | **PASSED** (0 errors) | Full `src/` including `src/Extensions/` |
| Package build | `npm run build` | **PASSED** (exit 0) | `tsc -P tsconfig.build.json && tsc-esm-fix` -> `lib/*.js`, `.d.ts`, maps |
| ESLint (`src/Extensions`) | `npx eslint src --ext .js,.ts` | **0 errors, 0 warnings** in `src/Extensions/` | Pre-existing upstream lint findings in untouched upstream files remain isolated |
| Jest Suite (Total) | `npm test -- --json --outputFile=research/test-results.json` | **38 / 38 suites passed, 447 / 447 tests passed** (8.95s) | 29 upstream suites (410 tests) + 9 ZoBaileys suites (37 tests) |
| Packaging check | `npm pack --dry-run --ignore-scripts` | **PASSED** (486 files, 1.1 MB packed) | Verified 0 research/test/prompt/`.env` files included |
| Schema drift check | `node scripts/schema-diff.mjs` | **PASSED** | Canonical `WAProto.proto` matches `U01` (`498` messages, `174` enums) |
| API surface diff | `node scripts/api-diff.mjs` | **PASSED** | `422` upstream exports preserved (`0` removed, `103` additive exports) |

## ZoBaileys New Offline Suites

| Suite | Layer | Tests | Key Invariants Verified |
|---|---|---:|---|
| [upstream-patches.test.ts](file:///root/projects/whatsapp/ZoBaileys/tests/core/upstream-patches.test.ts) | Unit / Regression | 7 | `F08` ReDoS & `__proto__` fixes; `#2911` `disposeTransactionStorage`; `#2922` non-101 WS abort; `#2923` `pipeline` stream drop; `#2896` send-timestamp preservation; `#2910` Boom `statusCode` reupload; `#2924` `<digest>`/`<pq_count>` encrypt notifications |
| [core-extensions.test.ts](file:///root/projects/whatsapp/ZoBaileys/tests/core/core-extensions.test.ts) | Unit / Contract | 6 | `FeatureRegistry` opt-in guard; `ZoBaileysError` + log redaction + metrics isolation; `LifecycleStateMachine` backoff/fatal-auth/shutdown; `EventDeduplicator` TTL & bounds; `MemoryAuthAdapter` & `AtomicFileAuthAdapter` (`0o600`, AES-256-GCM, path traversal, rollback); `IdentityResolver` session isolation |
| [builders.test.ts](file:///root/projects/whatsapp/ZoBaileys/tests/messaging/builders.test.ts) | Unit / Golden / Differential | 6 | NativeFlow/Carousel/Album/AIRich/Poll/Event/KeepInChat/StickerPack/Order round-trip; strict bounds & URL validation; pre-send semantic text fallback vs upstream plain text; viewOnce preservation; `ERR_AMBIGUOUS_OUTCOME` no-auto-fallback |
| [media-safety.test.ts](file:///root/projects/whatsapp/ZoBaileys/tests/media/media-safety.test.ts) | Unit / Security | 2 | SSRF IPv4/IPv6/DNS/redirect blocks; `maxBytes`, `timeoutMs`, MIME sniff, temp cleanup; absent optional peer deps |
| [protocol-domain.test.ts](file:///root/projects/whatsapp/ZoBaileys/tests/domain/protocol-domain.test.ts) | Unit | 3 | Typed IQ & redacted BinaryNode logs; group role permissions; explicit opt-in channel follow IQs; status validation; call signaling parser/reject |
| [offline-transport.test.ts](file:///root/projects/whatsapp/ZoBaileys/tests/integration/offline-transport.test.ts) | Integration (Offline) | 1 | Local `WebSocketServer` connect, correlated frame round-trip, simulated disconnect recovery, graceful shutdown |
| [invariants.test.ts](file:///root/projects/whatsapp/ZoBaileys/tests/fault/invariants.test.ts) | Fault Injection | 7 | All Section 9.2 invariants including mid-commit simulated crash rollback & concurrent reconnect loop collapse (caught real shutdown-waiter hang bug during W6!) |
| [seeded-fuzz.test.ts](file:///root/projects/whatsapp/ZoBaileys/tests/fuzz/seeded-fuzz.test.ts) | Seeded Fuzzing | 3 | Deterministic seeded fuzzing (`0x5A0BA11E`) over `proto.Message.decode`, `decodeBinaryNode`, `jidDecode`, `validateSafeMediaUrl`, `buildNativeFlowButtonsMessage` |
| [no-side-effects.test.ts](file:///root/projects/whatsapp/ZoBaileys/tests/security/no-side-effects.test.ts) | Security | 2 | Zero unsolicited `fetch`/`http`/`https`/`net` traffic on import/init/build; zero secret/phone/key leakage in default logs |
