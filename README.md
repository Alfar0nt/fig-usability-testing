<!-- Improved compatibility of back to top link: See: https://github.com/othneildrew/Best-README-Template/pull/73 -->
<a id="readme-top"></a>

[![Issues][issues-shield]][issues-url]
[![MIT License][license-shield]][license-url]

<br />
<div align="center">
  <a href="https://github.com/Alfar0nt/fig-usability-testing">
    <img src="assets/readme/logo.svg" alt="Logo" width="80" height="80">
  </a>

<h3 align="center">fig-usability-testing</h3>

  <p align="center">
    Ubah prototipe Figma/FigCraft apa pun menjadi sesi usability testing yang terukur — effectiveness, efficiency, satisfaction — berapa pun jumlah partisipanmu (default 5) — lalu ekspor hasilnya ke bentuk siap lapor.
    <br />
    <a href="docs/PANDUAN-SETUP.md"><strong>Baca panduan setup »</strong></a>
    <br />
    <br />
    <a href="docs/PANDUAN-SESI.md">Panduan sesi</a>
    &middot;
    <a href="docs/specs/2026-12-10-fig-usability-testing-design.md">Spesifikasi</a>
    &middot;
    <a href="https://github.com/Alfar0nt/fig-usability-testing/issues/new">Laporkan bug</a>
  </p>
</div>

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Daftar isi</summary>
  <ol>
    <li><a href="#tentang-proyek">Tentang proyek</a></li>
    <li>
      <a href="#mulai">Mulai</a>
      <ul>
        <li><a href="#persyaratan">Persyaratan</a></li>
        <li><a href="#instalasi">Instalasi (otomatis lewat agen)</a></li>
      </ul>
    </li>
    <li><a href="#akses-publik-opsional">Akses publik (opsional)</a></li>
    <li><a href="#tangkapan-layar">Tangkapan layar</a></li>
    <li><a href="#dibangun-dengan">Dibangun dengan</a></li>
    <li><a href="#cara-pakai">Cara pakai</a></li>
    <li><a href="#yang-diukur">Yang diukur</a></li>
    <li><a href="#batasan">Batasan</a></li>
    <li><a href="#lisensi">Lisensi</a></li>
    <li><a href="#kontak">Kontak</a></li>
    <li><a href="#ucapan-terima-kasih">Ucapan terima kasih</a></li>
  </ol>
</details>

<!-- ABOUT THE PROJECT -->
## Tentang proyek

[![fig-usability-testing][product-screenshot]](assets/readme/02-tugas.png)

Proyek ini adalah **template repo**, bukan aplikasi siap pakai. Kamu memberi tahu agen
(OpenCode, Claude Code, Codex, Cursor, …) satu prompt pendek; agen mengkloning repo ini,
mewawancaraimu singkat — aplikasi apa, tautan Figma/FigCraft-nya, MCP sudah terpasang atau
belum, berapa partisipan, sudah punya daftar tugas atau belum — lalu menyiapkan harness yang
siap dibuka partisipan. Langkah lengkapnya ada di [Mulai](#mulai).

Yang kamu dapat setelah setup:

- Server Node tanpa dependency: partisipan membuka `http://<ip-lan>:8080/` dari laptopnya sendiri,
  atau `https://<acak>.trycloudflare.com/?t=<token>` bila kamu menjalankan mode publik — jumlah
  partisipan ikut `config.partisipan.jumlah` (default 5, jadi slot `P1`–`P5`).
- Wizard 4 langkah: identitas → tugas → kuesioner (Likert baku-7 atau **SUS** 10 item via
  `templates/kuisioner-sus.json`) → selesai.
- Pencatatan otomatis per tugas: waktu, jumlah langkah, jalur layar, status berhasil/gagal,
  setiap klik (koordinat, jenis, waktu relatif, target hotspot), metrik **first-click** dan
  **rage-click**, plus heatmap klik per frame.
- Halaman penguji `/admin` berupa dashboard interaktif: tab **Ringkasan** (termasuk skor **SUS**
  otomatis + grade A–F), **Per Tugas** (heatmap canvas per frame, first-click, rage-click),
  dan **Per Partisipan**, filter mode/status + pencarian, sort tabel, dan pemilihan subset
  partisipan × tugas. Export **PDF** (print-to-PDF) dari subset yang dipilih; sesi jelajah bebas
  (`BEBAS`) tampil terpisah dan tidak dicampur ke success rate.
- Ekspor CSV (`/admin.csv`), ringkasan JSON, dan laporan markdown berlabel `DRAFT`.
- Opsional: pengisian `templates/Pedoman-Evaluasi-Usability.docx` lewat MCP WordCraft.

Karena teks, tugas, peran, dan kuesioner semuanya dibaca dari `config.json`, template ini tidak
terikat pada satu aplikasi tertentu.

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

<!-- GETTING STARTED -->
## Mulai

### Persyaratan

* **Node.js ≥ 20** — sudah terpasang? Cek versinya:
  ```sh
  node -v
  ```
* Harness agen yang bisa menjalankan perintah shell (OpenCode, Claude Code, Codex, Cursor, …)
* Browser modern (Chrome/Brave/Firefox/Edge) di laptop partisipan, zoom 100%
* Peserta terhubung ke laptop server: lewat Wi-Fi/LAN yang sama, atau lewat internet bila kamu
  menjalankan [mode publik](#akses-publik-opsional)

Berjalan di **WSL maupun langsung di Windows**. Perintah shell-nya berbeda (`bash` vs
PowerShell), tetapi tidak ada perintah khusus Linux di dalam repo ini. Lihat tabel
[Windows vs WSL](docs/PANDUAN-SETUP.md#windows-vs-wsl).

### Instalasi

Kamu tidak perlu mengkloning atau menyunting JSON sendiri. Agen yang melakukannya.

**Langkah 1.** Buka harness agenmu (OpenCode, Claude Code, Codex, Cursor, …) di folder kerja
mana pun.

**Langkah 2.** Tempel prompt di bawah. Agen mengkloning repo, membaca
[`AGENTS.md`](AGENTS.md), lalu mewawancaraimu.

```text
Kloning https://github.com/Alfar0nt/fig-usability-testing.git ke folder baru,
buka folder itu, lalu baca AGENTS.md. Ikuti alur setup di AGENTS.md untuk
proyek saya: tanyakan satu per satu, jangan berasumsi — termasuk apakah peserta
akan mengerjakan dari internet atau cukup satu jaringan lokal. Setelah config.json,
public/frames/*.png, dan public/prototype-map.json siap, jalankan satu sesi
uji-coba P0 lalu tunjukkan hasilnya di /admin.
```

**Langkah 3.** Jawab pertanyaannya: aplikasi apa, tautan/nama halaman Figma atau FigCraft, MCP
sudah terpasang atau belum, berapa partisipan, sudah punya daftar tugas atau belum, dan apakah
peserta perlu akses dari internet atau cukup satu jaringan lokal. Semua jawaban menjadi
`config.json`; agen mengekspor `public/frames/*.png` dan membangun
`public/prototype-map.json`.

**Langkah 4.** Setelah agen selesai dan sesi `P0` bersih, jalankan servernya:

```sh
node server.mjs
```

Bila agenmu tidak diizinkan mengkloning sendiri, kloning dulu lalu tempel prompt yang sama
**tanpa baris pertama**:

```sh
git clone https://github.com/Alfar0nt/fig-usability-testing.git
cd fig-usability-testing
```

Tidak memakai agen? Ikuti jalur B di [`docs/PANDUAN-SETUP.md`](docs/PANDUAN-SETUP.md).

Ingin melihat antarmukanya tanpa prototipe nyata? Pakai mode demo:

```sh
node server.mjs --demo
```

Mode demo memuat prototipe contoh **6 frame + 1 overlay** (FutsalKu) yang disusun di FigCraft dan
petanya dibangun dengan `tools/build-map.mjs` — bukan gambar placeholder. Hasil demo ditulis ke
`data/demo-results.json`, terpisah dari `data/results.json`. Jangan pakai datanya untuk laporan.

Bila partisipan di laptop lain tidak bisa membuka (hanya `localhost` yang jalan), buka firewall:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/allow-port.ps1 -Port 8080
```

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

### Live demo statis (Cloudflare Pages)

Demo publik statis ada di branch `demo-live`, bukan `master`. Siapkan dengan `site/` yang
sudah di-commit; deploy Cloudflare Pages dengan build command kosong dan output directory
`site`, lalu custom domain `demo-fig-ut.dhiarharianto.work`. Semua data peserta di
`localStorage` browser (tanpa backend/token); dashboard admin bisa diisi data contoh dan
di-reset dari browser. Lihat [docs/LIVE-DEMO.md](docs/LIVE-DEMO.md) untuk arsitektur, build,
deploy, dan batasan.

## Akses publik (opsional)

Kalau peserta tidak bisa berada di Wi-Fi yang sama, penguji bisa membuka harness ke internet
lewat tunnel Cloudflare. Server, data, dan hasil tetap tinggal di laptop penguji; internet hanya
jalur masuknya. Tidak ada VPS.

```sh
node server.mjs --public
```

Kalau `cloudflared` belum ada, server tetap jalan dan mencetak dua perintah manual yang bisa
disalin (jalur Cloudflare dan jalur `ssh -R` tanpa instalasi). Pemasangan yang disarankan:

```powershell
winget install --id Cloudflare.cloudflared
```

Terminal akan mencetak satu tautan per slot partisipan plus satu tautan penguji:

| Tautan | Untuk siapa |
|---|---|
| `https://<acak>.trycloudflare.com/?t=<token>&mode=pemula` | satu partisipan, satu tautan (default `P1`–`P5`) |
| `https://<acak>.trycloudflare.com/?t=<token>&mode=freeroam` | slot yang sama, **jelajah bebas** (tanpa tugas/timer — untuk pilot) |
| `https://<acak>.trycloudflare.com/admin?t=<token-penguji>` | kamu saja — **jangan disebar** |

Terminal mencetak **dua** tautan per slot (pemula + jelajah bebas, token sama); `/admin` penguji
menampilkan **tiga** tautan per slot (pemula, expert, jelajah bebas).

Setiap tautan peserta membawa tokennya sendiri, jadi satu tautan yang bocor hanya membuka satu
sesi. Kode partisipan terkunci dari tokennya, dan tautan peserta **tidak bisa** membuka `/admin`,
`/admin.csv`, `/api/summary`, atau `/api/report` — di sanalah letak `results.json` semua orang.

Empat hal yang harus dijaga selama sesi publik:

1. **Laptop jangan sampai sleep** — Windows: `powercfg /change standby-timeout-ac 0`.
2. **Koneksi harus tetap hidup** — tunnel mati berarti semua peserta melihat halaman gagal.
3. **Jangan me-restart server di tengah sesi** — URL quick tunnel berubah tiap kali dijalankan
   ulang, dan setiap tautan yang sudah kamu kirim langsung mati.
4. **Tunggu 10–15 detik sebelum membuka tautan pertama** — record tunnel baru matang, jadi
   percobaan pertama bisa balas "tidak dapat dijangkau" atau pesan DNS probe. Tunggu sebentar,
   muat ulang, dan halaman akan terbuka.

Ingin URL yang tetap (tidak berubah saat restart) dan memakai domain sendiri? Lihat
[`docs/PANDUAN-SETUP.md`](docs/PANDUAN-SETUP.md). Peserta yang sepenuhnya tanpa pendamping juga
mengubah cara menjalankan sesi: lihat varian "peserta terlepas" di
[`docs/PANDUAN-SESI.md`](docs/PANDUAN-SESI.md). Cara mencoba jalur publik tanpa prototipe nyata
(tiga perintah, termasuk dua varian yang tidak butuh internet) ada di bagian
[Menguji jalur publik](docs/PANDUAN-SETUP.md#menguji-jalur-publik-tanpa-prototipe-nyata).

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

## Tangkapan layar

Keempat gambar di bawah diambil dari mode demo (`node server.mjs --demo`, prototipe contoh FutsalKu
6 frame + 1 overlay yang disusun di FigCraft).

| Langkah 1 — identitas | Langkah 2 — tugas |
|---|---|
| ![Identitas](assets/readme/01-identitas.png) | ![Tugas](assets/readme/02-tugas.png) |

| Langkah 3 — kuesioner | Dashboard penguji (tab Per Tugas: heatmap & metrik klik) |
|---|---|
| ![Kuesioner](assets/readme/03-kuesioner.png) | ![Dashboard admin](assets/readme/04-admin.png) |

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

## Dibangun dengan

* [![Node.js][node-shield]][node-url] — hanya stdlib (`node:http`, `node:fs`), nol dependency npm
* [![HTML5][html-shield]][html-url] — klien vanilla, tanpa framework
* [![Figma][figma-shield]][figma-url] — sumber prototipe (atau FigCraft lewat MCP)

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

<!-- USAGE EXAMPLES -->
## Cara pakai

Panduan lengkap: [`docs/PANDUAN-SETUP.md`](docs/PANDUAN-SETUP.md) dan
[`docs/PANDUAN-SESI.md`](docs/PANDUAN-SESI.md).

Tiga jalur, pilih satu:

| Jalur | Kapan dipakai |
|---|---|
| **Dipandu agen** (disarankan) | Kamu punya Figma/FigCraft dan MCP Figma/FigCraft sudah terpasang. Agen mengekspor frame, membangun peta hotspot, dan menyusun tugas. |
| **Manual** | MCP tidak ada atau tidak mengekspos interaksi. Kamu mengekspor PNG dan menyusun `public/prototype-map.json` sendiri. |
| **Demo** | Ingin melihat antarmuka dulu. `node server.mjs --demo` — prototipe contoh 6 frame + 1 overlay dari FigCraft, peta dibangun ulang lewat `tools/build-map.mjs`. Hasil demo ke `data/demo-results.json`. Jangan pakai datanya untuk laporan. |

Alur sesi:

1. Penguji menjalankan server, membagikan `http://<ip-lan>:8080/`.
2. Tiap partisipan memakai satu kode (`P1`, `P2`, … — default sampai `P5`), zoom 100%. Harness
   meminta layar penuh sendiri saat `Mulai`; kalau browser memblokirnya, tekan `F11` manual.
3. Partisipan menyelesaikan 5 tugas; penguji tidak menunjuk area yang bisa diklik.
4. Penguji memantau `/admin` (dashboard interaktif) atau mengunduh `/admin.csv`.
5. Setelah semua sesi selesai: tinjau `data/laporan.md` dan `data/summary.json`, edit bagian naratif
   (semua berlabel **DRAFT**), baru masukkan ke laporan.

### Dashboard `/admin` dan export PDF

- Tiga tab: **Ringkasan** (success rate, waktu, kepuasan, skor SUS + grade bila
  `config.kuesioner.jenis` = `"sus"`, narasi DRAFT, tabel & bar per tugas), **Per Tugas**
  (sidebar tugas, heatmap klik per frame dengan chip frame, metrik first-click & rage-click,
  tabel respons), **Per Partisipan** (master-detail + tombol Sebelumnya/Berikutnya).
- **Heatmap klik** menampilkan sebaran klik semua partisipan terpilih di atas gambar frame
  (hotspot/buntu/meleset/input/tutup-overlay), mengikuti seleksi partisipan; seleksi kosong
  menampilkan "Pilih minimal satu partisipan".
- **First-click** = apakah klik pertama tugas mengenai hotspot yang diharapkan (menuju goal di
  jalur terpendek) beserta rata-rata waktu klik pertama; **rage-click** = 1 klaster bila ≥ 3
  klik dalam 1 detik pada radius ≤ 40 px frame. Keduanya dihitung per tugas dari sesi terakhir
  tiap partisipan.
- **SUS** dihitung dari 10 item (item ganjil positif, genap negatif, skala 1–5): skor 0–100 per
  partisipan lalu dirata-rata, dengan grade A ≥ 80,3 · B ≥ 68 · C ≥ 51 · D ≥ 38 · F di bawahnya.
  Kuesioner `baku-7` tetap didukung dan menampilkan pesan SUS nonaktif.
- Filter **mode sesi** (termasuk "tanpa mode" untuk rekaman lama), **status**, dan kotak cari;
  klik judul kolom tabel respons untuk mengurutkan.
- Panel **Pilih untuk laporan** menentukan isi PDF: centang partisipan dan tugas yang dipilih
  (default semua). Tombol **Unduh PDF** nonaktif bila salah satu daftar kosong.
- **Unduh PDF** membuka dialog cetak browser: pilih **Save as PDF**, matikan
  **Headers and footers** agar footer laporan tidak ganda. Dokumen cetak memuat tabel metrik
  klik (first-click & rage-click), skor SUS (bila aktif), dan pratinjau heatmap klik per tugas
  sebagai gambar PNG.
- Ringkasan memakai **percobaan terakhir** per kode partisipan (badge `percobaan N`); sesi
  jelajah bebas `BEBAS` ditampilkan terpisah dan tidak dihitung dalam success rate.
- Di mode publik, dashboard, `/admin.csv`, `/api/summary`, dan `/api/report` hanya terbuka
  dengan token penguji (`/admin?t=<token-penguji>`); token peserta tetap 401.

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

## Yang diukur

| Metrik | Cara dihitung |
|---|---|
| **Effectiveness** | Persentase tugas berstatus `Berhasil` per tugas, dari seluruh partisipan (default 5) |
| **Efficiency** | Waktu penyelesaian (detik) dan jumlah langkah per tugas |
| **Satisfaction** | Rata-rata Likert 1–5 atas 7 pernyataan baku (bisa diubah lewat `config.json`), atau skor SUS bila kuesioner jenis `sus` |
| **SUS** | Skor System Usability Scale 0–100 + grade A–F bila `config.kuesioner.jenis` = `"sus"` (10 item) |
| **First-click** | % klik pertama tugas yang mengenai hotspot benar + rata-rata waktu klik pertama |
| **Rage-click** | Jumlah klaster ≥ 3 klik dalam 1 detik pada radius ≤ 40 px frame (per partisipan) |
| **Heatmap klik** | Sebaran koordinat klik per tugas × frame; tampil di `/admin` dan dokumen cetak |

Setiap klik yang tidak mengenai hotspot dicatat dengan `jarak_hotspot_px` dan `kategori_klik`:

| `jarak_hotspot_px` | `kategori_klik` | Masuk hitungan kesalahan? |
|---|---|---|
| ≤ 6 | `target-kekecilan` | ya |
| ≤ 50 | `berdekatan` | ya |
| > 50 | `area-tak-berfungsi` | ya |
| `Infinity` (layar tanpa hotspot) | `tanpa-data` | tidak |
| — (klik hotspot menuju jalan buntu) | `navigasi-buntu` | tidak |

### Mode sesi & pertanyaan lanjutan

Tiga mode disediakan lewat tautan di `/admin`: `?mode=pemula` (timer, chip progres, dan tombol
sorot disembunyikan; pengukuran tetap penuh), `?mode=expert` (semua chrome uji tampil), dan
`?mode=freeroam` (**jelajah bebas**: tanpa tugas, tanpa timer — durasi tetap direkam, tanpa
pertanyaan lanjutan; cocok untuk pilot atau eksplorasi prototipe sebelum tugas). Mode default
diatur `config.modeSesi`; `?mode=` menimpa per sesi, dan pilihan tercatat di kolom `Mode_sesi`
pada CSV. Bila `config.modeSesi` tidak diisi, mode yang dipakai adalah `expert`.
Setiap tugas juga bisa diikuti pertanyaan lanjutan dari `config.followUp`
(ya-tidak, skala, pilihan, teks) yang muncul otomatis saat tugas selesai.

Ringkasan (`/admin`, `data/summary.json`, `data/laporan.md`) memakai **percobaan terakhir** per
kode partisipan. `/admin.csv` memuat **semua** percobaan — jadi kalau satu kode dipakai dua kali,
CSV punya baris ganda sementara ringkasan hanya menghitung yang terakhir.

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

## Batasan

- **`area-tak-berfungsi` bukan otomatis salah desain.** Klik yang jauh dari hotspot sering
  berasal dari elemen prototipe yang belum diberi interaksi. Angka ini wajib ditinjau manusia.
- Hasil otomatis selalu berlabel `DRAFT`. Bagian naratif butuh alasan kualitatif dari catatan
  penguji; harness hanya memberi angka.
- Repo ini tidak meng-host apa pun. Server berjalan di laptop penguji dan hanya hidup selama
  sesi — termasuk di mode `--public`, di mana laptop harus tetap menyala, tidak sleep, dan tetap
  terhubung internet sampai sesi terakhir selesai.
- `data/` di-`.gitignore` — data partisipan tidak boleh masuk repo.

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

<!-- LICENSE -->
## Lisensi

Didistribusikan di bawah lisensi MIT. Lihat [`LICENSE`](LICENSE).

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

<!-- CONTACT -->
## Kontak

Alfar0nt — mamank1243@gmail.com

Tautan proyek: [https://github.com/Alfar0nt/fig-usability-testing](https://github.com/Alfar0nt/fig-usability-testing)

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

<!-- ACKNOWLEDGMENTS -->
## Ucapan terima kasih

* [othneildrew/Best-README-Template](https://github.com/othneildrew/Best-README-Template) — kerangka README ini
* [shields.io](https://shields.io) — badge
* Rekan satu kelas IMK UPNVJT yang bersedia menjadi partisipan pada uji coba pertama

<p align="right">(<a href="#readme-top">kembali ke atas</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
[issues-shield]: https://img.shields.io/github/issues/Alfar0nt/fig-usability-testing.svg?style=for-the-badge
[issues-url]: https://github.com/Alfar0nt/fig-usability-testing/issues
[license-shield]: https://img.shields.io/github/license/Alfar0nt/fig-usability-testing.svg?style=for-the-badge
[license-url]: https://github.com/Alfar0nt/fig-usability-testing/blob/master/LICENSE
[product-screenshot]: assets/readme/02-tugas.png
[node-shield]: https://img.shields.io/badge/Node.js-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white
[node-url]: https://nodejs.org/
[html-shield]: https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white
[html-url]: https://developer.mozilla.org/docs/Web/HTML
[figma-shield]: https://img.shields.io/badge/Figma-F24E1E?style=for-the-badge&logo=figma&logoColor=white
[figma-url]: https://www.figma.com/