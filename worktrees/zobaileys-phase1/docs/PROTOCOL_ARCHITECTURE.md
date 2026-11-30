# Protocol Architecture (`docs/PROTOCOL_ARCHITECTURE.md`)

## 1. Layer Separation

ZoBaileys strictly preserves upstream Baileys's protocol layering while isolating typed builders and session safety modules:

1. **Transport & Noise Framing (`src/Socket/Client/websocket.ts`, `src/Utils/noise-handler.ts`)**:
   - WebSocket binary frames over Noise `Noise_XX_25519_AESGCM_SHA256`.
   - `LifecycleStateMachine` (`src/Extensions/session/lifecycle.ts`) models connection states (`initial`, `connecting`, `authenticating`, `open`, `backoff`, `closing`, `closed`, `fatal`) cleanly without altering Noise handshake cryptography.
2. **Binary XML Stanza Layer (`src/WABinary/`)**:
   - `encodeBinaryNode` / `decodeBinaryNode` handle IQ/message/receipt/notification framing (`<iq>`, `<message>`, `<presence>`, `<receipt>`, `<call>`, `<biz>`, etc.).
   - `src/Extensions/protocol/` provides typed IQ builders, response parsers, and redacted node inspection strictly on top of `WABinary` primitives.
3. **End-to-End Signal Cryptography (`src/Signal/`, `libsignal`, `whatsapp-rust-bridge`)**:
   - Preserved unmodified from `U01` (with `F08` prototype-pollution hardening in `addTransactionCapability`).
   - Sender keys, 1:1 Signal sessions, and LID mappings remain isolated per session.
4. **Inner Protobuf Payload (`WAProto/`)**:
   - `WAProto/WAProto.proto` defines inner `proto.Message`, `HistorySync`, `SyncActionValue`, etc.
   - `protobufjs@7.5.6` **discards unknown wire fields** on `decode()` -> `encode()` (verified empirically in `scripts/schema-diff.mjs`). Message forward/edit pipelines must document this constraint.
5. **Typed Builders & Semantic Fallback (`src/Extensions/messaging/`)**:
   - Pure deterministic functions convert validated inputs into `proto.IMessage` objects and verify encode/decode round-trip against `WAProto.Message`.
   - Transport sending (`sendMessage` / `relayMessage`) remains decoupled from building.
   - Pre-send semantic fallback only occurs before transmission when requested by the caller; post-send ambiguous timeouts never auto-resend.
