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