# Desain — Heatmap klik per tugas + metrik klik Maze-style

Tanggal: 2026-12-15 (diperbarui 2026-12-19)
Status: disetujui 2026-12-15; MVP + sisa Fase 7 tuntas di Fase 8 (lihat `.ai/STATUS.md` Fase 7 & 8).
Fase 8 menambah: heatmap di dokumen cetak/PDF (preload + cache dataURL + sprite gradien), a11y
(`aria-pressed`, `role="img"`, `alt`), rekam klik `tutup-overlay`, field klik `t` (ms relatif) +
`target`, metrik **first-click** & **rage-click**, dan skor **SUS** otomatis + grade.
Konteks: menyusul Fase 6 (dashboard `/admin` + export PDF, `docs/specs/2026-12-12-reporting-dashboard-export-pdf-design.md`).

## Tujuan

Rekam **setiap klik** peserta selama tiap tugas, render sebagai **gambar heatmap per (tugas × frame)**,
lalu tampilkan di dashboard `/admin`: tab **Per Tugas** dan **tampilan cetak** (`#cetakLaporan`).
Sasaran nilai: melihat *di mana* peserta mengklik pada tiap layar tugas, bukan hanya di mana mereka meleset.

## Non-tujuan (tegas)

- **Tidak** merekam gerak mouse (`mousemove`); hanya peristiwa klik.
- **Tidak** menambah dependensi npm; tetap Node stdlib + kanvas bawaan browser.
- **Tidak** mengerjakan polish PDF/cetak pada MVP (watermark, footer, pagination heatmap) — dicatat di bagian "Ditunda", lalu dituntaskan di Fase 8 (`[data-heatmap-cetak]`).
- **Tidak** mengubah prototipe pengguna; data partisipan tetap di `data/` (gitignored), tak masuk repo.

## Keputusan (hasil brainstorming)

1. **Data** = semua klik: berhasil, meleset, buntu (dan klik kolom input).
2. **Cakupan** = per tugas + per frame, **agregat lintas partisipan** (memakai sesi terakhir per kode, konsisten dengan ringkasan).
3. **Render** = kanvas di browser admin → PNG (`toDataURL`). 0 dependensi, cepat, hasilnya sudah gambar untuk PDF nanti.
4. Sumber data = `records` dari `GET /api/report` + peta dari `GET /api/prototype` (viewBox + `frames[].image`).

## Model data

Tambah array klik pada tugas aktif; ikut tersimpan di `session.tugas[].klik`.

```
klik: [ { frame: <id frame>, x, y, jenis, t, target } , ... ]
```

- `x,y` = koordinat **frame-space** (sama dengan `viewBox`; hasil `toFrameSpace` atau pusat hotspot).
- `jenis` ∈ `"hotspot"` (lompat ke frame berikut), `"buntu"` (hotspot tanpa `target`), `"meleset"`, `"input"` (kolom isian), `"tutup-overlay"` (tombol tutup overlay).
- `t` = milidetik relatif terhadap awal tugas (`Date.now() - active.mulai_tugas`); `target` = id frame tujuan untuk `hotspot`, selain itu `null`. Rekaman lama tanpa `t`/`target` tetap aman.
- Batas: maks **1500** entri per tugas; kelebihannya dibuang dan ditandai `klik_dipotong: true`.
- `restoreSession` wajib menjaga `klik` tetap array; rekaman lama tanpa `klik` tetap valid (heatmap kosong).

## Perekaman (`public/app.js`)

- Helper `catatKlik(frame, point, jenis)` dipanggil:
  - `clickHotspot`: `meleset` (index < 0), `buntu` (target == null), `hotspot` (lompat).
  - `isiContoh`: `input` (klik kolom isian).
- Mode `freeroam` (tugas `BEBAS`) ikut direkam.

## Model murni (`public/logic.js`)

- `heatmapPerTugas({ records, tugas, frame })` → daftar `{ frame, jumlah, titik: [{x,y,jenis}] }`
  untuk tugas terpilih, dari `sesiTerakhirPerKode` → `pilihSesi`. Tanpa argumen `frame` → semua frame berklik.
- Fungsi murni + diuji; dipakai dashboard sekarang dan PDF nanti.

## Dashboard (`public/admin.js`, `public/admin.css`)

- `muat()` juga `fetch("/api/prototype")` → `state.peta` (viewBox + `frames[].image`).
- Tab **Per Tugas**, di bawah kartu angka: seksi **"Heatmap klik"**.
  - Chip frame (hanya frame yang punya klik untuk tugas itu) → pilih frame.
  - `<canvas width=1440 height=900>`: gambar PNG frame (`/<image>`) + titik klik (radial gradient, `globalCompositeOperation="lighter"`, ramp biru→merah).
  - Agregasi mengikuti **seleksi partisipan** (`state.seleksi.kode`) supaya konsisten dengan export.
  - Sertakan **angka teks** (n titik) di samping gambar — jangan bergantung warna saja (aksesibilitas).
- **Tampilan cetak** (`bangunDokumen`): seksi "Heatmap klik" per tugas terpilih, tiap frame sebagai `<img>` dari dataURL, agar terlihat di pratinjau cetak.

Catatan: kanvas digambar dari gambar same-origin (`/frames/...`) sehingga `toDataURL` tidak kena taint.

## Uji

- **Unit** (`tests/check-admin-logic.mjs` atau baru): `heatmapPerTugas` — filter tugas+frame, pakai sesi terakhir per kode, pemetaan titik, batas cap.
- **Regresi statis**: `app.js` memanggil `catatKlik`; `restoreSession` menjaga `klik`.
- **E2E Playwright** (expert + pemula + freeroam): beberapa klik → `/admin` menampilkan kanvas heatmap dengan n>0; ganti frame di Per Tugas; cetak menampilkan `<img>` heatmap; 0 error konsol.
- Suite lama tetap hijau: `OK check`, `OK check-map`, `OK check-admin-logic`.

## Risiko

- **Data membengkak** karena semua klik → cap 1500/tugas; freeroam dibatasi sama.
- **Ukuran gambar frame** diasumsikan sama dengan `viewBox` (1440×900). Bila tidak, x/y perlu diskalakan — tandai di kode dengan komentar.
- **`bangunDokumen` bangun ulang** tiap perubahan seleksi → dataURL dihitung ulang; bisa lambat bila banyak frame. MVP: terima; optimasi (cache dataURL) bila terasa berat.

## Ditunda / tindak lanjut

- [x] Menyematkan heatmap ke **dokumen cetak/PDF** (`[data-heatmap-cetak]`, img dataURL + alt;
      preload `muatGambar`, cache dataURL, sprite gradien) + verifikasi `page.pdf` `%PDF` (Fase 8).
- [x] A11y chip `aria-pressed`, canvas `role="img"` + `aria-label`, `alt` gambar cetak (Fase 8).
- [x] Rekam klik `tutup-overlay` (Fase 8).
- [x] Metrik first-click (`firstClickPerTugas` + `targetDiharapkan`) & rage-click
      (`rageClickPerTugas`, klaster per partisipan) + cetak (Fase 8).
- [x] Skor SUS otomatis + grade (`skorSus`, `gradeSus`, `ringkasSus`,
      `templates/kuisioner-sus.json`, `demo/config.json`) + cetak (Fase 8).
- [ ] (Opsional, belum) heatmap per partisipan (satu orang) di tab Per Partisipan.
- Tidak diambil: heatmap gerak mouse (`mousemove`), dwell time/funnel, replay jalur klik, benchmark.
