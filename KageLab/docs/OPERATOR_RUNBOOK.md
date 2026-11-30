# KageLab — Operator Runbook (Offline Verification & Safe Operations)

## 1. Preflight & Health Check
```bash
cd /root/projects/whatsapp/Project-KAGE-Phase-1/KageLab
npm run kagelab -- doctor --all --json
```
Expected when running as `uid=0`: `"liveGateStatus": "BLOCKED_LIVE_ROOT_IDENTITY"`.

## 2. Offline Mock Test & Engine Comparison
```bash
npm run kagelab -- scenarios list --mode mock --json
npm run kagelab -- test --scenario MSG-TEXT-001 --mode mock --json
npm run kagelab -- compare --scenario MSG-TEXT-001 --engines candidate,stable,upstream --mode mock --json
```
Each engine runs in an isolated OS child process (`workerPid` distinct per invocation) and verifies the target artifact SHA-256 before execution.

## 3. Emergency Kill Switch & Recovery
```bash
npm run kagelab -- emergency-stop --reason "operator-halt"
```
Kill switch state is persisted in SQLite WAL table `stop_events` and survives process restarts. Non-terminal `RUNNING` jobs present after a crash are recovered on next startup (`doctor`) into terminal status `INCONCLUSIVE` and are never automatically replayed.
