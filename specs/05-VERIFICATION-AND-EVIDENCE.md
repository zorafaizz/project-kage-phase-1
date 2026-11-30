# 05 — Test strategy, feature registry, evidence and official-client review

## 5.1 Layers and proof model

Use layered testing, from cheapest and safest to most realistic. Offline unit/property tests, golden wire fixtures, API contract tests, differential tests, mock transport, integration/fault injection, then conditional permitted live checks. Verify whether an upstream mock-server/Bartender implementation is actually accessible, licensed and safe before reuse; do not assume availability. Otherwise create a minimal local fake transport/server with only documented necessary behavior. A mock can prove expected local behavior, not server acceptance. All fuzzing, malformed-input testing, load/stress, denial-of-service cases, and network faults use local synthetic fixtures only; no live stress or speculative probes.

Verification stages are separate evidence dimensions (not a universal linear ladder): L0 discovered, L1 implemented, L2 unit verified, L3 wire verified, L4 integration/mock verified, L5 server accepted, L6 recipient delivery verified, L7 official-client behavior verified, L8 repeatable stability within defined test profile. Use N/A when a dimension is irrelevant; do not require rendering for internal algorithms. Acknowledgment is not delivery, delivery is not rendering, rendering is not interaction, and passing an exclusion test is not feature support. Do not promote a feature solely from one high-level observation if prerequisites remain untested. Record partial, failed, blocked, inconclusive, not tested and not applicable separately. Baseline all 42 IDs against actual registry; expand only with distinct, evidenced capabilities. Keep rejected entries visible in a separate exclusion summary.

### Minimum machine-readable feature record

```yaml
id: MSG-EXAMPLE
name: Example capability
family: messaging
implementation: implemented # or deferred/rejected
exposure: opt_in_experimental # default/not_exported
sourceRefs: []
applicableDimensions: [unit, wire, mock, server, delivery, rendering, interaction]
verification:
  unit: NOT_TESTED
  wire: NOT_TESTED
  mock: NOT_TESTED
  server: NOT_TESTED
  delivery: NOT_TESTED
  rendering: NOT_TESTED
  interaction: NOT_TESTED
  stability: NOT_TESTED
liveStatus: NOT_TESTED
supportContexts: []
knownLimitations: []
evidenceRefs: []
```

Do not collapse statuses across differing engine revisions, account capability, recipient app, group context or platform. A live test is valid only for its scoped context. Keep history append-only; derive current views by explicit revision/profile. Mark stale evidence after relevant changes, not automatically invalidate unrelated features; maintain dependency map from feature ID to source symbols, schema and test IDs.

## 5.2 Test suites (derive actual methods from code)

| Domain | Offline/mock coverage and conditional live acceptance |
|---|---|
| Authentication / lifecycle | start/stop, cancellation, single session lock, reconnect budgets, authorized link/unlink only; no automatic logout or credential replay |
| Text and message metadata | text, quotes, mentions, edit/delete/reaction where supported; exact message ID correlation and recipient evidence |
| Interactive and rich | Native Flow, carousel, list/buttons, albums, rich structures, response handling; validate actual fields, render and interaction separately; no fake verification metadata |
| Media | image, audio, video, document, sticker/sticker pack, waveform where supported; fixture digest, MIME, size, stream cleanup, received content and rendering |
| Identity | PN/LID/JID namespaces, own linked device, mapping isolation, unknown identity handling; no arbitrary account enumeration |
| Group / community | synthetic role/permission tests; live only approved owner-created test group or community, explicit approval for state changes, no external members |
| Newsletter / business | offline contract tests and permitted read-only checks where applicable; no hidden follows, automated external joins, unsolicited commerce or arbitrary scraping |
| Sync / presence | app state and history consistency, patches, contact/event ordering, typing/read events when permitted and scoped |
| Transport / reliability | mock reconnect, packet drop, duplication, timeout, backpressure, stale event, aborted shutdown, recovery, non-idempotent ambiguity |
| Protocol / crypto integration | schema codec, unknown field handling, test keys, verified library integration, no new crypto algorithms or live malformed payloads |
| Security | SSRF, plugin trust, path safety, ACLs, data redaction, policy, input limits, dependency execution paths |
| Performance | local controlled CPU/RSS/heap, latency, queues, event loop delay, steady-state resource growth, artifact size |
| Calling | existing supported event contracts; offline signaling fixtures first; no untrusted WASM/eval, no full live VoIP claim without separate approved scope |

Every implemented feature needs explicit test mapping, at least a positive case and relevant negative/edge cases. Use deterministic seeds; repeat failure reproduction. No percentage target as substitute for meaningful assertions. Add test cases for malformed input and sensitive paths offline, then mutation/fault testing where warranted. Phase 0's 37 new tests are a starting point, not evidence of exhaustive coverage of 29 changed features. Reconcile the partial audio waveform case and two deferred IDs; no pressure to implement unsupported or excluded capabilities.

## 5.3 Scenario manifest and runner

```yaml
schemaVersion: 1
id: MSG-TEXT-001
revision: 1
featureId: MSG-TEXT # resolve to real registry ID
modes: [offline, mock] # live added only after approval and authorization
senderRole: candidate
recipientRole: stable
fixtureId: text-basic-v1
preconditions: [worker_ready, target_allowlisted]
steps: [validate, dispatch, await_correlated_event, assert, cleanup]
assertions: [exact_normalized_payload, no_duplicate_dispatch]
timeoutMs: 5000 # illustrative local fixture default, tune to actual test
maxDispatches: 1
requiresManualReview: false
cleanup: none
```

Use versioned fixture templates and generated synthetic text, not arbitrary messages supplied by AGY. Live manifests must specify exact role/target alias, direction, operation budget, no unexpected participants, failure stop conditions, required manual review, and approved cleanup. Do not assume live permissions from an offline scenario. A test runner validates preconditions and actual loaded artifact, captures sanitized correlation events, classifies outcomes with causal evidence, and never retries an unknown send automatically. Timeout may mean inconclusive, not failure of protocol. Cleanup is bounded and explicitly authorized; never delete unrelated messages or groups. For event tests, distinguish observed ordering from expected ordering; use monotonic time for elapsed metrics.

## 5.4 Four-account comparison methodology

Default sequence: local mock parity -> WA-01 candidate versus WA-02 stable -> WA-03 pinned upstream comparison -> WA-04 official app manual rendering. Only approved permitted paths. Compare equivalent fixture, intended operation, target type, build and recipient capability. Record OS/app/version, account role, linked device context, server time where available, network and test window. Avoid comparing different account capabilities as if identical. Use controlled, approved role crossover with fresh isolated sessions if necessary; stop previous worker first, preserve state safely, and document confounders. Do not reuse or clone active session across engines. Use no account rotation for limit evasion. A single observed difference is a hypothesis, not causation; reproduce via offline fixture and review candidate-specific differences before changing code.

Test delivery correlation via known message ID and authorized receiver event, not timing alone. Server ACK, own echo, delivery, read and recipient interaction have distinct observations. WA-04 operator receives a manual-review ticket describing synthetic fixture and expected behavior (not asking for secret or broad screen access). Operator records actual render, interaction result, client platform/version, pass/fail/inconclusive and optional sanitized screenshot. Do not capture unrelated conversations or credentials. Require explicit human confirmation; no automatic marking from sending success. Optional authorized official-client instrumentation can be considered later, not required, no injection or access bypass.

## 5.5 Evidence data model

Use versioned SQLite schema (WAL for local disk with appropriate durability, foreign keys, migrations), tables for builds, accounts_aliases, features, scenarios, runs, steps, assertions, evidence, capability_contexts, manual_reviews, hypotheses, decisions, benchmarks, approvals_audit and stop_events. Keep private account mapping separate; no raw phone or credentials in engineering DB. Use random stable identifiers, UTC timestamps, monotonic durations, checksums, schema version, source/commit reference, mode, run/case/fixture, result, reason and evidence references. Store only allowlisted sanitized structured fields. Never log decrypted real user messages, private keys, QR, pairing tokens, raw auth, cookies or raw packets containing secrets. Raw bytes needed for research should be synthetic by default; any authorized real capture requires explicit minimization, separate restricted custody and retention, no AI context. Do not export private evidence to dashboard or model.

Evidence collector enforces size limits, sanitizes recursively, treats incoming strings as data, and rejects forbidden fields. Redaction tests use seeded fake credentials and adversarial nested data. Hash synthetic fixture/artifact bytes for integrity; avoid hashing low-entropy phone numbers as anonymization. Record evidence quality: direct, inferred, manual, unavailable; no invented result. Proposed retention: sanitized run summaries 90 days, detailed sanitized traces 7 days, manual screenshots only when needed and owner approves; configurable and documented, secrets never retained. Implement safe purge scoped to evidence, not session storage. Provide offline export JSON/Markdown and a reproducible report for each case. Evidence must be traceable to actual test runner output and exact build.
