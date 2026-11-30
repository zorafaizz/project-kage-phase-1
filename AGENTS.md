# Agent operating contract — Project KAGE Phase 1

Read `00-MASTER-DIRECTIVE.md`, then `specs/01-*` through `specs/09-*`. If running from the standalone master file, use its corresponding sections. Inspect the project's existing AGENTS.md and preserve Phase 0 scope/history; create scoped AGENTS.md in new projects as needed, not by overwriting existing rules.

- Offline first; live disabled by default. No publication, production changes, account abuse, permission bypass, speculative live probing, live fuzzing or stress testing.
- No credentials in model context, Git, logs, prompts, or reports. Owner pairs locally. Enforce live policy in a separate runtime, not merely by prompt. Root cannot be isolated with chmod alone.
- Actual files, source revisions and observed results are authoritative. Never invent evidence. Keep orthogonal feature statuses and distinguish blocked, untested, not applicable and excluded.
- Pin dependencies and exact upstream revision. Audit before executing untrusted code. Preserve Phase 0 checkpoint, use local worktrees for experiments, no destructive Git operations.
- Implement a working vertical slice first. Make reversible offline decisions and keep working if live permission is unavailable. Halt only the affected unsafe or blocked activity.
- Maintain PROJECT_STATE, NEXT_ACTIONS, decisions, hypotheses, provenance, evidence and local commit checkpoints. Re-run tests before promotion. Never roll back active Signal key state as a normal code rollback.
- Report results in Indonesian with actual commands, test counts, remaining risks and owner actions. No time promises or fabricated success.
