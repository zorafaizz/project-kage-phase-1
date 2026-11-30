# 03 — Four-account lab, session custody, pairing and live authorization

## 3.1 Role assignment

Owner may supply four dedicated registered accounts, not production accounts. No numbers have been provided to this prompt. Treat account availability as unverified until the owner provisions them locally. Registration, SMS/OTP and device-link authorization remain owner-operated; do not automate account creation or verification. Four phone numbers do not imply four supported official-client installations or four simultaneous pairings; verify the devices and linked-device availability.

| Alias | Default role | Engine | Purpose |
|---|---|---|---|
| WA-01 | Alpha / candidate | Exact audited ZoBaileys candidate | Bounded new implementation verification |
| WA-02 | Beta / stable | Frozen last-known-good ZoBaileys | Regression comparison, receive test messages |
| WA-03 | Reference | Pinned audited WhiskeySockets upstream | External behavior reference |
| WA-04 | Observer | Official WhatsApp app operated by owner | Rendering, interaction and recipient verification |

Default HYBRID mode: 3 linked-device workers and 1 official-app observer. WA-04 does not need a Baileys session. Optional FULL mode: all four may have separate linked sessions if permitted, with WA-04 still using its official app for visual checks. Do not replace the official observer with a second parser and call that visual validation. If no device supports WA-04, explicitly mark rendering blocked. Rotate roles only through an approved, documented crossover procedure; do not rotate accounts to bypass limits. Account A/B differences are potential confounders, not proof of library defects.

## 3.2 Session boundary and custody

Proposed private runtime layout (actual location chosen after environment audit and approval):

```text
/var/lib/kagelab/                 # or dedicated private user-state dir
  sessions/wa-01/                 # owner/runtime-only
  sessions/wa-02/
  sessions/wa-03/
  sessions/wa-04/                 # only when full mode approved
  state/                          # lab SQLite + migration data
  evidence/                       # sanitized, retention managed
  config/                         # private alias mapping and policy
/run/kagelab/                     # private Unix sockets and locks (or XDG_RUNTIME_DIR)
```

Use dedicated service identities and restrictive directories/files (e.g. 0700/0600 as applicable), no Git tracking, no plaintext dumps, no credentials in environment listings or command arguments. Encrypt session storage at rest with vetted adapter when supported; key lives outside encrypted files under owner-controlled custody, never adjacent in a repo or model prompt. Document limitations of at-rest encryption against compromised running process. Use `AtomicFileAuthAdapter` only after crash consistency review; build a compatible audited upstream adapter for WA-03 rather than copying or converting credentials between engines blindly. One account/session per active worker; acquire an interprocess lock before reading credentials. A restarted process must not start a second connection while the previous one lives. Fail closed on lock ambiguity, corruption or unexpected identity. Disconnecting is not logging out. Do not auto-delete or reset auth on errors.

**AGY isolation:** if AGY is running as root it can read any local file, change policy and bypass socket ACLs. A chmod or secret-redaction policy alone is insufficient. Owner should run live runtime under a separate unprivileged service account and invoke AGY's live-control path from a restricted identity/sandbox with no root/sudo and no session mount. Ideally separate control environment from credential host if needed. Owner may operate privileged deployment and pairing themselves. Do not give AGY arbitrary execution inside the credential process. If enforceable separation cannot be achieved, do not claim security isolation; keep live disabled until owner resolves it. Offline development may continue as root in the current project without accessing live credentials.

## 3.3 Local pairing workflow

Implement owner-only commands, exact syntax may change but document it:

```bash
kagelab accounts setup --mode hybrid        # config only, no network by default
kagelab accounts pair wa-01 --method code    # owner-operated interactive TTY
kagelab accounts pair wa-02 --method qr
kagelab accounts pair wa-03 --method code
kagelab accounts observer wa-04              # register alias + device context
kagelab accounts status --json               # redacted metadata only
```

These are targets, not existing commands. Pairing gate must be passed before the commands may contact WhatsApp. Verify actual supported library pairing methods, official-client flow and service permissions at execution time. For a code pairing flow, prompt the owner locally for number using an interactive TTY or owner-operated interface, normalize and validate input locally; invoke only the verified library API; show the temporary code only on the owner's terminal. For QR, display locally only, never in AGY logs/terminal transcripts, screenshots sent to the model, or web-accessible page. Owner opens official WhatsApp linked-device flow and completes link. No automated OTP input, no sharing codes via chat, no automated acceptance of linked-device prompts. Do not run pairing in AGY's captured terminal session; separate owner terminal required.

Pair **sequentially** and verify the newly linked identity against the owner-entered alias before next account; prevent alias swapping. Show only masked identity in status. Persist credentials only through the private adapter. On timeout, cancel and clean temporary state without deleting valid existing state; require explicit retry. After linking, verify health with permitted minimal checks and confirm owner review of the device in the official app. Start workers together only after individual health passes. Record build, account alias, state, device/client context and pairing timestamp (no phone number or secrets in engineering memory).

Account lifecycle: UNPROVISIONED -> PENDING_OWNER -> PAIRING -> CONNECTED -> READY / DEGRADED -> DISCONNECTED / NEEDS_PAIRING / RESTRICTED. A restricted or unexpected account state trips the circuit breaker. No automatic re-pairing. Owner-only unlink/logout and credential purge after confirmation; record redacted audit event. Do not use existing Rayah, production, or other projects' sessions.

## 3.4 Live safety policy, permission and approval manifest

Live mode must default OFF at build, process startup and after restart. Owner must separately approve the specific scope and service authorization; verify applicable WhatsApp terms and any necessary permission. If actual interaction through an unofficial client is not permitted, use mock environment and official authorized interfaces only; do not treat ownership or pairing as a waiver. Approval expires; no broad indefinite permissions. Example manifest (illustrative, deliberately disabled):

```json
{
  "schemaVersion": 1,
  "mode": "disabled",
  "approvalId": null,
  "expiresAt": null,
  "accounts": ["wa-01", "wa-02", "wa-03", "wa-04"],
  "allowedTargets": [],
  "allowedScenarioIds": [],
  "maxOperationsPerRun": 0,
  "maxOperationsPerAccount": 0,
  "maxConcurrentLiveJobs": 1,
  "retryBudget": 0,
  "allowStateChanges": false
}
```

Owner-operated broker validates approval identity, exact scenario version/build hash, accounts, recipients/test-object aliases, permitted operations, expiry, budgets and explicit authorization evidence. Store phone/target mapping privately outside AI context. Owner provisions approved test objects (e.g. dedicated group with only consenting test accounts); no auto-join/follow/invite. Do not enumerate unknown accounts, contacts or groups. Test data synthetic, no third-party messages. All state-changing operations need explicit scope and cleanup policy; high-impact operations require separate confirmation. Limits are conservative safety ceilings chosen by owner in light of permitted service use, not a means to evade enforcement. Treat any unknown recipient, restriction, authorization error, expired approval, lost lock, policy failure, or unexpected output as a stop condition. Never switch accounts or alter fingerprints to continue a denied operation.

Only pre-reviewed scenario templates may be invoked. The broker rechecks policy immediately before dispatch, atomically reserves operation budget and target lock, and records outcome. Reconcile uncertain sends via existing permitted events; no automatic duplicate send. Kill switch persists across restart, denies new live operations, cancels queued work and stops/isolates in-flight jobs safely (already transmitted operations cannot be undone). Owner-only rearm after review. Test emergency stop, policy denial, missing permissions, budget exhaustion, expired approval, out-of-scope recipient, concurrent jobs and unexpected input offline before enabling live mode.

## 3.5 Account provisioning acceptance

Deliver a local owner runbook, masked status output, isolated auth adapters, interprocess lock tests, redaction tests, permission/ownership verification, approval manifest validator, emergency-stop tests, and a real dry run using fake accounts. If only 1/2/3 accounts become available, reduce matrix explicitly; do not fabricate four-account coverage. Live pairing and testing are optional conditional milestones; report blocked if authorization, official-client availability or secure runtime isolation is missing.
