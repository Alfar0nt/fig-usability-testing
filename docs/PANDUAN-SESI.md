# Panduan Menjalankan Sesi (5 partisipan, laptop masing-masing)

Ditulis untuk penguji. Fokus: sesi berjalan tanpa gangguan teknis, dan data yang masuk bisa dipakai.

## 1. Sebelum sesi pertama

```sh
node server.mjs
```

Terminal akan mencetak alamat, mis. `Harness siap di http://0.0.0.0:8080`. Cek dari laptop
partisipan: `http://<ip-lan>:8080/`. Kalau tidak bisa dibuka, server belum jalan, port tertutup,
atau laptop tidak di Wi-Fi yang sama. Peserta yang tidak bisa berada di jaringan itu memakai
jalur publik — lihat §7.

Buka juga `http://<ip-lan>:8080/admin` di laptopmu untuk memantau data masuk. Halaman itu juga
mencetak tautan berbagi: `?mode=pemula` (chrome uji disembunyikan, pengukuran tetap penuh),
`?mode=expert` (timer dan sorot tampil), dan `?mode=freeroam` (**jelajah bebas** — tanpa tugas dan
tanpa timer, durasi tetap direkam). Pilihan mode tercatat di kolom `Mode_sesi` CSV. Tanpa `?mode=`
dan tanpa `config.modeSesi`, mode yang dipakai adalah **`expert`**. Di jalur publik (`--public`)
terminal mencetak **dua** tautan per slot — pemula dan jelajah bebas, token sama.

> Jalankan **satu sesi uji-coba** (`P0`) lebih dulu, lalu hapus/arsipkan hasilnya
> (`data/results.json`) sebelum 5 sesi nyata. Lebih baik menemukan masalah teknis di `P0`
> daripada di `P3`.

## 2. Per partisipan (checklist)

1. **Bagikan kode** — satu kode per orang (`P1`–`P5`). Kalau satu kode dipakai dua orang, sesi
   kedua tercatat sebagai `percobaan 2` dan bisa mengacaukan rekap.
2. **Layar penuh** — tidak perlu diminta manual: harness masuk layar penuh saat partisipan
   menekan `Mulai`. Kalau browser memblokirnya (mis. kebijakan perusahaan), tekan `F11`
   sendiri. Ini bukan formalitas: pada laptop 1366×768, layar penuh menaikkan skala prototipe
   dari ~0,65 ke ~0,72–0,74, dan makin besar skala makin akurat klik yang terukur. Harness
   menampilkan peringatan bila skala < 0,72.
3. **Pastikan zoom browser 100%** (`Ctrl+0`).
4. Biarkan partisipan mengisi Langkah 1 sendiri (kode, karakteristik, pengalaman). Panel
   **Perangkat terdeteksi** (± browser, OS, ukuran layar) terisi otomatis dan tetap bisa
   dikoreksi; nilainya ikut tersimpan di `data/results.json` (`perangkat`).
5. Saat Langkah 2, **jangan tunjuk** area yang bisa diklik. Itu yang sedang diukur. Kalau
   partisipan macet, catat waktunya dulu, baru bantu setelah ±60 detik.
6. Catat di buku: kode, ID tugas, apa yang membingungkan, kapan terjadi. Format bebas, yang
   penting ada `P?` + `T?` + jam.
7. Setelah Langkah 4, tekan `Mulai sesi baru` untuk partisipan berikutnya.
8. **Pilot / eksplorasi?** Pakai `?mode=freeroam`: peserta menjelajah prototipe tanpa tugas dan
   tanpa timer (durasi tetap direkam, baris `BEBAS` di CSV). Cocok sebelum tugas sungguhan untuk
   memanaskan peserta; jangan campur dengan skor tugas saat menghitung efektivitas.

## 3. Yang direkam otomatis vs manual

Otomatis (masuk `data/results.json`): waktu per tugas, jumlah langkah, jumlah kesalahan +
koordinat klik yang meleset, `jarak_hotspot_px`, `kategori_klik`, jumlah `navigasi-buntu`, jumlah
`klik_tanpa_data`, jalur layar, status (`Berhasil`/`Gagal`), `selesai_via`, jawaban kuesioner
(Likert atau SUS), komentar, **nilai kolom input** (`input[]`: nama, jenis, terisi, panjang,
nilai), **jawaban pertanyaan lanjutan** (`follow_up`), mode sesi (`mode_sesi`), penanda
`jalur_cocok`, dan **daftar klik per tugas** (`klik[]`: `frame`, `x`, `y`, `jenis`, `t` ms
relatif awal tugas, `target` frame hotspot; dibatasi 1500 klik per tugas dengan penanda
`klik_dipotong`).

Nilai kolom bertipe `password` **tidak pernah** disimpan (selalu `nilai: null` dan tidak muncul
di CSV) — pastikan kolom sandi di prototipe memang didaftarkan sebagai `jenis: "password"` di
`config.aturanInput`, kalau tidak nilainya ikut terekam.

Tidak otomatis: alasan kebingungan, kalimat partisipan, ekspresi. Itu dari bukumu. Tanpa catatan
manual, `/admin` hanya memberi angka tanpa sebab — dan bagian naratif laporan akan tipis.

Ringkasan (`/admin`, `data/summary.json`, `data/laporan.md`) memakai **percobaan terakhir** per
kode partisipan; `/admin.csv` memuat **semua** percobaan. Jadi kalau satu kode dipakai dua orang,
CSV punya dua baris per tugas sementara ringkasan `/admin` hanya menghitung yang terakhir — beri satu
kode per orang supaya keduanya cocok.

## 4. Tiga hal yang mudah disalahpahami

**Tombol `Sorot area klik`** — default mati (disembunyikan total di mode `pemula`). Kalau
partisipan menyalakannya, langkah dan
kesalahan sesudahnya menjadi lebih mudah (area klik tersorot), sehingga angkanya tidak sebanding
dengan peserta lain. Pemakaiannya tercatat di `data/results.json` (`bantuan.sorotKlik` dan
`bantuan.sorotKlikKali`), jadi saat analisis pisahkan mereka.

**Kategori `area-tak-berfungsi`** — klik yang meleset lebih dari 50 unit frame dari hotspot
terdekat. Sebagian besar biasanya berasal dari **elemen prototipe yang belum diberi interaksi**,
bukan dari kebingungan partisipan. Sebutkan ini sekali saat menulis analisis supaya angka
kesalahan tidak ditafsirkan berlebihan.

**`navigasi-buntu` dan `klik_tanpa_data`** — sengaja **tidak** dihitung sebagai kesalahan
pengguna. Keduanya punya penghitung sendiri, karena penyebabnya di sisi prototipe (hotspot
menuju jalan buntu, atau layar tanpa hotspot sama sekali).

## 5. Setelah semua sesi

1. `http://<ip-lan>:8080/admin` → cek 5 kode muncul, tiap tab terisi.
2. Tinjau dashboard: tab **Ringkasan** (angka + skor SUS + narasi DRAFT), **Per Tugas**
   (heatmap klik per frame, first-click, rage-click, tabel respons), **Per Partisipan** (detail
   per peserta). Filter mode/status dan kotak cari membantu memisahkan sesi pilot `BEBAS` dari
   tugas sungguhan.
3. Pilih subset di panel **Pilih untuk laporan** (default semua), lalu **Unduh PDF** → pilih
   **Save as PDF** dan **matikan Headers and footers** di dialog cetak. Nama berkas otomatis
   `Laporan-Usability-<aplikasi>-<tanggal>`. PDF berisi watermark logo, tautan GitHub, footer
   `with ♥ Dhiar Harianto`, disklaimer DRAFT, tabel metrik klik, skor SUS (bila aktif), dan
   pratinjau heatmap klik sebagai gambar.
4. Tekan `CSV penuh` / `/admin.csv` → simpan sebagai arsip mentah (memuat **semua** percobaan).
5. Salin `data/results.json` ke tempat aman sebelum server dijalankan ulang untuk keperluan lain.
6. Baru olah narasi. Semua bagian naratif di `/admin` dan `data/laporan.md` berlabel **DRAFT** —
   wajib kamu edit sebelum masuk laporan.

### Cara membaca metrik Maze-style

- **Heatmap klik** (tab Per Tugas): pilih chip frame untuk melihat sebaran klik partisipan
  terpilih di frame itu; angka di bawah kanvas memuat `n` klik dan rinciannya (hotspot, buntu,
  meleset, input, tutup-overlay). Titik menumpuk di satu area = kandidat elemen membingungkan.
  Seleksi partisipan kosong sengaja menampilkan "Pilih minimal satu partisipan" (bukan semua).
- **First-click benar** = persentase tugas yang klik pertamanya mengenai hotspot benar (hotspot
  yang menuju goal pada jalur terpendek); **rata** = rata-rata jeda dari mulai tugas ke klik
  pertama. Rekaman lama tanpa `target` dianggap benar bila jenisnya hotspot.
- **Rage-click** = jumlah klaster ≥ 3 klik dalam 1 detik pada radius ≤ 40 px frame (dihitung
  per partisipan, tidak digabung antarpartisipan). Angka tinggi menandakan frustrasi.
- **Skor SUS** (tab Ringkasan): aktif bila `config.kuesioner.jenis` = `"sus"` (10 item, skala
  1–5; template `templates/kuisioner-sus.json`). Item ganjil positif, genap negatif; skor
  0–100 per partisipan lalu dirata-rata; grade A ≥ 80,3 · B ≥ 68 · C ≥ 51 · D ≥ 38 · F.
  Kuesioner `baku-7` tetap jalan dan menampilkan "Skor SUS belum aktif".
- Batas: PDF memuat heatmap sebagai pratinjau gambar; verifikasi tata letak halaman cetak di
  dialog print sebelum dibagikan.

## 6. Kalau ada yang aneh

| Gejala | Cek |
|---|---|
| Halaman tidak terbuka | server jalan? laptop di Wi-Fi sama? `curl http://127.0.0.1:8080/` dari mesin server |
| Peserta di laptop lain tidak bisa membuka, localhost bisa | firewall: `scripts/allow-port.ps1 -Port 8080` dari PowerShell |
| Layar prototipe kekecilan | tunggu layar penuh otomatis; kalau tidak masuk, `F11`; pastikan zoom 100% |
| Klik tidak bereaksi | pastikan `Mulai` sudah ditekan (frame gelap = terkunci) |
| Angka waktu 0,0/0,1 s | hanya terjadi kalau tugas diselesaikan skrip uji, bukan manusia |
| Data tidak muncul di `/admin` | submit gagal? lihat pesan merah di Langkah 3, cek terminal server |
| Gambar frame kosong | `node tools/export-frames.mjs --map public/prototype-map.json` |
| Tautan tunnel "tidak dapat dijangkau" / DNS probe saat dibuka | tunggu 10–15 detik setelah server mencetak URL, lalu muat ulang; record DNS tunnel baru matang |
| "Tautan ini tidak lengkap atau sudah tidak berlaku" | tautan dibuka tanpa token, atau server sudah di-restart (token dibuat baru) — kirim ulang tautan yang baru |
| `/admin` membalas 401 | buka lewat tautan penguji `?t=<token-penguji>` yang dicetak server, bukan `/admin` polos |

## 7. Varian: peserta terlepas (akses publik)

Dipakai bila peserta mengerjakan sendiri dari internet tanpa kamu dampingi.

1. **Satu tautan per orang.** `node server.mjs --public` mencetak `P1`..`P5`, masing-masing
   dengan tokennya sendiri. Kirim satu tautan ke satu orang, lewat kanal pribadi. Jangan menaruh
   kelima tautan di satu grup: token itu setara identitas peserta.
2. **Kode terkunci.** Peserta tidak mengetik kode; kolomnya terisi dari tautannya. Karakteristik
   dan pengalaman tetap mereka isi sendiri.
3. **Pakai `?mode=pemula`.** Timer, chip progres, dan tombol sorot disembunyikan; pengukuran
   tetap penuh. Untuk pilot/eksplorasi tanpa tugas, kirim tautan `?mode=freeroam` (slot sama,
   token sama; timer disembunyikan, durasi tetap direkam sebagai baris `BEBAS`).
4. **Think-aloud tidak jalan tanpa penguji.** Gantinya: minta peserta menulis alasan di kolom
   komentar dan di pertanyaan lanjutan, atau tetap dampingi lewat video call.
5. **Jangan tutup laptop, jangan restart server.** Kalau server dijalankan ulang, URL *dan* token
   dibuat baru — semua tautan yang sudah dikirim tidak berlaku lagi. Kalau itu terjadi, kirim
   ulang tautan yang baru. Setelah URL tercetak, tunggu 10–15 detik sebelum membuka tautan
   pertama: record DNS tunnel baru matang, jadi percobaan pertama bisa gagal lalu berhasil saat
   dimuat ulang.
6. **Satu tautan, satu orang.** Kalau dua orang memakai tautan yang sama, keduanya tercatat
   sebagai slot itu dan yang kedua masuk sebagai `percobaan 2`. Rekap jadi kabur.

Waktu tempuh antar peserta tidak bisa dibandingkan seolah kondisinya sama: mereka mengerjakan
kapan saja, di perangkat masing-masing. Catat di laporan bahwa sesi berlangsung tanpa pengawasan,
dan pisahkan dari sesi terpandu bila kamu mencampur keduanya.
