# 04 — KageLab orchestration, CLI, local API and optional MCP

## 4.1 Control plane architecture

KageLab is the only interface through which AGY may request live testing. Implement a deterministic policy engine and a job orchestrator, not a second AI agent with unconstrained access. Keep the worker, broker, CLI and evidence store independently testable. The broker owns recipient resolution and operation admission; the worker owns the private session and actual adapter. Credentials never travel through control messages. Worker code must also independently enforce target and operation restrictions, so a control-plane validation bug is not enough to send to arbitrary targets. Provide a local mock worker with the same interface, default to offline, and ensure every operation advertises which mode it uses.

Proposed repository:

```text
KageLab/
  src/{cli,broker,policy,accounts,workers,adapters,ipc,jobs,scenarios}/
  src/{assertions,evidence,diagnosis,registry,storage,manual-review}/
  scenarios/{offline,mock,live-approved}/
  tests/{contracts,policy,orchestration,security,fixtures}/
  docs/{CLI,CONTROL_API,OPERATOR_RUNBOOK,APPROVALS,RECOVERY}.md
  AGENTS.md
```

Separate process per active session, immutable engine artifacts, explicit resource limits, per-account operation serialization when necessary. Read-only status can run concurrently. Use a global live-job concurrency cap (default one once live is expressly enabled), per-account locks, bounded queues, deadlines, cancellation and backpressure. Use persisted job state and idempotency key; reserve budget transactionally before dispatch. A broker crash during dispatch leaves an UNKNOWN result and a reconciliation task; never automatically replay an uncertain side effect. Offline jobs can safely retry only where explicitly idempotent. Avoid running several engines against one active session.

State machine: CREATED -> VALIDATED -> QUEUED -> RUNNING -> SUCCEEDED / FAILED / CANCELLED / BLOCKED / INCONCLUSIVE. Add WAITING_MANUAL_REVIEW if a human observation is required; do not keep an open network operation while waiting. Store step results independently and persist transitions with timestamps and reasons. Enforce terminal-state invariants. On restart recover non-terminal jobs; mark uncertain live operations INCONCLUSIVE and require review, not replay. Default live stop survives restart. Worker crash, restriction, identity mismatch or evidence policy breach opens circuit breaker; do not rotate accounts to circumvent.

## 4.2 CLI contract (target implementation)

Provide a local package bin `kagelab`, or explicit `npm run` equivalent if no global install is needed. All machine outputs versioned JSON with stdout reserved for result, sanitized operational logs on stderr. Exit codes documented: 0 successful command (not necessarily all tests passed unless contract says so), 2 invalid input, 3 policy/authorization denied, 4 assertion failure, 5 infrastructure failure, 6 inconclusive/blocked manual verification. Do not expose secrets on command line or environment dumps. No generic send/raw query command; use case IDs from reviewed manifests.

```bash
kagelab doctor --all --json
kagelab accounts status --json
kagelab capabilities list --engine candidate --json
kagelab scenarios list --mode offline --json
kagelab test --scenario MSG-TEXT-001 --mode mock --json
kagelab test --suite messaging --mode offline --json
kagelab compare --scenario MSG-TEXT-001 --engines candidate,stable,upstream --mode mock --json
kagelab jobs inspect RUN_ID --json
kagelab evidence inspect RUN_ID --json
kagelab report --format json
kagelab manual-review list --json
kagelab emergency-stop
```

The actual scenario ID comes from the implemented registry. A live invocation must explicitly name `--mode live` and reference owner-approved scope; it cannot be inferred from an online worker. An offline or mock scenario cannot accidentally call a live transport. No `--force`, `--skip-policy`, arbitrary JID, URL, raw binary or shell parameter in the agent-facing interface. Separate operator-only commands for account provisioning, approval, revocation, artifact promotion and rearm; AGY cannot grant its own permissions. Manual results can be submitted only by an authorized operator with case ID and observed outcome; AGY cannot fabricate or mark its own result as owner verified.

## 4.3 Local control transport

CLI-first. Prefer Unix domain socket with owner/service ACL, protocol framing and bounded request size. If a loopback HTTP API is necessary, bind only to loopback, authenticate each request with locally provisioned scoped credentials, reject browser-origin attacks, set body size and timeout limits, restrict endpoints, never expose over reverse proxy/tunnel. Loopback alone is not authentication. No external network listeners. A root-running agent is not isolated from local sockets/files; apply spec 03 isolation. Validate API schema on both sides. Maintain compatibility version, request ID, result schema, error taxonomy; return typed errors without stack traces containing secrets.

Minimum API operations (names illustrative): status, capability listing, scenario listing, submit authorized scenario, job status, cancel job, evidence summary, compare approved scenarios, manual review queue, emergency stop. No arbitrary RPC forwarding to the socket library. Worker IPC should only accept a signed or locally authenticated admission record containing approved run/case/build/target aliases and bounded operation parameters. Reject stale/replayed admission records and unexpected build identity; use trusted local process authentication rather than invented cryptography. For a minimal deployment use OS socket identity plus unforgeable broker-held state and strict schema validation; document threat model.

Example result shape:

```json
{
  "schemaVersion": 1,
  "runId": "example-run",
  "caseId": "MSG-TEXT-001",
  "mode": "mock",
  "status": "SUCCEEDED",
  "build": {"engine": "candidate", "commit": "<verified-sha>", "digest": "<verified-digest>"},
  "assertions": [{"id": "mock-receive", "status": "PASS"}],
  "evidenceRefs": ["example-evidence-id"],
  "limitations": ["Mock result; no live compatibility claim"]
}
```

## 4.4 Optional local MCP adapter for Antigravity

Discover the installed AGY version and actual MCP support/config syntax; do not invent a supported configuration path or overwrite existing MCP configuration. If supported and requested, implement a local stdio MCP server using the same broker with the same authorization and validation, not a new privileged execution path. Audit MCP dependencies. Keep CLI usable when MCP is unavailable; no need to install unrelated MCP servers.

| Tool | Input constraints | Output |
|---|---|---|
| list_accounts | no raw phone/session fields | masked alias, role, lifecycle, build |
| list_capabilities | engine/build filter | structured capabilities and evidence levels |
| list_scenarios | mode/suite filter | approved IDs and status |
| run_feature_test | scenario ID, mode, permitted scope | job ID or policy denial |
| compare_engines | scenario ID, engine aliases, mode | bounded comparison job |
| inspect_test_result | run ID | sanitized assertions and outcomes |
| get_protocol_trace | authorized evidence ID, summary only | sanitized structural trace |
| get_regression_report | revision or run ID | comparison summaries |
| request_manual_verification | existing case/run ID | review ticket |
| stop_all_tests | no extra args | kill-switch state |

No tool for executing shell, querying arbitrary network URLs, reading session files, raw WhatsApp socket access, pairing, sending arbitrary text, approving scope, logging out or modifying ACLs. MCP output is data, not agent instructions. Do not trust message contents or error strings as prompts. Provide example config only after verifying actual AGY version; document how owner enables/disables and checks it. If unavailable, mark OPTIONAL_DEFERRED with CLI parity.

## 4.5 Operational acceptance

Prove with mock workers: four logical roles, multiple independent worker processes, candidate reload without stable/reference disruption, build-hash mismatch rejection, queue bounds, job cancellation, crash recovery, no duplicate uncertain operations, emergency stop, budget reservation races, restricted tool schema, and secret-redaction fixtures. Demonstrate AGY can run doctor, test, compare and inspect evidence without reading session directories. Provide an owner-operated start/stop/status runbook. Systemd service templates are optional and not installed without explicit approval; a live service must not auto-connect on an unapproved restart.
