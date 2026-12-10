# fig-usability-testing — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repo template yang, lewat satu prompt dan bimbingan agen, mengubah prototipe Figma/FigCraft apa pun menjadi sesi usability testing 5 partisipan yang terukur (effectiveness, efficiency, satisfaction) plus ekspor hasil siap disalin ke `Pedoman Evaluasi Usability`.

**Architecture:** Server Node stdlib yang menyajikan prototipe sebagai gambar per-frame + peta hotspot dari `public/prototype-map.json`; aplikasi klien vanilla JS menjalankan wizard 4 langkah dan mencatat klik; `tools/build-map.mjs` mengubah keluaran MCP Figma/FigCraft + `config.json` menjadi peta itu.

**Tech Stack:** Node ≥ 20 stdlib, vanilla HTML/CSS/JS, nol dependency npm. Verifikasi browser: Brave headless via CDP (`LESSONS.md` §10 proyek induk).

**Spec:** [`docs/specs/2026-12-10-fig-usability-testing-design.md`](../../docs/specs/2026-12-10-fig-usability-testing-design.md)

**Revisi:** v2 (2026-12-10) — menerapkan kritik `fut-a` dan `fut-b`. Perubahan besar: kontrak nama dipaku, deadlock lintas-worker dihapus, `computeSummary` tidak lagi hardcode T1–T5/S1–S7.

## Global Constraints

- Nol dependency npm. Hanya `node:*` stdlib.
- Node ≥ 20. Wajib jalan **di WSL maupun langsung di Windows**; tidak ada perintah `bash`-only, tidak ada path `/mnt/*` di berkas yang dikirim pengguna.
- Semua teks antarmuka berbahasa Indonesia.
- `prototype-map.json` beku (spec §10.2). Hanya `tools/build-map.mjs` yang menulisnya.
- Tidak ada `git commit`/`git push` otomatis (`AGENTS.md` §4). Worker **tidak** menyentuh `.ai/*`, `docs/*`, `README.md`.
- Skrip PowerShell wajib ASCII murni (tanpa em dash) — `LESSONS.md` §14.
- Setiap keluaran hasil wajib memuat label `DRAFT` dan peringatan `area-tak-berfungsi` (spec §13).
- **Satu worktree hanya boleh bergantung pada berkas miliknya sendiri.** Bila tes butuh artefak worker lain, artefaknya diganti fixture milik sendiri. Ini mengikat semua task.

### Kontrak Nama Final (mengikat A1–A4 dan B1–B5)

Field sesi (spec §12), nama persis:

| Field | Tipe | Arti |
|---|---|---|
| `kesalahan_hambatan[].jarak_hotspot_px` | number | jarak ke tepi hotspot terdekat, **unit frame** (bukan px CSS) |
| `kesalahan_hambatan[].kategori_klik` | string | salah satu dari 5 nilai di bawah |
| `tugas[].jumlah_kesalahan` | integer | hanya `target-kekecilan` + `berdekatan` + `area-tak-berfungsi` |
| `tugas[].jumlah_navigasi_buntu` | integer | hanya `navigasi-buntu` |
| `tugas[].jumlah_klik_tanpa_data` | integer | hanya `tanpa-data` |

Ambang, dalam **unit frame** (viewBox 1440×900; skala tampilan tidak mengubahnya):

| `jarak_hotspot_px` | `kategori_klik` |
|---|---|
| ≤ 6 | `target-kekecilan` |
| ≤ 50 | `berdekatan` |
| > 50 | `area-tak-berfungsi` |
| `Infinity` (frame tanpa hotspot sama sekali) | `tanpa-data` |
| — (klik mengenai hotspot `target: null`) | `navigasi-buntu` |

`navigasi-buntu` dan `tanpa-data` **tidak** dihitung sebagai kesalahan pengguna, tetapi tetap
disimpan di `kesalahan_hambatan[]` dan dihitung di `distribusiKategori`.

Nama lain yang dipaku:

- Endpoint tulis sesi: **hanya** `POST /api/state`. Tidak ada `/api/submit`.
- Ringkasan: `computeSummary(sessions, konteks)` dengan
  `konteks = { tasks: [{ id }], kuesioner: [{ kode }] }`. Bila `konteks` tidak diberikan,
  turunkan dari `sessions`. Kunci ringkasan: `distribusiKategori` (bukan `metode`).
- `errText`, `flattenErrors`, dan `masalahTeratas` **wajib** mengecualikan `navigasi-buntu`
  dan `tanpa-data`.
- `viewBox` berasal dari `config.viewBox` dan wajib ada. Hotspot di luar `viewBox` → build gagal.
- `build-map.mjs` CLI: `--config <path> --raw <path> --out <path>`; default
  `config.json`, `tools/raw/*.json`, `public/prototype-map.json`.
- Input pengguna di `tools/raw/`; fixture tes di `tools/fixture/`. Dua direktori, jangan dicampur.

## File Structure

| Berkas | Tanggung jawab | Pemilik | Fixture sendiri |
|---|---|---|---|
| `public/logic.js` | fungsi murni: klasifikasi klik, jarak, ringkasan, CSV | A | — |
| `public/app.js`, `index.html`, `style.css` | wizard, pencatatan klik, lock/hotspot | A | — |
| `server.mjs` | HTTP + API + `/admin` + `/admin.csv` | A | — |
| `tests/check.mjs` | asersi logic + integrasi HTTP + penjaga ESM | A | — |
| `tests/fixtures/*` | config + peta + 1 PNG milik A | A | ✅ |
| `tools/build-map.mjs` | adaptor + resolusi + tulis peta | B | — |
| `tools/export-frames.mjs` | verifikasi kelengkapan PNG | B | — |
| `tools/fixture/*` | raw contoh (figcraft & figma) untuk tes | B | ✅ |
| `tools/raw/*` | input pengguna (gitignored) | B | ✅ |
| `demo/*` | 3 frame + config + peta demo | B | ✅ |
| `tests/check-map.mjs` | validasi kontrak peta | B | ✅ |
| `templates/*`, `scripts/allow-port.ps1` | docx kosong, kuisioner, firewall | B | — |
| `config.json`, `AGENTS.md`, `README.md`, `docs/PANDUAN-*.md` | panduan & wawancara | Planner | — |
| `.ai/*` | PRD/TRD/APP-FLOW/DESIGN/PLAN/STATUS | Planner | — |

## Review Focus

1. Frame tanpa `aturanPeran` cocok → tetap dirender `role: "umum"`, tidak crash/hilang.
2. `start`/`goal` menunjuk nama frame tak ada **atau ganda** → `build-map` gagal (exit ≠ 0) sambil mencetak semua kandidat.
3. Hotspot bertumpuk → yang **terakhir** di array menang (tes `classifyClick` ada di A1).
4. Harness dijalankan di Windows sementara `node` menunjuk binari WSL (atau sebaliknya) → server tidak *listen*; panduan memverifikasi `node -v` di lingkungan yang dipakai.
5. Peta punya frame tapi **nol hotspot** → `build-map` dan server menolak, cetak sebab, exit 1.

---

## ## Worker A (`fut-a` / `wFUT-A`) — Harness & Ekspor

Worktree: `../wt-fut-A`, branch `worker/A-harness`. **Tidak boleh** membaca `demo/`, `tools/`, atau `templates/`.

### Task A1: `public/logic.js` generik + F1–F3

**Files:** Create `public/logic.js`, `tests/check.mjs`, `tests/fixtures/config.json`, `tests/fixtures/map.json`, `tests/fixtures/frame.png`

**Interfaces:**
- Consumes: `config.json` (spec §10.1), `prototype-map.json` (spec §10.2) — bentuk saja, bukan berkas nyata.
- Produces (dipakai A2/A3 dan Planner):
  - `toFrameSpace(rect, clientX, clientY, viewBox) -> {x, y}`
  - `classifyClick(frame, x, y) -> number` — indeks hotspot, `-1` bila di luar; **indeks terbesar menang**
  - `distanceToHotspot(frame, x, y) -> number` — jarak ke tepi kotak terdekat; `Infinity` bila `hotspots` kosong
  - `kategoriKlik(jarak) -> "target-kekecilan"|"berdekatan"|"area-tak-berfungsi"|"tanpa-data"`
  - `computeSummary(sessions, konteks) -> { observation, successRate, efficiency, satisfaction, kategori, narrative, masalahTeratas, distribusiKategori }`
  - `csvCell(v)`, `blankSession(kode)`, `restoreSession(json)`, `nextPercobaan(sessions, kode)`
  - **Tidak ada** ekspor `TASK_IDS`.

- [x] **Step 1: Tulis tes yang gagal** — `tests/check.mjs`, memakai `KONTEKS` eksplisit:

```js
const KONTEKS = { tasks: [{ id: "T1" }], kuesioner: [{ kode: "S1" }] };

// F2: ambang dalam unit frame
assert.equal(kategoriKlik(6), "target-kekecilan");
assert.equal(kategoriKlik(6.1), "berdekatan");
assert.equal(kategoriKlik(50), "berdekatan");
assert.equal(kategoriKlik(50.1), "area-tak-berfungsi");
assert.equal(kategoriKlik(Infinity), "tanpa-data");          // bukan area-tak-berfungsi

// F2: jarak geometri
const fr = { id: 1, hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: 2 }] };
assert.equal(distanceToHotspot(fr, 5, 5), 0);
assert.equal(distanceToHotspot(fr, 13, 5), 3);
assert.equal(distanceToHotspot({ id: 1, hotspots: [] }, 1, 1), Infinity);

// Review Focus #3: hotspot bertumpuk -> indeks terakhir menang
const tumpuk = { id: 1, hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: 2 }, { x: 0, y: 0, w: 10, h: 10, target: 3 }] };
assert.equal(classifyClick(tumpuk, 5, 5), 1);

// F1: narasi menyebut tugas 100%, bukan "belum ada"
const s1 = computeSummary([{ kode: "P1", percobaan: 1, kuesioner: { S1: 5 }, komentar: "",
  tugas: [{ id: "T1", status: "Berhasil", waktu_detik: 10, jumlah_langkah: 1, jumlah_kesalahan: 0,
            jumlah_navigasi_buntu: 0, jumlah_klik_tanpa_data: 0, kesalahan_hambatan: [] }] }], KONTEKS);
assert.ok(!/belum ada tugas dengan data keberhasilan 100%/i.test(s1.narrative.effectiveness[0]));
assert.ok(/T1/.test(s1.narrative.effectiveness[0]));

// F3: navigasi-buntu tidak menjadi kesalahan pengguna
const s2 = computeSummary([{ kode: "P1", percobaan: 1, kuesioner: {}, komentar: "",
  tugas: [{ id: "T1", status: "Berhasil", waktu_detik: 5, jumlah_langkah: 1, jumlah_kesalahan: 0,
            jumlah_navigasi_buntu: 1, jumlah_klik_tanpa_data: 0,
            kesalahan_hambatan: [{ layar: "x", x: 1, y: 1, jarak_hotspot_px: 0, kategori_klik: "navigasi-buntu" }] }] }], KONTEKS);
assert.equal(s2.observation[0].kesalahan, "-");
assert.equal(s2.masalahTeratas[0].layar, "-");
assert.equal(s2.observation[0].jumlah_navigasi_buntu, 1);
assert.equal(s2.distribusiKategori["navigasi-buntu"], 1);

// Generik: id tugas & kode kuesioner di luar T1-T5/S1-S7 tidak dibuang
const s6 = computeSummary([{ kode: "X9", percobaan: 1, kuesioner: { Q1: 2 }, komentar: "",
  tugas: [{ id: "K1", status: "Gagal", waktu_detik: 9, jumlah_langkah: 2, jumlah_kesalahan: 1,
            jumlah_navigasi_buntu: 0, jumlah_klik_tanpa_data: 0, kesalahan_hambatan: [] }] }],
  { tasks: [{ id: "K1" }], kuesioner: [{ kode: "Q1" }] });
assert.equal(s6.successRate[0].tugas, "K1");
assert.equal(s6.successRate[0].rate, 0);
assert.equal(s6.satisfaction[0].pernyataan.startsWith("Q1"), true);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → `kategoriKlik is not a function`.
- [x] **Step 3: Implementasikan.** F1 memakai `records.length` (bukan `t.total`). Iterasi tugas dari `konteks.tasks`, kuesioner dari `konteks.kuesioner`; bila `konteks` absen, turunkan dari `sessions`. Kecualikan `navigasi-buntu` + `tanpa-data` dari `errText`/`flattenErrors`/`masalahTeratas`, hitung di `distribusiKategori`.
- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.
- [x] **Step 5: Penjaga sintaks ESM** — pipa tiap `public/*.js` + `server.mjs` (bila ada) ke `node --input-type=module --check` lewat stdin; galat → exit ≠ 0 (`LESSONS.md` §11).
- [x] **Step 6: Siapkan `tests/fixtures/`** — `config.json` mini (1 peran, 2 tugas, 1 pernyataan), `map.json` (2 frame, 2 hotspot), `frame.png` 10×10. Dipakai A2/A3; **jangan** bergantung pada `demo/`.
- [x] **Step 7: Commit** — `git commit -m "feat(logic): peta generik + perbaikan alat ukur F1-F3"`

### Task A2: `server.mjs` generik

**Files:** Create `server.mjs`; Modify `tests/check.mjs`

**Interfaces:**
- Consumes: `computeSummary` (A1), `tests/fixtures/*`.
- Produces: `createServer({ resultsPath, prototypeDir, configPath }) -> http.Server`;
  `parseArgs(argv) -> { demo: boolean, port: number, prototypeDir: string, configPath: string }`.
  Rute spec §10.3. `--demo` → `prototypeDir: "demo"`, `configPath: "demo/config.json"`.

- [x] **Step 1: Tulis tes yang gagal** (integrasi HTTP, semua memakai `tests/fixtures/`):
```js
const srv = createServer({ resultsPath: tmpResults, prototypeDir: "tests/fixtures", configPath: "tests/fixtures/config.json" });
// /api/config 200 dan memuat "aplikasi" dari fixture
// /api/prototype 200 dan tasks.length === 2
// POST /api/state sekali -> 200; dua POST konkuren -> kedua sesi tersimpan
// /api/summary -> 200 DAN menulis data/summary.json
// peta 0 hotspot -> createServer melempar / menolak (Review Focus #5)
// parseArgs(["--demo"]).prototypeDir === "demo"  (tanpa menyentuh demo/ nyata)
```
- [x] **Step 2: Jalankan, pastikan gagal.**
- [x] **Step 3: Implementasikan.** Tolak mulai bila peta 0 frame/0 hotspot: cetak sebab, `exit 1`. Tulis `laporan.md` + `summary.json` **setelah tiap `POST /api/state`** dan pada `GET /api/summary` (bukan hanya saat `/admin` dibuka).
- [x] **Step 4: Jalankan, pastikan lulus.**
- [x] **Step 5: Commit** — `git commit -m "feat(server): rute generik, /api/config, /api/summary, mode demo"`

### Task A3: Klien generik

**Files:** Create `public/index.html`, `public/app.js`, `public/style.css`; Modify `tests/check.mjs`

**Interfaces:** Consumes `classifyClick`, `distanceToHotspot`, `kategoriKlik` (A1); rute A2.

- [x] **Step 1: Tulis tes yang gagal** (statis, tanpa browser): `index.html` memuat `/public/app.js`; tidak ada id tugas `T1..T5` maupun kode `S1..S7` yang di-hardcode di `public/*`; `style.css` tidak punya `display:none` untuk `.skenario`; `app.js` **tidak** mendefinisikan `fetch("/api/submit")`.
- [x] **Step 2: Jalankan, pastikan gagal.**
- [x] **Step 3: Implementasikan.** Angkat dari `../usability/public/*` lalu ambil semua teks dari `/api/config` dan tugas dari `/api/prototype`. Wajib: wizard 4 langkah; frame terkunci + diredupkan sampai "Mulai Tugas"; auto-fit `k = min(1, w/1440, h/900)`; topbar 2 baris dengan teks soal **selalu terlihat**; chrome ringkas 72 px; `#scaleNotice` bila skala < 0,72; toggle sorot area klik tercatat di `bantuan`. Tiap klik meleset menulis `jarak_hotspot_px` + `kategori_klik`; `navigasi-buntu` dan `tanpa-data` menaikkan penghitungnya sendiri, **tidak** menambah `jumlah_kesalahan`.
- [x] **Step 4: Verifikasi browser** — Brave headless CDP (`LESSONS.md` §10), 1366×768 memakai `tests/fixtures/`: skenario terlihat & tidak terpotong, 0 error console, tanpa scroll.
- [x] **Step 5: Commit** — `git commit -m "feat(ui): harness klien generik dari config"`

### Task A4: Ekspor CSV + markdown

**Files:** Modify `server.mjs`, `public/logic.js`, `tests/check.mjs`

- [x] **Step 1: Tulis tes yang gagal** — CSV memuat kolom `Jarak_hotspot_px`, `Kategori_klik`, `Navigasi_buntu`, `Klik_tanpa_data`; `csvCell("=1+1")` diawali `'`; `data/laporan.md` memuat `DRAFT` dan frasa `area-tak-berfungsi`; berkas ditulis setelah POST state walau `/admin` tidak dibuka.
- [x] **Step 2: Jalankan, pastikan gagal.**
- [x] **Step 3: Implementasikan.**
- [x] **Step 4: Jalankan, pastikan lulus.**
- [x] **Step 5: Commit** — `git commit -m "feat(export): CSV + laporan.md dengan peringatan DRAFT"`

---

## ## Worker B (`fut-b` / `wFUT-B`) — Pipeline Prototipe & Template

Worktree: `../wt-fut-B`, branch `worker/B-pipeline`. **Tidak boleh** membaca `public/logic.js`, `public/app.js`, atau `server.mjs`.

### Task B1: `tools/build-map.mjs` generik + adaptor

**Files:** Create `tools/build-map.mjs`, `tools/fixture/raw-figcraft.json`, `tools/fixture/raw-figma.json`, `tools/fixture/raw-figma-tanpa-reaksi.json`, `tools/fixture/config-contoh.json`; Test: `tests/check-map.mjs`

**Interfaces:**
- Consumes: raw dari MCP + `config.json`.
- Produces: `buildMap(raw, config) -> prototypeMap`; `adaptFigcraft(raw) -> rawTernormalisasi`; `adaptFigma(raw) -> rawTernormalisasi`; `resolveFrameId(nameOrId, frames) -> number`.
  Raw ternormalisasi: `{ frames: [{ id: number, nodeId: string, name, bounds: {x,y,width,height}, interactions: [{ node, target: string|null, kind: "navigate"|"overlay" }] }] }`.
  `adaptFigma` memberi **id numerik sintetis** (indeks + 1) dan menyimpan `nodeId` asli; `nodeId` harus string tanpa `:` karena dipakai sebagai nama berkas gambar.

- [x] **Step 1: Tulis tes yang gagal** — `tests/check-map.mjs`, **tanpa mengimpor** `public/logic.js`:
```js
// kontrak peta
assert.equal(map.viewBox.width, 1440);
// Review Focus #2a: nama tak ada
assert.throws(() => buildMap(figcraftRaw, cfg({ start: "tidak ada", goal: "01" })), /tidak ada/);
// Review Focus #2b: nama ganda -> cetak semua id
assert.throws(() => buildMap(figcraftRaw, cfg({ start: "01 Beranda", goal: "01 Beranda" })), /ganda|lebih dari satu/i);
// Review Focus #1: peran tak cocok
assert.equal(map.frames.find((f) => f.name === "99 Lain").role, "umum");
// Figma tanpa reaksi -> gagal keras menuju mode manual
assert.throws(() => buildMap(figmaTanpaReaksi, cfg({})), /tidak mengekspos interaksi/i);
// Review Focus #3 (geometri): hotspot duplikat identik dibuang, urutan dipertahankan
assert.equal(map.meta.duplikatDibuang, 1);
assert.deepEqual(map.frames[0].hotspots.map((h) => h.target), [2, 3]);
// target di luar peta -> null + tercatat
assert.equal(map.frames[0].hotspots.at(-1).target, null);
assert.ok(map.meta.targetLuarPeta.length > 0);
// viewBox dari config, hotspot di luar viewBox -> gagal
assert.throws(() => buildMap(figcraftRaw, cfg({ viewBox: { width: 800, height: 600 } })), /viewBox/i);
```
- [x] **Step 2: Jalankan, pastikan gagal.**
- [x] **Step 3: Implementasikan.** `roleOf` diganti `config.aturanPeran` (awalan 2 digit); tak cocok → `"umum"`; peran `error` dibuang. `resolveFrameId`: trim; string numerik yang cocok dengan id → id; cocok nama 1× → id; 0× → `throw` nama; >1× → `throw` daftar id. CLI `--config --raw --out`; **exit 1** bila frame 0 atau hotspot 0.
- [x] **Step 4: Jalankan, pastikan lulus.**
- [x] **Step 5: Commit** — `git commit -m "feat(build-map): pipeline generik + adaptor figma/figcraft"`

### Task B2: `demo/` 3 frame + peta demo

**Files:** Create `demo/frames/{01,02,03}.png`, `demo/config.json`, `demo/prototype-map.json`; Modify `tests/check-map.mjs`

- [x] **Step 1: Tulis tes yang gagal** — peta demo: 3 frame, hotspot > 0, **5 tugas**; `start !== goal` untuk semua; minimal satu tugas punya hotspot menuju `goal`; minimal satu hotspot `kind: "overlay"`; minimal satu `target: null`.
- [x] **Step 2: Buat 3 PNG 1440×900** (label DEMO 01/02/03) + `demo/config.json` dengan pasangan berarah: A→B, A→C, B→A, B→C, C→A.
- [x] **Step 3: Build** — `node tools/build-map.mjs --config demo/config.json --raw tools/fixture/raw-demo.json --out demo/prototype-map.json`.
- [x] **Step 4: Jalankan, pastikan lulus.**
- [x] **Step 5: Commit** — `git commit -m "feat(demo): 3 frame placeholder + 5 tugas berarah"`

### Task B3: `export-frames`, firewall ASCII, template JSON

**Files:** Create `tools/export-frames.mjs`, `scripts/allow-port.ps1`, `templates/kuisioner.json`, `templates/tugas-contoh.json`; Modify `tests/check-map.mjs`

- [x] **Step 1: Tulis tes yang gagal** — `allow-port.ps1` semua byte < 128; `kuisioner.json` tepat 7 pernyataan `S1..S7`; `export-frames` exit 1 bila jumlah PNG ≠ jumlah frame di peta.
- [x] **Step 2: Jalankan, pastikan gagal.**
- [x] **Step 3: Implementasikan.** `allow-port.ps1` ASCII murni, parameter `-Port` default 8080 (`LESSONS.md` §14).
- [x] **Step 4: Jalankan, pastikan lulus.**
- [x] **Step 5: Commit** — `git commit -m "feat(tools,templates): export-frames, firewall ASCII, kuisioner baku"`

### Task B4: `templates/Pedoman-Evaluasi-Usability.docx`

**Files:** Create `templates/Pedoman-Evaluasi-Usability.docx`; Modify `tests/check-map.mjs`

- [x] **Step 1: Tulis tes yang gagal** — docx dibaca sebagai zip: `word/document.xml` di-`inflateRawSync`, memuat 6 nama bagian dan **tidak** memuat nama/NPM mahasiswa.
- [x] **Step 2: Jalankan, pastikan gagal** (`ENOENT`).
- [x] **Step 3: Hasilkan docx sekali** (lewat MCP WordCraft bila tersedia, atau sunting salinan `../usability/docs/Pedoman-Evaluasi-Usability-IMK-terisi.docx` dengan pembaca zip ~30 baris). Commit binernya. **Jangan** membuat docx saat runtime.
- [x] **Step 4: Jalankan, pastikan lulus.**
- [x] **Step 5: Commit** — `git commit -m "feat(templates): pedoman evaluasi kosong untuk template"`

### Task B5: Validasi kontrak peta final

**Files:** Modify `tests/check-map.mjs`

- [x] **Step 1: Tambahkan asersi** — tiap hotspot punya `x,y,w,h,kind,target`; `kind ∈ {navigate,overlay}`; tidak ada duplikat identik; `meta.sumber ∈ {figma,figcraft}`; setiap `tasks[].start|goal` ada di `frames`.
- [x] **Step 2: Jalankan, pastikan gagal** bila ada field hilang.
- [x] **Step 3: Perbaiki `build-map`** (bukan tesnya).
- [x] **Step 4: Jalankan, pastikan lulus.**
- [x] **Step 5: Commit** — `git commit -m "test(map): validasi kontrak peta lengkap"`

---

## ## Integrasi (Planner)

- [x] **P1** `AGENTS.md` template: skrip wawancara 9 pertanyaan (spec §8) + cabang WSL vs Windows (spec §8.1) + larangan push. — selesai
- [x] **P2** `config.json` contoh + `LICENSE` MIT + `.gitignore` mencakup `tools/raw/`. — selesai (juga `public/frames/`)
- [x] **P3** `docs/PANDUAN-SETUP.md` (termasuk prosedur **mode manual** bila MCP tidak mengekspos interaksi) + `docs/PANDUAN-SESI.md`. — selesai
- [x] **P4** `README.md` format `BLANK_README` + blok prompt + `Alfar0nt/fig-usability-testing`. — selesai (4 gambar, menunggu pengambilan ulang setelah perbaikan A3)
- [x] **P5** QC integrasi di branch `integrasi`: `node tests/check.mjs` + `node tests/check-map.mjs`; **baru di sini** `node server.mjs --demo` diuji menyelesaikan T1–T5 lewat CDP tanpa error console. — selesai (4 putaran perbaikan A3)
- [x] **P6** 4 screenshot `assets/readme/*.png` dari mode demo. — selesai
- [x] **P7** Uji kering alur-dipandu pada proyek tiruan (prompt → config → build-map → server), termasuk cabang Windows-native; catat di `LESSONS.md`. — selesai (`node.exe v26.13.0`, port 8095)
- [x] **P8** Bersihkan worktree + branch; `data/` bersih; laporkan; **tidak** push tanpa izin. — selesai (push atas izin user)

## Definition of Done (keseluruhan)

1. `node tests/check.mjs` dan `node tests/check-map.mjs` lulus di branch integrasi, dan **masing-masing juga lulus di worktree worker-nya sendiri** (bukti tidak ada ketergantungan lintas-worktree).
2. `node server.mjs --demo` menyelesaikan T1–T5 sekali jalan: 0 error console, 0 respons ≥ 400, tanpa scroll pada **layar tugas** di 1366×768. (Layar kuesioner boleh memanjang: 7 pernyataan + komentar tidak muat di 768 px.)
3. `build-map.mjs` gagal keras (exit 1) pada: frame 0, hotspot 0, nama frame tak ada, nama ganda, hotspot di luar viewBox, Figma tanpa reaksi — masing-masing dibuktikan dengan menjalankannya pada input rusak.
4. `/admin` dan `/admin.csv` menampilkan `Jarak_hotspot_px` + `Kategori_klik`; `data/laporan.md` memuat `DRAFT`; keduanya tertulis walau `/admin` tidak dibuka.
5. Empat screenshot README benar-benar dari `demo/`; `README.md` mengikuti bagian `BLANK_README`.
6. Alur-dipandu terbukti pada proyek tiruan, termasuk cabang Windows-native.
7. Tidak ada dependency npm; tidak ada path `/mnt/` di kode, `config.json`, atau perintah yang dikirim ke pengguna.
8. Tidak ada `T1..T5`/`S1..S7` ter-hardcode di `public/*` maupun `public/logic.js` (dibuktikan tes statis).

## Catatan Revisi (v1 → v2)

| Temuan kritik | Perbaikan |
|---|---|
| Deadlock A↔B (tes A butuh `demo/`, tes B impor `logic.js`) | A punya `tests/fixtures/`; B tidak mengimpor `public/*`; uji demo pindah ke P5 |
| Nama field/endpoint ambigu | "Kontrak Nama Final" di atas; `/api/state` tunggal; `jarak_hotspot_px` |
| F3 tak bisa lulus tanpa filter | `errText`/`flattenErrors`/`masalahTeratas` mengecualikan `navigasi-buntu` + `tanpa-data` |
| `TASK_IDS`/`PERNYATAAN` hardcode | `computeSummary(sessions, konteks)`; `konteks` dari config |
| Ambang "px" ambigu | ambang **unit frame**; `tanpa-data` untuk `Infinity` |
| Kapan laporan ditulis | setelah tiap `POST /api/state` + pada `/api/summary`; `--demo` set `configPath` juga |
| Figma tak punya `interactions`/`absoluteBounds` | raw ternormalisasi + id sintetis + `nodeId` string; tanpa reaksi → gagal keras → mode manual |
| Nama frame ganda | `resolveFrameId` cocokkan trim, throw + cetak semua id |
| Demo `start === goal` bikin tes palsu | 5 pasangan berarah, `start !== goal`, ada overlay + `target: null` |
| docx butuh zip reader | dibuat sekali, di-commit; tes pakai `inflateRawSync` |
| CLI menimpa fixture | `--config --raw --out`; `tools/raw/` vs `tools/fixture/` |
| viewBox | dari `config.viewBox`, wajib; hotspot di luar → gagal |