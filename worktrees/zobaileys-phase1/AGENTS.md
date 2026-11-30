# AGENTS.md — ZoBaileys Local Engineering Governance

## Scope and Phase Boundary

- **Working Name:** ZoBaileys (`zobaileys`, `0.0.0-dev.0`, `private: true`)
- **Upstream Baseline:** `WhiskeySockets/Baileys` (`master` commit `bb0a87e0326ca8f882fe716c7ee42da362f73fc0`, 5 commits ahead of `v7.0.0-rc14`, MIT)
- **Current Phase:** **Phase 0 (Local Offline Engineering Preview)**
- **Out of Scope (Strictly Blocked in Phase 0):** Kage MD bot base, live WhatsApp account connections, device pairing, sending real messages, loading real/production session credentials, `npm publish`, `git push`, remote repository creation.

## Non-Negotiable Rules

1. **Workspace Isolation:** Work strictly inside `/root/projects/whatsapp/ZoBaileys` and `/root/projects/whatsapp/zobaileys-research`. Never touch other projects, bot deployments, production credentials, or system-wide configuration.
2. **Offline-Only Verification:** Use synthetic fixtures, mock WebSocket transport, local fake servers, and unit/contract/fault/fuzz tests only. Never execute `test:e2e` against real servers or connect to WhatsApp Web in Phase 0.
3. **Supply-Chain & Security Gate:**
   - Never run code, lifecycle scripts, or package installs inside `/root/projects/whatsapp/zobaileys-research/sources/`.
   - Audit dependencies and source files statically before importing or executing. Install ZoBaileys dependencies with `--ignore-scripts` first.
   - Zero hidden channel follows (`newsletterFollow`), hidden group joins (`groupAcceptInvite`), telemetry, external uploads, or view-once bypasses.
   - Zero abusive/crash/malformed attack payloads or bulk messaging tooling. Record discovered abuse patterns neutrally in the restricted exclusion register only.
4. **License & Provenance Integrity:**
   - Preserve upstream MIT license (`Copyright (c) 2026 Rajeh Taher/WhiskeySockets`) and third-party notices.
   - Never copy code directly from GPL/AGPL (`F01`, `F02`, `F05`) or unprovenanced/unreviewed sources (`F06`, unclear files). Independently designed implementations from documented specifications/contracts are allowed with original code and tests.
   - Every integrated change must carry provenance (`source_id`, `commit`, `file`, `symbol`, `license`) or independent-design rationale.
5. **No Fabrication:** Report only observed files, commits, symbols, scores, counts, and actual post-edit test/command outputs. Distinguish `OFFLINE_VERIFIED` from `LIVE_PENDING`.

## Code Style & Architecture Conventions

- Preserve upstream directory structure (`src/Socket`, `src/Utils`, `src/Types`, `src/WABinary`, `src/Signal`, `src/WAUSync`, `src/Defaults`, `WAProto`).
- Isolate ZoBaileys additions under `src/Extensions/` (`registry`, `diagnostics`, `session`, `identity`, `messaging`, `media`, `protocol`, `compatibility`) and re-export cleanly via `src/index.ts`.
- Follow strict TypeScript (`strict`, `strictNullChecks`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`), tabs, single quotes, no semicolons, `Boom` with `statusCode` for protocol/recoverably typed errors, `ILogger` structured logging with secret redaction, and `WABinary` JID helpers.
- One primary canonical implementation per capability; public aliases delegate to canonical implementations.
- Keep `research/PROGRESS.md` updated and commit cleanly at each wave checkpoint.
