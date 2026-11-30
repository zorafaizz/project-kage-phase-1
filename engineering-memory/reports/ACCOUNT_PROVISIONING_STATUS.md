# Account Provisioning Status (`Stage D` — `BUG-LIVE-001` Repaired, Ready to Resume `wa-01`)

**Date:** 2026-11-29T22:07:00Z  
**Approval Manifest Verified (`/var/lib/kagelab`):** `apr-cf1ccd09-cd4` (`mode: "provisioning"`, `expiresAt: "2026-11-30T01:55:05.692Z"`, `ownerAck` all `true`)

| Alias | Assigned Role | Staged Engine Build | Artifact SHA-256 | Current Link State | Notes |
|---|---|---|---|---|---|
| `wa-01` | Alpha / candidate | `zobaileys@0.0.0-dev.2` | `3d0dcac87b7cb2235c9bdc371a29cbc8d3291a417204a82ea4c1b057872afe8a` | **`PENDING_RESUME` (`creds.json` `1,751B` `registered:true`)** | Pairing interrupted by `BUG-LIVE-001` (`515`); resume first using `accounts resume wa-01` without deleting creds! |
| `wa-02` | Beta / stable | `zobaileys@0.0.0-dev.0` | `475bc3df4320b330fb0470fd326e8cf6bd1487ab5a7724a82b3a0c50d7a8a8a4` | `UNPROVISIONED` | Pair next after `wa-01` connects |
| `wa-03` | Reference | `baileys@7.0.0-rc14` (`U01`) | `254f5a1155b95d4665001aedd291915c2036cc7537c5685da1778c79dcaa872b` | `UNPROVISIONED` | Pair sequentially after `wa-02` |
| `wa-04` | Observer | Official WhatsApp Client | `null` | `UNPROVISIONED` | Register with `accounts observer wa-04` |
