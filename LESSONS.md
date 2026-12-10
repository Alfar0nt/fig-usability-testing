# LESSONS — fig-usability-testing

Orkestrasi, jebakan WSL/Windows, dan kesalahan yang tidak boleh terulang.

## 1. Rencana paralel: artefak lintas-worktree = deadlock

**Gejala.** Plan v1 menyuruh tes Worker A memakai `demo/` (milik Worker B) dan tes Worker B
mengimpor `public/logic.js` (milik Worker A). Di worktree terpisah keduanya tidak ada, jadi
tes gagal karena `ENOENT`, bukan karena kode; worker lalu "memperbaiki" dengan membuat
artefak worker lain — persis yang menyebabkan konflik merge.

**Penyebab.** Aturan kepemilikan berkas ditulis untuk *berkas yang diubah*, tetapi tidak untuk
*berkas yang dibaca saat tes*.

**Aturan pencegah.** Setiap worktree wajib lulus tesnya sendiri. Bila tes butuh artefak worker
lain: (a) ganti dengan fixture milik sendiri, atau (b) pindahkan tes itu ke fase integrasi
Planner. Tulis di Global Constraints plan, bukan hanya di kepala.

## 1b. `git archive` tidak membawa direktori kosong

**Gejala.** Uji kering (`P7`) di salinan bersih gagal di `export-frames` karena
`public/frames/` tidak ada — direktori kosong tidak ikut terarsip, dan `.gitkeep` belum
di-commit saat itu.

**Aturan pencegah.** Setiap direktori keluaran yang dibuat pengguna (`public/frames/`,
`tools/raw/`) wajib berisi `.gitkeep` yang di-commit. Pesan galat `export-frames` sudah
menyebut berkas yang hilang, jadi cukup ditambah `.gitkeep`.

## 2. Kontrak nama harus dipaku di plan, bukan di spec saja

**Gejala.** Spec menulis `jarak_hotspot_px`, plan menulis `jarak`; tes memakai `/api/state`,
klien memanggil `/api/submit`.

**Pencegah.** Satu tabel "Kontrak Nama Final" di plan yang menyebut field, endpoint, dan nama
fungsi persis, dan dinyatakan mengikat semua task.

## 3. Hardcode daftar tugas membatalkan "generik"

**Gejala.** `computeSummary` hanya mengulang `T1..T5` dan `S1..S7`, jadi proyek dengan 6 tugas
atau kode kuesioner berbeda kehilangan data tanpa error.

**Pencegah.** Daftar tugas/pernyataan selalu diturunkan dari config; tes wajib memakai id di
luar pola umum (mis. `K1`, `Q1`) supaya hardcode langsung gagal.
## 4. Selektor CSS ke subtree yang bukan turunan = mati diam-diam

**Gejala.** Aturan `#app:not(.testing) .topbar-line1 #timer { display: none }` tidak pernah
aktif. Struktur `public/index.html` adalah `<body><header class="topbar">…</header><main id="app">…`
— `.topbar` **saudara** `#app`, bukan turunannya, jadi selektor turunannya tidak cocok dan tidak
ada galat apa pun.

**Pencegah.** Sebelum menulis selektor keturunan, cek dulu induk sebenarnya di HTML. Kalau
elemennya saudara, pakai `body:not(:has(#app.testing))` atau toggle kelas di `body`. Buktikan
dengan pengukuran (`offsetParent === null`, lebar 0), bukan dengan membaca CSS-nya.

## 5. `color: inherit` pada `button` + topbar gelap = teks tak terlihat

**Gejala.** `button { background: white; color: inherit; }` mewarisi `color: white` dari
`.topbar`. Tombol `Tugas Berhasil`, `Gagal`, dan `Sorot area klik` muncul sebagai kotak putih
kosong. Tidak ada metrik angka yang menangkapnya — hanya terlihat di screenshot.

**Pencegah.** Selalu beri warna teks eksplisit untuk tombol di dalam area berlatar gelap
(`.topbar button:not(.primary) { color: #14233b }`). Dan wajib **melihat** screenshot, bukan
hanya membaca angka hasil `measure`.

## 6. `winget` di Windows + `PATH` WSL yang basi = "sudah terpasang tapi `command not found`"

Gejala (2026-12-11): `winget install --id Cloudflare.cloudflared` melaporkan
`Successfully installed`, lalu di WSL `cloudflared` → `command not found`, dan
`find .../WinGet -iname "cloudflared*"` kosong.

Penyebab dua lapis:

1. `winget` memasang paket itu ke **`C:\Program Files (x86)\cloudflared\cloudflared.exe`**, bukan
   ke `WinGet\Links`. Jadi mencari di `WinGet` menyesatkan.
2. Shell WSL sudah berjalan sebelum instalasi; `PATH` yang diwarisi dari Windows tidak diperbarui
   sampai shell baru.

Aturan pencegahan:

- Untuk biner Windows yang dipanggil dari WSL, jangan hanya mengandalkan `PATH`. Uji path absolut
  `/mnt/c/Program Files (x86)/cloudflared/cloudflared.exe` lebih dulu sebelum menyimpulkan "tidak
  terpasang".
- Kode yang butuh biner eksternal lintas-WSL/Windows wajib punya **daftar kandidat** (env →
  `PATH` → `PATH .exe` → path Program Files → WinGet Links), bukan satu nama.
- Satu-satunya tempat path `/mnt/*` boleh muncul di repo adalah daftar kandidat itu; jangan
  menyamarkannya dengan penggabungan string agar grep tetap jujur.
- `LS_COLORS`/`PATH` yang di-cache di sesi panjang: setelah memasang paket Windows, buka shell
  baru atau panggil path absolut.

## 7. Respons HTTP yang mendarat **setelah** navigasi berikutnya = temuan palsu

Gejala (2026-12-11): smoke test tunnel melaporkan "jalur peserta punya 2 respons 401 + error
console". Dua kali berturut-turut. Padahal jalur peserta bersih — sesi selesai, `POST` 200.

Penyebab: listener `page.on("response")`/`page.on("console")` terikat ke **halaman**, bukan ke
dokumen. Kunjungan terakhir dalam skrip (`?t=salah`, atau kunjungan tanpa token) mengirim request
yang datang terlambat; karena penghitung tidak direset tepat setelah langkah yang diukur, respons
itu tercatat sebagai milik jalur peserta.

Aturan pencegahan:

- Ambil salinan penghitung **tepat setelah** langkah yang mau diukur (`const evidence = {...}`),
  lalu reset di baris berikutnya — jangan menunggu sampai akhir skrip.
- Beri jeda (`waitForTimeout`) sebelum berpindah dokumen, atau kosongkan storage/kolektor
  eksplisit saat pindah.
- Kalau satu angka terlihat mustahil (jalur sukses tapi ada 401), curigai atribusi dulu sebelum
  menuduh kode aplikasi. Buktikan dengan memisahkan blok pengukuran.
- Jangan membersihkan `localStorage` lewat kunjungan tanpa token di mode publik: kunjungan itu
  sendiri menghasilkan 401 dan mengotori pengukuran. Pakai `ctx.clearCookies()` +
  `ctx.addInitScript(() => { localStorage.clear(); sessionStorage.clear(); })`.

## 8. Satu worker untuk satu task-set: hemat, tapi review per-task hilang

Keputusan (2026-12-11, Fase 3): pemilik memilih **1 worker**, jadi satu implementer mengerjakan
T1–T5 berurutan alih-alih satu subagent per task seperti default skill. Konsekuensi yang harus
diakui:

- Satu review untuk 6 commit, bukan enam review kecil. Temuan lintas-bagian (auth × cookie ×
  spawn tunnel) tetap ketemu karena reviewer membaca diff utuh — tapi cacat yang hanya terlihat
  dari *menjalankan* kode (mode publik tanpa token = layar rusak) tidak akan pernah muncul di
  review mana pun. Itu hanya ketemu karena Planner menjalankan smoke test sungguhan.
- Karena itu: **verifikasi jalur utama secara nyata, bukan hanya lewat suite.** Untuk Fase 3,
  satu-satunya bukti yang menemukan cacat Important adalah membuka URL tunnel sungguhan dengan
  peramban sungguhan.
- Tanpa worktree saat worker cuma satu. Pembersihan worktree di `/mnt/d` (proses masih memegang
  `cwd`) pernah memakan beberapa putaran; untuk pekerjaan berurutan, satu branch di checkout yang
  sama lebih murah. Worktree tetap wajib kalau ada dua worker atau lebih.
- Instruksi pemilik ("1 worker") mengikat di atas default skill. Catat sebagai ruling di ledger,
  beserta biayanya bila salah.
