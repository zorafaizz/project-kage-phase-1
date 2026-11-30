# ADR-002: License Compatibility and Source Provenance Policy

**Status:** Accepted  
**Date:** 2026-11-29

## Context
Candidate forks exhibit mixed licenses and provenance quality: `F01` (`GPL-3.0`), `F02` (`GPL-3.0-or-later`), `F05` (`AGPL-3.0-only`), `F06` (`404` GitHub repo), `F07` (quarantined hidden auto-follow + WASM), `F03` (MIT compiled JS only), `F04` & `F08` (MIT TypeScript forks).

## Decision
1. Preserve upstream MIT license (`Copyright (c) 2026 Rajeh Taher/WhiskeySockets`).
2. Allow direct selective code ports ONLY from `U01`, reviewed `U02` PRs, `F04`, and `F08`, with explicit provenance in `patches/UPSTREAM_PATCHES.md`.
3. Disqualify `F01`, `F02`, `F05`, `F06`, and `F07` from direct code copying; use clean-room independent TypeScript implementations backed by `U01` `WAProto.proto` and public specs where appropriate.
4. Document inherited runtime dependency `libsignal@6.0.0` (`GPL-3.0`) explicitly in `docs/THIRD_PARTY_NOTICES.md`.
