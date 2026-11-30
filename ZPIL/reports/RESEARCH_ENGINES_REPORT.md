# ZPIL 8-Engine Research Summary

## ENG-01-QUERY-MEX: Query Intelligence (GraphQL / MEX) (`COMPLETED_OFFLINE`)
- **Sources:** ZoBaileys/src/Socket/newsletter.ts, ZoBaileys/src/Socket/mex.ts, ZoBaileys/src/WABinary/jid-utils.ts, ZoBaileys/src/Extensions/protocol/index.ts
- **Findings:** Verified typed newsletter query helpers use explicit opt-in capability gates (checkCapabilitySupport, buildExplicitNewsletterSubscriptionIq). No GraphQL query IDs are guessed or invoked dynamically.
- **Limitations:** Live GraphQL/MEX query acceptance unverified until authorized Stage 1D live window.
- **Excluded:** Auto-follow newsletter triggers from F07 Elyra remain permanently excluded.

## ENG-02-IDENTITY-WAUSYNC: Identity & WAUSync Namespace Intelligence (`COMPLETED_OFFLINE`)
- **Sources:** ZoBaileys/src/Extensions/identity/index.ts, ZoBaileys/src/WABinary/jid-utils.ts
- **Findings:** IdentityResolver isolates PN<->LID mappings strictly per sessionId with bounded LRU/TTL (default 5000 entries, 30 min). normalizeIdentityJid enforces WABinary classification into pn-user, lid-user, group, broadcast, status, and newsletter without phone enumeration.
- **Limitations:** No live usync contact discovery performed or permitted in offline suite.
- **Excluded:** Bulk contact enumeration / cross-session identity leakage.

## ENG-03-APP-STATE-SYNC: App State & History Sync Intelligence (`COMPLETED_OFFLINE`)
- **Sources:** ZoBaileys/src/Utils/chat-utils.ts, ZoBaileys/src/Socket/chats.ts
- **Findings:** Upstream #2911 disposeTransactionStorage leak patch validated in tests/core/upstream-patches.test.ts. TRN-OFFLINE-CATCHUP-LOOP remains DEFERRED (U02 PR #2926) pending live catch-up trace verification.
- **Limitations:** History sync patch ordering across multi-device restarts not verified live.
- **Excluded:** Modifying LTHash cryptographic state verification algorithms.

## ENG-04-MEDIA-PIPELINE: Media, SSRF & Optional Codec Pipeline (`COMPLETED_OFFLINE`)
- **Sources:** ZoBaileys/src/Extensions/media/ssrf.ts, ZoBaileys/src/Extensions/media/fetcher.ts
- **Findings:** Identified DNS-rebinding TOCTOU gap (RISK-003): validateSafeMediaUrl checks DNS prior to Node fetch() without pinning resolved IP on the outbound socket. MED-AUDIO-NORM-WAVEFORM remains PARTIAL because sharp/jimp/audio-decode are optional peer dependencies.
- **Limitations:** IP pinning hardening targeted in Phase 1 worktree (HYP-003).
- **Excluded:** F01 unbounded remote fetch helpers and default link-preview-js URL fetching.

## ENG-05-WASM-NATIVE: WASM & Native Bridge Provenance Audit (`STATIC_AUDIT_ONLY`)
- **Sources:** ZoBaileys/package.json, ZoBaileys/research/SECURITY_AUDIT.md
- **Findings:** Pinned native/Rust Signal bridge whatsapp-rust-bridge@0.5.4 audited statically via lockfile. F02/F07 unreviewed whatsapp.wasm + vm/eval VoIP loaders documented as excluded (SECURITY_AUDIT lines: 44).
- **Limitations:** Never execute unreviewed binary WASM blobs; no custom Rust/C++ bindings introduced in Phase 1.
- **Excluded:** whatsapp.wasm, F02 raw GitHub binary downloads

## ENG-06-CALLING-VOIP: Calling & Call Signaling Intelligence (`COMPLETED_OFFLINE`)
- **Sources:** ZoBaileys/src/Extensions/protocol/index.ts
- **Findings:** parseCallSignalingNode and buildExplicitRejectCallNode provide bounded metadata parsing and explicit call-reject IQ generation.
- **Limitations:** Full VoIP RTP/WebRTC media calling is out of release scope.
- **Excluded:** REJ-ABUSE-WASM-VOIP

## ENG-07-WAM-TELEMETRY: WAM / Local Diagnostics & Redaction (`COMPLETED_OFFLINE`)
- **Sources:** ZoBaileys/src/Extensions/diagnostics/index.ts
- **Findings:** LocalMetricsCollector provides process-local counters/histograms with zero external telemetry endpoints. redactSensitiveData masks auth/key/token/message body keys and phone JIDs recursively.
- **Limitations:** Server-side WAM binary telemetry schema not transmitted in offline mode.
- **Excluded:** F03 fake telemetry/proof spoofing

## ENG-08-FORK-UPSTREAM: Fork & Upstream AST / Semantic Intelligence (`COMPLETED_OFFLINE`)
- **Sources:** zobaileys-research/raw_source_summary.json, zobaileys-research/ast_inventory_deltas.json
- **Findings:** Cross-checked U01/U02/F04/F08 permitted sources vs F01/F02/F03/F05/F06/F07/U03 exclusions. AST inventory delta artifact available=true; confirmed F06 (+5 messages, +23 fields) excluded due to 404 upstream repo.
- **Limitations:** U02 PR #2887 (pollResultSnapshotMessageV3 tag 114->115) stays deferred until upstream merge.
- **Excluded:** F02, F03, F05 (AGPL), F06 (404 provenance), F07 (hidden auto-follow)
