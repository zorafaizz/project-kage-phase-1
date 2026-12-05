# Next Actions — Project KAGE Phase 1.5

**Current Phase Status:** `STAGE_E_WAVE2_EXECUTED_3_ENGINES_VERIFIED` (Phase 2 Gate: `AWAITING_WA04_VERDICTS`)  
**Workspace Root:** `/home/ubuntu/projects/project-kage-phase-1`  
**Web Control Center:** `https://kgwa.itsfaiz.my.id` (`pid=277504` on `127.0.0.1:3847`, Cloudflare Worker + `kagelab-origin`, upgraded build)

## 1. Completed in Latest Iteration
- Upgraded candidate engine inside `worktrees/zobaileys-phase1` to **`0.0.0-dev.3`** (`src/Extensions/messaging/ergonomics.ts`: `buildPinInChatMessage`, `buildFormattedRichTextMessage`, `buildViewOnceEnvelope`, `parseInteractiveResponse`, `buildVoiceNotePayload`, `sendBuiltEnvelope`; `41/41` Jest suites / `458/458` tests passed; packed `zobaileys-candidate-0.0.0-dev.3.tgz`, SHA-256 `4e704caba1e726fb09b3b046643350803655c1d0cd666a3c9307739a330b4d5b`).
- Fixed **`BUG-LIVE-003`** (complete `quoteParticipant` + `quoteText` in `KageMD` & `KageLab`) and **`BUG-LIVE-004`** (LRU engine-aware wave routing preventing `wa-03` upstream from receiving ZoBaileys extension builders), and added `MSG-PIN-001`, `MSG-RICH-CARD-001`, and `MED-PTT-001` (`24` total scenarios).
- Executed bounded 10-step **Live Wave 2** across all 3 engines (`wa-01` `0.0.0-dev.3`, `wa-02` `0.0.0-dev.0`, `wa-03` `upstream`) inside `"Testing"` (`10/10` executed, zero errors/halts) and recorded empirical wire/parity evidence in `engineering-memory/reports/LIVE_FEATURE_EXPANSION_REPORT.md` and `BUG_AND_REGRESSION_REGISTER.md`.

## 2. Ordered Next Actions
1. **Owner Visual Review (`wa-04`):** Open group `"Testing"` on `wa-04` official WhatsApp and submit `PASS` / `PARTIAL` / `FAIL` at `https://kgwa.itsfaiz.my.id` -> **Observer Visual Review Queue** for Wave 2 tickets (`mr-46f3f3c3-0` `RICH-LIST-001`, `mr-3aa89e7a-4` `RICH-CAROUSEL-001`, `mr-dae14a0a-f` `MSG-PIN-001`, `mr-c7b85883-5` `MSG-RICH-CARD-001`, `mr-82966f94-0` `BIZ-ORDER-001`, `mr-30bf2ab7-f` `MSG-KEEP-001`, `mr-9e03f66a-1` `MED-PTT-001`) plus interactive tap-response test if observing `live.interactive.response`.
2. **Optional Interactive Button Reply Verification:** Tap any `RICH-NF-001` / `RICH-LIST-001` button inside `"Testing"` on `wa-04` while workers are running in the web panel to observe `live.interactive.response` SSE events parsed by `ZoBaileys 0.0.0-dev.3`'s `parseInteractiveResponse`.
3. **Handoff & G0–G7 Gate Review:** Once Wave 2 `wa-04` verdicts are recorded (`PASS`), re-run formal Phase 1.5 release gates before any candidate promotion.
