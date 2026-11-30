# Rejected Methods & Quarantined Sources (`Phase 0 -> Phase 1`)

All patterns rejected in Phase 0 remain **permanently excluded** across `ZoBaileys`, `KageMD`, `KageLab`, and `ZPIL`:

1. **`REJ-ABUSE-WASM-VOIP` / `EXCL-001..EXCL-004` (`SECURITY_AUDIT.md`):**
   - `F07` (Elyra): hidden auto-follow channel injection and dynamic execution -> **QUARANTINED / NEVER EXECUTED**.
   - `F02` (JAPofc) / `F07`: unreviewed `whatsapp.wasm` binary blobs, `eval`/`vm` VoIP loaders, and raw GitHub runtime downloads -> **REJECTED / EXCLUDED**.
   - `F03` (itsliaaa): compiled-only provenance gaps and fabricated verification proof artifacts -> **REJECTED / EXCLUDED**.
   - `F05` (AunuCore): `AGPL-3.0` incompatible license -> **EXCLUDED**.
   - `F06` (cielstave): missing upstream repository provenance (`404`) and unverified schema extensions (`spoilerMessage`, `pollCreationMessageV6`) -> **EXCLUDED from canonical WAProto**.
   - `F01` (raoltech): GPL-3.0 license and unbounded fetch helpers -> **EXCLUDED**.
   - `U03` (extractor): static audit reference only -> **NOT EXECUTED**.
2. **Permitted Offline Sources:** `U01` (`bb0a87e032`), `U02` (upstream PR diffs), `F04` (`RikPrmna`), and `F08` (`WPPConnect`, e.g. ReDoS/`__proto__` safety patches) under documented provenance.
3. **Anti-Abuse Guarantees:** No bulk unsolicited messaging, no stealth/anti-ban claims, no live fuzzing/stress probing against WhatsApp endpoints.
