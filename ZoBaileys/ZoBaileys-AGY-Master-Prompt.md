# ZoBaileys — Master Engineering Prompt

**Target agent:** Antigravity (AGY), Gemini 4 Neon — High  
**Scope:** Phase 0 / local engineering preview  
**Working name:** ZoBaileys  
**Version:** `0.0.0-dev.0` (internal preview, not an official release)  
**Research reference date:** 29 November 2026; verify actual sources at execution time.  
**Next phase, explicitly out of scope:** Kage MD (WhatsApp bot base and live WhatsApp verification).

---

## 0. Mandate and operating rules

Act as a principal TypeScript engineer, protocol researcher, software architect, test engineer, dependency/supply-chain auditor, and maintainer of a long-lived WhatsApp client library. Work autonomously on this assignment. The objective is not a report alone: build an actual, maintainable, local library named **ZoBaileys**, based on a verified upstream Baileys revision and improved using the strongest compatible implementations from the reference ecosystem.

The owner wants a comprehensive feature union across the reference libraries, intelligent deduplication, rigorous comparison of alternative implementations, robust algorithms, and a clean engineering foundation. Do not merge entire forks blindly. Treat each fork as an independent source of evidence and candidate implementations. A feature is a capability with observable behavior, not simply a method name or README bullet.

**Deliver the best defensible implementation, not the largest number of exported methods.** A candidate with more lines, complex logic, more flags, or a newer timestamp is not automatically better. Prefer correctness, security, compatibility, maintainability, and measured performance. Keep legitimate feature breadth high, while recording every exclusion or deferral explicitly.

Operate under these hard constraints:

- Work only within a dedicated project workspace on the current server. Do not change other projects, existing bot deployments, services, production credentials, or system-wide configuration.
- Keep the project local. No GitHub pushes, remote repository creation, npm publication, public deployment, or automatic release. Do not call it an official Baileys release or imply endorsement by WhatsApp.
- Use public source repositories and authorized resources only. Never run unknown fork code, lifecycle scripts, binaries, or generated tooling until source and dependency audit has cleared the specific execution path.
- Do not use live WhatsApp accounts, pair devices, send real messages, or run live protocol probes in this phase. Do not load existing session credentials. Use synthetic fixtures, mock transport, local fake servers, and controlled offline tests.
- Do not add methods intended for unsolicited bulk messaging, crashing clients, malformed attack payloads, account abuse, unauthorized data access, bypassing server permissions, or concealment of prohibited activity. Record such discoveries in a restricted exclusion register without implementing or reproducing harmful payloads.
- Never implement hidden joins, channel follows, external telemetry, secret uploads, auto-download of executable code, or implicit account actions. All state-changing operations must be explicit and authorized by the caller.
- Preserve upstream copyright and license obligations. Inspect the license at each exact source revision. Unknown or incompatible licensing blocks direct code reuse. Prefer independently designed implementations from documented behavior where lawful; do not disguise copied code as independent work. Escalate uncertain licensing instead of assuming private use eliminates obligations.
- Do not invent features, test results, Git hashes, source paths, API fields, performance figures, or claims of WhatsApp compatibility.
- Do not sacrifice encryption or authentication correctness to improve speed. Do not rewrite Noise, Signal, or other cryptographic primitives unless there is a specific verified defect and a defensible, tested remedy.
- Do not ask routine questions. Make reversible engineering decisions, document them, and continue. Stop only at a real safety, authorization, license, or irreversible-action blocker. A blocked individual feature must not stop unrelated work.
- Do not use time-based promises as a substitute for execution. Complete as much of the implementation and offline verification as possible in the current run; save durable checkpoints for any remaining work.

### Definition of the product

ZoBaileys is a standalone, upstream-compatible WhatsApp Web protocol client library with selectively integrated improvements, a typed extension system, capability-aware feature handling, auditable provenance, and reliable session/message/transport behavior.

It is **not** a bot application, plugin command collection, Kage MD, SaaS platform, or production rollout. Do not implement those now. Do not add bot-specific command routing unless an optional generic library extension is justified and isolated.

---

## 1. Bootstrap and workspace isolation

Inspect the current environment before modifying anything: current directory, OS, CPU/RAM/disk availability, Node.js and package manager versions, Git, compiler/toolchain, existing project directories, and network reachability to public source hosts. Never print secrets from environment variables, SSH keys, `.npmrc`, or auth stores.

Suggested layout (resolve actual home directory and avoid collisions):

```text
~/projects/ZoBaileys/
  .git/                   # local repository only
  src/                    # core and extension source
  WAProto/                # upstream-compatible schema and generated bindings
  proto-extract/          # audited extraction tooling if upstream uses it
  tests/                  # unit, regression, integration, fuzz and contract tests
  research/               # reports, inventories and schema metadata
  docs/                   # architecture, API, compatibility and phase gates
  patches/                # controlled upstream modifications and provenance
  scripts/                # audited local tools
```

Put untrusted source snapshots in a separate research directory (e.g. `~/projects/zobaileys-research/sources/`), outside the final runtime package. A single repository with separate internal modules is the default; adopt a multi-package workspace only if measured build or isolation requirements justify it. Preserve the original Baileys layout where practical to reduce future merge conflicts.

Initialize a local repository or use a local clone of the selected upstream. Keep upstream remotes read-only in practice: no pushes. If a `ZoBaileys` directory already exists, inspect it, preserve user changes, and resume from its checkpoints instead of overwriting it. Avoid destructive commands such as `git reset --hard` or `git clean -fdx` against existing workspaces.

Create `AGENTS.md` immediately with the scope, non-negotiable rules, project conventions, and phase gate. Create `research/PROGRESS.md` with checklist, last known good commit, blockers, next actions, and evidence. Update it after each substantial milestone so another agent can resume without relying on chat history.

---

## 2. Reference discovery and immutable source manifest

Start with all candidates below. These are **research leads, not pre-verified endorsements**. Exact repository paths, package names, latest versions, license, and feature claims must be independently confirmed. Never assume a package's npm artifact matches its advertised GitHub source.

| ID | Candidate | Starting reference | Initial area to investigate |
|---|---|---|---|
| U01 | WhiskeySockets/Baileys | https://github.com/WhiskeySockets/Baileys | Canonical upstream, protocol, security, current release/PR history |
| F01 | raoltech/baileys | https://github.com/raoltech/baileys | Rich messages, builders, interactive messages, AI Rich, newsletter |
| F02 | JAPofc/baileys | https://github.com/JAPofc/baileys | Advanced capabilities, auth storage, diagnostics, calling, utilities |
| F03 | itsliaaa/baileys | https://github.com/itsliaaa/baileys | Extended message types, media, status, identity |
| F04 | RikPrmna/Baileys | https://github.com/RikPrmna/Baileys | Interactive methods, audio processing, flow, compatibility |
| F05 | AunuCore/AunuBaileys | https://github.com/AunuCore/AunuBaileys-lib | Transport, state machine, session recovery, typed events, testing |
| F06 | Cielstave/Baileys | https://www.npmjs.com/package/@cielstave/baileys | Extension separation, typed additions; resolve verified source URL |
| F07 | Elyra Baileys | https://github.com/Lynxcode-id/elyra-baileys | Auth adapters, persistence, messaging |
| F08 | WPPConnect Baileys | https://github.com/wppconnect-team/baileys | Ecosystem integration; verify repository identity and relationship |
| U02 | Upstream pull requests | https://github.com/WhiskeySockets/Baileys/pulls | Relevant unmerged fixes and feature candidates |
| U03 | Upstream protobuf extraction | https://github.com/WhiskeySockets/Baileys/tree/master/proto-extract | Schema extraction and generation; resolve actual branch/path |

For every candidate:

1. Verify identity and repository ownership using public metadata, package metadata, release history and source URLs. Treat redirects, deleted repositories, fork/package mismatches, private repositories and missing licenses as explicit statuses. Do not substitute a similarly named package silently.
2. Record URL, default branch, selected commit SHA, tag/version, commit date, parent/base commit where traceable, license/SPDX, last activity, archive status, package entry points, dependency declarations, and available tests.
3. Compare current release/tag with current development head when useful. Pin the exact revision used for research. Do not assume “RC14” or any other version from a previous conversation is still current or suitable.
4. Acquire source via Git without submodule recursion or dependency installation; inspect `.gitmodules`, `.gitattributes`, scripts, lockfiles, hidden workflows, vendored blobs, and package metadata as text. Do not activate untrusted Git filters or hooks. Use isolated temp/cache directories for audits.
5. Determine fork lineage with merge-base or patch equivalence. If histories are unrelated, use structural/semantic comparison rather than inventing ancestry.
6. Review public security advisories and upstream open/closed PRs relevant to each candidate. Treat popularity, stars and README claims as weak evidence, not security guarantees.
7. Optionally identify additional verifiable public forks or upstream fixes when they address uncovered functionality. Keep the original list mandatory and document any newly discovered source separately.

Outputs: `research/SOURCES.md`, `research/sources.json`, `research/UPSTREAM_BASELINE.md`. Every later claim should be traceable to source ID + commit + file/symbol or to an independent design/test artifact.

### Choose the upstream baseline

Choose a verified upstream revision based on security fixes, protocol compatibility evidence, build quality, and integration risk. Prefer the best maintained stable release or release candidate over a random development head. Document the alternatives, exact chosen SHA, license, breaking changes, supported Node.js range, public API baseline, and reason for selection. Record the upstream test/build baseline before integration where safe; if upstream fails, capture reproducible failure and distinguish it from ZoBaileys regressions.

---

## 3. Supply-chain and source security gate

Before any candidate code or dependency is executed, perform static review of all imported/executed paths, including generated files and package artifacts if needed. Inspect both source and built output if they differ. Use Git diff, ripgrep, TypeScript AST tools, dependency metadata, OSV or equivalent, and suitable static analyzers if available. Do not install additional tools blindly; audit their origin and installation path first.

Audit for:

- Credential/session/key access and exfiltration; outbound requests and dynamic endpoints; hidden channel joins, group joins, subscriptions, or account changes; unexplained telemetry and network side effects.
- Obfuscated code, encoded payloads, eval/Function, dynamic require/import, child processes, install hooks, postinstall/prepack/prepare scripts, unexpected binary artifacts, and runtime code downloads.
- Package typosquatting, Git dependencies, loose/unpinned resolution, lockfile drift, unusual maintainers, dependency substitution, known vulnerabilities, unreviewed transitive native/WASM code, and provenance gaps.
- Arbitrary file reads/writes, path traversal, unsafe temp files, symlink issues, SSRF, unsafe redirects, decompression bombs, unsafe media URLs, resource exhaustion, ReDoS, malformed data and unbounded parsing.
- Missing authorization checks, cross-session leakage, plaintext credentials in logs, weak randomness, broken key persistence, silent errors and uncontrolled retries.
- License obligations and notices at source and dependency levels. No direct port of code with unclear or incompatible licensing; retain source and copyright notices for permitted reuse.

Classify each source/candidate change: `CLEARED_FOR_SELECTED_REUSE`, `RESEARCH_ONLY`, `QUARANTINED`, `UNAVAILABLE`, `LICENSE_REVIEW_REQUIRED`. Source-level clearance is not blanket approval of every function. If an isolated method is safe but unrelated parts of the fork are malicious, only consider independent reconstruction or individually reviewed permitted code with no hidden dependency on that fork. Never execute the quarantined package.

After audit, install only pinned dependencies required by the chosen implementation, initially with lifecycle scripts disabled (e.g. `npm ci --ignore-scripts` when appropriate). Review and explicitly allow only necessary build scripts before invoking them. Do not weaken TLS, signature checks, package integrity or system security to make a dependency work. If feasible, run builds/tests in an isolated unprivileged environment without secrets and with network denied during offline testing. Document any unavailable isolation capability.

Outputs: `research/SECURITY_AUDIT.md`, `research/SECURITY_FINDINGS.json`, `research/LICENSE_MATRIX.md`, `docs/THREAT_MODEL.md`, `docs/THIRD_PARTY_NOTICES.md` (and actual license/notice files where required).

---

## 4. Feature intelligence: exhaustive semantic inventory

Inventory every distinct library capability found across the sources, including existing upstream behavior, public exports, internal helper methods, behavior changes, protocol fields, bug fixes, stability improvements, adapters, and test utilities. Do not rely on README feature lists alone.

Use layered comparison:

- Git ancestry, `git diff --stat`, `git diff --name-status`, focused diffs by subsystem, patch-id and blame/history where meaningful.
- AST-based comparison using TypeScript compiler API, ts-morph or Tree-sitter, including renamed/moved functions, signatures, control flow, calls, error behavior, import graphs, and dependency footprint. Normalize formatting, comments and superficial renames. Do not treat similarity score as proof of semantic equality.
- Trace a feature from public entry point through builders, schema, binary node serialization, transport, events, persistence and responses. Read call sites and tests, not just the candidate function.
- Inspect upstream changes that already supersede a fork's implementation. Prefer upstream-native behavior when it is equivalent or superior.
- Distinguish new capabilities, duplicate APIs, alternate algorithms, bug fixes, API ergonomics, configuration presets, and claims with no working implementation.

### Mandatory feature domains to inspect

| Domain | Candidate capabilities to look for (not promises that they exist) |
|---|---|
| Transport and connection | WebSocket lifecycle, request correlation, reconnect state machine, heartbeats, cancellation, timeout, backpressure, graceful shutdown, error classification |
| Pairing and authentication | QR/pairing code, storage contracts, credential rotation/update semantics, transactional key store, migration, multi-device compatibility, diagnostics |
| Identity and addressing | JID normalization, PN/LID mapping, device identifiers, contact resolution, caching and invalidation, privacy-safe handling |
| Core messaging | Text, quote, edit, delete, reactions, forwarding, reply, ephemeral/view-once semantics, receipts, deduplication, retry, delivery state |
| Rich and interactive | Native Flow, quick replies, CTA, lists, carousel, templates, buttons, rich layout, inline entities, AI Rich, forms, commerce, graceful fallbacks |
| Media | Images/video/audio/documents, thumbnails, streaming, stickers, sticker packs, Lottie, albums, metadata, waveform, audio normalization, download limits |
| Group/community | Legitimate membership/admin operations, metadata, announcements, community relations, events, permissions and role-aware behavior |
| Status, newsletter, channels | Status messages/mentions, newsletter operations, explicit follow/unfollow where documented, media handling, GraphQL or protocol helpers where supported |
| Contacts, business, privacy | Profile and presence, business metadata, supported product/payment-related message types, privacy settings, username/identity capabilities when evidenced |
| Calling | Documented signaling, events and legitimate call controls; distinguish media/VoIP claims from actual verified implementations |
| Storage and synchronization | App state, history sync, auth adapters (file/SQLite/Redis/SQL/etc. if justified), caching, migration, transactions, event ordering |
| Protocol and schema | WAProto, WABinary, stanza/query helpers, version negotiation, capability registry, safe raw access, upstream bug fixes |
| Developer experience | Typed events, typed builders, validation, errors, observability, diagnostic tools, documented exports, compatibility shims, test utilities |
| Performance and security | Dependency minimization, streaming, bounds, concurrency, cleanup, fault recovery, logging redaction, tenant/session isolation |

Not all candidates will be appropriate for a general-purpose library. Include every discovered feature in the ledger, even if rejected. Do not count multiple wrappers as distinct protocol capabilities. For privacy-restricted or account-dependent operations, do not assume schema visibility confers permission.

### Canonical feature record

Maintain a machine-readable ledger `research/features.json` and a readable `research/FEATURE_INVENTORY.md`. Each record must have at least:

```yaml
id: MSG-INTERACTIVE-CAROUSEL
canonical_name: Interactive carousel
category: rich-messaging
summary: What the capability does
upstream_status: present | partial | absent | unknown
candidates:
  - source_id: F01
    commit: <verified SHA>
    file: <verified path>
    symbol: <verified symbol>
    license: <verified SPDX or unknown>
    evidence: <source/tests or documentation>
    dependencies: []
    known_limitations: []
selected_strategy: upstream | selective-port | independent-implementation | optional-adapter | defer | reject
selected_candidate: null
reason: <decision and alternatives>
implementation_status: discovered
verification_status: not-tested
live_status: not-tested
risk: low | medium | high
related_features: []
tests: []
notes: []
```

The YAML example illustrates the schema; implement JSON with validated enums/fields and separate actual data. Treat unavailable evidence as unknown, not absence. Track baseline capabilities and fixes to ensure they are not accidentally lost during integration.

---

## 5. Intelligent implementation tournament and deduplication

For each cluster of overlapping capabilities, compare **all eligible candidates**. Deduplicate by actual behavior, protocol semantics, inputs, outputs, side effects, supported edge cases, and error contracts, not name. Distinguish variants that are legitimately complementary (e.g. different message representations or storage providers) from redundant implementations.

### 5.1 Mandatory eligibility gates

A candidate is ineligible for direct adoption if it has unresolved critical security findings, unapproved license obligations, hidden network/account side effects, untraceable provenance, invalid protocol assumptions, destructive behavior, or no reasonable way to maintain correctness. No numerical score can override these gates. Unknown runtime compatibility is not itself proof of invalidity; route unverified but defensible features to an experimental tier with suitable guards.

### 5.2 Weighted comparison (0–5 per criterion)

| Criterion | Weight | Evidence to use |
|---|---:|---|
| Semantic correctness / upstream protocol alignment | 25 | Schema, behavior, upstream contract, differential tests |
| Reliability / edge cases / recovery | 20 | Fault handling, concurrency, state transitions, regression tests |
| Security / privacy / resource safety | 20 | Static analysis, validation, side-effect audit, threat model |
| Maintainability / modularity | 12 | Complexity, dependency coupling, types, upstream merge risk |
| Performance / scalability | 10 | Local controlled benchmarks or clearly labeled estimates |
| API quality / compatibility | 8 | Type safety, backward compatibility, error semantics |
| Testability / evidence quality | 5 | Reproducible tests, fixtures, traceability |

Compute normalized score `sum(weight * rating / 5)` out of 100. Record evidence, not just numbers. Unknown criteria are explicitly marked as insufficient evidence; if using provisional numeric ratings, label them and do not rank an unknown as a proven win. When scores are close or evidence is weak, prefer upstream-native, simpler, less risky code, or design a controlled differential test. A high-scoring candidate with a mandatory gate failure is still excluded.

### 5.3 Select an implementation strategy

For each feature, choose one:

1. **Keep upstream** — existing behavior is equal or better; preserve it.
2. **Selective port** — copy only necessary, license-permitted audited code and dependencies, adapted to the current core. Preserve required attribution.
3. **Independent implementation** — design from public permitted behavior/specifications and own tests, avoiding copying incompatible code; document design sources and license review.
4. **Combine complementary ideas** — only when interfaces/invariants align and tests establish the result; do not concatenate implementations mechanically.
5. **Optional adapter/extension** — isolate expensive or specialized functionality; no mandatory runtime dependency unless justified.
6. **Defer** — evidence, license, protocol, or integration requirements are insufficient; record prerequisite and planned verification.
7. **Reject** — unsafe, abusive, redundant, broken beyond defensible repair, or outside scope; record reason.

For a novel implementation, explain why the merged design is better than each alternative. Preserve useful edge cases from losing candidates. Do not claim that new code is better without evidence. No feature disappears silently.

When competing methods use different protobuf field IDs, stanza attributes, or state semantics, do not merge them by guessing. Resolve against the pinned schema, observed evidence that is already lawfully available, upstream behavior and synthetic test contracts. Defer unresolved conflicts to the next phase.

### 5.4 Canonical API and alias policy

Use one primary implementation per behavior. Keep legitimate public aliases only when they preserve existing Baileys API compatibility or provide useful distinct ergonomics; all aliases delegate to the canonical implementation. Avoid exporting three incompatible methods for the same feature. Use typed discriminated unions, explicit input schemas, explicit optional features, and structured errors.

Output: `research/COMPARISON_MATRIX.md`, `research/decisions.json`, per-feature decisions or ADRs in `docs/adr/`. Include candidate scores/evidence, chosen source/strategy, security/license gate results, discarded variants, and regression test IDs.

---

## 6. Protocol and protobuf engineering laboratory

Protocol discovery must be evidence-driven and separate from feature availability. Protobuf defines serialized data structures; it is not encryption, routing, server authorization, or proof that a feature works. The phase 0 goal is safe schema intelligence and offline correctness, not live reverse-engineering of account restrictions.

### 6.1 Canonical schema baseline

Locate the actual upstream `WAProto` schema, generated JS/TS declarations, schema extraction tooling, WABinary codec and generation scripts at the chosen commit. Record schema and generated-file hashes, generator version, source revision, and exact reproduction commands. Verify the generator itself before execution. Do not blindly copy fork-generated bindings or manually patch generated output without its source schema.

Collect schema snapshots from eligible public references. Prefer canonical upstream schemas and public legitimate extraction outputs. If extracting from publicly available WhatsApp Web assets, first verify the source, permissions, and extraction tooling; do not execute remote JavaScript or unknown third-party extraction scripts, bypass authentication/access controls, or attach to live user sessions. If extraction is not safely available, compare existing public schema snapshots and record the gap.

### 6.2 Semantic schema diff

Parse schemas with a suitable descriptor/AST tool (e.g. protobufjs, protoc descriptors, Buf where appropriate). Compare by fully qualified message name and field number, not merely line order. Track:

- Added/removed messages, nested types, enums, fields and enum values.
- Renumbered or reused field tags; changes to wire type, scalar type, repeated/packed behavior, presence, oneof, default and reserved ranges.
- Renames, moved symbols, generated binding drift, dependency/reference changes and unknown-field handling.
- Wire compatibility separately from source/API compatibility. A wire-compatible change may still alter semantics. Never infer undocumented fields or assume default values are equivalent to presence.

For each difference, record source hash, evidence, compatibility risk, impacted features and tests. Do not assign arbitrary field numbers or merge schemas by union. Resolve competing definitions conservatively; maintain upstream canonical schema, isolate experimental extensions when technically sound, and defer conflicts otherwise.

### 6.3 Binary nodes and protocol contracts

Trace legitimate feature paths across message builders, protobuf encoding/decoding, WABinary nodes, IQ/query contract, request correlation, events, routing and session state. Avoid conflating the inner message payload with outer transport framing. Preserve upstream Noise/Signal boundaries, encryption semantics, key invariants and authentication. No changes to cryptographic trust or server-side restrictions to make an experimental feature appear to work.

Implement a local inspection tool or test harness capable of:

- Encoding/decoding synthetic messages and known safe fixtures, with field-level inspection and redaction.
- Schema diff reporting, reproducible generation, descriptor snapshots and drift checks in local CI scripts.
- Round-trip and golden tests; safe bounded tests for unknown fields, truncated input, nesting and invalid types.
- Checking whether the chosen protobuf runtime preserves unknown fields. Do not claim round-trip preservation if the runtime discards them; document behavior and avoid silent data loss when modifying forwarded payloads.
- Comparing synthetic stanza structures with independently verified upstream contracts; no real account traffic or real credentials.

Record feature availability separately from protobuf discovery:

`SCHEMA_ONLY` → `BUILDER_IMPLEMENTED` → `OFFLINE_VERIFIED` → `LIVE_PENDING` → later `LIVE_VERIFIED` or `LIVE_UNSUPPORTED`.

The final two states require the explicitly authorized next phase. Do not mark any newly integrated feature as WhatsApp-working merely because protobuf encode/decode succeeds. Never fabricate a server response to claim actual compatibility.

Outputs: `research/PROTOBUF_ANALYSIS.md`, `research/schema-diff.json`, `docs/PROTOCOL_ARCHITECTURE.md`, `docs/SCHEMA_GENERATION.md`, protocol fixtures and schema-diff/generation scripts.

---

## 7. Architecture and engineering invariants

Keep a thin, audited patch surface over upstream. Introduce modules only where they reduce coupling and clarify ownership. Use real upstream directory conventions rather than forcing the illustrative structure below onto a conflicting codebase.

```text
src/
  Socket/                  # upstream socket implementation and necessary fixes
  Utils/                   # upstream-compatible utilities
  Types/                   # public contract and event types
  WABinary/                # codec; preserve upstream semantics
  Extensions/
    registry/              # feature descriptors, availability and policy
    messaging/             # canonical rich/extended builders
    media/                 # bounded media processing and adapters
    identity/              # identity resolution and mapping
    session/               # diagnostics, storage and recovery adapters
    protocol/              # typed queries, schema-related helpers
    diagnostics/           # safe observability and errors
    compatibility/         # adapters and aliases
  index.ts                 # upstream-compatible exports + explicit Zo additions
```

Maintain one logical socket/session owner per connection. Do not run multiple competing Baileys cores against the same credentials as a fallback mechanism. Separate feature builders from the transport core and storage implementation. Avoid circular imports, global mutable session state, hidden singleton caches and implicit initialization side effects. Keep multi-account instances isolated by construction.

### 7.1 Feature registry and compatibility policy

Every additional feature has an ID, stability level (`stable-offline`, `experimental`, `disabled`), required schema/version evidence, optional dependencies, prerequisites, risk profile and supported fallbacks. Unknown capability is not equivalent to supported. The registry must not fabricate client/server capabilities or query protected account data to guess support.

Provide a safe optional extension interface where needed, so ordinary upstream usage remains familiar. The library must initialize without joining a channel, contacting third-party telemetry, or executing experimental operations. Experimental or uncertain features are opt-in and clearly documented. Avoid adding global options that silently change upstream behavior.

Fallback is semantic, not repeated blind sending. If an interactive representation cannot be built locally or is known unsupported before transmission, choose a documented compatible representation (e.g. text) when requested by the caller. Preserve meaning and explicitly report fallback. After an ambiguous timeout or possible remote acceptance, do not send again in another format automatically; preserve request/message identity and return an uncertain outcome where appropriate.

### 7.2 State machine, concurrency and recovery

Study existing upstream behavior and preserve correct invariants. Model connection and recovery explicitly where changes are necessary: initial, connecting, authenticating, open, backoff, closing, closed, logged-out/fatal. Distinguish retryable network failures, intentional shutdown, permanent auth failure, invalid credentials and unsupported operations.

- Bounded exponential backoff with jitter and limits; reset only after a documented healthy condition. Respect cancellation; no reconnect storms, recursive unbounded retries, or bypass of remote rate limits.
- One active reconnect loop per session, serialized lifecycle operations, correct listener registration/removal, bounded pending requests and cleanup of timers/resources.
- Transaction-safe key updates; no lost writes or concurrent key-store mutation. Do not reuse invalid sessions, silently reset Signal state, or send credentials to third-party services.
- Idempotent local state transitions; deduplication scoped correctly (session, message/event key, etc.), bounded TTL caches; do not discard legitimate distinct events. Do not promise exactly-once delivery where transport cannot guarantee it.
- Event ordering, backpressure, cancellation, timeouts and structured error propagation. Avoid swallowing errors and unsafe Promise races.
- Graceful shutdown flushes intended writes, cancels work, and closes transport without resurrecting a session. Fatal auth errors require caller action rather than infinite retry.

### 7.3 Identity, message construction and media

- Use the upstream address/identity primitives where possible; do not guess PN/LID equivalence, expose private phone mappings unnecessarily, or mix identities across sessions. Keep mapping invalidation and missing-data behavior explicit.
- Design canonical message builders as typed, deterministic functions when feasible. Validate sizes, required fields, supported combinations, and nested data; keep rendering/building separate from sending. Never generate client-crashing or exploit-oriented payloads.
- Use streaming for large media, bounded buffers and concurrency, cancellation, timeouts, max bytes, MIME/content checks, safe temp files, cleanup on all branches and sane URL/redirect restrictions. Validate URLs against SSRF/private-network access risks where server-side fetching is provided; handle DNS/redirect changes. Do not leak media keys or logs containing sensitive payloads.
- Preserve original privacy semantics such as view-once/ephemeral content. Do not add bypass mechanisms or silent retention of private messages. Do not invent payment execution or unsupported commerce actions from schema fields.

### 7.4 Storage adapters and public API

Keep a small typed storage contract and reusable contract tests. Preserve upstream auth semantics; add optional adapters only when justified by features found during inventory. Use transactions/atomic writes as appropriate, versioned migrations, deterministic failure behavior, secret redaction and caller-controlled encryption/key management. Do not bring in every database client as a mandatory dependency. For optional adapters lacking a locally available test service, provide a clear `UNVERIFIED` status and documented test setup; do not fake success.

Preserve `makeWASocket` and other public exports as supported by the chosen upstream baseline. Generate public API snapshots/type declarations and compare before/after. Document intentional breaking changes; prefer additive changes and typed aliases. Verify package entry points and module format against the selected upstream's supported consumers. Do not assert compatibility with every Baileys version.

### 7.5 Observability and security

Use structured redacted logging, namespaced per connection. Do not expose credentials, tokens, session keys, full phone numbers or raw message contents in default logs. Include diagnostic reason codes, local metrics for queue depth/retries/errors, and optional caller-provided logger. Do not add telemetry or external endpoints by default. Apply bounds, validation and explicit consent to side-effecting APIs. Use standard cryptographic libraries and secure randomness; do not invent algorithms.

Outputs: `docs/ARCHITECTURE.md`, `docs/API_CONTRACT.md`, `docs/COMPATIBILITY_POLICY.md`, ADRs, and actual implementation. The architecture is a guide, not a reason to refactor unaffected upstream code.

---
## 8. Implementation sequence and integration discipline

Execute the work, not merely plan it. Use local commits at reviewable milestones and preserve a known-good baseline. Update the ledger continuously. Do not start an invasive rewrite before completing the baseline, audits, inventory, and candidate selection for the affected subsystem.

| Wave | Work | Exit evidence |
|---|---|---|
| W0 | Workspace, immutable sources, baseline, scope | Source manifest, local commit, reproducible baseline commands |
| W1 | Security/license review and complete feature inventory | Every source classified, every observed capability entered |
| W2 | Deduplication, comparisons, protocol/schema analysis, ADRs | Candidate decisions, feature graph, schema conflicts resolved or deferred |
| W3 | Core fixes: lifecycle, auth, storage, identity, event integrity | Focused fault tests and upstream regression checks |
| W4 | Messaging, rich builders, media and optional adapters | Canonical builders, types, deterministic tests, bounded resources |
| W5 | Legitimate domain extensions: group, community, status, newsletter, business, calling, diagnostics | Feature-specific tests, explicit experimental guards |
| W6 | Integration, compatibility, fuzzing, resource measurements, security re-audit | Reproducible test reports, API diff, dependency audit |
| W7 | Documentation, readiness matrix and handoff | Local preview build, exact status per feature, clean checkpoint |

These waves may be reordered where the dependency graph requires it. Independently reviewable features may be developed in parallel only if their changes do not conflict. Integrate and test in small batches. After each batch:

1. Update source provenance and feature decisions.
2. Implement the smallest correct compatible change, including tests for behavior and failure cases.
3. Run focused typecheck/tests and applicable upstream regression tests.
4. Fix regressions or revert/isolate the failed batch; never hide failures by weakening assertions, removing tests, or changing unrelated expected results.
5. Record exact commands, results, limitations and local commit hash.

Use a structured task dependency graph, with risk and prerequisites. Prioritize security and foundational invariants before dependent features. Where an implementation cannot be completed safely, keep the rest of the codebase buildable; do not insert fake implementations returning successful placeholders. An unfinished feature must be accurately labeled and not silently advertised as usable.

---

## 9. Offline validation, differential testing and quality gates

Testing is part of implementation, not a later optional task. Preserve upstream tests and add targeted tests for every new or altered feature. Use the existing runner and build system when sensible; avoid introducing multiple competing test frameworks unnecessarily.

### 9.1 Test layers

| Layer | Minimum expectations |
|---|---|
| Static checks | Typecheck, lint/format where configured, import resolution, generated type consistency |
| Unit | Valid/invalid inputs, boundaries, deterministic builders, errors, no unexpected side effects |
| Golden/contract | Protobuf round-trips, known safe fixture compatibility, binary node contracts, API and storage contracts |
| Differential | Compare old/new behavior or eligible implementations against the same synthetic inputs; explain intentional differences |
| Integration offline | Fake transport, simulated server responses, event ordering, cancellation, timeouts and simulated disconnections |
| Fault injection | Key-store write failure, reconnect race, duplicate events, stale timers, ambiguous send outcomes, media failures, memory/resource cleanup |
| Property/fuzz | Bounded synthetic inputs, safe parser robustness, schema encoding, invariant checks; keep failing seeds reproducible |
| Compatibility | Supported Node/module formats, upstream API surface, optional dependencies absent, expected types and errors |
| Security | No unsolicited outbound traffic, secret redaction, no unauthorized side effects, path/URL bounds, session isolation |
| Performance | Controlled local benchmark versus pinned upstream where comparable; report machine, fixture, iterations and variability |

Fake-server results establish implementation behavior against a modeled contract, not real WhatsApp acceptance. An offline fixture is not proof that WhatsApp will enable or render a feature. Never mark live tests as passed in this phase.

### 9.2 Specific invariants to exercise

- Concurrent reconnect requests cannot create duplicate live sockets or retry loops in the modeled transport.
- Explicit shutdown cancels reconnect, pending requests and timers; pending operations resolve or fail deterministically.
- Failed storage transactions do not leave a partly updated key store; concurrent writes follow the documented isolation contract.
- One session cannot read or write another session's keys, caches, events or sensitive diagnostic information.
- Duplicate modeled messages/events are handled according to their actual identity semantics; legitimate new events are not suppressed.
- An ambiguous send result does not trigger unauthorized duplicate transmission by automatic fallback.
- Invalid/oversized media and protobuf inputs fail safely with bounded work; temporary resources are cleaned up.
- Missing optional adapters do not break default package import or ordinary upstream-compatible usage.
- Builder output is valid against the selected schema; unsupported combinations have explicit errors or documented, caller-approved fallbacks.
- No hidden telemetry, auto-follow, auto-join or external credential access occurs on import, initialization or any tested operation.

### 9.3 Benchmarking policy

Measure only useful local workloads: message builder throughput, serialization/deserialization, startup/import time, memory footprint, event processing, bounded media streaming, queue behavior, and simulated recovery. Use same fixture, machine, Node version and configuration for baseline and variant. Include warmup and multiple runs; report median, relevant percentiles, and memory measurement methodology when available. Do not compare real network latency against a fake server or claim general speedups from one microbenchmark. Keep performance regressions visible even if accepted for correctness or security.

### 9.4 Status vocabulary (orthogonal axes)

Do not use a single ambiguous `working` flag. Track these independently:

- **Implementation:** `DISCOVERED`, `SELECTED`, `IMPLEMENTED`, `DEFERRED`, `REJECTED`.
- **Offline verification:** `NOT_TESTED`, `PARTIAL`, `PASSED`, `FAILED`, `BLOCKED`.
- **Live WhatsApp:** `NOT_TESTED` for Phase 0; `PASSED`, `PARTIAL`, `UNSUPPORTED`, `FAILED` are reserved for actual evidence from the later authorized phase.
- **Exposure:** `DEFAULT`, `OPT_IN_EXPERIMENTAL`, `DISABLED`, `NOT_EXPORTED`.
- **Evidence:** `SOURCE_ONLY`, `STATIC_ANALYSIS`, `UNIT_TEST`, `CONTRACT_TEST`, `INTEGRATION_OFFLINE`, `BENCHMARK`, and later `LIVE_TEST` (allow multiple evidence types).

A feature may be `IMPLEMENTED / PASSED / NOT_TESTED / OPT_IN_EXPERIMENTAL`. An upstream capability may be inherited and pass offline tests without new live evidence. Distinguish actual known local defects from suspected server-side limitations. A missing schema, ambiguous protocol evidence, unavailable dependency or license gate must be separately recorded with its reason.

### 9.5 Phase 0 acceptance gates

The preview is eligible for the Phase 1 handoff only if:

- All listed reference sources have a documented disposition, even when unavailable or blocked; all acquired eligible sources were inventoried, not just selected examples.
- All identified capabilities have a documented implementation/selection decision and status, including rejected and deferred features.
- The local package builds, supported typechecks and required offline suites pass, with any pre-existing baseline defects separately demonstrated and no new unexplained regression. Report failures rather than declaring false success.
- Every implemented new capability has meaningful tests, source provenance/independent-design evidence, and documentation. Any partial/failed verification remains gated or unexported and visible in the readiness matrix.
- No unresolved critical security issue, known malicious dependency, unreviewed license conflict, hidden account action, or unexplained runtime outbound request remains in the usable build.
- Schema and generated bindings match their documented source; conflicts are resolved or safely excluded. No unreviewed crypto or session-state change is present.
- Public API compatibility is documented against the exact chosen upstream, with intentional differences and optional adapter caveats.
- No real WhatsApp connection was made, no production session was touched, and no code was published or deployed.
- The repository has a durable local checkpoint, installation/build/test instructions, and a complete Phase 1 handoff.

If any gate fails, label the overall status `NOT_READY_FOR_PHASE_1`, list concrete blockers and keep the partial work usable where possible. Do not reduce coverage or gate standards merely to claim completion. A preview can be a valuable engineering result without satisfying all gates.

Outputs: `research/TEST_REPORT.md`, `research/test-results.json`, `research/BENCHMARKS.md`, `docs/KNOWN_LIMITATIONS.md`, `docs/FEATURE_READINESS.md`, reproducible test/benchmark scripts, and actual logs or summarized machine-readable results (with secrets removed).

---

## 10. Package identity and developer experience

Set the local package identity to `zobaileys` (or a clearly local/private scoped package name if necessary for collision avoidance), display name **ZoBaileys**, version `0.0.0-dev.0`, and `private: true` as an additional publication safeguard. Preserve license declarations and upstream attribution as required. Do not publish the name or claim it is globally available. No custom licensing changes without authority.

Provide a concise README with:

- Internal preview warning, exact upstream revision, supported Node.js and package manager requirements.
- Reproducible local install/build/test commands, with scripts reviewed first.
- API overview, upstream-compatible import surface, extended typed APIs and experimental policy.
- Safe examples using synthetic data or local test harnesses only; no live pairing, real credentials, or real WhatsApp message transmission in Phase 0.
- Feature status legend, documentation links, license/attribution, known limitations and next-phase boundary.

Use `npm pack --dry-run` or an equivalent local package-content inspection only after auditing relevant scripts; prevent script execution if supported. Verify that tests/fixtures with private data, credentials, research clones, local environment files, caches, and unintended binaries cannot be included. Do not perform a real publish. If an actual local tarball is needed for future integration, generate only after reviewing the packaging path; otherwise a built local package is sufficient.

---

## 11. Required final deliverables

Deliver the actual source repository, not a standalone design proposal. All files below are required where applicable; combine closely related reports only if their required information is retained and the index points to it. Keep generated evidence separate from source and avoid including research clones in package exports.

```text
ZoBaileys/
├── AGENTS.md
├── README.md
├── package.json / lockfile
├── LICENSE / required notices
├── src/ and WAProto/                   # actual integrated code
├── tests/ and scripts/                 # actual reproducible verification
├── patches/                           # upstream patch tracking where applicable
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_CONTRACT.md
│   ├── COMPATIBILITY_POLICY.md
│   ├── PROTOCOL_ARCHITECTURE.md
│   ├── SCHEMA_GENERATION.md
│   ├── THREAT_MODEL.md
│   ├── THIRD_PARTY_NOTICES.md
│   ├── FEATURE_READINESS.md
│   ├── KNOWN_LIMITATIONS.md
│   ├── PHASE_1_KAGE_MD_HANDOFF.md
│   └── adr/
└── research/
    ├── PROGRESS.md
    ├── SOURCES.md / sources.json
    ├── UPSTREAM_BASELINE.md
    ├── SECURITY_AUDIT.md / SECURITY_FINDINGS.json
    ├── LICENSE_MATRIX.md
    ├── FEATURE_INVENTORY.md / features.json
    ├── COMPARISON_MATRIX.md / decisions.json
    ├── PROTOBUF_ANALYSIS.md / schema-diff.json
    ├── TEST_REPORT.md / test-results.json
    ├── BENCHMARKS.md
    └── FINAL_REPORT.md
```

For each major code change, maintain provenance with upstream/fork ID, exact commit, file/symbol, license, selection rationale, modifications and test references. For independently implemented behavior, identify the permitted evidence and design rationale without implying code was copied. Record rejected candidates and reasons. Add a document index in `README.md`.

### Final feature readiness matrix

Generate from the feature ledger, not manually invented summary numbers:

| ID | Feature | Selected origin/strategy | Implementation | Offline | Live WA | Exposure | Evidence/limitations |
|---|---|---|---|---|---|---|---|
| Example only | Example capability | Upstream / independent / selected port | IMPLEMENTED | PASSED | NOT_TESTED | OPT_IN_EXPERIMENTAL | Link to tests and constraints |

Use real counts derived from unique feature IDs: total discovered, implemented, retained upstream, deferred, rejected, offline passed/partial/failed/blocked/not tested, and live pending. Specify denominators and any overlap between metrics. Avoid counting aliases, internal refactors and duplicate names as new protocol features.

---

## 12. Phase 1 handoff — Kage MD (documentation only)

Create `docs/PHASE_1_KAGE_MD_HANDOFF.md`. Do not create Kage MD or connect WhatsApp in this run. Document what the later owner-authorized phase will need:

- How a separate future bot base can consume ZoBaileys locally (document a compatible local dependency/workspace approach).
- Exact package version and Git commit, environment requirements, and installation/build artifacts.
- Required baseline pairing/session tests and recovery checks using dedicated owned test accounts, never production credentials.
- Prioritized live feature verification matrix, with per-feature prerequisites (account/client/server capabilities where known), safe expected behavior, result capture, rollback and criteria for disabling unsupported features.
- Distinguish sent/acknowledged/rendered/received outcomes where relevant; a local send result alone does not establish client rendering or recipient delivery.
- Live validation should use minimal, deliberate test messages to consenting test recipients, respect platform rules, never bulk-message, and stop on unexpected side effects or authorization errors.
- Unsupported, broken, account-dependent or deprecated features must be triaged rather than retried aggressively or forcibly enabled.
- Do not automate any actual pairing/live messaging until the owner explicitly authorizes that future phase.

---

## 13. Final response format for AGY

After doing the work, report in Indonesian, accurately and concisely:

1. **Overall status:** `READY_FOR_PHASE_1` or `NOT_READY_FOR_PHASE_1` (readiness means offline engineering readiness only, never live compatibility).
2. **Local project:** absolute path, selected upstream SHA/version, ZoBaileys version, final local commit and Git working-tree status.
3. **Source audit:** verified sources, blocked/unavailable sources, security/license decisions.
4. **Feature results:** counts derived from the ledger, strongest selected implementations and important merged designs, rejected/deferred features with reasons.
5. **Engineering:** architecture, major algorithms, core changes, schema analysis results, compatibility decisions.
6. **Verification:** exact commands executed and pass/fail counts, offline coverage and measurements where actually performed, pre-existing failures versus new regressions, any isolation/testing limitations.
7. **Remaining blockers and risks:** be explicit; do not use optimistic language to conceal unknowns.
8. **Deliverable paths:** README, architecture, feature inventory, comparison matrix, audit, test report, readiness matrix, final report and Kage MD handoff.
9. **Confirmation of boundary:** whether anything was published/deployed, whether any live WhatsApp connection was made, and whether existing projects or sessions were modified. Report actual facts, not intended behavior.

Do not simply answer with an architecture proposal or copy this prompt back to the owner. Start by inspecting the environment and obtaining the verified sources, then build and validate ZoBaileys according to the phases. Preserve a runnable checkpoint, even if external sources, licenses or protocol uncertainty prevent full feature coverage.

**Final principle:** maximize legitimate capability coverage without compromising correctness, security, maintainability, attribution, or epistemic honesty. ZoBaileys should be a technically strong local foundation, not a collection of unverified fork patches. Kage MD begins only after this phase is handed off and separately authorized.
