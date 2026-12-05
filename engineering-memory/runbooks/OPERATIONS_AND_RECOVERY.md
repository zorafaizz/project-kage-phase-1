# Operations, Recovery & Rollback Runbook (`engineering-memory/runbooks/OPERATIONS_AND_RECOVERY.md`)

## 1. Offline Engineering Preflight
```bash
cd /home/ubuntu/projects/project-kage-phase-1/KageLab
lab_state="$(mktemp -d)"
npm run kagelab -- --state-dir "$lab_state" doctor --all --json
```
Exit code `0` verifies SQLite WAL tables (`17`), recovers any crashed non-terminal jobs to `INCONCLUSIVE`, checks `KageMD/dist/index.js` and all 3 artifact digests, and reports `"rootTrustModel": "OWNER_ACCEPTED_RISK_SANDBOX_ONLY"` when running as `uid=0`.

## 2. Running Mock Verification & Multi-Engine Compare
```bash
npm run kagelab -- --state-dir "$lab_state" scenarios list --mode mock --json
npm run kagelab -- --state-dir "$lab_state" test --scenario MSG-TEXT-001 --mode mock --json
npm run kagelab -- --state-dir "$lab_state" compare --scenario MSG-TEXT-001 --engines candidate,stable,upstream --mode mock --json
npm run kagelab -- --state-dir "$lab_state" evidence latest --json
npm run kagelab -- --state-dir "$lab_state" report --format md
```
All worker processes run in isolated child OS PIDs (`worker-process.js` or `persistent-worker.js`), stage tarballs outside the Git tree (`$lab_state/runtime-oneshot` / `$lab_state/runtime`), validate artifact SHA-256 digests fail-closed, and store sanitized evidence only in SQLite WAL.

## 3. Emergency Stop & Operator Rearm
- **Trigger Kill Switch (persists across restarts):**
  `npm run kagelab -- emergency-stop --reason "operator-stop"`
- **Effect:** Immediately denies all new jobs (`BLOCKED` / `kill-switch-active`) across CLI, orchestrator, and MCP (`stop_all_tests`).
- **Rearm:** Operator-only API (`db.rearmKillSwitch(operatorId, reason)`), never exposed through AI/MCP tools.

## 4. Artifact Promotion & Code Rollback (Zero Cryptographic Key Rollback)
- **Immutable Stage Paths:**
  - Stable Phase 0 artifact: `/home/ubuntu/projects/project-kage-phase-1/artifacts/zobaileys-stable-0.0.0-dev.0.tgz`
  - Candidate Phase 1.5 artifact: `/home/ubuntu/projects/project-kage-phase-1/artifacts/zobaileys-candidate-0.0.0-dev.2.tgz`
  - Upstream U01 reference artifact: `/home/ubuntu/projects/project-kage-phase-1/artifacts/upstream-u01-bb0a87e032.tgz`
- **Safe Rollback Rule:** Stop worker processes (`KageRuntime.stop()` / `emergency-stop`), switch `KageMD` / `KageLab` build reference back to `zobaileys-stable-0.0.0-dev.0.tgz`, and restart. **NEVER overwrite or restore stale Signal key files/snapshots in `auth/`** as a code rollback — Signal ratchet divergence requires forward recovery or manual owner re-pairing.

## 5. Evidence Purge & Log Hygiene
- Expired evidence rows (`expires_at < now`) can be safely pruned via `db.purgeExpiredEvidence()`. Purge touches ONLY `KageLab` evidence rows and never touches auth session custody directories.
