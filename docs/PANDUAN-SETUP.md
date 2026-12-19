# Panduan Setup — fig-usability-testing

Dua jalur. Pilih satu.

## Jalur A — dipandu agen (disarankan)

1. Buka folder repo ini di harness agen kamu (OpenCode, Claude Code, Codex, Cursor, …).
2. Tempel prompt ini:

> Baca `AGENTS.md` di repo ini dan jalankan alur setup fig-usability-testing untuk proyek
> saya. Tanyakan satu per satu, jangan asumsi. Setelah selesai, jalankan satu sesi uji-coba
> dan tunjukkan hasilnya.

3. Agen akan menanyakan: aplikasi apa, sumber Figma/FigCraft + halaman, MCP sudah ada atau
   belum, jumlah partisipan, daftar tugas (sudah ada atau digenerate), indikator + batasan,
   peran, kuesioner, port.
4. Jawab seadanya. Semua jawaban menjadi `config.json`.

## Jalur B — manual

```sh
git clone https://github.com/Alfar0nt/fig-usability-testing.git
cd fig-usability-testing
node -v            # harus v20 atau lebih
```

Lalu:

1. Salin `templates/kuisioner.json` (Likert baku-7) atau `templates/kuisioner-sus.json`
   (SUS 10 item, `jenis: "sus"`) menjadi bagian `kuesioner` di `config.json` bila ingin
   mengubah pernyataan.
2. Ekspor frame ke `public/frames/<id>.png` (lebar 1440).
3. `node tools/build-map.mjs --config config.json --raw tools/raw/<nama>.json`
4. `node tools/export-frames.mjs --map public/prototype-map.json`
5. `node server.mjs`
6. Buka `http://localhost:8080/` (partisipan) dan `/admin` (penguji).

## Persyaratan

| Hal | Nilai |
|---|---|
| Node | ≥ 20 (tanpa dependency npm) |
| Browser | Chrome/Brave/Firefox terbaru, zoom 100% |
| Layar partisipan | laptop; 1366×768 ke atas |
| Jaringan | server dan partisipan di LAN yang sama — atau internet lewat `--public` (lihat "Akses publik (opsional)" di bawah) |

### Windows vs WSL

Keduanya didukung, tetapi perintahnya berbeda:

| | WSL / Linux | Windows langsung |
|---|---|---|
| Jalankan server | `node server.mjs` (node WSL) | `node server.mjs` (PowerShell) |
| Buka firewall | PowerShell host: `scripts/allow-port.ps1 -Port 8080` | sama |
| Cek IP LAN | `ip addr` / `hostname -I` | `ipconfig` |
| Akses publik (`--public`) | biner cloudflared Windows dipanggil lewat path absolut (dicari otomatis oleh `tools/tunnel.mjs`) | `winget install --id Cloudflare.cloudflared` |
| Path di config | relatif | relatif |

Jangan jalankan server WSL sambil `node` menunjuk binari Windows (atau sebaliknya): server
tidak akan benar-benar *listen* dan peserta tidak bisa membuka. Pastikan `node -v` berhasil di
terminal tempat kamu menjalankan `node server.mjs`.

## Mode manual (tanpa MCP Figma/FigCraft)

Kalau MCP tidak ada, atau ada tapi tidak mengekspos interaksi prototipe:

1. Ekspor PNG tiap frame sendiri ke `public/frames/<nama>.png`.
2. Susun `public/prototype-map.json` mengikuti bentuk di
   `docs/specs/2026-12-10-fig-usability-testing-design.md` §10.2.
3. Lanjutkan `node tools/export-frames.mjs` → `node server.mjs`.

`build-map` **tidak** dipakai di jalur ini. Jangan mengarang koordinat hotspot: lebih baik
menanyakan pemilik desain.

## Mode demo

```sh
node server.mjs --demo
```

Memakai `demo/` — prototipe contoh **FutsalKu 6 frame + 1 overlay** yang disusun di FigCraft,
bukan gambar placeholder. Petanya (`demo/prototype-map.json`) dibangun dari dump FigCraft
`demo/demo-fig.json` dan **bisa dibangun ulang**:

```sh
node tools/build-map.mjs --config demo/config.json --raw demo/demo-fig.json --out demo/prototype-map.json
node tools/export-frames.mjs --map demo/prototype-map.json
```

Hasil demo ditulis ke `data/demo-results.json` (bukan `data/results.json`), karena
`demo/config.json` menyetel `server.hasil`. Jangan memakai hasil demo sebagai data laporan.

## Akses publik (opsional)

Hanya perlu bila peserta tidak bisa berada di Wi-Fi yang sama. Server dan data tetap di laptop
penguji.

### Pasang cloudflared

Windows (PowerShell):

```powershell
winget install --id Cloudflare.cloudflared
```

WSL/Debian — dua pilihan:

- Pakai biner Windows yang sudah dipasang winget. Tidak perlu langkah tambahan: `tools/tunnel.mjs`
  sudah mencoba `/mnt/c/Program Files (x86)/cloudflared/cloudflared.exe` sendiri.
- Atau pasang biner Linux: unduh satu berkas dari
  `https://github.com/cloudflare/cloudflared/releases/latest`, `chmod +x`, taruh di `~/.local/bin`.

Tidak mau memasang apa pun? `node server.mjs --public` tetap jalan dan mencetak perintah
`ssh -R` ke `localhost.run`, yang hanya butuh OpenSSH (sudah ada di Windows 10+ dan Debian).

### Jalankan

```sh
node server.mjs --public
```

Terminal mencetak:

- satu tautan per slot peserta: `https://<acak>.trycloudflare.com/?t=<token>&mode=pemula`
- satu tautan penguji: `https://<acak>.trycloudflare.com/admin?t=<token-penguji>`

Kirim satu tautan ke satu orang. Tautan penguji jangan disebar: token peserta tidak bisa membuka
`/admin`, tetapi token penguji bisa.

### Domain sendiri (URL tetap)

Quick tunnel menghasilkan URL acak yang berubah tiap kali server dijalankan. Untuk URL tetap,
mis. `https://usab.domainmu.com` — prasyaratnya domain memakai nameserver Cloudflare (gratis):

```sh
cloudflared tunnel login
cloudflared tunnel create usab
cloudflared tunnel route dns usab usab.domainmu.com
cloudflared tunnel run --url http://localhost:8080 usab
```

Lalu jalankan `node server.mjs` seperti biasa di terminal lain.

> Jangan menaruh token atau kredensial tunnel di `config.json` atau berkas yang di-commit.
> Simpan di `~/.cloudflared/`.

### Yang harus dijaga

| Hal | Kenapa |
|---|---|
| Laptop tidak sleep — Windows: `powercfg /change standby-timeout-ac 0` | Sleep memutus tunnel |
| Koneksi internet tetap hidup | Tidak ada jalur lain ke server |
| Jangan restart server di tengah sesi | URL quick tunnel berubah; tautan yang sudah dikirim mati |
| Tunggu 10–15 detik sebelum membuka tautan pertama | Record DNS tunnel baru matang; percobaan pertama bisa balas "tidak dapat dijangkau" atau DNS probe |

### Menguji jalur publik tanpa prototipe nyata

Template ini belum punya frame sendiri (`public/frames/` masih kosong), dan `--public --demo`
memang **ditolak** — justru supaya data demo tidak pernah dipublikasikan sebagai hasil uji. Untuk
mencoba jalur publik apa adanya, isi demo dipakai lewat dua argumen terpisah:

```sh
node server.mjs --public --prototype-dir demo --config demo/config.json
```

Tiga variasi yang berguna saat menguji sendiri, tanpa internet:

| Maksud | Perintah |
|---|---|
| Jalur publik penuh (butuh cloudflared) | `node server.mjs --public --prototype-dir demo --config demo/config.json` |
| Uji mode publik **tanpa** tunnel — URL dibuat sendiri | `PUBLIC_BASE=http://localhost:8110 node server.mjs --public --port 8110 --prototype-dir demo --config demo/config.json` |
| Uji tampilan "cloudflared tidak ada" | `CLOUDFLARED=/tmp/tidak-ada node server.mjs --public --port 8110 --prototype-dir demo --config demo/config.json` |

Yang perlu kamu periksa: **dua** tautan tercetak per slot `P1`–`P5` (pemula + jelajah bebas, token
sama) dan `/admin` penguji menampilkan **tiga** tautan per slot (pemula, expert, jelajah bebas);
setelah tautan peserta dibuka, kolom kode terisi dan
terkunci; `/admin` **hanya** bisa dibuka lewat tautan penguji; dan `/admin.csv` tetap bisa diunduh
dari halaman itu (itu uji jalur cookie). Hasil demo masuk ke `data/demo-results.json` (lihat
`demo/config.json`); hapus sebelum sesi nyata.

## Kalau gagal

| Gejala | Sebab | Tindakan |
|---|---|---|
| `Peta tidak punya hotspot (0)` | MCP tidak mengekspos interaksi | Jalur manual, atau lengkapi hotspot di prototipe |
| `frame tidak ditemukan: <nama>` | `config.tugas.items` salah nama | Samakan dengan nama frame di peta |
| `frame ganda: ...` | dua frame bernama sama | Beri nama unik di Figma/FigCraft |
| Peserta tidak bisa membuka | port tertutup / beda jaringan | `allow-port.ps1`, cek IP LAN |
| Halaman kosong / gambar tidak muncul | `frames/` tidak lengkap | `node tools/export-frames.mjs` |

## Setelah setup

- Jalankan satu sesi uji-coba (`P0`) lalu hapus atau arsipkan.
- Ikuti `docs/PANDUAN-SESI.md` saat menguji partisipan sungguhan.
- Hasil: dashboard `/admin` (bisa export PDF), `/admin.csv`, `data/laporan.md`,
  `data/summary.json`.