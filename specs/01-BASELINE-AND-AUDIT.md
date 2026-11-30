# 01 — Phase 0 baseline, reconciliation and readiness audit

## 1.1 Reported input (not independently verified)

The owner supplied the following Phase 0 handoff. Verify on the VPS before acting; a mismatch is a finding, not permission to overwrite work.

| Item | Reported value |
|---|---|
| Project | `/root/projects/whatsapp/ZoBaileys` |
| Research snapshots | `/root/projects/whatsapp/zobaileys-research/sources/` |
| Baseline upstream | WhiskeySockets/Baileys master `bb0a87e0326ca8f882fe716c7ee42da362f73fc0` |
| Local baseline | `main` / `fef7fa6` (resolve full SHA), clean working tree |
| Checkpoints | W0 `b334086`, W1 `7ac8523`, W2 `775f344`, W3 `e282f44`, W4 `c39c23f`, W5 `1983e5b`, W6 `8d5aacc`, W7 `fef7fa6` |
| Package | `zobaileys@0.0.0-dev.0`, private, ESM, declared MIT |
| Registry | 42 unique capabilities / 14 domains; 39 implemented, 2 deferred, 1 rejected |
| Exposure | 26 default, 14 opt-in experimental, 2 not exported (reconcile with implementation status) |
| Offline | 39 passed including an exclusion test, 1 partial, 2 not tested, 0 failed per report |
| Live | All 42 `NOT_TESTED` as reported; no live pairing or message |
| Schema | 498 messages, 174 enums, canonical WAProto unchanged from U01; verify counting method and full hash |
| API | 422 upstream exports intact, 103 additions, 525 total (reported TS export count) |
| Tests | 38 suites / 447 tests, 29 upstream suites / 410 tests, 9 new suites / 37 tests |
| Runtime | Node v24.22.3 in benchmark environment; Linux 6.8.0-149-generic x64, 4 CPU |
| Benchmarks | Import median 192.75 ms, p95 223.23 ms; Native Flow builder 94,680 ops/s; deduplicator 1,620,377 ops/s (reported, not comparative) |
| Pack | 486 files, ~1 MB packed / 8.7 MB unpacked; private only |

Read the existing README, AGENTS.md, `research/features.json`, `research/FINAL_REPORT.md`, `research/SECURITY_AUDIT.md`, `research/LICENSE_MATRIX.md`, `research/PROTOBUF_ANALYSIS.md`, `research/TEST_REPORT.md`, `research/BENCHMARKS.md`, `docs/PHASE_1_KAGE_MD_HANDOFF.md`, `docs/FEATURE_READINESS.md`, `docs/KNOWN_LIMITATIONS.md`, `docs/THIRD_PARTY_NOTICES.md`, `patches/UPSTREAM_PATCHES.md`, existing ADRs and test/config files. Discover actual paths if they differ. Do not infer file contents from their names.

Reported deferred: `TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY`. Reported partial: `MED-AUDIO-NORM-WAVEFORM`. Reported rejected: `REJ-ABUSE-WASM-VOIP`. Preserve rejected scope; no implementation of excluded abuse mechanisms. Broadcast relay is not a priority and must not become a bulk unsolicited messaging feature. Review legitimate deferred work offline only until specifically approved.

Reported source dispositions: U01/U02, F04 RikPrmna, F08 WPPConnect cleared for selected compatible reuse; F01 raoltech GPL-3.0, F02 JAPofc GPL-3.0-or-later with unsafe dynamic execution paths, F03 itsliaaa provenance/compiled-only and fake proofs finding, F05 AunuCore AGPL-3.0, F06 cielstave source provenance issue, F07 Elyra quarantined for hidden auto-follow and dynamic execution. U03 extractor statically audited only. These are prior audit findings, not new independent conclusions. Preserve provenance and verify exact revisions before any new reuse. Do not execute quarantined code or restore rejected features.

## 1.2 Freeze and revalidate

1. Check Git status, full SHA, existing branches/tags and ownership. Record baseline in an immutable manifest (`commit`, lockfile digest, schema digest, pack digest, toolchain, timestamp). Create a new local tag or equivalent immutable ref if absent; no force overwrite. If the repo has changed, record and preserve changes; resolve a new worktree from the confirmed Phase 0 commit or ask only if ownership of changes is unclear.
2. Re-run available build, typecheck, lint, tests, schema/API diff, and pack dry-run using audited scripts and exact lockfile. Inspect scripts before execution; do not auto-run lifecycle hooks. Capture exit code and sanitized outputs. Do not install or update global packages without approval.
3. Reconcile all 42 stable IDs in the feature registry. Preserve history. Distinguish implemented, deferred, rejected; exposure; offline verification; live verification; client rendering; exclusion test. Explicitly explain why 40 exported/default-or-experimental entries were reported against 39 implemented and why the passed count includes an excluded capability. Do not simply adjust totals to fit.
4. Check behavioral API compatibility, not just export names: declaration signatures, overloads, async behavior, event semantics, defaults and error contracts. Compare installed tarball imports, not only TypeScript AST names. Maintain additive compatibility unless an ADR documents a necessary fix.
5. Audit the 27 reported advisories, distinguishing dev/optional/runtime, actual installed version and reachable call paths. Pay attention to `link-preview-js <=4.0.3` as reported; disable unsafe optional paths until independently validated. URL validation alone is not proof against rebinding or unsafe internal fetches. Review GPL obligations of upstream `libsignal@6.0.0` and declared MIT packaging; record uncertainty, do not assume private use resolves distribution questions. No publication regardless.
6. Verify `AtomicFileAuthAdapter` transaction semantics with multi-file crash tests; atomic rename of one file is not a multi-file transaction. Test exclusive locks, permissions, corruption detection, failed fsync/rename, partial commits, encryption key management, path/symlink safety and recovery without stale-key replay. Do not restore old cryptographic snapshots after traffic without an explicitly reviewed protocol-safe recovery process.
7. Verify `BoundedMediaFetcher` under local synthetic network fixtures: IPv4/IPv6, mapped addresses, redirects, DNS rebinding, resolved-address binding, proxies, timeout, cancellation, streaming size cap and cleanup. Deny private/link-local/loopback/metadata endpoints for untrusted inputs. Make no network requests to arbitrary targets during tests.
8. Expand targeted tests for extensions; derive coverage from actual feature and code paths rather than counting upstream tests as new feature coverage. Add regressions for lifecycle cancellation, deduplication under TTL/LRU bounds, storage transactions, identity isolation and builder validation.
9. Record upstream and ZoBaileys benchmarks under identical conditions; use the baseline commit, stable snapshot and candidate revision. No regression thresholds invented after results.

## 1.3 Baseline acceptance output

Create `BASELINE_MANIFEST.json`, `PHASE0_REVALIDATION.md`, `FEATURE_RECONCILIATION.md`, `RISK_REGISTER.md`, `SECURITY_GATE.md`, `DEPENDENCY_REVIEW.md` and `BASELINE_TEST_REPORT.md` in the Phase 1 engineering memory. Record a severity, owner, evidence, remediation and blocking scope for each finding. A live gate requires no unresolved critical/high issues on the live execution path, independent review of credential isolation and documented permission; offline implementation can continue in a separate worktree when a finding blocks live operation.
