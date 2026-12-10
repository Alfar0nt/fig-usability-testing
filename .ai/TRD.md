# TRD — fig-usability-testing

## Tumpukan
Node ≥ 20 stdlib (`node:http`, `node:fs`, `node:path`, `node:zlib`). Nol dependency npm.
Klien: HTML + CSS + ESM vanilla. Verifikasi: Brave headless via CDP.

## Komponen
| Komponen | Tanggung jawab |
|---|---|
| `tools/build-map.mjs` | raw MCP + `config.json` → `public/prototype-map.json` |
| `public/logic.js` | fungsi murni: klasifikasi klik, jarak, ringkasan, CSV |
| `public/app.js` | mesin status wizard, pencatatan klik, lock/hotspot |
| `server.mjs` | HTTP statis + API + `/admin` + `/admin.csv` |
| `tools/export-frames.mjs` | verifikasi kelengkapan PNG |

## Kontrak
Kanonik ada di spec §10: `config.json` (§10.1), `prototype-map.json` (§10.2), API (§10.3).
`config.json` satu-satunya sumber teks. Peta hanya geometri + tugas hasil resolusi + peran.

## Perbaikan alat ukur (wajib)
- **F1** narasi memakai `records.length`, bukan `t.total` — bug yang membuat narasi menulis
  "belum ada tugas 100%" padahal ada.
- **F2** setiap klik meleset mencatat `jarak_hotspot_px` + `kategori_klik`
  (`target-kekecilan` ≤6 px · `berdekatan` ≤50 px · `area-tak-berfungsi` >50 px).
- **F3** klik ke hotspot `target: null` = `navigasi-buntu` + `jumlah_navigasi_buntu`,
  tidak menambah `jumlah_kesalahan`.

## Kegagalan yang harus keras
- Peta dengan 0 frame atau 0 hotspot → server menolak mulai, cetak sebab, exit 1.
- `start`/`goal` menunjuk nama frame tak ada → `build-map` gagal, cetak nama yang salah.
- Jumlah PNG ≠ jumlah frame → `export-frames` exit 1.

## Portabilitas
Wajib jalan di WSL dan Windows langsung. Tidak ada `bash`-only, tidak ada `/mnt/*` di berkas
yang dikirim. Skrip PowerShell ASCII murni. Server *listen* `0.0.0.0` agar peserta di LAN bisa
membuka. Direktori prototipe dari `config.server.direktoriPrototipe`, bisa ditimpa `PROTOTYPE_DIR`
(`--demo` = `demo/`).

## Ekspor
CSV + `data/laporan.md` + `data/summary.json` selalu. Docx terisi = langkah agen lewat MCP
WordCraft (Node di WSL tidak bisa memanggil MCP). Semua keluaran memuat `DRAFT` dan peringatan
`area-tak-berfungsi`.

## Keamanan & privasi
Data partisipan tidak masuk repo (`data/` di-`.gitignore`). Tidak ada otentikasi: server hanya
untuk LAN kelas, jangan dibuka ke internet.
