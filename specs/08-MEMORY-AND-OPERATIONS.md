# 08 — Persistent engineering memory, operations and Control Center

## 8.1 Durable state and context recovery

Create shared engineering memory in the verified local workspace. It is a non-secret knowledge store, not an auth store. Keep machine-readable evidence in KageLab SQLite and export sanitized summaries; avoid two competing sources of truth. Git-track only safe Markdown and synthetic fixtures; ignore session, evidence raw files, DB, local configs and build caches. Inspect pack and Git staged files before checkpointing. Keep all repositories local.

```text
engineering-memory/
  PROJECT_STATE.md             # current gate, versions, known blockers, exact next step
  NEXT_ACTIONS.md              # ordered backlog, dependencies, acceptance
  BASELINE_MANIFEST.json
  DECISIONS.md                 # ADR index and rationale
  RISK_REGISTER.md
  sources/                     # verified source provenance, licenses
  hypotheses/                  # hypothesis IDs, evidence, outcomes
  features/                    # sanitized feature registry exports
  reports/                     # test, benchmark, compatibility reports
  rejected-methods/            # reasons only, no harmful payloads
  checkpoints/                 # build and commit manifests
  runbooks/                    # owner operations and recovery
```

At each milestone write exact local commits, commands and exit codes, passed/failed/skipped counts, blockers and next actions. For context recovery, read PROJECT_STATE, NEXT_ACTIONS, last checkpoint, relevant ADR and actual Git status before modifying code. Never assume old summaries still match current files. A hypothesis record contains ID, feature/build, context, observation, candidate explanations, planned evidence, allowed mode, results, decision, limitation, next step. Link to evidence by stable ID. SQLite FTS5 is optional for searchable sanitized text; no vector DB or external LLM indexing required. Do not store private account data or secret material in any research or agent memory.

## 8.2 Owner and agent operating model

The owner holds official-client devices, authorizes live scope, pairs locally and verifies official rendering; AGY performs offline engineering and submits approved scenario IDs through restricted interface. KageLab controls account sessions independently of AGY process lifecycle. An AGY restart does not replay a test or reconnect a revoked account. Build and run instructions must work without AGY or an external LLM after setup. No recurring external activity without separate owner approval. Provide local process supervision instructions (user-mode first; systemd unit templates only if needed). Explicit approval required before installing services or modifying users, firewall, system-wide configs. Health checks and local observability cannot cause unauthorized account actions.

Operational runbook must cover preflight, start offline broker, inspect account status, owner provisioning, approval/revocation, start approved worker, run test, manual review, emergency stop, safe disconnect, restart recovery, artifact promotion, code rollback, credential corruption/re-pairing, evidence export and safe retention. Document what owner sees, exact real commands, expected outputs, exit codes, privilege requirements and what never to paste into AGY. Test each runbook command against mock infrastructure and note live steps not yet executed. Keep worker lifecycle independent: no auto-restart into live when approval expired, kill switch active or identity mismatch. Reconnect only within approved state machine and bounds.

## 8.3 Control Center (optional after functional CLI)

Implement only after mandatory core/testing/security gates. A local read-only engineering dashboard is useful but not a blocker for KageMD or ZoBaileys. Start with HTML or lightweight UI backed by sanitized local API; choose stack after measuring complexity. No public endpoint, external telemetry, credentials, raw message contents or arbitrary command console. Local authentication and authorization still required; prefer owner-only access through verified local mechanism. Agent tool permissions do not grant dashboard operator actions. If adding owner controls, keep them in separately authorized operator interface with confirmation and audit trail.

Required views if built: exact revision/build, feature inventory by orthogonal status, verified context coverage (server/delivery/client), regression history, hypothesis queue, comparison and benchmarks, account masked aliases and health, job/evidence drilldown, manual review pending, kill-switch/approval status, known limitations. Distinguish mock/offline/live results visually; avoid fabricated data in actual dashboard. Demo fixtures must be labeled. Show no phone numbers, credential fields or unrelated conversations. Escape all untrusted strings, avoid raw HTML injection, test access control and XSS; no third-party CDN by default. Accessible compact responsive layout; prioritize usability and evidence over animation. Document optional status if not implemented.

## 8.4 Deliverables and continuity

At minimum deliver runnable local source, audited dependency lockfiles, real CLI documentation, sample offline scenario manifests, synthetic fixtures, schema and migrations, compatibility registry, evidence and diagnosis reports, owner pairing and security runbooks, architecture/API/SDK docs, checkpoint and acceptance reports. Provide an offline-only resume path for blocked live work. No fake placeholders counted as implementations. Mark optional MCP/dashboard/native optimization accurately. Do not call ZoBaileys official or production-ready; no publication, push, or production deployment. Preserve previous Phase 0 report and original feature history.
