# Desain — Demo berisi prototipe FigCraft nyata, tautan freeroam di jalur publik, timer jelajah bebas

Tanggal: 2026-12-11 · Status: menunggu persetujuan pemilik · Fase: 5
Pemilik keputusan: pemilik repo. Perencana: Planner. Pelaksana: worker (lihat `.ai/IMPLEMENTATION-PLAN.md`).

## 1. Kenapa

Mode jelajah bebas (`?mode=freeroam`) sudah jalan di klien sejak Fase 4, tetapi jalur publik tidak
pernah menawarkannya: `--public` hanya mencetak `&mode=pemula` per slot, `/admin` hanya menautkan
pemula/expert, dan wawancara setup (`AGENTS.md` §1) tidak pernah menanyakan mode ini. Akibatnya
penguji yang ingin memberi peserta "coba dulu tanpa tugas" harus menyusun URL sendiri.

Sekaligus, mode demo berisi tiga PNG placeholder ("DEMO 01"–"DEMO 03") yang petanya **disusun
tangan** (`tools/raw/` kosong). Siapa pun yang ingin mencoba fitur Fase 4 (kartu misi, auto-isi
kolom, follow-up, lembar kiri, jelajah bebas) melihat prototipe yang tidak mewakili aplikasi nyata,
dan peta demo tidak bisa dibangun ulang.

Dua cacat kecil ikut ditutup: timer tetap berjalan di jelajah bebas (terasa dikejar waktu), dan
`config.server.hasil` didokumentasikan tetapi tidak pernah dibaca server, sehingga sesi demo
menulis ke `data/results.json` yang sama dengan sesi nyata.

## 2. Sasaran

1. `--public` mencetak satu tautan `&mode=freeroam` per slot peserta (token sama), dan `/admin`
   menampilkan tautan yang sama.
2. Wawancara setup menanyakan apakah peserta boleh mendapat mode jelajah bebas.
3. Timer disembunyikan di mode jelajah bebas; durasi tetap terekam.
4. Mode demo berisi prototipe 6 frame + 1 overlay yang **disusun di FigCraft** dan diekspor, lalu
   petanya dibangun dengan `tools/build-map.mjs` (bisa dibangun ulang).
5. Sesi demo menulis hasil ke berkas terpisah, bukan `data/results.json`.
6. `README.md`, `docs/PANDUAN-SETUP.md`, `docs/PANDUAN-SESI.md`, `AGENTS.md` menceritakan semua di
   atas; asersi `agentsDoc` di `tests/check.mjs` ikut diperbarui.

## 3. Bukan sasaran

- Tidak mengubah jalur tunnel/cloudflared yang sudah terbukti (`tools/tunnel.mjs` tidak disentuh).
- Tidak mengubah mekanisme token, `/admin`, atau gerbang `--public` + `--demo` (tetap ditolak).
- Tidak menambah dependency npm; tetap Node stdlib.
- Tidak menyentuh `.ai/*` selain bagian Fase 5 rencana dan blok status worker.
- Tidak mengubah `public/` untuk pengujian nyata milik pengguna; hanya `demo/`.

## 4. Pendekatan yang dipertimbangkan

| | Cara | Nilai tukar | Putusan |
|---|---|---|---|
| A | Susun prototipe di FigCraft lewat MCP, ekspor PNG 1440×900 per frame, simpan dump page ke `demo/demo-fig.json`, bangun `demo/prototype-map.json` dengan `build-map.mjs` | Peta demo jadi hasil ekspor nyata dan tervalidasi `build-map` (hotspot di luar viewBox, `start === goal`, frame/hotspot nol). Nama + id frame berubah → `tugas.items`, `aturanInput`, `aturanPeran` wajib disesuaikan | **Dipilih** |
| B | Gambar frame realistis, peta tetap manual | Cepat, tetapi melanggar alasan permintaan ("project fig yang asli") dan tetap tak bisa dibangun ulang | Ditolak |
| C | Pakai berkas Figma publik/community | Butuh `fileKey` + akses akun, lisensi tidak jelas, rapuh terhadap perubahan berkas orang lain | Ditolak |

## 5. Rancangan per butir

### 5.1 Tautan freeroam di jalur publik

- `cetakTautanPublik()` (`server.mjs:131`): untuk setiap slot cetak dua baris —
  `P1: <base>/?t=<token>&mode=pemula` dan `P1 (jelajah bebas): <base>/?t=<token>&mode=freeroam`.
  Token sama, supaya kode peserta tetap terkunci lewat `/api/whoami`.
- `/admin` (`server.mjs:119,122`): daftar per slot mendapat tautan ketiga `jelajah`; baris
  "Tautan sesi" (tanpa token) juga menyebut `?mode=freeroam`.
- Tidak ada kunci config baru: tautan selalu dicetak. Peserta/penguji yang tidak butuh cukup
  mengabaikannya, dan tidak ada mode yang menyala sendiri (mode baru aktif hanya bila URL-nya dibuka).
- `modeSesiSah()` sudah menerima `"freeroam"`; validator peta sudah membolehkan peta tanpa tugas
  pada mode ini (Fase 4). Tidak ada perubahan logic server.

### 5.2 Wawancara setup

`AGENTS.md` §1 mendapat satu pertanyaan baru (Q14): "Boleh peserta mendapat mode jelajah bebas
(`?mode=freeroam`)?", dengan penjelasan bahwa ini tidak menyalakan apa pun dan hanya menambah
tautan. Jawabannya **tidak** disimpan sebagai kunci config (lihat 5.1) — pertanyaan ini untuk
memastikan penguji tahu tautan itu ada dan memutuskan apakah akan dibagikan. Bila jawabannya tidak,
tautan tetap dicetak tetapi ditandai "jangan dibagikan" di ringkasan akhir setup.

### 5.3 Timer di jelajah bebas

- `updateTimer()` dan/atau `renderFreeroam()` menyembunyikan `#timer` selama `modeAktif() ===
  "freeroam"`; `#timer` tampak kembali di mode **expert**.
- Mode **pemula** memang menyembunyikan `#timer` lewat CSS (`style.css:108`
  `body.mode-pemula #timer{display:none}`, terassert di `tests/check.mjs:218`) — itu desain Fase 4
  dan **tidak diubah**. Jadi tes membandingkan freeroam (sembunyi) vs expert (tampak), bukan pemula.
- Durasi tetap dihitung dan tetap terekam (`waktu_detik`) supaya data BEBAS tetap bisa dianalisis;
  hanya tampilannya yang hilang.
- `#chips` dan `#btnSorot` tidak diubah.

### 5.4 Demo berisi prototipe FigCraft nyata

**Alur 6 frame + 1 frame overlay** (semua **1440×900**, halaman baru di dokumen FigCraft):

> **Overlay = frame biasa 1440×900.** Klien memaksa `#frameImg` selebar `viewBox` (`public/app.js:164-165`),
> jadi PNG overlay 600×400 akan diregangkan dan hotspot-nya meleset. Overlay `07 Menu` dibuat
> **1440×900** dengan backdrop gelap semi-transparan (alpha) penuh + kartu 600×400 di tengah
> (`x 420, y 250`); hotspot diletakkan di dalam kartu.

| Frame | Isi | Interaksi |
|---|---|---|
| `01 Beranda` | header, hero "Sewa Lapangan Futsal", CTA "Cari Lapangan", tombol "Menu" | CTA → `02`; Menu → overlay `07 Menu` |
| `02 Cari Lapangan` | daftar 3 lapangan (kartu), filter lokasi | kartu → `03`; "Kembali" → `01` |
| `03 Detail Lapangan` | foto, harga/jam, jadwal, CTA "Booking" | CTA → `04`; "Kembali" → `02` |
| `04 Form Booking` | form: nama, tanggal, jam, **kolom isi "Catatan"**, tombol "Lanjut ke Pembayaran" | Lanjut → `05`; "Kembali" → `03` |
| `05 Pembayaran` | ringkasan pesanan, metode bayar, tombol "Bayar" | Bayar → `06`; "Batal" → `01` |
| `06 Konfirmasi` | kode booking, ringkasan, "Kembali ke Beranda" | → `01` |
| `07 Menu` (overlay 1440×900, kartu 600×400) | tautan Beranda / Lapangan / **Pembayaran** / Bantuan | Beranda → `01`; Lapangan → `02`; **Pembayaran → `05`**; Bantuan → `08 Bantuan` (halaman 2) |

**Tombol "Tutup" overlay tidak diberi interaksi.** Klien sudah menyediakan `#overlayClose`
(`public/app.js:642-645`) yang mengembalikan ke frame asal; memberi `navigate` pada gambar "Tutup"
akan menjadi navigasi kedua yang salah saat overlay dibuka dari frame selain `01`.

`demo/config.json` disesuaikan:

- `sumber`: `{ jenis: "figcraft", link: "demo", halaman: "Demo Futsal" }` (link bukan URL; demo lokal).
- `tugas.items`: 5 tugas memakai nama frame baru —
  T1 `01 Beranda → 02 Cari Lapangan` (CTA), T2 `01 Beranda → 05 Pembayaran` (lewat overlay Menu →
  **Pembayaran**; rute terpendek 01→07→05 = lewat overlay, jadi `jalur_cocok` jujur), T3
  `02 Cari Lapangan → 01 Beranda` (kembali), T4 `04 Form Booking → 05 Pembayaran` (isi kolom
  Catatan dulu — hanya di teks skenario/indikator, tidak ada validasi otomatis), T5
  `05 Pembayaran → 01 Beranda` (Batal). Indikator + batasan ditulis ulang agar bisa dinilai.
- `aturanInput`: satu entri **`cocok`** tanpa kunci `frame`:
  `[{ cocok: "catatan", label: "Catatan", jenis: "teks", nilaiContoh: "Tolong siapkan bola" }]`.
  `build-map` hanya mengubah hotspot yang **sudah punya interaksi** menjadi `input`, dan entri
  `cocok` yang tidak terpakai **melempar error**. Karena itu kotak "Catatan" di FigCraft wajib
  diberi satu interaksi `navigate` **ke frame `04` sendiri** (loop; target dibuang saat dikonversi
  jadi input, jadi BFS tidak terpengaruh). Pastikan tidak ada layer lain yang namanya memuat
  "catatan" di frame mana pun (pencocokan substring, case-insensitive).
- `aturanPeran`: awalan 2 digit → `01`..`07` = `customer`; `peran: ["customer"]`.
- `viewBox` tetap `1440×900`; `followUp` dan `kuesioner` tidak berubah.

**Aset + peta:** ekspor tiap frame 1440 px → `demo/frames/<nodeId>.png`; dump halaman FigCraft →
`demo/demo-fig.json`; bangun ulang
`node tools/build-map.mjs --config demo/config.json --raw demo/demo-fig.json --out demo/prototype-map.json`.
`build-map` menolak peta rusak; bila gagal, perbaiki dokumen FigCraft, bukan menambal peta.

> **Dump diletakkan di `demo/`, bukan `tools/raw/`.** `.gitignore:10` memuat `tools/raw/*`
> (hanya `.gitkeep` dikecualikan), jadi dump di sana tidak akan ikut ter-commit dan clone bersih
> tidak bisa rebuild. `demo/**` milik Worker 2 dan ikut ter-commit.

**Batasan path FigCraft (terbukti di spike):** tool FigCraft hanya menerima path **relatif terhadap
akar workspace** (`/mnt/d/Kuliah UPNVJT/Semester 3/Interaksi Manusia Komputer`), dan path absolut
(`/tmp/...`, `/mnt/d/...`) gagal dengan `os error 3`. Karena worker menjalankan FigCraft dari panel
yang cwd-nya akar workspace, prefix yang diharapkan adalah `wt-worker-2/demo/...`; **wajib diprobe**
(`save_file` lalu `ls`) dan laporan memakai prefix yang benar-benar mendarat di dalam worktree.

**Hotspot navigasi buntu wajib ada.** `tests/check-map.mjs` B2 menjamin peta demo punya minimal satu
hotspot `target: null` (bahan metrik "navigasi buntu"). Caranya: letakkan frame `08 Bantuan` di
**halaman kedua** dokumen FigCraft dan tautkan item "Bantuan" di overlay `07 Menu` ke sana. Halaman 1
saja yang di-dump, sehingga `dest` itu berada di luar peta → `target: null` + tercatat di
`meta.targetLuarPeta`. Peta demo harus tetap punya **tepat satu** hotspot `input`.

**Dump wajib `depth: 6`.** `get_node` dipanggil dengan `depth: 6` supaya hotspot yang bersarang
dalam `GROUP` tetap tertangkap; sebelum build, hitung jumlah hotspot per frame dari dump dan
pastikan `07 Menu` punya 4 interaksi. `adaptFigcraft` tidak menyaring `:`, tetapi id FigCraft berupa
angka, jadi tak ada nama berkas ilegal di Windows — tetap dicatat di laporan.

**Berkas hasil demo terpisah:** `createServer()` membaca `config.server.hasil` (kunci yang selama
ini mati) sebagai `resultsPath`, default `data/results.json`; `demo/config.json` diisi
`"hasil": "data/demo-results.json"`. `data/` sudah gitignored. `--demo` + `--public` tetap ditolak.

### 5.5 Dokumentasi

| Berkas | Isi |
|---|---|
| `README.md` | bagian mode sesi: tambah `freeroam` (tanpa timer, tanpa tugas, tanpa follow-up); bagian demo: 6 frame FigCraft, cara rebuild peta, berkas hasil terpisah; daftar fitur |
| `docs/PANDUAN-SETUP.md` | mode demo: alur baru + perintah rebuild + `data/demo-results.json`; akses publik: tautan freeroam per slot |
| `docs/PANDUAN-SESI.md` | §2 checklist: kapan memakai `?mode=freeroam` (pilot/eksplorasi), timer disembunyikan, durasi tetap terekam; §7 varian publik |
| `AGENTS.md` | Q11 disederhanakan (kunci `tampilan` pensiun), Q12 menyebut `nilaiContoh`, **Q14 mode jelajah bebas**, §5 tautan freeroam, §8.4 resep demo memakai berkas hasil demo |
| `tests/check.mjs` | asersi `agentsDoc` disesuaikan (mis. `/jelajah bebas/i`), asersi baru untuk tautan freeroam di konsol/admin, timer freeroam, `demo/config.json` konsisten dengan peta |
| `tests/check-map.mjs` | B2: jumlah frame demo 3 → 7; tugas tetap 5; invarian diperkuat — tepat 1 `input` (+ `jenis:"teks"`, `nilaiContoh` string), `meta.targetLuarPeta.length === 1`, tepat satu hotspot **non-input** ber-`target === null`, tiap `goal` terjangkau BFS dari `start` (BFS lokal ±15 baris), tiap hotspot di dalam `viewBox` |

**Kepemilikan berkas (aturan repo `AGENTS.md` §5 + `ORCHESTRATION.md` §7):** worker **tidak boleh**
menyentuh `README.md`, `docs/*`, `AGENTS.md`, `.ai/*`. Semua itu Planner. Worker memegang
`server.mjs`, `public/**`, `demo/**`, `tools/**`, `tests/**`. Karena asersi `agentsDoc` ada di
`tests/check.mjs` (milik W1), perubahan `AGENTS.md` + asersinya dikerjakan Planner **setelah kedua
worker selesai digabung**, bukan paralel.


## 6. Keputusan yang kuambil sendiri (boleh dikoreksi)

1. Tautan freeroam **selalu** dicetak (bukan kunci config), token slot yang sama.
2. Timer **disembunyikan**, durasi tetap terekam (kolom CSV tidak kosong).
3. `config.server.hasil` **dihidupkan** alih-alih membuat flag baru; demo menulis
   `data/demo-results.json`.
4. Nama frame memakai awalan 2 digit (`01`..`07`) supaya `aturanPeran` yang ada tetap berlaku.
5. Overlay `07 Menu` (frame 1440×900 + kartu 600×400) memuat tautan **Pembayaran → `05`**; dengan
   begitu rute terpendek T2 (`01 → 07 → 05`) memang lewat overlay, sehingga satu tugas memakai
   overlay (syarat `AGENTS.md` §3) **dan** `jalur_cocok` tidak menghukum peserta yang menurut.
6. Prototipe dibuat di dokumen FigCraft baru dan **disimpan** (`demo/demo-futsal.figcraft`, path
   relatif) supaya peta bisa dibangun ulang tanpa menyusun ulang desain.
7. `aturanInput` memakai mode **`cocok` (cocokkan nama layer)**, bukan koordinat manual, supaya
   tidak ada angka yang disalin tangan dan `build-map` gagal keras kalau namanya tidak ketemu.
   Kotak "Catatan" diberi interaksi loop-diri ke frame `04` karena `build-map` hanya mengubah
   hotspot ber-interaksi menjadi `input`.
8. `08 Bantuan` diletakkan di halaman kedua supaya hotspot buntu muncul tanpa menambah frame di peta.
9. `check-map.mjs` B2 **diperbarui jumlahnya dan diperkuat invariannya** — kalau desain demo
   melanggar invarian itu, yang salah desainnya, bukan tesnya.
10. Verifikasi Windows (`node.exe`) tetap masuk DoD worker (path biner sudah dipakai di Fase 4), dan
    Planner mengulangnya saat integrasi.
11. Dump mentah disimpan di `demo/demo-fig.json` (bukan `tools/raw/`) karena `tools/raw/*` di-ignore.

## 9. Hasil spike (2026-12-11, sebelum rencana dikunci)

Spike di dokumen FigCraft sekali pakai membuktikan seluruh jalur item 4 (pada build ini dipakai
`depth: 6`; spike memakai `depth: 3` yang cukup untuk hotspot anak langsung):

- `get_node({ id: <id halaman>, depth: 3 })` mengembalikan `PAGE` → anak `FRAME` dengan
  `absoluteBounds`; interaksi anak berupa
  `{ trigger: { type: "onClick" }, actions: [{ type: "navigate" | "openOverlay", dest: <id> }] }`.
  **Bentuk ini persis yang dibaca `adaptFigcraft`, jadi tidak perlu penyesuaian `build-map`.**
- `node tools/build-map.mjs --config <spike> --raw <dump> --out <peta>` lulus: 3 frame, 2 hotspot,
  0 duplikat, 0 target luar peta; hotspot `navigate` dan `overlay` dikenali; tugas `start`/`goal`
  dipetakan ke id frame.
- `proto.interaction.add` menerima `navigate` dan `openOverlay`; `edit.delete` menghapus layer;
  `create_node` memakai `props` (bukan argumen `fill`).
- `save_file` dan `export` **hanya** menerima path relatif terhadap akar workspace; path absolut
  gagal (`os error 3`). Ekspor frame 1440×900 → PNG 27 KB berhasil.

Artefak spike ada di luar repo (`/tmp/opencode/fut/spike-*.json`); berkas spike di dalam workspace
sudah dihapus.


## 7. Cara membuktikan (DoD)

1. `node tests/check.mjs` dan `node tests/check-map.mjs` hijau di WSL **dan** Windows `node.exe`.
2. Tautan `--public` (tanpa jaringan, lewat `PUBLIC_BASE`) mencetak 5 slot × 2 tautan + 1 admin;
   `/admin` memuat tautan `jelajah`.
3. Peramban nyata (Playwright MCP): `?mode=freeroam&t=<token>` terkunci ke kode slot, timer tidak
   tampak, kartu "Jelajah bebas" → "Mulai menjelajah" → jelajah → "Selesai menjelajah" → kuesioner
   → baris CSV `BEBAS` dengan `Mode_sesi=freeroam`; 0 error konsol, 0 respons ≥ 400.
4. `?mode=expert` di demo: timer tampak lagi; T1–T5 bisa diselesaikan dengan kolom Catatan terisi.
5. `build-map` dijalankan ulang dari `demo/demo-fig.json` menghasilkan peta yang identik
   (atau perbedaan hanya pada field waktu) — bukti demo bisa diregenerasi.
6. Sesi demo menulis `data/demo-results.json`, bukan `data/results.json`.
7. Dokumen: tidak ada lagi kalimat yang menyebut demo "placeholder"; empat berkas di §5.5 diperbarui.

## 8. Risiko

| Risiko | Mitigasi |
|---|---|
| Id frame FigCraft tidak stabil antar sesi → `demo/frames/<id>.png` berubah nama | Simpan dokumen `.figcraft` dan raw dump; jalankan `export-frames.mjs` untuk verifikasi kelengkapan |
| Path FigCraft absolut tidak dikenali (terbukti `os error 3`) | Semua `save_file`/`export` memakai path relatif ke akar workspace (`wt-worker-2/demo/...`); probe `save_file`+`ls` lebih dulu; Planner memverifikasi berkas mendarat di `demo/` |
| PNG overlay 600×400 diregangkan klien (`#frameImg` = `viewBox`) → hotspot meleset | Overlay dibuat frame penuh 1440×900 + kartu 600×400; hotspot di dalam kartu |
| Kotak "Catatan" tak ber-interaksi → `build-map` melempar `cocok: catatan tidak cocok` | Beri rectangle "Catatan" interaksi `navigate` loop-diri ke frame `04`; buang kunci `frame` dari entri `cocok`, tambah `label` |
| `aturanInput` "Catatan" tidak ketemu karena nama layer beda | Mode `cocok` gagal keras — perbaiki nama layer di FigCraft |
| Hotspot bersarang (`GROUP`) hilang saat dump | `get_node` `depth: 6`; hitung hotspot per frame dari dump sebelum build |
| `build-map` menolak peta baru (nama ganda, `start === goal`, hotspot nol) | Perbaiki dokumen FigCraft, jangan menambal peta |
| `file.new` menyisakan frame kosong → peta punya frame hantu → `frames.length === 7` gagal | Hapus frame bawaan (`edit.delete`) sebelum menyusun 7 frame |
| Asersi `agentsDoc`/teks di `tests/check.mjs` mengunci kalimat lama | Planner mengubah `AGENTS.md` + asersinya dalam satu langkah setelah kedua worker digabung; tes merah sesaat lalu hijau |
| Peta demo baru memaksa nama tugas baru di data lama (`data/results.json` baris T1–T5 lama) | Data demo dipisah ke `data/demo-results.json`; data lama tidak diubah |