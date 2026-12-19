# Live Demo Statis Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Live demo publik harness usability + dashboard admin sebagai situs statis di Cloudflare Pages (`demo-fig-ut.dhiarharianto.work`), semua data di `localStorage`, dibangun di branch `demo-live` tanpa mengubah `master`.

**Architecture:** Branch `demo-live` dari `master`. `scripts/build-demo-site.mjs` menyalin `public/*` dan `demo/*` ke `site/` lalu menimpa dengan file khusus demo dari `site-src/`. `site/public/demo-api.js` mengintersep `fetch` rute `/api/*` dan melayaninya dari JSON statis + `localStorage`. `site-src/demo-notice.js` menyuntik banner demo, panel seed/reset admin, dan catatan footer cetak.

**Tech Stack:** Node stdlib (ESM), browser ES modules, `localStorage`, static HTML/CSS, Cloudflare Pages.

**Spec:** `docs/specs/2026-12-19-live-demo-statis-design.md`

## Global Constraints

- Node stdlib only; zero npm dependencies.
- Tidak ada path `/mnt/` di kode/config yang di-commit.
- UI berbahasa Indonesia.
- Semua pekerjaan di branch `demo-live` (dibuat dari `master`); `master` tidak disentuh.
- Jangan mengubah `demo/config.json`, `demo/prototype-map.json`, `demo/frames/*`, atau `public/*` di branch ini.
- Data partisipan tidak masuk repo; `site/demo-seed.json` hanya data fiktif.
- Tes browser: Brave headless + isolated, jangan ganggu jendela Brave pengguna.

## Review Focus

- `localStorage` berisi JSON rusak / diblokir → `bacaRecords` mengembalikan `[]`, halaman tidak crash.
- `POST /api/state` dengan `kode+mulai` yang sama → `duplicate: true`, tidak menambah record.
- `fetch` non-API (gambar frame, JSON statis) → diteruskan ke `fetch` asli, tidak diintersep.
- Klik "Isi data contoh" berulang → seed tidak terduplikasi.
- `resetDemo` → menghapus record, sesi aktif, dan token sesi sekaligus.

---

### Task 1: Branch + generator `site/` + shell statis

**Files:**
- Create: `scripts/build-demo-site.mjs`
- Create: `site-src/index.html`, `site-src/admin.html`
- Create: `site-src/demo-api.js`, `site-src/demo-notice.js`, `site-src/demo-notice.css`, `site-src/demo-seed.json` (placeholder minimal dulu; diisi Task 3)
- Create: `tests/check-demo-site.mjs`
- Generated (commit): `site/**`

**Interfaces:**
- Produces: `node scripts/build-demo-site.mjs` → folder `site/` berisi `index.html`, `admin.html`, `config.json`, `prototype-map.json`, `frames/*.png`, `demo-seed.json`, `public/{app.js,logic.js,admin.js,style.css,admin.css,demo-api.js,demo-notice.js,demo-notice.css}`.

- [ ] **Step 1: Buat branch dari master dan pindahkan spec ke branch**

```bash
git switch -c demo-live
git add docs/specs/2026-12-19-live-demo-statis-design.md
git commit -m "docs: desain live demo statis Cloudflare Pages"
```

- [ ] **Step 2: Tulis tes yang gagal** — `tests/check-demo-site.mjs`:

```js
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
const ROOT = new URL("..", import.meta.url).pathname;
const run = spawnSync(process.execPath, ["scripts/build-demo-site.mjs"], { cwd: ROOT, encoding: "utf8" });
assert.equal(run.status, 0, run.stderr);
for (const f of ["index.html","admin.html","config.json","prototype-map.json","demo-seed.json",
  "public/app.js","public/logic.js","public/admin.js","public/style.css","public/admin.css",
  "public/demo-api.js","public/demo-notice.js","public/demo-notice.css"]) {
  assert.ok(existsSync(join(ROOT, "site", f)), `site/${f} ada`);
}
const peta = JSON.parse(readFileSync(join(ROOT, "site/prototype-map.json"), "utf8"));
for (const fr of peta.frames) assert.ok(existsSync(join(ROOT, "site", fr.image)), `gambar ${fr.image}`);
const index = readFileSync(join(ROOT, "site/index.html"), "utf8");
const admin = readFileSync(join(ROOT, "site/admin.html"), "utf8");
assert.match(index, /\/public\/demo-api\.js/);
assert.match(index, /\/public\/demo-notice\.js/);
assert.match(admin, /\/public\/demo-api\.js/);
assert.match(admin, /\/public\/demo-notice\.js/);
assert.match(admin, /\/public\/admin\.js/);
assert.doesNotMatch(admin, /tautan-sesi|Menunggu URL tunnel/);
assert.match(index, /\/public\/app\.js/);
assert.equal(JSON.parse(readFileSync(join(ROOT, "site/config.json"), "utf8")).kuesioner.jenis, "sus");
```

- [ ] **Step 3: Jalankan, pastikan gagal** — `node tests/check-demo-site.mjs` → gagal karena `scripts/build-demo-site.mjs` belum ada.

- [ ] **Step 4: Implementasi generator `scripts/build-demo-site.mjs`**

ESM, pakai `node:fs`, `node:path`, `node:url`. Langkah: `rmSync(site, {recursive:true, force:true})`; buat `site/public`, `site/frames`; salin file `public/{app.js,logic.js,admin.js,style.css,admin.css}`; salin isi `demo/frames`; salin `demo/config.json` dan `demo/prototype-map.json`; salin `site-src/{index.html,admin.html}` ke `site/`; salin `site-src/{demo-api.js,demo-notice.js,demo-notice.css}` ke `site/public/`; salin `site-src/demo-seed.json` ke `site/`; validasi semua `frame.image` ada di `site/`; cetak ringkasan jumlah file.

- [ ] **Step 5: Buat `site-src/index.html` dan `site-src/admin.html`**

`site-src/index.html` = salinan `public/index.html` dengan tambahan setelah `style.css`:
`<link rel="stylesheet" href="/public/demo-notice.css">`, dan sebelum `app.js`:
```html
<script type="module" src="/public/demo-api.js"></script>
<script type="module" src="/public/demo-notice.js"></script>
<script type="module" src="/public/app.js"></script>
```
`site-src/admin.html`:
```html
<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <link rel="icon" href="data:,">
  <title>Hasil — DRAFT (DEMO)</title>
  <link rel="stylesheet" href="/public/admin.css">
  <link rel="stylesheet" href="/public/demo-notice.css">
</head>
<body class="demo-mode">
  <div id="demoAdminPanel"></div>
  <div id="laporanApp"></div>
  <div id="cetakLaporan" aria-hidden="true"></div>
  <script type="module" src="/public/demo-api.js"></script>
  <script type="module" src="/public/demo-notice.js"></script>
  <script type="module" src="/public/admin.js"></script>
</body>
</html>
```
Buat placeholder `site-src/demo-api.js`, `demo-notice.js`, `demo-notice.css`, `demo-seed.json` (`[]`) agar build lulus; diisi di Task 2–3.

- [ ] **Step 6: Jalankan tes & suite lama** — `node tests/check-demo-site.mjs` → `OK`; jalankan 6 suite lama (`check`, `check-map`, `check-admin-logic`, `check-heatmap-logic`, `check-fase8-logic`, `check-fase8-admin`) → semua OK.

- [ ] **Step 7: Commit**

```bash
git add scripts/build-demo-site.mjs site-src site tests/check-demo-site.mjs
git commit -m "feat(demo): generator site statis + shell index/admin"
```

---

### Task 2: `demo-api.js` shim fetch + localStorage

**Files:**
- Modify: `site-src/demo-api.js`
- Create: `tests/check-demo-api.mjs`
- Generated: `site/public/demo-api.js` (rebuild)

**Interfaces:**
- Exports from `site-src/demo-api.js`:
  - `KUNCI_RECORDS = "fig_ut_demo_records_v1"`
  - `bacaRecords(storage) -> Array<object>`
  - `tulisRecords(storage, records) -> boolean` (false kalau storage penuh/diblokir)
  - `buatDemoFetch({ config, peta, storage, fetchAsli }) -> (input, init?) => Promise<Response>`
  - `gabungSeed(storage, seed) -> number | -1` (jumlah record baru; `-1` kalau gagal menulis)
  - `resetDemo(storage, sessionStorage) -> void` (hapus `KUNCI_RECORDS`, `fig_usability_session_v1`, `fut_token`)
- Consumes: `computeSummary` dari `./logic.js`.

- [ ] **Step 1: Tulis tes yang gagal** — `tests/check-demo-api.mjs`:

```js
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KUNCI_RECORDS, bacaRecords, tulisRecords, buatDemoFetch, gabungSeed, resetDemo } from "../site-src/demo-api.js";

const config = JSON.parse(readFileSync(new URL("../demo/config.json", import.meta.url)));
const peta = JSON.parse(readFileSync(new URL("../demo/prototype-map.json", import.meta.url)));
const buatStorage = (awal = {}) => { const m = new Map(Object.entries(awal)); return { getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

// JSON rusak -> []
const rusak = buatStorage({ [KUNCI_RECORDS]: "{bukan json" });
assert.deepEqual(bacaRecords(rusak), []);

// route statis + whoami
let delegasi = 0;
const storage = buatStorage();
const f = await buatDemoFetch({ config, peta, storage, fetchAsli: async () => { delegasi++; return new Response("asli"); } });
const json = async (res) => ({ status: res.status, body: await res.json() });
assert.equal((await json(await f("/api/config"))).body.aplikasi, "Demo Futsal");
assert.equal((await json(await f("/api/prototype"))).body.frames.length, peta.frames.length);
assert.deepEqual((await json(await f("/api/whoami"))).body, { publik: false });
assert.deepEqual((await json(await f("/api/state"))).body, { sessions: [] });

// POST validasi
const post = (body, tipe = "application/json") => f("/api/state", { method: "POST", headers: { "content-type": tipe }, body: typeof body === "string" ? body : JSON.stringify(body) });
assert.equal((await post({ kode: "P1", mulai: "2026-01-01T00:00:00Z" }, "text/plain")).status, 415);
assert.equal((await post("{rusak")).status, 400);
assert.equal((await post({ kode: "", mulai: "x" })).status, 400);
const sesi = { kode: "P1", mulai: "2026-01-01T00:00:00Z", tugas: [], kuesioner: {} };
assert.deepEqual((await json(await post(sesi))).body, { ok: true, duplicate: false, percobaan: 1 });
assert.deepEqual((await json(await post(sesi))).body, { ok: true, duplicate: true, percobaan: 1 });
assert.deepEqual((await json(await post({ ...sesi, mulai: "2026-01-01T01:00:00Z" }))).body, { ok: true, duplicate: false, percobaan: 2 });
assert.equal((await json(await f("/api/state"))).body.sessions.length, 2);

// report: computeSummary di browser
const rep = (await json(await f("/api/report"))).body;
assert.equal(rep.meta.aplikasi, "Demo Futsal");
assert.equal(rep.records.length, 2);
assert.ok(Array.isArray(rep.summary.successRate));
assert.equal(rep.meta.publik, false);

// non-API diteruskan
await f("/frames/3.png");
assert.equal(delegasi, 1);

// seed merge idempoten + reset
const st = buatStorage();
const seed = [{ kode: "D1", mulai: "a", tugas: [] }];
assert.equal(gabungSeed(st, seed), 1);
assert.equal(gabungSeed(st, seed), 0);
assert.equal(bacaRecords(st).length, 1);
const st2 = buatStorage();
tulisRecords(st2, seed);
const ss = buatStorage({ fut_token: "x" });
st2.setItem("fig_usability_session_v1", "{}");
resetDemo(st2, ss);
assert.deepEqual(bacaRecords(st2), []);
assert.equal(st2.getItem("fig_usability_session_v1"), null);
assert.equal(ss.getItem("fut_token"), null);
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `node tests/check-demo-api.mjs` → gagal (export belum ada).

- [ ] **Step 3: Implementasi `site-src/demo-api.js`**

`buatDemoFetch` mengembalikan fungsi async; cocokkan `pathname` via `new URL(input.url || input, "http://demo.local")`. Method default `GET`. `POST /api/state`: cek `content-type` dari `init.headers` (objek biasa atau `Headers`), balas 415/400 dengan pesan yang sama seperti `server.mjs`; dedupe `kode+mulai`; `percobaan = max(percobaan kode) + 1`; push `{ ...payload, percobaan }`. `GET /api/report`: `summary = computeSummary(records, { tasks: tugas.map(({id}) => ({id})), kuesioner: kuesioner.map(({kode, pernyataan}) => ({kode, pernyataan})), followUp })`; `meta` = `{ aplikasi, deskripsi, jumlahPartisipan: Math.max(0, Number(config.partisipan?.jumlah) || 5), modeDefault: config.modeSesi || "expert", tanggal: new Date().toISOString(), publik: false }`. Respons JSON via `new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })`. Rute lain → `fetchAsli(input, init)`.

Auto-install di browser (akhir file) — pemasangan sinkron, aset dimuat lazim:
```js
if (typeof window !== "undefined" && !window.__demoApiTerpasang) {
  window.__demoApiTerpasang = true;
  const fetchAsli = window.fetch.bind(window);
  window.fetch = buatDemoFetchLazy({ storage: window.localStorage, fetchAsli });
}
```
`buatDemoFetchLazy` memasang `window.fetch` saat modul dimuat, tapi `/config.json` dan
`/prototype-map.json` dimuat hanya saat permintaan `/api/*` pertama (bukan top-level await),
karena `app.js`/`admin.js` bisa memanggil `/api/config` sebelum aset siap; permintaan lalu
diteruskan ke `buatDemoFetch`. Ruling: implementasi lazy ini dipakai — top-level await
auto-install tidak dipakai. Bukti E2E live: commit `be3ab80`.
`bacaRecords` membungkus `storage.getItem` + `JSON.parse` dengan `try/catch` (localStorage
diblokir/rusak → `[]`) dan memfilter record sahih (objek dengan `kode` dan `mulai` string
non-kosong); `tulisRecords` mengembalikan boolean dan `POST /api/state` menjawab 507 bila
gagal menulis; `gabungSeed` mengembalikan `-1` bila gagal menulis dan `demo-notice.js`
menampilkan error alih-alih reload. Tambah asersi `bacaRecords({ getItem() { throw new Error("blocked"); } })` → `[]` dan kasus `[null]`/`[{"kode":"X"}]` di `tests/check-demo-api.mjs`.

- [ ] **Step 4: Jalankan tes** — `node scripts/build-demo-site.mjs && node tests/check-demo-api.mjs && node tests/check-demo-site.mjs` → semua OK.

- [ ] **Step 5: Commit**

```bash
git add site-src/demo-api.js tests/check-demo-api.mjs site/public/demo-api.js
git commit -m "feat(demo): shim fetch /api ke localStorage + computeSummary"
```

---

### Task 3: Banner demo, panel seed/reset admin, seed fiktif, footer cetak

**Files:**
- Modify: `site-src/demo-notice.js`, `site-src/demo-notice.css`, `site-src/demo-seed.json`
- Modify: `tests/check-demo-site.mjs` (assert CSS/JS notice + validasi seed)
- Create: `tests/check-demo-seed.mjs` (validasi seed via shim)
- Generated: `site/**`

**Interfaces:**
- `site-src/demo-notice.js` mengimpor `{ gabungSeed, resetDemo }` dari `./demo-api.js`.
- Elemen wajib: `#demoBanner` (teks `MODE DEMO` + `localStorage`), `[data-demo-seed]`, `[data-demo-reset]`, tautan `/admin.html` di halaman peserta dan `/` di admin.
- `site-src/demo-seed.json`: array 2 record fiktif (`D1` expert 5 tugas + SUS, `D2` freeroam `BEBAS` + SUS) dengan klik berisi `t`/`target`, minimal satu rage-click (3 klik meleset dalam <1 dtk radius ≤40 px) dan first-click benar.

- [ ] **Step 1: Tulis tes yang gagal** — tambah ke `tests/check-demo-site.mjs`:

```js
const noticeJs = readFileSync(join(ROOT, "site/public/demo-notice.js"), "utf8");
const noticeCss = readFileSync(join(ROOT, "site/public/demo-notice.css"), "utf8");
assert.match(noticeJs, /MODE DEMO/);
assert.match(noticeJs, /localStorage/);
assert.match(noticeJs, /data-demo-seed/);
assert.match(noticeJs, /data-demo-reset/);
assert.match(noticeJs, /\/admin\.html/);
assert.match(noticeCss, /@media print/);
assert.match(noticeCss, /admin\.csv/);
assert.match(noticeCss, /DEMO — data lokal browser/);
const seed = JSON.parse(readFileSync(join(ROOT, "site/demo-seed.json"), "utf8"));
assert.ok(Array.isArray(seed) && seed.length >= 2);
assert.ok(seed.some((r) => (r.tugas || []).some((t) => (t.klik || []).length >= 3)));
```

Buat `tests/check-demo-seed.mjs`: baca `site-src/demo-seed.json` + `demo/config.json` + `demo/prototype-map.json`; pasang storage kosong; `gabungSeed(storage, seed)`; panggil `buatDemoFetch` → `GET /api/report`; assert `records.length === seed.length`; `modelLaporan({...rep, pilihan: { partisipan: [...new Set(records.map(r=>r.kode))], tugas: rep.tugas.map(t=>t.id) }})` (impor dari `../public/logic.js`) tidak null; `summary.successRate` punya total > 0; `ringkasSus(rep.records, rep.kuesioner, "sus").skor != null`; salah satu tugas punya `rageClickPerTugas(rep.records, id).total >= 1`.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node tests/check-demo-seed.mjs` → gagal (seed `[]`).

- [ ] **Step 3: Implementasi `site-src/demo-notice.js`**

Saat `document` ada:
- Tambah `document.body.classList.add("demo-mode")`.
- Buat `<aside id="demoBanner" role="status">`: teks `"MODE DEMO — data hanya tersimpan di browser Anda (localStorage), tidak dikirim ke server."`; tautan `"Buka dashboard admin"` → `/admin.html` di halaman peserta, `"Kembali ke uji coba"` → `/` di halaman admin; `prepend` ke `document.body`.
- Di halaman admin (`#demoAdminPanel` ada): isi panel dengan judul kecil "Kontrol data demo", tombol `<button type="button" data-demo-seed>Isi data contoh</button>` dan `<button type="button" data-demo-reset>Reset data demo</button>`, status `<span data-demo-status>`. Seed: `fetch("/demo-seed.json")` → `gabungSeed(localStorage, seed)` → `location.reload()`; error → tulis pesan di status. Reset: `resetDemo(localStorage, sessionStorage)` → `location.reload()`.

- [ ] **Step 4: Implementasi `site-src/demo-notice.css`**

- `#demoBanner`: sticky top, `z-index: 200`, latar kuning/oranye kontras, teks gelap, padding `.5rem 1rem`, flex wrap, tautan underline; `#demoBanner a { color: inherit; font-weight: 700; }`.
- `body.demo-mode #laporanApp a[href="/admin.csv"] { display: none; }`.
- `#demoAdminPanel`: max-width 1600px, margin auto, padding, flex gap.
- `@media print { #demoBanner, #demoAdminPanel { display: none !important; } body.demo-mode #cetakLaporan .cetak-footer::after { content: " · DEMO — data lokal browser, bukan data uji sungguhan"; } }`.

- [ ] **Step 5: Isi `site-src/demo-seed.json`**

Dua record fiktif sesuai `demo/prototype-map.json` & `demo/config.json`: field record sama seperti hasil `app.js` (`kode`, `mulai`, `selesai`, `karakteristik`, `pengalaman`, `perangkat`, `mode_sesi`, `percobaan`, `tugas[]` dengan `id/status/waktu_detik/jumlah_langkah/kesalahan_hambatan/jalur_layar/klik/selesai_via`, `kuesioner` 10 kunci `SUS1..SUS10` bernilai 1–5, `komentar`, `jalur_cocok`). `D1` mode `expert` semua tugas `Berhasil` dengan `jalur`/`jalur_diharapkan`/`jalur_cocok`/`input`/`follow_up`/`klik` (klik punya `frame,x,y,jenis,t,target`), SUS campuran (skor ~75), ada 3 klik meleset cepat di T1 frame 3 (`t` 100/200/300, radius ≤ 40) lalu klik hotspot benar `target: 12`; `D2` mode `freeroam` dengan `tugas: [{ id: "BEBAS", role: "-", status: "Bebas", waktu_detik, jumlah_langkah, jumlah_kesalahan, jumlah_navigasi_buntu, jumlah_klik_tanpa_data, kesalahan_hambatan: [], jalur: [idFrame...], kriteria_sukses: null, input: [], klik: [...], klik_dipotong: false }]`, SUS tinggi (skor 100). Jalankan `tests/check-demo-seed.mjs` sampai lulus.

- [ ] **Step 6: Build + tes** — `node scripts/build-demo-site.mjs && node tests/check-demo-site.mjs && node tests/check-demo-seed.mjs && node tests/check-demo-api.mjs` → semua OK.

- [ ] **Step 7: Commit**

```bash
git add site-src tests site
git commit -m "feat(demo): banner demo, panel seed/reset admin, data contoh, footer cetak"
```

---

### Task 4: E2E Brave headless, dokumentasi deploy, verifikasi akhir (Planner)

**Files:**
- Create: `docs/LIVE-DEMO.md`
- Modify: `README.md` (bagian singkat "Live demo")
- Modify: `.ai/STATUS.md`, `.ai/IMPLEMENTATION-PLAN.md` (catatan Fase 9; Planner saja)

- [ ] **Step 1: E2E statis** — jalankan server statis `python3 -m http.server 8092 -d site` (background). Brave headless isolated + CDP (port 9340), skrip sementara di `/tmp/opencode/`. Verifikasi:
  1. `/` memuat tanpa error konsol; `#demoBanner` tampil; `localStorage` kosong.
  2. Isi identitas `P1` → selesaikan 5 tugas (ikuti alur `app.js`, jawab follow-up) → isi SUS → kirim → muncul "Terima kasih".
  3. Buka `/admin.html` → banner tampil; tab Ringkasan memuat SUS; tab Per Tugas memuat heatmap/kanvas & metrik klik.
  4. Klik `[data-demo-seed]` → reload → data contoh muncul (termasuk record P1 tadi + seed, tanpa duplikat); klik lagi → jumlah record tetap.
  5. Klik `[data-demo-reset]` → reload → dashboard kosong.
  6. `page.pdf()` dari cetak → byte diawali `%PDF` dan dokumen memuat teks `DEMO — data lokal browser` (cek via ekstraksi teks/print CSS); tautan `/admin.csv` tersembunyi.
  7. 0 error konsol di semua langkah.

- [ ] **Step 2: Dokumentasi** — `docs/LIVE-DEMO.md`: arsitektur shim, cara build ulang (`node scripts/build-demo-site.mjs`), preview lokal (`python3 -m http.server -d site`), langkah Cloudflare Pages (connect GitHub, branch `demo-live`, framework None, build command kosong, output `site`, custom domain `demo-fig-ut.dhiarharianto.work`), batasan (data per-browser, tanpa CSV, tanpa token). Tambah tautan singkat di `README.md`.

- [ ] **Step 3: Verifikasi akhir** — `node scripts/build-demo-site.mjs`; semua tes (`check`, `check-map`, `check-admin-logic`, `check-heatmap-logic`, `check-fase8-logic`, `check-fase8-admin`, `check-demo-site`, `check-demo-api`, `check-demo-seed`) → OK; `node --check public/app.js public/logic.js public/admin.js` + `node --check site/public/demo-api.js site/public/demo-notice.js` → exit 0; `git status` bersih setelah commit.

- [ ] **Step 4: Commit**

```bash
git add docs/LIVE-DEMO.md README.md .ai site
git commit -m "docs(demo): panduan deploy Cloudflare Pages + verifikasi E2E"
```

- [ ] **Step 5: Push branch** — hanya atas instruksi pengguna: `git push -u origin demo-live` (jangan push `master`).
