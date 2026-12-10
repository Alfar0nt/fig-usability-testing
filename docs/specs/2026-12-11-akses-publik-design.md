# Desain Tambahan — Akses Publik Opsional (`--public`) untuk `fig-usability-testing`

Tanggal: 2026-12-11
Status: **disetujui pemilik** (dua token · hybrid spawn · quick tunnel · peserta terlepas · winget)
Induk: `docs/specs/2026-12-10-fig-usability-testing-design.md` (dokumen ini aditif; apa pun yang
tidak disebut di sini tetap mengikuti induk)

## 1. Intent & Why

Harness ini hanya hidup di jaringan lokal, jadi seluruh partisipan harus berada di satu ruangan
atau satu Wi-Fi. Itu memaksa penguji hadir secara fisik, dan memaksa lima orang berkumpul pada
satu waktu.

Yang diminta: **peserta bisa mengerjakan tugas dari internet**, sementara data tetap tinggal di
laptop penguji — tanpa VPS, tanpa layanan berbayar, tanpa dependency npm. Laptop penguji menjadi
tuan rumah; internet hanya jalur masuknya.

Konsekuensi yang harus diakui sejak awal: begitu dipublikasikan, tautan peserta **beredar**. Link
diteruskan lewat WhatsApp, disalin ke grup, tersimpan di riwayat peramban. Harness yang sekarang
tidak punya otentikasi sama sekali, jadi satu tautan bocor = **seluruh `results.json` partisipan
lain bisa dibaca dan CSV-nya diunduh**. Itulah masalah sesungguhnya dari fitur ini, dan separuh
desain ini hanya tentang itu.

## 2. Goals

1. `node server.mjs --public` membuka harness ke internet dan mencetak URL publiknya.
2. Tautan **per slot partisipan** (`P1`..`P5`) dengan token sendiri-sendiri.
3. Token **penguji** terpisah, dan peserta tidak bisa membacanya.
4. Mode publik hanya mengubah **jalur akses**, bukan pengukuran: metrik, CSV, laporan, dan
   kuesioner identik dengan mode lokal.
5. Tanpa `--public`, tidak ada satu pun perilaku yang berubah.
6. Tanpa cloudflared terpasang, pengguna tetap tahu perintah persis yang harus dijalankan.

## 3. Non-Goals

- Bukan akun/login/UI pengguna. Tidak ada basis data, tidak ada sesi server, tidak ada
  "logout" yang bermakna.
- Bukan reverse proxy, bukan load balancer, bukan HTTPS lokal (TLS disediakan Cloudflare).
- Bukan platform cloud multi-penguji. Tetap satu penguji, satu laptop, satu berkas hasil.
- Bukan pembungkus tunnel selain Cloudflare. `ngrok`, `localtunnel`, `bore`, dan sejenisnya
  tidak diintegrasikan.
- Bukan mode publik otomatis. `--public` selalu tindakan sadar.

## 4. Anti-Goals

- **Data partisipan terbaca dari tautan yang beredar.** Ini yang paling penting: peserta tidak
  boleh bisa membuka `/admin`, `/admin.csv`, atau `/api/summary`.
- **Token masuk repositori.** Token lahir per proses, hidup di memori, dan tidak pernah
  menyentuh berkas. `config.json` tidak memuat token.
- **Token dipakai sebagai sandaran tunggal.** Token di URL saja berarti setiap klik tautan
  relatif (mis. `/admin.csv`) kehilangan otentikasi. Cookie harus jadi sandaran kedua.
- **Server berubah menjadi tidak bisa diprediksi.** Kalau cloudflared tidak ada, server harus
  tetap jalan lokal dengan pesan jelas, bukan gagal start.
- **Pemilik dikagetkan.** Memanggil `--public` harus mencetak konsekuensinya, bukan diam-diam
  membuka data ke internet.

## 5. Constraints

- Node ≥ 20, stdlib saja (`node:crypto`, `node:child_process`, `node:http`). Nol dependency npm.
- Wajib jalan di WSL **dan** Windows langsung. Pengguna yang menjalankan server di WSL boleh
  memakai biner cloudflared yang dipasang winget di Windows.
- `config.json` tetap satu-satunya sumber teks, dan bertambah satu kunci `publik`.
- Tidak ada `git push` otomatis; tidak menyentuh berkas prototipe pengguna.
- Semua teks antarmuka berbahasa Indonesia.

## 6. Approaches yang Dipertimbangkan

| Bagian | Pilihan | Keputusan |
|---|---|---|
| Bentuk otentikasi | **a.** satu token untuk semua · **b.** dua token (peserta + penguji) · **c.** Basic auth | **b.** Peserta wajib bisa `POST /api/state` — hak tulis tak terhindarkan. Yang harus dijaga mati-matian adalah **hak baca** (`/admin`, `/admin.csv`, `/api/summary`): di situ seluruh `results.json`. Dengan satu token, satu tautan bocor membuka data semua orang. Basic auth menghadapkan dialog login ke partisipan. |
| Granularitas token peserta | (i) satu token dibagi 5 orang · **(ii) satu token per slot** | **(ii)**, karena peserta remote **sepenuhnya lepas** (diputuskan pemilik): tautan disiapkan lebih dulu, satu per orang, dan kebocoran satu tautan hanya merusak satu sesi. |
| Penjalankan tunnel | (a) server spawn · (b) skrip terpisah · **(c) hybrid** | **(c)**. Satu perintah kalau biner ada; kalau tidak, pengguna tidak mentok — ia menerima perintah siap salin. |
| Provider | cloudflared · ngrok · localtunnel · **ssh -R** | **cloudflared** sebagai satu-satunya yang dikodekan (gratis, tanpa akun untuk quick tunnel, satu biner). `ssh -R` ke `localhost.run` **cetak saja**, tidak dikodekan — supaya pengguna tanpa cloudflared tetap punya jalan keluar hari itu tanpa menambah satu jalur yang harus diuji. |
| Hostname | **quick tunnel** · named tunnel (domain sendiri) | **quick** sebagai default; named tunnel didokumentasikan sebagai upgrade untuk URL tetap. |
| Penyimpanan niat | (a) hanya di kepala pengguna · **(b) `config.publik`** | **(b)** sesuai keputusan pemilik. Niat tercatat di berkas, saklar tetap `--public` — config menyatakan keinginan, bukan tindakan. |

## 7. Kontrak yang Berubah

### 7.1 `config.json` — tambahan

```json
"publik": { "ingin": false, "sumber": "cloudflared" }
```

- `ingin` (boolean) — hasil pertanyaan wawancara setup. **Tidak** menyalakan apa pun sendiri.
- `sumber` (string) — hanya `"cloudflared"` yang sah. Nilai lain → `createServer` melempar.
  Ini satu-satunya tempat daftar provider tumbuh, dan sekarang sengaja berisi satu isi.

### 7.2 API — rute dan kode balasan

| Rute | Tanpa token | Token penguji | Token peserta |
|---|---|---|---|
| `GET /`, `GET /public/*`, `GET /frames/*` | 200 | 200 | 200 |
| `GET /api/config`, `GET /api/prototype` | 200 | 200 | 200 |
| `GET /api/whoami` | 401 | 401 | 200 `{publik:true,kode:"P1"}` |
| `GET /api/state` | 401 | 401 | 200 (**hanya slotnya**) |
| `POST /api/state` | 401 | 401 | 200 bila `kode` = slotnya, jika tidak 403 |
| `GET /api/summary` | 401 | 200 | 401 |
| `GET /admin`, `GET /admin.csv` | 401 | 200 | 401 |

Di mode non-publik, tabel ini tidak berlaku: semua rute tetap terbuka seperti v1, dan
`GET /api/whoami` menjawab `{"publik": false}`.

**Token penguji bukan peserta.** Kedua rute itu berbicara tentang "slot saya", dan token penguji
tidak punya slot — jadi token penguji menerima `401` di sana, sama seperti tanpa token. Halaman
`/admin` dirender server dan tidak pernah memanggil keduanya, jadi tidak ada konsumen yang
kehilangan apa pun. Menambahkan "penguji boleh membaca semua slot" di sini akan jadi permukaan
baru tanpa pemakai. (Amandemen 2026-12-11 setelah review akhir branch; sebelumnya baris ini
keliru menulis `200` untuk token penguji.)

### 7.3 Sumber token, urutan pembacaan

1. query `t`
2. header `x-token`
3. cookie `fut_t`

Saat token **sah** ditemukan lewat query, server mengirim
`Set-Cookie: fut_t=<token>; Path=/; HttpOnly; SameSite=Lax`. Token yang tidak dikenal (tautan
sampah) **tidak** menyetel cookie — tautan salah tidak boleh menimpa cookie sah milik peserta
yang sedang bekerja. Cookie inilah yang membuat
`/admin.csv` bisa diunduh lewat klik tautan relatif, dan yang menyelamatkan peserta yang pindah
tab atau kehilangan `sessionStorage`.

### 7.4 CLI

| Argumen / env | Arti |
|---|---|
| `--public` | menyalakan mode publik (`options.publicMode`) |
| `--public --demo` | ditolak: cetak alasan, exit 1 |
| `PUBLIC_BASE` | lewati spawn tunnel dan pakai nilai ini sebagai base URL (dipakai uji) |
| `CLOUDFLARED` | path biner cloudflared, menimpa daftar kandidat |

### 7.5 Kandidat biner cloudflared

Diuji berurutan, dipakai yang pertama hidup:

1. `process.env.CLOUDFLARED`
2. `cloudflared`
3. `cloudflared.exe`
4. `/mnt/c/Program Files (x86)/cloudflared/cloudflared.exe`
5. `/mnt/c/Program Files/cloudflared/cloudflared.exe`
6. `$LOCALAPPDATA/Microsoft/WinGet/Links/cloudflared.exe`

Butir 4–6 wajib ada dan **sengaja literal**. Terbukti 2026-12-11: `winget install` menaruh biner
di `C:\Program Files (x86)\cloudflared\cloudflared.exe`, dan `PATH` WSL tidak ikut diperbarui
untuk shell yang sudah berjalan. Ini satu-satunya tempat di seluruh repo yang boleh memuat path
`/mnt/*`, dan path itu tidak boleh disamarkan dengan penggabungan string.

### 7.6 `renderAdmin(records, summary, port, publik)`

Parameter keempat `publik = { base, tokenAdmin, tokenSesi }`; `null` berarti perilaku v1 (tautan
mode LAN). Bila `base` sudah ada, tautan per slot tercetak lengkap dengan tokennya; bila belum
(tunnel masih menyala), tertulis "Menunggu URL tunnel...".

## 8. Perilaku Antarmuka

- Klien mengambil `t` dari URL sekali, menyimpannya di `sessionStorage` (kunci `fut_token`), lalu
  **menghapusnya dari address bar** lewat `history.replaceState` sambil mempertahankan `mode`.
  Token di address bar akan ikut tersalin ke riwayat dan screenshot; tidak ada alasan
  membiarkannya.
- Bila `/api/whoami` menjawab `{publik:true, kode:"P2"}`, kolom kode partisipan terisi `P2` dan
  **terkunci**. Karakteristik dan pengalaman tetap diisi peserta; hanya kode yang tidak boleh
  diketik bebas — tanpa penguji yang mendampingi, tidak ada yang bisa mengoreksi peserta yang
  menulis dirinya `P3`.
- Bila halaman dibuka **tanpa token** atau dengan token yang tidak berlaku, klien tidak melempar
  galat dan tidak mengotori console: ia menampilkan "Tautan ini tidak lengkap atau sudah tidak
  berlaku. Minta tautan baru ke penguji." dan menonaktifkan tombol submit. Peserta remote tidak
  punya penguji untuk ditanyai, jadi jalan buntu harus terlihat sebagai pesan, bukan layar kosong.
  (Ditambahkan 2026-12-11 setelah smoke test tunnel menemukan `Gagal memuat harness` + error
  console pada kunjungan tanpa token.)
- Tautan peserta yang disarankan: `?t=<token>&mode=pemula`. Mode `pemula` menyembunyikan timer,
  chip progres, dan tombol sorot — tepat untuk peserta yang tidak didampingi.
- Saat `--public` menyala, terminal mencetak empat notice, dan keempatnya sungguh-sungguh:
  1. laptop tidak boleh sleep (`powercfg /change standby-timeout-ac 0` di Windows);
  2. koneksi internet harus tetap hidup;
  3. **server tidak boleh di-restart selama sesi** — URL quick tunnel berubah tiap kali dijalankan
     ulang, dan semua tautan yang sudah dikirim langsung mati;
  4. **tunggu 10–15 detik sebelum membuka tautan pertama** — record DNS tunnel baru matang, jadi
     percobaan pertama bisa balas "tidak dapat dijangkau" atau pesan DNS probe. Muat ulang setelahnya.
     (Notice keempat ditambahkan 2026-12-11 setelah uji manual pemilik menemui kegagalan DNS pertama.)

## 9. Verifikasi / Definisi Selesai

DoD lengkap ada di `.ai/IMPLEMENTATION-PLAN.md` §"Definition of Done (Fase 3)". Ringkasnya:

1. Mode non-publik tidak berubah sama sekali (semua rute lama tetap 200 tanpa token).
2. Peserta tidak bisa membuka rute penguji dengan tokennya (401), dan tidak bisa menulis sesi
   milik slot lain (403).
3. Pembuktian nyata: satu sesi `P0` diselesaikan lewat URL `*.trycloudflare.com`, dan `/admin`
   di URL itu mencerminkan hasilnya.
4. Tanpa cloudflared: dua perintah manual tercetak, server tetap jalan lokal.
5. Nol dependency npm; token tidak pernah ditulis ke disk.

## 10. Simplifikasi yang Disadari

| Yang tidak dibuat | Alasan | Kapan perlu ditambahkan |
|---|---|---|
| Rate limit / anti-spam `POST /api/state` | Satu token = satu slot; penyerang harus punya tautan, dan taruhannya sekadar satu baris sampah di `data/` | Bila harness pernah dibagikan terbuka tanpa token |
| Rotasi/kedaluwarsa token | Token hidup sepanjang proses; mematikannya menghapus semua | Bila satu tautan bocor dan sesi masih berjalan |
| Mode publik otomatis dari `config.publik.ingin` | Memaparkan data ke internet harus tindakan sadar; config hanya menyatakan niat | Tidak, kecuali pemilik memintanya |
| Reverse proxy / HTTPS lokal | Cloudflare sudah menutup TLS | Bila domain sendiri dipasang di depan server |
| Penghitung token sekali-pakai | Percobaan ulang peserta (`percobaan++`) lebih berguna daripada mengunci slot | Bila peserta remote perlu dibatasi satu kali saja |
| Larangan `--public` berdasarkan **sumber data**, bukan flag | Yang ditolak hanya kombinasi flag `--demo`. `--public --prototype-dir demo --config demo/config.json` masih jalan, dan itu memang dipakai untuk smoke test Fase 3 (template belum punya frame nyata). Dampak penyalahgunaan: nol — datanya palsu | Bila demo pernah berisi data orang sungguhan; sampai itu terjadi, jangan menambah kode |
| `Cache-Control: no-store` pada `/admin` publik | Token penguji tertanam di HTML halaman itu; tanpa `no-store`, cache disk atau bfcache bisa menyimpannya. Dampaknya kecil karena halaman itu hanya dibuka penguji, di laptopnya sendiri | Bila `/admin` pernah dibuka di komputer bersama atau dipamerkan lewat screen share |
| SIGINT baru terpasang setelah tunnel siap | Ctrl+C di jendela start (≤30 detik) bisa meninggalkan `cloudflared` yatim; matikan lewat Task Manager atau `Stop-Process cloudflared` | Bila pengguna sering membatalkan sesi publik saat start |

## 11. Risiko & Jatuhan

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Laptop sleep/koneksi putus di tengah sesi | Peserta melihat halaman mati | Notice saat start + panduan sesi |
| Server di-restart | Semua tautan mati (URL quick tunnel berubah) | Notice + panduan; named tunnel untuk URL tetap |
| Quick tunnel ToS | Cloudflare menutup jalur untuk trafik non-uji | Dokumentasikan named tunnel sebagai jalur yang benar untuk pemakaian berulang |
| Dua orang memakai satu tautan bersamaan | Keduanya tercatat sebagai slot yang sama; `percobaan++` | Risiko tak-termoderasi, dicatat di panduan, bukan dicegah di kode |
| Peserta tak-termoderasi tidak menjawab dengan jujur | Data kuesioner lebih lemah dari sesi terpandu | Panduan: pertimbangkan tetap mendampingi lewat video call, dan catat mode sesi |
| Token tersalin ke screenshot saat demo | Kebocoran tautan | Token dihapus dari address bar; tautan admin diberi peringatan "jangan disebar" |

## 12. Keputusan

Diputuskan pemilik 2026-12-11:

1. Model otentikasi **dua token** (penguji + satu per slot peserta).
2. Tunnel **cloudflared**, dijalankan **hybrid** (spawn kalau ada, cetak perintah kalau tidak).
3. **Quick tunnel** sebagai default; domain sendiri didokumentasikan sebagai upgrade.
4. Peserta remote **sepenuhnya lepas** (tanpa penguji) → token per slot.
5. Pemasangan cloudflared lewat **winget**.
6. Jawaban "publik atau lokal?" **disimpan di `config.json`**.
7. Fallback `ssh -R` **cukup dicetak**, tidak dikodekan.

Diputuskan Planner (koreksi bila salah): `--public` tetap satu-satunya saklar · token hanya di
memori · cookie HttpOnly sebagai sandaran kedua · kode partisipan terkunci dari token ·
`--public --demo` ditolak.

## 13. Yang Diserahkan ke Builder

- Bentuk HTML tabel tautan di `/admin` mode publik.
- Teks persis empat notice di terminal.
- Isi `scripts/tunnel.sh` dan `scripts/tunnel.ps1` (pembungkus tipis).
- Cara mendeteksi URL dari keluaran cloudflared (cocokkan pola, bukan parsing baris tetap).
- Penamaan berkas brief/report di `.superpowers/`.
