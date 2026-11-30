# ZPIL Unknown-Field Preservation Workstream

- **protobufjs version:** `7.5.6`
- **Reproduced Drop:** Encoded known field 1 + unknown field 99 = **7 bytes** -> after `decode() + encode()` = **4 bytes** (`unknownFieldDropped: true`).

## Alternative Evaluation (Spec 06.2)
1. **Alternative 1 (Scoped immutable `rawBytes` / `UnknownFieldSidecar` at explicit pass-through boundaries):** Chosen for read/relay pass-through when zero mutation is needed. Enforces strict non-override invariant so unknown field IDs cannot clobber known schema IDs, bounded `maxBytes`/`maxFields`, and explicit truncation/wire validation.
2. **Alternative 2 (Replace protobufjs globally):** Rejected due to rewrite/dependency blast radius across 498 generated WAProto types.
3. **Alternative 3 (Keep protobufjs default for non-forwarding builders):** Retained for standard outbound message construction; document lossy round-trip warning whenever decoding unknown external stanzas.
