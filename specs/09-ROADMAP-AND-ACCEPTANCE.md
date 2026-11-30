# 09 — Execution roadmap and acceptance contract

Implement in milestones with local commits. Do not stop at architecture diagrams or plans. Work sequentially where dependencies require it and parallelize only independent safe tasks. Each milestone has an explicit exit condition. Actual evidence, not a checkbox or narrative, determines readiness. Do not fabricate results or wait on an optional feature to finish independent work.

| Stage | Required work | Exit evidence |
|---|---|---|
| 1A Foundation validation | Inspect workspace; freeze exact Phase 0 commit/artifacts; reconcile registry; re-run available tests; security/dependency audit; identify blocking risks | Baseline manifest, revalidation commands/results, 42-ID reconciliation, risk register, isolated development ref |
| 1B Kage MD core | Build TypeScript modular framework, public adapter, lifecycle/events/context, command/plugin/storage contracts, local immutable ZoBaileys dependency | Runnable offline vertical slice, plugin and lifecycle tests, normal runtime independent of lab, package lock and docs |
| 1C Laboratory infrastructure | Implement mock workers, broker, CLI, policy, test runner, SQLite evidence, manual review, ZPIL offline skeleton, crash/kill-switch tests | End-to-end mock job with evidence and comparison, four logical roles, policy/ACL tests, versioned schemas and owner runbook |
| 1D Conditional live | Review permission and runtime separation; owner authorizes scope, pairs eligible accounts locally; staged bounded checks, official app observations | Signed/local recorded approval, verified masked account/build status, evidence per tested context, unresolved results documented; otherwise BLOCKED_LIVE |
| 1E Protocol intelligence | Reproduce protobuf limitation; descriptors/schema generation, WABinary, known queries, identity, state, media, transport and relevant calling research | Source-backed reports, synthetic fixtures, tested hypotheses, uncertainty and excluded scope; no speculative live probes |
| 1F Refinement | Diagnose failures, implementation tournament, candidate fixes, targeted regression, comparative performance | Before/after evidence, reviewed changes, no critical regressions, precise feature/support updates |
| 1G Stabilization | Immutable local build, release gates, full documentation, runbooks, handoff, checkpoint | OFFLINE_READY or scoped LIVE_VERIFIED_LOCAL_RC or explicit PARTIAL/BLOCKED, with evidence and no publication |

### Live readiness preflight (all required before first real connection)

- [ ] Actual Phase 0 baseline verified or mismatch resolved and recorded.
- [ ] Live-path security review, no unresolved critical/high risks, dependency and license review documented.
- [ ] Mock test runner and approved operation schema prove zero network side effects by default.
- [ ] Broker/worker process boundaries, session locks, redaction and secret custody verified; root-agent issue resolved.
- [ ] Policy enforcement, scope expiry, atomic budgets, emergency stop, cancellation and restart behavior tested.
- [ ] Applicable service permissions/terms assessed, owner approval for exact test plan recorded separately; no assumption that four numbers authorize unofficial use.
- [ ] Owner-controlled official devices available as required; local pairing UI and private runtime ready, no secrets transmitted to AI.
- [ ] Target aliases and approved test objects known; no third-party messaging or implicit group actions.
- [ ] Owner explicitly authorizes start; no prior chat statement or availability of accounts substitutes for this approval.

When ready, show the actual owner-operated commands and permission checklist; do not ask for number lists, OTPs or session files in chat. Pair sequentially. If approved, start with one minimal scoped test on one worker, then the second, then reference, then observer review. Stop if any gate fails or service restricts action. Expand only to reviewed cases within approval. Do not schedule recurring live tests or leave broad approvals active. If owner is absent, finish offline work and end with clear local resume instructions.

### Required verification before final handoff

- [ ] Exact source and package versions, provenance and license reports; all Phase 0 exclusions preserved.
- [ ] All 42 original IDs reconciled; new IDs traceable; exposure and status counts consistent, exclusion tests separately counted.
- [ ] Builds and typechecks pass; lint findings accurately scoped; API behavior comparison with upstream; no silent API breaking changes.
- [ ] New extension tests mapped to features; all test commands/exit codes, failed/skipped/blocked counts; regression and security fixtures.
- [ ] KageMD runs independently with local ZoBaileys artifact; trusted plugin example and tests; no lab dependency in production-style runtime.
- [ ] KageLab offline default, four logical accounts, candidate/stable/upstream artifact isolation, policy/kill switch, job and evidence recovery, sanitized CLI.
- [ ] Unknown protobuf fields reproduced and decision recorded; schema provenance and deterministic generation where feasible; no invented fields.
- [ ] ZPIL offline research reports and reproducible test artifacts for selected actionable findings; not merely an empty directory tree.
- [ ] Comparative benchmarks under controlled environment, documented limitations and regression evaluation.
- [ ] Live compatibility matrix explicitly separates untested/blocked/inconclusive/applicable dimensions. Manual client observations required for render claims.
- [ ] No secrets in logs, exports, Git, package artifact or report; no publication, remote push or unauthorized service changes.
- [ ] Final local commit(s), artifact manifest, exact commands to resume, owner pairing/approval/recovery runbooks, known limitations.

### Status definitions

- `OFFLINE_READY`: mandatory offline implementation and gates passed; live absent/blocked/not tested. Not a WhatsApp compatibility claim.
- `BLOCKED_LIVE`: offline progress recorded, a specific permission/isolation/device/security blocker prevents live work. Can coexist with OFFLINE_READY in separate status axes.
- `LIVE_VERIFIED_LOCAL_RC`: required offline gates passed, authorized live evidence for the explicitly scoped supported contexts and release review completed; not universal support or production readiness.
- `PARTIAL`: mandatory offline implementation or verification incomplete; list exact missing components and resume steps.
- `FAILED_GATE`: a required gate failed; identify scope and remediation. Do not hide failures by renaming or excluding cases.

### Final report template (respond in Indonesian)

1. **Overall status**: offline readiness, live status, release status, and why. Distinguish implementation from validation.
2. **Workspace and commits**: absolute verified paths, full baseline and final SHA per repo, local refs and clean/dirty state, toolchain and build hashes. Confirm Phase 0 preserved.
3. **Baseline audit**: original vs actual report, 42-ID reconciliation, test rerun, risks remediated/open, licensing/advisory findings and limitations.
4. **Kage MD**: implemented modules, local dependency artifact, plugin example, exact offline start/test command and tests.
5. **KageLab and AGY**: actual CLI/API/MCP status, mode, worker identities, isolation/policy test outcomes, emergency stop and manual review. Do not include secrets or unmasked numbers.
6. **Account readiness**: four aliases, paired/unpaired/blocked status, engine build, official-client availability; approval scope and blockers without credentials. Explain exact owner-operated pairing and approved test resume steps if not completed.
7. **Feature compatibility**: counts by implementation/exposure/offline/live dimensions; scoped verified contexts; partial/failure/unsupported/deferred/exclusion register separately. No fabricated total or percentage.
8. **ZPIL**: research findings, source references, protobuf unknown-field result/decision, new hypotheses and limitations; no restricted payloads.
9. **Engineering refinements**: before/after fixes, tournament decisions, performance methodology and actual metrics, regression outcomes.
10. **Tests and quality gates**: commands, exit codes, counts, failed/skipped/blocked, evidence paths, gate verdicts. Dashboard/MCP/native optimization optional status.
11. **Deliverables**: actual source/docs/manifests/reports/runbooks and reproducible commands. Mark missing paths rather than inventing them.
12. **Remaining risks and next actions**: prioritized, owner-dependent tasks, exact next command, rollback guidance.
13. **Boundary confirmation**: no publish/push/remote/deployment, no unauthorized live activity, no unrelated services touched, secret-handling and permission status. State any deviation honestly.

Do not provide a time estimate or promise background completion. Finish all independently feasible offline work and preserve a durable checkpoint. The owner should be able to resume after any interruption using the documented commands and state. The acceptance target is a robust local engineering system and evidence-based library evolution, not an artificial claim of total WhatsApp feature support.
