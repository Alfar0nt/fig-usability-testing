# Live Demo Statis (Cloudflare Pages)

Branch: `demo-live` (dibuat dari `master`). Demo ini adalah versi statis harness usability
testing Demo Futsal + kuesioner SUS. Semua data peserta disimpan di `localStorage` browser
peserta; tidak ada backend, token, atau data bersama.

- Domain tujuan: `demo-fig-ut.dhiarharianto.work`
- Output statis: folder `site/` (di-commit, di-generate dari `public/` + `demo/` + `site-src/`).
- Build command: kosong. Cloudflare Pages output directory: `site`.

## Komponen

| Path | Fungsi |
|---|---|
| `scripts/build-demo-site.mjs` | Menyalin `public/*` + `demo/*` ke `site/` lalu menimpa dengan file khusus demo |
| `site-src/index.html`, `site-src/admin.html` | Shell statis (tanpa token server) |
| `site-src/demo-api.js` | Shim `fetch` untuk `/api/config`, `/api/prototype`, `/api/whoami`, `/api/state` (GET/POST), `/api/report`; membaca JSON statis + `localStorage` |
| `site-src/demo-notice.js` | Banner demo, panel admin "Isi data contoh" / "Reset data demo" |
| `site-src/demo-notice.css` | Gaya banner, panel, catatan footer cetak |
| `site-src/demo-seed.json` | Dua sesi fiktif contoh (expert + freeroam) untuk membaca dashboard |
| `site/` | Output statis siap deploy |

Data: `fig_ut_demo_records_v1` (semua sesi terkirim) di `localStorage`; sesi aktif tetap
`fig_usability_session_v1` (dikelola `public/app.js`).

## Build & preview lokal

```sh
cd <repo>
node scripts/build-demo-site.mjs   # regenerate site/
python3 -m http.server 8092 -d site
# buka http://localhost:8092/ dan http://localhost:8092/admin.html
```

Jika `site/` sudah di-commit dan tidak diubah source demo, build ulang masih aman.

## Deploy Cloudflare Pages

1. GitHub → repo `Alfar0nt/fig-usability-testing` → tab **Settings → Branches** (atau git
   remote) untuk memastikan branch `demo-live` tersedia; di dashboard Cloudflare connect
   repo ini.
2. Cloudflare Pages → **Create a project → Connect to Git** → pilih repo.
3. Setelan build:
   - Framework preset: **None**
   - Build command: **kosong**
   - Output directory: **`site`**
   - Root directory: **kosong** (repo root)
4. Environment: tanpa env/secret.
5. Deploy, lalu **Custom domains → Add domain** →
   `demo-fig-ut.dhiarharianto.work` (sesuaikan DNS di registrar/Cloudflare DNS).
6. Uji `https://demo-fig-ut.dhiarharianto.work/` (peserta) dan `/admin` (dashboard).
   Cloudflare Pages pretty URL melayani `/admin` dari `admin.html`; **jangan** tambah
   `_redirects` `/admin -> /admin.html` (menyebabkan loop 308: `/admin` → `/admin.html` →
   `/admin`). `/admin.html` juga tersedia (redirect ke `/admin`). Preview lokal `python3
   -m http.server` tidak memakai pretty URL, jadi buka `/admin.html`.

Bila build di Cloudflare perlu dijalankan, build command `node scripts/build-demo-site.mjs`
dan output directory `site`; tetapi dengan `site/` di-commit, deploy hanya perlu `site/`.

## Tombol di admin

- **Isi data contoh** — gabungkan `demo-seed.json` ke `localStorage` (dedupe `kode+mulai`)
  lalu reload; gunakan untuk membaca dashboard dulu sebelum peserta asli.
- **Reset data demo** — hapus semua record demo, sesi aktif, dan token sesi di browser itu,
  lalu reload. Hanya memengaruhi browser yang mengeksekusi tombol itu.
- Data tidak disinkronkan antar perangkat/mode penyimpanan. Menghapus cache/cookie browser
  dapat menghapus data; tidak ada kunci lain untuk memperbaiki.

## Batasan

- Tanpa `/admin.csv` (server untuk CSV tidak ada); PDF/print tetap lewat dialog browser.
- Tanpa autentikasi/pembatasan pengunjung; siapa pun yang mengakses bisa menjalankan sesi
  dan membaca dashboard di **browser sendiri** (dashboard menampilkan data browser itu, bukan
  data orang lain).
- Tanpa heatmap per partisipan, replay, dwell/funnel, atau sinkronisasi lintas perangkat.
- Kode demo tetap di-commit di `site/`; perubahan di `public/`/`demo/` perlu build ulang
  (`node scripts/build-demo-site.mjs`) dan commit agar output tidak terkesan up-to-date.

## Keamanan & privasi

- Hanya membaca/konten statis yang sudah di-commit; tidak ada endpoint server.
- `localStorage` dibatasi per origin+perangkat; tidak ada batasan autentikasi.
- Banner demo tetap tampil; footer cetak memuat catatan DEMO agar laporan PDF jelas bukan
  data uji sungguhan.
