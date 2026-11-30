# Upstream & MIT Selective Patches (`patches/UPSTREAM_PATCHES.md`)

Every modification to upstream `U01` (`WhiskeySockets/Baileys@bb0a87e0326ca8f882fe716c7ee42da362f73fc0`) files is tracked below with exact source provenance and license verification.

| Patch ID | Source | Revision / PR | License | Files Modified | Purpose & Verification |
|---|---|---|---|---|---|
| `PATCH-F08-01` | `F08` (`wppconnect-team/baileys`) | `5b4a0f755e` (PR #18) | `MIT` | `src/Utils/messages-media.ts` | Replace `exec` shell string interpolation with `execFile` in `extractVideoThumb`, and replace quadratic `=+$` regex in `encodeBase64EncodedStringForUpload`. |
| `PATCH-F08-02` | `F08` (`wppconnect-team/baileys`) | `5b4a0f755e` (PR #18) | `MIT` | `src/Utils/business.ts` | Parse `new URL(url).hostname` strictly instead of substring `.includes('.whatsapp.net')` in `uploadingNecessaryImages`. |
| `PATCH-F08-03` | `F08` (`wppconnect-team/baileys`) | `5b4a0f755e` (PR #18) | `MIT` | `src/Utils/auth-utils.ts`, `src/Utils/event-buffer.ts` | Use `Object.create(null)` maps (`makeSignalDataSet`, `makeSignalDataMap`, `makeRecord`) to prevent `__proto__` prototype pollution. |
| `PATCH-U02-2911` | `U02` (`WhiskeySockets/Baileys`) | PR `#2911` (2026-11-16) | `MIT` | `src/Types/Auth.ts`, `src/Utils/auth-utils.ts`, `src/Socket/socket.ts` | Add `disposeTransactionStorage()` and call on `socket.end()` to release per-socket `AsyncLocalStorage`. |
| `PATCH-U02-2922` | `U02` (`WhiskeySockets/Baileys`) | PR `#2922` (2026-11-20) | `MIT` | `src/Socket/Client/websocket.ts` | Stop re-emitting `unexpected-response` so `ws` cleanly aborts non-101 upgrades instead of hanging in `CONNECTING`. |
| `PATCH-U02-2923` | `U02` (`WhiskeySockets/Baileys`) | PR `#2923` (2026-11-28) | `MIT` | `src/Utils/messages-media.ts` | Use `stream.pipeline` instead of `.pipe()` in `downloadEncryptedContent` so source stream drops propagate as errors. |
| `PATCH-U02-2896` | `U02` (`WhiskeySockets/Baileys`) | PR `#2896` (2026-11-23) | `MIT` | `src/Utils/event-buffer.ts` | Preserve authoritative send timestamp when absorbing buffered status updates, while preserving edit timestamp on edits. |
| `PATCH-U02-2910` | `U02` (`WhiskeySockets/Baileys`) | PR `#2910` (2026-11-16) | `MIT` | `src/Utils/messages.ts` | Read `error?.output?.statusCode ?? error?.status` in `downloadMediaMessage` so `Boom` 404/410 triggers media reupload. |
| `PATCH-U02-2924` | `U02` (`WhiskeySockets/Baileys`) | PR `#2924` (2026-11-20) | `MIT` | `src/Utils/server-encrypt-notification.ts`, `src/Utils/index.ts`, `src/Socket/messages-recv.ts` | Handle `<digest>` and `<pq_count>` server encrypt notifications cleanly instead of crashing on missing `<count>`. |
| `PATCH-U02-2927` | `U02` (`WhiskeySockets/Baileys`) | PR `#2927` (2026-11-22) | `MIT` | `src/Socket/messages-send.ts` | Include `decrypt-fail="hide"` for `pollUpdateMessage` and forward `...extraAttrs` on retry `<enc>`. |
| `PATCH-U02-2937` | `U02` (`WhiskeySockets/Baileys`) | PR `#2937` (2026-11-27) | `MIT` | `WAProto/GenerateStatics.sh` | Run from script directory (`cd "$(dirname "$0")"`) using local `../node_modules/.bin/pbjs` & `pbts`. |
