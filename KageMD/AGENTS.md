# Scope & Rules — Kage MD (`/root/projects/whatsapp/Project-KAGE-Phase-1/KageMD`)

- **Role:** Independent, modular TypeScript ESM bot foundation built on the pinned local `zobaileys` artifact (`artifacts/zobaileys-stable-0.0.0-dev.0.tgz`).
- **Offline First:** Default transport/engine mode is strictly offline mock/local fixture. Live connection (`LIVE`) requires an explicit runtime gate and manual owner pairing outside this codebase.
- **No Lab Coupling in Normal Mode:** `KageMD` normal bot execution does NOT import `KageLab`, `ZPIL`, or test harnesses.
- **Credential Separation:** Session auth state lives exclusively in `AtomicFileAuthAdapter` (with interprocess lock + separate directory), NEVER inside `KageMD`'s `node:sqlite` metadata database, logs, events, or health responses.
- **Single-Process Custody:** Acquire an exclusive local file lock (`session.lock`) before starting an auth session directory; reject double-start immediately.
- **Trusted Plugin Boundary:** Validate plugin manifests (Zod schema), pin local entries, zero `eval`/`new Function`/remote dynamic imports, and isolate plugin callback errors from core runtime.
