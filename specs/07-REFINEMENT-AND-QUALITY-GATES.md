# 07 — Intelligent diagnosis, method selection, performance and promotion

## 7.1 Evidence-driven engineering loop

For each failure or research candidate, create a hypothesis ID with exact feature, build, context, symptom, evidence, alternative causes, proposed minimal experiment, expected distinguishing result, permitted mode, budget and stop condition. Do not mutate code randomly until a test passes. Reproduce locally where possible. Isolate change in a new local branch/worktree; attach test that fails before fix and passes after fix where meaningful. Review compatibility/security impact and benchmark only if relevant. If live evidence is unavailable, preserve that limitation. A failed or denied operation is not an invitation to send variants or circumvent restrictions.

Root-cause taxonomy: invalid input, library builder/codec defect, API mismatch, mock mismatch, transport/network, session/identity, account/client capability, server restriction, protocol evolution, recipient/rendering, timing/ambiguous outcome, infrastructure, unknown. Use evidence and confidence, not just error-string matching. Record competing hypotheses and disconfirming evidence. Restriction/auth denial immediately blocks live scope pending owner review; no retries or account rotation. A transient network failure may allow a bounded reconnect under policy, but not replay of a non-idempotent message. If no sufficient evidence, mark INCONCLUSIVE. Cap experiments per hypothesis in approved plan, stop on repeated identical result or exhausted budget; do not let an autonomous loop run unbounded.

## 7.2 Implementation tournament 2.0

Retain the original Phase 0 decision history. For a legitimate duplicate method or candidate replacement, first check hard gates: provenance/license, no forbidden behavior, credential isolation, correctness-critical invariants, compatibility, bounds, tests. Any failure disqualifies candidate regardless of score. Compare same feature, fixtures, workload and execution environment. Prefer simple vetted code where performance and correctness are equivalent. Do not copy GPL/AGPL or provenance-blocked code into a declared MIT project without a reviewed compatible licensing decision; do not conceal derivation. Independent design must be genuinely independent and documented.

| Criterion | Proposed weight |
|---|---:|
| Protocol/API correctness | 25% |
| Empirical compatibility | 20% |
| Reliability | 15% |
| Security | 15% |
| Performance | 10% |
| Maintainability | 10% |
| Public API ergonomics | 5% |

Rate 0–5 with cited measurements/fixtures, record unmeasured as UNKNOWN not zero or five. Compute weighted score only if comparable required evidence exists; otherwise a provisional ranking with missing dimensions clearly shown. Do not promote as stable based on a partial score. Record selected approach, rejected alternatives, tradeoffs, source provenance, tests, support contexts, and reviewer. Keep Phase 0 weights for historical comparisons; this is a new versioned rubric.

Method registry should be typed and explicit: feature ID, implementation ID, supported contexts, exposure, dependencies, verification record, stable/experimental classification, safe selection policy. Runtime selection may choose an already verified supported method (e.g. bounded buffer vs streaming by size). No fallback to denied operations, no arbitrary raw payloads, no fake metadata, no automatic account switching. Fallback to a simpler representation only before dispatch and with caller policy/consent; do not send a second message after uncertain acknowledgement. Experimental methods disabled by default. Avoid parallel implementations unless a documented measured benefit justifies maintenance cost.

## 7.3 Performance engineering

Reproduce reported Phase 0 benchmarks with exact Node/toolchain, CPU allocation, OS, fixture and method. Compare pinned upstream, frozen ZoBaileys, candidate using same environment, warmed-up workloads, repeated samples, documented sample sizes and variability. Collect cold import, startup, builder/codec throughput, p50/p95 durations, CPU, RSS/heap, GC/event-loop delay, queue pressure, long-running resource cleanup, artifact size, and storage throughput where relevant. Use local mock/synthetic workloads only for stress tests. Do not compare live WhatsApp network latency as if it isolates algorithm speed. No global resource-intensive tests while unrelated VPS services are at risk; inspect resources, enforce limits, stop on pressure.

Before benchmarking, define budgets and regression triggers (proposed default: investigate reproducible >10% latency or memory regressions relative to same environment, not a hard universal limit; correctness/security outrank speed). Record baselines and rationale, not post-hoc thresholds. Optimize only measured bottlenecks: streaming, bounded caches, reduced serialization, batch transactions, backpressure, lazy loading. Inspect upstream native bridge before adding Rust/WASM. A native implementation must pass ABI/platform, dependency, provenance, security, fallback, differential and benchmark gates. No rewrite for prestige. Preserve Node-only fallback where appropriate. Record benchmark limitations and reproducibility commands.

## 7.4 Promotion, immutable builds and rollback

Keep Phase 0 baseline unchanged; create local phase1 development branch and experiment worktrees, exact naming recorded. Each candidate build has full SHA, lockfile digest, pack digest, schema hash, toolchain, test/evidence references. Stage immutable build; only designated worker loads it after gate. Stable worker continues using last approved build. First stable label means offline stable until live evidence exists; never imply production readiness. Candidate changes can invalidate selected feature evidence; update dependency mapping. No automatic promotion based on an AI summary.

Required quality gates:

- G0 source/license/supply-chain review, dependency vulnerabilities and reachable risks.
- G1 build/typecheck/lint and API signature/behavior compatibility; package artifact validation.
- G2 offline feature tests, property/fuzz fixtures, security and regression tests.
- G3 mock integration and fault tests, isolation, policy/kill switch, resource limits.
- G4 conditional owner authorization, scoped approved live plan, verified runtime identity and permitted service interaction. No live if missing.
- G5 evidence of applicable live dimensions (server, delivery, official client) for any live-supported claim, otherwise explicit unknown/blocked.
- G6 comparative performance/stability evidence and absence of unexplained critical regressions.
- G7 reviewed release decision, known limitations, rollback runbook, versioned docs and local checkpoint.

A local offline candidate may be accepted with G4/G5 blocked, labeled OFFLINE_READY only. A live-verified release candidate requires the relevant live dimensions and no blocking safety issues, not universal feature coverage. No version promotion automatically enables experimental methods. Suggested local version sequence `0.0.0-dev.1` etc after verified changes; choose and document actual version, keep `private: true`, no npm publish. Roll back code by switching to an audited immutable artifact after stopping worker; never restore stale Signal keys or duplicate live sessions. For incompatible session schema, stop and require reviewed forward migration or owner re-pairing. Backup/rollback policy is for code and non-cryptographic metadata unless specifically proven safe. Preserve audit history.
