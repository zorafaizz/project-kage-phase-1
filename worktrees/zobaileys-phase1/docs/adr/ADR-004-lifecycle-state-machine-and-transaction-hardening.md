# ADR-004: Connection Lifecycle State Machine and Transaction Hardening

**Status:** Accepted  
**Date:** 2026-11-29

## Context
Concurrent reconnect loops, hung WebSocket upgrades, prototype-pollutable transaction maps, and unreleased transaction storage cause session corruption and resource leaks.

## Decision
1. Implement a standalone, instance-scoped `LifecycleStateMachine` (`initial | connecting | authenticating | open | backoff | closing | closed | fatal`) with serialized transitions, single active reconnect timer, bounded exponential backoff + jitter, and `AbortController` shutdown.
2. Port `F08`'s `Object.create(null)` prototype-pollution guards in `auth-utils.ts` and `event-buffer.ts`.
3. Port audited `U02` fixes for non-101 WS upgrade abort (`#2922`) and transaction cleanup (`#2911` / `#2722` class) after inspecting exact diffs.
