# STATUS — fig-usability-testing

Diperbarui: 2026-12-10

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

## Worker (arsip)

- **Worker A** (`worker/A-harness`, `../wt-fut-A`): A1 logic+F1–F3 · A2 server · A3 klien ·
  A4 ekspor CSV/markdown. Commit `3a4fde0`, `d827e51`, `6058f8a`, `c3c40d8`, `3609f13`,
  `1b83b17`, `ed678ac`, `8075db8`, `92f9b18`.
- **Worker B** (`worker/B-pipeline`, `../wt-fut-B`): B1 build-map+adaptor · B2 demo · B3 tools ·
  B4 docx · B5 validasi kontrak. Commit `c06bde4`, `fb99547`, `c98a482`, `d041e22`, `201f191`,
  `6466a2c`.