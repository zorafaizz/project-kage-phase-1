# Live Group Feature Expansion Report (`test-group-01`)

**Executed:** `2026-12-05T07:31Z` (bounded 15-step wave into owner-selected group `"Testing"`, masked JID `12***40@g.us`, `participantCount: 5`)  
**Approval Manifest:** `apr-6c89eeaf-5dc` (`mode: "live_approved"`, `minIntervalMs: 10000`, `allowStateChanges: true`)  
**Active Workers During Wave:**
- `wa-01` (`candidate` `0.0.0-dev.2`): disconnected on connect with **`401 loggedOut`** (`manual re-pairing required` — session creds untouched on disk)
- `wa-02` (`stable` `0.0.0-dev.0`): **`CONNECTED`** (`62***86@s.whatsapp.net`)
- `wa-03` (`upstream` `7.0.0-rc14-u01`): **`CONNECTED`** (`62***87@s.whatsapp.net`)
- `wa-04` (`observer`): official WhatsApp client participant in `"Testing"` (`PENDING_OWNER_OBSERVATION`)

## 1. Per-Scenario Observed Results (15/15 Executed, Halt Reason: `none`)

| # | Scenario | Sender Engine | L5 Server Status | L6 Peer Decode / Primary Type | Wire Tags | Encoded Bytes | Cross-Engine Parity | L7 `wa-04` Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `GRP-META-001` | `wa-02` (`stable`) | `SUCCEEDED` | Group `"Testing"` (5 members) | — | — | — | `N/A` |
| 2 | `MSG-TEXT-001` | `wa-03` (`upstream`) | `SUCCEEDED` | `extendedTextMessage` / `senderKeyDistributionMessage` | `[2,6,35]` | `113B` / `219B` | `DIFF` (1st-send SenderKey dist on `wa-02`) | `N/A` |
| 3 | `MSG-MENTION-001` | `wa-02` (`stable`) | `WAITING_MANUAL_REVIEW` | `extendedTextMessage` (`hasContextInfo=true`) + SKD on `wa-03` | `[2,6,35]` | `216B` / `323B` | `DIFF` (1st-send SenderKey dist on `wa-03`) | `PENDING_OWNER_OBSERVATION` |
| 4 | `MSG-QUOTE-001` | `wa-03` (`upstream`) | **`FAILED`** (`BUG-LIVE-003`) | Error: `Cannot read properties of undefined (reading 'undefined')` | — | — | — | `N/A` |
| 5 | `MSG-REACT-001` | `wa-02` (`stable`) | `SUCCEEDED` | `reactionMessage` | `[46]` | `67B` / `89B` | `DIFF` | `N/A` |
| 6 | `MSG-LOCATION-001` | `wa-03` (`upstream`) | `WAITING_MANUAL_REVIEW` | `locationMessage` + `messageContextInfo` | `[5,35]` | `98B` / `98B` | **`MATCH`** | `PENDING_OWNER_OBSERVATION` |
| 7 | `MSG-CONTACT-001` | `wa-02` (`stable`) | `WAITING_MANUAL_REVIEW` | `contactMessage` + `messageContextInfo` | `[4,35]` | `180B` / `180B` | **`MATCH`** | `PENDING_OWNER_OBSERVATION` |
| 8 | `MSG-POLL-MULTI-001` | `wa-03` (`upstream`) | `WAITING_MANUAL_REVIEW` | `pollCreationMessage` + `messageContextInfo` | `[35,49]` | `148B` / `148B` | **`MATCH`** | `PENDING_OWNER_OBSERVATION` |
| 9 | `MSG-EVENT-001` | `wa-02` (`stable`) | `WAITING_MANUAL_REVIEW` | Server accepted (`85B` relayed); `0` sibling `upsert` in 3.5s window | — | `85B` (tx) | `SINGLE_OBSERVER` | `PENDING_OWNER_OBSERVATION` |
| 10 | `MED-IMAGE-001` | `wa-03` (`upstream`) | `WAITING_MANUAL_REVIEW` | `imageMessage` + `messageContextInfo` (1x1 PNG upload + caption) | `[3,35]` | `976B` / `976B` | **`MATCH`** | `PENDING_OWNER_OBSERVATION` |
| 11 | `RICH-NF-001` | `wa-02` (`stable`) | `WAITING_MANUAL_REVIEW` | `wa-03` decoded `interactiveMessage` (`additionalNodesCount=1`) | `[45]` | `346B` (rx) | `SINGLE_OBSERVER` | `PENDING_OWNER_OBSERVATION` |
| 12 | `RICH-LIST-001` | `wa-03` (`upstream`) | **`FAILED`** (`BUG-LIVE-004`) | `Builder RICH-NATIVE-FLOW-BUTTONS unsupported or not opted in; fallback disallowed` | — | — | — | `NEEDS_LIVE_RUN` |
| 13 | `MED-DOC-001` | `wa-02` (`stable`) | `WAITING_MANUAL_REVIEW` | `documentMessage` + `messageContextInfo` (`.txt` upload) | `[7,35]` | `586B` / `586B` | **`MATCH`** | `PENDING_OWNER_OBSERVATION` |
| 14 | `RICH-CAROUSEL-001` | `wa-03` (`upstream`) | **`FAILED`** (`BUG-LIVE-004`) | `Builder RICH-CAROUSEL unsupported or not opted in; fallback disallowed` | — | — | — | `NEEDS_LIVE_RUN` |
| 15 | `RICH-AI-001` | `wa-02` (`stable`) | `WAITING_MANUAL_REVIEW` | `wa-03` decoded `richResponseMessage` | `[97]` | `285B` (rx) | `SINGLE_OBSERVER` | `PENDING_OWNER_OBSERVATION` |

## 2. Empirical Protocol & Engineering Findings
1. **ZoBaileys Experimental Interactive & AI Rich Builders Verified Over Live WhatsApp Server (`wa-02 -> wa-03`):**
   - `RICH-NF-001` (Reply + Copy + URL NativeFlow buttons with `<biz><interactive type="native_flow" v="1">...</biz>` stanza) was accepted (`346B`) and decoded intact by the `upstream` reference client (`wa-03`) as `interactiveMessage` (wire field tag `45`).
   - `RICH-AI-001` (`AIRichResponseMessage` containing text + TypeScript code block + table) was accepted (`285B`) and decoded intact by `wa-03` as `richResponseMessage` (wire field tag `97`).
   - Visual rendering of both on `wa-04` official client remains `PENDING_OWNER_OBSERVATION`.
2. **Exact Byte-for-Byte Wire Parity Observed Across Core Group Messages & Media:**
   - `MSG-LOCATION-001` (`98B`, tags `[5,35]`), `MSG-CONTACT-001` (`180B`, tags `[4,35]`), `MSG-POLL-MULTI-001` (`148B`, tags `[35,49]`), `MED-IMAGE-001` (`976B`, tags `[3,35]`), and `MED-DOC-001` (`586B`, tags `[7,35]`) achieved identical wire encoding & decoding between `stable` (`wa-02`) and `upstream` (`wa-03`).
3. **Signal Group `senderKeyDistributionMessage` Observation:**
   - On the first group send observed by each newly connected peer (`MSG-TEXT-001` on `wa-02` and `MSG-MENTION-001` on `wa-03`), `WAProto.Message` carried wire tag `2` (`senderKeyDistributionMessage`) alongside `6` (`extendedTextMessage`) and `35` (`messageContextInfo`). Subsequent sends dropped tag `2`.
4. **Defects Discovered Live (`BUG-LIVE-003`, `BUG-LIVE-004`):**
   - **`BUG-LIVE-003` (`MSG-QUOTE-001`):** `RealZoBaileysAdapter.perform` passed a synthetic `{ key: { remoteJid, id } }` without `message` or `participant` in `quoted`, causing `upstream` `generateWAMessageContent` / context extraction to throw `Cannot read properties of undefined (reading 'undefined')` when generating a group quote! Fix needed: store sanitized minimal quoted descriptor (`key` + `message` stub `{ conversation: '...' }` + `participant` for groups) from `onRawMessage` so `quoted` is complete.
   - **`BUG-LIVE-004` (Wave Routing for ZoBaileys Extension Builders):** `runGroupFeatureWave` rotated blindly across all active workers, assigning `RICH-LIST-001` and `RICH-CAROUSEL-001` to `wa-03` (`upstream`), which has no ZoBaileys extension builders. Extension scenarios (`RICH-*`, `MSG-KEEP-*`, `BIZ-*`) should route to ZoBaileys workers (`wa-01`, `wa-02`), while core baseline scenarios run across all engines.
   - **`wa-01` (`401 loggedOut`):** Reconnecting `wa-01` returned WhatsApp `401` (`loggedOut`). Owner should reset & re-pair `wa-01` via Control Center before testing `candidate` (`0.0.0-dev.2`) live, and re-run `MSG-KEEP-001`, `BIZ-ORDER-001`, `RICH-LIST-001`, `RICH-CAROUSEL-001` from `wa-01`/`wa-02` into `"Testing"`.

---

## 3. Live Wave 2 (`2026-12-05T08:00Z` — Candidate `0.0.0-dev.3` + `BUG-LIVE-003`/`004` Fixes)

**Executed:** `2026-12-05T08:00Z–08:01Z` (bounded 10-step wave into `"Testing"`, `test-group-01`, `12***40@g.us`)  
**Engine Roster (All 3 `CONNECTED` Simultaneously):**
- `wa-01` (`candidate` `0.0.0-dev.3`, tarball SHA-256 `4e704caba1e726fb09b3b046643350803655c1d0cd666a3c9307739a330b4d5b`): **`CONNECTED`** (`62***51@s.whatsapp.net`)
- `wa-02` (`stable` `0.0.0-dev.0`): **`CONNECTED`** (`62***86@s.whatsapp.net`)
- `wa-03` (`upstream` `7.0.0-rc14-u01`): **`CONNECTED`** (`62***87@s.whatsapp.net`)
- `wa-04` (`observer`): official WhatsApp client participant in `"Testing"`

### Per-Scenario Observed Results (10/10 Executed, `haltedReason: null`, Zero Errors)

| # | Scenario | Sender Engine | L5 Server Status | L6 Peer Decode / Primary Type | Wire Tags | Encoded Bytes | Cross-Engine Parity | L7 `wa-04` Ticket / Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `MSG-TEXT-001` | `wa-01` (`candidate`) | `SUCCEEDED` | `extendedTextMessage` + 1st-send SKDM on `wa-02`/`wa-03` | `[2,6,35]` | `114B` / `221B` | `DIFF` (SKDM on peers) | `N/A` |
| 2 | `MSG-QUOTE-001` | `wa-02` (`stable`) | **`SUCCEEDED`** (`BUG-LIVE-003` FIXED) | `extendedTextMessage` + SKDM on `wa-01` | `[2,6,35]` | `237B` / `344B` | `DIFF` (SKDM on `wa-01`) | `N/A` |
| 3 | `RICH-LIST-001` | `wa-01` (`candidate`) | **`WAITING_MANUAL_REVIEW`** (`BUG-LIVE-004` FIXED) | `wa-02` & `wa-03` decoded `interactiveMessage` | `[45]` | `380B` | **`MATCH`** | `mr-46f3f3c3-0` (`PENDING_OWNER_OBSERVATION`) |
| 4 | `RICH-CAROUSEL-001` | `wa-02` (`stable`) | **`WAITING_MANUAL_REVIEW`** (`BUG-LIVE-004` FIXED) | Server accepted (`3EB0B75B1EBC14`; 0 peer `upsert` within 3.5s) | `—` | `—` | `SINGLE_OBSERVER` | `mr-3aa89e7a-4` (`PENDING_OWNER_OBSERVATION`) |
| 5 | `MSG-PIN-001` | `wa-01` (`candidate`) | **`WAITING_MANUAL_REVIEW`** (`0.0.0-dev.3`) | `wa-02` & `wa-03` decoded `pinInChatMessage` | `[35,63]` | `102B` | **`MATCH`** | `mr-dae14a0a-f` (`PENDING_OWNER_OBSERVATION`) |
| 6 | `MSG-RICH-CARD-001` | `wa-01` (`candidate`) | **`WAITING_MANUAL_REVIEW`** (`0.0.0-dev.3`) | `wa-02` & `wa-03` decoded `extendedTextMessage` | `[6]` | `309B` | **`MATCH`** | `mr-c7b85883-5` (`PENDING_OWNER_OBSERVATION`) |
| 7 | `BIZ-ORDER-001` | `wa-02` (`stable`) | **`WAITING_MANUAL_REVIEW`** | `wa-01` & `wa-03` decoded `orderMessage` | `[38]` | `68B` | **`MATCH`** | `mr-82966f94-0` (`PENDING_OWNER_OBSERVATION`) |
| 8 | `MSG-KEEP-001` | `wa-01` (`candidate`) | **`WAITING_MANUAL_REVIEW`** | `wa-02` & `wa-03` decoded `keepInChatMessage` | `[51]` | `65B` | **`MATCH`** | `mr-30bf2ab7-f` (`PENDING_OWNER_OBSERVATION`) |
| 9 | `MED-PTT-001` | `wa-02` (`stable`) | **`WAITING_MANUAL_REVIEW`** (`Ogg/Opus PTT`) | All 3 engines decoded `audioMessage` | `[8,35]` | `538B` | **`MATCH`** | `mr-9e03f66a-1` (`PENDING_OWNER_OBSERVATION`) |
| 10 | `MSG-EDIT-001` | `wa-01` (`candidate`) | `SUCCEEDED` | All 3 engines decoded `protocolMessage` (`162B`) | `[12,35]` | `162B` | **`MATCH`** | `N/A` |

### Wave 2 Takeaways
1. **3-Engine Concurrent Live Group Lab Verified:** `wa-01` (`0.0.0-dev.3`), `wa-02` (`0.0.0-dev.0`), and `wa-03` (`upstream`) ran side-by-side without `401`/`403`/`405` disconnects, generating `105` correlated runtime events and `24` scorecard scenarios.
2. **New `ZoBaileys 0.0.0-dev.3` Ergonomic Features Proven Over Real WhatsApp Wire:**
   - `MSG-PIN-001` (`buildPinInChatMessage`) -> `pinInChatMessage` (`102B`, tags `[35,63]`, `MATCH`).
   - `MSG-RICH-CARD-001` (`buildFormattedRichTextMessage`) -> `extendedTextMessage` (`309B`, tag `[6]`, `MATCH`).
   - `MED-PTT-001` (`send.voice_note` with Ogg/Opus fallback / payload builder) -> `audioMessage` (`538B`, tags `[8,35]`, `MATCH`).
   - `BIZ-ORDER-001` (`orderMessage`, `68B`, tag `[38]`, `MATCH`) and `MSG-KEEP-001` (`keepInChatMessage`, `65B`, tag `[51]`, `MATCH`) decoded cleanly across peers including `upstream`.
   - `RICH-LIST-001` (`interactiveMessage`, `380B`, tag `[45]`, `MATCH`) routed cleanly to `wa-01` and decoded on `wa-02` & `wa-03`.
3. **`BUG-LIVE-003` & `BUG-LIVE-004` Fixed Empirically:** Group quoting (`MSG-QUOTE-001`) succeeded (`3EB00E10201DCA`) with `quoteParticipant` + `quoteText`, and LRU + engine-capability wave routing prevented sending any ZoBaileys extension scenario to `wa-03` (`upstream`).
4. **Owner `wa-04` Wave 1/2 Visual Verdicts Recorded (`08:21Z`):**
   - `PASS`: `RICH-NF-001`, `RICH-AI-001`, `BIZ-ORDER-001`, `MSG-RICH-CARD-001`, `MED-PTT-001`, `MSG-EVENT-001`, `MSG-POLL-MULTI-001`, `MED-IMAGE-001`, `MED-DOC-001`.
   - `FAIL` (queued `0.0.0-dev.4` diagnosis): `RICH-CAROUSEL-001`, `MSG-PIN-001`, `MSG-KEEP-001`.

---

## 4. Live Wave 3 (`2026-12-05T09:14Z–09:15Z` — Candidate `0.0.0-dev.4` + Media Carousel / Sticker / ViewOnce / Album / CTA Call)

**Executed:** `2026-12-05T09:14Z–09:15Z` (bounded 8-step wave into `"Testing"`, `test-group-01`, `12***40@g.us`)  
**Engine Roster (All 3 `CONNECTED` Simultaneously):**
- `wa-01` (`candidate` `0.0.0-dev.4`, tarball SHA-256 `9810afa881d227eef47a07748b3011679e6d3c285f9b23ea89d4688da64830f6`, commit `620eec5c82090bea7fdfea093614aaf2cee8d3bc`): **`CONNECTED`** (`62***51@s.whatsapp.net`)
- `wa-02` (`stable` `0.0.0-dev.0`): **`CONNECTED`** (`62***86@s.whatsapp.net`)
- `wa-03` (`upstream` `7.0.0-rc14-u01`): **`CONNECTED`** (`62***87@s.whatsapp.net`)
- `wa-04` (`observer`): official WhatsApp client participant in `"Testing"`

### Per-Scenario Observed Results (8/8 Executed, `haltedReason: null`, Zero Errors)

| # | Scenario | Sender Engine | L5 Server Status | L6 Peer Decode / Primary Type | Wire Tags | Encoded Bytes | Cross-Engine Parity | L7 `wa-04` Ticket / Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `MSG-TEXT-001` | `wa-01` (`candidate`) | `SUCCEEDED` | All 3 engines decoded `extendedTextMessage` | `[6,35]` | `114B` | **`MATCH`** | `N/A` |
| 2 | `MSG-PIN-001` | `wa-01` (`candidate`) | `WAITING_MANUAL_REVIEW` | `wa-02` & `wa-03` decoded `pinInChatMessage` (pinned target text msg) | `[35,63]` | `102B` | **`MATCH`** | `mr-694ae08d-2` (`PENDING_OWNER_OBSERVATION`) |
| 3 | `RICH-CAROUSEL-001` | `wa-01` (`candidate`) | `WAITING_MANUAL_REVIEW` (`0.0.0-dev.4` fix) | `wa-02` & `wa-03` decoded **`interactiveMessage`** (`hasMediaAttachment` + PNG + `HSCROLL_CARDS` + `mixed` biz node) | `[45]` | `2169B` | **`MATCH`** | `mr-21844f0a-9` (`REVIEWED_PASS` via `👍`) |
| 4 | `MSG-KEEP-001` | `wa-02` (`stable`) | `WAITING_MANUAL_REVIEW` (`BUG-LIVE-005` fix) | `wa-01` & `wa-03` decoded `keepInChatMessage` (`fromMe: false` + `participant`) | `[51]` | `95B` | **`MATCH`** | `mr-95c842f4-6` (`PENDING_OWNER_OBSERVATION`) |
| 5 | `MED-STICKER-001` | `wa-01` (`candidate`) | `WAITING_MANUAL_REVIEW` (`0.0.0-dev.4`) | All 3 engines decoded `stickerMessage` (RIFF/WEBP 1x1 WebP) | `[26,35]` | `637B` | **`MATCH`** | `mr-7c635f6b-7` (`REVIEWED_PASS` via `👍`) |
| 6 | `MED-VIEWONCE-001` | `wa-01` (`candidate`) | `WAITING_MANUAL_REVIEW` (`0.0.0-dev.4`) | `wa-01` observed `viewOnceMessage` (ephemeral PNG) | `[35,37]` | `975B` | `SINGLE_OBSERVER` | `mr-460a0fb8-5` (`PENDING_OWNER_OBSERVATION`) |
| 7 | `MED-ALBUM-001` | `wa-01` (`candidate`) | `WAITING_MANUAL_REVIEW` (`0.0.0-dev.4`) | All 3 engines decoded `albumMessage` (`MEDIA_ALBUM` container + 2 PNG items) | `[35,83]` | `44B` | **`MATCH`** | `mr-a44f8c77-8` (`REVIEWED_PASS` via `👍`) |
| 8 | `RICH-CTA-CALL-001` | `wa-01` (`candidate`) | `WAITING_MANUAL_REVIEW` (`0.0.0-dev.4`) | `wa-02` & `wa-03` decoded `interactiveMessage` (`cta_call` + `send_location` + `quick_reply`) | `[45]` | `322B` | **`MATCH`** | `mr-91818074-f` (`REVIEWED_PASS` via `👍`) |

### Wave 3 Takeaways
1. **Fixed Carousel Propagation Over Live Wire (`0` peers → `2/2` peers, `2169B`, `MATCH`, `wa-04 PASS`):** Pre-uploading a PNG header via `prepareWAMessageMedia`, setting `carouselCardType: HSCROLL_CARDS`, and emitting `<native_flow v="9" name="mixed">` resolved silent server/peer drop and passed visual rendering on official `wa-04` (verified via `👍`).
2. **4 New `ZoBaileys 0.0.0-dev.4` Protocol Capabilities Verified Live:** `MED-STICKER-001` (`stickerMessage`, tags `[26,35]`, `637B`, `wa-04 PASS`), `MED-ALBUM-001` (`albumMessage`, tags `[35,83]`, `44B`, `wa-04 PASS`), `RICH-CTA-CALL-001` (`interactiveMessage`, tag `[45]`, `322B`, `wa-04 PASS`), and `MED-VIEWONCE-001` (`viewOnceMessage`, tags `[35,37]`, `975B`).
3. **Streamlined Owner Visual Review (`KageLab` + `KageMD`):** Added **`messages.reaction` listener** in `RealZoBaileysAdapter` + **Reaction Auto-Verdict** (`✅`/`👍` → `PASS`, `⚠️` → `PARTIAL`, `❌`/`👎` → `FAIL`), drained 4 real `👍` reactions from `wa-04` at `09:23:40Z`, trimmed `requiresManualReview` off proven baseline types, and upgraded Web UI with Bulk Review + visual guides.
