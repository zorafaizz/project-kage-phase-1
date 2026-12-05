# KageLab Cloudflare Worker Proxy (`kgwa.itsfaiz.my.id`)

Proxy Cloudflare Worker ini meneruskan trafik HTTPS & SSE (`/api/events`) dari `https://kgwa.itsfaiz.my.id` ke backend `KageLabWebServer` (`127.0.0.1:3847`) yang diekspos secara privat via HTTPS origin bridge (misalnya `cloudflared` tunnel) dengan validasi `X-Kage-Origin-Secret`.

## Prasyarat
1. Akun Cloudflare dengan zona DNS **`itsfaiz.my.id`** aktif.
2. `wrangler login` sudah dijalankan secara lokal oleh pemilik di VPS.
3. Origin bridge HTTPS menuju `http://127.0.0.1:3847` (misalnya `cloudflared` tunnel) tersedia.

## Langkah Deploy Pemilik
```bash
# 1. Inisialisasi passphrase owner & origin secret di VPS (sekali saja):
cd /home/ubuntu/projects/project-kage-phase-1/KageLab
npm run kagelab -- --state-dir /var/lib/kagelab web init-auth --generate-origin-secret
# Catat password (untuk login UI) dan originSecret (untuk Cloudflare Worker).

# 2. Jalankan Control Center Web secara lokal di loopback (memaksa header origin secret):
npm run kagelab -- --state-dir /var/lib/kagelab web start --host 127.0.0.1 --port 3847 --require-origin-secret

# 3. (Di terminal terpisah) Buka HTTPS tunnel menuju http://127.0.0.1:3847 (mis. origin.itsfaiz.my.id)
# dan simpan secret Worker:
cd /home/ubuntu/projects/project-kage-phase-1/KageLab/cloudflare-worker
wrangler login
wrangler secret put ORIGIN_URL           # masukkan https://<origin-tunnel-host>
wrangler secret put ORIGIN_SHARED_SECRET # masukkan originSecret dari langkah 1
wrangler deploy
```

## Opsi Akses Cepat Tanpa Publik (SSH Tunnel)
Jika ingin langsung menguji UI tanpa menunggu tunnel/Cloudflare:
```bash
# Di VPS (tanpa --require-origin-secret):
npm run kagelab -- --state-dir /var/lib/kagelab web start --host 127.0.0.1 --port 3847
# Di laptop Anda:
ssh -L 3847:127.0.0.1:3847 <user>@<vps-ip>
# Buka http://127.0.0.1:3847
```
