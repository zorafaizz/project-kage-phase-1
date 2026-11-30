# Protobuf & Schema Analysis (`research/PROTOBUF_ANALYSIS.md`)

**Date:** 2026-11-29  
**Machine-Readable Diff:** [schema-diff.json](file:///root/projects/whatsapp/ZoBaileys/research/schema-diff.json)  
**Tooling:** [schema-diff.mjs](file:///root/projects/whatsapp/ZoBaileys/scripts/schema-diff.mjs), [proto-inspect.mjs](file:///root/projects/whatsapp/ZoBaileys/scripts/proto-inspect.mjs)

## 1. Canonical Upstream Schema Baseline (`U01`)

| Artifact | SHA-256 | Notes |
|---|---|---|
| `WAProto/WAProto.proto` | `4bab5324186daf8de5ab592548ee80dfc753651667fa9411e0666837f90e4c8d` | 498 message types, 174 enums |
| `WAProto/index.js` | `87c18c860e17ec66ecd5e1e5d4cf95a901bc4968d3318ad9238a66e20eee1684` | Generated via `pbjs` + `fix-imports.js` (`protobufjs@7.5.6`) |
| `WAProto/index.d.ts` | `30c550766e030bb4c7a2e2eab03e91e23e6710e70a178ea31701ebcfe7d1bc30` | Generated via `pbts` |

## 2. Semantic Schema Comparison Across Candidates

| Source | `.proto` Present? | SHA-256 Match vs U01 | Summary |
|---|---|---|---|
| `F01` | Yes | **IDENTICAL** | Exact match with `U01` |
| `F04` | Yes | **IDENTICAL** | Exact match with `U01` |
| `F08` | Yes | **IDENTICAL** | Exact match with `U01` (F08 adds JS generator wrapper `GenerateStatics.js`) |
| `F06` | Yes | **DIFF** (`+5` messages, `+23` fields, `+3` enums, `0` removed/changed) | Adds `PollAddOptionMessage`, `EventInviteMessage`, `RequestLocationMessage`, `RequestLocationUpdateMessage`, `StatusLinkPreviewMetadata`, `Message.spoilerMessage` (118), `Message.pollCreationMessageV6` (119), etc. **Excluded from canonical schema** due to 404 source repo provenance gap. |
| `F02`, `F03`, `F05`, `F07` | No `.proto` source | N/A | Ship only compiled JS/TS or embedded bindings |
| `U02 #2887` | PR diff | Tag change candidate | Proposes moving `Message.pollResultSnapshotMessageV3` from tag `114` to `115`. **Deferred** pending upstream merge / live verification. |

## 3. Empirical Runtime Behavior: Unknown Fields (`protobufjs@7.5.6`)

Tested directly via `scripts/schema-diff.mjs`:
- Encoded synthetic payload containing known field `1` (`string "hi"`) + unknown field `99` (`varint 42`): **7 wire bytes**.
- After `M.decode()` followed by `M.encode().finish()`: **4 wire bytes** (`preservesUnknownFields: false`).
- **Conclusion:** `protobufjs@7.5.6` silently **discards unknown fields** on decode/re-encode. ZoBaileys must NOT claim lossless round-trip preservation of unknown fields when forwarding or mutating decoded `proto.Message` objects.

## 4. Schema Availability vs Live Protocol Readiness

Presence of a type inside `WAProto.proto` (e.g., `AIRichResponseMessage`, `AlbumMessage`, `InteractiveMessage.CarouselMessage`, `OrderMessage`, `StickerPackMessage`) establishes **`SCHEMA_ONLY`** or **`BUILDER_IMPLEMENTED` / `OFFLINE_VERIFIED`** status only — never **`LIVE_VERIFIED`**.
