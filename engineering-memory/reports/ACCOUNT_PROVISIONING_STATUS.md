# Account Provisioning Status (`Stage D` — `UNPROVISIONED` on Current Host, Ready for Owner Setup)

**Date:** 2026-12-05T04:32:00Z  
**Current Host Check (`/var/lib/kagelab`):** Directory `/var/lib/kagelab` is **absent** in this environment; no WhatsApp session files or owner approval manifests exist locally.  
**Historical Prior-Host Note:** On a previous host snapshot (`2026-11-29T22:07:00Z`), an initial `wa-01` pairing hit `BUG-LIVE-001` (`515 restartRequired`), which was patched in `KageMD` and `KageLab` (`accounts resume` + `--custom-code`). Those external session files are not present in this repository or on this machine.

| Alias | Assigned Role | Staged Engine Build | Artifact SHA-256 | Current Link State (This Host) | Notes |
|---|---|---|---|---|---|
| `wa-01` | Alpha / candidate | `zobaileys@0.0.0-dev.2` | `3d0dcac87b7cb2235c9bdc371a29cbc8d3291a417204a82ea4c1b057872afe8a` | `UNPROVISIONED` | Run `accounts setup` -> `approval approve --mode provisioning` -> `accounts pair wa-01 --method code` in local TTY |
| `wa-02` | Beta / stable | `zobaileys@0.0.0-dev.0` | `475bc3df4320b330fb0470fd326e8cf6bd1487ab5a7724a82b3a0c50d7a8a8a4` | `UNPROVISIONED` | Pair sequentially after `wa-01` connects |
| `wa-03` | Reference | `baileys@7.0.0-rc14` (`U01`) | `254f5a1155b95d4665001aedd291915c2036cc7537c5685da1778c79dcaa872b` | `UNPROVISIONED` | Pair sequentially after `wa-02` |
| `wa-04` | Observer | Official WhatsApp Client | `null` | `UNPROVISIONED` | Register with `accounts observer wa-04 --device "official-client-owner"` |
