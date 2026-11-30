# Security Revalidation Report (`Phase 1.5`)

**Date:** 2026-11-29T21:48:00Z  
**Execution Identity:** `uid=0 (root)` (`OWNER_ACCEPTED_RISK` per `ADR-107` / Phase 1.5 §0.3)

## 1. Root Trust Model Distinction (`OWNER_ACCEPTED_RISK` != Technical Isolation)
- Under Phase 1.5 §0.3, AGY operates as `root` inside this dedicated sandbox.
- File modes (`0700`/`0600`), separate child PIDs, Linux `/proc/<pid>/stat` lock tokens, Unix-domain socket ACLs (`0600`), and per-file SHA-256 staging integrity checks reduce accidental cross-session mixing and corruption ONLY. **They do NOT isolate secrets or tamper control from a root process.**
- Stage D live authorization requires explicit owner acknowledgement (`--accept-root-risk`), dedicated expendable test accounts with no production/personal sessions, and reviewed WhatsApp Terms.

## 2. Hardening, Lint & Supply-Chain Findings
- **ESLint Fix (`0.0.0-dev.2`):** `eslint.config.mts` updated with explicit `files: ["src/Extensions/**/*.ts"]` preserving strict `@whiskeysockets/eslint-config` + prettier rules; `npm run lint:extensions` exits `0`.
- **Auth Custody Hardening (`0.0.0-dev.2` + `KageMD`):**
  - `.kagemd-session.lock` and `.zobaileys.lock` both validate `{ pid, procStartTicks }` from Linux `/proc/<pid>/stat` against PID reuse.
  - Torn or corrupt `.tx-wal.json` triggers fail-closed `ZoBaileysError(ERR_STORAGE_TX)` requiring manual intervention rather than silent deletion.
- **SSRF & Optional Dependency Mitigation:**
  - `BoundedMediaFetcher` pins resolved validated IP per hop via custom `http`/`https` `lookup`; `guardOptionalLinkPreviewUrl` disables `link-preview-js <=4.0.3` (`GHSA-4gp8-rjrq-ch6q`, `GHSA-cpjf-6666-r8fx`) unless explicitly opted in AND SSRF-validated.
- **Advisories & GPL-3.0:** `27` audit entries remain scoped to dev (`jest`, `release-it`, `typedoc`) and optional `link-preview-js`; `libsignal@^6.0.0` (GPL-3.0) constraint stays documented with `private: true` (zero publication).
- **Quarantined Sources:** `F02`, `F03`, `F05`, `F06`, `F07`, `U03` remain unexecuted.
