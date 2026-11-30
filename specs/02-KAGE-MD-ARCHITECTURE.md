# 02 — System architecture and Kage MD foundation

## 2.1 Workspace and dependency topology

Resolve the real paths, available resources and owner identities first. Proposed workspace:

```text
/root/projects/whatsapp/
  ZoBaileys/                 # existing source, preserve main and Phase 0 ref
  zobaileys-research/        # existing isolated source snapshots
  KageMD/                    # new, local private bot framework
  KageLab/                   # new, local private control plane + workers
  ZPIL/                      # new, offline research tools
  engineering-memory/        # non-secret checkpoint/knowledge artifacts
  worktrees/                 # candidate ZoBaileys builds, isolated revisions
```

Do not assume an unprivileged service can traverse `/root`. Build in the existing workspace but stage audited immutable runtime artifacts in a dedicated directory accessible to the runtime user, outside `/root` if necessary. Request explicit approval for creating service users, `/var/lib` directories, systemd units or other system changes. Provide a local user-mode alternative for offline work; never loosen `/root` permissions to make runtime access convenient. Use a restricted service/broker account for live jobs; preserve local-only boundaries.

Use Node 24 if installed and compatible with all pinned dependencies (verify exact version and upstream support), TypeScript strict, ESM, and a single package manager per project. KageMD imports ZoBaileys through its declared public API; consume a locally built tarball or immutable staging artifact with SHA-256 and exact Git SHA. No registry fallback to an unrelated npm package. For development, a workspace/link is acceptable only in offline mode and documented; live and comparison workers load immutable builds, not mutable source links. KageLab adapters use separate processes for dev/stable/reference; never resolve two engines accidentally through the same package entry or module cache. Reference engine is the audited upstream baseline, not an arbitrary fork; any newer reference is a separate experiment.

```text
AGY (engineering + scoped CLI)
  -> KageLab control broker -> policy / bounded job scheduler
      -> worker dev       -> KageMD adapter -> ZoBaileys candidate
      -> worker stable    -> KageMD adapter -> ZoBaileys last known good
      -> worker reference -> thin upstream adapter -> pinned Baileys
      -> manual observer  -> official client (owner)
  <- sanitized events / evidence / reports
ZPIL -> candidate hypotheses -> offline tests -> reviewed candidate builds
```

All runtime workers report their exact loaded build/version/digest on startup; fail closed on mismatch. No ZoBaileys dependency on KageMD, KageLab or ZPIL; no KageMD normal-runtime dependency on lab packages. KageLab imports only published-internal contracts and adapters, not private implementation files unless an explicit diagnostic hook is required and audited. Shared contracts may be a tiny local typed package if it avoids cycles; keep SQLite ownership in KageLab.

## 2.2 Kage MD runtime contract

Build a real bot foundation, not a demo with a monolithic handler. Proposed structure (adapt to verified code and explain differences):

```text
KageMD/
  src/core/{runtime,lifecycle,event-bus,context,errors,config}/
  src/{connection,session,messaging,middleware,commands,permissions}/
  src/{plugins,storage,scheduler,observability,security,adapters}/
  plugins/                  # audited local examples only
  tests/{unit,integration,contracts,fixtures}/
  docs/                     # API, plugin SDK, configuration, runbook
  AGENTS.md
```

- **Lifecycle:** explicit states STOPPED, STARTING, CONNECTING, READY, DEGRADED, STOPPING, FAILED, NEEDS_PAIRING. Integrate the actual ZoBaileys lifecycle API after inspecting it. One owner for reconnect logic: avoid wrapping upstream reconnect with a second competing loop. Propagate AbortSignal, deadlines, typed failure causes; single-flight starts/stops, no orphan timers/listeners. Auth loss requires manual re-pairing, not endless reconnect.
- **Engine adapter:** a narrow typed contract exposing connect, close (disconnect without logout), health, subscribe, send supported feature via validated structured input, operation result and capabilities. Separate owner-only logout/reset. Adapters map actual upstream/ZoBaileys signatures; unsupported capabilities are explicit results, not fake implementations. Do not expose a generic raw-node/relay function to lab jobs.
- **Message/event pipeline:** immutable normalized envelope, preserve required opaque wire bytes when justified and authorized; no blanket decode/re-encode. Distinguish sent/received/ack/interactions; do not treat own echo as recipient delivery. Support JID/PN/LID via existing resolver, preserve identity namespaces; never guess a recipient or resolve arbitrary phone numbers. Typed event bus with scoped subscriptions, bounded queues, per-chat ordering when required, dedup and failure isolation. No automatic replies to unexpected incoming chats in lab mode.
- **Commands:** typed context (message, chat, sender, capabilities, signal, reply), aliases, argument parser, middleware order, permissions, timeout, error mapping. In normal mode, owner/operator/admin/user role checks are explicit; fail closed on missing identity or permission. Lab mode disables general command dispatch and unsolicited responses; use an out-of-band test adapter. Implement harmless local example commands for smoke tests (e.g. help/status/echo to authorized chat) without external dependencies.
- **Plugin SDK:** TypeScript core + trusted JavaScript ESM plugins with versioned manifest, ID, version, entrypoint, commands, event subscriptions, required capabilities/permissions, lifecycle hooks, and cleanup. Validate manifests before load; pin local plugin list. No eval, unreviewed remote plugins, arbitrary imports from incoming messages, automatic downloads, or unsafe hot reload. In-process plugin execution is trusted code, not a sandbox. For untrusted plugins, use separate process/container and restricted capability RPC or defer support. Hot reload optional after lifecycle tests prove unload safety.
- **Storage:** repository interface, SQLite WAL if appropriate for metadata, migrations and transactions, bounded caches. Session credentials handled separately by auth adapters; do not store them in general bot DB. Default no persistent chat history or real message bodies. Keep business logic out of ZoBaileys. No billing, public pairing website, or KanjutGede REST API integration unless separately requested.
- **Observability:** structured Pino or equivalent, redacted default, correlation IDs, metrics, bounded logging, safe errors; no external telemetry by default. Use OpenTelemetry locally only if it solves a measured need. Health output includes lifecycle, build SHA, reconnect count, queue depth, resource use; never credentials or raw message content.

Use Zod or a comparably audited validator, Commander or an equivalent minimal CLI parser, and a test runner compatible with existing repo conventions (Vitest is a proposed default for new packages, not a reason to replace working tests). Property-based tests with fast-check or equivalent. Prefer existing Node APIs when sufficient.

## 2.3 Required contracts (illustrative types, implement and version)

```ts
type AccountId = 'wa-01' | 'wa-02' | 'wa-03' | 'wa-04';
type EngineRole = 'candidate' | 'stable' | 'upstream' | 'observer';
interface BuildIdentity { engine: string; commit: string; digest: string; version: string }
interface OperationContext { runId: string; caseId: string; signal: AbortSignal; deadlineMs: number }
interface CapabilityResult { featureId: string; availability: 'supported' | 'unsupported' | 'unknown'; reason?: string }
interface RuntimeAdapter {
  readonly build: BuildIdentity;
  start(ctx: OperationContext): Promise<void>;
  stop(ctx: OperationContext): Promise<void>; // no logout
  capabilities(): Promise<CapabilityResult[]>;
  subscribe(handler: (event: NormalizedEvent) => void): () => void;
  perform(request: ValidatedOperation, ctx: OperationContext): Promise<OperationResult>;
}
```

`ValidatedOperation` is a closed discriminated union of audited feature-specific inputs, scoped to known account/test-object aliases. `NormalizedEvent` contains allowlisted fields only for cross-process use. `OperationResult` distinguishes rejected-before-dispatch, dispatched, accepted, delivered (evidence required), failed, and unknown outcome. No free-form JS or raw protocol payloads in these contracts. Input validation at every trust boundary, not just compile time. Use bounded IPC and serialization. Tests must check that malformed inputs fail before any side effect.

## 2.4 Vertical slice first

Before expanding all features, demonstrate one offline flow: local pinned library import -> KageMD lifecycle -> synthetic message -> typed event -> permission-gated command or test adapter -> mock send -> sanitized result -> clean shutdown. Verify two concurrent mock workers cannot read each other's state, same-session double-start is rejected, normal bot mode works without lab dependencies, and a broken plugin does not crash the runtime. Document exact commands and tests. This is a gate before account provisioning, not a live smoke test.
