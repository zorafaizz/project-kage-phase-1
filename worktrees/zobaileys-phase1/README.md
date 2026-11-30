# ZoBaileys (`zobaileys` `0.0.0-dev.0`)

> **INTERNAL PHASE 0 ENGINEERING PREVIEW (`private: true`):**  
> This local library is **not** an official WhiskeySockets/Baileys release and is **not** affiliated with or endorsed by WhatsApp. Phase 0 verifies code, schemas, and behavior strictly offline against synthetic fixtures and local mock servers. Do **not** publish to npm or connect production WhatsApp sessions.

**Upstream Baseline:** `WhiskeySockets/Baileys` @ `bb0a87e0326ca8f882fe716c7ee42da362f73fc0` (`master`, 5 commits ahead of `v7.0.0-rc14`)  
**Supported Runtime:** Node.js `>=20.0.0` (verified on `v24.22.3`, npm `11.19.1`), pure ESM (`"type": "module"`).

## Local Install, Build & Verification

Always review scripts first and install with scripts disabled:

```bash
node ./engine-requirements.js
npm install --ignore-scripts
npx tsc --noEmit
npm run build
npm test
```

Additional local verification scripts:

```bash
node scripts/schema-diff.mjs          # Verify WAProto.proto AST & unknown-field behavior
node scripts/api-diff.mjs             # Compare public exports against U01 baseline
node scripts/benchmark.mjs            # Run controlled local throughput/latency benchmarks
node scripts/generate-readiness.mjs   # Regenerate docs/FEATURE_READINESS.md from features.json
npm pack --dry-run --ignore-scripts   # Inspect pack contents without running lifecycle scripts
```

## Architecture & Extensions Overview

ZoBaileys preserves 100% of upstream `makeWASocket`, `WAProto`, `WABinary`, `Signal`, and `Utils` exports while isolating audited additions in `src/Extensions/`:

- **`registry/`**: Instance-scoped `FeatureRegistry` tracking stability, protocol state, prerequisites, and explicit experimental opt-ins.
- **`diagnostics/`**: `ZoBaileysError` typed reason codes, `createRedactedLogger` (redacts auth keys, media keys, full phone JIDs, raw message text), and instance-scoped `LocalMetricsCollector`.
- **`session/`**: `LifecycleStateMachine` (bounded jittered backoff, single reconnect loop, `AbortController` shutdown), `EventDeduplicator` (bounded per-session TTL), and `AuthStorageAdapter` (`MemoryAuthAdapter`, `AtomicFileAuthAdapter` with `0o600` atomic writes, rollback transactions, optional AES-256-GCM encryption hook).
- **`identity/`**: Session-isolated `IdentityResolver` wrapping `WABinary` JID helpers with bounded PN↔LID LRU/TTL caching and explicit `unknown` semantics.
- **`messaging/`**: Pure, schema-validated builders (`buildNativeFlowButtonsMessage`, `buildCarouselMessage`, `buildAlbumMessage`, `buildAIRichResponseMessage`, `buildPollCreationMessage`, `buildEventMessage`, `buildKeepInChatMessage`, `buildStickerPackMessage`, `buildOrderDisplayMessage`) with pre-send semantic text fallback and `ERR_AMBIGUOUS_OUTCOME` no-auto-resend policy.
- **`media/`**: `validateSafeMediaUrl` (blocks loopback, RFC1918, link-local, metadata, CGNAT, ULA, DNS/redirect SSRF) and `BoundedMediaFetcher` (`maxBytes`, `timeoutMs`, `AbortSignal`, `p-queue`, guaranteed temp cleanup).
- **`protocol/`**: Typed IQ helpers, redacted `BinaryNode` inspector, group role permission validator, explicit opt-in channel/status/call signaling helpers.
- **`compatibility/`**: Typed aliases delegating 1:1 to canonical builders.

## Safe Offline Usage Example (Synthetic Fixtures Only)

```ts
import {
	AtomicFileAuthAdapter,
	buildNativeFlowButtonsMessage,
	createDefaultFeatureRegistry,
	toBaileysAuthState
} from 'zobaileys'

const registry = createDefaultFeatureRegistry()
registry.enableExperimental('RICH-NATIVE-FLOW-BUTTONS')

const envelope = buildNativeFlowButtonsMessage(
	{
		body: 'Offline synthetic preview',
		buttons: [{ type: 'reply', id: 'ok', displayText: 'Confirm' }]
	},
	{ registry, fallback: 'text' }
)

console.log('Encoded bytes:', envelope.encodedByteLength, 'Fallback:', envelope.usedFallback)
```

## Status Legend (Orthogonal Axes)

- **Implementation:** `IMPLEMENTED`, `DEFERRED`, `REJECTED`
- **Offline Verification:** `PASSED`, `PARTIAL`, `NOT_TESTED`, `FAILED`, `BLOCKED`
- **Live WhatsApp:** `NOT_TESTED` for all Phase 0 features (`LIVE_PENDING` for Phase 1)
- **Exposure:** `DEFAULT`, `OPT_IN_EXPERIMENTAL`, `NOT_EXPORTED`, `DISABLED`

## Document Index

- **Governance & Decisions:** [AGENTS.md](AGENTS.md), [UPSTREAM_PATCHES.md](patches/UPSTREAM_PATCHES.md), [ADRs](docs/adr/)
- **Architecture & Contracts:** [ARCHITECTURE.md](docs/ARCHITECTURE.md), [API_CONTRACT.md](docs/API_CONTRACT.md), [COMPATIBILITY_POLICY.md](docs/COMPATIBILITY_POLICY.md), [PROTOCOL_ARCHITECTURE.md](docs/PROTOCOL_ARCHITECTURE.md), [SCHEMA_GENERATION.md](docs/SCHEMA_GENERATION.md)
- **Security & Legal:** [THREAT_MODEL.md](docs/THREAT_MODEL.md), [THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md), [SECURITY_AUDIT.md](research/SECURITY_AUDIT.md), [LICENSE_MATRIX.md](research/LICENSE_MATRIX.md)
- **Research & Verification:** [SOURCES.md](research/SOURCES.md), [UPSTREAM_BASELINE.md](research/UPSTREAM_BASELINE.md), [FEATURE_INVENTORY.md](research/FEATURE_INVENTORY.md), [COMPARISON_MATRIX.md](research/COMPARISON_MATRIX.md), [PROTOBUF_ANALYSIS.md](research/PROTOBUF_ANALYSIS.md), [TEST_REPORT.md](research/TEST_REPORT.md), [BENCHMARKS.md](research/BENCHMARKS.md), [FINAL_REPORT.md](research/FINAL_REPORT.md)
- **Readiness & Phase 1 Handoff:** [FEATURE_READINESS.md](docs/FEATURE_READINESS.md), [KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md), [PHASE_1_KAGE_MD_HANDOFF.md](docs/PHASE_1_KAGE_MD_HANDOFF.md)

## License & Attribution

MIT License — preserves upstream `Copyright (c) 2026 Rajeh Taher/WhiskeySockets` ([LICENSE](LICENSE)). See [THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md) for runtime dependencies including `libsignal@6.0.0` (`GPL-3.0`).
