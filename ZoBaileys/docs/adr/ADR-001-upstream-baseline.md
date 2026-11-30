# ADR-001: Canonical Upstream Baseline Selection

**Status:** Accepted  
**Date:** 2026-11-29

## Context
We evaluated `WhiskeySockets/Baileys` (`U01`) across `v6.7.24`, `v7.0.0-rc14` (`7e7b0757e3`), and `master` (`bb0a87e032`).

## Decision
Select `U01` `master` at commit `bb0a87e0326ca8f882fe716c7ee42da362f73fc0` as the canonical baseline.

## Rationale
`master` is 5 commits ahead of `v7.0.0-rc14`, adding `#2741` (`WIN_HYBRID` replacing retired `WIN32`) and `#2900` (preventing downloads on `a.whatsapp.net` placeholder host), passes `tsc`, `npm run build`, and all 410/410 upstream Jest tests, and serves as the exact branch ancestor of MIT forks `F04` and `F08`.
