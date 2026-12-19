# STATUS — fig-usability-testing

Diperbarui: 2026-12-11

## Planner

- **Fase**: selesai. A1–A4 + B1–B5 di-merge ke `integrasi`, QC integrasi 4 putaran, semua DoD
  terverifikasi, screenshot README diambil dari mode demo.
- **Repo**: `fig-usability-testing`, remote `origin` terset
  (`https://github.com/Alfar0nt/fig-usability-testing.git`).
- **Branch akhir**: `master`. Branch kerja (`worker/A-harness`, `worker/B-pipeline`,
  `integrasi`) dan kedua worktree dihapus setelah merge.
- **Worker**: `fut-a` (`wM:p9`) dan `fut-b` (`wM:pA`), tab `wM:t2` "FUT workers" — selesai.

## Bukti verifikasi akhir (branch `integrasi`, 2026-12-10)

| Butir DoD | Bukti |
|---|---|
| Tes lulus di integrasi **dan** di worktree masing-masing | `OK check` (A), `OK check-map` (B), keduanya juga di `integrasi` |
| `--demo` menyelesaikan T1–T5 | semua `Berhasil`; jalur `[1,2] [1,2,3] [2,1] [2,3] [3,1]`; 0 error console; 0 respons ≥ 400 |
| `build-map` gagal keras | exit 1 pada: frame 0 · hotspot 0 · nama tak ada · nama ganda · hotspot di luar viewBox · Figma tanpa interaksi |
| `/admin` + `/admin.csv` + `laporan.md` | CSV 11 kolom termasuk `Jarak_hotspot_px`, `Kategori_klik`, `Navigasi_buntu`, `Klik_tanpa_data`; `laporan.md` memuat `DRAFT` ×2 dan `area-tak-berfungsi` ×2; ketiganya tertulis tanpa membuka `/admin` |
| 4 screenshot dari `demo/` | `assets/readme/01–04.png`, diambil ulang setelah semua perbaikan |
| Alur-dipandu terbukti pada proyek tiruan | `build-map` → `export-frames` → server → `POST /api/state` → `laporan.md`/`summary.json` (lihat `LESSONS.md` §1b) |
| Cabang Windows-native | `node.exe v26.13.0`: `tests/check.mjs` + `tests/check-map.mjs` + `export-frames` lulus; server di port 8095 menyelesaikan T1–T5 dengan 0 error console |
| Nol dependency npm | `package.json`/`package-lock.json`/`node_modules` tidak ada |
| Nol path `/mnt/` | grep bersih di `public/`, `server.mjs`, `tools/`, `demo/`, `config.json`, `templates/`, `docs/`, `AGENTS.md`, `README.md` |
| Nol hardcode `T1..T5`/`S1..S7` di `public/*` | grep bersih |

## Skala & tata letak (final, Brave headless CDP)

| Layar | skala idle | skala berjalan | chrome | scroll |
|---|---|---|---|---|
| 1680×930 | 0,920 | 0,927 | 72 px | tidak |
| 1366×768 | 0,740 | 0,747 | 72 px | tidak |
| 1366×657 | 0,568 | 0,574 | 72 px | tidak |

Layar kuesioner (langkah 3) memang memanjang dan boleh di-scroll — formulir 7 pernyataan +
komentar tidak muat di 768 px. Layar tugas tidak scroll.

## Putaran perbaikan yang dikerjakan Worker A setelah QC

1. Frame tidak terpusat → `kiri = kanan` (selisih 0 px).
2. Aksi tugas di bawah frame → dipindah ke topbar, `#taskstatus` disembunyikan, label
   dipendekkan (`Lanjut`, `Sorot area klik`), chrome 72 px.
3. Timer terpotong → `white-space: nowrap` + `min-width: 6ch`.
4. Scroll saat idle → hilang.
5. Skala idle terkunci 0,644 (`#app { max-width: 960px }` + `viewport.clientWidth`) → `#app.testing`
   selebar layar sejak sebelum `Mulai Tugas`.
6. Teks tombol putih di atas latar putih (`color: inherit` + `.topbar { color: white }`) → warna
   teks eksplisit.
7. Kontrol tugas muncul di langkah 1 dan 3 → `body.tugas-aktif` (selektor lama menunjuk subtree
   yang bukan turunan `#app`, jadi tidak pernah aktif).
8. `/admin` tanpa CSS → blok `<style>` inline; `favicon` `data:,` supaya tidak ada 404 di console.

## Perbaikan milik Planner saat integrasi

- `README.md`: bagian **Mulai** dipindah ke atas **Tangkapan layar** dan **Dibangun dengan**;
  instalasi sekarang berupa blok prompt agen (kloning + baca `AGENTS.md` + sesi `P0`) sehingga
  alurnya otomatis tanpa perintah manual.

- `server.mjs`: `<link rel="icon" href="data:,">` pada `/admin` — menghapus satu-satunya error
  console (404 `/favicon.ico`) pada uji Windows-native.
- `docs/PANDUAN-SESI.md`: klaim `Sorot_klik` di CSV dihapus; nilainya ada di
  `data/results.json` (`bantuan.sorotKlik`, `bantuan.sorotKlikKali`).
- `AGENTS.md`: nama berkas frame = `<nodeId>.png`; port hanya lewat env `PORT`.

## FASE 2 — Fitur Bergaya Maze (2026-12-11, branch `feat/fitur-maze`)

Bukti DoD Fase 2 (semua di worktree `wt-fut-maze`, Brave headless CDP 1366×768, `--demo`):

| Butir DoD | Bukti |
|---|---|
| `tests/check.mjs` + `tests/check-map.mjs` lulus | `OK check` · `OK check-map` |
| `build-map` gagal keras | exit 1 pada 6 masukan lama **+** entri `cocok` tanpa hasil **+** input menutup >50% hotspot navigasi; entri manual sah tetap exit 0 |
| Demo T1–T5 selesai; modal tiap tugas | 5/5 `Berhasil` via `goal`; modal muncul di T1–T5; `follow_up` tersimpan di kelimanya; `jalur_cocok` `true` |
| Mode pemula | timer/chip/sorot tak terlihat; tombol “Lewati tugas” mencatat `Gagal` (`selesai_via: manual`); `jumlah_kesalahan: 1`, `jalur: [1]`, `jalur_diharapkan: ["1","2"]` |
| Hotspot input | mengetik “Cari futsal” tidak menambah `jumlah_langkah`; `input[]` = `{nama:"Kotak Cari",jenis:"cari",terisi:true,panjang:10,nilai:"Cari futsal"}`; klik hotspot input → `classifyClick -2` (tanpa langkah/meleset/navigasi) |
| Password tak bocor | CSV `Input_nilai` hanya jenis non-password; baris ber-`password` tidak memuat nilai (tes `check.mjs`) |
| CSV +5 kolom & laporan | `Mode_sesi`, `Jalur_cocok`, `Input_terisi`, `Input_nilai`, `Follow_up` terisi; `laporan.md` memuat `### Jawaban lanjutan` + bagian `Mode sesi` |
| Rekaman v1 terbaca | `tests/fixtures/results-lama.json` → `modeSesi:""`, `input:[]`, `jalurCocok:""`, `rate:100`, tanpa galat |
| `?mode=` ngawur | jatuh ke `config.modeSesi` (`expert`), tanpa error console |
| Layar penuh | `requestFullscreen` saat “Mulai Tugas” (headless: `document.fullscreenElement` terisi); gagal aman |
| 0 error console · 0 respons ≥ 400 | expert + pemula + ngawur, semua bersih |
| Windows-native | `node.exe v26.13.0`: `/api/config`, `/api/prototype` (3 frame, 1 hotspot input), `/admin` bertaut `?mode=`; UI `?mode=pemula` mulai tugas dengan 0 error console |
| Nol dependency npm | `package.json`/`node_modules` tidak ada |
| Nol path `/mnt/` dipakai kode/config | hanya disebut sebagai **larangan** di `AGENTS.md`/`docs/specs`, bukan dipakai |
| Nol hardcode `T1..T5`/`S1..S7` di `public/*` | grep bersih |
| Screenshot README | `assets/readme/02-tugas.png` (panel mengapung + input), `03-kuesioner.png`, `04-admin.png` (tautan mode + kolom Mode sesi) diperbarui |

Temuan perbaikan saat F2.7: tombol “Sembunyikan instruksi” putih-di-atas-putih (warisan `color: inherit`) → warna teks eksplisit `#14233b`.

Perbaikan pasca-review (1 Critical + 3 Important, TDD RED→GREEN):

- **Critical** rasio tumpang tindih hotspot input dihitung terhadap luas **hotspot navigasi** (bukan luas input); input besar yang menelan tombol navigasi sekarang ditolak.
- **Important** `jenis` input divalidasi `build-map` (hard-fail bila tak dikenal) dan perbandingan password jadi case-insensitive (`inputDisimpan`, CSV) — typo `"Password"` tak lagi membocorkan nilai.
- **Important** nilai kolom input dipulihkan setelah muat ulang di tengah tugas, dan tidak ditimpa jadi kosong bila DOM kosong sementara catatan ada.
- **Important** `tampilan.ciutkanInstruksi: true` kini benar-benar memulai panel tertutup.

Minor (ditunda): `nomor`/`multi` belum dipetakan khusus; `classifyClick` tidak benar-benar “input lebih dulu” (hanya jalur aktivasi keyboard); modal tanpa Escape/focus-trap.

Temuan demo (pengguna, 2026-12-11):

- **Gulir halaman diblokir** `html/body { overflow: hidden }` → pada jendela pendek/mobile tombol “Kirim” (kuesioner) dan tombol lanjut jatuh di bawah lipatan dan tak bisa ditekan; pengguna terpaksa F11. Perbaikan: `overflow-x: hidden` saja (gulir vertikal aktif). Bukti: 1366×768 `#btnKirim` bottom 779 → tergulir & submit sukses; 390×844 bottom 1338 → sama; 1366×600 step 1 tadinya terpotong 36 px kini tergulir. Di dalam tugas tidak ada overflow (tanpa scrollbar) → pengalaman peserta tidak berubah. Suite: 3 asersi baru di `tests/check.mjs` (RED→GREEN).
- **Mode `?mode=pemula` tak berbeda** — bukan cacat kode: demo dijalankan dari repo utama (`fig-usability-testing`, cabang `master` = v1, tanpa F2.3), bukan worktree `wt-fut-maze`. Bukti: `fig-usability-testing/data/results.json` (01:54) tanpa field `input`/`jalur_cocok` dan `laporan.md` tanpa “Mode sesi”. Di worktree, `?mode=pemula` → `body.mode-pemula`, `#timer` `display:none` (E2E 1366×768 & 390×844), expert tetap menampilkan timer.
- **Default mode** ditegaskan di dokumen: tanpa `?mode=` dan tanpa `config.modeSesi`, mode = `expert` (AGENTS.md Q10 + §5, README, PANDUAN). Pertanyaan setup kini meminta penguji memilih eksplisit, bukan mengandalkan default.
- **Dokumen usang diperbaiki**: PANDUAN/README masih menyuruh partisipan menekan `F11` padahal F2.3 sudah masuk layar penuh otomatis (F11 kini hanya cadangan); daftar “yang direkam otomatis” ditambah `input[]`, `follow_up`, `mode_sesi`, `jalur_cocok` + peringatan kolom sandi; checklist sesi menjelaskan panel instruksi.
- **Panel “Perangkat terdeteksi” dulu kosong** walau dokumen menjanjikan terisi otomatis: `renderIdentity` kini mengisi browser/OS/layar dari `navigator`, dan submit identitas menyimpan `session.perangkat` (E2E: `Brave 159, Chromium 159` / `Windows` / `1440x900`). Pelipatan `<details>` inilah pemicu tombol “Lanjut ke tugas” tertutup lipatan di laporan pengguna.

## Worker (arsip)

- **Worker A** (`worker/A-harness`, `../wt-fut-A`): A1 logic+F1–F3 · A2 server · A3 klien ·
  A4 ekspor CSV/markdown. Commit `3a4fde0`, `d827e51`, `6058f8a`, `c3c40d8`, `3609f13`,
  `1b83b17`, `ed678ac`, `8075db8`, `92f9b18`.
- **Worker B** (`worker/B-pipeline`, `../wt-fut-B`): B1 build-map+adaptor · B2 demo · B3 tools ·
  B4 docx · B5 validasi kontrak. Commit `c06bde4`, `fb99547`, `c98a482`, `d041e22`, `201f191`,
  `6466a2c`.
## Worker 1 — akses publik (`feat/akses-publik`)

Rencana: `.ai/IMPLEMENTATION-PLAN.md` §"Fase 3". Lingkup kode saja: `server.mjs`,
`tools/tunnel.mjs`, `scripts/tunnel.sh`, `scripts/tunnel.ps1`, `public/app.js`, `tests/check.mjs`,
`config.json`, `demo/config.json`, `tests/fixtures/config.json`. **Tidak** menyentuh `.ai/*`,
`docs/*`, `README.md`, `AGENTS.md`.

| Task | Status | Bukti |
|---|---|---|
| T1 gerbang token admin | selesai | `e8d1560` |
| T2 token peserta per slot + `/api/whoami` | selesai | `e9ef5aa` |
| T3 klien token + kode terkunci | selesai | `88901d9` |
| T4 `tools/tunnel.mjs` + `--public` + notice + `config.publik` | selesai | `6466b34` |
| T5 `/admin` mode publik | selesai | `c445db4` |
| Perbaikan 1 (pesan tautan tidak berlaku, cookie hanya token sah, `sumber: ""`) | selesai | `b7b5b74` |
| T6 lapor | selesai | `.superpowers/sdd/IMPLEMENTATION-PLAN/fase3-report.md` (scratch, dihapus setelah merge) |

Review: spec ✅ · kualitas approved · 4 Minor; re-review putaran perbaikan: 3/3 ADDRESSED, nol
kerusakan baru. Review akhir seluruh branch: **siap merge**, nol Critical, nol klaim DoD palsu.
Satu Important ternyata kontradiksi di `docs/specs/2026-12-11-akses-publik-design.md` §7.2
(spesifikasi saya menulis token penguji boleh memanggil `/api/whoami` dan `GET /api/state`);
dokumen itu yang diamandemen, kode tidak disentuh — token penguji memang tidak punya slot.
Empat Minor diparkir dengan pemicu upgrade di spec §10 (token di HTML `/admin` tanpa `no-store`,
SIGINT baru aktif setelah tunnel siap, cookie dibagi antar tab, 405 vs 401, token admin di `/`).
Blocker: tidak ada.

**Status: di-merge lokal ke `master` (fast-forward) 2026-12-11, branch kerja dihapus. Belum
di-push** — push menunggu keputusan pemilik.

## Planner — Fase 3 (akses publik)

- **Branch**: `feat/akses-publik`, 6 commit kode (`e8d1560`..`b7b5b74`) dari `e925d8e`, lalu
  1 commit dokumen (`4ef520b`). Fast-forward ke `master`; `feat/akses-publik` sudah dihapus.
  **Belum di-push** — `master` berada 9 commit di depan `origin/master`.
- **Tanpa worktree**: satu worker berarti tidak ada pekerjaan paralel (ruling dicatat di ledger).
- **Dokumen**: `docs/specs/2026-12-11-akses-publik-design.md` (baru), `.ai/TRD.md` (larangan
  "jangan dibuka ke internet" diganti model dua token), `.ai/PRD.md`, `.ai/APP-FLOW.md` (Q1–Q9 →
  Q1–Q13), `.ai/DESIGN.md` (ketiga spec terdaftar), `AGENTS.md` §8 + Q13, `README.md`,
  `docs/PANDUAN-SETUP.md`, `docs/PANDUAN-SESI.md` §7, `LESSONS.md` §6–§8.
- **Uji manual pemilik (2026-12-11)**: jalur publik berhasil; kunjungan tanpa token menampilkan
  pesan "tautan tidak lengkap" dengan benar. Temuan: percobaan pertama membuka URL tunnel bisa
  balas "tidak dapat dijangkau"/DNS probe sampai record DNS matang. Perbaikan: notice keempat
  ("tunggu 10–15 detik") di terminal + `README.md`, `docs/PANDUAN-SETUP.md`, `docs/PANDUAN-SESI.md`
  §6/§7, `.ai/APP-FLOW.md`, spec §8. Commit `b06bfaa`.
- **Penyisiran dokumen usang (2026-12-11, sebelum push)**: cookie hanya untuk token sah
  (spec §7.3 + plan kontrak), perilaku tanpa token dicatat di spec §8, syarat jaringan di
  `README.md`/`docs/PANDUAN-SETUP.md` menyebut `--public`, tabel Windows vs WSL menambah baris
  akses publik, `docs/PANDUAN-SESI.md` §1 + tabel "kalau aneh" ditambah gejala tunnel/token,
  `.ai/APP-FLOW.md` langkah 3 kuesioner diperbaiki (menyebut "GPS" yang tidak ada di kode),
  rujukan `LESSONS.md` §10/§11/§14 ditandai "proyek induk" (berkas repo ini hanya §1–§8).

### Bukti DoD Fase 3

| Butir DoD | Bukti |
|---|---|
| 1. Non-publik tidak berubah | Browser mode demo: kode `readOnly:false`, petunjuk "percobaan 1", submit aktif, T1–T5 `Berhasil`, `/admin` + `/admin.csv` 200. Suite lama lulus tanpa ekspektasi dilonggarkan |
| 2. Rute penguji terkunci | Tanpa token `/admin`, `/admin.csv`, `/api/summary` → 401; token admin → 200; token peserta → 401 |
| 3. `POST /api/state` per slot | Tanpa token 401 · token P2 + kode P1 → 403 · token P1 + kode P1 → 200 |
| 4. `/api/whoami` | Non-publik `{publik:false}` · publik + token `{publik:true,kode:"P1"}` · publik tanpa token 401 |
| 5. Smoke test internet | `https://boxes-rss-waterproof-immediate.trycloudflare.com`: kode terkunci `P1`, `?t=` hilang, T1–T5 `Berhasil` (jalur `1>2`, `1>2>3`, `2>1`, `2>3`, `3>1`), 5 follow-up, `percobaan 1`, `/admin` memuat P1 + DRAFT, `/admin.csv` 200 lewat klik tautan relatif, **0 error console, 0 respons ≥ 400** |
| 6. Tanpa cloudflared | `CLOUDFLARED=/tmp/tidak-ada node server.mjs --public` → dua perintah manual tercetak (cloudflared + `ssh -R`), server tetap jalan lokal |
| 7. `--public --demo` | `Mode demo tidak boleh dipublikasikan.` + exit 1 |
| 8. Empat notice | Tercetak saat `--public`: laptop jangan sleep · koneksi hidup · jangan restart server · tunggu 10–15 detik sebelum membuka tautan (keempat dari uji manual pemilik) |
| 9. Kebersihan | Tidak ada `package.json`; 0 path `/mnt/` di berkas kiriman selain 2 kandidat literal di `tools/tunnel.mjs`; `scripts/tunnel.ps1` ASCII murni (0 byte >127); 0 token di ketiga `config.json` |
| 10. WSL + Windows | Suite lulus di WSL (`node v24.20.0`) dan Windows-native (`node.exe v26.13.0`) |
| Tambahan: token salah tidak menimpa cookie | `?t=salah` → nilai cookie `fut_t` identik sebelum/sesudah |
| Tambahan: peserta tanpa token | Pesan "Tautan ini tidak lengkap atau sudah tidak berlaku. Minta tautan baru ke penguji." tampil, submit nonaktif, tanpa throw |

---

## FASE 4 — Tampilan Maze, input auto-isi, jelajah bebas (2026-12-11, `feat/tampilan-maze`)

Spec: `docs/specs/2026-12-11-tampilan-maze-design.md` · Rencana: `.ai/IMPLEMENTATION-PLAN.md` Fase 4
· Referensi visual: `.playwright-mcp/maze*.png` (di luar repo)

Keputusan pemilik (2026-12-11): **1 worker**. Tanpa worktree — satu branch di checkout yang sama
(`LESSONS.md` §8). Briefing pra-eksekusi dan review dijalankan di panel herdr terpisah.

### Worker 1 — tampilan Maze (`feat/tampilan-maze`)

| Task | Status | Bukti |
|---|---|---|
| 4.1 `logic.js`: `freeroam` + baris `BEBAS` | selesai | `91285d7`; `OK check` / `OK check-map` |
| 4.2 `build-map.mjs`: `nilaiContoh` | selesai | `8b7ce9d`; bentuk lama `{nama,jenis}` tak berubah |
| 4.3 Lembar misi per tugas | selesai | `a10c946`; `#btnMulai` pindah ke lembar, `#startPrompt` + topbar dibersihkan |
| 4.4 Dock instruksi tidak menutup sendiri | selesai | `588a873`; bug Fase 2 (poin 6) mati |
| 4.5 Kolom teks terisi sekali klik | selesai | `6017c38`; tombol tetap aktif, klik ulang idempoten |
| 4.6 Lembar kiri follow-up + kuesioner | selesai | `ebb7efe`; `bagianTampil(3) = [2,3]`, fokus ke radio |
| 4.7 `?mode=freeroam` | selesai | `d7d0caa` + `b188ca4` (pulih muat ulang + dock disembunyikan) |
| 4.8 Config + asersi + verifikasi peramban | selesai | `3a6e0aa`; `tampilan` pensiun, `nilaiContoh` masuk config |

Laporan worker: `/tmp/opencode/fut/laporan-fase4.md` (8 blok, satu per task).

Briefing pra-eksekusi (ORCHESTRATION.md §4): dikirim ke panel herdr `worker-maze` 2026-12-11.
Vonis reviewer: **perlu revisi**. 16 temuan diterima semua; rencana direvisi (lihat tabel
disposisi di `.ai/IMPLEMENTATION-PLAN.md`). Yang paling berdampak: `setLocked()` masih menyentuh
`#startPrompt`, `clickHotspot` memakai `taskById(BEBAS).goal`, `frameId` freeroam `null`, dan
asersi `AGENTS.md` yang tak boleh disentuh worker.

### Planner — Fase 4

Verifikasi mandiri 2026-12-11 (bukan percaya laporan worker). Semua lewat peramban nyata
(Playwright MCP + Chromium `/usr/bin/chromium` headless, `node server.mjs --demo --port 8099`),
skrip: `.playwright-mcp/f4-*.png`.

| Butir DoD | Bukti |
|---|---|
| 1 Lembar misi per tugas | `#kartuMisi` 640×720 (50% dari 1280) di `x=0`; `#btnMulai` di dalamnya; `#startPrompt` null; `stage` mulai `x=656` lebar 608 |
| 2 Dock tidak menutup sendiri | Mulai → `#dockPil` 338×101 terbuka; "Sembunyikan" → 172×70; "Tampilkan" → 338×101. `config.tampilan` tak dibaca |
| 3 Kolom auto-isi | Klik → `Kotak Cari: sepatu (terisi)`, `#srStatus` terisi, klik ulang tetap 1 entri, tombol aktif; rekaman `{terisi:true, nilai}` masuk `session.tugas` |
| 4 Lembar kiri 50% | Follow-up: kartu 640×720 `x=0`, backdrop `inset:0`, `#stage` `inert`, fokus radio FU1. Kuesioner: `[data-step=3]` 640×720 tapi `[data-step=2]` tetap tampil, `#stage` `inert` |
| 5 Freeroam | `?mode=freeroam` → kartu "Jelajah bebas"/"Tanpa tugas"; "Mulai menjelajah" → `tugasAktif.id="BEBAS"`; "Selesai menjelajah" → kuesioner (tanpa follow-up); CSV baris `P3,BEBAS,Bebas,,7.7,1,...freeroam` |
| 6 Muat ulang | Sebelum Mulai → lembar misi T1; di tengah tugas → misi sembunyi, dock hidup, `stage` tak `inert`, `tugasAktif="T1"`; semua tugas selesai → "Semua tugas selesai" + hanya "Lanjut ke Kuesioner" |
| 7 Suite | `OK check` / `OK check-map` di WSL node v24.20.0 **dan** Windows `node.exe` v26.13.0 |
| 8 Peramban nyata | 10 butir Task 4.8 lulus; **0 error console, 0 respons ≥ 400** |
| 9 Dependency/gerbang | Diff branch tak menyentuh `server.mjs`, `tools/tunnel.mjs`, `/admin`, `AGENTS.md`, `docs/*`, `README.md` |
| 10 Dokumen | Planner, dikerjakan setelah bagian ini |

**Cacat yang ditemukan Planner saat verifikasi (tidak tertangkap suite, tidak tertangkap review
difftop-down) — dua perbaikan integrasi:**

1. **Pentinge (sudah diperbaiki, `f61d07f`)** — `renderTask()` memakai `session.ui.tugasSelesai`
   (id tugas yang baru selesai) sebagai penanda "semua tugas selesai". Setelah follow-up T1
   ditutup, tombol `#btnLanjutKuesioner` (teks "Lanjut") **tampil di lembar misi T2–T5**, dan
   fokus mendarat di sana. Predikat kini `kartuAwal(...) === "selesai"`. Dua asersi tes yang
   mengunci perilaku keliru itu diganti.
2. **Minor (sudah diperbaiki, `5313424`)** — `demo/config.json` sudah punya `nilaiContoh: "sepatu"`
   tapi `demo/prototype-map.json` belum dibangun ulang, jadi kolom contoh jatuh ke fallback
   "Contoh Kotak Cari". `nilaiContoh` disisipkan ke peta demo.

Observasi (di luar lingkup Fase 4, ada juga di `master`): setelah kuesioner dikirim, muat ulang
memutar kuesioner lagi karena `ui.step` yang ter-POST masih 3. Perilaku lama, tidak diperbaiki di
sini.

---

## FASE 5 — Demo berisi prototipe FigCraft, tautan freeroam publik, timer jelajah bebas (2026-12-11, `feat/fase-5`)

Spec: `docs/specs/2026-12-11-demo-fig-freeroam-publik-design.md` · Rencana: `.ai/IMPLEMENTATION-PLAN.md` Fase 5

Keputusan pemilik (2026-12-11): **2 worker + git worktree**; Planner commit setelah DoD terverifikasi;
dokumentasi (`README.md`, `docs/*`, `AGENTS.md`) hanya Planner.

| Pemilik | Branch | Worktree | Panel | Berkas |
|---|---|---|---|---|
| Worker 1 | `worker/5-klien` | `../wt-worker-1` | `worker-klien` (`wM:pB`) | `server.mjs`, `public/app.js`, `tests/check.mjs` |
| Worker 2 | `worker/5-demo` | `../wt-worker-2` | `worker-demo` (`wM:pC`) | `demo/**`, `tools/raw/**`, `tests/check-map.mjs` |
| Planner | `feat/fase-5` | checkout ini | `wM:p6` | `README.md`, `docs/**`, `AGENTS.md`, `.ai/**`, integrasi |

### Worker 1 — klien & jalur publik (`worker/5-klien`)

| Task | Status | Bukti |
|---|---|---|
| 5.1 Tautan freeroam di jalur publik | selesai | `barisTautanSlot`/`daftarTautanHtml` diekspor; `--public` cetak 2 tautan/slot; `/admin` memuat `mode=freeroam`. `OK check` |
| 5.2 `config.server.hasil` menentukan berkas hasil | selesai | `pathHasil`; E2E POST → `data/uji-hasil-config.json`; absolut ditolak. `OK check` |
| 5.3 Timer disembunyikan di jelajah bebas | selesai | `#timer` hidden di freeroam, tampak di expert; `RUN_BROWSER=1` → `BROWSER OK` |
| — dock instruksi tak memblokir hotspot (temuan E2E) | selesai | `#dockPil` kanan-bawah + `pointer-events:none`/`button:auto`; `OK check` |

### Worker 2 — demo FigCraft (`worker/5-demo`)

| Task | Status | Bukti |
|---|---|---|
| 5.4 Dokumen FigCraft demo + aset | selesai | `demo/demo-futsal.figcraft`; 7 PNG 1440×900; `demo/demo-fig.json`. `export-frames` → 7 frame, 7 PNG |
| 5.5 Config demo, peta dibangun ulang, check-map | selesai | `demo/config.json` (5 tugas, `cocok:"catatan"`, `server.hasil`); peta 7 frame/17 hotspot/1 input/1 buntu; B2 diperkuat. `OK check-map` |

### Planner — Fase 5

| Task | Status | Bukti |
|---|---|---|
| 5.6 Dokumentasi + asersi `agentsDoc` | selesai | README, PANDUAN-SETUP, PANDUAN-SESI, AGENTS (Q9/Q11/Q12/Q14, §5, §8.2/§8.4); asersi `agentsDoc` + demo konsisten. `OK check` |
| 5.7 Integrasi, verifikasi, status | selesai | lihat blok verifikasi di bawah |

### Verifikasi integrasi Fase 5 (Planner, 2026-12-12)

- Suite WSL (`node v24.20.0`): `OK check` + `OK check-map`; `RUN_BROWSER=1` → `BROWSER OK 1366x768; console errors=0`.
- Suite Windows (`node.exe v26.13.0`): `OK check` + `OK check-map`.
- `--public` (PUBLIC_BASE, tanpa cloudflared): 5 slot × 2 tautan (pemula + jelajah bebas, token sama) + 1 admin.
- E2E Playwright (demo, `--mode=expert`): T1–T5 semua `Berhasil`, `jalur_cocok: true` (T2 lewat overlay), T4 `Catatan="Tolong siapkan bola"`, 0 error konsol, 0 respons ≥ 400; CSV mock: `Mode_sesi=expert`, `Input_nilai=Catatan=Tolong siapkan bola`.
- E2E Playwright (demo, `--mode=freeroam`): `#timer` `display:none` sebelum & sesudah "Mulai menjelajah"; baris `BEBAS` `Mode_sesi=freeroam`, `waktu_detik` terisi; 0 error.
- `build-map` dijalankan ulang dari `demo/demo-fig.json` → peta identik selain `generated`.
- Sesi demo menulis `data/demo-results.json`; `data/results.json` tidak berubah.
- Temuan yang diperbaiki saat integrasi: (1) tes browser W1 klik `#btnMulai` dua kali; (2) E2E 5.2 menghapus `data/demo-results.json` → dipindah ke `data/uji-hasil-config.json`; (3) dock instruksi menutupi hotspot kiri-bawah (lihat baris W1); (4) asersi `pathHasil` tak portabel Windows (`/` vs `\`) → `path.join`.

Commit Fase 5 di `feat/fase-5`: `c652500` fix freeroam · `c5b1bc1` docs Fase 4 · `aece20c` desain Fase 5 · `99ebbd6`/`e032bd3`/`e45614f` rencana · `6418861`+`cb0d291` W1 · `cc50648`+`d8ff6c6` W2 · `e7e7b06` docs · `345fa91` dock. Tidak ada push.

Briefing pra-eksekusi (ORCHESTRATION.md §4): terkirim 2026-12-11 ke `worker-klien` (`wM:pB`) dan
`worker-demo` (`wM:pC`); kritik masuk 2026-12-11/12.
Vonis reviewer: **rencana dieksekusi setelah 5 koreksi** — (1) dump demo pindah ke `demo/demo-fig.json`
(`tools/raw/*` di-ignore); (2) overlay `07 Menu` jadi frame 1440×900 + kartu 600×400 (klien memaksa
`#frameImg` selebar `viewBox`); (3) "Catatan" wajib ber-interaksi loop-diri ke `04` agar `cocok` bisa
jadi input; (4) T2 memakai tautan "Pembayaran" baru di `07 Menu` → `05` (rute terpendek lewat overlay,
`jalur_cocok` jujur); (5) tes 5.3 membandingkan freeroam vs **expert**, bukan pemula (CSS Fase 4
menyembunyikan timer di pemula). Tambahan: `depth: 6`, hapus frame bawaan `file.new`, B2 diperkuat
(`targetLuarPeta === 1`, `target === null` non-input, keterjangkauan BFS), urutan 5.4→5.5 diatur agar
tak ada jendela PNG hilang.

## FASE 6 — Verifikasi ujung-ke-ujung 3 mode (LAN + publik) & penyegaran dokumentasi (2026-12-12)

Diminta pemilik: uji dari nol (run + setup), lalu jalankan **tiga mode** secara lokal **dan** lewat
internet (tunnel), dikemudikan agen dari browser yang terlihat; baru audit dokumentasi.

### Setup dari nol (mengikuti `docs/PANDUAN-SETUP.md`, pakai `demo/`)

| Langkah dokumen | Hasil |
|---|---|
| `node -v` (≥ 20) | `v24.20.0` (WSL) dan `node.exe v26.13.0` (Windows) |
| `build-map` ulang | peta identik dengan `demo/prototype-map.json` selain `generated`; 7 frame / 17 hotspot / 1 target luar peta |
| `export-frames` | `OK export-frames: 7 frame, 7 PNG` |
| `node server.mjs` tanpa peta | berhenti dengan pesan jelas: `Peta prototipe tidak ditemukan di …/public.` |
| Resep publik tanpa internet (3 varian) | `--public --demo` ditolak (`Mode demo tidak boleh dipublikasikan.`); `PUBLIC_BASE` → URL sendiri; `CLOUDFLARED=/tmp/tidak-ada` → dua perintah manual |

Tidak ada berkas baru yang perlu ditambah untuk setup demo.

### Uji 3 mode — lokal (`node server.mjs --demo`, Brave 159/Windows, non-headless via CDP 9333)

| Mode | Bukti |
|---|---|
| `expert` | chrome uji tampil (`#timer block`, `#chips flex`, `#btnSorot block`); T1–T5 `Berhasil`, `jalur_cocok=true`; T4 `Catatan="Tolong siapkan bola"`; follow-up 3 jawaban/tugas; 0 error konsol |
| `pemula` | `body.mode-pemula`; `#timer/#chips/#btnSorot none` saat tugas; label jadi `Sudah selesai`/`Lewati tugas`; T3 `Gagal via manual` + `jalur_cocok=false`; sisanya `Berhasil`; 0 error |
| `freeroam` | kartu `Jelajah bebas` + `Mulai menjelajah`; `#timer none`; 6 klik jelajah; baris `BEBAS`/`Bebas`/`mode_sesi=freeroam`, `waktu_detik=2.5`, tanpa follow-up; 0 error |

### Uji 3 mode — publik (cloudflared quick tunnel)

`node server.mjs --public --prototype-dir demo --config demo/config.json` → `https://receivers-maine-encoding-booth.trycloudflare.com`.
Token per slot: `?t=` — kode terkunci (`P1`/`P2`/`P3`, readOnly), `/admin` tanpa token `401`,
`/admin.csv` tanpa token `401`, 7/7 PNG frame `200`. Ketiga mode lulus seperti di lokal (pemula
`Gagal via manual`, expert `jalur_cocok=true`, freeroam baris `BEBAS`), 0 error nyata — `ERR_ABORTED`
yang muncul hanya artefak reload skrip uji, bukan app. `/admin` penguji menampilkan tiga tautan
per slot.

### Temuan & perbaikan

1. **`/admin` LAN hanya mencetak 2 tautan mode** (`pemula`, `expert`) padahal README, AGENTS §5, dan
   PANDUAN-SESI menjanjikan tiga (termasuk `freeroam`) — tautan freeroam hanya muncul di jalur
   publik. Diperbaiki di `server.mjs` + asersi regresi `tests/check.mjs`.
2. **AGENTS.md Q12** menyebut "tombol *Isi contoh*" padahal tidak ada tombol: kolom terisi saat
   peserta mengkliknya. Teks dikoreksi.
3. **Screenshot README usang** — masih prototipe placeholder `DEMO 02`, admin hanya 2 tautan.
   Keempat gambar diregenerasi dari demo FigCraft sekarang (`01`–`04`, 1366×768/900).
4. **Perilaku ringkasan belum terdokumentasi**: `computeSummary` memakai **percobaan terakhir** per
   kode sementara `admin.csv` memuat semua percobaan. Ditambahkan ke README dan PANDUAN-SESI §3.
5. `PANDUAN-SETUP` "Uji jalur publik" menyebut `/admin` "menampilkan keduanya" → jadi "ketiganya".

Suite setelah perubahan: `OK check`, `OK check-map`.

## FASE 6 — Dashboard reporting interaktif + Export PDF (2026-12-12)

Spec: `docs/specs/2026-12-12-reporting-dashboard-export-pdf-design.md`
Plan: `.ai/IMPLEMENTATION-PLAN.md` → FASE 6.

### Worker 1 — server (`feat/report-server`, `wt-6-server`)

| Task | Status | Bukti |
|------|--------|-------|
| A1 `GET /api/report` + gating token penguji | selesai | `49c62fc`; `tugas = config.tugas.items` penuh; `/api/report` masuk `ruteAdmin` (401 tanpa token, 401 token peserta, 200 token admin) |
| A2 shell `/admin` (`#laporanApp`, `#cetakLaporan`, `admin.js`, `admin.css`) | selesai | `60ae9bf`; `links`/`Tautan sesi`/3 tautan mode/`/admin.csv`/publik `t=ADM`+per-slot tetap utuh |
| A3 verifikasi suite | selesai | `OK check` + `OK check-map`; `git status --short` bersih |

Blokir: nol. Catatan: `public/admin.js`/`.css` dan `public/logic.js` helper Fase 6 milik Worker B — belum ada di worktree ini (sah, tes hanya memeriksa string shell).

### Worker 2 — dashboard (`feat/report-dashboard`, `wt-6-dashboard`)

| Task | Status | Bukti |
|---|---|---|
| B1 Helper murni + tes | selesai | `pilihSesi` (BEBAS dipertahankan), `sesiTerakhirPerKode`, `urutkan`, `namaMode`, `persen`, `detailPartisipan` (`bebas` objek/`null`), `ringkasPerTugas(records,tugas)` tanpa `summary`, `modelLaporan` (`null` bila seleksi kosong, `sesiTerakhirPerKode` sebelum filter). Commit `be67156`. |
| B2 `admin.css` dashboard + cetak | selesai | `@page` A4, `@media print`, `#cetakLaporan`, `print-color-adjust: exact`, `thead` header-group, `.cetak-watermark`/`.cetak-footer` `position: fixed`, responsif 900/480px. Commit `2d73647`. |
| B3 `admin.js` Ringkasan + Per Tugas | selesai | `fetch("/api/report")`, tab `[data-tab]`/panel, sidebar `[data-tugas-id]`, tabel respons `[data-tabel="respons"]` + sort/filter, blok Jelajah Bebas, blok 401. Semua teks data via `textContent`; satu `innerHTML = LOGO_SVG`. Commit `2bdd465`. |
| B4 Per Partisipan | selesai | Master-detail `[data-kode]` percobaan terakhir, identitas, kartu tugas (input/jalur/kesalahan per kategori), kuesioner, komentar, kartu BEBAS, navigasi Sebelumnya/Berikutnya, filter mode termasuk `tanpa mode`. Commit `0696e10`. |
| B5 Seleksi + cetak | selesai | Panel `[data-pilih-kode]`/`[data-pilih-id]` dari `records` (termasuk P0), tombol `#btnUnduhPdf` nonaktif bila kosong, `modelLaporan` → `#cetakLaporan` **diperbarui tiap seleksi berubah**, watermark/footer/disklaimer/DRAFT, `document.title` disanitasi + `requestAnimationFrame` + `window.print()`, pulihkan judul di `finally`. Commit `2c97bdb`, `07db413`. |
| B6 Verifikasi worktree | selesai | `OK check-admin-logic`, `node --check public/admin.js` + `public/logic.js` exit 0; regresi `OK check` + `OK check-map`. |

Bukti tambahan (harness Playwright headless, data demo sintetis + string `<img src=x onerror=…>`):

- 3 tab tampil; Ringkasan 67% / 3 partisipan; Per Tugas 3 baris respons untuk T1; filter mode `freeroam`→P2, `pemula`→P1, `tanpa mode`→P0.
- Per Partisipan P1 (percobaan 2) merender komentar/input berbahaya sebagai teks; `img` di panel = 0, `window.__xss` = 0.
- Seleksi `P1`+`T1` → `#cetakLaporan` hanya memuat P1/T1; P0/P2/T2 tidak ada; footer `with ♥ Dhiar Harianto …`, watermark, disklaimer DRAFT ada; `window.print` terpanggil sekali; judul `Laporan-Usability-FutsalKu-2026-12-12` lalu dipulihkan.
- Emulasi print: `#laporanApp` `display:none`, `#cetakLaporan` `display:block`, `.cetak-footer`/`.cetak-watermark` `position:fixed` (perbaikan specificity `#cetakLaporan > *:not(...)`), `thead` `table-header-group`; `page.pdf` = 3 halaman, 96 KB.

Catatan untuk planner E2E:

- Verifikasi ulang berulangnya footer/watermark di halaman 2+ lewat `page.pdf` + ekstraksi teks (di worktree ini berkas PDF host tidak terjangkau PdfCraft).
- Mode publik: `admin.js` memakai cookie `fut_t` (di-set `/admin?t=`), bukan token di URL; 401 menampilkan pesan "sesi penguji berakhir".
- `sesiTerakhirPerKode` sebelum filter tugas (spec §13): attempt terakhir tanpa tugas terpilih dapat menghasilkan section partisipan tanpa baris tugas; UI menampilkan "Tidak ada tugas terpilih atau tercatat pada sesi terakhir."

### Planner — integrasi Fase 6 (2026-12-13)

- Merge lokal `feat/report-server` (`c89daff`) + `feat/report-dashboard` (`7f05f5a`) ke `master`;
  worktree `wt-6-server`/`wt-6-dashboard` + branch dihapus setelah verifikasi.
- Suite: `OK check`, `OK check-map`, `OK check-admin-logic`; `node --check` server/logic/admin exit 0.
- E2E Brave headless (CDP 9336, `--demo` 8098, data sintetis termasuk rekaman lama tanpa mode):
  3 tab; filter `freeroam` → 1 partisipan; seleksi kosong → tombol PDF mati; seleksi `P1`+`T1`
  → `#cetakLaporan` hanya P1/T1; `window.print` 1×; XSS `<img src=x onerror=…>` tampil sebagai teks;
  emulasi cetak menyembunyikan dashboard; `page.pdf` A4 = 3 halaman 63 KB (watermark/footer
  berulang tiap halaman, diverifikasi render PdfCraft); 0 error konsol.
- Perbaikan pasca-review visual: header statis ganda dibuang (`#tautanSesi`), tombol "Muat ulang"
  terlihat, panel seleksi tidak dibangun ulang tiap klik.
- Bug proses: PDF sempat diuji setelah `emulateMedia("screen")` → PDF memuat dashboard. Skrip E2E
  diperbaiki; PDF final hanya dari media cetak.
- Dokumentasi: `README.md`, `docs/PANDUAN-SESI.md`, `.ai/{DESIGN,APP-FLOW,TRD}.md` diperbarui;
  `assets/readme/04-admin.png` disegarkan (1366×900).
- Commit lokal (tanpa push): `git log --oneline` — lihat commit `merge:` Fase 6 dan commit planner.

### Planner — tindak lanjut umpan balik pengguna (2026-12-13)

- **Layout:** akar masalah = dua batas lebar (style shell `body max-width:1100px` + `#laporanApp`
  1180px). Fix: batas `body` dihapus dari shell, `#laporanApp`/`#tautanSesi` jadi maks 1600px +
  padding fluid. Terukur: jendela 1521px → konten 1441px (dulu ~1024px, rata kiri).
- **Footer PDF vs teks panjang:** `position: fixed; bottom:-16mm` gagal (halaman 3+ footer naik
  menimpa isi). Diganti footer di `<tfoot>` tabel pembungkus `#cetakLaporan`; watermark tetap
  `fixed`. Uji 6 partisipan + komentar panjang → PDF 7 halaman; footer berulang di tiap halaman,
  isi berhenti di atasnya (verifikasi render PdfCraft halaman 1-7).
- Regresi statis: `tests/check-admin-logic.mjs` memeriksa `el("tfoot")`, `.cetak-tabel`,
  `tbody > tr { break-inside: auto }`, dan larangan `.cetak-footer { position: fixed }`.
- Suite tetap hijau: `OK check`, `OK check-map`, `OK check-admin-logic`; `node --check` exit 0.
- Browser demo (non-headless, profil temp) + server `--demo --port 8090` dibiarkan jalan untuk
  pengguna; data demo P1..P3 dipulihkan setelah uji PDF panjang.

### Planner — audit dokumentasi + uji ulang penuh (2026-12-13)

- README: bagian **Akses publik (opsional)** dipindah ke bawah Instalasi (di atas Tangkapan layar);
  daftar isi disesuaikan. Klaim "tidak ada `npm install` sama sekali" dihapus (diganti "Node.js ≥ 20
  — sudah terpasang? Cek versinya"), dan "tidak ada VPS dan tidak ada npm" → "Tidak ada VPS".
- `assets/readme/04-admin.png` disegarkan dari layout baru (1366×900).
- `docs/PANDUAN-SESI.md`: "tabel `/admin`" → "ringkasan `/admin`". `docs/PANDUAN-SETUP.md`: baris
  hasil menyebut dashboard + export PDF.
- Uji ulang: `OK check`, `OK check-map`, `OK check-admin-logic`; `RUN_BROWSER=1` (headless 9337)
  `OK check`; E2E admin sintetis (3 halaman PDF 63 KB) `E2E ADMIN OK` — footer `static` di
  `<tfoot>`, watermark `fixed`, 0 error konsol. Data demo P1..P3 dipulihkan setelah uji.

## FASE 7 — Heatmap klik per tugas (Fast MVP 2026-12-15; sisa dituntaskan di FASE 8)

Arahan pemilik: delivery cepat untuk live demo — fokus "heatmap tampil di `/admin`"; sisa fitur
dicatat untuk lanjutan. Dikerjakan native oleh Planner, tanpa commit/push.

### Selesai (MVP)
- Rekam klik di `public/app.js`: `catatKlik()` untuk `hotspot`/`buntu`/`meleset` (via `clickHotspot`)
  dan `input` (via `isiContoh`); `klik[]` + `klik_dipotong` di record tugas; cap `KLIK_MAKS=1500`;
  `startTask` (2 cabang) init `klik: []`; `restoreSession` menormalkan `tugas[].klik`.
- `public/logic.js`: `heatmapPerTugas(sesi, tugasId)` murni, urut frame, buang titik non-finite.
- `public/admin.js` + `admin.css`: `fetch /api/prototype` → `state.peta`; seksi "Heatmap klik" di tab
  **Per Tugas** — chip frame + `<canvas>` (PNG frame + titik radial ramp biru→merah, `lighter`) +
  `[data-heatmap-jumlah]` (`n` + rincian jenis). Agregasi ikut `state.seleksi.kode` (sesi terakhir per kode).

### Bukti
- Suite: `OK check`, `OK check-map`, `OK check-admin-logic`, `OK check-heatmap-logic`;
  `node --check` app/logic/admin exit 0.
- Brave headless (CDP 9333) terhadap `node server.mjs --demo --port 8089`, data seed P1/P2:
  8/8 cek PASS — klik terekam `meleset,hotspot`; 2 chip (Frame 3=5, Frame 12=3); kanvas PNG ~75 KB;
  ganti frame 12 → 3 klik; 0 error konsol. Seed `data/demo-results.json` dihapus setelah uji.

### Dituntaskan di Fase 8 (2026-12-19)
1. [x] Heatmap di **cetak/PDF** (7.6) — preload `muatGambar` + cache dataURL + sprite gradien.
2. [x] A11y lanjutan (`aria-pressed`, `role="img"`/`aria-label`, `alt`), rekam klik overlay-close.
3. [x] E2E 3 mode (expert/pemula/freeroam) + regenerasi `assets/readme/04-admin.png` + README/PANDUAN-SESI.
4. [ ] (Opsional, belum) heatmap per partisipan di tab Per Partisipan.

### Catatan desain
- Seleksi partisipan kosong → pesan "Pilih minimal satu partisipan" (bukan "semua"), sengaja
  berbeda dari `pilihSesi([])`=semua demi menghindari bocor data.
- Asumsi: PNG frame seukuran `viewBox` (1440×900) — ditandai komentar di `gambarHeatmap`.

## FASE 8 — Worker 1 (Fase 8) (`feat/fase8-data`, `wt-8-data`)

| Task | Status | Bukti |
|------|--------|-------|
| 8.1 rekam `t`, `target`, `tutup-overlay` | selesai | `catatKlik(frame, point, jenis, target = null)` menambah `t: Date.now() - active.mulai_tugas` + `target`; `clickHotspot` meneruskan `hotspot.target`; `#overlayClose` merekam `tutup-overlay` di pusat tombol via `toFrameSpace` + `save()` sebelum pindah frame. `node --check public/app.js` exit 0. |
| 8.2 fungsi murni metrik klik + SUS | selesai | `public/logic.js`: `RAGE_MIN=3`, `RAGE_JEDA_MS=1000`, `RAGE_JARAK=40`, `targetDiharapkan`, `firstClickPerTugas`, `rageClickPerTugas`, `skorSus`, `gradeSus`, `ringkasSus`. Tes `tests/check-fase8-logic.mjs` (ditulis dulu, merah, lalu hijau): SUS 100/0/50/75, jawaban hilang/range/desimal/string/9 item, semua batas grade, first-click benar/salah/rekaman lama tanpa target/tanpa `t`/titik rusak, rage 3=1, 2=0, jeda>1000=0, jarak>40=0, 4 klik=1 klaster, beda frame tak digabung, `ringkasSus` aktif/nonaktif/kosong. Asersi statis `app.js`: `t: Date.now() - active.mulai_tugas`, `hotspot.target`, `tutup-overlay`, `overlayClose`, signature `catatKlik`. |
| 8.3 template & config SUS | selesai | `templates/kuisioner-sus.json` baru (`jenis:"sus"`, skala 1–5, `instruksi`, 10 item `SUS1..SUS10` baku Indonesia, ganjil positif/ganap negatif); `demo/config.json` → `kuesioner.jenis:"sus"` + 10 item sama. `templates/kuisioner.json` (`baku-7`) tidak disentuh. |

### Verifikasi
- `OK check`, `OK check-map`, `OK check-admin-logic`, `OK check-heatmap-logic`, `OK check-fase8-logic`; `node --check public/app.js public/logic.js` exit 0.
- Data lama tanpa `t`/`target`/`klik` aman: metrik melewati field hilang, `firstClick` menganggap `target == null` cocok, `rageClick` melewati klik tanpa `t`/`x`/`y`.

Blokir: nol. Catatan: `firstClickPerTugas` membulatkan `rate` 2 desimal (`round`), `rataDetik` 1 desimal (`bulat1`); `skorSus` 1 desimal. `innerHTML`/file admin/server/tools tidak disentuh.

## FASE 8 — SUS + First-click + Rage-click + tuntas Fase 7 (2026-12-19)

### Worker 2 — admin (`feat/fase8-admin`, `wt-8-admin`)

- **Selesai (Task 8.4):**
  - `public/admin.js`: impor `targetDiharapkan, firstClickPerTugas, rageClickPerTugas, ringkasSus`;
    `state.config` dari `/api/config` (try/catch → null); helper `sesiTerpilih()` + `sesiLaporan()`.
  - Tab **Per Tugas**: `seksiMetrikKlik` — `[data-metrik-first="<id>"]` (rate, benar/total, rata dtk;
    fallback "belum ada klik terekam" / "Pilih minimal satu partisipan.") + `[data-metrik-rage="<id>"]`
    (`Rage-click N×`); reset `state.heatmapFrame` saat ganti tugas.
  - Tab **Ringkasan**: section `[data-sus]` + `[data-sus-skor]` + tabel per partisipan bila SUS aktif;
    bila tidak → `p.muted[data-sus-nonaktif]` "Skor SUS belum aktif (kuesioner bukan jenis sus)."
  - **7.6 Heatmap cetak**: `gambarHeatmap` async + cache `muatGambar` + sprite gradien 128×128
    (`lighter`, `onerror` → latar gelap + titik); `siapkanHeatmapCetak()` async dengan
    `state.heatmapCetak` (`Map tugasId::frame → {dataUrl,jumlah,rinci}`) + signature cache; dipanggil
    di `muat()`, `pilihanBerubah().then(perbaruiDokumen)`, dan `await` di `cetakSekarang()`.
    `bangunDokumen` menambah section `[data-heatmap-cetak]` berisi `<figure>` `img[src=dataUrl][alt]`
    + `figcaption`, plus `[data-sus-cetak]` dan `[data-metrik-cetak]` (pakai `sesiLaporan()`).
  - **A11y**: chip `aria-pressed`, canvas `role="img"` + `aria-label` deskriptif.
  - `public/admin.css`: gaya `.metrik-klik`, `.sus`, `.heatmap-cetak-item`, aturan print
    `break-inside: avoid` untuk figure/tabel SUS/metrik.
  - `tests/check-fase8-admin.mjs` (statis + `node --check` via spawnSync).
- **Bukti:** `node --check public/admin.js` exit 0; `OK check-fase8-admin`; regresi
  `OK check-admin-logic`, `OK check-heatmap-logic`. Suite `check-fase8-logic.mjs`/E2E dijalankan
  Planner setelah merge Worker 1 (worktree ini belum punya fungsi baru di `public/logic.js`).

## FASE 8 — Planner: integrasi, E2E, dokumen (2026-12-19)

- Merge lokal `feat/fase8-data` + `feat/fase8-admin` ke `master` (tanpa push). Perbaikan Planner
  pasca-merge: `rageClickPerTugas` mengklaster per sesi (t relatif tiap partisipan; test lintas
  sesi ditambah) dan `ringkasSus` mengembalikan `grade` string + `label` (bukan objek).
- Suite hijau: `OK check`, `OK check-map`, `OK check-admin-logic`, `OK check-heatmap-logic`,
  `OK check-fase8-logic`, `OK check-fase8-admin`; `node --check` app/logic/admin exit 0.
- E2E Brave headless (CDP 9339, `--demo --port 8091`): P1 expert (3 rage meleset + hotspot
  bertarget, 5 tugas, SUS netral=50), P2 freeroam (3 klik `BEBAS`, SUS=100). `/api/report`:
  klik punya `t`+`target`; Ringkasan `75 / 100 · Grade B (Baik)`; Per Tugas
  `First-click benar 0% (0/1) · rata 0.1 dtk`, `Rage-click 1×`; heatmap 4 klik (3 meleset ·
  1 hotspot), chip `aria-pressed`, canvas `role=img`+`aria-label`; cetak memuat img heatmap
  `data:image/png`, `[data-sus-cetak]`, `[data-metrik-cetak]`, dashboard `display:none`;
  `page.pdf` 115.776 byte `%PDF`; 0 error konsol. `data/demo-results.json` dipulihkan dari backup.
- Dokumen: `README.md`, `docs/PANDUAN-SESI.md` (bagian "Cara membaca metrik Maze-style"),
  `.ai/DESIGN.md`, `.ai/APP-FLOW.md`, `assets/readme/04-admin.png` (Per Tugas + heatmap +
  metrik klik), centang Fase 8 di `.ai/IMPLEMENTATION-PLAN.md`.
- Worktree `wt-8-data`, `wt-8-admin` + branch `feat/fase8-*` dihapus. Tidak ada commit/push remote.

## FASE 9 — Live demo statis (Planner, 2026-12-19)

- Branch `demo-live` (dari `master`, tanpa memodifikasi `master`); generator
  `scripts/build-demo-site.mjs` → `site/` (commit), `site-src/` (shim, banner, seed, shell).
- Shim `fetch` `/api/*` + localStorage (`demo-api.js`): `/api/config`, `/api/prototype`,
  `/api/whoami`, `/api/state` GET/POST, `/api/report` (computeSummary di browser). E2E pertama
  menemukan top-level await menunda pemasangan shim sebelum `app.js` → perbaikan
  `buatDemoFetchLazy` (pasang sync, aset dimuat saat pertama `/api/*`); test lazy ditambah.
- Banner MODE DEMO + `localStorage`, panel admin "Isi data contoh"/"Reset data demo"
  (dedupe `kode+mulai`), seed fiktif D1 expert 75 SUS / D2 freeroam 100 SUS, footer cetak
  "DEMO — data lokal browser", `/admin.csv` disembunyikan.
- Dokumen: `docs/LIVE-DEMO.md`, README (bagian Live demo), `docs/superpowers/plans/...`,
  spec `docs/specs/2026-12-19-live-demo-statis-design.md`.
- Verifikasi: 9 suite hijau (`check`, `check-map`, `check-admin-logic`, `check-heatmap-logic`,
  `check-fase8-logic`, `check-fase8-admin`, `check-demo-site`, `check-demo-api`,
  `check-demo-seed`); `node --check` 3 file demo OK; E2E Brave headless CDP 9340 (static
  server 8092): P1 expert 5 tugas + SUS → `/admin.html`, seed 3 record (idempoten),
  SUS/heatmap terisi, `/admin.csv` tersembunyi, footer cetak DEMO, PDF 279.517 byte `%PDF`,
  0 error konsol, reset kosong. Perbaikan shim re-build + suite OK.
- Belum push; `master` tidak disentuh. Worktree `wt-demo-live` dipakai untuk seluruh Fase 9.
- **Final review** (`ae76cd7` → `08483d9`): 2 Important fixed (POST/gabungSeed gagal tulis 507/-1 + pesan; filter record valid), **hapus `_redirects`** setelah menemukan loop 308 `/admin` di Cloudflare (pretty URL `admin.html`), docs/plan. Re-review scope: 3 addressed, 0 open, 3 minor ditunda (gabungSeed seed invalid, plan snippet stale, test assert build-only). Commit `0531ef9` (Fase 9 catatan). **Loop `/admin`:** `_redirects` `/admin -> /admin.html` 200 diakui penyebab 308 loop (`/admin` → `/admin.html` → `/admin`); dihapus (`747ef8a`), `/admin` sekarang 200 (title "Hasil — DRAFT (DEMO)"). Browser mungkin menyimpan 308: hard refresh/clear cookies domain.
- Verifikasi akhir: 9 suite hijau, `node --check` OK, E2E 29 ok 0 error.
- **Push:** `demo-live` → `origin/demo-live` selesai di `dc042a1` (master tidak disentuh). Worktree `wt-demo-live` dipegang untuk lanjutan/deploy.
