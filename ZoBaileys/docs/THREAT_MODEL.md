# ZoBaileys Threat Model (`docs/THREAT_MODEL.md`)

**Phase:** Phase 0 (Local Engineering Preview)  
**Scope:** Threat surfaces for a local WhatsApp Web protocol client library (`zobaileys`).

## 1. Assets to Protect
1. **Authentication & Signal Cryptographic State:** Noise static/ephemeral keys, Signal identity/pre-keys/session keys/sender-keys, `creds.json` / auth storage records.
2. **User & Contact Privacy:** Phone numbers (PN JIDs), LID mappings, message plaintext, media decryption keys, view-once/ephemeral message semantics.
3. **Host System & Network:** Filesystem outside designated auth/temp directories, local/internal network endpoints (SSRF), child-process execution (`ffmpeg`), event loop & memory availability.
4. **Account Standing & Caller Consent:** Ensuring no unauthorized account actions (auto-follow newsletters, auto-join groups, bulk spam, malformed crash payloads).

## 2. Threat Actors & Attack Vectors

| Threat | Vector | Mitigation in ZoBaileys |
|---|---|---|
| **Supply-chain / backdoored fork code** | Hidden `newsletterFollow`, `groupAcceptInvite`, `postinstall` scripts, `eval`/`vm.runInContext`, unreviewed WASM binaries | Static audit gate (`SECURITY_AUDIT.md`), quarantine of `F07` & `F02` WASM, `--ignore-scripts` install, zero auto-follow/join on init |
| **SSRF via remote media/link-preview URLs** | Caller or incoming metadata supplies `http://127.0.0.1`, `169.254.169.254`, private IPv4/IPv6, DNS rebinding, or redirect to internal host | `src/Extensions/media/` SSRF validator checks URL scheme, resolves DNS, blocks loopback/private/link-local/CGNAT/metadata IPs, and validates redirect targets |
| **Command injection in media helpers** | `child_process.exec` with shell interpolation on paths/args (`U01` `messages-media.ts`) | Replace shell `exec` with `execFile` (`F08` pattern) and validated file paths |
| **Resource exhaustion / DoS** | Unbounded media downloads, deeply nested JSON/interactive payloads, unbounded retry/reconnect storms, memory leaks in caches | Bounded `maxBytes`, `timeoutMs`, `AbortSignal`, bounded `p-queue` concurrency, max card/button/depth limits, bounded TTL/LRU caches, bounded exponential backoff |
| **Path traversal & corrupt auth state** | Crafted auth key IDs (`../`), partial/interleaved async file writes corrupting Signal state | Path sanitization rejecting traversal outside root dir, serialized transaction queue, atomic temp-file + rename (`0o600`), rollback on failure |
| **Credential / PII leakage in logs** | Logging `auth`, `creds`, private keys, media keys, full phone JIDs, raw message payloads | `src/Extensions/diagnostics/` secret-redacting logger wrapper redacts sensitive keys, JIDs, and tokens |
| **Cross-session data leakage** | Global mutable caches/registries mixing PN↔LID mappings or dedup state between accounts | Instance-scoped `IdentityResolver`, `EventDeduplicator`, `LifecycleStateMachine`, and `LocalMetricsCollector` with zero global session singletons |
| **Ambiguous double-send on timeout** | Automatic fallback re-sending a message in another format after network timeout when server may have accepted original | Pre-send semantic fallback only; post-send ambiguous timeouts return explicit `ERR_AMBIGUOUS_OUTCOME` without automatic duplicate transmission |
