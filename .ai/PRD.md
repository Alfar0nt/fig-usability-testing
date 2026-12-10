# PRD — fig-usability-testing

## Masalah
Mahasiswa IMK harus mengevaluasi satu antarmuka dengan usability testing (5 partisipan, 5 tugas,
3 dimensi), lalu mengisi dokumen `Pedoman Evaluasi Usability`. Membangun alat ukurnya
(menyadap klik, mencatat waktu/langkah/kesalahan, menjalankan kuesioner, merekap) mahal dan
selalu diulang dari nol per proyek.

## Solusi
Repo template: satu prompt → agen mewawancarai pengguna (aplikasi, sumber Figma/FigCraft, MCP,
jumlah partisipan, daftar tugas, kuesioner) → mengekspor frame + membangun peta hotspot →
menjalankan server LAN tempat 5 partisipan mengerjakan tugas secara terukur → hasil keluar
sebagai CSV, markdown, dan (bila MCP WordCraft ada) docx terisi.

## Pengguna
- Mahasiswa IMK yang mengevaluasi prototipe Figma atau FigCraft buatan sendiri.
- Pemakai harness: WSL Debian atau Windows langsung. Keduanya wajib didukung.

## Goals
1. Setup dipandu agen lewat satu prompt, tanpa langkah tersembunyi.
2. Alat ukur benar: effectiveness (task success rate), efficiency (waktu/langkah/hambatan),
   satisfaction (Likert 1–5).
3. Hasil bisa disalin ke `Pedoman Evaluasi Usability` dengan sedikit mungkin kerja tangan.
4. Angka tidak menyesatkan: klik ke elemen prototipe yang belum di-wire dipisahkan dari
   kesalahan pengguna.
5. Bisa dipakai ulang untuk proyek apa pun (bukan terikat satu file prototipe).
6. Partisipan bisa mengerjakan tugas dari internet lewat `--public`, tanpa VPS, dengan data tetap
   di laptop penguji.

## Non-Goals
- Bukan otomatisasi penuh tanpa agen.
- Bukan platform cloud/multi-user. Akses internet opsional adalah tunnel dari laptop penguji
  sendiri, bukan hosting.
- Tidak mengubah file prototipe pengguna.
- Tidak menggantikan penilaian manusia (narasi selalu DRAFT).

## Anti-Goals
- Setup gagal diam-diam lalu tetap menguji prototipe tanpa hotspot.
- Menambah dependency npm.
- Menulis ke dokumen kampus asli.
- Menyimpan data partisipan atau gambar proyek orang lain di repo.
- Membiarkan data partisipan terbaca dari tautan peserta yang beredar (mode publik wajib ber-token).

## Metrik berhasil
- Proyek tiruan bisa dijalankan dari prompt sampai sesi uji pertama tanpa bertanya ke penulis.
- `tests/check.mjs` + `tests/check-map.mjs` lulus; mode demo menyelesaikan T1–T5.
- Nol dependency npm; README bisa dipahami tanpa membaca kode.
