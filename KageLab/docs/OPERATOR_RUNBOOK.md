# KageLab — Operator Runbook (Offline Verification & Safe Operations)

## 1. Preflight & Health Check
```bash
cd /home/ubuntu/projects/project-kage-phase-1/KageLab
lab_state="$(mktemp -d)"
npm run kagelab -- --state-dir "$lab_state" doctor --all --json
```
Expected when running as `uid=0`: `"rootTrustModel": "OWNER_ACCEPTED_RISK_SANDBOX_ONLY"`.

## 2. Offline Mock Test & Engine Comparison
```bash
npm run kagelab -- --state-dir "$lab_state" scenarios list --mode mock --json
npm run kagelab -- --state-dir "$lab_state" test --scenario MSG-TEXT-001 --mode mock --json
npm run kagelab -- --state-dir "$lab_state" compare --scenario MSG-TEXT-001 --engines candidate,stable,upstream --mode mock --json
npm run kagelab -- --state-dir "$lab_state" evidence latest --json
npm run kagelab -- --state-dir "$lab_state" report --format md
```
Each engine runs in an isolated OS child process (`workerPid` distinct per invocation) and verifies the target artifact SHA-256 before execution.

## 3. Persistent Controller & Workers (Optional Local UDS Mode)
```bash
npm run kagelab -- --state-dir "$lab_state" controller start
npm run kagelab -- --state-dir "$lab_state" workers start wa-01 --engine candidate --mode mock
npm run kagelab -- --state-dir "$lab_state" test --scenario MSG-TEXT-001 --from wa-01 --to wa-02 --mode mock --json
npm run kagelab -- --state-dir "$lab_state" workers stop wa-01
npm run kagelab -- --state-dir "$lab_state" controller stop
```

## 4. Emergency Kill Switch & Recovery
```bash
npm run kagelab -- --state-dir "$lab_state" emergency-stop --reason "operator-halt"
```
Kill switch state is persisted in SQLite WAL table `stop_events` and survives process restarts. Non-terminal `RUNNING` jobs present after a crash are recovered on next startup (`doctor`) into terminal status `INCONCLUSIVE` and are never automatically replayed.
