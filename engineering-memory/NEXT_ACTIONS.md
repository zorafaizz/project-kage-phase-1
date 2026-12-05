# Next Actions — Project KAGE Phase 1.5

**Current Phase Status:** `OFFLINE_READY / BLOCKED_LIVE` (Phase 2 Gate: `NOT_MET`)  
**Workspace Root:** `/home/ubuntu/projects/project-kage-phase-1`  
**Owner Gate Required Before Any Network Connection:** **Stage D — Owner Authorization & Four-Account Provisioning**

## 1. Completed Offline Backlog (Stages A, B, C, F-offline, G-offline)
- Revalidated all 3 immutable tarballs (`zobaileys-stable-0.0.0-dev.0.tgz`, `zobaileys-candidate-0.0.0-dev.2.tgz`, `upstream-u01-bb0a87e032.tgz`) via `sha256sum`.
- Repaired `BUG-OFFLINE-001` & `BUG-OFFLINE-002` in `KageMD/src/adapters/real-zobaileys-adapter.ts` (early connect error preservation across `startForPairing` -> `waitForConnected`, Zod defaults propagation via `op`, `quoteId` option forwarding).
- Repaired `BUG-OFFLINE-003`..`BUG-OFFLINE-006` in `KageLab` (out-of-repo atomic staging `ensureImmutableEngineStaged`, `persistent-worker.ts` `send.native_flow` schema & manifest binding revalidation & `ambiguous` -> `INCONCLUSIVE` mapping, UDS `scenario.run` SQLite persistence, CLI `workers start/stop`, `test --from/--to`, `evidence latest/purge`, `report --format md`, and MCP sanitization/kill-switch propagation).
- Rebuilt & re-verified all 5 packages offline (`ZoBaileys` frozen untouched, `worktrees/zobaileys-phase1`, `KageMD`, `KageLab`, `ZPIL`), regenerated ZPIL reports and `PERFORMANCE_PROFILE.{json,md}`, and generated `FEATURE_COMPATIBILITY_MATRIX.json`.

## 2. Ordered Next Actions (Requires Owner Participation at Stage D)

### Priority 1 — Owner Stage D Preflight & Provisioning (Local Private TTY Only)
1. **Owner reviews residual root trust (`ADR-107`) & WhatsApp Terms:**
   - Sandbox runs as `uid=0 (root)`; file permissions (`0700`/`0600`) and UDS ACLs prevent accidental contamination only and **cannot isolate secrets from root**.
   - Confirm four dedicated, expendable test accounts (`wa-01..wa-04`) contain **zero** personal or production chats/sessions.
2. **Owner initializes private state root (`/var/lib/kagelab`) outside Git and signs provisioning approval:**
   ```bash
   cd /home/ubuntu/projects/project-kage-phase-1/KageLab
   npm run kagelab -- --state-dir /var/lib/kagelab doctor --all --json
   npm run kagelab -- --state-dir /var/lib/kagelab accounts setup --mode hybrid
   npm run kagelab -- --state-dir /var/lib/kagelab approval approve \
     --mode provisioning \
     --ttl-hours 4 \
     --accept-root-risk \
     --confirm-terms \
     --confirm-dedicated-accounts
   ```
3. **Owner sequentially links accounts in private interactive TTY (NEVER paste numbers, codes, QR, or `creds.json` into AGY):**
   ```bash
   npm run kagelab -- --state-dir /var/lib/kagelab accounts pair wa-01 --method code
   npm run kagelab -- --state-dir /var/lib/kagelab accounts pair wa-02 --method qr
   npm run kagelab -- --state-dir /var/lib/kagelab accounts pair wa-03 --method code
   npm run kagelab -- --state-dir /var/lib/kagelab accounts observer wa-04 --device "official-client-owner"
   npm run kagelab -- --state-dir /var/lib/kagelab accounts status --json
   ```
   *(If `wa-01` already saved `registered: true` `creds.json` prior to a `515` restart, resume via `accounts resume wa-01` instead of deleting creds.)*

### Priority 2 — Stage E Progressive Live Verification (`E0` -> `E5`)
1. Owner maps allowlisted target JIDs locally (`accounts target wa-02 "<WA02_E164>@s.whatsapp.net"`) and issues scoped `live_approved` manifest (`--mode live_approved --ttl-hours 2 --scenarios MSG-TEXT-001 --targets wa-01,wa-02,wa-03,wa-04`).
2. Start persistent UDS controller (`controller start`) and start approved workers (`workers start wa-01 --engine candidate --mode live`, etc.).
3. Execute bounded waves strictly sequentially after each gate passes:
   - **E0 Connection:** `LIFE-HEALTH-001` & orderly stop/resume without duplicate locks.
   - **E1 Text:** `MSG-TEXT-001` (`candidate -> stable`, `stable -> candidate`, `reference -> candidate`, `candidate -> observer`).
   - **E2 Media / E3 Interactive / E4 Group / E5 Sync:** Only after explicit scenario manifest approval and owner `wa-04` manual review (`manual-review submit`).

### Priority 3 — Stage H Finalization & Optional Items
- Re-evaluate `G4`, `G5`, `G6 (Live)`, and `G7` after Stage E completes.
- **Neobrutalism Web Control Center (`kgwa.itsfaiz.my.id` — `ADR-110`):** Implemented and verified offline (`KageLab/src/web/*`, `KageLab/cloudflare-worker/*`). To publish to `kgwa.itsfaiz.my.id`, owner runs `kagelab web init-auth --generate-origin-secret`, starts `kagelab web start --host 127.0.0.1 --port 3847 --require-origin-secret` behind an HTTPS origin tunnel (e.g. `cloudflared`), runs `wrangler login` + `wrangler secret put ORIGIN_URL` + `wrangler secret put ORIGIN_SHARED_SECRET`, and runs `wrangler deploy`.
- **Optional (Owner-approved only):** Add `"kagelab"` entry to `/root/.gemini/config/mcp_config.json` per [`AGY_MCP_INTEGRATION_REPORT.md`](reports/AGY_MCP_INTEGRATION_REPORT.md).
- **Deferred Backlog (Phase 2, do NOT start before G0–G7 pass):** `TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY`.
