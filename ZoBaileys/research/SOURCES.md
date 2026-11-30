# Reference Source Manifest (`research/SOURCES.md`)

**Verification Date:** 2026-11-29  
**Machine-Readable Manifest:** [sources.json](file:///root/projects/whatsapp/ZoBaileys/research/sources.json)  
**Research Snapshot Root (outside runtime package):** `/root/projects/whatsapp/zobaileys-research/sources/`

All sources were acquired read-only without submodule recursion, without Git hooks/filters, and without running install/lifecycle scripts or executing candidate code.

## Source Inventory

| ID | Candidate | URL / Origin | Branch / Tag | Pinned Revision | License (Observed) | Lineage vs U01 | Structure & Tests |
|---|---|---|---|---|---|---|---|
| **U01** | WhiskeySockets/Baileys | https://github.com/WhiskeySockets/Baileys | `master` (`v7.0.0-rc14` + 5 commits) | `bb0a87e0326ca8f882fe716c7ee42da362f73fc0` (2026-11-14) | `MIT` | Canonical baseline | TypeScript `src/`, Jest unit/integration tests |
| **U02** | WhiskeySockets/Baileys Open PRs | https://github.com/WhiskeySockets/Baileys/pulls | `master` PR queue | Snapshot 2026-11-29 (50 open PRs, 30 diffs saved) | `MIT` (upstream PR policy; per-PR review required) | Patches targeting `U01` | Patch diffs targeting `src/` and tests |
| **U03** | WhiskeySockets/Baileys `proto-extract` | https://github.com/WhiskeySockets/Baileys/tree/master/proto-extract | `master` | `bb0a87e0326ca8f882fe716c7ee42da362f73fc0` | `MIT` | Upstream subdir | Node/Acorn extraction script (not executed in Phase 0) |
| **F01** | raoltech/baileys | https://github.com/raoltech/baileys | `main` (`1.1.0`) | `85683979188851789af85f0aec609bd3ca03cc41` (2026-07-22) | **`GPL-3.0`** (GitHub API showed `NOASSERTION`, but `LICENSE` & `package.json` declare GPL-3.0) | Unrelated git history (rebased/squashed) | Plain JS `src/`, no `.d.ts`, no tests |
| **F02** | JAPofc/baileys | https://github.com/JAPofc/baileys | `main` (`2.5.1`) | `a8f212d3cc6f3721d972f7585c855df56a841bdd` (2026-11-24) | **`GPL-3.0-or-later`** | Unrelated git history | Compiled `lib/` + `.d.ts` + tests/scripts |
| **F03** | itsliaaa/baileys | https://github.com/itsliaaa/baileys | `main` (`0.5.6`) | `b07993d7d2b3dbd64899d5251388d441f3dae0c4` (2026-11-14) | `MIT` (Rajeh Taher + Lia Wynn) | Unrelated git history | Compiled `lib/` + `.d.ts` only (no `src/`, no tests) |
| **F04** | RikPrmna/Baileys | https://github.com/RikPrmna/Baileys | `master` (`7.0.0-rc14.1`) | `549dd53a76e458bcf903a841f887301d777634f1` (2026-11-27) | `MIT` | Direct fork of `U01` (`bb0a87e032`, +31 commits) | TypeScript `src/`, Jest tests |
| **F05** | AunuCore/AunuBaileys-lib | https://github.com/AunuCore/AunuBaileys-lib | `main` (`3.0.1`) | `09cdebced90f9fb7b49089d72c551cda3258b227` (2026-11-29) | **`AGPL-3.0-only`** | Unrelated git history | TypeScript `src/` + Vitest/test suite |
| **F06** | @cielstave/baileys | https://www.npmjs.com/package/@cielstave/baileys (GitHub URL 404) | `latest` (`1.0.0`) | Tarball SHA-256 `498` files verified (`sha512-nCIMz34bE1gF...`) | `MIT` in `package.json`/`LICENSE` (source repo 404 → provenance gap) | Structural derivative of `U01` | Compiled `lib/` + `.d.ts` only (no `src/`) |
| **F07** | Lynxcode-id/elyra-baileys | https://github.com/Lynxcode-id/elyra-baileys | `main` (`1.2.5`) | `1c21e1a863a17664a17c074a3d99f4fb5a9a39b4` (2026-11-05) | `MIT` in `LICENSE`/`package.json` (GitHub API `NOASSERTION`) | Derived from `F03` (`itsliaaa`), unrelated git history | Compiled `lib/` + `.d.ts` only (no `src/`, no tests) |
| **F08** | wppconnect-team/baileys | https://github.com/wppconnect-team/baileys | `master` (`7.0.0-rc14`) | `5b4a0f755e7f3035ab20593e258cb069c37e8476` (2026-11-17) | `MIT` | Official GitHub fork of `U01` (`bb0a87e032`) | TypeScript `src/`, Jest tests, CI/security/proto-check workflows |

## Upstream Revision Selection Summary

- `v7.0.0-rc14` (`7e7b0757e3f9f3c7789fb1cfd2f241d5002a199a`, 2026-07-29) is the latest tagged npm release of `baileys` / `@whiskeysockets/baileys`.
- `master` (`bb0a87e0326ca8f882fe716c7ee42da362f73fc0`, 2026-11-14) is **5 commits ahead** of `v7.0.0-rc14`, including two important protocol/media bug fixes:
  - `0af2386292`: `fix: advertise WIN_HYBRID instead of retired WIN32 web sub-platform (#2741)`
  - `a5c3ee753f`: `fix(media): don't build downloads on the a.whatsapp.net placeholder host (#2900)`
- Therefore, **ZoBaileys selects `U01` `master` at `bb0a87e0326ca8f882fe716c7ee42da362f73fc0`** as its exact pinned upstream baseline.
