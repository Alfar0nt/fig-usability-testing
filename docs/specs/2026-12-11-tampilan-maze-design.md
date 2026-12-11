# Desain Tambahan — Tampilan Mirip Maze, Input Auto-isi, Mode Jelajah Bebas

Tanggal: 2026-12-11
Status: **menunggu persetujuan pemilik**
Induk: `docs/specs/2026-12-10-fig-usability-testing-design.md` (dokumen ini aditif; apa pun yang
tidak disebut di sini tetap mengikuti induk). Dokumen akses publik
(`2026-12-11-akses-publik-design.md`) tidak disentuh.

## 1. Intent & Why

Enam keluhan datang dari sesi pemakaian nyata (pemilik + satu rekan penguji):

1. Peserta langsung dilempar ke prototipe tanpa penjelasan besar; panduannya cuma panel kecil
   kiri-bawah, dan tombol "Mulai Tugas" nyempil di topbar — jauh dari teks tugas yang dibaca.
2. Kolom teks di prototipe memaksa peserta mengetik sesuatu ke gambar statis; yang diuji jadi
   kemampuan mengetik, bukan alur produk.
3. Tidak ada cara membiarkan orang menjelajah prototipe tanpa tugas (berguna untuk demo dan
   untuk sesi "kenalan dulu").
4. Pertanyaan pasca-tugas muncul sebagai modal penuh yang menutup seluruh layar — peserta
   kehilangan konteks layar yang baru saja mereka lihat.
5. **Bug**: panel tugas kiri-bawah menutup sendiri tepat saat peserta menekan "Mulai Tugas",
   dan harus dibuka manual lagi. Akar masalahnya ditemukan: `public/app.js:302` di dalam
   `startTask()` — `instruksiTerbuka = config.tampilan?.ciutkanInstruksi !== true`. Bila
   wawancara setup (AGENTS.md Q11) menjawab "ya" untuk ciutkan otomatis, perilaku itu memang
   yang dispesifikkan (`tests/check.mjs:112` mengunci baris tersebut). Jadi ini salah desain,
   bukan salah kode.

Yang diminta: alur peserta **terasa seperti Maze** — kartu misi besar sebelum tiap tugas,
mengecil jadi penanda yang bisa dibuka lagi, prototipe tetap terlihat saat menjawab pertanyaan,
dan panel kiri tidak lagi menghilang sendiri.

## 2. Goals / Non-goals / Anti-goals

**Goals**

- Kartu misi besar menutup prototipe sebelum tiap tugas; tombol "Mulai" ada di dalam kartu itu.
- Kartu mengecil jadi pil "Tugas n/m" di kiri-bawah begitu tugas berjalan; satu klik membukanya lagi.
- Kolom teks prototipe terisi contoh begitu diklik; tidak ada pengetikan.
- Mode `?mode=freeroam`: jelajah bebas, tetap dicatat, tetap diakhiri kuesioner.
- Pertanyaan pasca-tugas dan kuesioner akhir jadi lembar kiri selebar 50% layar; prototipe
  tetap terlihat (dibekukan) di kanan.
- Panel kiri-bawah tidak pernah lagi hilang tanpa aksi peserta.

**Non-goals**

- Tidak mengubah gerbang token, tunnel, `/admin`, atau jalur akses publik.
- Tidak mengubah rumus `computeSummary` (success rate, efficiency, satisfaction) selain
  memasukkan/mengeluarkan baris jelajah bebas (lihat §7).
- Tidak menambah dependency npm, tidak menambah bundler, tidak menyentuh berkas prototipe pengguna.
- Tidak meniru visual Maze (warna/logo); yang ditiru hanya pola interaksinya.

**Anti-goals** (kalau terjadi, desain ini gagal)

- Pengukuran rusak: timer/kesalahan mulai berjalan sebelum peserta menekan "Mulai", atau
  jumlah langkah ikut menghitung klik pada kartu/lembar.
- Peserta bisa menutup lembar pertanyaan tanpa menjawab, sehingga data follow-up bolong.
- Kartu misi menutupi prototipe saat tugas berjalan (harus bisa dikecilkan).

## 3. Constraints

- Node ≥ 20 stdlib, vanilla HTML/CSS/JS, nol dependency npm.
- Jalan di WSL dan Windows langsung.
- `public/*.js` tidak boleh memuat literal `T1`–`T5` / `S1`–`S7` (`tests/check.mjs:100`).
- Teks peserta berbahasa Indonesia.
- Berkas yang tidak boleh disentuh worker: `.ai/*`, `docs/*`, `README.md`, `AGENTS.md`
  (diubah Planner setelah implementasi terbukti).

## 4. Pendekatan yang dipilih

Lima keputusan pemilik (dipilih dari opsi yang diajukan, semuanya opsi yang direkomendasikan):

| Topik | Pilihan |
|---|---|
| Kartu panduan | **Per tugas** — kartu misi muncul sebelum tiap tugas, bukan sekali di awal sesi |
| Bentuk saat dikecilkan | **Bilah "Tampilkan instruksi"** di kiri-bawah — dan hanya mengecil kalau peserta menekannya |
| Input teks | **Nilai contoh dari config** (`aturanInput[].nilaiContoh`), klik → langsung terisi |
| Freeroam | **Tautan `?mode=freeroam`**, tetap dicatat (klik/jalur), diakhiri tombol + kuesioner |
| Pertanyaan pasca-tugas | **Kiri 50%**, prototipe tetap tampak tapi dibekukan; kuesioner akhir ikut pola sama |

Alternatif yang ditolak: kartu sekali di awal sesi (peserta lupa tugas ke-3 dan tak ada tempat
membaca ulang); panel setengah kiri permanen (selalu menutupi 50% prototipe); freeroam lewat
flag server (satu server jadi tidak bisa dipakai sesi tugas di waktu yang sama); follow-up kiri
tapi prototipe tetap bisa diklik (klik tak sengaja mengotori data).

## 5. Lembar misi (menggantikan `#startPrompt` + tombol "Mulai Tugas" topbar)

- Pemicu: ada tugas berikutnya yang belum dimulai, dan pemilik belum menekan "Mulai".
  Setelah follow-up tugas sebelumnya ditutup, kartu tugas berikutnya otomatis tampil.
- Isi lembar, dari atas: progress bar tipis `n/m` · judul tugas · skenario · (`indikator` dan
  `batasan` kecil di bawahnya) · tombol **Mulai** di kanan-bawah lembar. Sisanya ruang kosong.
- Tampilan: **lembar kiri selebar 50% layar, penuh tinggi** — geometri yang sama dengan lembar
  pertanyaan (§8), bukan kartu di tengah. Prototipe menempati separuh kanan dan digelapkan
  selama lembar terbuka.
- **Timer dan pencatatan belum berjalan** selama kartu tampil: `mulai_tugas` tetap diisi di
  `startTask()`, sama seperti sekarang. Klik di kartu tidak dihitung langkah/kesalahan.
- Tombol "Mulai Tugas" **dihapus dari topbar**; "Tugas Berhasil", "Gagal", dan
  "Lanjut ke Kuesioner" tetap di topbar (kontrol saat tugas berjalan / setelah selesai).
- `masukLayarPenuh()` tetap dipanggil saat "Mulai" ditekan.
- Mode pemula: label tombol kartu tetap "Mulai"; label `Tugas Berhasil`/`Gagal` tetap
  "Sudah selesai"/"Lewati tugas" seperti sekarang.

## 6. Kartu instruksi + bilah sembunyi di kiri-bawah (menggantikan panel mengapung)

- **Tidak ada pengecilan otomatis.** Saat tugas berjalan, instruksi tetap terbuka di kiri-bawah
  (kartu mengapung: judul + skenario ber-fade bila panjang + baris tombol). Inilah perbaikan
  langsung untuk bug §1 butir 5: panel hanya mengecil kalau peserta sendiri menekan tombolnya.
- Tombol di kartu: **"Sembunyikan instruksi"**. Setelah ditekan, kartu mengecil jadi bilah kecil
  di kiri-bawah berisi "Tampilkan instruksi" (dan "Tugas n/m" sebagai label). Bilah ini selalu
  terlihat, jadi tak ada lagi keadaan "hilang dan harus dicari".
- Klik "Tampilkan instruksi" → kartu terbuka lagi.
- `config.tampilan.ciutkanInstruksi` dan `config.tampilan.posisiInstruksi` **pensiun**: dibaca
  tapi diabaikan (agar config lama tidak melempar), dan dihapus dari pertanyaan setup
  (AGENTS.md Q11) serta dari `config.json` contoh. Dasar pensiun: bug §1 butir 5 lahir dari
  kunci ini, dan posisi panel sekarang tetap (kiri-bawah).
- Baris `#chips` (T1..Tn di topbar) tetap; di mode jelajah bebas disembunyikan.

## 7. Input teks tanpa pengetikan

- `aturanInput[]` boleh memuat `nilaiContoh` (string, opsional). `tools/build-map.mjs`
  memvalidasi tipenya dan meneruskannya ke `hotspot.input.nilaiContoh`.
- Klien (`public/app.js`, `renderInputs`) berhenti membuat `<input>`/`<textarea>` yang bisa
  difokus. Untuk setiap hotspot `tipe: "input"` dibuat elemen `<button>` transparan berukuran
  sama; `klik` → nilai contoh tampil di posisi itu (teks, bukan kotak input) dan langsung
  dicatat sebagai `{ nama, jenis, terisi: true, panjang, nilai }` pada tugas aktif.
- Nilai contoh: `nilaiContoh` bila ada; kalau tidak ada, teks baku `Contoh <nama kolom>`.
- Nilai tidak pernah ikut tersimpan untuk `jenis: "password"` — `inputDisimpan()` tetap penentu
  (hanya `terisi` + `panjang` yang dicatat).
- Klik ulang tidak menghitung ulang apa pun; klik di luar kolom tetap dihitung sebagai klik
  meleset seperti biasa.
- Karena kolom input tidak lagi fokusable, `jadwalkanCatatInput`/debounce 300 ms dihapus.
- Saat tugas baru dimulai, kolom kembali kosong (nilai disimpan per tugas, seperti sekarang).

## 8. Lembar kiri 50% untuk pertanyaan

- `#followUpModal` berubah dari modal tengah penuh jadi **lembar kiri**: `position: fixed`,
  `left: 0; top: 0; bottom: 0`, `width: max(360px, 50vw)`, scroll di dalam lembar, tombol
  "Lanjut" tetap di dasar isi. Tidak ada tombol tutup; wajib dijawab (perilaku sekarang).
  Lapisan gelap tetap menutupi seluruh viewport; sisi kanan menampilkan prototipe yang dibekukan.
- Langkah 3 (kuesioner akhir, 7 pernyataan) memakai lembar yang sama, sehingga `[data-step="2"]`
  (prototipe) **tetap terlihat** saat `[data-step="3"]` aktif. Karena itu `showStep` berubah:
  pada langkah 3, bagian testing tetap ditampilkan dan `is-running`/`is-locked` tetap dipegang.
- Lembar kuesioner tetap berisi tabel Likert + komentar bebas + tombol "Kirim jawaban" seperti
  sekarang; langkah 4 (Selesai) tetap panel tengah biasa.

## 9. Mode jelajah bebas (`?mode=freeroam`)

- `modeSesiSah()` menerima `freeroam` di samping `pemula`/`expert`. Prioritas tetap
  `?mode=` → `config.modeSesi` → `expert`. `config.modeSesi: "freeroam"` juga sah.
- Alur: identitas → kartu pembuka (judul "Jelajah bebas", teks dari config `aplikasi` +
  satu paragraf arahan, tombol **Mulai menjelajah** di bawah) → prototipe terbuka penuh, tanpa
  tugas, tanpa kelurusan `start`/`goal` → tombol "Selesai menjelajah" (di topbar, menggantikan
  "Tugas Berhasil"/"Gagal") → lembar kuesioner + langkah Selesai.
- Pencatatan: seluruh klik masuk satu rekaman `{ id: "BEBAS", role: "-", status: "Bebas" }`
  dengan `jalur`, `kesalahan_hambatan`, `jumlah_*`, `waktu_detik` berisi total durasi, dan
  `kriteria_sukses: null`; frame awal = frame pertama peta. `session.mode_sesi = "freeroam"`.
- Topbar di freeroam: chips progres, `#btnMulai`, `#btnBerhasil`, `#btnGagal`,
  `#btnLanjutKuesioner`, dan panel dock disembunyikan. Timer dan "Sorot area klik" tetap.
- `/api/summary` + CSV: baris `BEBAS` **muncul** (CSV sudah iterasi `session.tugas`;
  `computeSummary` diperluas satu baris: daftar id = id dari config ∪ id yang benar-benar ada
  di rekaman), tetapi tabel Keberhasilan/Efisiensi hanya memuat id tugas dari config — status
  `Bebas` tidak pernah dihitung sebagai berhasil/gagal. Kuesioner revolusi tetap dihitung
  seperti biasa.
- Non-goal: freeroam tidak masuk jalur publik khusus; token per slot tetap dipakai apa adanya.

## 10. Dampak berkas

| Berkas | Perubahan |
|---|---|
| `public/index.html` | hapus `#startPrompt` + tombol `#btnMulai` topbar; tambah `#kartuMisi`, `#dockPil`; tombol "Selesai menjelajah"; teks kartu pembuka |
| `public/app.js` | `renderKartuMisi()`, buka/tutup kartu & dock, lembar kiri untuk follow-up + langkah 3, jalur freeroam, input klik-isi (hapus jalur ketik) |
| `public/style.css` | gaya kartu misi, pil dock, lembar kiri 50%, hapus gaya `#instruksi` mengapung |
| `public/logic.js` | `modeSesiSah` menerima `freeroam`; `computeSummary` menggabungkan id config ∪ id rekaman |
| `tools/build-map.mjs` | validasi + teruskan `nilaiContoh` (hanya bila ada — bentuk `input` tanpa `nilaiContoh` tidak berubah, `tests/check-map.mjs:104` tetap hijau) |
| `server.mjs` | `contextFrom` tetap; tidak ada perubahan wajib (CSV sudah generik) |
| `config.json`, `demo/config.json`, `tests/fixtures/config.json` | buang kunci `tampilan` seluruhnya; tambah contoh `nilaiContoh` |
| `tests/check.mjs` | lihat §15 — tujuh asersi teks-sumber diganti, bukan dihapus diam-diam |
| `AGENTS.md` | Q11 disederhanakan (kunci `tampilan` pensiun), Q12 menyebut `nilaiContoh`, Q4/Q13 tak berubah |
| `README.md`, `docs/PANDUAN-SESI.md`, `docs/PANDUAN-SETUP.md` | deskripsi alur baru + `?mode=freeroam` |
| `docs/specs/2026-12-10-fig-usability-testing-design.md` | §5 mode sesi + §10.1 bentuk peta menyebut `nilaiContoh` |

## 11. Kriteria & tes yang mengunci kontrak

- `server.mjs` dan `public/logic.js` tetap bebas DOM; seluruh logika baru yang bisa diuji tanpa
  peramban ditaruh di `logic.js`.
- Tes baru wajib: (a) `nilaiContoh` sampai ke `hotspot.input`; (b) `modeSesiSah("freeroam")`;
  (c) `computeSummary` menampilkan baris `BEBAS` tanpa mengubah success rate tugas config;
  (d) tidak ada lagi literal `Mulai Tugas` di topbar; (e) `showStep(3)` tetap menampilkan
  bagian testing.
- Verifikasi peramban (Brave headless, tab terisolasi) sebelum merge: kartu muncul per tugas,
  pil bisa dibuka-tutup, klik kolom teks mengisi contoh + tercatat, lembar follow-up tidak
  menutup prototipe, freeroam selesai sampai kuesioner, dan **0 error console**.

## 12. Rekonstruksi saat muat ulang (menggantikan `#startPrompt`)

`#startPrompt` dihapus, jadi keadaan "belum mulai" harus dipulihkan oleh kode, bukan oleh
lapisan statis. Aturan `showStep(step)` yang baru:

| Diatur | Langkah 1 | Langkah 2 | Langkah 3 | Langkah 4 |
|---|---|---|---|---|
| `hidden` per `[data-step]` | hanya 1 | hanya 2 | **2 dan 3** | hanya 4 |
| `#app.testing` | tidak | ya | **ya** | tidak |
| `body.tugas-aktif` | tidak | ya | **ya** | tidak |
| `body.is-running` | tidak | sesuai `is-locked` | **ya** (dipegang dari langkah 2) | tidak |
| `#stage.is-locked` | — | dipegang apa adanya | **ya** | — |

`app.testing` wajib ya di langkah 3, kalau tidak `updateScale()` keluar lebih awal dan
prototipe di sisi kanan lembar tidak terskala.

Saat `init()` memulihkan langkah 2 (`session.ui.step`), tiga cabang:

1. `session.ui.tugasAktif` ada → lanjutkan tugas itu: **tanpa keluar**, panggil `renderTask()`,
   stage terbuka, pil dock tampil. (Perilaku hari ini, dipertahankan.)
2. Tidak ada tugas aktif dan masih ada tugas tersisa → **kartu misi terbuka** untuk tugas
   berikutnya. Tanpa ini, peserta yang memuat ulang akan melihat stage gelap tanpa satu pun
   tombol karena `#startPrompt` sudah tidak ada.
3. Tidak ada tugas tersisa → kartu versi "Semua tugas selesai" + tombol "Lanjut ke Kuesioner".

`pulihkanFollowUp()` jalan setelahnya seperti sekarang; bila ia membuka lembar follow-up, kartu
tetap ada di bawahnya dan tidak perlu ditutup manual.

Saat `init()` memulihkan langkah 3: stage ditampilkan (tabel di atas), `is-locked` true, lembar
kuesioner terbuka, jawaban lama terisi dari `session.kuesioner`.

## 13. Siklus hidup mode jelajah bebas

- Rekaman hidup dibuat di `session.ui.tugasAktif` saat **"Mulai menjelajah"** ditekan —
  bentuknya sama seperti tugas biasa: `{ id: "BEBAS", role: "-", mulai_tugas, jalur: [frame
  pertama], jumlah_langkah, jumlah_kesalahan, jumlah_navigasi_buntu, jumlah_klik_tanpa_data,
  kesalahan_hambatan: [], input: [] }`. Belum ditulis ke `session.tugas`.
- Kanvas `#frameId` mulai dari `map.frames[0].id`, bukan dari `map.tasks[0].start`.
- Muat ulang saat menjelajah → cabang (1) §12, berlaku sama: timer dan jalur lanjut, bukan
  mulai dari nol, karena `mulai_tugas` ikut tersimpan di `localStorage`.
- **"Selesai menjelajah"** menulis satu rekaman ke `session.tugas` dengan `status: "Bebas"`,
  `selesai_via: "manual"`, `waktu_detik` = total durasi, `kriteria_sukses: null`,
  `jalur_diharapkan: null`, `jalur_cocok: null`. Lalu **langsung membuka lembar kuesioner** —
  freeroam tidak memakai pertanyaan lanjutan per tugas.
- `map.tasks` boleh kosong **hanya** di mode freeroam. Validasi di `init()` berubah dari
  `!map.tasks.length` menjadi: `frames` harus ada isinya; `tasks` boleh kosong bila mode aktif
  `freeroam`, selain itu minimal satu. Urutannya aman karena `config` dan `map` sudah diambil
  sebelum validasi.
- Teks kartu pembuka: judul "Jelajah bebas", isi = `config.deskripsi` + satu kalimat baku
  "Jelajahi prototipe tanpa tugas. Klik apa saja." + tombol "Mulai menjelajah". **Tidak ada
  kunci config baru.**
- `terapkanMode()` tidak lagi menyentuh `session.tampilan` (kunci itu pensiun).

## 14. Aksesibilitas kartu misi, lembar kiri, dan kolom auto-isi

- **Lembar misi** (sebelum tugas mulai) dan **lembar pertanyaan** (`§8`) adalah dialog:
  `role="dialog"` + `aria-modal="true"` + `aria-labelledby` menunjuk judulnya. Modalitas dijaga
  dengan `inert` pada konten di belakangnya: lembar misi → `#stage` **dan** `.topbar`;
  lembar pertanyaan → `#stage` saja (topbar tetap bisa dipakai untuk "Lanjut ke Kuesioner").
- **Kartu instruksi saat tugas berjalan bukan dialog**: tidak ada `aria-modal`, tidak ada
  `inert`, tidak ada focus trap — ia hanya panel mengapung yang bisa dibaca kapan saja.
- Fokus dipindah ke tombol "Mulai" saat lembar misi terbuka, ke radio pertama saat lembar
  pertanyaan terbuka, dan dikembalikan ke pemicunya saat ditutup (`#btnLanjutKuesioner` atau
  tombol "Tampilkan instruksi"). `Esc` tidak menutup lembar misi (harus lewat tombol Mulai);
  `Esc` menyembunyikan kartu instruksi, sama seperti menekan "Sembunyikan instruksi".
- Kolom auto-isi jadi `<button type="button" class="hotspot-input">` dengan `aria-label`
  `Isi kolom <nama>`. Setelah diklik labelnya jadi `<nama>: <nilai> (terisi)`, tombol tetap
  bisa diklik (klik ulang tidak menambah apa pun), dan perubahan diumumkan sekali lewat
  `<p id="srStatus" role="status" class="sr-only">` supaya pembaca layar tidak diam.
- Semua teks baru tetap berbahasa Indonesia.

## 15. Kontrak tes teks-sumber: diganti, bukan dihapus

`tests/check.mjs` memeriksa sumber sebagai teks. Tujuh asersi akan pecah; gantinya:

| Baris | Asersi lama | Menjadi |
|---|---|---|
| 106 | `id="instruksi"` | `id="kartuMisi"` |
| 107 | `id="btnInstruksi"` | `id="dockPil"` |
| 112 | `instruksiTerbuka = config.tampilan?.ciutkanInstruksi !== true` | `assert.doesNotMatch(appSource, /instruksiTerbuka\s*=\s*config\./)` — mengunci bug #6: panel tidak boleh lagi ditutup oleh config |
| 113 | `tersimpan.nilai` | tetap: jalur pemulihan nilai dari rekaman masih ada |
| 114 | `cssSource #instruksi … position: fixed` | `cssSource #kartuMisi … position: fixed` **dan** `#dockPil … position: fixed` |
| 157 | `config.json` wajib punya kunci `"tampilan"` | daftar wajib jadi `["modeSesi","aturanInput","followUp"]` (kunci `tampilan` pensiun) |
| 170 | `AGENTS.md` cocok `/posisi panel/i` | `/nilai contoh/i` (Q12), `kolom input` dan `mode sesi default` tetap |

Yang **tidak** boleh hilang: `id="skenario"` dan `id="inputLayer"` (dipakai CSS + asersi lain),
`id="followUpModal"` + `role="dialog"`, larangan literal `T1`–`T5`/`S1`–`S7` di
`index.html`/`app.js`/`style.css`, dan larangan `/api/submit`.

Tes baru: `check-map.mjs` — `nilaiContoh` sampai ke `hotspot.input`; bentuk `input` tanpa
`nilaiContoh` tetap `{ nama, jenis }` (agar `check-map.mjs:104` tidak berubah). `check.mjs` —
`modeSesiSah("freeroam")`, `computeSummary` memunculkan baris `BEBAS` tanpa mengubah success
rate tugas config, dan `showStep(3)` ditulis agar langkah 2 tetap tampil.

## 16. Referensi Maze yang diamati langsung

Diambil 2026-12-11 dari `https://t.maze.co/621792004` memakai Playwright MCP (Chromium Linux,
profil terisolasi). Tangkapan layar ada di `.playwright-mcp/` (tidak di-commit).

| Berkas | Yang terlihat |
|---|---|
| `maze.png` | Layar sambutan: panel kiri 50% penuh tinggi, judul + paragraf, tombol "Get started" di kanan-bawah panel, separuh kanan abu-abu |
| `maze-task.png` | Lembar misi: progress bar tipis di puncak panel, judul tugas, skenario, ruang kosong, tombol "Start task" di kanan-bawah panel |
| `maze-running.png` | Saat tugas berjalan: **tidak ada pengecilan**; kartu mengapung di kiri-bawah berisi judul + skenario ber-fade + bilah tombol "Sembunyikan instruksi" / "Batalkan tugas" |
| `maze-hidden.png` | Setelah disembunyikan: bilah kecil kiri-bawah berisi "Tampilkan instruksi" / "Batalkan tugas" |

Tiga hal yang mengubah desain ini setelah melihat langsung:

1. Geometri panduan = **lembar kiri 50%**, bukan kartu tengah (§5 diperbaiki).
2. Maze **tidak** mengecilkan instruksi saat tugas mulai; ia menyisakan kartu terbuka dan
   menyediakan tombol sembunyikan. Jadi bug #6 diperbaiki dengan *tidak menutup sama sekali*,
   bukan dengan menggantinya jadi pil otomatis (§6 diperbaiki).
3. Tombol aksi ada di **kanan-bawah** lembar, bukan di tengah bawah.

Yang tidak bisa diamati: layar pertanyaan pasca-tugas — prototipe Figma di dalam tautan tidak
pernah selesai dimuat di peramban headless (bar progres berhenti), jadi tugas tak bisa
diselesaikan. Pola lembar kiri 50% sudah cukup jelas dari dua layar di atas.

## 17. Yang diserahkan ke pelaksana

- Ukuran persis pil, jarak, dan tipografi — bebas, asal konsisten dengan `style.css` sekarang.
- Apakah kartu misi bisa ditutup dengan `Esc` (saran: **tidak**, harus lewat tombol Mulai/Tutup).
- Teks baku nilai contoh (`Contoh <nama kolom>`) boleh diperhalus.
- Nama kelas CSS baru.
