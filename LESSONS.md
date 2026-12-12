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

---

## 9. Browser otomatis dari WSL: satu gejala, tiga lapis penyebab

Gejala awal cuma satu baris: `Remote debugging pipe file descriptors are not open`.

- **Lapis 1** — MCP `playwright` memakai `--executable-path "/mnt/c/Program Files/BraveSoftware/
  Brave-Browser/Application/brave.exe"`. Brave Windows diluncurkan dari WSL, sementara Playwright
  bicara ke peramban lewat `--remote-debugging-pipe`; pipe tidak menyeberang batas WSL↔Windows.
  Bukan soal headless, bukan soal profil.
- **Lapis 2** — setelah itu diganti peramban Linux, `brave-devtools` (`brave-mcp`) masih gagal
  karena mencari Brave di `PATH` Linux, dan tidak ada satu pun peramban Linux terpasang.
- **Lapis 3** — `npx playwright install chromium` berhasil mengunduh, tapi peluncuran keluar
  `exitCode 127` + `error while loading shared libraries: libglib-2.0.so.0`. Yang kurang 16
  pustaka sistem. `sudo apt-get install -y chromium` menutup ini sekaligus (paketnya menarik
  semua dependensi), jadi bundle Playwright ikut jalan tanpa `--executable-path`.

Pelajaran yang bisa dipakai ulang:

- `ldd <biner> | grep 'not found'` adalah cara cepat membedakan "biner hilang" dari "pustaka
  hilang" — jangan menebak dari exit code.
- `npx playwright install chromium` **tidak** memasang pustaka sistem; itu tugas
  `playwright install-deps` atau paket distro.
- Jangan percaya `opencode mcp list`: di v2.5.1 ia mencetak `No MCP servers configured` padahal
  `opencode debug config` membaca berkasnya dan tool MCP benar-benar jalan. Bukti keberhasilan =
  PNG nyata dari `browser_take_screenshot`, bukan daftar server.
- MCP Playwright membatasi path tulis: hanya root workspace dan `<workspace>/.playwright-mcp`.
  Menyimpan ke `/tmp` ditolak dengan `File access denied`.
- Tautan `https://t.maze.co/<id>` bersifat sekali pakai. Tangkapan layar referensi disimpan di
  `.playwright-mcp/` (di luar repo) sebagai bukti; jangan mengandalkan tautannya bisa dibuka ulang.
- Instruksi pemilik ("1 worker") mengikat di atas default skill. Catat sebagai ruling di ledger,
  beserta biayanya bila salah.

---

## 10. Suite hijau bisa berarti tolok ukur yang salah, bukan kode yang benar

Fase 4 lulus 8×5 langkah TDD, dua suite hijau di WSL dan Windows, `RUN_BROWSER=1` juga hijau,
review difftop-down bersih. Tetap ada satu cacat Important yang lolos semuanya:

`renderTask()` memakai `session.ui.tugasSelesai` — id tugas yang **baru** selesai — sebagai
penanda "semua tugas selesai". Begitu T1 ditutup lewat follow-up, nilai `"T1"` yang tersisa
membuat tombol `#btnLanjutKuesioner` (teks "Lanjut") **tampil di lembar misi T2–T5**, berdampingan
dengan "Mulai", dan fokus mendarat di sana.

Kenapa semua gerbang lolos:

- Asersi sumber-di-teks di `tests/check.mjs` justru **mengunci perilaku keliru** itu
  (`assert.match(appSource, /\$\("#btnLanjutKuesioner"\)\.hidden = !session\.ui\.tugasSelesai/)`).
  Worker tidak mengarangnya: rencana yang menyuruhnya, karena rencana juga mengira
  `tugasSelesai` berarti "semua selesai".
- Review diff melihat baris itu masuk akal satu per satu; yang salah adalah **arti** variabel,
  bukan bentuk barisnya.
- Unit test tidak bisa menangkapnya: `renderTask` menyentuh DOM dan state global, jadi tidak
  diuji sebagai fungsi murni.

Pelajaran yang bisa dipakai ulang:

- Satu field state dengan **dua arti** ("id tugas terakhir" sekaligus "semua tugas selesai")
  adalah bau. Kalau sebuah predicate dipakai untuk keputusan tampilan, turunkan dari sumber
  kebenaran yang eksplisit (`kartuAwal(...) === "selesai"`), jangan dari sisa nilai.
- Asersi yang mengikat **teks implementasi** (`= !session.ui.tugasSelesai`) lebih rapuh daripada
  asersi yang mengikat **perilaku**. Kalau sebuah tes hanya bisa menulis jalur kode, itu tanda
  fungsi itu seharusnya dipisah supaya bisa diuji.
- Satu-satunya gerbang yang menemukan cacat ini adalah **menjalankan alurnya**: selesaikan T1,
  tutup follow-up, lihat lembar misi T2. Verifikasi perilaku nyata bukan formalitas.
- Kalau Planner memperbaiki kode saat integrasi, ubah juga asersi yang mengunci bug itu —
  biarkan suite merah sesaat (`OK check` gagal di 3 asersi), lalu hijaukan dengan predikat baru.

## 11. Chromium CDP: `browser.close()` tidak mematikan proses; `pkill -f` membunuh shell sendiri

Saat menjalankan `RUN_BROWSER=1` berulang, dua jebakan berturut-turut:

- `chromium.connectOverCDP(...)` lalu `browser.close()` hanya **melepas koneksi**; proses
  chromium tetap hidup dan masih memegang port 9336. Jalan `RUN_BROWSER=1` berikutnya menyambung
  ke peramban basi itu dan gagal dengan `locator.fill`/`locator.click: Timeout` sementara
  `node tests/check.mjs` tetap keluar 0 — hasilnya `BLOKIR: CDP Browser gagal: ...`.
- `pkill -f 'remote-debugging-port=9336'` **cocok ke baris perintah shell pemanggilnya sendiri**
  (string pola ada di cmdline-nya), jadi shell bunuh diri: `Exit code: 143 (SIGTERM)` dan tak ada
  output.

Resep yang benar:

```sh
for p in $(ss -ltnp 2>/dev/null | grep 9336 | grep -oP 'pid=\K[0-9]+' | sort -u); do kill "$p"; done
rm -rf /tmp/opencode/chromium-f5
nohup /usr/bin/chromium --headless=new --no-sandbox --remote-debugging-port=9336 \
  --user-data-dir=/tmp/opencode/chromium-f5 about:blank >/tmp/io.log 2>&1 &
sleep 5
RUN_BROWSER=1 node tests/check.mjs
```

Pelajaran: setiap kali suite melaporkan `BLOKIR`, **lihat alasan retry-nya** (`element is not
visible` pada peramban basi vs locator yang memang tak ada). Jangan menyimpulkan "tes flaky".

## 12. FigCraft → `build-map`: tiga jebakan yang baru terlihat saat E2E

- **Overlay wajib seukuran `viewBox`.** Klien memaksa `#frameImg` selebar `map.viewBox`
  (`public/app.js`), jadi PNG overlay 600×400 akan diregangkan ke 1440×900 dan hotspot-nya
  meleset dari yang dilihat peserta. Buat overlay sebagai frame penuh 1440×900 (backdrop alpha)
  + kartu 600×400 di tengah.
- **`aturanInput` mode `cocok` butuh interaksi.** `build-map` hanya memungut node yang punya
  `interactions`; entri `cocok` yang tidak menemukan hotspot **melempar error**. Jadi kotak
  "Catatan" murni visual harus diberi interaksi (loop-diri ke frame-nya) agar bisa dikonversi
  jadi `input`. Tulis entri tanpa kunci `frame`, dengan `label` agar `input.nama` stabil.
- **`tools/raw/*` di-`.gitignore`.** Dump mentah demo tidak boleh di `tools/raw/` — taruh di
  `demo/demo-fig.json` supaya ikut ter-commit dan peta bisa dibangun ulang dari clone bersih.

## 13. Tugas yang "memakai overlay" dihukum metrik `jalur_cocok` (kesamaan persis)

`jalur_cocok = jalurCocok(active.jalur, jalurTerpendek(map, start, goal))` dan `jalurCocok`
adalah **kesamaan array persis**. Rute yang sengaja memutar lewat overlay selalu lebih panjang
dari BFS terpendek, jadi peserta yang **menuruti instruksi** dicatat `jalur_cocok: "tidak"` —
metrik menghukum perilaku yang benar. Solusinya bukan menghapus overlay, melainkan menata
prototipe supaya rute terpendek **memang** lewat overlay (tambah tautan langsung di menu ke
goal: 01→07→05 = 2 lompatan). Jangan biarkan skenario dan metrik saling bertentangan.

## 14. Dock instruksi (overlay tetap) tak boleh memblokir hotspot

`#dockPil` dipatok `position: fixed; left: 1rem; bottom: 1rem; z-index: 6` dan default terbuka.
Di prototipe yang menaruh tombol penting di kiri-bawah, panel itu **menutupi** hotspot: klik
nyata ditelan (`<aside id="dockPil"> intercepts pointer events`), dan Playwright menolak klik.
Perbaikan yang benar sekaligus umum: `#dockPil { pointer-events: none }` +
`#dockPil button { pointer-events: auto }` (tombol sembunyikan/tampilkan tetap bisa diklik), dan
geser dock ke kanan-bawah supaya tidak menutupi CTA demo. Overlay informasi tidak boleh
mengambil klik dari kanvas yang sedang diukur.

## 15. Asersi path tidak portabel antara WSL dan Windows

`assert.ok(pathHasil(...).endsWith("data/demo-results.json"))` hijau di WSL (`/`) tetapi merah di
Windows `node.exe` (`\`) karena `path.resolve` memakai pemisah platform. Bandingkan dengan
`path.join(...)` atau `path.resolve(...)`, jangan literal ber-`/`. Suite yang sama harus hijau di
kedua lingkungan; jalankan `node.exe` sungguhan sebelum mengklaim DoD lintas-OS.

## 16. Tes browser yang mengklik tombol yang baru saja ia sembunyikan

Tes regresi freeroam menulis **dua** klik `#btnMulai` berturut-turut; klik pertama memulai tugas
dan `renderFreeroam()` menyetel `#btnMulai.hidden = true`, sehingga klik kedua menggantung
(`locator resolved to <button hidden>`). Aturan: setelah aksi yang mengubah state, **ambil ulang
keadaan** sebelum berinteraksi lagi; sisakan tepat satu pemicu per transisi.

## 17. `page.pdf()` mengikuti media emulasi, bukan selalu media cetak

E2E Fase 6 sempat memanggil `page.emulateMedia({ media: "screen" })` sebelum `page.pdf()`;
hasilnya PDF berisi **dashboard layar** (chrome, panel seleksi), bukan `#cetakLaporan`. Urutan
yang benar: `emulateMedia({ media: "print" })` → screenshot print → `page.pdf()` → baru kembalikan
ke `screen`. Asersi tambahan yang menangkapnya: `#laporanApp` `display:none`,
`#cetakLaporan` `display:block` **saat media cetak**, sebelum PDF dibuat.

## 18. Jangan bangun ulang panel seleksi tiap satu checkbox

`pilihanBerubah()` Fase 6 awalnya memanggil `renderPilihan()` pada setiap klik. Node yang baru
diklik langsung terlepas: fokus hilang, dan pengujian yang menyimpan `querySelectorAll` lalu
mengklik node itu mengenai DOM basi (subset terpilih jadi acak). Perbaikan: toggle individual
hanya memperbarui pesan/tombol/dokumen + status "Semua"; bangun ulang penuh hanya untuk aksi
"Semua" (satu klik, disengaja).

## 19. Jangan `taskkill /IM brave.exe` untuk mematikan instance headless sendiri

Menutup Brave headless E2E lewat `taskkill.exe /F /IM brave.exe` **mematikan semua Brave di host
Windows**, termasuk jendela kerja pengguna. Instance headless yang diluncurkan agen harus dimatikan
per-PID atau lewat endpoint CDP (`http://127.0.0.1:<port>/json/close/...` + mematikan proses
peluncur), bukan per-nama image. `pgrep` dari WSL juga tidak melihat proses Windows, jadi simpan
PID peluncur sejak awal (`nohup ... & echo $!`) atau jalankan CDP `Browser.close`.

## 20. Footer cetak berulang: pakai `<tfoot>`, jangan `position: fixed`

`position: fixed; bottom: 0` membuat footer menimpa baris terakhir bila isi penuh; menggesernya
ke margin (`bottom: -16mm`) lebih buruk — di Chromium, halaman 3+ footer naik ke tengah/atas dan
menimpa tabel. Yang benar: bungkus seluruh isi cetak dalam `<table class="cetak-tabel">`, taruh
footer di `<tfoot>`; browser mengulangnya tiap halaman dan isi berhenti di atasnya. Wajib:
`tbody > tr { break-inside: auto }` (kalau tidak, satu baris raksasa tak bisa dipenggal) dan sel
pembungkus `border: 0; padding: 0` (agar tidak mewarisi `th, td`). Watermark tetap `fixed`
(konten latar, memang boleh tertimpa).
