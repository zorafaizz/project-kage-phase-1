# Next Actions — Project KAGE Phase 1.5

**Current Phase Status:** `STAGE_E_GROUP_WAVE_IN_PROGRESS` (Phase 2 Gate: `NOT_MET`)  
**Workspace Root:** `/home/ubuntu/projects/project-kage-phase-1`  
**Web Control Center:** `https://kgwa.itsfaiz.my.id` (`pid=275399` on `127.0.0.1:3847`, Cloudflare Worker + `kagelab-origin`)

## 1. Completed in Latest Iteration
- Expanded `KageMD` (`contracts.ts`, `real-zobaileys-adapter.ts`) and `KageLab` (`catalog.ts`, `live-lab-service.ts`, `server.ts`, `ui.ts`, `features.ts`) to support 21 curated scenarios routed by default into selected group `test-group-01`, `additionalNodes` (`<biz><interactive/>`) forwarding, `/api/live/wave`, and Feature Expansion Scorecard.
- Executed bounded 15-step Live Group Wave in `"Testing"` (`test-group-01`, `12***40@g.us`) between `wa-02` (`stable`) and `wa-03` (`upstream`), recording empirical wire/protobuf observations in `engineering-memory/reports/LIVE_FEATURE_EXPANSION_REPORT.md` and `BUG-LIVE-003`/`BUG-LIVE-004` in `BUG_AND_REGRESSION_REGISTER.md`.

## 2. Ordered Next Actions
1. **Owner Visual Review (`wa-04`):** Open group `"Testing"` on `wa-04` official WhatsApp and submit `PASS` / `PARTIAL` / `FAIL` per ticket at `https://kgwa.itsfaiz.my.id` -> **Observer Visual Review Queue** (especially `RICH-NF-001`, `RICH-AI-001`, `MSG-EVENT-001`, `MSG-POLL-MULTI-001`, `MSG-LOCATION-001`, `MSG-CONTACT-001`, `MED-IMAGE-001`, `MED-DOC-001`).
2. **Owner Re-Pair `wa-01` (`candidate` `0.0.0-dev.2`):** Because `wa-01` hit `401 loggedOut`, click `RESET` on `wa-01` -> `PAIR CODE` / `PAIR QR` -> `START ALL 3 WORKERS`, then run `RICH-LIST-001`, `RICH-CAROUSEL-001`, `BIZ-ORDER-001`, and `MSG-KEEP-001` from `wa-01` into `test-group-01`.
3. **Code Patches Queued (`BUG-LIVE-003` & `BUG-LIVE-004`):**
   - Preserve sanitized raw quoted `message` + `participant` in `LiveMultiAccountLabService` / `RealZoBaileysAdapter` so `MSG-QUOTE-001` succeeds in groups.
   - Pin ZoBaileys extension scenarios (`RICH-*`, `MSG-KEEP-*`, `BIZ-*`) inside `runGroupFeatureWave` to ZoBaileys engines (`wa-01`, `wa-02`) instead of `wa-03` (`upstream`).
4. **Handoff & G0–G7 Gate:** Complete Stage E visual verdicts before promoting any `ZoBaileys` candidate extension to Phase 2.
