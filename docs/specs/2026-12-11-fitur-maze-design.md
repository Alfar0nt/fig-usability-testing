# Desain Tambahan — Fitur Bergaya Maze untuk `fig-usability-testing`

Tanggal: 2026-12-11
Status: **usulan, menunggu persetujuan**
Induk: `docs/specs/2026-12-10-fig-usability-testing-design.md` (dokumen ini aditif; apa pun yang
tidak disebut di sini tetap mengikuti induk)

## 1. Intent & Why

Versi 1 sudah bisa menjalankan uji 5 partisipan, tapi pengalamannya masih terasa seperti
**lembar ujian**: partisipan menatap timer, melihat kata "Gagal", dan instruksi tugas menempel
di bar atas yang sama dengan kontrol penguji. Maze — yang jadi referensi proyek ini — membuat
partisipan merasa sedang memakai aplikasi, bukan sedang diuji.

Tujuannya sempit: **memindahkan poros pengalaman dari penguji ke partisipan**, tanpa
menambah dependency dan tanpa membangun ulang harness.

## 2. Goals

1. Partisipan bisa **mengetik sungguhan** di kolom teks yang ada di prototipe.
2. Instruksi tugas tampil sebagai **panel mengapung** yang posisinya diatur, dan bisa
   disembunyikan/dimunculkan partisipan.
3. Sesi bisa langsung **layar penuh** agar terasa seperti aplikasi hidup.
4. Setiap tugas diakhiri **pertanyaan lanjutan** yang dapat dikonfigurasi (keberhasilan +
   skor kesulitan) — inilah data yang diminta dosen, diperoleh di tempat.
5. Ada **mode sesi**: `pemula` (chrome uji disembunyikan, pengukuran tetap jalan) dan
   `expert` (seperti sekarang).

## 3. Non-Goals

- Card Sort, Tree Test, 5-Second Test, Screener, Legal/Context/Rejection Screen.
- Percabangan `Path 1`/`Path 2`, Task type `Free explore`/`First click`.
- Prototipe hidup lewat `<iframe>` (opsi C). Prototipe tetap **PNG + hotspot**.
- Pembangun pertanyaan bergaya Maze. Cukup daftar di `config.json`.
- Dependency npm baru. Nol.

## 4. Anti-Goals

- **Rasa "sedang diuji"** tetap ada di mode `pemula` (timer terlihat, tombol "Gagal").
- **Data hilang** demi kenyamanan. Mode `pemula` menyembunyikan tampilan, bukan menghentikan
  pengukuran.
- **PII tersimpan**. Nilai `password` (dan sejenis) tidak pernah ditulis ke disk.
- **Mode sesi jadi state server**. Tidak ada mutasi server untuk mengganti mode.

## 5. Constraints

- Node ≥ 20, stdlib saja; jalan di WSL **dan** Windows langsung; tanpa `npm install`.
- `public/prototype-map.json` tetap ditulis **hanya** oleh `tools/build-map.mjs`.
- `config.json` tetap **satu-satunya sumber teks**.
- Tidak menyentuh `usability/` dan tidak mengubah berkas prototipe pengguna.

## 6. Approaches yang Dipertimbangkan

| Bagian | Pilihan | Keputusan |
|---|---|---|
| Input teks | A. Buang · **B. input asli di atas hotspot** · C. iframe aplikasi hidup | **B**. C menuntut peta hotspot dibangun ulang dan prototipe bisa di-embed; A membuang data. |
| Ganti mode | (i) state server + tombol di `/admin` · **(ii) dua tautan berbagi `?mode=`** di `/admin` | **(ii)**. Tukar mode = tukar tautan. Nol mutasi, nol balapan, nol state baru. |
| Kriteria sukses "jalur persis" | (a) tulis jalur per tugas di config · **(b) hitung BFS start→goal dari peta** | **(b)**. Nol konfigurasi, deterministik, sudah ada datanya. Dicatat informatif, bukan nilai keras. |
| Pertanyaan lanjutan | (x) dipaku dua pertanyaan · **(y) daftar `followUp` di config** | **(y)** sesuai permintaan. |

## 7. Kontrak yang Berubah

### 7.1 `config.json` — tambahan

```json
"modeSesi": "pemula",
"tampilan": {
  "posisiInstruksi": "kiri-bawah",
  "ciutkanInstruksi": false
},
"aturanInput": [
  { "cocok": "email",       "jenis": "email",    "label": "Email" },
  { "cocok": "kata sandi",  "jenis": "password", "label": "Kata sandi" },
  { "cocok": "nama",        "jenis": "teks",     "label": "Nama" },
  { "frame": "02 Daftar", "label": "Kode pos", "jenis": "teks",
    "x": 420, "y": 610, "w": 320, "h": 44 }
],
"followUp": [
  { "kode": "FU1", "jenis": "ya-tidak", "pertanyaan": "Apakah kamu berhasil menyelesaikan tugas ini?" },
  { "kode": "FU2", "jenis": "skala", "min": 1, "max": 7,
    "label": { "1": "Sangat sulit", "7": "Sangat mudah" },
    "pertanyaan": "Seberapa mudah tugas ini?" },
  { "kode": "FU3", "jenis": "teks", "pertanyaan": "Apa yang membuatnya sulit?" }
]
```

- `aturanInput` punya **dua bentuk dalam satu array**: entri dengan `cocok` dicocokkan ke nama
  hotspot yang ada (otomatis); entri dengan `frame` + `x/y/w/h` dipakai apa adanya (jalan
  manual — dipakai bila kolom di prototipe tidak diekspos sebagai hotspot oleh Figma/FigCraft).
  Pencocokan: substring **case-insensitive** pada nama setelah normalisasi (trim, rapatkan
  spasi); entri dievaluasi berurutan dan yang pertama cocok menang; satu entri boleh cocok ke
  banyak hotspot. Cocok ke **nol** hotspot → `build-map` gagal keras.
- `jenis` ∈ `teks` · `email` · `password` · `nomor` · `cari` · `multi`.
- `followUp` `jenis` ∈ `ya-tidak` · `skala` · `pilihan` · `teks`. Kosong/absen = tak ada modal
  (perilaku v1).

### 7.2 `public/prototype-map.json` — tambahan

Hotspot boleh punya `tipe` (`"navigasi"` bawaan | `"input"`) dan, bila `input`, `input: { nama, jenis, label }`.
`build-map.mjs` yang mengisinya dari `aturanInput`; entri manual disuntikkan langsung ke peta
oleh perkakas yang sama (bukan disunting tangan).

Hotspot input **tidak** punya `target` — jadi BFS dan navigasi melewatinya dengan sendirinya.
`build-map` **gagal keras** bila hotspot input menutup lebih dari 50% area hotspot navigasi
(membuat tombol navigasi tak bisa diklik).

`classifyClick` memeriksa hotspot input lebih dulu dan mengembalikan `-2`; `clickHotspot`
mengabaikan `-2` (tanpa langkah, tanpa klik meleset, tanpa navigasi).

Peta tetap beku setelah dibangun; kalau salah, perbaiki `config.json` lalu bangun ulang.

### 7.3 Skema data sesi (level sesi)

```json
"mode_sesi": "pemula",
"tampilan": { "instruksiTerbuka": true }
```

### 7.4 Skema data sesi (level tugas, di dalam `session.tugas[]`)

```json
"kriteria_sukses": "goal",
"jalur_diharapkan": ["01", "02"],
"jalur_cocok": true,
"input": [
  { "nama": "Email", "jenis": "email", "terisi": true, "panjang": 17, "nilai": "a@b.c" },
  { "nama": "Kata sandi", "jenis": "password", "terisi": true, "panjang": 9, "nilai": null }
],
"follow_up": { "FU1": "ya", "FU2": 6, "FU3": "tidak ketemu tombolnya" }
```

### 7.5 CSV / laporan — tambahan kolom

`mode_sesi`, `jalur_cocok`, `input_terisi` (`Email=terisi;Kata sandi=terisi`),
`input_nilai` (hanya jenis non-password; password selalu kosong), `follow_up`
(`FU1=ya;FU2=6`) — **5 kolom baru**. Ringkasan `computeSummary` menambah sebaran jawaban
`followUp`; angka utama tetap digabung lintas mode, pemisahan dilakukan di spreadsheet lewat
kolom `mode_sesi`.

## 8. Perilaku Antarmuka

### 8.1 Panel instruksi (goal #2)

- `.skenario` pindah dari `.topbar-line2` ke `<aside id="instruksi">` yang `position: fixed`
  di sudut dari `tampilan.posisiInstruksi`.
- Tombol bulat kecil **tampilkan/sembunyikan**; kalau `ciutkanInstruksi: true`, panel mulai
  tertutup dan partisipan membukanya sendiri (persis "Collapse instructions by default" Maze).
- Panel memuat `id — skenario`, badge peran, progres `Tugas n dari m`.
- Posisi & status buka disimpan di `session.tampilan` supaya selamat dari muat ulang.
- **Amandemen aturan induk.** Spec induk §11 dan tes lama menuntut `.skenario` *selalu*
  terlihat. Jaminan itu dilunakkan, bukan dibuang: panel **terbuka saat tugas dimulai**, dan
  partisipan boleh menutupnya sendiri. Asersi statis `display:none` diganti asersi
  “panel terbuka saat mulai”.

### 8.2 Mode pemula vs expert (goal #5)

| Elemen | `pemula` | `expert` |
|---|---|---|
| Timer, chip progres, tombol "Sorot area klik" | disembunyikan | tampil |
| Tombol keberhentian | "Lewati tugas" — **tetap mencatat `Gagal`** | "Gagal" |
| Tombol manual keberhasilan | label "Sudah selesai" | "Tugas Berhasil" |
| Panel instruksi | tampil (mengapung) | tampil (mengapung) |
| Pengukuran (klik meleset, jalur, waktu) | **tetap jalan penuh** | tetap jalan |

Mode dibaca dengan urutan: `?mode=` di URL → `config.modeSesi` → `"expert"`. Nilai di luar
`pemula`/`expert` diabaikan. `/admin` mencetak dua tautan berbagi (`?mode=pemula`,
`?mode=expert`) memakai alamat LAN yang terdeteksi.

### 8.3 Layar penuh (goal #3)

`requestFullscreen()` dipanggil di klik "Mulai Tugas" (gestur pengguna — syarat browser).
Kegagalan diabaikan diam-diam. Keluar layar penuh tidak menghentikan apa pun.

### 8.4 Input asli di atas hotspot (goal #1)

- Hotspot `tipe: "input"` dirender sebagai `<input>`/`<textarea>` **menempati persis** kotak
  hotspot (font & padding disetel agar sejajar dengan gambar), latar tembus pandang.
- Hotspot input **tidak** dihitung sebagai langkah, tidak dihitung klik meleset, dan tidak
  memicu navigasi. `Enter` tidak memindahkan frame.
- Nilai dicatat di `input[]` tiap perubahan (debounce), `terisi` + `panjang` selalu; `nilai`
  hanya bila `jenis` bukan `password`.
- `kategori_klik`/`classifyClick` tidak berubah: klik di area luar tetap dihitung seperti biasa.

### 8.5 Pertanyaan lanjutan (goal #4)

- Dipicu **di dalam `finishTask()`** — jadi otomatis berlaku juga untuk jalur otomatis
  "frame `goal` tercapai" (jalur utama), bukan hanya tombol manual.
- Modal muncul di samping harness (step 2), berisi seluruh `followUp` berurutan; tombol
  "Lanjut" terkunci sampai pertanyaan wajib terjawab.
- Setelah terjawab, alur berlanjut seperti v1 (tugas berikutnya / kuesioner).

### 8.6 Jalur persis (tambahan gratis)

`logic.js` mendapat `jalurTerpendek(map, start, goal)` (BFS). `jalur_cocok` = `jalur` partisipan
sama dengan hasil BFS. Dicatat sebagai informasi; `status` tugas tetap ditentukan `goal`.

## 9. Verifikasi / Definisi Selesai

1. `node tests/check.mjs` lulus, termasuk kasus baru: BFS jalur, pencocokan `aturanInput`,
   penolakan penyimpanan nilai `password`, ringkasan `followUp`, penyaringan `mode_sesi`.
2. `node tests/check-map.mjs` lulus; `build-map` tetap **gagal keras** untuk 6 masukan buruk,
   dan menolak `aturanInput` yang tak cocok apa pun.
3. Demo `--demo`: T1–T5 selesai; modal lanjutan muncul **termasuk pada T1/T3 yang tuntas
   otomatis**; CSV memuat kolom baru; `laporan.md` memuat sebaran `followUp`.
4. Mengisi kolom teks di demo benar-benar menggerakkan `input[]` di `results.json`.
5. Mode `pemula`: timer/chip/"Gagal" tidak terlihat, **tetapi** `jumlah_kesalahan` dan `jalur`
   tetap terisi; mode `expert`: seperti v1.
6. Layar penuh masuk saat "Mulai Tugas" di Brave/Chrome, dan gagal dengan aman di lingkungan
   headless.
7. Jalan di WSL dan Windows langsung (`node.exe`) tanpa dependency npm.
8. `/admin` menampilkan dua tautan mode; membukanya mengubah mode sesi tanpa mengubah server.

## 10. Simplifikasi yang Disadari

- **Nilai input disimpan untuk semua kecuali password.** Tidak ada hashing/anonimisasi lebih
  jauh. Naikkan bila data akan dibagikan ke luar tim.
- **`jalur_cocok` memakai BFS terpendek**, bukan jalur resmi pemicu. Prototipe dengan banyak
  cabang sah akan kadang bernilai `false`. Perlakukan sebagai sinyal, bukan nilai.
- **Tanpa builder pertanyaan.** Daftar `followUp` global untuk semua tugas. Naikkan jadi
  per-tugas (`tugas.items[].followUp`) bila kebutuhan menuntut.
- **`?mode=` di URL adalah satu-satunya saklar.** Siapa pun yang membuka tautan tanpa
  parameter mendapat mode default config. Cukup untuk uji lab, tidak untuk panel terbuka.

## 11. Risiko & Jatuhan

| Risiko | Jatuhan |
|---|---|
| Input asli menutupi hotspot navigasi di bawahnya | Input hanya dipasang pada hotspot `tipe:"input"`; `z-index` di bawah lapisan hotspot navigasi |
| Layar penuh diblokir/aneh di headless | Diabaikan diam-diam; tak ada alur yang bergantung padanya |
| Modal lanjutan terlewat di jalur otomatis | Satu titik panggil di `finishTask()`, diuji di T1/T3 |
| Kolom teks prototipe tak diekspos sebagai hotspot | Jalan manual `aturanInput` (`frame` + koordinat) |
| `results.json` lama tanpa field baru | Kolom CSV kosong, bukan galat; `computeSummary` defensif |

## 12. Keputusan

K1. Input = opsi **B** (asli, di atas PNG), bukan C.
K2. Mode sesi: `config.modeSesi` + timpa `?mode=`; **tanpa** state server.
K3. Mode `pemula` **tetap mengukur penuh** (opsi A).
K4. `followUp` **dapat dikonfigurasi** di `config.json`.
K5. Panel instruksi mengapung di sudut yang bisa disetel, dengan ciut-otomatis.
K6. `jalur_cocok` dihitung BFS dari peta.
K7. Tak ada dependency npm baru; tidak menyentuh `usability/`.
K8. Mode `pemula` **tetap punya jalan keluar**: tombol "Lewati tugas" mencatat `Gagal`. Tanpa
ini `successRate` selalu 100% dan angka keberhasilan kehilangan arti.
K9. `tampilan.sorotOtomatis` **dihapus** dari kontrak — tak ada perilaku yang mendefinisikannya
dan tombol `#btnSorot` sudah cukup.
K10. `jalur_cocok` dan sebaran `followUp` dicatat, tetapi angka utama laporan tidak dipecah per
mode; kolom `mode_sesi` di CSV yang memungkinkan pemisahan.

## 13. Yang Diserahkan ke Builder

- Deteksi otomatis hotspot input dari keluaran mentah Figma/FigCraft (heuristik nama node)
  belum pernah diuji terhadap MCP Figma asli — verifikasi saat pakai nyata; jatuhannya
  `aturanInput` manual.
- Bentuk akhir `<aside id="instruksi">` dan gaya modal lanjutan (ukuran, transisi).
- Cara `tools/build-map.mjs` menyuntikkan entri `aturanInput` manual ke peta.
