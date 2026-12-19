# DESIGN — fig-usability-testing

Dokumen desain kanonik:

**`docs/specs/2026-12-10-fig-usability-testing-design.md`** (induk)

Dokumen tambahan (aditif; apa pun yang tidak disebut di sana mengikuti induk):

- **`docs/specs/2026-12-11-fitur-maze-design.md`** — Fase 2: input asli di atas hotspot, panel
  instruksi, mode sesi, pertanyaan lanjutan, layar penuh.
- **`docs/specs/2026-12-11-akses-publik-design.md`** — Fase 3: `--public`, otentikasi dua token,
  tunnel cloudflared, `config.publik`.
- **`docs/specs/2026-12-11-tampilan-maze-design.md`** — Fase 4: tata letak mengikuti Maze.
- **`docs/specs/2026-12-11-demo-fig-freeroam-publik-design.md`** — Fase 5: demo FigCraft nyata,
  tautan freeroam publik, timer jelajah bebas.
- **`docs/specs/2026-12-12-reporting-dashboard-export-pdf-design.md`** — Fase 6: dashboard
  reporting interaktif (`/admin`: Ringkasan/Per Tugas/Per Partisipan, filter, sort, seleksi
  subset) + export PDF print-to-PDF (watermark logo, tautan GitHub, footer, disklaimer).
- **`docs/specs/2026-12-15-heatmap-klik-design.md`** — Fase 7: rekam klik per tugas + heatmap
  canvas per frame di `/admin` (MVP), lalu Fase 8: heatmap cetak (preload + cache dataURL +
  sprite gradien), a11y chip/canvas, rekam `tutup-overlay`.
- **Fase 8 (2026-12-19)** — `t` (ms relatif) + `target` per klik; metrik first-click &
  rage-click; skor SUS 0–100 + grade (`templates/kuisioner-sus.json`, `demo/config.json`);
  section cetak `[data-heatmap-cetak]`, `[data-sus-cetak]`, `[data-metrik-cetak]`.

Ringkas (detail ada di dokumen itu):

- **Pendekatan:** B — setup dipandu agen lewat satu prompt dari README.
- **Kontrak:** spec §10 (`config.json`, `prototype-map.json`, API). §21 memuat resolusi
  pertanyaan reviewer dan mengikat bila ada perbedaan penafsiran.
- **Perbaikan alat ukur:** spec §9 (F1 bug narasi, F2 jarak+kategori klik, F3 navigasi buntu).
- **Portabilitas:** spec §5 dan §8.1 — wajib jalan di WSL **dan** Windows langsung.
- **Ekspor:** spec §13 — CSV + markdown selalu; docx lewat agen + MCP WordCraft.
- **README:** spec §14 — format `BLANK_README`, repo `Alfar0nt/fig-usability-testing`.

Dokumen ini sengaja hanya menunjuk. Jangan menyalin isi spec ke sini supaya tidak ada dua
versi yang bisa berbeda.
