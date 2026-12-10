# Desain — `fig-usability-testing`

Template *usability testing harness* untuk prototipe Figma/FigCraft, hasil generalisasi dari
harness "Sistem Operasional Arung Futsal" (`../usability/`).

Status: **menunggu persetujuan user**. Belum ada kode produk yang ditulis.

---

## 1. Intent & Why

Teman sekelas (dan saya sendiri) butuh mengevaluasi prototipe Figma/FigCraft dengan metode
usability testing untuk tugas mata kuliah IMK, lalu mengisi dokumen `Pedoman Evaluasi
Usability`. Yang mahal bukan membuat prototipe, tapi membangun alat ukurnya: menyadap klik,
mencatat waktu/langkah/kesalahan, menjalankan kuesioner, dan merekap hasil.

Harness Arung Futsal sudah membuktikan bentuk itu bekerja, tapi terikat pada satu file
prototipe: `tools/build-map.mjs` memuat `TASKS` dan `roleOf()` yang di-hardcode, `viewBox`
tetap 1440×900, dan 34 frame PNG adalah ekspor satu proyek tertentu.

Yang diinginkan: repo yang bisa **dipakai ulang untuk proyek apa pun** — cukup tempel satu
prompt, agen di harness pengguna yang mewawancarai mereka, mengekspor frame, menyusun peta
hotspot, membuat tugas, lalu menjalankan sesi uji.

## 2. Goals

1. Satu prompt yang bisa ditempel ke harness/IDE pengguna; agen memandu seluruh setup.
2. Agen menanyakan: aplikasi apa, link/file Figma atau FigCraft, MCP sudah ada atau belum,
   berapa partisipan, sudah punya daftar soal tugas atau mau digenerate dari frame,
   kuesioner baku atau dikustom.
3. Pipeline prototipe → `public/frames/*.png` + `public/prototype-map.json` yang generik
   (bukan lagi hardcode per proyek).
4. Harness pengujian: wizard identitas → 5 tugas terpandu → kuesioner Likert → `/admin` +
   `/admin.csv`.
5. Ekspor hasil: **CSV selalu**, markdown selalu, `.docx` terisi **kalau** MCP WordCraft ada.
6. Template base penilaian: docx kosong + daftar pernyataan Likert (7 baku, bisa diubah).
7. README format [BLANK_README](https://github.com/othneildrew/Best-README-Template/blob/main/BLANK_README.md)
   dengan screenshot nyata dan blok prompt instalasi.
8. Perbaikan alat ukur yang ditemukan saat uji 5 partisipan (lihat §9).

## 3. Non-Goals

- Bukan alat rekam otomatis penuh tanpa agen. Agen tetap yang menjembatani (pilihan **B**).
- Bukan platform multi-user/cloud. Tetap server lokal di LAN.
- Bukan pembangun prototipe. Tidak menyentuh file Figma/FigCraft pengguna (read-only).
- Tidak menggantikan penilaian manusia: narasi hasil tetap diberi label **DRAFT**.

## 4. Anti-Goals

- Setup yang gagal diam-diam lalu menghasilkan peta hotspot kosong yang tetap diuji
  (data sampah lebih berbahaya daripada error).
- Menambah dependency npm. Node stdlib saja.
- Menulis apa pun ke dalam `Pedoman Evaluasi Usability.docx` milik kampus. Template docx
  adalah salinan terpisah di `templates/`.
- Menyimpan gambar proyek orang lain di repo. `demo/` hanya placeholder buatan sendiri.

## 5. Constraints

- **Dua lingkungan harus jalan sama baik:** (a) WSL Debian + Windows 11 seperti sekarang, dan
  (b) harness yang dibuka **langsung di Windows** (PowerShell/cmd) tanpa WSL. Karena itu
  template tidak boleh bergantung pada perintah khusus WSL, path `/mnt/*`, atau bash.
- Di kedua lingkungan `node` dipakai dari tempat harness dibuka; agen wajib memastikan
  `node -v` dan `npm -v` sukses sebelum menjalankan apa pun.
- Repo: `https://github.com/Alfar0nt/fig-usability-testing` (MIT).
- Nol dependency npm. `server.mjs` + `public/*` + `tools/*` murni Node + vanilla JS.
- Brave headless via CDP untuk verifikasi (resep ada di `LESSONS.md` §10 proyek induk).
- Tidak ada `git commit`/`git push` otomatis (`AGENTS.md` §4).
- Repo belum punya URL GitHub; user akan memberi setelah siap.

## 6. Approaches yang Dipertimbangkan

| | Pendekatan | Untung | Rugi | Putusan |
|---|---|---|---|---|
| A | Pipeline otomatis penuh lewat MCP, tanpa agen | Paling "ajaib" | Rapuh: format Figma ≠ FigCraft, MCP beda versi, gagal diam-diam | ditolak |
| **B** | **Setup dipandu agen lewat satu prompt** | Tahan beda platform/MCP; agen bisa menebak & bertanya; error terlihat sebagai percakapan | Butuh agen yang bisa dipanggil pengguna | **DIPILIH user** |
| C | Template + checklist manual | Paling sederhana | Kerja tangan paling banyak, tidak ada otomatisasi | jadi jalur cadangan bila MCP tak ada |

Bonus dari C tetap dipakai: untuk pengguna tanpa MCP Figma/FigCraft, agen menurunkan diri ke
mode manual (pengguna menyiapkan PNG + menyebutkan navigasinya).

## 7. Arsitektur & Struktur Folder

```
fig-usability-testing/
  README.md                  # format BLANK_README + prompt instalasi + screenshot
  LICENSE                    # MIT
  AGENTS.md                  # skrip wawancara setup untuk agen pengguna
  config.json                # hasil wawancara (dibuat saat setup)
  server.mjs                 # server LAN + /admin + /admin.csv + ekspor
  public/
    index.html app.js logic.js style.css
    frames/                  # PNG hasil ekspor (kosong sampai setup)
    prototype-map.json       # kontrak beku, hasil build-map
  tools/
    build-map.mjs            # generik: raw + config -> prototype-map.json
    export-frames.mjs        # panduan/verifikasi ekspor frame
    fixture/                 # contoh raw (figcraft & figma) untuk tes
  templates/
    Pedoman-Evaluasi-Usability.docx   # kosong, anonim
    kuisioner.json                    # 7 pernyataan baku
    tugas-contoh.json                 # 5 tugas contoh
  docs/
    PANDUAN-SETUP.md         # alur dipandu agen, langkah demi langkah
    PANDUAN-SESI.md          # checklist saat menguji partisipan
    specs/                   # dokumen ini
  demo/                      # 3 frame placeholder + map-nya (untuk screenshot & smoke test)
  assets/readme/*.png        # screenshot untuk README
  tests/
    check.mjs                # asersi logic + server + ESM syntax guard
    check-map.mjs            # validasi kontrak prototype-map.json
  .agents/skills/            # skills lokal (9router, find-skills, herdr)
  .ai/                       # PRD, TRD, APP-FLOW, DESIGN, IMPLEMENTATION-PLAN, STATUS
```

## 8. Alur Setup Dipandu Agen (inti template)

Dimulai dari prompt di README:

> "Baca `AGENTS.md` di repo ini dan jalankan alur setup fig-usability-testing untuk proyek
> saya. Tanyakan satu per satu, jangan asumsi."

Wawancara (tulis jawaban ke `config.json` setiap selesai):

| # | Pertanyaan | Default |
|---|---|---|
| 1 | Nama aplikasi + deskripsi satu baris | wajib |
| 2 | Sumber: **Figma** atau **FigCraft**? Link / path file-nya? Halaman (page) mana yang diuji? | wajib |
| 3 | MCP-nya sudah terpasang? (`figma`, `figcraft`, keduanya, belum) Bila belum → agen memandu pemasangan, atau turun ke mode manual (jalur C) | wajib |
| 4 | Berapa partisipan? (minimal 5) | 5 |
| 5 | Sudah punya daftar soal tugas? (a) ada → tempel; (b) belum → agen generate 5 tugas dari alur frame; (c) ada tapi mau disempurnakan | generate |
| 6 | Untuk tiap tugas: indikator keberhasilan + batasan penyelesaian | agen usul, user koreksi |
| 7 | Peran/persona yang diuji (mis. customer/admin/owner) + label badge di topbar; agen mengisi `aturanPeran` (awalan 2 digit nama frame → peran). Peran `error` induk dibuang; tak cocok = `"umum"` | turunan dari nama frame || 8 | Kuesioner: pakai 7 pernyataan baku, atau mau **ubah/tambah/hapus**? | 7 baku |
| 9 | Port server + nama berkas hasil | 8080 / `data/results.json` |

Lalu agen mengeksekusi:

1. Ekspor frame halaman terpilih ke `public/frames/<id>.png` (via MCP, atau dituntun manual).
2. Tulis raw JSON ke `tools/fixture/raw-<sumber>.json`.
3. `node tools/build-map.mjs` → `public/prototype-map.json`.
4. **Verifikasi wajib**: jumlah frame > 0 dan hotspot > 0; jika nol → berhenti dan lapor,
   jangan lanjut ke sesi uji.
5. `node server.mjs`, lalu tunjukkan `http://<ip-lan>:<port>/` dan `/admin`.
6. Jalankan satu sesi uji-coba (kode `P0`) lalu arsipkan.

### 8.1 Windows-native vs WSL

Agen mendeteksi lingkungannya dan menyesuaikan — **keduanya harus berhasil**, karena rekan
pengguna belum tentu memakai WSL:

| Hal | Di WSL | Langsung di Windows |
|---|---|---|
| `node` | `node` dari nvm WSL (bukan binari `/mnt/c`) | `node.exe` dari PATH Windows |
| Perintah agen | `bash` | PowerShell / cmd (jangan kirim perintah `bash`) |
| Path di `config.json` | relatif | **wajib relatif** (`C:\...` boleh, `/mnt/...` tidak) |
| Buka firewall | `scripts/allow-port.ps1` | sama, dijalankan di PowerShell host |
| Alamat peserta | `http://<ip-lan>:<port>/` | `http://<ip-lan>:<port>/` (lihat `ipconfig`) |

Server tetap *listen* di `0.0.0.0` supaya laptop peserta bisa membuka. Bila port tertutup,
`scripts/allow-port.ps1` harus **ASCII murni** (tanpa em dash) — pelajaran `LESSONS.md` §14
pada proyek induk: PowerShell 5.1 gagal parse berkas non-ASCII tanpa BOM. Sertakan juga
panduan `netsh advfirewall` untuk yang enggan menjalankan skrip.

## 9. Perbaikan Alat Ukur (dari hasil uji 5 partisipan)

Ditemukan pada harness induk; wajib diperbaiki di template ini.

**F1 — Bug narasi otomatis.** `public/logic.js` memakai `t.total` padahal objeknya tidak punya
field itu (punya `records`), sehingga narasi efektivitas menulis "belum ada tugas 100%"
padahal T1/T2/T5 = 100%. Perbaikan: pakai `records.length`; tambahkan asersi tes yang gagal
bila narasi menyebut "belum ada" padahal ada tugas 100%.

**F2 — Pisahkan "salah desain" dari "elemen belum berfungsi".** Pada uji induk, 59 dari 69
klik meleset berjarak >50 px dari hotspot mana pun — artinya partisipan mengklik elemen yang
*terlihat* aktif tapi belum di-wire. Tanpa pemisahan ini, angka kesalahan membesar-besarkan
kebingungan pengguna.

Perbaikan:

- Setiap `kesalahan_hambatan` menyimpan `jarak_hotspot_px` (jarak ke tepi hotspot terdekat).
- Klasifikasi: `target-kekecilan` ≤6 px · `berdekatan` ≤50 px · `area-tak-berfungsi` >50 px.
- Muncul di `/admin` (kolom baru) dan di CSV (`Jarak_hotspot_px`, `Kategori_klik`).
- Ringkasan menampilkan distribusi ketiga kategori, dengan catatan bahwa kategori
  `area-tak-berfungsi` harus ditinjau manual — sebagian adalah keterbatasan prototipe.

**F3 — Klik ke target di luar peta (navigasi buntu).** Klik yang mengenai hotspot dengan
`target: null` (prototipe sendiri menunjuk frame yang tak ada di peta) **tidak** dihitung
sebagai salah desain. Ia dicatat di `kesalahan_hambatan[]` dengan
`kategori_klik: "navigasi-buntu"` **dan** menaikkan penghitung terpisah
`jumlah_navigasi_buntu` per tugas. Ia **tidak** masuk `jumlah_kesalahan`.

## 10. Kontrak

### 10.1 `config.json` — satu-satunya sumber teks

Ini yang ditulis agen saat wawancara. Aplikasi **selalu** membaca teks dari sini lewat
`/api/config`; tidak ada nama aplikasi, peran, jumlah tugas, atau pernyataan kuesioner yang
di-hardcode di `public/*`.

`start`/`goal` pada `tugas.items` boleh **nama frame** (disarankan, mudah dibaca manusia)
atau **id angka**. `build-map.mjs` yang menyelesaikan nama → id; bila nama tidak ketemu,
build gagal dengan pesan jelas. `role` per tugas juga boleh dikosongkan → diambil dari
`aturanPeran` lewat awalan nama frame (2 digit pertama).

```json
{
  "aplikasi": "Nama Aplikasi",
  "deskripsi": "satu baris",
  "sumber": { "jenis": "figcraft|figma", "link": "...", "halaman": "Desktop Web", "pageId": 1 },
  "mcp": { "tersedia": true, "nama": "figcraft" },
  "viewBox": { "width": 1440, "height": 900 },
  "partisipan": { "jumlah": 5, "prefixKode": "P" },
  "peran": ["customer", "admin", "owner"],
  "aturanPeran": { "01": "customer", "05": "admin", "17": "owner" },
  "tugas": {
    "jumlah": 5,
    "sumber": "otomatis|manual",
    "items": [
      { "id": "T1", "role": "customer",
        "start": "01 Beranda / Cek Jadwal", "goal": "02 Form Booking",
        "skenario": "...", "indikator": "...", "batasan": "..." }
    ]
  },
  "kuesioner": {
    "jenis": "baku-7",
    "items": [ { "kode": "S1", "pernyataan": "..." } ]
  },
  "server": { "port": 8080, "hasil": "data/results.json", "direktoriPrototipe": "public" }
}
```

### 10.2 `public/prototype-map.json` (beku — tidak boleh diubah tanpa alasan)

```json
{
  "generated": "ISO-8601",
  "source": "nama file#nama halaman",
  "viewBox": { "width": 1440, "height": 900 },
  "frames": [
    { "id": 123, "name": "01 Beranda", "image": "frames/123.png", "role": "customer",
      "hotspots": [ { "name": "CTA Pesan", "kind": "navigate|overlay",
                      "x": 64, "y": 214, "w": 190, "h": 52, "target": 456 } ] }
  ],
  "tasks": [ { "id": "T1", "role": "customer", "start": 123, "goal": 456,
               "skenario": "...", "indikator": "...", "batasan": "..." } ],
  "meta": { "targetLuarPeta": [], "duplikatDibuang": 0, "sumber": "figcraft|figma" }
}
```

`tasks[]` di peta **bukan** ditulis manusia: itu hasil resolusi `build-map.mjs` dari
`config.tugas.items` (nama frame → id angka), dan `role` setiap frame berasal dari
`config.aturanPeran`. Karena itu peta tetap beku — yang berubah hanya lewat `build-map.mjs`.
Frame yang tak cocok aturan peran diberi `role: "umum"` (tetap dirender, tak dipakai tugas).

Aturan tetap dari harness induk: `viewBox` = 1440×900; koordinat hotspot relatif ke frame;
bila beberapa hotspot bertumpuk, yang **terakhir di array** menang; hotspot menuju frame di
luar peta menjadi `target: null` dan dirender inert.

### 10.3 API server (tidak berubah dari induk)

`GET /` · `GET /public/*` · `GET /frames/*` · `GET /api/prototype` (geometri + task hasil resolusi + peran frame) ·
`GET /api/config` (teks: aplikasi, deskripsi, pernyataan kuesioner, jumlah partisipan) ·
`GET|POST /api/state` · `GET /admin` · `GET /admin.csv` ·
`GET /api/summary` (ringkasan terhitung, untuk ekspor CSV/markdown dan untuk agen yang
mengisi docx).

Direktori prototipe dipilih dari `config.server.direktoriPrototipe` dan bisa ditimpa lewat
env `PROTOTYPE_DIR`; `node server.mjs --demo` = `PROTOTYPE_DIR=demo`.

## 11. Harness Aplikasi (dipakai ulang, dengan revisi)

Diadopsi dari induk, sudah tervalidasi: wizard 4 langkah, frame terkunci + diredupkan sampai
"Mulai Tugas", dua sumbu auto-fit (`k = min(1, w/1440, h/900)`), topbar 2 baris dengan teks
soal **selalu terlihat** saat tugas berjalan, chrome ringkas 72 px, `#scaleNotice` bila
skala <0,72, toggle "Tampilkan area klik" (tercatat di `bantuan`), tombol manual
"Tugas Berhasil"/"Gagal" + deteksi `selesai_via: manual|goal`.

Perubahan untuk template:

- Semua teks dari `config.json` (nama aplikasi, jumlah tugas, peran, pernyataan kuesioner) —
  tidak ada string ter-hardcode.
- Judul tab, favicon `data:,`, dan label diambil dari config.
- Mode demo: `demo/` memberi 3 frame placeholder supaya repo bisa langsung dijalankan dan
  difoto untuk README tanpa proyek nyata.

## 12. Skema Data Sesi (tidak berubah)

```json
{ "kode": "P1", "karakteristik": "...", "pengalaman": "Pernah|Belum Pernah",
  "perangkat": { "browser": "...", "os": "...", "layar": "1536x864", "ua": "..." },
  "mulai": "ISO", "selesai": "ISO", "percobaan": 1,
  "tugas": [ { "id": "T1", "role": "customer", "status": "Berhasil|Gagal",
               "selesai_via": "goal|manual", "waktu_detik": 11.1,
               "jumlah_langkah": 1, "jumlah_kesalahan": 1, "jumlah_navigasi_buntu": 0,
               "kesalahan_hambatan": [ { "layar": "...", "frameId": 123, "x": 218.7, "y": 316.9,
                                         "jarak_hotspot_px": 51.3,
                                         "kategori_klik": "target-kekecilan|berdekatan|area-tak-berfungsi|navigasi-buntu" } ],
               "jalur": [123, 456] } ],
  "kuesioner": { "S1": 3 }, "komentar": "...",
  "bantuan": { "sorotKlik": false, "sorotKlikKali": 0 } }
```

## 13. Template Base Penilaian & Ekspor

`templates/Pedoman-Evaluasi-Usability.docx` = salinan kosong (tanpa nama/NPM mahasiswa),
memuat bagian: Identitas Kelompok · Penyusunan Skenario Pengujian · Pelaksanaan Usability
Testing · Pengukuran Effectiveness · Efficiency · Satisfaction · Analisis & Rekomendasi.
Aturan minimal dosen dipatuhi: **5 partisipan · 5 tugas · 3 masalah · 3 rekomendasi ·
2 perbaikan antarmuka**.

Ekspor hasil:

| Keluaran | Kapan | Isi |
|---|---|---|
| `/admin.csv` | selalu | satu baris per tugas per partisipan |
| `data/laporan.md` | selalu | tabel ringkas + narasi **DRAFT** + grafik ASCII |
| `data/summary.json` | selalu | keluaran `/api/summary` yang sama, untuk dibaca agen |
| `templates/...terisi.docx` | **langkah agen**, bukan skrip Node | agen membaca `GET /api/summary` lalu mengisi docx lewat MCP WordCraft |

MCP dijalankan di sisi Windows/in-process, sehingga **Node di WSL tidak bisa memanggil MCP**.
Karena itu ekspor docx bukan skrip CLI: agen pengguna yang melakukannya (lihat
`docs/PANDUAN-SETUP.md`). Tidak ada `tools/export-docx.mjs`.

Peringatan wajib tercetak di ketiga keluaran: angka `area-tak-berfungsi` perlu ditinjau
manusia karena sebagian berasal dari elemen prototipe yang belum di-wire.

## 14. README

Mengikuti `BLANK_README.md` (Othneil Drew) apa adanya bagiannya: badge · logo · judul ·
deskripsi · Table of Contents · About The Project (+ Built With) · Getting Started
(Prerequisites, Installation) · Usage · Roadmap · Contributing · License · Contact ·
Acknowledgments · blok tautan markdown.

Tambahan khas proyek, ditaruh di About + Getting Started:

1. Blok **Prompt Instalasi** (agar bisa disalin sekali) di awal Getting Started.
2. Empat screenshot di `assets/readme/`: `01-identitas.png`, `02-tugas.png`,
   `03-kuesioner.png`, `04-admin.png` — diambil dari mode `demo/`.
3. Tabel isi `config.json` dan tautan ke `docs/PANDUAN-SETUP.md` + `docs/PANDUAN-SESI.md`.
4. Catatan kompatibilitas: FigCraft = otomatis; Figma = terbaik yang bisa, dengan jatuhan ke
   mode manual bila MCP tidak mengekspos interaksi prototipe.

Placeholder di README diisi: `Alfar0nt` · `fig-usability-testing` · **fig-usability-testing** ·
MIT. Badge menunjuk `Alfar0nt/fig-usability-testing`, tautan `Explore the docs` mengarah ke
`docs/PANDUAN-SETUP.md`.

## 15. Skills

Sudah terpasang lokal di `.agents/skills/` sesuai `AGENTS.md` §3: `9router`, `herdr`,
`find-skills`. Dipakai saat pengerjaan: `brainstorming` (selesai), `writing-plans`,
`dispatching-parallel-agents`, `using-git-worktrees`, `verification-before-completion`,
`writing-skills` (untuk menulis `AGENTS.md` template), `executing-plans`.

Dari registry, satu kandidat yang relevan: `refoundai/lenny-skills@usability-testing`
(1,8K install) — teori, bukan tooling. **Tidak diinstal** kecuali user minta; isinya bisa
diringkas ke `docs/` kalau diperlukan. Tidak ada skill lain yang menambah kemampuan yang
belum dimiliki.

## 16. Verifikasi / Definisi Selesai

1. `node tests/check.mjs` lulus, termasuk asersi baru untuk bug narasi (F1) dan klasifikasi
   jarak (F2).
2. `node tests/check-map.mjs` lulus pada `demo/` **dan** pada hasil `build-map.mjs`.
3. `build-map.mjs` menolak (exit ≠ 0) bila frame = 0 atau hotspot = 0.
4. Smoke test Playwright-over-CDP (resep `LESSONS.md` §10): `node server.mjs --demo`
   menyelesaikan T1–T5 dalam sekali jalan, 0 error console, 0 respons ≥400, tanpa scroll di
   1366×768. (5 tugas cukup dengan 3 frame: beberapa tugas boleh berbagi frame dengan
   `start`/`goal` berbeda.)
5. `/admin` dan `/admin.csv` menampilkan kolom `Jarak_hotspot_px` + `Kategori_klik`.
6. Empat screenshot README ada dan benar-benar dari `demo/`.
7. Skenario alur-dipandu diuji sekali pada proyek tiruan: `config.json` terbentuk, `build-map`
   jalan, server hidup — semuanya dari prompt README tanpa langkah tersembunyi.
8. `git init` dilakukan; **tidak ada commit/push** tanpa izin user.

## 17. Simplifikasi yang Disadari

- Satu server, satu berkas hasil. Tidak ada basis data.
- Ekspor docx lewat MCP WordCraft bersifat *best-effort*; jalur CSV + markdown selalu ada.
- `demo/` = 3 frame placeholder + `config.json` + `prototype-map.json` sendiri, berisi 5
  tugas yang berbagi frame. Cukup untuk screenshot README dan smoke test, bukan untuk uji
  nyata.
- Tidak ada uji unit berbingkai (framework); cukup `node tests/check.mjs` berbasis `assert`.

## 18. Risiko & Jatuhan

| Risiko | Dampak | Jatuhan |
|---|---|---|
| MCP Figma tidak mengekspos interaksi prototipe (hanya `reactions`/`absoluteBoundingBox`) | peta hotspot Figma tak bisa otomatis | agen membangun peta dari daftar frame + navigasi yang user sebutkan; `docs/PANDUAN-SETUP.md` memuat prosedur manual |
| MCP WordCraft tidak ada | docx tidak terisi otomatis | CSV + `data/laporan.md` tetap; docx diisi manual |
| Pengguna menjalankan harness langsung di Windows | perintah `bash`/`/mnt/` gagal; path di config rusak | §8.1: agen mendeteksi lingkungan, perintah versi Windows, path relatif, firewall lewat `scripts/allow-port.ps1` |
| Pengguna menjalankan server dari WSL sementara `node` Windows di PATH | binari salah, port tak dengar | verifikasi `node -v` dari lingkungan harness sebelum menjalankan |

## 19. Keputusan

**Diputuskan user (2026-12-10):** nama `fig-usability-testing` · pendekatan **B** (dipandu
agen) · 2 worker · mulai kosong + `demo/` placeholder untuk screenshot · bahasa Indonesia ·
wawancara menanyakan jumlah partisipan, ada/tidak daftar soal, generate otomatis dari frame ·
README format BLANK_README · ekspor **CSV + markdown selalu, docx bila WordCraft ada** ·
one-liner = prompt + `git clone` manual · Likert 7 baku tapi boleh diubah/tambah/hapus.

**Ditambahkan user (2026-12-10, setelah persetujuan):** harness harus jalan juga pada
lingkungan **Windows langsung**, bukan hanya WSL; repo
`https://github.com/Alfar0nt/fig-usability-testing`; `git init` disetujui, tanpa push.

**Diputuskan Planner (koreksi bila salah):** folder di root `fig-usability-testing/` · nol
dependency npm · `.ai/` mengikuti `ORCHESTRATION.md` §1 · perbaikan alat ukur F1–F3 masuk
lingkup (bukan pekerjaan terpisah) · `docs/specs/` sebagai tempat dokumen kanonik · `git init`
tanpa commit.

## 20. Yang Diserahkan ke Builder

- Struktur berkas internal `public/*` persis seperti induk atau dipecah lebih halus.
- Cara `build-map.mjs` menerima adaptor sumber (fungsi `adaptFigcraft(raw)` /
  `adaptFigma(raw)`) selama `prototype-map.json` sesuai §10.2.
- Isi `docs/PANDUAN-SETUP.md` dan `docs/PANDUAN-SESI.md` (boleh mengangkat dari
  `../usability/docs/PANDUAN-SESI.md`).
- Cara mengisi `templates/Pedoman-Evaluasi-Usability.docx`: disalin dari docx kampus lalu
  dibersihkan, atau dibangun ulang. Yang penting isinya sesuai §13.
- Nama berkas screenshot dan tata letak `assets/readme/`.

---

## 21. Resolusi Pertanyaan Reviewer (2026-12-10)

Enam celah yang ditemukan reviewer, dan keputusannya. Bagian ini mengikat bila ada
perbedaan penafsiran dengan §10–§13.

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Teks aplikasi dari `config` atau dari peta? | `config.json` = satu-satunya sumber teks (`/api/config`). Peta hanya geometri + `tasks` hasil resolusi + `role` per frame. Tidak ada duplikasi. |
| 2 | Bagaimana `start`/`goal` diikat saat peta belum ada? | Ditulis **nama frame** di `config.tugas.items`; `build-map.mjs` menyelesaikan nama→id dan gagal keras bila tak ketemu. Agen tidak menebak id. |
| 3 | Cara mengaktifkan mode demo? 5 tugas di 3 frame? | `node server.mjs --demo` (= env `PROTOTYPE_DIR=demo`). `demo/` punya `config.json` + `prototype-map.json` sendiri; tugas boleh berbagi frame. |
| 4 | Mekanisme ekspor docx? | **Langkah agen lewat MCP WordCraft**, bukan Node. `tools/export-docx.mjs` dibatalkan; diganti `data/summary.json` + `/api/summary`. |
| 5 | Aturan menurunkan `role` dari nama frame? | `config.aturanPeran` (awalan 2 digit → peran) diisi agen saat wawancara; tak cocok → `"umum"`. Peran `error` induk dibuang. |
| 6 | `navigasi_buntu` (F3) itu apa dan dihitung sebagai apa? | Nilai ke-4 `kategori_klik` (`navigasi-buntu`) + penghitung `jumlah_navigasi_buntu` per tugas; **tidak** menambah `jumlah_kesalahan`. |

### 21.1 Amandemen setelah kritik worker (v2, 2026-12-10)

Diperbarui setelah briefing kritik `fut-a`/`fut-b`. Mengikat dan menggantikan bagian yang
bertentangan.

1. **`kategori_klik` punya 5 nilai**, bukan 4: tambah `tanpa-data` untuk klik di frame yang
   sama sekali tidak punya hotspot (`jarak = Infinity`). Nilai ini **tidak** menambah
   `jumlah_kesalahan`.
2. **Ambang dinyatakan dalam unit frame** (viewBox 1440×900), bukan px CSS. 6 unit kira-kira
   4 px pada skala 0,72; menyebutnya "px" menyesatkan.
3. **Penghitung terpisah per tugas**: `jumlah_kesalahan` (target-kekecilan + berdekatan +
   area-tak-berfungsi), `jumlah_navigasi_buntu`, `jumlah_klik_tanpa_data`.
4. **`computeSummary(sessions, konteks)`** — tidak ada lagi daftar tugas/pernyataan
   ter-hardcode; `konteks = { tasks: [{id}], kuesioner: [{kode}] }`.
5. **`viewBox` wajib ada di `config.viewBox`**; hotspot di luar viewBox → build gagal.
6. **Raw Figma dinormalisasi**: id numerik sintetis, `nodeId` string disimpan di frame (tanpa
   `:`, karena dipakai sebagai nama berkas). Bila MCP tidak mengekspos interaksi,
   `build-map` gagal keras dan pengguna diarahkan ke mode manual.
7. **`build-map.mjs` CLI**: `--config --raw --out`. Input pengguna di `tools/raw/`, fixture
   tes di `tools/fixture/`.
8. **`--demo` menetapkan dua hal**: `prototypeDir=demo` dan `configPath=demo/config.json`.
9. **Laporan ditulis setelah tiap `POST /api/state`** dan pada `GET /api/summary`, bukan
   hanya saat `/admin` dibuka.
10. **Docx dibuat sekali lalu di-commit**; runtime tidak pernah menghasilkan docx.

Konsekuensi orkestrasi: setiap worktree wajib lulus tesnya sendiri. Tes Worker A memakai
`tests/fixtures/` (milik A); tes Worker B tidak mengimpor `public/*`. Uji demo end-to-end
milik Planner (P5).
