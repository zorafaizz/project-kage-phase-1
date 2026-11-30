# ADR-003: Feature Registry, Experimental Opt-In, and Semantic Fallback Policy

**Status:** Accepted  
**Date:** 2026-11-29

## Context
Protobuf schema presence does not prove WhatsApp server acceptance or client rendering, and blind auto-retry fallback after transport timeouts causes duplicate message delivery.

## Decision
1. All ZoBaileys extensions register in an instance-scoped `FeatureRegistry` declaring stability (`stable-offline | experimental | disabled`), protocol state (`SCHEMA_ONLY | BUILDER_IMPLEMENTED | OFFLINE_VERIFIED | LIVE_PENDING`), and risk.
2. Experimental capabilities require explicit caller opt-in or invocation and never execute implicitly on init/connect.
3. Semantic fallback (e.g., converting rich/interactive payloads to plain text) executes **only before transmission** when explicitly configured by the caller and returns `{ payload, usedFallback, fallbackReason, featureId }`. Ambiguous post-send timeouts return `ERR_AMBIGUOUS_OUTCOME` without duplicate fallback sending.
