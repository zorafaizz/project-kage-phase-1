<div align="center">

<img src="docs/kage-banner.svg" alt="Project KAGE — KanjutGede Multi-Device, Phase 1.5" width="100%">

# Project KAGE

**Framework bot WhatsApp modular dan lab verifikasi protokol berbasis TypeScript.**

![Phase 1.5](https://img.shields.io/badge/Phase-1.5-173638?style=flat-square)
![Node.js 24+](https://img.shields.io/badge/Node.js-24%2B-437b55?style=flat-square&logo=nodedotjs&logoColor=white)
![TypeScript ESM](https://img.shields.io/badge/TypeScript-ESM-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Mode offline](https://img.shields.io/badge/Mode-offline%20first-178271?style=flat-square)

[Komponen](#komponen) · [Arsitektur](#arsitektur) · [Mulai cepat](#mulai-cepat) · [Pengujian](#pengujian) · [Dokumentasi](#dokumentasi)

</div>

## Gambaran proyek

Project KAGE (**KanjutGede Multi-Device**) mengembangkan fondasi bot WhatsApp berbasis ZoBaileys sekaligus menyediakan lab untuk menguji perubahan library. Developer dapat menjalankan plugin dengan transport mock, membandingkan tiga build library pada fixture yang sama, dan menelusuri hasilnya lewat metadata uji di SQLite. ZPIL menyediakan ruang terpisah untuk riset skema dan serialisasi protokol.

> [!IMPORTANT]
> **Status Phase 1.5 · `OFFLINE_READY / BLOCKED_LIVE`.** Alur offline memakai fixture sintetis. Provisioning akun dan verifikasi live menunggu otorisasi serta pemeriksaan pemilik. Kompatibilitas dengan layanan WhatsApp dan tampilan di klien resmi masih belum terverifikasi. [Status proyek](engineering-memory/PROJECT_STATE.md)

## Komponen

| Komponen | Peran | Yang tersedia |
| --- | --- | --- |
| [KageMD](KageMD/) | Runtime bot modular | Lifecycle, event bus bertipe, middleware, command registry, kontrol akses berbasis peran, dan SDK untuk plugin lokal. Metadata runtime masuk ke SQLite, sementara penyimpanan autentikasi memakai direktori sesi terpisah dengan penguncian. |
| [ZoBaileys](ZoBaileys/) | Library WhatsApp Web berbasis WhiskeySockets/Baileys | Ekstensi untuk manajemen sesi, deduplikasi event, resolusi identitas, validasi struktur pesan, pengambilan media dengan batas ukuran dan waktu, serta diagnostik. Build stable dipin ke tarball lokal. |
| [KageLab](KageLab/) | Orkestrator pengujian | CLI, controller lokal melalui Unix domain socket, worker per build, kebijakan dan emergency stop, SQLite untuk bukti uji, serta antarmuka MCP stdio dengan daftar operasi terbatas. |
| [ZPIL](ZPIL/) | ZoBaileys Protocol Intelligence Laboratory | Snapshot skema WAProto, katalog WABinary, pengujian berbasis properti, dan eksperimen preservasi field Protobuf yang belum dikenal. |

## Arsitektur

```mermaid
flowchart LR
  accTitle: Arsitektur Project KAGE
  accDescr: KageMD memakai ZoBaileys stable. KageLab menjalankan worker dan menyimpan bukti uji lokal. ZPIL membaca skema dan fixture ZoBaileys.
  MD["KageMD • Runtime bot"]
  ZO["ZoBaileys • Stable"]
  LAB["KageLab • CLI, UDS, MCP"]
  WORKERS["Worker • Candidate, stable, upstream"]
  DB["SQLite • Job dan bukti uji"]
  ZPIL["ZPIL • Riset protokol offline"]
  MD -->|API publik| ZO
  LAB -->|skenario uji| WORKERS
  LAB -->|metadata tersanitasi| DB
  ZPIL -.->|skema dan fixture| ZO
```

**KageMD** mengimpor API publik ZoBaileys stable melalui `file:../artifacts/zobaileys-stable-0.0.0-dev.0.tgz`. Runtime bot berjalan independen dari lab. **KageLab** memisahkan worker candidate, stable, dan upstream ke proses tersendiri. Dalam mode mock, ketiganya menjalankan fixture sintetis dan mencatat identitas build serta hasil pengecekan. **ZPIL** membaca skema, source, dan fixture untuk riset offline.

| Peran build | Versi | Asal snapshot |
| --- | --- | --- |
| Stable | `0.0.0-dev.0` | [ZoBaileys Phase 0](ZoBaileys/) pada revisi sumber `fef7fa6` |
| Candidate | `0.0.0-dev.2` | [ZoBaileys Phase 1.5](worktrees/zobaileys-phase1/) pada revisi sumber `e08027e` |
| Upstream | `7.0.0-rc14-u01` | WhiskeySockets/Baileys pada revisi sumber `bb0a87e032` |

Ketiga tarball tersedia di [`artifacts/`](artifacts/). Revisi sumber di tabel berasal dari checkpoint sebelum snapshot repo ini. [Manifest baseline](engineering-memory/BASELINE_MANIFEST.json) · [Laporan Phase 1.5](engineering-memory/reports/PHASE1_5_IMPLEMENTATION_AUDIT.md)

## Mulai cepat

Gunakan **Node.js 24+**, npm, dan lingkungan Linux untuk alur KageLab. Jalankan perintah dari root repo. Instalasi awal mengambil dependensi npm sesuai lockfile dengan lifecycle script dinonaktifkan. Skenario mock memakai state sementara dan berjalan tanpa akun atau sesi WhatsApp.

```bash
(cd ZoBaileys && npm ci --ignore-scripts && npm run build)
(cd KageLab && npm ci --ignore-scripts && npm run build)

lab_state="$(mktemp -d)"

npm --prefix KageLab run kagelab -- --state-dir "$lab_state" doctor --json
npm --prefix KageLab run kagelab -- --state-dir "$lab_state" scenarios list --mode mock --json
npm --prefix KageLab run kagelab -- --state-dir "$lab_state" test --scenario MSG-TEXT-001 --mode mock --json
npm --prefix KageLab run kagelab -- --state-dir "$lab_state" compare --scenario MSG-TEXT-001 --mode mock --json
```

`test` menjalankan skenario pesan teks sintetis dan mengembalikan status serta ID run. `compare` menjalankan fixture yang sama pada ketiga peran build. Gunakan ID run untuk membaca hasil lewat `jobs inspect <runId>` atau `evidence inspect <runId>`. [Referensi CLI dan MCP](KageLab/docs/CLI_AND_CONTROL_API.md)

## Pengujian

Jalankan setelah setup di atas. KageMD dan ZPIL punya lockfile dan proses build masing-masing.

```bash
(cd ZoBaileys && npm test -- --runInBand)
(cd worktrees/zobaileys-phase1 && npm ci --ignore-scripts && npm run build && npm test -- --runInBand)
(cd KageMD && npm ci --ignore-scripts && npm run build && npm test)
(cd KageLab && npm test)
(cd ZPIL && npm ci --ignore-scripts && npm run build && npm test)
(cd ZPIL && npm run generate-reports)
```

| Suite | Tes lulus | Cakupan |
| --- | ---: | --- |
| ZoBaileys stable dan candidate · Jest | 447 + 453 | API dan skema, kontrak ekstensi, serialisasi pesan, sesi, serta penanganan kegagalan dengan fixture lokal. |
| KageMD · Vitest | 14 | Skenario plugin echo dengan transport mock, izin command, penguncian sesi, propagasi error koneksi awal, default Zod/quote, dan regresi pergantian socket saat `restartRequired`. |
| KageLab · Vitest | 10 | Isolasi worker, pengecekan integritas build, persistensi UDS SQLite, kebijakan dan emergency stop, serta alur CLI, controller, dan MCP dengan fixture lokal. |
| ZPIL · Vitest | 6 | Descriptor skema, riset WABinary, dan pengujian berbasis properti untuk field Protobuf yang belum dikenal. |

Hasil di atas diverifikasi pada Linux (`Node.js v22.23.4`; target `engines` Phase 1.5 `>=24.0.0`). Laporan yang dihasilkan ZPIL tersimpan di [`ZPIL/reports/`](ZPIL/reports/). Matriks proyek mencatat status implementasi, hasil offline, dan bukti live per kapabilitas. [Matriks kompatibilitas](engineering-memory/features/FEATURE_COMPATIBILITY_MATRIX.md) · [Laporan akhir Phase 1.5](engineering-memory/reports/PHASE1_5_FINAL_REPORT.md)

## Dokumentasi

| Topik | Referensi |
| --- | --- |
| API bot, lifecycle, dan plugin | [SDK KageMD](KageMD/docs/API_AND_PLUGINS.md) · [Plugin echo](KageMD/plugins/smoke-echo/index.ts) |
| CLI, bukti uji, dan operasi lab | [CLI dan Control API](KageLab/docs/CLI_AND_CONTROL_API.md) · [Runbook KageLab](KageLab/docs/OPERATOR_RUNBOOK.md) |
| Library dan protokol | [Kontrak API ZoBaileys](ZoBaileys/docs/API_CONTRACT.md) · [Arsitektur protokol](ZoBaileys/docs/PROTOCOL_ARCHITECTURE.md) · [Riset ZPIL](ZPIL/reports/) |
| Keputusan, roadmap, dan kriteria penerimaan | [Keputusan engineering](engineering-memory/DECISIONS.md) · [Spesifikasi](specs/) · [Release gates](engineering-memory/reports/PHASE1_5_RELEASE_GATES.md) |

Repo ini menyimpan satu snapshot kode, dokumen, dan tarball yang dipakai lab. Riwayat Git per komponen, state akun, serta checkout mentah fork riset tersimpan di workspace asal. Skrip audit lama yang membaca checkout tersebut memerlukan snapshot sumber lokal.

ZoBaileys berasal dari **WhiskeySockets/Baileys** dan mempertahankan pemberitahuan lisensi MIT upstream. Project KAGE dikembangkan secara independen dari WhatsApp. [Lisensi ZoBaileys](ZoBaileys/LICENSE) · [Pemberitahuan dependensi](ZoBaileys/docs/THIRD_PARTY_NOTICES.md)
