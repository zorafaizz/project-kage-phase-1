# AGY MCP Integration & CLI Parity Report (`Stage C`)

**Date:** 2026-11-29  
**MCP Server Binary:** `node /root/projects/whatsapp/Project-KAGE-Phase-1/KageLab/dist/mcp/server.js` (stdio JSON-RPC 2.0)  
**AGY Binary Discovered:** `/root/.local/bin/agy` (`rc=0`)  
**AGY Global Config Discovered:** [`/root/.gemini/config/mcp_config.json`](file:///root/.gemini/config/mcp_config.json) (schema: `{ "mcpServers": { "<name>": { "command": "...", "args": [...] } } }`, verified in `agy-customizations/docs/mcp_servers.md`).

## 1. Security & Config Preservation Stance
- `/root/.gemini/config/mcp_config.json` currently registers `playwright`, `chrome-devtools`, and `context7` and was **preserved untouched** per Phase 1.5 §5.3 ("Do not overwrite unrelated MCP configuration. Back up relevant configuration before any approved edit").
- No live AGY conversation MCP auto-registration was executed silently without owner permission.

## 2. Verified 10-Tool Surface (`KageLab/src/mcp/server.ts`)
Verified both via `KageLab/tests/orchestration/orchestrator-and-mcp.test.ts` AND live stdio JSON-RPC pipe (`initialize`, `tools/list`, `tools/call`):
1. `list_accounts` (masked aliases & roles only)
2. `list_capabilities` (42 reconciled feature records)
3. `list_scenarios` (approved scenario manifests)
4. `run_feature_test` (scenario ID + mode -> policy-gated execution)
5. `compare_engines` (`candidate`, `stable`, `upstream` in isolated OS processes)
6. `inspect_test_result` (`runId` -> sanitized status)
7. `get_protocol_trace` (`runId` -> sanitized evidence hash/metadata)
8. `get_regression_report` (aggregate counts & build digests)
9. `request_manual_verification` (`runId` -> `wa-04` manual review ticket)
10. `stop_all_tests` (triggers persistent emergency kill switch)

**Denied Tools Proof:** Arbitrary shell execution (`exec_shell`), file reads, pairing, target mutation, and manifest approval are **absent** from `MCP_TOOLS` and rejected cleanly (`Disallowed or unknown MCP tool`).

## 3. Optional Owner Registration Snippet (Only If Owner Wants AGY MCP Enabled)
Back up `/root/.gemini/config/mcp_config.json` first, then add `"kagelab"`:
```json
"kagelab": {
  "command": "node",
  "args": ["/root/projects/whatsapp/Project-KAGE-Phase-1/KageLab/dist/mcp/server.js"],
  "env": {
    "KAGELAB_STATE_DIR": "/var/lib/kagelab"
  }
}
```
Full CLI parity remains active at all times via `npm run kagelab -- ...` without requiring MCP registration.
