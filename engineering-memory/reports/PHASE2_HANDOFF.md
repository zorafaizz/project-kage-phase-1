# Phase 2 Handoff & Readiness Assessment (`Phase 1.5 -> Phase 2`)

**Current Verdict:** **`OFFLINE_READY / BLOCKED_LIVE`**  
**Phase 2 Gate Status:** **`NOT_MET`** — Do **NOT** begin Phase 2 feature expansion until Stage D owner provisioning and Stage E progressive live waves (`E0`–`E5`) complete and `G4`, `G5`, `G6 (Live)`, and `G7` pass.

## 1. Verified Dependency Graph & Immutable Artifacts
```text
ZoBaileys (0.0.0-dev.0, frozen baseline) ---> artifacts/zobaileys-stable-0.0.0-dev.0.tgz
worktrees/zobaileys-phase1 (0.0.0-dev.2) ---> artifacts/zobaileys-candidate-0.0.0-dev.2.tgz
WhiskeySockets/Baileys (7.0.0-rc14-u01)  ---> artifacts/upstream-u01-bb0a87e032.tgz
KageMD (0.1.0, standalone ESM framework) ---> depends ONLY on file:../artifacts/zobaileys-stable-0.0.0-dev.0.tgz + pino + zod
KageLab (0.1.0, control plane/CLI/MCP)   ---> stages immutable tarballs into isolated child workers; imports KageMD/dist only in live worker
ZPIL (0.1.0, offline protocol research)  ---> reads WAProto/WABinary/research metadata; zero runtime dependency from ZoBaileys or KageMD
```
- **Tarball SHA-256 Digests (Verified):**
  - `zobaileys-stable-0.0.0-dev.0.tgz`: `475bc3df4320b330fb0470fd326e8cf6bd1487ab5a7724a82b3a0c50d7a8a8a4`
  - `zobaileys-candidate-0.0.0-dev.2.tgz`: `3d0dcac87b7cb2235c9bdc371a29cbc8d3291a417204a82ea4c1b057872afe8a`
  - `upstream-u01-bb0a87e032.tgz`: `254f5a1155b95d4665001aedd291915c2036cc7537c5685da1778c79dcaa872b`

## 2. Verified Contracts & Architectural Decisions
- **KageMD:** `RealZoBaileysAdapter` (`KageMD/src/adapters/real-zobaileys-adapter.ts`) binds real `makeWASocket`, `AtomicFileAuthAdapter` (`toBaileysAuthState`) or `useMultiFileAuthState`, `requestPairingCode`, `DisconnectReason.restartRequired` (`515`) single-flight socket replacement, generation-isolated event listeners, `creds.update` fail-closed error surfacing, and explicit fallback labeling (`usedFallback`).
- **KageLab:** Local UDS controller (`KageLab/src/controller/daemon.ts`), atomic out-of-repo tarball stager (`KageLab/src/runtime/stager.ts`), persistent workers (`KageLab/src/workers/persistent-worker.ts`), persistent SQLite WAL (`17` tables), fail-closed `ApprovalAndTargetStore` (`>=10s` cooldown, daily caps, manifest binding verification), persistent emergency kill switch, CLI, and 10-tool stdio MCP server.
- **ZPIL (`ADR-106`):** Keep `protobufjs@7.5.6` unchanged for outbound builders across 498 `WAProto` types; retain `UnknownFieldSidecar` / `scanRawWireFields` inside ZPIL for scoped read/pass-through inspection only.

## 3. Feature Readiness & Known Limitations
- **Reconciled 42 Capabilities:** `39` `IMPLEMENTED` (`26` `DEFAULT`, `13` `OPT_IN_EXPERIMENTAL`), `2` `DEFERRED` (`TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY` -> `NOT_EXPORTED`), `1` `REJECTED` (`REJ-ABUSE-WASM-VOIP` -> `EXCLUDED_VERIFIED`).
- **Offline Verification:** `38` `PASSED`, `1` `PARTIAL` (`MED-AUDIO-NORM-WAVEFORM`), `2` `NOT_TESTED`, `1` `EXCLUDED_VERIFIED`.
- **Live & Official Client:** `42/42` `NOT_TESTED` / `NOT_VERIFIED_ON_CLIENT` on this workspace (`BLOCKED_LIVE`).
- **Runtime Note (`ADR-109`):** Current sandbox runs `Node v22.23.4` (`npm 10.9.9`) with native `node:sqlite` (`ExperimentalWarning` on stderr), whereas package `engines` target `>=24.0.0`. All builds and suites pass on `v22.23.4`, and `Node 24+` remains recommended for Stage D/E.
- **Security Residual Risk (`ADR-107`):** Agent runs as `uid=0 (root)`. File modes (`0700`/`0600`), locks, and UDS ACLs prevent accidental cross-session leaks only; they do not isolate secrets from root (`OWNER_ACCEPTED_RISK` mandatory in Stage D).
- **Dependencies/Licensing:** `libsignal@^6.0.0` (GPL-3.0) constraint and `28`/`4` npm audit entries in dev/optional paths remain documented with `private: true` (zero publication).

## 4. Defects Fixed Offline in This Continuation
- `BUG-OFFLINE-001` (`KageMD`): Early connect failures (`401 loggedOut` before `waitForConnected`) preserved via `lastConnectError` instead of falling through to timeout.
- `BUG-OFFLINE-002` (`KageMD`): `RealZoBaileysAdapter.perform()` now reads parsed Zod defaults (`op`) and forwards `quoteId` option to `sendMessage`.
- `BUG-OFFLINE-003` (`KageLab`): One-shot workers stage outside the Git tree (`runtime-oneshot` under `stateDir`/`os.tmpdir()`) with verify-first atomic staging (`ensureImmutableEngineStaged`).
- `BUG-OFFLINE-004` (`KageLab`): Persistent worker validates `send.native_flow` buttons/fallback, enforces manifest `ownerAck`, `engineBindings` digest, and `allowStateChanges`, and maps `ambiguous`/`unknown` -> `INCONCLUSIVE`.
- `BUG-OFFLINE-005` (`KageLab`): UDS `scenario.run` persists `runs`, `steps`, `assertions`, `evidence`, and `manual_reviews` in SQLite.
- `BUG-OFFLINE-006` (`KageLab`): CLI & MCP unified (`workers start/stop`, `test --from/--to`, `evidence latest/purge`, `report --format md`, `doctor` artifact verification, MCP kill-switch controller stop & error sanitization).

## 5. Exact Owner Resume Commands (Stage D Entry)
See [`OWNER_LIVE_PAIRING_AND_APPROVAL.md`](../runbooks/OWNER_LIVE_PAIRING_AND_APPROVAL.md) and [`NEXT_ACTIONS.md`](../NEXT_ACTIONS.md). Quick resume:
```bash
cd /home/ubuntu/projects/project-kage-phase-1/KageLab
npm run kagelab -- --state-dir /var/lib/kagelab doctor --all --json
npm run kagelab -- --state-dir /var/lib/kagelab accounts setup --mode hybrid
npm run kagelab -- --state-dir /var/lib/kagelab approval approve \
  --mode provisioning --ttl-hours 4 \
  --accept-root-risk --confirm-terms --confirm-dedicated-accounts
# Then run `accounts pair wa-01..wa-03` sequentially in a private owner TTY.
```
