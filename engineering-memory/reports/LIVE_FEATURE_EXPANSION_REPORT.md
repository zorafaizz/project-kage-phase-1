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
