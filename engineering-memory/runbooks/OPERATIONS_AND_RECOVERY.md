# Operations, Recovery & Rollback Runbook (`engineering-memory/runbooks/OPERATIONS_AND_RECOVERY.md`)

## 1. Offline Engineering Preflight
```bash
cd /root/projects/whatsapp/Project-KAGE-Phase-1/KageLab
npm run kagelab -- doctor --all --json
```
Exit code `0` verifies SQLite WAL tables (`17`), recovers any crashed non-terminal jobs to `INCONCLUSIVE`, and reports `"liveGateStatus": "BLOCKED_LIVE_ROOT_IDENTITY"` when running as `uid=0`.

## 2. Running Mock Verification & Multi-Engine Compare
```bash
npm run kagelab -- scenarios list --mode mock --json
npm run kagelab -- test --scenario MSG-TEXT-001 --mode mock --json
npm run kagelab -- compare --scenario MSG-TEXT-001 --engines candidate,stable,upstream --mode mock --json
```
All worker processes run in isolated child OS PIDs (`worker-process.js`), validate artifact SHA-256 digests fail-closed, and store sanitized evidence only in SQLite WAL.

## 3. Emergency Stop & Operator Rearm
- **Trigger Kill Switch (persists across restarts):**
  `npm run kagelab -- emergency-stop --reason "operator-stop"`
- **Effect:** Immediately denies all new jobs (`BLOCKED` / `kill-switch-active`) across CLI, orchestrator, and MCP (`stop_all_tests`).
- **Rearm:** Operator-only API (`db.rearmKillSwitch(operatorId, reason)`), never exposed through AI/MCP tools.

## 4. Artifact Promotion & Code Rollback (Zero Cryptographic Key Rollback)
- **Immutable Stage Paths:**
  - Stable Phase 0 artifact: `/root/projects/whatsapp/Project-KAGE-Phase-1/artifacts/zobaileys-stable-0.0.0-dev.0.tgz`
  - Candidate Phase 1 artifact: `/root/projects/whatsapp/Project-KAGE-Phase-1/artifacts/zobaileys-candidate-0.0.0-dev.1.tgz`
- **Safe Rollback Rule:** Stop worker processes (`KageRuntime.stop()` / `emergency-stop`), switch `KageMD` / `KageLab` build reference back to `zobaileys-stable-0.0.0-dev.0.tgz`, and restart. **NEVER overwrite or restore stale Signal key files/snapshots in `auth/`** as a code rollback — Signal ratchet divergence requires forward recovery or manual owner re-pairing.

## 5. Evidence Purge & Log Hygiene
- Expired evidence rows (`expires_at < now`) can be safely pruned via `db.purgeExpiredEvidence()`. Purge touches ONLY `KageLab` evidence rows and never touches auth session custody directories.
