# Desain — Dashboard Reporting Interaktif + Export PDF

Tanggal: 2026-12-12
Status: **usulan, menunggu persetujuan**
Induk: `docs/specs/2026-12-10-fig-usability-testing-design.md` (dokumen ini aditif; apa pun yang
tidak disebut di sini tetap mengikuti induk)
Referensi UX: dashboard Maze (studi "Demo Maze") yang sudah ditinjau langsung di browser.

## 1. Intent & Why

Saat ini `/admin` hanya satu tabel HTML statis hasil render server (`renderAdmin`, ±10 baris):
semua partisipan × semua tugas dijejalkan, tanpa filter, sort, atau detail per sesi. Penguji harus
membuka CSV di spreadsheet untuk membaca apa pun. Itu cukup untuk mengecek "data masuk", tidak
cukup untuk **membaca hasil**.

Pengguna meminta pengalaman reporting seperti Maze:

1. **Dashboard interaktif** — detail per partisipan dan per tugas/skenario, bisa difilter/diurut.
2. **Export PDF dari dashboard** — pilih semua atau sebagian (per partisipan / per tugas), berisi
   watermark logo proyek + tautan GitHub, footer `with ♥ Dhiar Harianto`, dan disclaimer legal.
   Tanpa AI dan tanpa mengolah JSON/CSV di luar.

Tujuan sempit: **membuat hasil bisa dibaca dan dibagikan tanpa meninggalkan dashboard**, tetap nol
dependency npm, tetap jalan di WSL dan Windows langsung.

## 2. Goals

1. `/admin` menjadi aplikasi reporting vanilla JS (ESM) — nol dependency, satu halaman, tab.
2. **Ringkasan**: angka efektivitas/efisiensi/kepuasan, narasi DRAFT, masalah teratas, distribusi klik.
3. **Per Tugas**: sidebar daftar tugas T1..Tn → grafik + statistik tugas + tabel respons partisipan,
   termasuk input, `jalur_cocok`, kesalahan klik, dan jawaban lanjutan.
4. **Per Partisipan**: master-detail — daftar partisipan (kiri), sesi penuh satu partisipan (kanan):
   identitas, tugas, kuesioner, komentar, rincian klik. Navigasi Sebelumnya/Berikutnya.
5. **Filter** (mode sesi, status) dan **sort** kolom tabel.
6. **Pemilihan export**: pilih partisipan dan/atau tugas (semua atau sebagian).
7. **Export PDF** lewat Print-to-PDF (keputusan A): watermark logo, link GitHub, footer
   `with ♥ Dhiar Harianto`, disclaimer; hanya bagian terpilih yang tercetak.
8. Tetap kompatibel: `/admin.csv`, `/api/summary`, `data/*`, mode publik ber-token.

## 3. Non-Goals

- Clone penuh Maze (study builder, Reels/rekaman sesi, Card Sort/Tree/5-Second). Kita tidak punya
  rekaman video; tidak ada Reels.
- Generator PDF sisi server, library PDF, atau CDN/Aset eksternal.
- Edit/hapus data dari dashboard (read-only).
- Export CSV terpilih (CSV tetap penuh, perilaku lama).
- Ganti struktur wizard peserta, peta prototipe, atau `config.json`.

## 4. Anti-Goals

- Data partisipan bocor ke non-penguji di mode `--public` (semua endpoint laporan wajib token penguji).
- PDF tanpa disclaimer / tanpa label DRAFT.
- Cetak rusak: footer/watermark hilang di halaman kedua dan seterusnya.
- Menambah dependency npm atau memuat font/gambar dari internet.
- Render teks partisipan lewat `innerHTML` mentah (XSS). Semua teks dari data memakai `textContent`
  atau helper escape.

## 5. Constraints

- Node ≥ 20, stdlib saja; jalan di WSL **dan** Windows langsung; tanpa `npm install`.
- Semua teks UI berbahasa Indonesia. `config.json` tetap satu-satunya sumber teks tugas/kuesioner.
- Berkas baru hanya di `public/` (klien) + `server.mjs` + `tests/`.
- `data/` tetap gitignored; tidak ada data partisipan masuk repo.
- Tidak ada `git commit`/`git push` otomatis.
- Logo proyek = `assets/readme/logo.svg`, disalin **inline** sebagai konstanta SVG di klien agar
  cetak offline (folder `assets/` tidak disajikan server).

## 6. Approaches yang Dipertimbangkan

| Bagian | Pilihan | Keputusan |
|---|---|---|
| Export PDF | **A. Print-to-PDF (`window.print()` + CSS `print`)** · B. generator PDF server | **A** (pilihan pengguna). Nol dep, watermark/logo/footer/disclaimer via CSS, grafik ikut tercetak. B kerja besar, tanpa grafik, pagination manual. |
| Shell dashboard | (i) beberapa halaman server-render terpisah · **(ii) satu halaman + tab vanilla JS (seperti Maze)** | **(ii)**. Filter/sort/detail/pemilihan tanpa reload; satu berkas `admin.js`; nol dep. |
| Sumber data | (i) banyak endpoint · **(ii) satu `GET /api/report` + hitung seleksi di klien** | **(ii)**. Satu payload; `computeSummary`/`pilihSesi` sudah murni di `logic.js` dan bisa diimpor klien. |
| Tabel/grafik | (i) library chart · **(ii) CSS bar + SVG donut + tabel HTML** | **(ii)**. Nol dep. |
| Dokumen cetak | (i) cetak DOM dashboard apa adanya · **(ii) container cetak terpisah `#cetakLaporan` di halaman yang sama** | **(ii)**. Pagination & footer per halaman terkendali; seleksi cukup di DOM; tanpa popup/route baru. |
| Watermark/footer | (i) teks biasa atas-bawah · **(ii) watermark `fixed` + footer di `<tfoot>` tabel pembungkus** | **(ii)**. Watermark: `position: fixed`. Footer: baris `<tfoot>` yang diulang browser tiap halaman dan berada di alur, jadi isi panjang tak bisa menimpanya (footer `fixed` terbukti tumpang-tindih). Diverifikasi lewat CDP + render PDF. |

## 7. Arsitektur & Kontrak Nama Final (mengikat worker)

### 7.1 Rute HTTP

- `GET /admin` — shell HTML dashboard (menggantikan tabel statis). Di mode `--public`, wajib token
  penguji (sudah ada). Shell memuat:
  - `<link rel="stylesheet" href="/public/admin.css">`
  - `<div id="laporanApp">` (mount aplikasi)
  - `<div id="cetakLaporan" aria-hidden="true">` (container dokumen cetak, kosong awalnya)
  - `<script type="module" src="/public/admin.js"></script>`
  - blok "Tautan sesi" / tautan penguji yang sudah ada tetap dicetak (dipakai tes).
- `GET /api/report` — **baru**. Mengembalikan `{ meta, tugas, kuesioner, followUp, records, summary }`.
  Di mode `--public` masuk daftar rute penguji (401 tanpa token admin). Tidak menulis berkas
  (read-only; berbeda dari `/api/summary`).
- `/admin.csv`, `/api/summary`, `/api/state`, `/api/config`, `/api/prototype` — tidak berubah.

### 7.2 Bentuk `GET /api/report`

```json
{
  "meta": {
    "aplikasi": "…", "deskripsi": "…",
    "jumlahPartisipan": 5, "modeDefault": "expert",
    "tanggal": "2026-12-12T…Z", "publik": false
  },
  "tugas": [{ "id": "T1", "role": "…", "skenario": "…", "indikator": "…", "batasan": "…" }],
  "kuesioner": [{ "kode": "S1", "pernyataan": "…" }],
  "followUp": [{ "kode": "FU1", "jenis": "ya-tidak", "pertanyaan": "…" }],
  "records": [ /* sesi penuh apa adanya dari data/results.json */ ],
  "summary": { /* computeSummary(records, contextFrom(config)) */ }
}
```

`tugas` berasal dari **`config.tugas.items` penuh** (mengandung `skenario`/`indikator`/`batasan`).
**Jangan** memakai `contextFrom(config)` untuk `/api/report` — fungsi itu sengaja memangkas tugas
menjadi `{id}` untuk `computeSummary`. Bangun array `tugas` langsung dari `config.tugas.items`.

### 7.3 Helper murni baru di `public/logic.js` (diuji `tests/check.mjs`)

- `pilihSesi(records, { partisipan, tugas })` → `records` baru: saring sesi ke `partisipan`
  (array kode; kosong/undefined = semua), lalu saring `session.tugas` ke `tugas` (array id;
  kosong/undefined = semua). **`BEBAS` selalu dipertahankan** walau `tugas` diisi (freeroam bukan
  tugas). Tidak memutasi input.
- `sesiTerakhirPerKode(records)` → satu sesi per `kode`, `percobaan` tertinggi
  (`Number(percobaan) || 1` untuk rekaman lama). Dipakai **sebelum** filter tugas.
- `ringkasPerTugas(records, tugas)` → array `{ id, skenario, berhasil, gagal, total, rate,
  rataWaktu, rataLangkah, jalurCocok, kesalahan }` untuk tiap tugas di `tugas` (urutan dipertahankan);
  **menghitung sendiri** dari `records` (tidak menerima `summary`); `jalurCocok` = jumlah tugas
  dengan `jalur_cocok === true`; `kesalahan` = jumlah baris observation tugas itu yang
  `kesalahan !== "-"`. `BEBAS` tidak ikut (lihat §8.7).
- `detailPartisipan(record, tugas, kuesioner)` → objek siap-render: identitas, `tugas` berurutan
  sesuai config **hanya yang ada di record** (tanpa BEBAS), kuesioner, komentar, perangkat, bantuan,
  dan `bebas` = objek tugas `BEBAS` atau `null`.
- `urutkan(rows, kunci, arah)` → salinan array terurut (asc/desc; angka vs string; kosong/undefined
  selalu di akhir; stabil).
- `namaMode(mode)` → `"pemula" | "expert" | "jelajah bebas" | "—"`.
- `modelLaporan({ meta, tugas, kuesioner, followUp, records, pilihan })` → objek polos section cetak
  (lihat §8) atau **`null` bila `pilihan.partisipan` atau `pilihan.tugas` kosong** (cegah "kosong =
  semua" mencetak seluruh data). Urutan: `pilihSesi(sesiTerakhirPerKode(records), pilihan)`, lalu
  `computeSummary` atas hasil itu. `jumlahPartisipan` = jumlah partisipan terpilih; `modeLabel` =
  mode unik **urut tetap** `pemula, expert, freeroam` (atau `campuran (...)` / `—`).
- `persen(bagian, total)` → `"0%"`–`"100%"` (clamp) atau `"—"` bila total 0.

`computeSummary` **tidak diubah**: untuk seleksi, panggil `pilihSesi` dulu lalu
`computeSummary(hasil, konteksDenganTugasTerpilih)`.

### 7.4 Berkas & kepemilikan (anti-tabrakan worker)

| Berkas | Pemilik | Isi |
|---|---|---|
| `server.mjs` | Worker A | rute `/api/report` (tugas dari `config.tugas.items` penuh), shell `renderAdmin`, gating token |
| `tests/check.mjs` | Worker A | tes murni helper + asersi shell/rute/CSS |
| `tests/check-admin-logic.mjs` | Worker B | tes murni helper §7.3 (milik B; A tak menyentuhnya) |
| `tests/check-admin.mjs` | Worker A | (baru, opsional) tes E2E/CDP dashboard & PDF |
| `public/admin.js` | Worker B | aplikasi dashboard + pembangun DOM cetak + `window.print()` |
| `public/admin.css` | Worker B | gaya dashboard + `@media print` + watermark/footer |
| `public/logic.js` | Worker B | helper murni §7.3 (append; jangan ubah fungsi lama) |

Kontrak antar-worker: `server.mjs` hanya mencetak elemen/jalur sesuai §7.1; `admin.js` hanya
mengandalkan `#laporanApp`, `#cetakLaporan`, `/api/report`, dan helper `logic.js`. Worker A **tidak**
menyentuh `admin.js`/`admin.css`; Worker B **tidak** menyentuh `server.mjs`/`tests/`.

## 8. Spesifikasi UX & Dokumen Cetak

### 8.1 Tata letak dashboard (`/admin`)

Top bar: judul + nama aplikasi, tombol **Muat ulang**, dan menu **Unduh** (`CSV penuh`,
`Pilih & Unduh PDF`).

Tab: **Ringkasan** · **Per Tugas** · **Per Partisipan** (pola Maze: Overview / Analyze).

- **Ringkasan**: kartu angka (rata-rata success rate, rata-rata waktu, kepuasan /5, total sesi),
  narasi DRAFT 3 dimensi, tabel success rate per tugas dengan bar CSS, distribusi kategori klik,
  3 masalah teratas + rekomendasi.
- **Per Tugas**: sidebar kiri = daftar tugas (id + skenario singkat + success rate). Kanan:
  header tugas (skenario/indikator/batasan), angka besar success rate + donut SVG, statistik
  (rata waktu, rata langkah, jalur cocok), jawaban lanjutan agregat, lalu tabel **Respons**:
  `Partisipan · Status · Selesai via · Waktu · Langkah · Kesalahan · Jalur cocok · Input · Follow-up`.
  Klik baris → buka tab Per Partisipan pada orang itu.
- **Per Partisipan**: sidebar kiri = daftar partisipan, **satu baris per `kode` (percobaan terakhir)** —
  konsisten dengan `computeSummary`/`lastSessions`; badge menampilkan `percobaan N` bila > 1 dan mode
  sesi. Kanan = detail sesi: identitas (karakteristik, pengalaman, perangkat, mulai/selesai, mode),
  kartu per tugas (status, waktu, langkah, jalur cocok, input, follow-up, kesalahan klik per
  kategori), tabel kuesioner, komentar. Tombol Sebelumnya/Berikutnya. Toggle "semua percobaan"
  **tidak** wajib (§10).
- **Filter** (mode sesi, status) dan kotak cari kode berlaku di tab yang relevan; sort kolom tabel
  via klik header.

### 8.2 Pemilihan export

Panel "Pilih untuk laporan" (modal/panel) berisi dua grup checkbox:

- **Partisipan**: kode yang **benar-benar ada di `records`** (unik, satu per `kode`), termasuk kode
  di luar slot config (mis. `P0` sesi uji-coba) + "Semua". Bila belum ada data, panel menampilkan
  keadaan kosong dan tombol Unduh PDF nonaktif. **Bukan** dibangun dari `config.partisipan.jumlah`.
- **Tugas**: `T1..Tn` + "Semua".

Default: semua tercentang. Minimal satu partisipan **dan** satu tugas harus terpilih; bila tidak,
tombol Unduh PDF nonaktif + pesan. `pilihSesi` memakai kedua pilihan itu.

### 8.3 Dokumen cetak (`#cetakLaporan`, dibangun `admin.js`)

Urutan section:

1. **Header laporan**: logo inline + `fig-usability-testing`; judul `Laporan Usability — <aplikasi>`;
   baris meta (tanggal, N partisipan, N tugas, **mode sesi aktual** dari sesi terpilih — bila
   campuran tulis `campuran (pemula, expert)`; bila kosong `—`; **bukan** `meta.modeDefault`),
   catatan "DRAFT".
2. **Kotak disclaimer** (teks §8.4).
3. **Ringkasan Eksekutif**: narasi effectiveness/efficiency/satisfaction + angka kunci.
4. **Keberhasilan Tugas**: tabel + bar per tugas.
5. **Efisiensi**: rata waktu/langkah + temuan.
6. **Kepuasan**: per pernyataan (rata + interpretasi) + rata keseluruhan.
7. **Distribusi Kategori Klik**: bar.
8. **Masalah Teratas**: 3 + rekomendasi.
9. **Detail per Partisipan** (hanya yang terpilih): identitas + tabel tugas (hanya tugas terpilih) +
   kuesioner + komentar.
10. **Jawaban Lanjutan agregat**.

Footer tiap halaman (baris `<tfoot>` pada tabel pembungkus dokumen; browser mengulangnya di tiap
halaman dan isi berhenti di atasnya): `with ♥ Dhiar Harianto · github.com/Alfar0nt/fig-usability-testing · DRAFT — wajib ditinjau manusia`.

Watermark tiap halaman (elemen `fixed`, opacity rendah, di belakang konten): logo + teks
`fig-usability-testing`.

### 8.4 Teks disclaimer (draf, boleh dikoreksi)

> Laporan ini dihasilkan otomatis oleh fig-usability-testing dari data sesi yang direkam.
> Angka dan narasi bersifat **DRAFT** dan wajib ditinjau penguji manusia sebelum dijadikan dasar
> keputusan. Kategori "area-tak-berfungsi" dapat berasal dari elemen prototipe yang belum aktif,
> bukan semata kebingungan partisipan. Laporan ini bukan pengganti evaluasi ahli dan tidak memuat
> kesimpulan final.

### 8.5 CSS cetak

- `@page { size: A4; margin: 18mm 14mm 20mm; }`.
- `@media print`: sembunyikan `#laporanApp` + chrome dashboard, tampilkan `#cetakLaporan`;
  `print-color-adjust: exact; -webkit-print-color-adjust: exact;` agar bar/watermark tercetak.
- `tr, .kartu { break-inside: avoid; }`, `h2 { break-after: avoid; }`,
  `thead { display: table-header-group; }` (header tabel berulang di halaman 2+).
- Watermark `position: fixed` **hanya berulang tiap halaman** bila tak ada leluhur ber-
  `transform`/`filter`/`contain`/`will-change`; jadikan saudara konten, bukan di dalam kartu.
- **Footer bukan `position: fixed`.** Seluruh isi dibungkus `<table class="cetak-tabel">`; footer
  ditaruh di `<tfoot>` sehingga Chrome mengulangnya tiap halaman dan teks isi yang panjang berhenti
  di atas footer (tidak tumpang-tindih). Aturan pendukung: `tbody > tr { break-inside: auto }` dan
  sel pembungkus `border: 0; padding: 0` (agar tidak mewarisi gaya `th, td`).
  Percobaan `position: fixed; bottom: -16mm` **ditolak**: di halaman 3+ footer naik dan menimpa isi.
- Nama file disarankan lewat `document.title` sementara: `Laporan-Usability-<aplikasi>-<YYYY-MM-DD>`;
  set judul → `requestAnimationFrame(() => window.print())` → pulihkan di `finally`.
- **Batasan yang didokumentasikan**: header/footer bawaan browser (tanggal/URL) tidak bisa dimatikan
  CSS. UI menampilkan hint: "di dialog cetak, matikan *Headers and footers*".

### 8.6 Keamanan

- Semua teks dari data dirender via `textContent`/escape; tidak ada `innerHTML` data mentah.
- `/api/report` di mode publik hanya untuk token penguji.
- Nilai `jenis: "password"` tidak pernah ada di data (sudah dipangkas saat pencatatan).

### 8.7 Sesi jelajah bebas (`BEBAS`)

Sesi `?mode=freeroam` menyimpan `tugas[].id = "BEBAS"` tanpa entri di `config.tugas.items`.
Aturan yang mengikat:

- **Tidak** masuk `successRate`/`efficiency` per tugas (tak ada goal, tak ada Berhasil/Gagal).
- Muncul di **Ringkasan** sebagai kartu kecil: "Jelajah bebas — N sesi, rata-rata durasi X detik".
- Muncul di **Per Partisipan**: kartu `BEBAS` (waktu, jumlah klik, follow-up bila ada) tanpa status.
- Di **PDF**: blok "Jelajah Bebas" setelah Keberhasilan Tugas (hanya bila ada); detail per partisipan
  menyertakan baris `BEBAS`.
- `ringkasPerTugas` **tidak** memasukkan `BEBAS`; `pilihSesi` membiarkan sesi BEBAS apa adanya;
  `modelLaporan` membuat section BEBAS terpisah. Jangan membuang data BEBAS diam-diam.

## 9. Testing & Definition of Done

**Tes otomatis (tanpa browser):**

- `tests/check.mjs` (Worker A): shell/route/`/api/report`.
- `tests/check-admin-logic.mjs` (Worker B): helper murni.
- `pilihSesi`: subset partisipan, subset tugas, kombinasi, `BEBAS` tetap ada, input tak termutasi,
  kosong = semua. `sesiTerakhirPerKode`: percobaan tertinggi + `percobaan` undefined.
- `ringkasPerTugas`: hitung sendiri dari subset (tanpa `summary` eksternal).
- `urutkan`: asc/desc angka & string, kosong/undefined di akhir.
- `detailPartisipan` & `modelLaporan`: bentuk section lengkap, partisipan/tugas terpilih saja,
  `bebas` null/objek, `modelLaporan` dengan seleksi kosong → `null`, footer berisi
  `Dhiar Harianto` + URL GitHub (di `admin.js`), disclaimer ada.
- `renderAdmin` (shell) memuat `id="laporanApp"`, `#cetakLaporan`, `/public/admin.js`,
  `/public/admin.css`, dan tetap mencetak 3 tautan mode.
- Sumber `server.mjs` memuat `/api/report` dan memasukkannya ke rute penguji mode publik.
- `admin.css` memuat `@media print`, `@page`, `#cetakLaporan`, `print-color-adjust`, `thead`.
- `admin.js` memuat footer `Dhiar Harianto` + URL GitHub + disklaimer + `DRAFT`, `window.print`,
  dan **tidak** memakai `insertAdjacentHTML`/`outerHTML`/`document.write`/`eval`; satu-satunya
  `innerHTML` yang sah adalah `= LOGO_SVG`.

**Tes browser (Brave headless via CDP / Playwright MCP, `RUN_BROWSER=1`):**

- `node server.mjs --demo`, selesaikan ≥2 sesi (atau pakai data demo).
- `/admin`: 3 tab tampil; angka Ringkasan muncul; tab Per Tugas menampilkan tabel respons;
  tab Per Partisipan membuka detail; filter mode mengubah baris; sort kolom bekerja.
- Pilih subset (mis. `P1` + `T2`) → `#cetakLaporan` hanya memuat `P1` dan `T2`.
- `window.print` di-stub (atau `page.pdf()` CDP) → PDF > 0 byte; dokumen cetak memuat watermark,
  footer, disclaimer.
- Mode `--public`: `GET /api/report` → `401` tanpa token, `200` dengan token admin.
- 0 error konsol.

**DoD keseluruhan:**

- `node tests/check.mjs` dan `node tests/check-map.mjs` hijau.
- E2E di atas lulus; screenshot `assets/readme/04-admin.png` diperbarui (planner, setelah merge).
- README + `docs/PANDUAN-SESI.md` diperbarui oleh **planner** (bukan worker): cara membuka dashboard,
  memfilter, memilih subset, dan export PDF (+ hint header/footer browser).
- `.ai/IMPLEMENTATION-PLAN.md` & `.ai/STATUS.md` diperbarui planner; worker hanya blok statusnya.

## 10. Yang Diserahkan ke Builder

- Warna, spacing, tipografi, dan bentuk grafik (bar horizontal vs donut SVG) — bebas, tetap
  terbaca saat dicetak hitam-putih.
- Apakah menyediakan toggle "semua percobaan" (default: percobaan terakhir per kode, seperti
  `computeSummary`) — bebas; tidak wajib.
- Micro-interaction (hover, highlight baris terpilih) — bebas.
- Struktur internal modul `admin.js` (satu berkas vs pecah) — bebas selama path kontrak §7.1 tetap.

## 11. Risiko

| Risiko | Mitigasi |
|---|---|
| Footer/watermark tidak berulang di tiap halaman cetak | Watermark tetap `fixed`; footer memakai `<tfoot>` (diulang browser). Verifikasi `page.pdf()` multi-halaman lewat CDP + render tiap halaman; footer `fixed` dengan offset negatif pernah gagal (naik & menimpa isi di halaman 3+) |
| Header/footer bawaan browser ikut tercetak | Hint UI untuk mematikan "Headers and footers"; tidak bisa dikendalikan CSS |
| Dataset besar (banyak partisipan) membuat DOM cetak berat | Font kecil, tabel ringkas; target 5–50 partisipan |
| XSS dari teks partisipan (karakteristik/komentar/input) | Wajib `textContent`/escape; dites dengan string `<img src=x onerror=…>` |
| Dua worker menyentuh berkas sama | Kepemilikan §7.4; kontrak §7.1 |
| Mode publik membocorkan laporan | `/api/report` masuk rute penguji; dites 401 |

## 12. Resolusi Builder Check (2026-12-12)

Reviewer menanyakan 5 hal. Satu kesalahan dokumen, empat diputuskan di sini (boleh dikoreksi saat
persetujuan).

1. **Sesi `BEBAS`** — ditampilkan sebagai blok/kartu terpisah, tidak dimasukkan success rate. Lihat
   §8.7. *(Keputusan planner; data freeroam tidak dibuang, tidak jadi tugas palsu.)*
2. **Percobaan ganda** — dashboard & PDF memakai **percobaan terakhir per `kode`**, konsisten dengan
   `computeSummary`/`lastSessions`; badge `percobaan N`; toggle semua-percobaan tidak wajib.
3. **Sumber daftar partisipan** — dari `kode` unik di `records` (termasuk di luar slot config seperti
   `P0`), **bukan** dari `config.partisipan.jumlah`. Lihat §8.2.
4. **Bentuk `tugas` di `/api/report`** — `config.tugas.items` **penuh**; jangan pakai `contextFrom`
   yang memangkas ke `{id}`. §7.2/§7.4 sudah diperbaiki.
5. **Mode di header laporan** — mode aktual dari sesi terpilih (`campuran (...)` bila beda), bukan
   `meta.modeDefault`. §8.3 sudah diperbaiki.
## 13. Amandemen pasca-kritik pra-eksekusi (2026-12-12)

Kritik dua worker (ORCHESTRATION §4) diterima dan mengikat:

1. `pilihSesi` **mempertahankan** `BEBAS` walau filter `tugas` diisi.
2. `sesiTerakhirPerKode` dijalankan **sebelum** `pilihSesi` (cegah attempt terakhir tanpa tugas
   terpilih mengosongkan detail).
3. `modelLaporan` mengembalikan `null` bila salah satu seleksi kosong (bukan "kosong = semua").
4. Tes B5 memakai `getElementById("cetakLaporan")`, bukan literal `id="cetakLaporan"` di JS.
5. `tests/check-admin-logic.mjs` milik Worker B; `admin.js` memuat footer/URL/disklaimer/DRAFT,
   `admin.css` hanya token cetak.
6. Larangan XSS diperketat: satu-satunya `innerHTML` sah `= LOGO_SVG`; larang
   `insertAdjacentHTML`/`outerHTML`/`document.write`/`eval`; lebar bar dari angka, bukan string data.
7. `fixed` cetak diverifikasi E2E (`page.pdf` multi-halaman + render print), bukan hanya string CSS.
8. Tipe field dipaku: `ringkasPerTugas(records, tugas)` (tanpa `summary`), `jalurCocok` = jumlah,
   `detailPartisipan.bebas` = objek/`null`, urutan `modeLabel` tetap.
