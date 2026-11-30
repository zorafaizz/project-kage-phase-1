# Scope & Rules — KageLab (`/root/projects/whatsapp/Project-KAGE-Phase-1/KageLab`)

- **Role:** Deterministic orchestration, policy gate, 15-table evidence SQLite WAL store, multi-process worker isolation, CLI (`kagelab`), and restricted 10-tool stdio MCP adapter.
- **No Unconstrained AI Tooling:** Zero generic shell, SQL, URL fetch, session-file read, pairing, or raw WhatsApp node tools in CLI or MCP.
- **Defense in Depth:** Both the broker/policy engine AND each child worker independently validate scenario/operation schemas and reject build-identity mismatches (`fail-closed`).
- **Live Safety:** Live mode defaults OFF (`BLOCKED_LIVE`). Budget reservations execute transactionally (`BEGIN IMMEDIATE`). Kill switch persists across restarts and denies new jobs immediately.
- **Zero Secrets:** Store only masked aliases (`wa-01`..`wa-04`) and sanitized metadata/evidence hashes. Never store private keys, QR strings, OTPs, pairing codes, raw phone numbers, or real message bodies.
