# Next Actions — Project KAGE Phase 1.5

**Current Phase Status:** `STAGE_D_PAIRED / READY_FOR_OWNER_LIVE_GROUP_LAB` (Phase 2 Gate: `NOT_MET`)  
**Workspace Root:** `/home/ubuntu/projects/project-kage-phase-1`  
**Web Control Center:** `https://kgwa.itsfaiz.my.id` (loopback origin `127.0.0.1:3847` behind Cloudflare Worker + `kagelab-origin`)

## 1. Completed Milestones
- Offline hardening & ZPIL baseline: `ZoBaileys` frozen (`38/38` Jest, `447/447`), `worktrees/zobaileys-phase1` (`40/40` Jest, `453/453`), `ZPIL` (`2/2` Vitest, `6/6`), `KageMD` (`5/5` Vitest, `16/16`), `KageLab` (`6/6` Vitest, `17/17`).
- Resolved `BUG-LIVE-001` (`515` restart creds durability) & `BUG-LIVE-002` (`resolveLatestWaVersion` fixing WA Web `status=405` rejection).
- Paired `wa-01` (candidate `0.0.0-dev.2`), `wa-02` (stable `0.0.0-dev.0`), and `wa-03` (upstream `7.0.0-rc14-u01`); `wa-04` registered as `PENDING_OWNER`.
- Implemented & verified Live Multi-Account Lab (`KageLab/src/web/live-lab-service.ts`), sanitized ZPIL Protobuf & Wire Inspector (`KageLab/src/evidence/protobuf-inspector.ts`), 9 curated scenarios (`KageLab/src/scenarios/catalog.ts`), and Neobrutalism UI controls (`KageLab/src/web/ui.ts`, `KageLab/src/web/server.ts`).
- Enabled bounded 4h `live_approved` manifest (`apr-83bc4c9e-09b`, cooldown ≥10s per account, 20 sends/account/day, 60 global/day) with zero autonomous sends executed.

## 2. Ordered Next Actions (Owner-Driven on `https://kgwa.itsfaiz.my.id`)
1. **Start all 3 live workers simultaneously:** Click **`START ALL 3 WORKERS`** so `wa-01`, `wa-02`, and `wa-03` connect in parallel, auto-register masked self-JIDs in private `targets.json`, and begin cross-account detection + ZPIL protobuf inspection.
2. **Prepare closed shared test group (`test-group-01`):**
   - Option A (existing group made from phone): Click **`SCAN GROUPS`** -> select group -> **`SELECT GROUP`**.
   - Option B (create closed lab group automatically): Optionally enter `wa-04` observer E.164 digits (`SAVE WA-04`), then click **`CREATE LAB GROUP`** (adds only `wa-01..wa-04`, never external contacts).
3. **Run live cross-engine protobuf experiments (Stage E0 -> E4):**
   - `MSG-TEXT-001` -> wait ≥10s per account -> `MSG-QUOTE-001`, `MSG-REACT-001`, `MSG-EDIT-001`, `MSG-DELETE-001`, `GRP-META-001`, `MSG-POLL-001`, `RICH-NF-001`, or click **`COMPARE 3 ENGINES LIVE`**.
   - Inspect discovered wire tags, byte sizes, unknown wire fields, and engine diffs via **`INSPECT PROTO`**, and submit `wa-04` visual verification (`PASS` / `PARTIAL` / `FAIL`) in the **Observer Visual Review Queue**.
4. **Halt / Revoke anytime:** Click **`STOP ALL`** or **`EMERGENCY STOP`** (persists kill switch across restarts and disconnects all live workers cleanly without logging out sessions).

## 3. Deferred / Phase 2 Backlog (Do NOT Start Before G0–G7 Pass)
- `TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY`.
- Optional: register `"kagelab"` MCP server in `/root/.gemini/config/mcp_config.json` after Stage E completes.
