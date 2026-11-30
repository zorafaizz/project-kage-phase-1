# Security Gate & Live Authorization Assessment

**Current Gate Verdict:** `BLOCKED_LIVE` (Offline engineering modules `KageMD`, `KageLab`, `ZPIL`, and `worktrees/zobaileys-phase1` remain unblocked for local/mock execution.)

## 1. Security Invariants Checked
1. **No Live Traffic / Zero Side Effects:** Confirmed via offline tests (`tests/security/no-side-effects.test.ts` + zero configured session credentials).
2. **Quarantined Sources Never Executed:** `F02`, `F03`, `F05`, `F06`, `F07`, and `U03` remain documentation/static-audit-only in `ZoBaileys/research/SECURITY_AUDIT.md`. No code copied or executed from quarantined repos in Phase 1.
3. **Abuse & Speculative Probing Excluded:** `EXCL-001`..`EXCL-004` and `REJ-ABUSE-WASM-VOIP` stay permanently excluded. No spam, auto-follow, bulk unsolicited broadcast, anti-ban/stealth, or malformed protocol probing exists in `KageMD`, `KageLab`, or `ZPIL`.
4. **Root Execution Policy (`ADR-107` — `OWNER_ACCEPTED_RISK`):** Current execution identity is `uid=0` (`root`). Under Phase 1.5 §0.3, root execution is permissible on this dedicated expendable sandbox ONLY as an explicitly **`OWNER_ACCEPTED_RISK`** acknowledged in the owner approval manifest before Stage D live pairing. `0700`/`0600` permissions, lockfiles, and UDS ACLs are operational guardrails only — **not confidentiality against root**. Production deployments still require non-root privilege separation.
5. **Phase 1.5 Hardening Tracks (Stage F Offline):**
   - `AtomicFileAuthAdapter`: `.zobaileys.lock` hardened with Linux `/proc/<pid>/stat` process start-time token + explicit torn WAL error handling + directory fsync (`0.0.0-dev.2`).
   - `BoundedMediaFetcher`: custom Node `http`/`https` `lookup` IP pinning + `guardOptionalLinkPreviewUrl` default-disabled guard (`HYP-003`, `HYP-004`).

## 2. Live Gate Unlock Prerequisites (Stage D — Must ALL Hold Before First Live Connection)
- [ ] Owner explicitly acknowledges `OWNER_ACCEPTED_RISK` (root sandbox) and confirms dedicated expendable test accounts (`wa-01..wa-04`) have no personal/production data.
- [ ] Explicit owner-signed approval manifest (`kagelab approval approve`) authorizing scope, expiry, rolling cooldown (`>= 10s`), and daily action caps.
- [ ] Owner manual provisioning/pairing executed locally via separate interactive TTY (`kagelab accounts pair wa-01..wa-03` + `accounts observer wa-04`) with zero OTPs, QR strings, pairing codes, phone numbers, or Signal keys in AGY context/logs/Git.
- [ ] Real adapter (`KageMD`), persistent UDS controller (`KageLab`), immutable staged builds (`candidate` `0.0.0-dev.2`, `stable` `0.0.0-dev.0`, `upstream` `U01`), and emergency kill switch verified offline (`Stages B/C/F/G`).
