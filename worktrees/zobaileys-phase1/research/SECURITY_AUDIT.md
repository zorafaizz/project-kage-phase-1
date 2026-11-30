# Security & Supply-Chain Audit (`research/SECURITY_AUDIT.md`)

**Audit Date:** 2026-11-29  
**Machine-Readable Findings:** [SECURITY_FINDINGS.json](file:///root/projects/whatsapp/ZoBaileys/research/SECURITY_FINDINGS.json)  
**Scanner Tool:** `/root/projects/whatsapp/zobaileys-research/tools/audit_sources.py`  
**Audit Scope:** Static supply-chain, dependency, license, binary artifact, outbound network, dynamic execution, credential access, and abuse/malware review across `U01`–`U03` and `F01`–`F08`.

## 1. Source Security Classifications

> **Policy:** Source-level clearance is never blanket approval of every file or function. Every selectively ported patch is individually audited line-by-line. Quarantined or copyleft sources are never executed or directly copied.

| ID | Candidate | Revision | License | Classification | Summary of Findings |
|---|---|---|---|---|---|
| **U01** | WhiskeySockets/Baileys | `bb0a87e032` | `MIT` | `CLEARED_FOR_SELECTED_REUSE` | Baseline MIT upstream. Only `preinstall` hook is `node ./engine-requirements.js` (10-line Node >=20 check). Note `src/Utils/messages-media.ts` uses `exec` for optional `ffmpeg` invocation (remediated in `F08` using `execFile`). |
| **U02** | WhiskeySockets Open PRs | 2026-11-29 (50 PRs, 30 diffs) | `MIT` (per-PR audit) | `CLEARED_FOR_SELECTED_REUSE` | Individual diffs audited before adoption. Note `pr-2918.diff` accidentally included `.claude/settings.local.json` with `curl` permissions — non-code artifacts are excluded. |
| **U03** | `proto-extract/` | `bb0a87e032` | `MIT` | `RESEARCH_ONLY` | Fetches `https://web.whatsapp.com/sw.js` and parses JS AST with `acorn`. Not executed in Phase 0. |
| **F01** | raoltech/baileys | `8568397918` | **`GPL-3.0`** | `LICENSE_REVIEW_REQUIRED` | Incompatible GPL-3.0 license (`LICENSE` + `package.json`, despite GitHub `NOASSERTION`). `src/Builders/index.js:139` has unvalidated `fetchBuffer(url)` lacking SSRF/size/timeout bounds. |
| **F02** | JAPofc/baileys | `a8f212d3cc` | **`GPL-3.0-or-later`** | `LICENSE_REVIEW_REQUIRED` (VoIP subtree `QUARANTINED`) | Incompatible GPL-3.0-or-later license. Bundles `lib/assets/wasm/whatsapp.wasm` + minified Meta loader + `eval(code)` (`lib/VoIP/worker-bootstrap.js:352`) + runtime fetch to `raw.githubusercontent.com` (`lib/Socket/username.js:29`). |
| **F03** | itsliaaa/baileys | `b07993d7d2` | `MIT` | `RESEARCH_ONLY` | MIT license confirmed, but repository publishes compiled `lib/` JS + `.d.ts` only (no TypeScript `src/` or tests). Used only as behavioral reference for independent TypeScript design. |
| **F04** | RikPrmna/Baileys | `549dd53a76` | `MIT` | `CLEARED_FOR_SELECTED_REUSE` | Direct git fork of `U01` (`bb0a87e032`, +31 commits), full TS `src/` + Jest tests. Static scan clean across all commits. |
| **F05** | AunuCore/AunuBaileys-lib | `09cdebced9` | **`AGPL-3.0-only`** | `LICENSE_REVIEW_REQUIRED` | Incompatible AGPL-3.0-only license. Studied purely at architectural/behavioral level (`RESEARCH_ONLY`); zero code copied. |
| **F06** | @cielstave/baileys | `npm:1.0.0` | `MIT` (tarball) / 404 repo | `LICENSE_REVIEW_REQUIRED` | Declared GitHub repo `https://github.com/cielstave/baileys` returns HTTP 404 (source provenance gap) and tarball ships compiled `lib/` JS only. No direct code reuse. |
| **F07** | Lynxcode-id/elyra-baileys | `1c21e1a863` | `MIT` (file) | **`QUARANTINED`** | **Critical:** `lib/Socket/newsletter.js:220-311` implements `triggerAutoFollow` targeting hardcoded `'120363400612665352@newsletter'` 5s after socket open. Also bundles `whatsapp.wasm` + `vm.runInThisContext`/`vm.runInContext` in `lib/VoIP/`. Never execute or copy. |
| **F08** | wppconnect-team/baileys | `5b4a0f755e` | `MIT` | `CLEARED_FOR_SELECTED_REUSE` | Official fork of `U01` (`bb0a87e032`). Includes `execFile` shell-injection hardening (`messages-media.ts`), CodeQL fixes, dependency updates, and proto validation CI. |

## 2. Restricted Exclusion Register

| Exclusion ID | Source | Location | Category | Summary (Neutral) | Disposition |
|---|---|---|---|---|---|
| `EXCL-001` | `F07` | `lib/Socket/newsletter.js:220-311`, `lib/Utils/messages.js:42` | Hidden auto-follow | Hardcoded newsletter JID (`120363400612665352@newsletter`) followed automatically after socket open unless disabled. | `REJECTED_AND_QUARANTINED` |
| `EXCL-002` | `F02`, `F07` | `lib/assets/wasm/whatsapp.wasm`, `lib/VoIP/worker-bootstrap.js`, `lib/VoIP/wasm-engine.js` | Unreviewed WASM & `eval`/`vm` | Prebuilt proprietary/extracted WASM blob executed with `eval()` / `vm.runInContext` over minified loader code. | `REJECTED_AND_QUARANTINED` |
| `EXCL-003` | `F02` | `lib/Socket/username.js:29` | Runtime remote fetch | Fetches remote raw GitHub source text during runtime operation. | `REJECTED` |
| `EXCL-004` | `F01` | `src/Builders/index.js:139` | Unbounded SSRF fetch | `fetchBuffer(url)` performs raw `fetch(url)` without protocol, private-IP, redirect, timeout, or byte limits. | `REPLACED_BY_SSRF_SAFE_MEDIA_MODULE` |

## 3. Dependency Supply-Chain Audit (`ZoBaileys` Baseline)

- Installed with `npm install --ignore-scripts` (lifecycle scripts disabled during install).
- Inspected `engine-requirements.js` (10 lines, Node `>=20` check), `whatsapp-rust-bridge@0.5.4` (MIT, 0 runtime deps, 0 install scripts), `libsignal@6.0.0` (GPL-3.0, 0 install scripts).
- `npm audit --json` on baseline lockfile:
  - **0 critical** vulnerabilities
  - **0 vulnerabilities** in core runtime `dependencies`
  - **27 advisories** (7 high, 20 moderate) exclusively in `devDependencies` (`jest`, `release-it`, `typedoc`, transitive `undici`, `basic-ftp`, `glob`, `minimatch`) and optional peer dependency `link-preview-js <=4.0.3` (SSRF advisories `GHSA-4gp8-rjrq-ch6q`, `GHSA-cpjf-6666-r8fx`).
- Mitigation: ZoBaileys introduces an explicit SSRF URL validator & bounded streaming fetcher in `src/Extensions/media/` and never enables `link-preview-js` silently for arbitrary URLs without validation.
