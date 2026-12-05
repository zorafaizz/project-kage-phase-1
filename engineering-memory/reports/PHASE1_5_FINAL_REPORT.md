# Laporan Akhir Phase 1.5 — Project KAGE (`OFFLINE_READY / BLOCKED_LIVE`)

**Tanggal Evaluasi:** 2026-12-05  
**Workspace Terverifikasi:** `/home/ubuntu/projects/project-kage-phase-1`

## 1. Status Keseluruhan
- **Status Offline:** **`OFFLINE_READY`** — Seluruh fondasi `ZoBaileys` (frozen `0.0.0-dev.0` & candidate `0.0.0-dev.2`), `KageMD`, `KageLab`, dan `ZPIL` ter-build dan lulus penuh setelah perbaikan kode akhir.
- **Status Live:** **`BLOCKED_LIVE`** — Belum ada koneksi ke server WhatsApp di workspace ini karena gerbang pemilik **Stage D** (persetujuan risiko root `OWNER_ACCEPTED_RISK`, tinjauan ketentuan layanan, dan pairing TTY lokal akun uji `wa-01..wa-04`) belum dieksekusi oleh pemilik.
- **Status Rilis / Gerbang Phase 2:** **`NOT_MET`** (`G0`, `G1`, `G2`, `G3`, `G6 Offline` = **PASS**; `G4`, `G5`, `G7` = **BLOCKED**). Tidak ada klaim kompatibilitas WhatsApp live atau kesiapan produksi.

## 2. Workspace, Toolchain, Revisi & Digest Artefak
- **Commit Dasar Snapshot:** `c80aff0bc983c9b8f7e9103e034632ddf6590345` (branch `main`).
- **Snapshot Baseline Terkunci (`ZoBaileys/`):** Tidak tersentuh (`git diff ZoBaileys/` kosong; merepresentasikan baseline `0.0.0-dev.0` / `fef7fa6`).
- **Toolchain Teramati:** OS `linux 7.0.0-1014-aws x64` (`2` CPU), Node `v22.23.4`, npm `10.9.9`, identitas proses `uid=0 (root)`. (`node:sqlite` berjalan native dengan `ExperimentalWarning` pada `stderr`; `engines.node >= 24.0.0` pada `KageMD`/`KageLab`/`ZPIL` didokumentasikan pada `ADR-109`).
- **SHA-256 Artefak Terverifikasi (`sha256sum artifacts/*.tgz`):**
  - `zobaileys-stable-0.0.0-dev.0.tgz`: `475bc3df4320b330fb0470fd326e8cf6bd1487ab5a7724a82b3a0c50d7a8a8a4`
  - `zobaileys-candidate-0.0.0-dev.2.tgz`: `3d0dcac87b7cb2235c9bdc371a29cbc8d3291a417204a82ea4c1b057872afe8a`
  - `upstream-u01-bb0a87e032.tgz`: `254f5a1155b95d4665001aedd291915c2036cc7537c5685da1778c79dcaa872b`

## 3. Temuan Audit & Perbaikan Lanjutan (`BUG-OFFLINE-001`..`006`)
Selain temuan Phase 1.5 Stage A (`GAP-001`..`GAP-012`), audit lanjutan di workspace ini menemukan dan memperbaiki 6 cacat nyata:
1. **`BUG-OFFLINE-001` (`KageMD`):** Kegagalan koneksi awal (mis. `401 loggedOut` sebelum `waitForConnected()` dipanggil) sebelumnya terbuang karena `connectWaiter` sudah di-null-kan, sehingga pemanggil jatuh ke timeout. Diperbaiki dengan `lastConnectError` di `RealZoBaileysAdapter`.
2. **`BUG-OFFLINE-002` (`KageMD`):** `RealZoBaileysAdapter.perform()` memakai parameter mentah `request` alih-alih hasil parse Zod `check.data`, sehingga nilai default (`featureId`, `selectableCount`, `fallbackAllowed`) tidak terpakai dan `quoteId` pada `send.text` tidak diteruskan ke `sendMessage`. Diperbaiki + ditambah uji regresi.
3. **`BUG-OFFLINE-003` (`KageLab`):** Worker one-shot sebelumnya mengekstrak runtime ke dalam repo (`KageLab/state/runtime-oneshot`) dengan `rmSync` non-atomik. Diperbaiki agar mengekstrak secara atomik di luar repo (`stateDir/runtime-oneshot` atau `os.tmpdir()`) melalui `ensureImmutableEngineStaged`.
4. **`BUG-OFFLINE-004` (`KageLab`):** `persistent-worker.ts` memiliki ketidaksesuaian skema `send.native_flow`, belum memvalidasi ulang `ownerAck`/`engineBindings` digest/`allowStateChanges`, dan memetakan `ambiguous` menjadi `FAILED`. Diperbaiki agar memetakan `ambiguous`/`unknown` -> `INCONCLUSIVE` dan memvalidasi ulang seluruh manifest sebelum eksekusi live.
5. **`BUG-OFFLINE-005` (`KageLab`):** Jalur UDS `scenario.run` pada `KageLabController` belum menyimpan baris ke SQLite (`runs`, `steps`, `assertions`, `evidence`, `manual_reviews`). Kini seluruh siklus persisten tercatat ke SQLite WAL.
6. **`BUG-OFFLINE-006` (`KageLab`):** Menambahkan parity CLI (`workers start/stop`, `test --from/--to`, `evidence latest/purge`, `report --format md`, pemeriksaan artefak di `doctor`) serta sinkronisasi kill-switch dan sanitasi error di MCP server.

## 4. Arsitektur Nyata `KageMD` & `KageLab`
- **`KageMD`:** Terpisah dari `KageLab`/`ZPIL`, mengonsumsi `zobaileys` via tarball lokal `zobaileys-stable-0.0.0-dev.0.tgz`. `RealZoBaileysAdapter` diuji memakai injected socket harness (`5/5` file uji, `14/14` tes lulus).
- **`KageLab`:** Orkestrator one-shot (`worker-process.ts`) dan controller UDS persisten (`daemon.ts` + `persistent-worker.ts`) memverifikasi integritas per-file SHA-256 sebelum mengimpor engine, menegakkan cooldown `>=10s`, batas harian, dan kill-switch persisten (`4/4` file uji, `10/10` tes lulus).

## 5. Status Empat Akun (`wa-01..wa-04`)
- Pada host/workspace saat ini (`/var/lib/kagelab` tidak ada): seluruh alias (`wa-01` candidate, `wa-02` stable, `wa-03` reference `U01`, `wa-04` observer resmi) berstatus **`UNPROVISIONED` / `BLOCKED_LIVE`**.
- Catatan historis pada [`ACCOUNT_PROVISIONING_STATUS.md`](ACCOUNT_PROVISIONING_STATUS.md) mengenai host sebelumnya (`BUG-LIVE-001` saat pairing `wa-01`) dipertahankan sebagai referensi, tetapi state kredensial lama tidak berada di host ini.

## 6. Integrasi CLI & MCP
- **CLI Terverifikasi:** `doctor --all --json`, `scenarios list --mode mock --json`, `test --scenario MSG-TEXT-001 --mode mock --json`, `compare --scenario MSG-TEXT-001 --mode mock --json`, `test --scenario MSG-TEXT-001 --mode live --json` (keluar kode `3` / `BLOCKED`), `evidence latest --json`, `report --format md`.
- **MCP:** `10` tool terbatas diuji via Vitest RPC (`run_feature_test` mode `live` terblokir, argumen invalid ditolak, `exec_shell` ditolak, `stop_all_tests` mengaktifkan kill-switch persisten). Konfigurasi global `/root/.gemini/config/mcp_config.json` tidak diubah tanpa izin pemilik.

## 7. Matriks Kompatibilitas Fitur (`42` ID)
- **Implementasi:** `39` `IMPLEMENTED`, `2` `DEFERRED` (`TRN-OFFLINE-CATCHUP-LOOP`, `MSG-BROADCAST-RELAY`), `1` `REJECTED` (`REJ-ABUSE-WASM-VOIP`).
- **Exposure:** `26` `DEFAULT`, `13` `OPT_IN_EXPERIMENTAL`, `3` `NOT_EXPORTED`.
- **Verifikasi Offline:** `38` `PASSED`, `1` `PARTIAL` (`MED-AUDIO-NORM-WAVEFORM`), `2` `NOT_TESTED`, `1` `EXCLUDED_VERIFIED`.
- **Verifikasi Live & Klien Resmi:** `42/42` `NOT_TESTED` / `NOT_VERIFIED_ON_CLIENT` (`BLOCKED_LIVE`). Detail pada [`LIVE_COMPATIBILITY_MATRIX.md`](LIVE_COMPATIBILITY_MATRIX.md).

## 8. Ringkasan Riset `ZPIL`
- `ZPIL` (`2/2` suite, `6/6` tes termasuk `100` iterasi `fast-check`) memverifikasi ulang `WAProto.proto` (`498` pesan, `174` enum, `2.424` field), round-trip `WABinary` + penolakan frame rusak, serta `8` mesin riset offline (`ENG-01..ENG-08`).
- Keputusan `ADR-106` dipertahankan: `protobufjs@7.5.6` menjatuhkan field tak dikenal (`7B -> 4B`), tetapi builder outbound tetap memakai `protobufjs` standar sementara `UnknownFieldSidecar` dipertahankan di `ZPIL` untuk batas pass-through khusus.

## 9. Profil Performa (`Node v22.23.4`, `linux 7.0.0-1014-aws x64`, `2` CPU)
- **Cold Import (8 sampel):** `upstream` `443.736 ms` (p95 `510.731 ms`), `stable` `441.069 ms` (p95 `459.866 ms`), `candidate` `474.097 ms` (p95 `492.04 ms`, delta `+7.49%` vs `stable`, di bawah ambang batas `>10%`).
- **SQLite WAL Reserve (100 ops):** median `0.044 ms`, p95 `0.075 ms`.
- **3-Worker UDS Soak (30 ops):** median `12.883 ms`, p95 `18.985 ms`.
- **Memori Controller:** RSS `81.8 MB`, Heap `7.44 MB`, Event-Loop p95 `13.697 ms`. Detail pada [`PERFORMANCE_PROFILE.md`](PERFORMANCE_PROFILE.md).

## 10. Keamanan, Dependensi & Lisensi
- Risiko residual eksekusi `uid=0 (root)` dicatat eksplisit sebagai `OWNER_ACCEPTED_RISK` (`ADR-107`) — bukan isolasi kriptografis terhadap root.
- `libsignal@^6.0.0` (GPL-3.0) dan advisories npm dev/opsional dicatat dengan flag `private: true`.
- Tidak ada kredensial, OTP, QR, atau paket yang dipublikasikan; `ZoBaileys/` tetap bersih.

## 11. Evaluasi Gerbang Kualitas (`G0`–`G7`)
- **`G0`–`G3`:** **PASS**
- **`G4` (Otorisasi & Pairing Live):** **BLOCKED** (Menunggu pemilik)
- **`G5` (Kompatibilitas Live & Observer `wa-04`):** **BLOCKED**
- **`G6` (Performa & Stabilitas):** **PASS (Offline)** / Live `NOT_TESTED`
- **`G7` (Rilis & Handoff Phase 2):** **BLOCKED** (Menunggu Stage D–E live)

## 12. Dokumen & Langkah Pemilik Berikutnya
- Panduan lengkap Stage D tersedia di [`OWNER_LIVE_PAIRING_AND_APPROVAL.md`](../runbooks/OWNER_LIVE_PAIRING_AND_APPROVAL.md) dan [`NEXT_ACTIONS.md`](../NEXT_ACTIONS.md).
- Ringkasan handoff Phase 2 tersedia di [`PHASE2_HANDOFF.md`](PHASE2_HANDOFF.md).

## 13. Konfirmasi Batas Operasi
- **Tidak ada** `git push`, `npm publish`, pembuatan repo remote, deployment produksi, perubahan konfigurasi sistem global (`/root/.gemini/config/mcp_config.json`), koneksi WhatsApp live, ataupun pengungkapan rahasia/kredensial dalam kode, log, maupun repositori Git.
