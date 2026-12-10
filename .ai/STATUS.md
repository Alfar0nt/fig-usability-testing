# STATUS — fig-usability-testing

Diperbarui: 2026-12-10

## Planner

- **Fase**: eksekusi. A1–A4 + B1–B5 selesai dan sudah di-merge ke branch `integrasi`;
  QC integrasi menemukan 5 cacat tampilan di sisi Worker A, sedang diperbaiki.
- **Kritik**: 12 temuan gabungan `fut-a`/`fut-b`, semuanya sudah masuk plan v2
  (tabel "Catatan Revisi" di `.ai/IMPLEMENTATION-PLAN.md`; amandemen spec §21.1).
- **Repo**: `fig-usability-testing`, remote `origin` terset. **Belum di-push.**
- **Branch**: `master` (dokumen) · `worker/A-harness` · `worker/B-pipeline` ·
  `integrasi` (gabungan A+B, tempat QC dan screenshot).
- **Worker**: `fut-a` (pane `wM:p9`, `../wt-fut-A`) dan `fut-b` (pane `wM:pA`,
  `../wt-fut-B`), tab `wM:t2` "FUT workers".
- **Dokumen milik Planner yang sudah jadi**: `AGENTS.md`, `README.md`, `LICENSE`,
  `config.json`, `docs/PANDUAN-SETUP.md`, `docs/PANDUAN-SESI.md`, `LESSONS.md`,
  `assets/readme/logo.svg`.
- **Berikutnya**: tunggu perbaikan A3 → ukur ulang 3 ukuran layar → ambil ulang 4 screenshot
  dari mode demo → P7 uji kering alur-dipandu → P8 bersihkan worktree.
- **Tidak akan dilakukan tanpa izin user**: `git push` ke remote.

## QC integrasi (Planner) — 2026-12-10

Dijalankan di branch `integrasi` dengan Brave headless CDP, 1366×768, mode `--demo`.

Sudah lulus:

- `node tests/check.mjs` → `OK check`; `node tests/check-map.mjs` → `OK check-map`.
- Demo menyelesaikan T1–T5, semuanya `Berhasil`, jalur layar benar, 0 error console,
  0 respons ≥ 400 (bukti: `data/results.json`).
- `/admin.csv` memuat `Jarak_hotspot_px` + `Kategori_klik`; `data/laporan.md` memuat `DRAFT`
  dan `area-tak-berfungsi`.
- `build-map` gagal keras (exit 1) dengan pesan jelas pada input rusak.
- `templates/Pedoman-Evaluasi-Usability.docx` 5.249 byte, 6 entri zip, memuat 7 bagian
  (Identitas, Skenario, Pelaksanaan, Effectiveness, Efficiency, Satisfaction, Rekomendasi).

Cacat yang dikembalikan ke Worker A:

1. Frame tidak terpusat (sisa ~455 px hanya di kiri).
2. Aksi tugas di bawah frame, bukan di topbar → skala 0,655 (referensi 0,732).
3. Timer terpotong (kotak kosong).
4. Masih ada scroll saat idle di 1366×768 dan 1366×657.

## Worker A (`wFUT-A`) — Harness & Ekspor

- **Worktree**: `../wt-fut-A` · **Branch**: `worker/A-harness`
- **Task**: A1 logic+F1–F3 · A2 server+rute+demo · A3 klien generik · A4 ekspor CSV/markdown
- **Status**: A1–A4 selesai (commit `3a4fde0`, `d827e51`, `6058f8a`, `c3c40d8`, `3609f13`),
  merge ke `integrasi` sukses. **Sedang mengerjakan perbaikan A3** (5 cacat QC di atas).

## Worker B (`wFUT-B`) — Pipeline Prototipe & Template

- **Worktree**: `../wt-fut-B` · **Branch**: `worker/B-pipeline`
- **Task**: B1 build-map+adaptor · B2 demo 3 frame · B3 tools+templates JSON · B4 docx kosong ·
  B5 validasi kontrak peta
- **Status**: B1–B5 selesai (commit `c06bde4`, `fb99547`, `c98a482`, `d041e22`, `201f191`,
  `6466a2c`), merge ke `integrasi` sukses, lolos QC tanpa temuan.