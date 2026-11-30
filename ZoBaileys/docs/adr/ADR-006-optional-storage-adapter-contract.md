# ADR-006: Optional Transactional Storage Adapter Contract

**Status:** Accepted  
**Date:** 2026-11-29

## Context
Adding SQLite/Redis/PostgreSQL drivers as mandatory dependencies bloats install footprint and introduces native build/audit surface, while naive JSON writes risk partial corruption.

## Decision
1. Define a minimal typed `AuthStorageAdapter` contract supporting `beginTransaction()` / `commit()` / `rollback()`, schema versioning, and optional caller-supplied AES-256-GCM encryption hooks.
2. Ship zero-dependency built-in `MemoryAuthAdapter` and `AtomicFileAuthAdapter` (temp file + `fsync` + atomic rename, `0o600` mode, strict path-traversal rejection).
3. Treat SQL/Redis/SQLite backends strictly as optional external implementations tested against the reusable storage contract suite.
