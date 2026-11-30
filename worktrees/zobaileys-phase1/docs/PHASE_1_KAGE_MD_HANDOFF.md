# Phase 1 Handoff — Kage MD Live Verification Plan (`docs/PHASE_1_KAGE_MD_HANDOFF.md`)

> **STOP / AUTHORIZATION GATE:** Do **NOT** execute pairing, connect live WhatsApp accounts, send real WhatsApp messages, or build Kage MD bot command routing until the owner explicitly authorizes Phase 1.

## 1. Consuming ZoBaileys Locally in a Future Bot Workspace

- **Package Name & Version:** `zobaileys@0.0.0-dev.0` (`private: true`, ESM `"type": "module"`)
- **Local Path:** `/root/projects/whatsapp/ZoBaileys`
- **Build Artifact Check:** Run `npm run build` inside `/root/projects/whatsapp/ZoBaileys` before linking so `lib/index.js` and `lib/index.d.ts` are current.
- **Recommended Local Dependency Integration (Offline/Monorepo-Safe):**
  In the separate future Kage MD `package.json`:
  ```json
  {
    "dependencies": {
      "zobaileys": "file:../ZoBaileys"
    }
  }
  ```
  Install with `npm install --ignore-scripts` and review scripts before running.
- **Runtime Requirements:** Node.js `>=20.0.0` (verified on `v24.22.3`), npm `11+`.

## 2. Baseline Pairing & Session Recovery Checklist (Dedicated Test Account Only)

Use **only dedicated owned test numbers** — never production accounts or existing live session credentials.

1. **Storage Initialization:** Initialize `AtomicFileAuthAdapter` with a fresh, isolated `0o700` directory and optional caller-managed 32-byte key via `createAes256GcmStorageHook`.
2. **QR / Pairing Code Registration:** Verify `creds.registered === true` after linking and verify `creds.json` permissions (`0o600`).
3. **Reconnect & Restart Recovery:** Drop WebSocket intentionally; verify `LifecycleStateMachine` performs single-loop exponential backoff and restores open state cleanly without creating duplicate sockets.
4. **Fatal Logout Handling:** Trigger `401` logged-out disconnect on test device; verify `LifecycleStateMachine` enters `fatal` and halts retries cleanly.

## 3. Prioritized Live Feature Verification Matrix

Distinguish outcomes strictly: **Sent (local promise resolved)** ≠ **Server Acknowledged (`<ack>`)** ≠ **Delivered to Device** ≠ **Client Rendered**.

| Priority | Feature ID | Prerequisites | Expected Safe Test & Pass Criteria | Rollback / Disable Trigger |
|---:|---|---|---|---|
| P0 | `AUTH-PAIRING-CREDS` + `TRN-WS-CORE` | Dedicated test account | Link test device, verify clean Noise open + graceful shutdown (`end()`). | Disable experimental layers; inspect `connection.update` close code. |
| P0 | `MSG-CORE-SEND-RECV` | Paired test account + 1 consenting test recipient | Send 1 plain text message, 1 reply, 1 reaction, 1 edit; verify `<ack>` + recipient receipt + rendering. | Halt tests immediately on decrypt errors or `463` restriction warnings. |
| P1 | `MED-CORE-CRYPT-STREAM` + `MED-SSRF-BOUNDED-FETCH` | Paired test account + safe test image/audio | Upload/download 1 small JPEG & 1 OGG; verify media integrity & no `a.whatsapp.net` errors. | Revert to buffer upload or inspect CDN host/statusCode (`404`/`410`). |
| P1 | `RICH-NATIVE-FLOW-BUTTONS` (`OPT_IN_EXPERIMENTAL`) | Opt-in via `FeatureRegistry.enableExperimental(...)` | Send 1 quick-reply + 1 CTA URL message to consenting Android/iOS/Web test clients; verify server ack **and** actual client rendering (not silent drop). | Call `registry.disableFeature(...)` and use `fallback: 'text'` if server rejects `<biz>` or client renders blank. |
| P2 | `RICH-CAROUSEL` / `RICH-ALBUM-CONTAINER` (`OPT_IN_EXPERIMENTAL`) | Opt-in enabled + test recipient | Send 1 minimal 2-card carousel & 1 2-image album; record client rendering per platform. | Disable via `FeatureRegistry` if unsupported by target WhatsApp client version. |
| P2 | `RICH-AI-RICH-RESPONSE` (`OPT_IN_EXPERIMENTAL`) | Opt-in enabled + test recipient | Verify whether non-bot accounts may send `richResponseMessage` without bot attestation; expect possible server drop (`LIVE_UNSUPPORTED`). | Mark `LIVE_UNSUPPORTED` in `features.json` and fall back to formatted plain text. |
| P2 | `CH-NEWSLETTER-EXPLICIT` (`OPT_IN_EXPERIMENTAL`) | Explicit test channel owned by tester | Query metadata for 1 test channel; verify zero implicit follows occur. | Disable experimental channel mutations if MEX query IDs rotated. |

## 4. Safe Live Testing Rules

- Never run bulk messages, automated loops against non-consenting contacts, or rapid reconnect storms.
- Capture redacted logs (`createRedactedLogger`) and protocol `<ack>`/`error` codes for every test case.
- Stop immediately on rate limits (`429`), account warnings (`463`), or unexpected server errors, and mark unsupported features `LIVE_UNSUPPORTED` rather than forcing retries.
