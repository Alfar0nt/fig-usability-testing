# STATUS — fig-usability-testing

Diperbarui: 2026-12-10

## Planner

- **Fase**: perencanaan selesai, menunggu review user → briefing kritik worker → eksekusi.
- **Repo**: `fig-usability-testing`, `git init` + 1 commit (`0c35ce4`), remote
  `origin https://github.com/Alfar0nt/fig-usability-testing.git` terset. **Belum di-push.**
- **Desain**: disetujui user 2026-12-10.
  `docs/specs/2026-12-10-fig-usability-testing-design.md` (§21 = resolusi 6 celah reviewer).
- **Plan**: `.ai/IMPLEMENTATION-PLAN.md` — 2 worker, 9 task, 8 item integrasi.
- **Batasan baru dari user**: harness juga harus jalan **langsung di Windows** (spec §5, §8.1).
- **Berikutnya**: briefing kritik ke `wFUT-A` dan `wFUT-B`, lalu buat worktree
  `../wt-fut-A` (branch `worker/A-harness`) dan `../wt-fut-B` (branch `worker/B-pipeline`).
- **Tidak akan dilakukan tanpa izin user**: `git commit`/`git push` ke remote.

## Worker A (`wFUT-A`) — Harness & Ekspor

- **Worktree**: `../wt-fut-A` (belum dibuat)
- **Branch**: `worker/A-harness`
- **Task**: A1 logic+F1–F3 · A2 server+rute+demo · A3 klien generik · A4 ekspor CSV/markdown
- **Status**: belum mulai

## Worker B (`wFUT-B`) — Pipeline Prototipe & Template

- **Worktree**: `../wt-fut-B` (belum dibuat)
- **Branch**: `worker/B-pipeline`
- **Task**: B1 build-map+adaptor · B2 demo 3 frame · B3 tools+templates JSON · B4 docx kosong ·
  B5 validasi kontrak peta
- **Status**: belum mulai
