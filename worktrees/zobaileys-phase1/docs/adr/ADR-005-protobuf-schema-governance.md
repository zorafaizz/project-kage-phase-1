# ADR-005: Protobuf Schema Governance and Unknown-Field Honesty

**Status:** Accepted  
**Date:** 2026-11-29

## Context
`F06` adds 5 unprovenanced messages and 23 fields; `U02 #2887` proposes retagging `pollResultSnapshotMessageV3` (`114 -> 115`); empirical testing proved `protobufjs@7.5.6` discards unknown wire fields on `decode()` -> `encode()`.

## Decision
1. Keep canonical `U01` `WAProto/WAProto.proto` unchanged except fixing `WAProto/GenerateStatics.sh` working-directory execution (`U02 #2937` class).
2. Exclude `F06`'s unprovenanced schema additions and defer `U02 #2887` until upstream verification.
3. Enforce schema drift verification via `scripts/schema-diff.mjs` and explicitly document unknown-field loss in `docs/PROTOCOL_ARCHITECTURE.md` and `docs/KNOWN_LIMITATIONS.md`.
