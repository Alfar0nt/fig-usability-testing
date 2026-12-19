# Desain — Live demo statis (Cloudflare Pages, localStorage)

Tanggal: 2026-12-19
Status: menunggu persetujuan
Domain: `demo-fig-ut.dhiarharianto.work` (Cloudflare Pages, static, tanpa server)

## Tujuan

Publikasikan harness usability testing + dashboard `/admin` sebagai demo statis yang bisa
diakses siapa pun. Semua data sesi disimpan di `localStorage` pengunjung (tanpa backend, tanpa
token). Prototipe yang dipakai: Demo Futsal + kuesioner SUS (`demo/`).

## Non-tujuan

- Tidak ada backend, autentikasi/token, sinkronisasi lintas perangkat, atau data bersama.
- Tidak mengubah `master` (semua pekerjaan di branch baru `demo-live`).
- Tidak menambah dependensi npm; build & test pakai Node stdlib.

## Pendekatan terpilih: `fetch` shim + `localStorage` (Opsi A)

`site/` adalah output statis siap deploy. Kode `public/app.js`, `public/admin.js`,
`public/logic.js` disalin hampir apa adanya; satu modul `site/public/demo-api.js` dipasang
sebelum modul halaman untuk mengintersep `fetch` ke rute API dan melayani dari JSON statis +
`localStorage`.

### Struktur branch `demo-live` (dibuat dari `master`)

- `scripts/build-demo-site.mjs` — generator `site/`:
  - salin `public/{app.js,logic.js,admin.js,style.css,admin.css}` → `site/public/`
  - salin `demo/frames/*` → `site/frames/`
  - salin `demo/config.json` → `site/config.json`
  - salin `demo/prototype-map.json` → `site/prototype-map.json` (path `frames/...` sudah cocok)
  - tulis `site/index.html`, `site/admin.html` dari template di `site-src/` (tanpa tautan token
    server; menyertakan `demo-api.js` + `demo-notice.js`)
  - tulis `site/demo-seed.json` (2–3 sesi contoh realistis, termasuk SUS & klik untuk heatmap)
- `site-src/` — sumber khusus demo: `index.html`, `admin.html`, `demo-api.js`, `demo-notice.js`,
  `demo-notice.css`, `demo-seed.json` (atau dihasilkan generator).
- `site/` — hasil generate, **di-commit** agar Cloudflare Pages cukup memakai
  `output directory = site`, tanpa build command.
- `tests/check-demo-site.mjs` — cek statis output + unit shim.

### Kontrak `demo-api.js` (modul ES, diimpor sebelum `app.js`/`admin.js`)

Intersep `window.fetch` hanya untuk pathname berikut:

| Rute | Perilaku statis |
|---|---|
| `GET /api/config` | `site/config.json` |
| `GET /api/prototype` | `site/prototype-map.json` |
| `GET /api/whoami` | `{ "publik": false }` |
| `GET /api/state` | `{ sessions: records.map(({kode, percobaan}) => ({kode, percobaan})) }` |
| `POST /api/state` | validasi minimal (`application/json`, `kode`, `mulai`); dedupe `kode+mulai`; `percobaan = max(kode) + 1`; simpan record; balas `{ok, duplicate, percobaan}` (400/415 untuk input buruk) |
| `GET /api/report` | `{ meta, tugas, kuesioner, followUp, records, summary }`; `summary = computeSummary(records, { tasks, kuesioner, followUp })` dari `logic.js`; `meta.publik = false`, `meta.tanggal = now` |

- Kunci `localStorage`: `fig_ut_demo_records_v1` (array record sesi). Sesi aktif tetap memakai
  `fig_usability_session_v1` milik `app.js`.
- `site/public/demo-api.js` menjadi satu-satunya tempat logika demo; `app.js`/`admin.js` tidak
  diubah (kecuali bila perlu hook kecil).
- Tautan `/admin.csv` disembunyikan di mode demo (tidak ada server untuk CSV); PDF/print tetap
  berfungsi penuh.

### Data contoh & reset (khusus admin)

`demo-notice.js` menambahkan panel kecil di `/admin` (dan banner di kedua halaman):
- **Isi data contoh** — gabungkan `demo-seed.json` ke `fig_ut_demo_records_v1` (dedupe
  `kode+mulai`), lalu reload data admin.
- **Reset data demo** — hapus `fig_ut_demo_records_v1`, `fig_usability_session_v1`, dan token
  sesi, lalu reload.
- Default localStorage kosong; admin menampilkan keadaan kosong normal.

### Notifikasi/watermark demo

- Banner sticky di atas `index.html` dan `admin.html`:
  "MODE DEMO — data hanya tersimpan di browser Anda (localStorage), tidak dikirim ke server."
  dengan tautan ke dashboard admin (`admin.html`).
- Dokumen cetak/PDF: catatan demo di footer cetak ("DEMO — data lokal browser, bukan data uji
  sungguhan").
- `admin.html` statis menggantikan shell `renderAdmin` (tanpa tautan token); `site/admin.html`
  dapat diakses langsung di Cloudflare Pages sebagai `/admin` (pretty URL dari `admin.html`)
  maupun `/admin.html`; jangan tambah `_redirects` `/admin -> /admin.html` karena memicu
  loop 308 (`/admin` → `/admin.html` → `/admin`).

## Deployment (dokumentasi di README branch / `docs/LIVE-DEMO.md`)

1. Cloudflare Pages → Connect to Git → repo `Alfar0nt/fig-usability-testing`, branch `demo-live`.
2. Framework preset: None; build command: kosong; output directory: `site`.
3. Custom domain: `demo-fig-ut.dhiarharianto.work`.
4. Tidak perlu environment variable / secret.

## Uji

- `node scripts/build-demo-site.mjs` menghasilkan `site/` lengkap; `tests/check-demo-site.mjs`
  memverifikasi file wajib, tidak ada referensi token/server, shim `GET/POST /api/state` dan
  `/api/report` (dengan `localStorage` tiruan di Node), serta `demo-seed.json` valid.
- Suite lama tetap hijau di branch (`check`, `check-map`, `check-admin-logic`,
  `check-heatmap-logic`, `check-fase8-logic`, `check-fase8-admin`).
- E2E Brave headless + server statis lokal (`python3 -m http.server -d site`): isi identitas →
  selesaikan tugas → kuesioner SUS → submit → buka `admin.html` → data muncul, heatmap & SUS
  terisi; tombol isi contoh & reset bekerja; banner tampil; PDF memuat catatan demo; 0 error
  konsol.

## Risiko / batasan

- Data hanya per-browser; menghapus storage menghilangkan data.
- `demo-api.js` harus meniru bentuk respons server; perubahan API di `master` perlu rebuild
  branch (`node scripts/build-demo-site.mjs`).
- Tidak ada `/admin.csv`; ekspor PDF tetap lewat dialog cetak browser.
