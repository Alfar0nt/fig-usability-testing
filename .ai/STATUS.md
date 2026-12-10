# STATUS — fig-usability-testing

Diperbarui: 2026-12-10

## Planner

- **Fase**: plan v2 selesai setelah kritik `fut-a` + `fut-b`; menunggu izin user untuk dispatch.
- **Kritik**: 12 temuan gabungan, semuanya diputuskan Planner dan sudah masuk plan v2
  (tabel "Catatan Revisi" di `.ai/IMPLEMENTATION-PLAN.md`; amandemen spec §21.1).
- **Cacat plan v1 yang diperbaiki**: deadlock lintas-worktree (tes A butuh `demo/`, tes B
  mengimpor `public/logic.js`).
- **Repo**: `fig-usability-testing`, `git init` + 1 commit (`0c35ce4`), remote
  `origin https://github.com/Alfar0nt/fig-usability-testing.git` terset. **Belum di-push.**
- **Desain**: disetujui user 2026-12-10.
  `docs/specs/2026-12-10-fig-usability-testing-design.md` (§21 = resolusi 6 celah reviewer).
- **Plan**: `.ai/IMPLEMENTATION-PLAN.md` — 2 worker, 9 task, 8 item integrasi.
- **Batasan baru dari user**: harness juga harus jalan **langsung di Windows** (spec §5, §8.1).
- **Worker**: `fut-a` (pane `wM:p9`) dan `fut-b` (pane `wM:pA`), tab `wM:t2` "FUT workers".
- **Berikutnya**: buat worktree `../wt-fut-A` (`worker/A-harness`) + `../wt-fut-B`
  (`worker/B-pipeline`), lalu dispatch Task A1–A4 / B1–B5.
- **Tidak akan dilakukan tanpa izin user**: `git commit`/`git push` ke remote.

## Worker A (`wFUT-A`) — Harness & Ekspor

- **Worktree**: `../wt-fut-A` (belum dibuat)
- **Branch**: `worker/A-harness`
- **Task**: A1 logic+F1–F3 · A2 server+rute+demo · A3 klien generik · A4 ekspor CSV/markdown
- **Status**: kritik selesai (6 temuan), menunggu dispatch

## Worker B (`wFUT-B`) — Pipeline Prototipe & Template

- **Worktree**: `../wt-fut-B` (belum dibuat)
- **Branch**: `worker/B-pipeline`
- **Task**: B1 build-map+adaptor · B2 demo 3 frame · B3 tools+templates JSON · B4 docx kosong ·
  B5 validasi kontrak peta
- **Status**: kritik selesai (8 temuan), menunggu dispatch
