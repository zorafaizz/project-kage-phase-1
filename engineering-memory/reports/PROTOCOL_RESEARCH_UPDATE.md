# Protocol Research Update (`Stage G-offline` — ZPIL)

**Repo / Commit Target:** `ZPIL/main` (`protobufjs@7.5.6`, `fast-check@3.23.2`, Vitest)  
**Canonical Schema:** `WAProto/WAProto.proto` (`498` messages, `174` enums, `2,424` fields, `sha256: 4bab5324...`)

## 1. Unknown-Field Preservation Findings & Path-by-Path Runtime Decision (`ADR-106`)
- **Empirical Verification:** `protobufjs@7.5.6` continues to silently drop unknown wire fields on `decode()` -> `encode()` (`7` bytes -> `4` bytes for known string field `1` + unknown varint field `99`).
- **Expanded Property Corpus Verified (`100` `fast-check` runs):**
  - Preserves nested messages, repeated fields (`tags`), unknown enum values (`status=99`), duplicate unknown field IDs (`unkBytesField`), and rejects `>64-bit` overlong varints, truncated payloads, invalid wire types (`3,4,6,7`), and known-field overwrite attempts (`fieldNumber: 1` rejected from sidecar).
- **Runtime Integration Decision (No Global `protobufjs` Replacement):**
  1. **Normal Outbound Builders (`buildNativeFlowButtonsMessage`, `buildPollCreationMessage`, `generateWAMessageContent`):** Keep `protobufjs@7.5.6` unchanged; these paths construct fresh messages cleanly without decoding unknown external blobs.
  2. **Signed / Signal Encrypted Payloads:** Strictly **DO NOT** strip or re-encode bytes — keep original raw ciphertext / binary payloads immutable.
  3. **Pass-Through Forwarding / Experimental Stanza Inspection:** Use ZPIL `scanRawWireFields` / `UnknownFieldSidecar` (strictly read-only or explicit scoped pass-through boundaries only). Retaining unpromoted `UnknownFieldSidecar` inside ZPIL avoids risking ecosystem regressions across 498 generated types while leaving a verified, pluggable TypeScript primitive if a live forwarding bug appears in Stage E.

## 2. Source Exclusions Maintained
Quarantined fork schemas (`F06` `+5` messages / `+23` fields due to missing upstream provenance) and unreviewed `.wasm` binaries (`F02`/`F07`) remain excluded.
