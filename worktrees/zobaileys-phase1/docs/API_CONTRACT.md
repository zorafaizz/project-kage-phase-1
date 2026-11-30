# Public API Contract & Diff (`docs/API_CONTRACT.md`)

**Generated Evidence:** [api-diff.json](file:///root/projects/whatsapp/ZoBaileys/research/api-diff.json) via `node scripts/api-diff.mjs`  
**Upstream Baseline:** `WhiskeySockets/Baileys@bb0a87e0326ca8f882fe716c7ee42da362f73fc0`

## 1. Export Compatibility Summary

- **Upstream Baseline Exports (`U01`):** `422` TypeScript declaration exports
- **ZoBaileys Exports (`0.0.0-dev.0`):** `525` TypeScript declaration exports (`315` runtime value keys)
- **Removed Upstream Exports:** **`0`** (100% additive over `U01`)
- **Added ZoBaileys Exports:** **`103`** types, classes, constants, and canonical functions

## 2. Preserved Upstream Surface

`makeWASocket`, `WASocket`, `proto` (`WAProto/index.js`), `src/Utils/*`, `src/Types/*`, `src/Defaults/*`, `src/WABinary/*`, `src/WAM/*`, and `src/WAUSync/*` remain exported with their exact upstream signatures.

## 3. Additive ZoBaileys Surface (`src/Extensions/`)

| Module | Canonical Exports |
|---|---|
| `registry` | `FeatureRegistry`, `createDefaultFeatureRegistry`, `DEFAULT_FEATURE_DESCRIPTORS`, `FeatureDescriptor`, `FeatureStability`, `FeatureProtocolState` |
| `diagnostics` | `ZoBaileysError`, `ZoBaileysReasonCode`, `redactSensitiveData`, `redactJidForLog`, `createRedactedLogger`, `LocalMetricsCollector` |
| `session` | `LifecycleStateMachine`, `DEFAULT_BACKOFF_CONFIG`, `EventDeduplicator`, `MemoryAuthAdapter`, `AtomicFileAuthAdapter`, `createAes256GcmStorageHook`, `toBaileysAuthState` |
| `identity` | `IdentityResolver`, `normalizeIdentityJid` |
| `messaging` | `BUILDER_LIMITS`, `buildNativeFlowButtonsMessage`, `buildNativeFlowBizNode`, `buildCarouselMessage`, `buildAlbumMessage`, `buildAIRichResponseMessage`, `buildPollCreationMessage`, `buildEventMessage`, `buildKeepInChatMessage`, `buildStickerPackMessage`, `buildOrderDisplayMessage`, `verifyProtoMessageRoundTrip`, `classifyAmbiguousSendOutcome` |
| `media` | `validateSafeMediaUrl`, `isPrivateOrReservedIp`, `BoundedMediaFetcher`, `sniffMagicMime`, `detectOptionalMediaCapabilities` |
| `protocol` | `buildTypedIq`, `parseIqResult`, `redactBinaryNodeForLog`, `checkCapabilitySupport`, `getParticipantRole`, `canPerformGroupAction`, `assertGroupRolePermission`, `parseChannelReference`, `buildExplicitNewsletterSubscriptionIq`, `validateStatusPublication`, `parseCallSignalingNode`, `buildExplicitRejectCallNode` |
| `compatibility` | `buildInteractiveButtons`, `buildSingleSelectList`, `buildInteractiveCarousel`, `buildRichResponse` (1:1 aliases) |
