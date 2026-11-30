# Compatibility Policy (`docs/COMPATIBILITY_POLICY.md`)

## 1. Upstream Compatibility (`WhiskeySockets/Baileys@bb0a87e032`)

- **Default Export & Named Exports:** `makeWASocket`, `WASocket`, and all existing `src/Utils`, `src/Types`, `src/WABinary`, `src/WAUSync`, `src/Defaults`, and `WAProto` exports remain backward-compatible.
- **Additive Extensions:** All ZoBaileys capabilities are exported additively from `src/index.ts` under `src/Extensions/`.
- **Single Canonical Implementation:** Public convenience aliases in `src/Extensions/compatibility/` delegate directly to canonical builders/helpers.

## 2. Node.js & Module Format

- **Supported Runtime:** Node.js `>=20.0.0` (verified on `v24.22.3`).
- **Module System:** Pure ESM (`"type": "module"`, `lib/index.js` + `lib/index.d.ts`).
- **Optional Peer Dependencies:** `audio-decode`, `jimp`, `link-preview-js`, `sharp` remain strictly optional. Default package import and core builders/adapters work with zero optional peer dependencies installed.

## 3. Experimental & Live-Pending Exposure Policy

- Experimental or unverified live-WhatsApp capabilities (`OPT_IN_EXPERIMENTAL`) require explicit caller opt-in or invocation and never run implicitly on socket connection.
- Phase 0 offline tests prove deterministic local behavior and modeled transport contracts, **not** WhatsApp server acceptance or client rendering.
