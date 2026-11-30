# ZoBaileys Architecture (`docs/ARCHITECTURE.md`)

## 1. Design Principles

1. **Thin Audited Core Over Upstream (`U01`)**: Preserve `src/Socket/`, `src/Signal/`, `src/Utils/`, `src/WABinary/`, `src/WAUSync/`, `src/Defaults/`, and `WAProto/` to minimize upstream merge conflicts and preserve Noise/Signal integrity.
2. **Isolated Extension Modules (`src/Extensions/`)**:
   - `registry/`: `FeatureRegistry`, capability descriptors, availability states, opt-in experimental guard.
   - `diagnostics/`: `ZoBaileysError` typed reason codes, secret-redacting logger, instance-scoped `LocalMetricsCollector`.
   - `session/`: `LifecycleStateMachine` (bounded jittered backoff, serialized transitions, `AbortController`), `EventDeduplicator` (bounded per-session TTL), `AuthStorageAdapter` (`MemoryAuthAdapter`, `AtomicFileAuthAdapter` with `0o600` atomic writes, rollback transactions, optional AES-256-GCM caller encryption).
   - `identity/`: Per-session `IdentityResolver` wrapping `WABinary` JID helpers with bounded PN↔LID cache and explicit `unknown` missing-data behavior.
   - `messaging/`: Pure deterministic builders (`NativeFlow`, `Carousel`, `Album`, `AIRichResponse`, `Poll`, `Event`, `Order/Payment display`) + pre-send semantic text fallback.
   - `media/`: SSRF URL/DNS/IP/redirect validator, bounded streaming fetcher (`maxBytes`, `timeoutMs`, `AbortSignal`, `p-queue`), guaranteed temp cleanup, optional-peer-safe helpers.
   - `protocol/`: Typed IQ stanza builders/parsers, redacted node inspection, group/channel/status/call signaling helpers.
   - `compatibility/`: Typed aliases delegating 1:1 to canonical ZoBaileys implementations.
3. **Zero Global Mutable Session State**: Every stateful helper (`FeatureRegistry`, `IdentityResolver`, `EventDeduplicator`, `LifecycleStateMachine`, `LocalMetricsCollector`) is instantiable per socket/session so multi-account consumers remain strictly isolated.
4. **Zero Import/Init Side Effects**: Importing `zobaileys` or constructing registries/builders performs zero network requests, zero hidden channel follows (`newsletterFollow`), zero group joins, and zero telemetry.
