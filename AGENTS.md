# AGENTS.md — skrip setup untuk agen

Dokumen ini untuk **agen** (OpenCode, Claude Code, Codex, Cursor, dsb.) yang membuka repo ini
di komputer pengguna. Tugasmu: mengubah repo kosong ini menjadi harness uji yang siap dipakai
untuk **satu** prototipe Figma/FigCraft milik pengguna.

Aturan umum: tanya satu per satu, jangan berasumsi. Tulis jawaban ke `config.json` setelah
setiap jawaban. Jangan pernah menjalankan `git push`.

## 0. Deteksi lingkungan (lakukan pertama)

```sh
node -v && npm -v
```

- Kalau berhasil dan keluar `v20` atau lebih → catat lingkungan: **WSL/Linux** atau
  **Windows langsung** (cek `uname -a` gagal / `OS=Windows_NT`).
- Kalau gagal → berhenti. Beri tahu pengguna Node ≥ 20 belum ada dan cara memasangnya di
  lingkungan yang mereka pakai. Jangan memasang Node diam-diam.

Konsekuensi lingkungan yang wajib diingat:

| | WSL / Linux | Windows langsung |
|---|---|---|
| Perintah shell | `bash` | PowerShell / `cmd` — jangan kirim perintah bash |
| Path di `config.json` | relatif | **relatif** (jangan `/mnt/c/...`) |
| Buka firewall | `scripts/allow-port.ps1` dari PowerShell host | sama |
| Alamat peserta | `http://<ip-lan>:<port>/` | `http://<ip-lan>:<port>/` (`ipconfig`) |
| Akses publik (opsional) | biner cloudflared Windows bisa dipanggil dari WSL lewat path absolut (`/mnt/c/Program Files (x86)/cloudflared/cloudflared.exe`) | `winget install --id Cloudflare.cloudflared` |

## 1. Wawancara

Tanyakan berurutan. Setiap jawaban langsung ditulis ke `config.json`.

1. **Aplikasi apa** yang diuji? Minta nama + satu baris deskripsi.
2. **Sumber prototipe:** Figma atau FigCraft? Minta tautan/path berkas dan **nama halaman**
   (page) yang diuji. Untuk FigCraft, minta juga id halaman bila mereka tahu.
3. **MCP sudah terpasang?** (`figma`, `figcraft`, keduanya, atau belum). Kalau belum:
   - tawarkan bantuan memasang, atau
   - turunkan ke **mode manual** (lihat §4).
4. **Berapa partisipan?** Minimal 5 untuk memenuhi ketentuan tugas; default 5 — angka ini bisa
   dinaikkan, dan itulah yang menentukan jumlah kode/slot (`P1`, `P2`, …).
5. **Sudah punya daftar soal tugas?**
   - (a) sudah → minta ditempel, lalu rapikan ke `config.tugas.items`.
   - (b) belum → **generate 5 tugas** dari alur frame (lihat §3).
   - (c) sudah tapi mau disempurnakan → mulai dari milik mereka, perbaiki.
6. **Tiap tugas**: indikator keberhasilan + batasan penyelesaian. Usulkan, minta koreksi.
7. **Peran/persona** yang diuji (mis. customer/admin/owner) dan label badge. Lalu isi
   `aturanPeran`: pemetaan **awalan 2 digit nama frame** → peran, mis. `"01": "customer"`.
   Frame yang tidak cocok akan diberi peran `umum` — tidak perlu didaftarkan.
8. **Kuesioner:** pakai 7 pernyataan baku di `templates/kuisioner.json`? Atau mau
   **ubah / tambah / hapus**? Terapkan ke `config.kuesioner.items`.
9. **Port server** (default 8080; ubah lewat env `PORT`, bukan `config.json`) dan berkas hasil
   (default `data/results.json`). Bila pengguna ingin berkas hasil lain, tulis path **relatif**
   ke `config.server.hasil` (mis. `"data/demo-results.json"`); jangan path absolut.
10. **Mode sesi default** — `pemula` (chrome uji disembunyikan; pengukuran tetap penuh) atau
    `expert` (timer & sorot tampil)? Tulis ke `config.modeSesi`. Bila kunci ini **tidak diisi**,
    harness memakai `expert` sebagai **fallback terakhir**; `?mode=` menimpa per sesi. Untuk
    peserta awam, `pemula` biasanya lebih disarankan — pastikan kamu memilihnya, jangan
    mengandalkan default.
11. **Posisi panel instruksi** — tidak perlu diatur: tata letaknya baku (dock mengikuti viewport,
    ciut saat tugas mulai). Jangan menulis `config.tampilan`; kunci itu sudah pensiun dan
    diabaikan.
12. **Kolom input di prototipe** — nama kolom mana yang bisa diisi peserta? Tulis ke
    `config.aturanInput`. Dua bentuk: `{ cocok: "<potongan nama layer>", label, jenis,
    nilaiContoh }` (disarankan — `build-map` mencocokkan nama hotspot, gagal keras kalau tak
    ketemu; hotspot-nya harus punya interaksi) atau koordinat manual `{ frame, x, y, w, h,
    label, jenis }`. `nilaiContoh` mengisi kolomnya saat peserta mengklik (kolom kosong memakai
    `Contoh <nama layer>`); nilai `jenis: "password"` tidak
    pernah direkam.
13. **Akses publik?** — apakah peserta akan mengerjakan dari internet (laptop berbeda jaringan,
    tanpa kamu dampingi), atau cukup satu Wi-Fi/LAN saja? Ini **tidak** menyalakan apa pun
    sendiri; tulis jawabannya ke `config.publik` (`{ "ingin": <bool>, "sumber": "cloudflared" }`)
    dan ikuti §8 di bawah. Bila peserta didampingi atau semua di ruangan yang sama, jawab
    `ingin: false` — jalur publik menambah risiko yang tidak perlu.
14. **Mode jelajah bebas?** — tanyakan apakah peserta boleh mendapat tautan `?mode=freeroam`
    (jelajah prototipe tanpa tugas dan tanpa timer; durasi tetap direkam sebagai baris `BEBAS`).
    Jawabannya **tidak** disimpan sebagai kunci config: tautan itu selalu dicetak di jalur
    publik dan di `/admin`. Pertanyaan ini hanya memastikan kamu tahu tautannya ada dan
    memutuskan apakah akan membagikannya. Bila tidak, tautan tetap ada — tandai "jangan
    dibagikan" di ringkasan akhir.

## 2. Ekspor frame + bangun peta

1. Ekspor **setiap frame** halaman yang diuji ke `public/frames/<nodeId>.png`, lebar 1440,
   pakai MCP (`get_screenshot` / `export` sesuai server MCP-nya). **Nama berkas wajib sama
   dengan `nodeId` frame di keluaran mentah MCP**, karena `build-map` menulis field `image`
   sebagai `frames/<nodeId>.png`. Jangan mengubah prototipe.
2. Simpan keluaran mentah MCP ke `tools/raw/<nama>.json`.
3. Jalankan:

```sh
node tools/build-map.mjs --config config.json --raw tools/raw/<nama>.json --out public/prototype-map.json
```

4. **Berhenti bila gagal.** `build-map` sengaja menolak: frame 0, hotspot 0, nama frame pada
   `start`/`goal` tidak ada atau ganda, hotspot di luar `viewBox`, atau sumber tidak
   mengekspos interaksi. Jangan mengakali dengan mengedit peta manual kecuali masuk mode
   manual (§4).
5. Verifikasi kelengkapan gambar:

```sh
node tools/export-frames.mjs --map public/prototype-map.json
```

## 3. Membuat tugas otomatis (bila pengguna belum punya daftar)

Dari `prototype-map.json`, telusuri jalur antar frame untuk tiap peran, lalu tulis 5 tugas
yang memenuhi: berurutan secara alur, tidak ada `start === goal`, satu tugas memakai overlay
bila ada, dan tiap tugas punya indikator + batasan yang bisa dinilai. Tulis sebagai
`config.tugas.items` dengan `start`/`goal` berupa **nama frame** (bukan id angka).

## 4. Mode manual (MCP tidak tersedia atau tidak mengekspos interaksi)

1. Minta pengguna mengekspor PNG tiap frame sendiri ke `public/frames/<nama>.png`.
2. Susun `public/prototype-map.json` mengikuti bentuk di
   `docs/specs/2026-12-10-fig-usability-testing-design.md` §10.2. Untuk koordinat hotspot,
   tanyakan atau baca dari panel Prototype di Figma; jangan menebak lalu mengklaim akurat.
3. Setelah itu langkah §2 poin 5 dan seterusnya sama.

## 5. Jalankan

```sh
node server.mjs                  # atau: node server.mjs --demo
```

Tunjukkan ke pengguna:

- `http://<ip-lan>:<port>/` untuk partisipan,
- `http://<ip-lan>:<port>/admin` untuk penguji.

Tautan mode sesi ada di `/admin`: `?mode=pemula`, `?mode=expert`, dan `?mode=freeroam` (jelajah
bebas — tanpa tugas/timer; durasi tetap direkam). Bagikan tautan `pemula`
ke peserta yang perlu tampilan bersih; angka utama tetap digabung lintas mode, pemisahan
dilakukan di spreadsheet lewat kolom `Mode_sesi`. Tanpa `?mode=` dan tanpa `config.modeSesi`,
mode yang dipakai adalah **`expert`**.

Bila `config.publik.ingin` bernilai `true`, jalur publik dijelaskan di §8 — termasuk pemasangan
cloudflared dan uji koneksi. Tanpa itu, cukup LAN.

Bila hanya localhost yang bisa membuka, buka firewall:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/allow-port.ps1 -Port 8080
```

Lalu jalankan **satu sesi uji-coba** (`P0`), arsipkan hasilnya, dan baru mulai 5 sesi nyata.
Panduan sesi: `docs/PANDUAN-SESI.md`.

## 6. Ekspor hasil (opsional)

CSV dan markdown sudah otomatis. Untuk mengisi docx:

1. Baca `GET /api/summary` atau `data/summary.json`.
2. Isi `templates/Pedoman-Evaluasi-Usability.docx` lewat MCP WordCraft, simpan sebagai
   `templates/Pedoman-Evaluasi-Usability-terisi.docx`.
3. **Jangan** mengubah docx asli dari kampus.

Peringatan yang wajib disampaikan ke pengguna: kategori `area-tak-berfungsi` pada data klik
meleset sebagian berasal dari elemen prototipe yang belum diberi fungsi, bukan dari
kebingungan partisipan. Angka itu harus ditinjau manusia sebelum masuk laporan.

## 7. Larangan

- Jangan `git commit`/`git push` tanpa izin pengguna.
- Jangan menambah dependency npm.
- Jangan mengubah berkas prototipe pengguna.
- Jangan menulis data partisipan ke repo (`data/` sudah di-`.gitignore`).
## 8. Akses publik (opsional, hanya bila Q13 = ya)

Satu laptop jadi tuan rumah; internet hanya jalur masuknya. Tidak ada VPS.

1. **Cek biner** — `cloudflared --version`. Di WSL, biner Windows bisa dipanggil lewat path
   absolut: `/mnt/c/Program Files (x86)/cloudflared/cloudflared.exe`. Kalau belum ada, tawarkan
   `winget install --id Cloudflare.cloudflared` (Windows) dan **jangan** memasang tanpa izin.
2. **Jalankan** — `node server.mjs --public`. Terminal mencetak **dua** tautan per slot peserta
   (`?t=<token>&mode=pemula` dan `?t=<token>&mode=freeroam`, token sama) plus satu tautan
   penguji. Salin apa adanya, dan bagikan tautan freeroam hanya bila diminta.
3. **Nilai kesiapan** — buka tautan peserta dari perangkat lain (bukan localhost). Kolom kode
   harus terisi dan terkunci sesuai slot. Kalau gagal, lihat
   `docs/PANDUAN-SETUP.md` bagian "Akses publik (opsional)".
4. **Sesi uji-coba wajib lewat tautan publik**, bukan localhost — cookie, HTTPS, dan latensi
   tunnel berperilaku berbeda dari LAN. Bila pengguna belum punya prototipe nyata dan hanya ingin
   mencoba jalurnya, pakai `node server.mjs --public --prototype-dir demo --config demo/config.json`
   (lihat resep lengkapnya, termasuk cara menguji tanpa internet, di
   `docs/PANDUAN-SETUP.md` bagian "Akses publik (opsional)"). Folder `demo/` memuat prototipe
   contoh FutsalKu (6 frame + 1 overlay dari FigCraft) dan hasilnya masuk ke
   `data/demo-results.json` (lihat `demo/config.json`).
5. **Domain sendiri (named tunnel)** — hanya bila diminta: `cloudflared tunnel login`,
   `cloudflared tunnel create <nama>`, `cloudflared tunnel route dns <nama> <sub.domainmu>`,
   lalu `cloudflared tunnel run --url http://localhost:8080 <nama>`.
   **Jangan** menaruh token tunnel di `config.json` atau berkas yang di-commit.

Batasan yang wajib disampaikan ke pengguna saat ia memilih publik:

- Laptop harus tetap menyala dan tidak sleep (`powercfg /change standby-timeout-ac 0`).
- Koneksi internet harus tetap hidup.
- Jangan me-restart server di tengah sesi: URL quick tunnel berubah dan tautan yang sudah
  dikirim mati.
- Setelah URL tercetak, tunggu 10–15 detik sebelum membuka tautan pertama: record DNS tunnel
  baru matang, jadi percobaan pertama bisa gagal ("tidak dapat dijangkau" / DNS probe) lalu
  berhasil setelah dimuat ulang.
- Peserta tanpa pendamping memberi data yang lebih lemah; lihat `docs/PANDUAN-SESI.md` §7.
