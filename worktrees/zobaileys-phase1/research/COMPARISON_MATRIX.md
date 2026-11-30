# Implementation Tournament & Comparison Matrix (`research/COMPARISON_MATRIX.md`)

**Generated From:** [decisions.json](file:///root/projects/whatsapp/ZoBaileys/research/decisions.json)  
**Rubric Weights (100 total):** Correctness/Protocol (25), Reliability/Recovery (20), Security/Safety (20), Maintainability (12), Performance (10), API Quality (8), Testability (5).

> **Mandatory Gate Rule:** Any candidate failing license compatibility (GPL/AGPL), provenance verification (404 source repo), or security/anti-abuse gates (hidden auto-follow, spoofed proofs, unreviewed WASM/`eval`, unbounded SSRF) is **disqualified from direct adoption regardless of numeric score**.

## CL-TRANSPORT-LIFECYCLE (`TRN-WS-CORE, TRN-WS-NON101-ABORT, TRN-LIFECYCLE-FSM, TRN-TX-RELEASE-ON-CLOSE`)
- **Winner / Strategy:** `U01+U02+ZoBaileys-FSM` — `independent-implementation + selective-port (U02 #2911, #2922)`
- **Rationale:** Preserves proven U01 Noise/WS framing while isolating explicit backoff/cancellation/shutdown state machine in src/Extensions/session/lifecycle.ts.

| Candidate | Gate | Score (/100) | Provisional? | Gate & Evidence Notes |
|---|---|---:|---|---|
| `U01+U02+ZoBaileys-FSM` | PASS | 95.0 | No | MIT; preserves Noise/Signal; adds deterministic LifecycleStateMachine + PR #2911/#2922 fixes |
| `F05-WsTransport` | **FAIL** | 72.0 | Yes (insufficient perf/test) | GATE FAIL: AGPL-3.0-only license incompatible with MIT ZoBaileys |
| `F02-watchdog` | **FAIL** | 50.6 | Yes (insufficient perf/test) | GATE FAIL: GPL-3.0-or-later incompatible; compiled JS only |

## CL-AUTH-STORAGE (`AUTH-PAIRING-CREDS, AUTH-STORAGE-CONTRACT, AUTH-PROTO-POLLUTION-GUARD`)
- **Winner / Strategy:** `U01+F08+ZoBaileys-Storage` — `selective-port (F08) + independent-implementation (AuthStorageAdapter)`
- **Rationale:** Zero extra mandatory database dependencies; atomic temp+rename writes (0o600), rollback transactions, optional AES-256-GCM caller key hook, and reusable contract tests.

| Candidate | Gate | Score (/100) | Provisional? | Gate & Evidence Notes |
|---|---|---:|---|---|
| `U01+F08+ZoBaileys-Storage` | PASS | 99.0 | No | MIT; F08 Object.create(null) prototype-pollution guard + clean AuthStorageAdapter with Memory & AtomicFile adapters |
| `F03-sqlite-singlefile` | PASS | 52.1 | Yes (insufficient perf/test) | MIT compiled JS only; no transactional rollback contract or encryption hook; adds DB assumption |
| `F06-auth-adapter` | **FAIL** | 58.2 | Yes (insufficient perf/test) | GATE FAIL: Declared GitHub repo 404 (provenance gap), compiled JS only |

## CL-RICH-INTERACTIVE (`RICH-NATIVE-FLOW-BUTTONS, RICH-CAROUSEL, RICH-ALBUM-CONTAINER, RICH-AI-RICH-RESPONSE, RICH-SEMANTIC-FALLBACK`)
- **Winner / Strategy:** `F04+ZoBaileys-Builders` — `combine-complementary + independent-implementation`
- **Rationale:** F04 provides clean MIT native-flow/carousel/<biz> structures verified against U01 WAProto; ZoBaileys wraps them in pure deterministic builders with strict size/depth/URL bounds, round-trip validation, and pre-send semantic text fallback.

| Candidate | Gate | Score (/100) | Provisional? | Gate & Evidence Notes |
|---|---|---:|---|---|
| `F04+ZoBaileys-Builders` | PASS | 94.5 | No | MIT F04 directly on U01 bb0a87e with 577-line unit tests + ZoBaileys strict validation, WAProto round-trip checks & pre-send semantic text fallback |
| `F01-Builders` | **FAIL** | 50.1 | Yes (insufficient perf/test) | GATE FAIL: GPL-3.0 license + plain JS + unbounded fetchBuffer(url) |
| `F03-rich-message-utils` | **FAIL** | 39.1 | Yes (insufficient perf/test) | GATE FAIL: Hardcodes fake botMetadata.verificationMetadata.proofs; compiled JS only |
| `F07-Builders` | **FAIL** | 37.6 | Yes (insufficient perf/test) | GATE FAIL: Source F07 is QUARANTINED (hidden newsletter auto-follow & WASM) |

## CL-MEDIA-SSRF-SAFETY (`MED-CORE-CRYPT-STREAM, MED-EXECFILE-REDOS-HARDENING, MED-SSRF-BOUNDED-FETCH, MED-AUDIO-NORM-WAVEFORM`)
- **Winner / Strategy:** `U01+F08+F04+ZoBaileys-Media` — `upstream + selective-port (F08, F04) + independent-implementation (SSRF guard)`
- **Rationale:** Eliminates shell-exec and ReDoS in core media utils while adding comprehensive SSRF, byte-cap, timeout, and temp-cleanup protections.

| Candidate | Gate | Score (/100) | Provisional? | Gate & Evidence Notes |
|---|---|---:|---|---|
| `U01+F08+F04+ZoBaileys-Media` | PASS | 97.0 | No | MIT; F08 execFile + ReDoS fix; F04 optional normalizeAudio; ZoBaileys SSRF DNS/IP/redirect/maxBytes/temp-cleanup guard |
| `F01-fetchBuffer` | **FAIL** | 34.2 | Yes (insufficient perf/test) | GATE FAIL: GPL-3.0 + unvalidated fetch(url) SSRF/OOM risk |

## CL-NEWSLETTER-AND-VOIP (`CH-NEWSLETTER-EXPLICIT, CALL-SIGNALING-SAFE, REJ-ABUSE-WASM-VOIP`)
- **Winner / Strategy:** `U01+ZoBaileys-ExplicitOnly` — `independent-implementation (explicit helpers) + reject (F02/F07 VoIP & auto-follow)`
- **Rationale:** Only explicit caller-authorized signaling/channel helpers pass security and provenance gates.

| Candidate | Gate | Score (/100) | Provisional? | Gate & Evidence Notes |
|---|---|---:|---|---|
| `U01+ZoBaileys-ExplicitOnly` | PASS | 96.2 | No | MIT; strictly caller-explicit channel/newsletter helpers + safe call signaling parser; zero auto-follow, zero unreviewed WASM |
| `F07-newsletter-voip` | **FAIL** | 23.6 | Yes (insufficient perf/test) | GATE FAIL: QUARANTINED — hidden auto-follow to 120363400612665352@newsletter + unreviewed whatsapp.wasm + vm.runInContext |
| `F02-voip` | **FAIL** | 24.6 | Yes (insufficient perf/test) | GATE FAIL: GPL-3.0 + QUARANTINED whatsapp.wasm + eval(code) |
