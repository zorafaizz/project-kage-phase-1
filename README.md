<div align="center">

<img src="docs/kage-banner.svg" alt="Project KAGE — KanjutGede Multi-Device, Phase 1.5" width="100%">

# Project KAGE (`ZoBaileys` + `KageMD` + `KageLab` + `ZPIL`)

**Framework bot WhatsApp Multi-Device berbasis TypeScript ESM, lab perbandingan protokol 3-engine secara real-time, Web Control Center Neobrutalism, dan suite riset Protobuf offline.**

[![Phase](https://img.shields.io/badge/Phase-1.5%20Verified%20Waves-173638?style=flat-square)](#hasil-uji-live-3-engine-test-group-01)
[![ZoBaileys](https://img.shields.io/badge/ZoBaileys-0.0.0--dev.4-178271?style=flat-square)](worktrees/zobaileys-phase1/)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B%20%2F%2024%2B-437b55?style=flat-square&logo=nodedotjs&logoColor=white)](#mulai-cepat)
[![TypeScript ESM](https://img.shields.io/badge/TypeScript-Strict%20ESM-3178c6?style=flat-square&logo=typescript&logoColor=white)](#peta-navigable-modul)
[![Zero Creds](https://img.shields.io/badge/Repo%20Security-Zero%20Creds%20%26%20Tokens-c93b2b?style=flat-square)](#keamanan--pengecualian-kredensial)

[Komponen](#-peta-navigable-modul) · [Arsitektur](#-arsitektur-sistem) · [Contoh API ZoBaileys](#-contoh-api-zobaileys-000-dev4) · [Hasil Live Wave](#-hasil-uji-live-3-engine-test-group-01) · [Web Control Center](#-web-control-center--reaction-auto-verdict) · [Mulai Cepat](#-mulai-cepat) · [Pengujian](#-pengujian)

</div>

---

## Gambaran Proyek

**Project KAGE** (*KanjutGede Multi-Device*) menyatukan empat lapisan kerja yang terpisah secara ketat:

1. **`ZoBaileys`** — fork *WhiskeySockets/Baileys* dengan kontrak ekstensi ergonomis, validasi skema Protobuf round-trip, keamanan media anti-SSRF, manajemen sesi & deduplikasi, serta isolasi baseline (`ZoBaileys/` tetap dibekukan di `0.0.0-dev.0`, sedangkan pengembangan fitur aktif berjalan di `worktrees/zobaileys-phase1/` versi `0.0.0-dev.4`).
2. **`KageMD`** — runtime bot modular berbasis TypeScript strict (lifecycle controller, event bus ternormalisasi, middleware, command registry, RBAC, dan `RealZoBaileysAdapter`).
3. **`KageLab`** — orkestrator multi-worker (CLI, Unix Domain Socket controller, MCP stdio server, kebijakan kuota + kill switch, SQLite evidence store, dan **Neobrutalism Web Control Center** dengan proxy Cloudflare Worker).
4. **`ZPIL`** (*ZoBaileys Protocol Intelligence Laboratory*) — snapshot `WAProto.proto` (`498` pesan, `174` enum), katalog `WABinary`, inspektor raw wire tag Protobuf, dan property-based testing (`fast-check`).

> [!IMPORTANT]
> **Transparansi Status Uji:** Seluruh suite offline lulus penuh (`461` test di candidate `0.0.0-dev.4`, `447` test di baseline `0.0.0-dev.0`, `16` test `KageMD`, `17` test `KageLab`, dan `6` test `ZPIL`). Di jalur live grup tertutup (`test-group-01`), **Live Wave 1–3** telah berjalan pada 3 engine sekaligus (`wa-01` candidate, `wa-02` stable, `wa-03` upstream). Sebagian besar fitur interaktif/media sudah mendapat verdict `PASS` dari observasi `wa-04`, sementara `MSG-PIN-001`, `MSG-KEEP-001`, dan `MED-VIEWONCE-001` pada Wave 3 masih menunggu konfirmasi visual akhir (`PENDING_OWNER_OBSERVATION`) — lihat detail di [`PROJECT_STATE.md`](engineering-memory/PROJECT_STATE.md).

---

## 🧭 Peta Navigable Modul

| Paket | Lokasi | Peran Utama | Status Uji Terverifikasi |
| --- | --- | --- | --- |
| **ZoBaileys Stable** | [`ZoBaileys/`](ZoBaileys/) | Baseline beku (`0.0.0-dev.0`, git rev `fef7fa6`) sebagai pembanding kompatibilitas | `38` suites · `447` Jest tests lulus · Tarball di [`artifacts/`](artifacts/) |
| **ZoBaileys Candidate** | [`worktrees/zobaileys-phase1/`](worktrees/zobaileys-phase1/) | Engine aktif (`0.0.0-dev.4`, git rev `620eec5`) dengan builder interaktif, sticker/PTT/viewOnce/album, dan response parser | `42/42` suites · `461/461` Jest tests lulus |
| **KageMD** | [`KageMD/`](KageMD/) | Framework runtime bot, RBAC, plugin SDK, dan `RealZoBaileysAdapter` (termasuk `515` restart & `messages.reaction`) | `5/5` files · `16/16` Vitest tests lulus |
| **KageLab** | [`KageLab/`](KageLab/) | Multi-account lab controller (28 skenario), ZPIL live wire inspector, Neobrutalism Web UI, Bulk Review, & Reaction Auto-Verdict | `6/6` files · `17/17` Vitest tests lulus |
| **ZPIL** | [`ZPIL/`](ZPIL/) | Audit `WAProto.proto` (498 messages / 174 enums), encoder/decoder `WABinary`, dan riset unknown wire fields | `2/2` files · `6/6` Vitest tests lulus |

---

## 🏗️ Arsitektur Sistem

```mermaid
flowchart LR
  UI["Neobrutalism Web UI / CLI / MCP"] -->|CSRF + Session + Origin Secret| LAB["KageLab Orchestrator & Lab Service"]
  LAB -->|Immutable Staging SHA-256| W1["wa-01 • Candidate 0.0.0-dev.4"]
  LAB -->|Immutable Staging SHA-256| W2["wa-02 • Stable 0.0.0-dev.0"]
  LAB -->|Immutable Staging SHA-256| W3["wa-03 • Upstream u01"]
  W1 & W2 & W3 <-->|Live Group / Mock Bus| WA["test-group-01 & Mock Transport"]
  WA4["wa-04 • Official WhatsApp Client"] -->|Emoji 👍/⚠️/❌ Auto-Verdict & Bulk UI| LAB
  LAB -->|Sanitized Metadata & Runs| DB[("SQLite WAL")]
  ZPIL["ZPIL • Schema & Wire Tag Scanner"] -.->|Decode & Parity Check| LAB
  MD["KageMD Runtime"] -->|Public API| ZOB["ZoBaileys Artifacts"]
```

| Peran Engine | Versi Pinned | Revisi Git Sumber | Tarball Lokal |
| --- | --- | --- | --- |
| **Candidate (`wa-01`)** | `0.0.0-dev.4` | `620eec5c82090bea7fdfea093614aaf2cee8d3bc` | [`artifacts/zobaileys-candidate-0.0.0-dev.4.tgz`](artifacts/zobaileys-candidate-0.0.0-dev.4.tgz) |
| **Stable Baseline (`wa-02`)** | `0.0.0-dev.0` | `fef7fa628afd156111dfc9e6b73ea64e4c031dc8` | [`artifacts/zobaileys-stable-0.0.0-dev.0.tgz`](artifacts/zobaileys-stable-0.0.0-dev.0.tgz) |
| **Upstream Reference (`wa-03`)** | `7.0.0-rc14-u01` | `bb0a87e0326ca8f882fe716c7ee42da362f73fc0` | [`artifacts/upstream-u01-bb0a87e032.tgz`](artifacts/upstream-u01-bb0a87e032.tgz) |

---

## 🧩 Contoh API `ZoBaileys 0.0.0-dev.4`

Klik tiap bagian di bawah untuk melihat contoh pemakaian langsung dari [`builders.ts`](worktrees/zobaileys-phase1/src/Extensions/messaging/builders.ts) dan [`ergonomics.ts`](worktrees/zobaileys-phase1/src/Extensions/messaging/ergonomics.ts):

<details>
<summary><b>1. NativeFlow Buttons, CTA Call/Location, &amp; Media Carousel (<code>HSCROLL_CARDS</code>)</b></summary>

```ts
import {
  buildNativeFlowButtonsMessage,
  buildCarouselMessage,
  sendBuiltEnvelope,
  createDefaultFeatureRegistry
} from 'zobaileys';

const registry = createDefaultFeatureRegistry({
  enabled: ['RICH-NATIVE-FLOW-BUTTONS', 'RICH-CAROUSEL']
});

// 1) Tombol interaktif (Reply + CTA Call + URL)
const buttonsEnvelope = buildNativeFlowButtonsMessage(
  {
    headerTitle: 'Project KAGE Lab',
    body: 'Pilih aksi interaktif:',
    footer: 'ZoBaileys 0.0.0-dev.4',
    buttons: [
      { type: 'reply', id: 'btn-ok', displayText: 'Konfirmasi' },
      { type: 'call', displayText: 'Hubungi Lab', phoneNumber: '+628000000000' },
      { type: 'url', displayText: 'Buka Dashboard', url: 'https://kgwa.itsfaiz.my.id' }
    ]
  },
  { registry, fallback: 'none' }
);
await sendBuiltEnvelope(sock, groupJid, buttonsEnvelope);

// 2) Carousel multi-kartu bergambar (HSCROLL_CARDS + stanza biz mixed)
const carouselEnvelope = buildCarouselMessage(
  {
    body: 'Katalog Uji Protobuf',
    cards: [
      {
        headerTitle: 'Kartu 1',
        imageMessage: uploadedMedia.imageMessage,
        hasMediaAttachment: true,
        body: 'Carousel dengan attachment media',
        buttons: [{ type: 'reply', id: 'car-1', displayText: 'Rendered OK' }]
      }
    ]
  },
  { registry, fallback: 'text' }
);
await sendBuiltEnvelope(sock, groupJid, carouselEnvelope);
```

</details>

<details>
<summary><b>2. Formatted Rich Card, Pin-in-Chat, &amp; Interactive Response Parser</b></summary>

```ts
import {
  buildFormattedRichTextMessage,
  buildPinInChatMessage,
  parseInteractiveResponse,
  sendBuiltEnvelope
} from 'zobaileys';

// Rich link card + mention + forwarding context (validasi URL anti-SSRF)
const card = buildFormattedRichTextMessage({
  text: 'Ringkasan build ZoBaileys v0.0.0-dev.4 siap diuji',
  mentions: ['628000000002@s.whatsapp.net'],
  isForwarded: true,
  adReply: {
    title: 'ZoBaileys v0.0.0-dev.4',
    body: 'Verified in test-group-01',
    sourceUrl: 'https://kgwa.itsfaiz.my.id',
    renderLargerThumbnail: true
  }
});
await sendBuiltEnvelope(sock, groupJid, card);

// Pin pesan selama 24 jam (otomatis set messageAddOnDurationInSecs = 0 saat pin: false)
const pinEnv = buildPinInChatMessage({
  messageKey: { remoteJid: groupJid, id: targetMsgId, fromMe: true },
  pin: true,
  durationSeconds: 86400
});
await sendBuiltEnvelope(sock, groupJid, pinEnv);

// Ekstrak ID tombol/menu balasan user secara seragam
sock.ev.on('messages.upsert', ({ messages }) => {
  for (const m of messages) {
    const parsed = parseInteractiveResponse(m.message);
    if (parsed) console.log(parsed.kind, parsed.selectedId, parsed.displayText);
  }
});
```

</details>

<details>
<summary><b>3. Voice Note Waveform, Stiker WebP, View-Once, &amp; Grouped Media Album</b></summary>

```ts
import {
  buildVoiceNotePayload,
  buildStickerPayload,
  buildViewOnceMediaPayload,
  sendMediaAlbum
} from 'zobaileys';

// Voice Note PTT dengan waveform deterministik 64-bar
await sock.sendMessage(groupJid, buildVoiceNotePayload(oggOpusBuffer, { seconds: 2 }));

// Stiker WebP dengan validasi header RIFF/WEBP & batas ukuran 1 MB
await sock.sendMessage(groupJid, buildStickerPayload(webpBuffer, { isAnimated: false }));

// Foto View-Once tervalidasi
await sock.sendMessage(
  groupJid,
  buildViewOnceMediaPayload({
    kind: 'image',
    buffer: pngBuffer,
    mimetype: 'image/png',
    caption: 'View-Once Photo'
  })
);

// Album media berelasi (albumMessage parent + item MEDIA_ALBUM)
await sendMediaAlbum(sock, groupJid, [
  { kind: 'image', buffer: png1, mimetype: 'image/png', caption: 'Item 1' },
  { kind: 'image', buffer: png2, mimetype: 'image/png', caption: 'Item 2' }
]);
```

</details>

---

## 📊 Hasil Uji Live 3-Engine (`test-group-01`)

Lab menghubungkan `wa-01` (`candidate`), `wa-02` (`stable`), dan `wa-03` (`upstream`) ke grup tertutup milik owner sambil menginspeksi byte Protobuf lewat `ZPIL`, lalu observer `wa-04` memverifikasi hasil render visual di klien resmi WhatsApp.

<details open>
<summary><b>Ringkasan Fitur Teruji Across Waves 1–3 (Wire Tags, Parity, &amp; Status <code>wa-04</code>)</b></summary>

| Skenario / Fitur | Primary Protobuf | Wire Tags (ZPIL) | Cross-Engine Parity | Status Render Klien Resmi (`wa-04`) |
| --- | --- | --- | --- | --- |
| `RICH-CAROUSEL-001` (`0.0.0-dev.4` fix) | `interactiveMessage` (`2169B`) | `[45]` | `MATCH` (`wa-02` & `wa-03`) | ✅ **`PASS`** (via `👍` Wave 3) |
| `MED-STICKER-001` (`0.0.0-dev.4`) | `stickerMessage` (`637B`) | `[26,35]` | `MATCH` (3 engine) | ✅ **`PASS`** (via `👍` Wave 3) |
| `MED-ALBUM-001` (`0.0.0-dev.4`) | `albumMessage` (`44B` + 2 item) | `[35,83]` | `MATCH` (3 engine) | ✅ **`PASS`** (via `👍` Wave 3) |
| `RICH-CTA-CALL-001` (`0.0.0-dev.4`) | `interactiveMessage` (`322B`) | `[45]` | `MATCH` (`wa-02` & `wa-03`) | ✅ **`PASS`** (via `👍` Wave 3) |
| `RICH-NF-001` (Buttons: Reply/URL/Copy) | `interactiveMessage` (`346B`) | `[45]` | Decoded intact | ✅ **`PASS`** |
| `RICH-AI-001` (AI Text + Code + Table) | `richResponseMessage` (`285B`) | `[97]` | Decoded intact | ✅ **`PASS`** |
| `BIZ-ORDER-001` (Order Display Inquiry) | `orderMessage` (`68B`) | `[38]` | `MATCH` | ✅ **`PASS`** |
| `MSG-RICH-CARD-001` (`0.0.0-dev.3`) | `extendedTextMessage` (`309B`) | `[6]` | `MATCH` | ✅ **`PASS`** |
| `MED-PTT-001` (Voice Note PTT) | `audioMessage` (`538B`) | `[8,35]` | `MATCH` (3 engine) | ✅ **`PASS`** |
| `MSG-EVENT-001`, `MSG-POLL-MULTI-001`, `MED-IMAGE-001`, `MED-DOC-001` | `eventMessage` / `pollCreation` / `image` / `document` | `[35,49]` / `[3,35]` / `[7,35]` | `MATCH` | ✅ **`PASS`** |
| `MSG-TEXT-001`, `MSG-QUOTE-001`, `MSG-EDIT-001`, `MSG-REACT-001` | `extendedText` / `protocol` / `reaction` | `[6,35]` / `[12,35]` / `[46]` | `MATCH` | — (Verifikasi otomatis L5/L6) |
| `MSG-PIN-001`, `MSG-KEEP-001`, `MED-VIEWONCE-001` | `pinInChat` (`102B`) / `keepInChat` (`95B`) / `viewOnce` (`975B`) | `[35,63]` / `[51]` / `[35,37]` | `MATCH` (Pin & Keep) | ⏳ **`PENDING`** (Bulk UI) |

Laporan lengkap tiap wave tersedia di [`engineering-memory/reports/LIVE_FEATURE_EXPANSION_REPORT.md`](engineering-memory/reports/LIVE_FEATURE_EXPANSION_REPORT.md) dan register bug (`BUG-LIVE-001` s.d. `BUG-LIVE-006`) di [`engineering-memory/defects/BUG_AND_REGRESSION_REGISTER.md`](engineering-memory/defects/BUG_AND_REGRESSION_REGISTER.md).

</details>

---

## 🎛️ Web Control Center & Reaction Auto-Verdict

[`KageLab/src/web/`](KageLab/src/web/) menyediakan antarmuka web bergaya **Neobrutalism** (autentikasi scrypt + CSRF + `X-Kage-Origin-Secret` + rate limiter + SSE realtime) yang diproksikan aman oleh Cloudflare Worker ([`KageLab/cloudflare-worker/`](KageLab/cloudflare-worker/)):

<details>
<summary><b>Fitur Control Center &amp; Cara Kerja Reaction Auto-Verdict</b></summary>

1. **Pairing Streaming Realtime:** Menampilkan pairing code 8-karakter atau QR SVG realtime via Server-Sent Events (`/api/events`) dengan penanganan restart `515` & resolving versi WA Web terbaru (`BUG-LIVE-002`).
2. **Closed Lab Group Management:** Memilih grup existing (`test-group-01`) atau membuat grup tertutup yang hanya berisi akun lab (`wa-01..wa-04`).
3. **28-Scenario Runner & Wave Executor:** Mengirim skenario tunggal, membandingkan 3 engine paralel, atau mengeksekusi *Feature Expansion Wave* dengan routing engine-aware LRU (`BUG-LIVE-004`).
4. **Live Wire Inspector (`ZPIL`):** Memeriksa field nomor wire (`wireFieldNumbers`) & field tak dikenal (`unknownFieldNumbers`) secara struktural tanpa menyimpan isi teks pribadi.
5. **Anti-Capek `wa-04` Review:**
   - **Reaction Auto-Verdict:** Saat worker hidup, setiap reaksi emoji dari `wa-04` di grup `"Testing"` ditangkap melalui `messages.reaction` (`👍` / `✅` → `PASS`, `⚠️` → `PARTIAL`, `❌` / `👎` → `FAIL`) dan langsung memperbarui tiket SQLite serta feed SSE (`live.review.auto_verified`). Reaksi dari akun bot (`wa-01..03`) diabaikan otomatis.
   - **Bulk Visual Review UI:** Mendukung centang banyak tiket sekaligus (`POST /api/live/reviews/bulk`) lengkap dengan panduan *Cari di WA* dan *Cek visual* tanpa dialog popup.

</details>

---

## ⚡ Mulai Cepat

Gunakan **Node.js 22+ / 24+** dan npm di Linux. Skenario mode `mock` berjalan 100% lokal tanpa koneksi WhatsApp atau kredensial.

```bash
# 1. Install & build komponen offline
(cd ZoBaileys && npm ci --ignore-scripts && npm run build)
(cd worktrees/zobaileys-phase1 && npm ci --ignore-scripts && npm run build)
(cd KageMD && npm ci --ignore-scripts && npm run build)
(cd KageLab && npm ci --ignore-scripts && npm run build)

# 2. Jalankan uji mock terisolasi pada state directory sementara
lab_state="$(mktemp -d)"

npm --prefix KageLab run kagelab -- --state-dir "$lab_state" doctor --json
npm --prefix KageLab run kagelab -- --state-dir "$lab_state" scenarios list --mode mock --json
npm --prefix KageLab run kagelab -- --state-dir "$lab_state" test --scenario MSG-TEXT-001 --mode mock --json
npm --prefix KageLab run kagelab -- --state-dir "$lab_state" compare --scenario MSG-TEXT-001 --mode mock --json
```

Referensi perintah CLI, Controller UDS, dan MCP stdio (10 tool terbatas) ada di [`KageLab/docs/CLI_AND_CONTROL_API.md`](KageLab/docs/CLI_AND_CONTROL_API.md).

---

## 🧪 Pengujian

```bash
(cd ZoBaileys && npm test -- --runInBand)
(cd worktrees/zobaileys-phase1 && npm run lint:extensions && npm run check:types && npm run build && npm test -- --runInBand)
(cd KageMD && npx tsc --noEmit && npm run build && npm test)
(cd KageLab && npx tsc --noEmit && npm run build && npm test)
(cd ZPIL && npm ci --ignore-scripts && npm run build && npm test)
```

| Suite | Cakupan Terverifikasi | Hasil |
| --- | --- | --- |
| `ZoBaileys` baseline · Jest | API core, skema pesan, sesi, media safety, dan kontrak stable `0.0.0-dev.0` | **38 suites · 447 tests lulus** |
| `worktrees/zobaileys-phase1` · Jest | Ekstensi `0.0.0-dev.4`: builders v1–v4, media carousel, sticker WebP, viewOnce, album, pin, rich card, PTT waveform, response parser | **42 suites · 461 tests lulus** |
| `KageMD` · Vitest | Runtime adapter, `515` restart recovery, quote group, `messages.reaction`, `405` classification, RBAC, plugin smoke | **5 files · 16 tests lulus** |
| `KageLab` · Vitest | UDS controller, stager anti-tamper, approval/quota/kill-switch, web control center, SSE, ZPIL inspector, Bulk & Reaction Auto-Verdict | **6 files · 17 tests lulus** |
| `ZPIL` · Vitest | Snapshot `498` pesan & `174` enum `WAProto.proto`, encode/decode `WABinary`, dan property test `fast-check` | **2 files · 6 tests lulus** |

---

## 🔐 Keamanan & Pengecualian Kredensial

Repositori ini dirancang ketat untuk publikasi kode & riset tanpa kebocoran data sensitif:

- **Zero Credentials in Git:** `.gitignore` memblokir `creds.json`, `auth_info*.json`, `pre-key-*.json`, `sender-key-*.json`, `app-state-sync-*.json`, `session-*.json`, `lid-mapping-*.json`, `web-auth.json`, `targets.json`, `approval-manifest.json`, `cloudflared-token.env`, `.env*`, `*.sqlite*`, `*.pem`, `*.key`, dan seluruh folder `sessions/`.
- **Pemisahan State Runtime:** Kredensial pairing aktif, database operasional, JID target privat, dan token tunnel disimpan di direktori lokal terproteksi (`/var/lib/kagelab`) dengan permission `0600`/`0700`, tidak pernah masuk ke repositori atau log publik.
- **Sanitasi Bukti & Redaksi:** `KageLab` men-redact JID (`62***51@s.whatsapp.net`, `12***40@g.us`) dan hanya mencatat tag wire struktural + ukuran byte, bukan isi pesan pribadi.

---

## 📚 Dokumentasi & Lisensi

| Topik | Tautan |
| --- | --- |
| SDK bot & plugin `KageMD` | [`KageMD/docs/API_AND_PLUGINS.md`](KageMD/docs/API_AND_PLUGINS.md) · [`smoke-echo`](KageMD/plugins/smoke-echo/index.ts) |
| CLI, bukti uji, & operasi lab | [`CLI_AND_CONTROL_API.md`](KageLab/docs/CLI_AND_CONTROL_API.md) · [`OPERATOR_RUNBOOK.md`](KageLab/docs/OPERATOR_RUNBOOK.md) · [`cloudflare-worker/`](KageLab/cloudflare-worker/README.md) |
| Kontrak API & arsitektur `ZoBaileys` | [`API_CONTRACT.md`](ZoBaileys/docs/API_CONTRACT.md) · [`PROTOCOL_ARCHITECTURE.md`](ZoBaileys/docs/PROTOCOL_ARCHITECTURE.md) |
| Laporan engineering, ADR, & riset ZPIL | [`PROJECT_STATE.md`](engineering-memory/PROJECT_STATE.md) · [`DECISIONS.md`](engineering-memory/DECISIONS.md) · [`ZPIL/reports/`](ZPIL/reports/) |

ZoBaileys adalah turunan dari **WhiskeySockets/Baileys** dan mempertahankan lisensi MIT upstream serta pemberitahuan dependensi pihak ketiga ([`ZoBaileys/LICENSE`](ZoBaileys/LICENSE) · [`THIRD_PARTY_NOTICES.md`](ZoBaileys/docs/THIRD_PARTY_NOTICES.md)). Project KAGE dikembangkan secara independen dan tidak berafiliasi resmi dengan WhatsApp LLC.
