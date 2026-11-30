# Owner Live Pairing, Approval & Operational Runbook (Phase 1.5 — Stage D)

**Current Stage D Verdict:** **Awaiting Owner Execution (`BLOCKED_LIVE` until owner approves and pairs locally)**  
**Residual Trust Disclosure (`ADR-107`):** This sandbox runs AGY as `root (uid=0)`. File modes (`0700`/`0600`), process locks, UDS ACLs (`0600`), and per-file SHA-256 verification prevent accidental mistakes only — **never** treat them as cryptographic isolation against root. Use dedicated expendable test accounts (`wa-01..wa-04`) with **zero** personal or production data.

## 1. Safety Rules — What NEVER Goes Into AGY / Chat / Git / Logs
- **NEVER** paste the four phone numbers, SMS OTPs, QR payload strings, 8-character pairing codes, `creds.json`, Signal keys, or real chat screenshots containing numbers/unrelated chats into AGY prompts or reports.
- Execute `accounts pair` **exclusively inside your own private interactive local terminal (TTY)** outside any AI-captured terminal log.

## 2. Exact Verified Commands (Run Locally in `/root/projects/whatsapp/Project-KAGE-Phase-1/KageLab`)
Choose an owner-controlled state root outside Git (e.g., `/var/lib/kagelab`):

```bash
cd /root/projects/whatsapp/Project-KAGE-Phase-1/KageLab

# Step 1: Preflight health check (no network activity)
npm run kagelab -- --state-dir /var/lib/kagelab doctor --all --json

# Step 2: Register the 4 logical account roles in SQLite (no network activity)
npm run kagelab -- --state-dir /var/lib/kagelab accounts setup --mode hybrid

# Step 3: Authorize ONLY provisioning mode (valid 4 hours, explicit owner sign-off)
npm run kagelab -- --state-dir /var/lib/kagelab approval approve \
  --mode provisioning \
  --ttl-hours 4 \
  --accept-root-risk \
  --confirm-terms \
  --confirm-dedicated-accounts

# Step 4: Pair the 3 linked engine accounts SEQUENTIALLY in your private TTY
# (wa-01 -> candidate 0.0.0-dev.2, wa-02 -> stable 0.0.0-dev.0, wa-03 -> upstream U01 7.0.0-rc14)
npm run kagelab -- --state-dir /var/lib/kagelab accounts pair wa-01 --method code
npm run kagelab -- --state-dir /var/lib/kagelab accounts pair wa-02 --method qr
npm run kagelab -- --state-dir /var/lib/kagelab accounts pair wa-03 --method code

# Step 5: Register wa-04 official WhatsApp client observer context
npm run kagelab -- --state-dir /var/lib/kagelab accounts observer wa-04 --device "official-client-owner"

# Step 6: Inspect masked non-secret status
npm run kagelab -- --state-dir /var/lib/kagelab accounts status --json

# Step 7 (Before Stage E Wave E1): Map allowlisted test target JIDs locally (kept only in 0600 targets.json)
# npm run kagelab -- --state-dir /var/lib/kagelab accounts target wa-02 "<WA02_E164>@s.whatsapp.net"
# npm run kagelab -- --state-dir /var/lib/kagelab approval approve \
#   --mode live_approved --ttl-hours 2 \
#   --accept-root-risk --confirm-terms --confirm-dedicated-accounts \
#   --scenarios MSG-TEXT-001 --targets wa-01,wa-02,wa-03,wa-04
```

## 3. Emergency Stop, Controller & Revocation
```bash
# Persist emergency kill switch & halt active workers cleanly:
npm run kagelab -- --state-dir /var/lib/kagelab emergency-stop --reason "owner-halt"

# Immediately revoke approval back to mode="disabled":
npm run kagelab -- --state-dir /var/lib/kagelab approval revoke

# Persistent controller lifecycle (optional background TTY during Stage E):
npm run kagelab -- --state-dir /var/lib/kagelab controller start
npm run kagelab -- --state-dir /var/lib/kagelab controller status --json
npm run kagelab -- --state-dir /var/lib/kagelab workers status --json
```

## 4. Optional AGY MCP Registration
See [`AGY_MCP_INTEGRATION_REPORT.md`](file:///root/projects/whatsapp/Project-KAGE-Phase-1/engineering-memory/reports/AGY_MCP_INTEGRATION_REPORT.md) before making any owner-approved edit to `/root/.gemini/config/mcp_config.json`.
