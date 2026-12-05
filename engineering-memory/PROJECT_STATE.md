# Project State — Project KAGE Phase 1.5

**Updated:** 2026-12-05T07:10:00Z  
**Workspace Root:** `/home/ubuntu/projects/project-kage-phase-1`  
**Observed Toolchain:** `Node v22.23.4`, `npm 10.9.9`, `linux 7.0.0-1014-aws x64` (`2` CPU) — see `ADR-109`  
**Execution Identity:** `uid=0 (root)` (`OWNER_ACCEPTED_RISK` per `ADR-107`, owner-approved Stage D provisioning + bounded 4h live experiment window)  
**Current Phase 1.5 Status:** **`STAGE_D_PAIRED / READY_FOR_OWNER_LIVE_GROUP_LAB`** (`wa-01..wa-03` linked & connected; `wa-04` observer `PENDING_OWNER`; Live Multi-Account Lab & ZPIL Protobuf Inspector deployed to `https://kgwa.itsfaiz.my.id`)

| Stage / Repo | Status | Verified Artifact / Evidence |
|---|---|---|
| Frozen Baseline (`ZoBaileys`) | **FROZEN (Untouched)** | `git diff ZoBaileys` clean (`exit 0`); `38/38` Jest (`447/447` tests), `zobaileys-stable-0.0.0-dev.0.tgz` (`sha256: 475bc3df...`) |
| **Stage A** — Source Audit & Gap Register | **DONE** | [`PHASE1_5_IMPLEMENTATION_AUDIT.md`](reports/PHASE1_5_IMPLEMENTATION_AUDIT.md), [`PHASE1_5_GAPS.json`](reports/PHASE1_5_GAPS.json) (`GAP-001`..`GAP-016`) |
| **Stage F-offline** — Candidate `0.0.0-dev.2` & U01 Reference | **DONE (`OFFLINE_READY`)** | `worktrees/zobaileys-phase1` (`0.0.0-dev.2`), `40/40` Jest (`453/453`), `zobaileys-candidate-0.0.0-dev.2.tgz` (`3d0dcac8...`), `upstream-u01-bb0a87e032.tgz` (`254f5a11...`) |
| **Stage B** — Real `KageMD` Adapter & Lifecycle | **DONE (`BUG-LIVE-001/002`, `BUG-OFFLINE-001/002`)** | `KageMD` `tsc --noEmit` (`rc=0`), `npm run build` (`rc=0`), `5/5` Vitest (`16/16` tests incl. `resolveLatestWaVersion`, `405` classification, `515` restart, `send.edit`, `send.delete`, `group.metadata`, `onRawMessage`, `read` receipt, opt-in `send.native_flow` relay) |
| **Stage C + Live Web Lab** — `KageLab` Controller, Web UI & ZPIL Protobuf Inspector | **DONE (`VERIFIED_OFFLINE`)** | `KageLab` `tsc --noEmit` (`rc=0`), `npm run build` (`rc=0`), `6/6` Vitest (`17/17` tests incl. 3-engine live bus correlation, closed group creation/discovery, ZPIL wire inspection, cooldowns, and `wa-04` manual review) |
| **Stage G-offline** — `ZPIL` Unknown Fields & TS Profiler | **DONE (`OFFLINE_READY`)** | `ZPIL` `2/2` Vitest (`6/6` tests incl. `100` `fast-check` runs), `generate-reports` (`498` msgs, `174` enums); [`PERFORMANCE_PROFILE.md`](reports/PERFORMANCE_PROFILE.md) |
| **Stage D** — Four-Account Pairing & Live Origin | **PAIRED (`wa-01..wa-03`)** | `/var/lib/kagelab` private custody: `wa-01` (`candidate`), `wa-02` (`stable`), `wa-03` (`upstream`) `CONNECTED`; `live_approved` manifest `apr-83bc4c9e-09b` valid 4h (`allowStateChanges: true`, `minIntervalMs: 10000`, `20/acct/day`); Web UI live at `https://kgwa.itsfaiz.my.id` (`127.0.0.1:3847` via Cloudflare Worker + `kagelab-origin` tunnel) |
| **Stage E / H** — Live Group Matrix & Phase 2 Handoff | **READY FOR OWNER TRIGGER** | Owner starts workers, selects/creates closed `test-group-01`, runs live cross-engine scenarios & `wa-04` manual review on `https://kgwa.itsfaiz.my.id`; Phase 2 Gate remains `NOT_MET` until Stage E & G0–G7 evidence is collected |
