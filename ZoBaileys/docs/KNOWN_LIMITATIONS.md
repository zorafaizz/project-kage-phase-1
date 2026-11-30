# Known Limitations & Deferred Scope (`docs/KNOWN_LIMITATIONS.md`)

1. **No Live WhatsApp Verification in Phase 0 (`LIVE_PENDING`):**
   All 42 tracked capabilities are `live_status: NOT_TESTED`. Offline tests validate schema round-trips, input bounds, storage durability, SSRF defenses, and local fake WebSocket behavior — **not** live WhatsApp server acceptance or mobile client UI rendering.
2. **`protobufjs@7.5.6` Unknown-Field Discarding:**
   Empirical testing in `scripts/schema-diff.mjs` confirmed `protobufjs` drops unknown wire tags when decoding and re-encoding `WAProto.Message` (`7` input bytes -> `4` re-encoded bytes). Forwarding or mutating decoded messages containing newer server fields will strip unrecognized tags.
3. **Optional Peer Dependencies & Audio Normalization:**
   `MED-AUDIO-NORM-WAVEFORM` is marked `PARTIAL` offline because `sharp`, `jimp`, `audio-decode`, and `ffmpeg` are optional environment dependencies. Core imports and builders function cleanly without them.
4. **Deferred Features (`2 / 42`):**
   - `TRN-OFFLINE-CATCHUP-LOOP` (`U02 #2926`): Deferred pending live stanza catch-up validation in Phase 1.
   - `MSG-BROADCAST-RELAY` (`F04` `broadcastJidList`): Deferred from core `messages-send.ts` mutation until Phase 1 live broadcast validation.
5. **Excluded Capabilities (`1 / 42` + Restricted Register):**
   - VoIP media / `whatsapp.wasm` engines (`F02`, `F07`) are rejected/quarantined due to unreviewed binary blobs and `eval`/`vm.runInContext` loaders.
   - Hidden newsletter auto-follow (`F07`), spoofed bot verification proofs (`F03`), unbounded `fetchBuffer` (`F01`), and unprovenanced `WAProto` tags (`F06`) are excluded.
6. **Transitive License & Audit Notes:**
   - Upstream runtime dependency `libsignal@6.0.0` is `GPL-3.0`.
   - `npm audit` shows `0` core runtime vulnerabilities and `27` advisories confined to `devDependencies` (`jest`, `release-it`, `typedoc`) and optional peer `link-preview-js <=4.0.3` (SSRF). Never invoke `link-preview-js` on untrusted URLs without `validateSafeMediaUrl`.
7. **Pre-Existing Upstream Lint Findings:**
   Running `npx eslint src --ext .js,.ts` on upstream files emits pre-existing upstream warnings/errors (mostly `no-explicit-any` in upstream tests/socket files). All `src/Extensions/**/*.ts` code added by ZoBaileys has **0 errors and 0 warnings**.
