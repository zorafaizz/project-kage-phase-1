# Architectural & Engineering Decisions (`engineering-memory/DECISIONS.md`)

- **ADR-101 — Immutable Phase 0 Tag & Worktree Isolation (`2026-11-29`):**  
  `ZoBaileys/main` (`fef7fa628afd156111dfc9e6b73ea64e4c031dc8`) is tagged `phase0-baseline-fef7fa6` and packed to `artifacts/zobaileys-stable-0.0.0-dev.0.tgz`. All Phase 1 fixes to ZoBaileys run exclusively inside local Git worktree `worktrees/zobaileys-phase1` (`phase1-dev`). No force-push, no destructive reset, no live push.
- **ADR-102 — `node:sqlite` Built-in Engine Over External/Native SQLite (`2026-11-29`):**  
  Verified `node:sqlite` (`DatabaseSync`) is available natively in `Node v24.22.3` while `sqlite3` CLI is absent and native addons (`better-sqlite3`) add build/ABI friction. Both `KageMD` and `KageLab` use `node:sqlite` in WAL mode with zero extra native dependencies.
- **ADR-103 — Strict Workspace Boundaries & Separate Package Trees (`2026-11-29`):**  
  `ZoBaileys` remains a pure client library (no bot/lab imports); `KageMD` consumes `file:../artifacts/zobaileys-stable-0.0.0-dev.0.tgz` and stays independent of `KageLab`/`ZPIL`; `KageLab` enforces policy, budget, and custody boundaries in child-process workers; `ZPIL` runs offline protocol research with `protobufjs@7.5.6` and `fast-check`.
- **ADR-104 — Default `BLOCKED_LIVE` Custody Policy Under Root (`2026-11-29`):**  
  Because execution runs as `uid=0` (`root`), file permissions alone cannot isolate WhatsApp credentials from the AI runtime. Live mode remains blocked (`BLOCKED_LIVE`) until an unprivileged worker identity, owner manual pairing, and signed owner approval manifest exist.
- **ADR-105 — Orthogonal Feature Registry & Exclusion Semantics (`2026-11-29`):**  
  Separate `implementation_status`, `exposure`, `offline_verification_status` (`EXCLUDED_VERIFIED` for `REJ-ABUSE-WASM-VOIP`), `live_status`, and `client_rendering_status` so excluded safety guards are never counted as supported capabilities.
- **ADR-106 — Dual Protobuf Unknown-Field Policy (`2026-11-29`):**  
  Reproduced `protobufjs@7.5.6` unknown-field loss (`7` -> `4` bytes) in `ZPIL`. Retain `protobufjs@7.5.6` default behavior for normal outbound builders (`498` types intact, zero rewrite risk) while providing bounded `UnknownFieldSidecar` / immutable `rawBytes` (`ZPIL/src/schema/unknown-fields.ts`) with strict non-override invariant for authorized pass-through boundaries.
- **ADR-107 — Phase 1.5 Root Execution Policy: `OWNER_ACCEPTED_RISK` (`2026-11-29`):**  
  Supersedes the Phase 1 hard non-root blocker strictly for this dedicated development sandbox per Phase 1.5 §0.3. Running AGY as `root (uid=0)` means filesystem modes (`0700`/`0600`), PID/lock separation, UDS ACLs, and at-rest encryption mitigate accidental cross-session accidents ONLY and **do not isolate credentials or tamper control from root**. Requires explicit owner acknowledgement in the approval manifest before Stage D live pairing; expendable dedicated test accounts only; production still requires non-root privilege separation.
- **ADR-108 — TypeScript-Only Persistent Controller, UDS IPC & Immutable Staged Runtimes (`2026-11-29`):**  
  All runtime, orchestration, worker, pairing, MCP, and profiling logic stays strictly in TypeScript ESM on Node.js 24. `KageLab` manages persistent worker child processes over local Unix-domain socket IPC loading immutable SHA-verified staged copies of `candidate`, `stable`, and untouched `upstream` (`U01`).


