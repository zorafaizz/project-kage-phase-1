# Dependency, Advisory & License Review

**Source:** `ZoBaileys/package.json`, `ZoBaileys/package-lock.json` (`sha256: 80190d43...`), `engineering-memory/reports/phase0-npm-audit.json`  
**Audit Output Summary:** `27` total vulnerability entries (`0` critical, `7` high, `20` moderate, `0` low).

## 1. Reachability Analysis (Runtime vs Optional Peer vs Dev)

| Package | Max Severity | Category in `ZoBaileys` | Advisories / Via | Reachability & Mitigation |
|---|---|---|---|---|
| `link-preview-js` (`<=4.0.3`) | **High** | `peerDependencies` (direct, optional) | `GHSA-4gp8-rjrq-ch6q` (IPv6/loopback SSRF), `GHSA-cpjf-6666-r8fx` (DNS Rebinding SSRF bypass) | **Reachable only if host installs & invokes optional link-preview URL fetching.** Keep disabled for untrusted inputs (`HYP-004`) and validate via `BoundedMediaFetcher` with IP pinning (`HYP-003`). |
| `undici` (`7.0.0 - 7.30.0`) | **High** | Transitive (`dev` via `release-it`) | `GHSA-4cwx-7wf7-3272`, `GHSA-8xcm-r25x-g524` | Transitive under dev release tooling; also note Node `v24.22.3` built-in `fetch` should not be fed unvalidated URLs without SSRF pinning. |
| `basic-ftp`, `get-uri`, `pac-proxy-agent`, `proxy-agent`, `release-it` | **High** | `devDependencies` / transitive under `release-it` | `GHSA-c475-qrg2-pj4r`, `GHSA-5pm8-86m8-9m6r` | Dev-only publish/release toolchain. `release-it` is never imported at runtime and `private: true` forbids publication. |
| `jest`, `@jest/*`, `babel-*`, `glob`, `minimatch`, `test-exclude`, `typedoc*` | **Moderate** (`20`) | `devDependencies` | `GHSA-3g3m-2fjr-6pw4` (`glob`), `GHSA-g3hv-75wg-m249` (`minimatch`) | Strictly dev-time test/doc tooling; never packed into `zobaileys-stable-0.0.0-dev.0.tgz` runtime dependencies. |

## 2. Core Runtime & License Obligations (`ZoBaileys`)
- Core runtime dependencies pinned via lockfile: `libsignal@^6.0.0` (**GPL-3.0**), `whatsapp-rust-bridge@0.5.4`, `protobufjs@^7.5.6` (BSD-3-Clause), `ws@^8.13.0` (MIT), `pino@^9.6` (MIT), `p-queue@^9.0.0` (MIT), `@hapi/boom@^9.1.3` (BSD-3-Clause), `async-mutex@^0.5.0` (MIT), `lru-cache@^11.1.0` (ISC), `music-metadata@^11.12.3` (MIT), `@cacheable/node-cache@^1.4.0` (MIT).
- **GPL-3.0 Notice (`RISK-007`):** `ZoBaileys/package.json` declares `"license": "MIT"` inherited from upstream `U01`, yet depends directly on `libsignal@^6.0.0` (GPL-3.0). Do **not** assume `"private": true` resolves downstream distribution licensing questions; any redistribution outside local engineering workspace requires legal license review and preserves `docs/THIRD_PARTY_NOTICES.md`.

## 3. Phase 1 New Workspace Dependency Policy
- `KageMD`: minimal pinned dependencies (`zod`, `pino`, `file:../artifacts/zobaileys-stable-0.0.0-dev.0.tgz`, dev `typescript`, `vitest`). Storage uses Node `v24.22.3` built-in `node:sqlite`.
- `KageLab`: minimal pinned dependencies (`zod`, `commander`, dev `typescript`, `vitest`). Database & IPC use Node built-ins (`node:sqlite`, `node:child_process`, JSON-RPC over stdio for MCP).
- `ZPIL`: minimal pinned dependencies (`protobufjs@7.5.6`, dev `fast-check`, `typescript`, `vitest`). Zero Redis, zero native C++ addons, zero telemetry SDKs.
- All `npm install` commands run with `--ignore-scripts`.
