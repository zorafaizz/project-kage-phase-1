# KageLab — CLI, Control API & Optional Stdio MCP Contract

## 1. CLI Commands (`kagelab` / `npm run kagelab`)
Outputs structured JSON on `stdout`, operational/sanitized diagnostics on `stderr`.
Documented exit codes:
- `0`: success
- `2`: invalid input / unknown scenario
- `3`: policy / authorization denied (e.g., live disabled, kill switch active, pairing blocked)
- `4`: test assertion failure
- `5`: infrastructure / worker crash
- `6`: blocked pending manual verification

Core subcommands:
- `doctor --all --json`: checks Node runtime, UID isolation status, kill switch state, SQLite tables, recovers non-terminal interrupted runs, and verifies `KageMD` build + all 3 artifact SHA-256 digests.
- `approval init|show|approve|revoke`: manages persistent owner approval manifest (`configuration/approval-manifest.json`).
- `accounts setup --mode <hybrid|full>`, `accounts observer <alias>`, `accounts target <alias> <jid>`, `accounts pair <alias>`, `accounts resume <alias>`, `accounts reset <alias> --confirm`, `accounts status --json`.
- `controller start|status|stop` and `workers start <alias> --engine <role> --mode <mock|live>`, `workers status --json`, `workers stop <alias>`.
- `capabilities list --engine <candidate|stable|upstream> --json`
- `scenarios list --mode <offline|mock|live> --json`
- `test --scenario <id> [--from <alias> --to <alias>] --mode <offline|mock|live> --json`
- `compare --scenario <id> --engines candidate,stable,upstream --mode mock --json`
- `jobs inspect <runId> --json` / `evidence inspect <runId> --json` / `evidence latest --json` / `evidence purge --json` / `manual-review list|submit` / `report --format <json|md>` / `emergency-stop` / `rearm`
- `web init-auth [--password <pass>] [--generate-origin-secret]`: initializes salted owner passphrase (`configuration/web-auth.json`, `0o600`) and optional `X-Kage-Origin-Secret`.
- `web start [--host 127.0.0.1] [--port 3847] [--require-origin-secret]`: starts the authenticated Neobrutalism Control Center web UI + realtime SSE stream (`/api/events`). See [`cloudflare-worker/README.md`](../cloudflare-worker/README.md) for `kgwa.itsfaiz.my.id` Wrangler deployment.

## 2. Optional Stdio MCP Server (`dist/mcp/server.js`)
Implements JSON-RPC 2.0 over stdin/stdout exposing exactly 10 restricted tools:
`list_accounts`, `list_capabilities`, `list_scenarios`, `run_feature_test`, `compare_engines`, `inspect_test_result`, `get_protocol_trace`, `get_regression_report`, `request_manual_verification`, `stop_all_tests`.
No shell, raw socket, file browsing, pairing, or approval-grant tools exist.
