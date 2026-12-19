# fig-usability-testing — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Repo template yang, lewat satu prompt dan bimbingan agen, mengubah prototipe Figma/FigCraft apa pun menjadi sesi usability testing 5 partisipan yang terukur (effectiveness, efficiency, satisfaction) plus ekspor hasil siap disalin ke `Pedoman Evaluasi Usability`.

**Architecture:** Server Node stdlib yang menyajikan prototipe sebagai gambar per-frame + peta hotspot dari `public/prototype-map.json`; aplikasi klien vanilla JS menjalankan wizard 4 langkah dan mencatat klik; `tools/build-map.mjs` mengubah keluaran MCP Figma/FigCraft + `config.json` menjadi peta itu.

**Tech Stack:** Node ≥ 20 stdlib, vanilla HTML/CSS/JS, nol dependency npm. Verifikasi browser: Brave headless via CDP (`LESSONS.md` §10 proyek induk).

**Spec:** [`docs/specs/2026-12-10-fig-usability-testing-design.md`](../docs/specs/2026-12-10-fig-usability-testing-design.md)

**Revisi:** v2 (2026-12-10) — menerapkan kritik `fut-a` dan `fut-b`. Perubahan besar: kontrak nama dipaku, deadlock lintas-worker dihapus, `computeSummary` tidak lagi hardcode T1–T5/S1–S7.

## Global Constraints

- Nol dependency npm. Hanya `node:*` stdlib.
- Node ≥ 20. Wajib jalan **di WSL maupun langsung di Windows**; tidak ada perintah `bash`-only, tidak ada path `/mnt/*` di berkas yang dikirim pengguna.
- Semua teks antarmuka berbahasa Indonesia.
- `prototype-map.json` beku (spec §10.2). Hanya `tools/build-map.mjs` yang menulisnya.
- Tidak ada `git commit`/`git push` otomatis (`AGENTS.md` §4). Worker **tidak** menyentuh `.ai/*`, `docs/*`, `README.md`.
- Skrip PowerShell wajib ASCII murni (tanpa em dash) — `LESSONS.md` §14 proyek induk.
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
- [x] **Step 5: Penjaga sintaks ESM** — pipa tiap `public/*.js` + `server.mjs` (bila ada) ke `node --input-type=module --check` lewat stdin; galat → exit ≠ 0 (`LESSONS.md` §11 proyek induk).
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
- [x] **Step 4: Verifikasi browser** — Brave headless CDP (`LESSONS.md` §10 proyek induk), 1366×768 memakai `tests/fixtures/`: skenario terlihat & tidak terpotong, 0 error console, tanpa scroll.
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
- [x] **Step 3: Implementasikan.** `allow-port.ps1` ASCII murni, parameter `-Port` default 8080 (`LESSONS.md` §14 proyek induk).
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

---

# FASE 2 — Fitur Bergaya Maze

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Menambah lima pengalaman bergaya Maze ke harness yang sudah ada — input teks asli,
panel instruksi mengapung, layar penuh, pertanyaan lanjutan per tugas, dan mode sesi
pemula/expert — tanpa dependency npm baru.

**Architecture:** Semua logika baru yang murni masuk `public/logic.js` (dites tanpa DOM).
`tools/build-map.mjs` tetap satu-satunya penulis `public/prototype-map.json` dan menjadi tempat
resolusi `aturanInput`. Klien (`public/*`) hanya menambah tiga lapisan tampilan: `<aside
id="instruksi">`, `#inputLayer`, `#followUpModal`, digerbangi kelas `body.mode-pemula`.
Server hanya menambah dua tautan berbagi di `/admin` — tidak ada state baru.

**Tech Stack:** Node ≥ 20 stdlib, HTML/CSS/ESM vanilla, `node:test`-gaya assert sendiri di
`tests/check.mjs` + `tests/check-map.mjs`.

**Spec:** `docs/specs/2026-12-11-fitur-maze-design.md` (aditif ke
`docs/specs/2026-12-10-fig-usability-testing-design.md`)

## Global Constraints

- Node ≥ 20, **stdlib saja**. Nol dependency npm, tidak ada `package.json`.
- Harus jalan di WSL **dan** Windows langsung (`node.exe`). Tidak ada path `/mnt/` di kode,
  `config.json`, atau perintah yang dikirim ke pengguna.
- `config.json` tetap **satu-satunya sumber teks**. `public/prototype-map.json` tetap ditulis
  **hanya** oleh `tools/build-map.mjs`.
- Ambang klasifikasi klik tetap dalam **unit frame** (viewBox 1440×900), bukan px CSS.
- Tidak menyentuh `usability/`, tidak mengubah berkas prototipe pengguna, tidak `git push`
  tanpa izin pengguna.
- Semua teks antarmuka berbahasa Indonesia. Tidak menyisipkan `T1..T5`/`S1..S7` ke `public/*`.
- Satu worker, satu worktree, satu branch. **Tanpa** pemecahan paralel (LESSONS.md §1).

## Review Focus

Yang paling mungkin menggigit pemakai, urut peluang:

1. **`data/results.json` lama (tanpa field Fase 2).** Harus tetap terbaca: kolom CSV baru
   kosong, `/admin` tidak galat, `computeSummary` tidak `throw`.
2. **`?mode=` bernilai ngawur** (`?mode=pemulaa`, `?mode=`, `?mode=<script>`). Harus diam-diam
   jatuh ke `config.modeSesi`; tidak ada yang dirender dari nilai itu.
3. **Hotspot input yang tumpang tindih** dengan hotspot navigasi. `build-map` menolak >50%;
   bila peta lama tetap memuatnya, klik di area itu **tidak boleh** tercatat sebagai klik meleset.
4. **Muat ulang di tengah modal lanjutan.** Rekaman tugas harus sudah ada tanpa `follow_up`,
   dan modal harus muncul lagi setelah reload.
5. **Kolom kata sandi.** Peserta mengetik; `input[].nilai` harus tetap `null` dan tidak pernah
   masuk CSV, `results.json` mentah, maupun `laporan.md`.

## File Structure

| Berkas | Tanggung jawab | Aksi |
|---|---|---|
| `public/logic.js` | Logika murni: input, jalur, followUp, mode, CSV | modify |
| `tools/build-map.mjs` | Resolusi `aturanInput`, hard-fail baru | modify |
| `public/index.html` | `<aside id="instruksi">`, `#inputLayer`, `#followUpModal` | modify |
| `public/app.js` | Orkestrasi UI ketiga lapisan + mode + layar penuh | modify |
| `public/style.css` | Gaya panel mengapung, input, modal, `body.mode-pemula` | modify |
| `server.mjs` | Dua tautan mode di `/admin` | modify |
| `config.json`, `demo/config.json` | Contoh `modeSesi`/`tampilan`/`aturanInput`/`followUp` | modify |
| `tools/fixture/raw-demo.json` | Tambah satu hotspot bernama “Cari” di frame 02 | modify |
| `tests/check.mjs`, `tests/check-map.mjs` | Tes Fase 2 | modify |
| `AGENTS.md`, `README.md`, `docs/PANDUAN-SESI.md` | Wawancara + dokumen | modify |

## Resolusi Pertanyaan Reviewer (builder check, 2026-12-11)

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Panel vs “skenario selalu terlihat” | Jaminan dilunakkan: **panel terbuka saat tugas dimulai**; partisipan boleh menutupnya sendiri. Asersi statis `display:none` diganti asersi “mulai terbuka”. |
| 2 | Bisakah tugas `Gagal` di mode pemula? | **Ya.** `#btnGagal` tetap ada di pemula, labelnya “Lewati tugas”, tetap mencatat `status: "Gagal"`. Tanpa ini `successRate` = 100% dan angka dosen kolaps. |
| 3 | Di mana hotspot input & bagaimana dilewati | Satu array `frame.hotspots[]`, `tipe: "input"`, tanpa `target`. `classifyClick` memeriksa input **lebih dulu** dan mengembalikan `-2`; `clickHotspot` mengabaikan `-2`. BFS hanya menelusuri `target != null && tipe !== "input"`. |
| 4 | Modal pada jalur manual + urutan simpan | Modal dipicu untuk **semua** jalur `finishTask`. Rekaman disimpan lebih dulu (status + metrik), `follow_up` menyusul. Reload → modal dibuka ulang bila `follow_up` masih kosong. |
| 5 | `tampilan.sorotOtomatis` | **Dihapus** dari kontrak. Tak diminta, tak ada perilaku. Tombol `#btnSorot` sudah cukup. |
| 6 | Semantik `aturanInput.cocok` | Substring **case-insensitive** pada nama hotspot setelah normalisasi (trim, rapatkan spasi). Entri dievaluasi berurutan, yang pertama cocok menang; **satu entri boleh cocok ke banyak hotspot** (nama sama di beberapa frame itu wajar). Cocok ke **0** hotspot → `build-map` gagal keras. |
| 7 | Skema `pilihan` + wajib | `{ kode, jenis: "pilihan", pertanyaan, opsi: ["A","B"] }`. Wajib: `ya-tidak`, `skala`, `pilihan` → ya; `teks` → tidak. |
| 8 | Semantik BFS / `jalur_cocok` | BFS atas hotspot `target != null` && `tipe !== "input"` (overlay **termasuk**). `jalur_cocok` = `jalur` sama persis dengan hasil BFS sampai kemunculan pertama `goal`. Menutup overlay **tidak** mendorong frame ke `jalur`. |
| 9 | Segmentasi mode di laporan | Angka utama tetap digabung; **`mode_sesi` masuk setiap baris CSV** dan tabel `laporan.md`, jadi pemisahan bisa dilakukan di spreadsheet. Tidak ada restrukturisasi `computeSummary`. Nama field diseragamkan: rekaman memakai `input[].nama` (dari `aturanInput.label`, default nama hotspot). |

---

### Task F2.1: `public/logic.js` — input, jalur, followUp, mode (murni)

**Files:**
- Modify: `public/logic.js`
- Test: `tests/check.mjs`

**Interfaces:**
- Consumes: `computeSummary(input, konteks)` yang sudah ada (`KONTEKS` eksplisit di tes).
- Produces:
  - `normalisasiNama(teks: string) -> string`
  - `inputCocok(namaHotspot: string, aturanInput: Array) -> { jenis: string, label: string } | null`
  - `inputDisimpan(jenis: string) -> boolean`
  - `jalurTerpendek(map, dariId, keId) -> string[] | null`
  - `jalurCocok(jalur: string[], diharapkan: string[]) -> boolean`
  - `ringkasFollowUp(records, followUp) -> Record<string, { jenis, jumlah?: Record<string, number>, rataRata?: number, contoh?: string[] }>`
  - `modeSesiSah(nilai: unknown) -> "pemula" | "expert" | null`
  - `computeSummary` menambah `baris[].modeSesi`, `baris[].jalurCocok`, `baris[].input`, `baris[].followUp`, dan `summary.ringkasFollowUp`.

- [x] **Step 1: Tulis tes yang gagal** — tambahkan ke `tests/check.mjs`:

```js
// normalisasiNama: "  Kata  Sandi " -> "kata sandi"
// inputCocok("Kata Sandi", [{cocok:"kata sandi",jenis:"password",label:"Kata sandi"}]) -> {jenis:"password",label:"Kata sandi"}
// inputCocok("Cari produk", [{cocok:"cari",jenis:"cari"}]) -> {jenis:"cari",label:"Cari produk"}
// inputCocok("Tombol Masuk", [{cocok:"cari",...}]) -> null
// inputDisimpan("password") === false ; inputDisimpan("teks") === true
// jalurTerpendek(MAP, "01", "03") -> ["01","02","03"]
// jalurTerpendek(MAP, "03", "01") -> ["03","01"]
// jalurTerpendek(MAP, "01", "99") -> null   // id tak ada
// hotspot tipe "input" tidak dipakai BFS: map dengan 01->input(99) WAJIB -> ["01","02","99"]
// jalurCocok(["01","02","03"], ["01","02","03"]) === true
// jalurCocok(["01","02","02","03"], ["01","02","03"]) === false
// modeSesiSah("pemula") === "pemula" ; modeSesiSah("<script>") === null ; modeSesiSah(undefined) === null
// computeSummary(recordsLama, KONTEKS) tidak throw dan baris[].modeSesi kosong
// computeSummary(recordsDenganFu, KONTEKS).ringkasFollowUp.FU2.rataRata === 5.5
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → `normalisasiNama is not a function`.

- [x] **Step 3: Implementasikan** `public/logic.js`. BFS memakai antrean sederhana; sisi graf
  = `frame.hotspots` dengan `target != null && tipe !== "input"`, hasil berupa id frame sebagai
  string. `ringkasFollowUp` mengabaikan `jenis: "teks"` (kumpulkan maksimum 5 `contoh`), untuk
  `skala` hitung `rataRata` + `sebaran`, untuk `ya-tidak`/`pilihan` hitung `jumlah` per nilai.
  Semua fungsi defensif: `records` tanpa field Fase 2 → nilai kosong, bukan galat.

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.
  Lalu pipa `public/logic.js` ke `node --input-type=module --check` lewat stdin (penjaga ESM).

- [x] **Step 5: Commit** — `git commit -m "feat(logic): input, jalur BFS, ringkas followUp, mode sesi"`

---

### Task F2.2: `tools/build-map.mjs` — resolusi `aturanInput` + dua hard-fail baru

**Files:**
- Modify: `tools/build-map.mjs`, `demo/config.json`, `tools/fixture/raw-demo.json`
- Test: `tests/check-map.mjs`

**Interfaces:**
- Consumes: `aturanInput` dari `config.json` (bentuk di spec §7.1).
- Produces: setiap hotspot di `public/prototype-map.json` mendapat `tipe` (`"navigasi"` default)
  dan — bila input — `input: { nama, jenis }`. Hotspot input **tidak** punya `target`.

- [x] **Step 1: Tulis tes yang gagal** di `tests/check-map.mjs` (tanpa mengimpor `public/*`):
  hotspot bernama “Kata Sandi” pada raw fixture menjadi `{tipe:"input", input:{jenis:"password"}, target:null}`;
  nama “Masuk” tetap `tipe:"navigasi"`; `build-map` exit 1 bila sebuah entri `cocok` tidak
  menemukan hotspot; exit 1 bila hotspot input menutup >50% area hotspot navigasi; entri
  manual (`frame` + `x/y/w/h`) disuntikkan walau tak ada di raw; peta demo hasil build
  memuat tepat satu hotspot input.

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check-map.mjs` → tes baru merah.

- [x] **Step 3: Implementasikan.** Urutan: bangun hotspot navigasi dari raw → tempel entri
  `aturanInput` `cocok` (pertama cocok menang, boleh banyak) → tempel entri manual
  (`frame` dikembalikan lewat `resolveFrameId` yang sudah ada) → validasi tumpang tindih →
  tandai `tipe`/`input` → tulis keluaran. Tambah “Cari” ke frame 02 di
  `tools/fixture/raw-demo.json` dan `aturuanInput` + `followUp` ke `demo/config.json`.

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check-map.mjs` → `OK check-map`;
  lalu `node tools/build-map.mjs --config demo/config.json --raw tools/fixture/raw-demo.json
  --out demo/prototype-map.json` dan periksa keenam masukan buruk lama **masih** exit 1.

- [x] **Step 5: Commit** — `git commit -m "feat(build-map): resolusi aturanInput + hard-fail tumpang tindih"`

---

### Task F2.3: Klien — panel instruksi, mode sesi, layar penuh

**Files:**
- Modify: `public/index.html`, `public/app.js`, `public/style.css`
- Test: `tests/check.mjs` (asersi statis, tanpa browser)

**Interfaces:**
- Consumes: `modeSesiSah` (F2.1), `config.modeSesi`, `config.tampilan`.
- Produces: `<aside id="instruksi">` berisi `#skenario`/`#roleBadge`/`#progress`,
  `#btnInstruksi`; `body.mode-pemula`; `session.mode_sesi`; `session.tampilan.instruksiTerbuka`.

- [x] **Step 1: Tulis tes yang gagal** — asersi statis: `index.html` memuat `id="instruksi"` dan
  `id="btnInstruksi"`; `.skenario` **tidak** lagi di dalam `.topbar`; `style.css` memuat
  `body.mode-pemula .timer{display:none}`; `app.js` memuat `requestFullscreen` dan
  `URLSearchParams`; asersi lama “`#skenario` selalu terlihat” **diganti** menjadi “panel
  instruksi terbuka saat tugas dimulai”.

- [x] **Step 2: Jalankan, pastikan gagal.**

- [x] **Step 3: Implementasikan.** Pindahkan `.skenario`, `#roleBadge`, `#progress` ke `<aside>`
  `position: fixed` pada sudut dari `config.tampilan.posisiInstruksi` (kiri-bawah default),
  dengan `#btnInstruksi` untuk tutup/buka; status disimpan di `session.tampilan.instruksiTerbuka`
  dan dipulihkan saat `init()`. Mode dibaca berurutan `?mode=` → `config.modeSesi` → `"expert"`
  lewat `modeSesiSah`, ditulis ke `session.mode_sesi`, dan menyalakan `body.mode-pemula`.
  Di pemula: sembunyikan `#timer`, `#chips`, `#btnSorot`; teks `#btnBerhasil` jadi
  “Sudah selesai”; `#btnGagal` tetap ada dengan teks “Lewati tugas”; `#scaleNotice` tetap tampil
  (bukan bagian rasa “ujian”). Layar penuh: `document.documentElement.requestFullscreen()`
  di dalam handler `#btnMulai`, `.catch(() => {})`.

- [x] **Step 4: Verifikasi** — `node tests/check.mjs` → `OK check`; buka `--demo` di Brave
  headless 1366×768 dengan `?mode=pemula`: timer/chip/sorot tak terlihat, panel mengapung,
  klik “Mulai Tugas” masuk layar penuh atau gagal dengan aman, 0 error console.

- [x] **Step 5: Commit** — `git commit -m "feat(ui): panel instruksi mengapung, mode sesi, layar penuh"`

---

### Task F2.4: Klien — hotspot input + perekaman tugas diperluas

**Files:**
- Modify: `public/app.js`, `public/style.css`, `public/logic.js` (hanya `classifyClick`)
- Test: `tests/check.mjs`

**Interfaces:**
- Consumes: hotspot `{tipe:"input", input:{nama,jenis}}` dari F2.2; `inputDisimpan`,
  `jalurTerpendek`, `jalurCocok` dari F2.1.
- Produces: `#inputLayer`; `active.input[]` = `{ nama, jenis, terisi, panjang, nilai }`;
  `active.kriteria_sukses`, `active.jalur_diharapkan`, `active.jalur_cocok`;
  `classifyClick` mengembalikan `-2` untuk titik di dalam hotspot input.

- [x] **Step 1: Tulis tes yang gagal** — `classifyClick(frameDenganInput, x, y)` di dalam hotspot
  input → `-2`; `computeSummary` menulis `input_nilai` kosong untuk `jenis: "password"` walau
  `nilai` terisi; `csvCell` tetap mengawali `'` untuk teks yang diawali `=`;
  `computeSummary` menulis `Jalur_cocok` dari `record.jalur_cocok` (`"ya"`/`"tidak"`).

- [x] **Step 2: Jalankan, pastikan gagal.**

- [x] **Step 3: Implementasikan.** `#inputLayer` dirender bersaudara dengan `#hotspots`, **di
  atas**nya (`z-index` lebih tinggi), satu `<input>`/`<textarea>` per hotspot input dengan
  posisi/ukuran persis kotak hotspot, `background: transparent`, `font` disetel agar sejajar
  gambar. `classifyClick` memeriksa hotspot input lebih dulu → `-2`; `clickHotspot` mengabaikan
  `-2` (tanpa langkah, tanpa meleset, tanpa navigasi). Isi kolom dicatat ke `active.input[]`
  dengan debounce 300 ms; `nilai` hanya bila `inputDisimpan(jenis)`. Di `finishTask`, isi
  `kriteria_sukses: "goal"`, `jalur_diharapkan: jalurTerpendek(map, task.start, task.goal)`,
  dan `jalur_cocok: jalurCocok(active.jalur, jalur_diharapkan)`; bila `jalurTerpendek`
  mengembalikan `null`, tulis `jalur_cocok: null` dan jangan gagal.

- [x] **Step 4: Verifikasi** — `node tests/check.mjs` → `OK check`; di `--demo`, mengetik “Cari”
  membuat `results.json` memuat satu entri `input` dengan `terisi: true`, dan `jumlah_langkah`
  tidak bertambah.

- [x] **Step 5: Commit** — `git commit -m "feat(ui): input asli di atas hotspot + perekaman nilai"`

---

### Task F2.5: Klien — modal pertanyaan lanjutan

**Files:**
- Modify: `public/index.html`, `public/app.js`, `public/style.css`
- Test: `tests/check.mjs`

**Interfaces:**
- Consumes: `config.followUp`; `ringkasFollowUp` (F2.1).
- Produces: `#followUpModal`; `active.follow_up` = `Record<kode, jawaban>`; dipicu di
  `finishTask()` untuk **semua** jalur.

- [x] **Step 1: Tulis tes yang gagal** — asersi statis: `app.js` memanggil
  `bukaFollowUp` di dalam `finishTask`; `index.html` memuat `id="followUpModal"` dengan
  `role="dialog"`; `app.js` memuat `wajib` dengan default `false` hanya untuk `jenis: "teks"`.

- [x] **Step 2: Jalankan, pastikan gagal.**

- [x] **Step 3: Implementasikan.** `finishTask` tetap menyimpan rekaman lebih dulu seperti
  sekarang, lalu memanggil `bukaFollowUp(session.ui.tugasSelesai)`. Modal merender tiap
  `followUp`: `ya-tidak` → dua tombol, praterisi dari `status` (`Berhasil` → “ya”);
  `skala` → radio `min..max` dengan label; `pilihan` → satu radio per `opsi`; `teks` → textarea.
  Tombol “Lanjut” mati sampai semua pertanyaan bukan-`teks` terjawab; `#btnLanjutKuesioner`
  dinonaktifkan selama modal terbuka. Kirim → tulis `active.follow_up`, tutup, `save()`.
  `init()`: bila tugas selesai terakhir punya `follow_up` kosong, buka lagi modalnya.
  `config.followUp` kosong/absen → tak ada modal (perilaku v1).

- [x] **Step 4: Verifikasi** — di `--demo`, T1 dan T3 (tuntas **otomatis** saat frame `goal`
  tercapai) **wajib** memunculkan modal; muat ulang di tengah modal memunculkannya lagi;
  `results.json` memuat `follow_up` setelah dijawab.

- [x] **Step 5: Commit** — `git commit -m "feat(ui): modal pertanyaan lanjutan per tugas"`

---

### Task F2.6: Server, ekspor, konfigurasi, dokumen

**Files:**
- Modify: `server.mjs`, `config.json`, `AGENTS.md`, `README.md`, `docs/PANDUAN-SESI.md`
- Test: `tests/check.mjs`

**Interfaces:**
- Consumes: `computeSummary` versi F2.1.
- Produces: `/admin` memuat dua tautan `?mode=`; header CSV +5 kolom; `laporan.md` memuat
  sebaran `followUp` dan `Mode sesi`.

- [x] **Step 1: Tulis tes yang gagal** — `renderAdmin` memuat `?mode=pemula` **dan**
  `?mode=expert`; header CSV memuat `Mode_sesi`, `Jalur_cocok`, `Input_terisi`, `Input_nilai`,
  `Follow_up`; `laporan.md` memuat `### Jawaban lanjutan` dan `Mode sesi`;
  `config.json` memuat `modeSesi`, `tampilan`, `aturanInput`, `followUp`;
  `AGENTS.md` memuat tiga pertanyaan wawancara baru (mode default, posisi panel, kolom input).

- [x] **Step 2: Jalankan, pastikan gagal.**

- [x] **Step 3: Implementasikan.** `/admin`: hitung alamat LAN (sudah ada logika cetak alamat di
  `server.mjs`) lalu cetak `<a href="http://<ip>:<port>/?mode=pemula">` dan `expert`.
  CSV: ambil `input_terisi` = `Nama=terisi;...`, `input_nilai` = entri non-password saja,
  `follow_up` = `FU1=ya;FU2=6`. `laporan.md`: tambah bagian sebaran `followUp` + kolom mode.
  `AGENTS.md`: tiga pertanyaan baru di §1 dan catatan mode di §5. `README.md` +
  `docs/PANDUAN-SESI.md`: satu paragraf mode sesi dan tautan berbagi dari `/admin`.

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.

- [x] **Step 5: Commit** — `git commit -m "feat(export,docs): kolom input/followUp/mode, tautan mode di /admin"`

---

### Task F2.7: Verifikasi E2E Fase 2

**Files:** tidak ada berkas sumber baru; bukti ditulis di `.ai/STATUS.md` (bagian Fase 2).

- [x] **Step 1: DoD Fase 2** — jalankan `node server.mjs --demo` di WSL pada port bebas, skrip
  E2E (`/tmp/opencode/e2e/demo-e2e.mjs` disesuaikan) menyelesaikan T1–T5 dengan:
  modal lanjutan muncul di kelima tugas **termasuk T1/T3 yang otomatis**; satu tugas dikerjakan
  dalam `?mode=pemula` sambil sengaja salah klik → `jumlah_kesalahan > 0` **dan** timer/chip
  tidak terlihat; satu mengetik di hotspot “Cari” → `input[]` terisi; 0 error console;
  0 respons ≥ 400.
- [x] **Step 2: CSV & laporan** — unduh `/admin.csv`: ada 5 kolom baru, `Input_nilai` kosong
  untuk baris password, `Follow_up` terisi. `data/laporan.md` memuat `### Jawaban lanjutan`.
- [x] **Step 3: Data lama** — jalankan `node tests/check.mjs` dengan
  `tests/fixtures/results-lama.json` (rekaman v1) → lulus, kolom baru kosong, tanpa galat.
- [x] **Step 4: Windows-native** — ulangi Step 1 dengan `node.exe` pada port lain; catat
  versi `node.exe` dan hasilnya.
- [x] **Step 5: Screenshot README** — perbarui `assets/readme/02-tugas.png` (panel mengapung +
  input) dan `03-kuesioner.png` bila berubah; `04-admin.png` karena `/admin` bertambah tautan.
- [x] **Step 6: Commit** — `git commit -m "test(e2e): bukti DoD Fase 2 + screenshot README"`

## Definition of Done (Fase 2)

1. `node tests/check.mjs` dan `node tests/check-map.mjs` lulus; `build-map` tetap exit 1 pada
   keenam masukan buruk lama **plus** dua yang baru (entri `cocok` tanpa hasil, tumpang tindih >50%).
2. Demo T1–T5 selesai; modal lanjutan muncul di kelima tugas; `follow_up` tersimpan.
3. Mode pemula: timer/chip/sorot tak terlihat, tombol “Lewati tugas” mencatat `Gagal`, dan
   `jumlah_kesalahan`/`jalur` tetap terisi penuh.
4. Hotspot input: mengetik tidak menambah `jumlah_langkah`, tidak menambah klik meleset, tidak
   memindahkan frame; `nilai` `null` untuk `jenis: "password"`.
5. CSV +5 kolom terisi benar; `laporan.md` memuat `### Jawaban lanjutan`; rekaman v1 tetap terbaca.
6. `?mode=` bernilai ngawur jatuh ke `config.modeSesi` tanpa galat console.
7. Layar penuh masuk saat “Mulai Tugas” di Brave/Chrome; gagal aman di headless.
8. Jalan di WSL dan Windows langsung; tanpa dependency npm; tanpa path `/mnt/`; tanpa
   `T1..T5`/`S1..S7` di `public/*`.

---

# Fase 3 — Akses publik opsional (`--public`)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (Worker 1) atau `superpowers:executing-plans`. Langkah memakai kotak centang (`- [x]`).

**Goal:** Menambah mode `--public` yang memaparkan harness ke internet lewat tunnel Cloudflare, dengan otentikasi dua token (admin & peserta per-slot P1..P5) supaya data partisipan tidak pernah bisa dibaca dari tautan yang beredar.

**Architecture:** Semua di dalam proses yang sudah ada. `server.mjs` menambah satu blok gerbang token di depan rute yang sudah ada, plus `createServer({ publicMode })`, `server.publik`, dan `server.setPublicBase()`. `tools/tunnel.mjs` menjalankan `cloudflared` sebagai child process dan membaca URL dari stderr. Tanpa `--public`, tidak ada satu pun perilaku yang berubah.

**Tech Stack:** Node ≥ 20 stdlib saja (`node:crypto`, `node:child_process`, `node:http`). Nol dependency npm. Klien: ESM vanilla.

**Spec:** [`docs/specs/2026-12-10-fig-usability-testing-design.md`](../docs/specs/2026-12-10-fig-usability-testing-design.md) §22 (ditulis di P1 rencana ini)

## Global Constraints (Fase 3)

- Nol dependency npm. Hanya `node:*` stdlib.
- Node ≥ 20; wajib jalan **di WSL maupun langsung di Windows**. Tidak ada perintah `bash`-only.
- Pengecualian yang disengaja: `tools/tunnel.mjs` **boleh** memuat path Windows absolut literal (`/mnt/c/Program Files (x86)/cloudflared/cloudflared.exe`, dst.) di daftar kandidat biner. Selain berkas itu dan selain kandidat tersebut, tidak ada path `/mnt/*` di berkas yang dikirim. Jangan menyamarkan path dengan penggabungan string.
- Semua teks antarmuka berbahasa Indonesia.
- Token **tidak pernah** ditulis ke disk: hanya di memori proses. `config.json` tidak boleh memuat token.
- Skrip PowerShell wajib ASCII murni (tanpa em dash) — `LESSONS.md` §14 proyek induk.
- `AGENTS.md` §4: tidak ada `git push`. Worker **tidak** menyentuh `.ai/*`, `docs/*`, `README.md`, `AGENTS.md`.
- Keputusan pemilik (2026-12-11): model auth **dua token**; tunnel **quick** sebagai default dengan domain sendiri didokumentasikan; peserta remote **sepenuhnya lepas** (tanpa penguji) sehingga token per-slot; `cloudflared` dipasang lewat **winget**; jawaban publik disimpan **di `config.json`**; fallback `ssh -R` **cukup dicetak**, tidak dikodekan.

### Kontrak Nama Final Fase 3 (mengikat)

| Nama | Tipe / nilai | Arti |
|---|---|---|
| `--public` | flag | `options.publicMode = true`. Tidak mengubah `prototypeDir`/`configPath`. |
| `--public` + `--demo` | error | cetak alasan, `exit 1`. |
| `PUBLIC_BASE` | env opsional | lewati spawn tunnel dan pakai nilai ini sebagai base URL (dipakai uji). |
| `CLOUDFLARED` | env opsional | path biner cloudflared; menimpa daftar kandidat. |
| kandidat biner | urutan | `CLOUDFLARED` → `cloudflared` → `cloudflared.exe` → `/mnt/c/Program Files (x86)/cloudflared/cloudflared.exe` → `/mnt/c/Program Files/cloudflared/cloudflared.exe` → `$LOCALAPPDATA/Microsoft/WinGet/Links/cloudflared.exe`. Percobaan pertama yang menghasilkan proses hidup dipakai. Wajib ada karena WSL tidak selalu mewarisi `PATH` Windows dan winget menaruh biner di `Program Files (x86)` (terbukti 2026-12-11). |
| `createServer({ ..., publicMode = false })` | opsi | `publicMode` (bukan `public`: kata kunci reserved dalam ESM). |
| `server.publik` | `{ base: string\|null, tokenAdmin: string, tokenSesi: Map<string,string> }` | dibuat selalu; `tokenSesi` kosong bila `publicMode` false. |
| `server.setPublicBase(url)` | `(string) => void` | dipanggil setelah URL tunnel terparsing. |
| `tools/tunnel.mjs` → `startTunnel({ port, timeoutMs = 30000 })` | `Promise<{ url: string\|null, perintah: string, stop(): void }>` | `url === null` berarti biner tak ada/gagal; `perintah` = teks manual siap cetak. |
| `tools/tunnel.mjs` → `perintahManual(port)` | `(number) => string` | dua perintah: `cloudflared tunnel --url ...` dan `ssh -R 80:localhost:...` (localhost.run). Fungsi murni. |
| `parseToken(req, url)` | `(req, URL) => string\|null` | urutan: query `t` → header `x-token` → cookie `fut_t`. |
| cookie | `fut_t=<token>; Path=/; HttpOnly; SameSite=Lax` | diset hanya bila token di query **sah** (token penguji atau token slot). |
| rute dikunci admin | `GET /admin`, `GET /admin.csv`, `GET /api/summary` | tanpa token admin → `401 {"error":"Perlu token penguji."}` |
| rute dikunci peserta | `POST /api/state`, `GET /api/state` | tanpa token peserta → `401`. Peserta **tidak** boleh membuka rute admin, dan sebaliknya. |
| kode tidak cocok slot | `POST /api/state` | `403 {"error":"Token ini milik sesi P1, bukan P2."}` |
| `GET /api/whoami` | selalu ada | non-public → `{ "publik": false }`; public+token → `{ "publik": true, "kode": "P1" }`; public tanpa token → `401`. |
| `renderAdmin(records, summary, port = 8080, publik = null)` | `publik = { base, tokenAdmin, tokenSesi }` | `null` → tautan LAN seperti sekarang (regresi wajib aman). |
| `config.publik` | `{ "ingin": boolean, "sumber": "cloudflared" }` | niat, bukan saklar. Saklar tetap `--public`. `sumber` selain `"cloudflared"` → `createServer` melempar. |
| slot peserta | `prefixKode` + `1..jumlah` dari `config.partisipan` | mis. `P1`..`P5`. |
| `sessionStorage` kunci token | `"fut_token"` | klien mengirim header `x-token` pada `GET`/`POST /api/state`. |

## File Structure

| Berkas | Aksi | Tanggung jawab |
|---|---|---|
| `server.mjs` | ubah | gerbang token, `/api/whoami`, `publicMode`, `setPublicBase`, `renderAdmin` publik, notice |
| `tools/tunnel.mjs` | buat | spawn cloudflared, parse URL, `perintahManual`, `stop()` |
| `scripts/tunnel.sh` | buat | pembungkus opsional: jalankan server `--public` di WSL |
| `scripts/tunnel.ps1` | buat | pembungkus opsional Windows; ASCII murni |
| `public/app.js` | ubah | ambil `?t=`, header `x-token`, kunci `#kode` dari `/api/whoami` |
| `tests/check.mjs` | ubah | tambah uji auth & tunnel-planning |
| `config.json`, `demo/config.json`, `tests/fixtures/config.json` | ubah | tambah kunci `publik` |

Pemilik khusus Planner (bukan Worker): `.ai/*`, `docs/*`, `README.md`, `AGENTS.md`.

## Review Focus

Lima kelas masukan/kegagalan yang tidak diuji tugas mana pun tapi paling mungkin menggigit pemakai:

1. **Server di-restart di tengah sesi** — URL quick tunnel berubah, semua tautan yang sudah dikirim mati. Harus ada peringatan eksplisit saat `--public` dan di panduan.
2. **Peserta pindah perangkat/browser** — `sessionStorage` hilang. Cookie `fut_t` yang HttpOnly harus menyelamatkan sesi; klien tidak boleh bergantung pada `sessionStorage` saja.
3. **Klik tautan relatif di `/admin`** (`/admin.csv`) — token admin harus ikut lewat cookie, bukan hanya query URL, atau unduhan CSV akan 401.
4. **Dua orang memakai token slot yang sama** — jangan crash; `percobaan++` dan catat di panduan sebagai risiko tak-termoderasi.
5. **cloudflared tidak ada / koneksi mati di tengah jalan** — server tetap jalan lokal, pesan jelas, `Ctrl+C` mematikan child process tanpa menyisakan proses yatim.

---

## Worker 1 — kode (`feat/akses-publik`)

**Interfaces:** mengonsumsi `server.mjs` yang ada (rute di baris 145–213), `createServer(options)`, `renderAdmin`. Menghasilkan nama-nama persis di tabel Kontrak Nama Final di atas.

### Task 1: Gerbang token admin

**Files:** Modify `server.mjs`, Test `tests/check.mjs`

- [x] **Step 1: Tulis tes yang gagal** — di `tests/check.mjs`, sebelum baris 177, tambah blok `server publik`:

```js
// AUTH-1: rute penguji dikunci di mode publik
// Berkas hasil sendiri supaya tidak bertabrakan dengan server non-publik di atas.
const dirPub = await mkdtemp(path.join(tmpdir(), "fut-pub-"));
const pub = createServer({ resultsPath: path.join(dirPub, "results.json"), prototypeDir: "tests/fixtures", configPath: "tests/fixtures/config.json", dataDir: dirPub, publicMode: true });
pub.listen(0, "127.0.0.1");
await once(pub, "listening");
const pbase = `http://127.0.0.1:${pub.address().port}`;
assert.equal((await fetch(`${pbase}/admin`)).status, 401);
assert.equal((await fetch(`${pbase}/admin?t=salah`)).status, 401);
assert.equal((await fetch(`${pbase}/admin.csv`)).status, 401);
assert.equal((await fetch(`${pbase}/api/summary`)).status, 401);
assert.equal((await fetch(`${pbase}/admin?t=${pub.publik.tokenAdmin}`)).status, 200);
assert.equal((await fetch(`${pbase}/admin.csv?t=${pub.publik.tokenAdmin}`)).status, 200);
// token peserta TIDAK boleh membuka rute penguji
const t1 = [...pub.publik.tokenSesi.entries()].find(([, kode]) => kode === "P1")[0];
assert.equal((await fetch(`${pbase}/admin?t=${t1}`)).status, 401);
// non-publik: perilaku lama utuh
assert.equal((await fetch(`${base}/admin`)).status, 200);
pub.close();
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → gagal di `assert.equal(401, 200)` (membuktikan kunci belum ada), atau galat opsi `publicMode` tak dikenal.
- [x] **Step 3: Implementasi di `server.mjs`** — tambah `import { randomBytes } from "node:crypto";`, konstanta `const COOKIE = "fut_t";`, `function parseToken(req, url)`, `function slotPeserta(config)`, `function buatToken(n)`. Tambah `publicMode = false` pada parameter `createServer`. Di dalam `createServer`, buat `const publik = { base: null, tokenAdmin: publicMode ? randomBytes(16).toString("hex") : "", tokenSesi: new Map() }` dan isi `tokenSesi` dari slot. Sisipkan gerbang setelah `const pathname = url.pathname;` (baris 148): bila `publicMode`, hitung `const token = parseToken(req, url)`, lalu untuk rute admin `if (!token || token !== publik.tokenAdmin) return sendJson(res, 401, { error: "Perlu token penguji." });`, dan bila token datang lewat query **dan sah**, kirim `Set-Cookie` (revisi putaran perbaikan 1: token tak dikenal tidak menyetel cookie). Kembalikan objek server dengan `server.publik = publik` dan `server.setPublicBase = (url) => { publik.base = url; };` sebelum `return`.
- [x] **Step 4: Jalankan tes** — `node tests/check.mjs` → `OK check`.
- [x] **Step 5: Commit** — `git commit -m "feat(auth): gerbang token penguji untuk mode publik"`

### Task 2: Token peserta per slot, `/api/whoami`, `/api/state` terfilter

**Files:** Modify `server.mjs`, Test `tests/check.mjs`

- [x] **Step 1: Tulis tes yang gagal** — lanjutkan blok `pub`:

```js
// AUTH-2: token peserta hanya untuk slotnya
assert.equal((await fetch(`${pbase}/api/whoami`)).status, 401);
assert.equal((await (await fetch(`${pbase}/api/whoami?t=${t1}`)).json()).kode, "P1");
assert.equal((await fetch(`${pbase}/api/state`, { method: "POST" })).status, 401);
const p1 = { ...session("P1"), mulai: "2026-12-11T00:00:00.000Z" };
const p2 = { ...session("P2"), mulai: "2026-12-11T00:00:00.000Z" };
assert.equal((await fetch(`${pbase}/api/state`, { method: "POST", headers: { "content-type": "application/json", "x-token": t1 }, body: JSON.stringify(p2) })).status, 403);
assert.equal((await fetch(`${pbase}/api/state`, { method: "POST", headers: { "content-type": "application/json", "x-token": t1 }, body: JSON.stringify(p1) })).status, 200);
const stateP = await (await fetch(`${pbase}/api/state?t=${t1}`)).json();
assert.deepEqual(stateP.sessions, [{ kode: "P1", percobaan: 1 }]);
// non-publik: /api/whoami memberi tahu bahwa ini bukan mode publik
assert.deepEqual(await (await fetch(`${base}/api/whoami`)).json(), { publik: false });
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → `AssertionError` pada 401/403, `/api/whoami` 404.
- [x] **Step 3: Implementasi** — tambah cabang `if (pathname === "/api/whoami")` yang mengembalikan `{ publik: publicMode }` atau `{ publik: true, kode }` hasil pencarian `publik.tokenSesi.get(token)`. Amankan `POST /api/state`: bila `publicMode`, wajib token peserta; tolak bila `publik.tokenSesi.get(token) !== payload.kode` dengan pesan `Token ini milik sesi ${slot}, bukan ${payload.kode}.`. Amankan `GET /api/state`: bila `publicMode`, wajib token peserta dan hasilnya difilter ke slot itu.
- [x] **Step 4: Jalankan tes** — `node tests/check.mjs` → `OK check`.
- [x] **Step 5: Commit** — `git commit -m "feat(auth): token peserta per slot + /api/whoami"`

### Task 3: Klien mengirim token dan mengunci kode partisipan

**Files:** Modify `public/app.js`, `public/index.html` (teks kunci bila perlu)

- [x] **Step 1: Tambah helper + tangkap `?t=`** — di `public/app.js` tambah `const TOKEN_KEY = "fut_token";`, `function tokenSesi()`, dan di awal `init()` (sekitar baris 560, sebelum `Promise.all`): baca `new URLSearchParams(location.search).get("t")`, simpan ke `sessionStorage` bila ada, lalu `const sisa = new URLSearchParams(location.search); sisa.delete("t"); history.replaceState(null, "", `${location.pathname}${sisa.size ? `?${sisa}` : ""}`);`.
- [x] **Step 2: Kirim header pada kedua panggilan `/api/state`** — tambah `...headerToken()` pada `fetch("/api/state", ...)` di baris 485 dan 576, dengan `headerToken()` mengembalikan `{}` bila tidak ada token.
- [x] **Step 3: Tambah `/api/whoami` ke `Promise.all`** (baris 576) dan kunci `#kode` — bila `whoami.publik && whoami.kode`, set `$("#kode").value = whoami.kode`, `$("#kode").readOnly = true`, dan tampilkan petunjuk "Kode partisipan dikunci untuk tautan ini." Lewatkan `kode` ke `renderIdentity()`.
- [x] **Step 4: Verifikasi manual** — `PUBLIC_BASE=http://localhost:8080 node server.mjs --public` di satu terminal; buka `http://localhost:8080/?t=<tokenSesi P1>&mode=pemula` di Brave headless; pastikan kolom kode terisi `P1`, tidak bisa disunting, dan menyelesaikan langkah 1 tanpa galat console.
- [x] **Step 5: Commit** — `git commit -m "feat(klien): token dari URL, header x-token, kode terkunci"`

### Task 4: `tools/tunnel.mjs` + wiring `--public` + notice + `config.publik`

**Files:** Create `tools/tunnel.mjs`, `scripts/tunnel.sh`, `scripts/tunnel.ps1`; Modify `server.mjs`, `config.json`, `demo/config.json`, `tests/fixtures/config.json`; Test `tests/check.mjs`

- [x] **Step 1: Tulis tes yang gagal** — di `tests/check.mjs` tambah impor `{ perintahManual }` dari `../tools/tunnel.mjs` dan:

```js
// TUNNEL-1: perintah manual mencakup dua jalur dan port yang benar
const pm = perintahManual(8099);
assert.match(pm, /cloudflared tunnel --url http:\/\/localhost:8099/);
assert.match(pm, /ssh -R 80:localhost:8099 nokey@localhost\.run/);
// CLI: --public dengan --demo ditolak
assert.throws(() => parseArgs(["--public", "--demo"]), /demo/i);
assert.equal(parseArgs(["--public"]).publicMode, true);
assert.equal(parseArgs([]).publicMode, false);
// config.publik.sumber tak dikenal ditolak
const badSumberConfig = path.join(dirPub, "config-ngrok.json");
await writeFile(badSumberConfig, JSON.stringify({ ...JSON.parse(readFileSync("tests/fixtures/config.json", "utf8")), publik: { ingin: true, sumber: "ngrok" } }), "utf8");
assert.throws(() => createServer({ resultsPath: path.join(dirPub, "r2.json"), prototypeDir: "tests/fixtures", configPath: badSumberConfig, dataDir: dirPub }), /sumber/i);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → `ERR_MODULE_NOT_FOUND` untuk `tools/tunnel.mjs`.
- [x] **Step 3: Implementasi** — `tools/tunnel.mjs`: `export function perintahManual(port)` mengembalikan dua baris perintah siap tempel; `export async function startTunnel({ port, timeoutMs = 30000 })` mencoba kandidat biner berurutan sesuai tabel kontrak (lewati yang gagal `ENOENT`) sampai satu proses hidup lebih dari 1 detik, `spawn` dengan `["tunnel", "--url", \`http://localhost:${port}\`, "--no-autoupdate"]`, `stdio: ["ignore", "pipe", "pipe"]`, membaca gabungan stdout+stderr sampai cocok `https:\/\/[a-z0-9-]+\.trycloudflare\.com`, lalu `resolve({ url, perintah: perintahManual(port), stop })`; pada `ENOENT` atau lewat `timeoutMs` → `resolve({ url: null, perintah: perintahManual(port), stop })` setelah membunuh child. `server.mjs`: tambah `publicMode: false` di `parseArgs` untuk `--public`, tolak `--public --demo` dengan pesan `Mode demo tidak boleh dipublikasikan.`, validasi `config.publik.sumber === "cloudflared"` di `createServer`, dan di blok CLI: bila `options.publicMode`, pakai `process.env.PUBLIC_BASE` bila ada (jangan spawn tunnel, langsung `setPublicBase(process.env.PUBLIC_BASE)`), selain itu `await startTunnel({ port })`, panggil `server.setPublicBase(url)`, cetak tabel tautan `?t=<token>&mode=pemula` per slot + tautan admin, dan cetak empat notice (laptop jangan sleep: `powercfg /change standby-timeout-ac 0`; koneksi harus tetap hidup; jangan restart server — URL berubah). Daftarkan `process.on("SIGINT", ...)` untuk `stop()` lalu `process.exit(0)`. `scripts/tunnel.sh` dan `scripts/tunnel.ps1` hanya pembungkus satu baris yang menjalankan `node server.mjs --public`.
- [x] **Step 4: Jalankan tes** — `node tests/check.mjs` → `OK check`.
- [x] **Step 5: Commit** — `git commit -m "feat(tunnel): tools/tunnel.mjs, flag --public, config.publik"`

### Task 5: `/admin` mode publik menampilkan tabel tautan

**Files:** Modify `server.mjs`, Test `tests/check.mjs`

- [x] **Step 1: Tulis tes yang gagal** — tambah:

```js
// ADMIN-1: mode publik menampilkan tautan per slot; non-publik tetap tautan LAN
const htmlPub = renderAdmin([], { observation: [], successRate: [], distribusiKategori: {}, ringkasFollowUp: {} }, 8080, { base: "https://uji.trycloudflare.com", tokenAdmin: "ADM", tokenSesi: new Map([["T1", "P1"]]) });
assert.match(htmlPub, /https:\/\/uji\.trycloudflare\.com\/\?t=T1&amp;mode=pemula/);
assert.match(htmlPub, /t=ADM/);
assert.match(htmlPub, /P1/);
assert.match(adminHtml, /Tautan sesi/); // regresi: perilaku lama
assert.doesNotMatch(adminHtml, /trycloudflare/);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → `AssertionError` karena `renderAdmin` mengabaikan argumen keempat.
- [x] **Step 3: Implementasi** — tambah parameter keempat `publik = null` pada `renderAdmin`; bila `publik?.base`, ganti blok `links` menjadi daftar `<li>` per slot (`<a href="${base}/?t=${token}&mode=pemula">P1</a>` + `&mode=expert`) plus baris tautan penguji `${base}/admin?t=${tokenAdmin}` dan catatan "tautan ini memuat token, jangan disebar"; bila `base` masih `null`, cetak "Menunggu URL tunnel...". `escapeHtml` wajib dipakai pada token.
- [x] **Step 4: Jalankan tes** — `node tests/check.mjs` → `OK check`; `node tests/check-map.mjs` → `OK check-map`.
- [x] **Step 5: Commit** — `git commit -m "feat(admin): tabel tautan per slot di mode publik"`

## Planner — verifikasi, dokumen, integrasi

### P0: Pasang cloudflared (prasyarat smoke test)

- [x] `winget install --id Cloudflare.cloudflared --accept-package-agreements --accept-source-agreements`; verifikasi dari WSL: `cloudflared --version` (bila gagal, coba `cloudflared.exe --version` — WSL mewarisi `PATH` Windows dan mencoba sufiks `.exe`).

### P1: Dokumen (Planner saja)

- [x] `docs/specs/...-design.md` §22: model auth dua token, tabel rute & kode balasan, `config.publik`, CLI `--public`, batas quick tunnel, dan jalur domain sendiri (named tunnel).
- [x] `.ai/TRD.md` — **hapus** kalimat "Tidak ada otentikasi: ... jangan dibuka ke internet" dan ganti dengan model dua token + catatan bahwa token hanya di memori.
- [x] `.ai/PRD.md` — samakan Non-Goals ("bukan platform cloud multi-user") agar tidak terbaca melarang akses internet milik satu penguji.
- [x] `.ai/APP-FLOW.md` — perbarui Q1–Q13 (tambah "publik atau lokal?") dan alur `--public`.
- [x] `AGENTS.md` — Q13 wawancara, kunci `publik` di `config.json`, §5 perintah `--public`, §8 (baru) pemasangan cloudflared + fallback ssh + uji koneksi.
- [x] `docs/PANDUAN-SETUP.md` — pemasangan cloudflared (winget / biner WSL), named tunnel domain sendiri.
- [x] `docs/PANDUAN-SESI.md` — varian "peserta terlepas": tautan per slot, empat notice, larangan restart server, risiko token dipakai bersama.
- [x] `README.md` — bagian "Akses publik (opsional)"; blok prompt setup ditambah klausa "tanyakan apakah perlu akses publik atau cukup jaringan lokal".
- [x] `config.json` (contoh) — sesuai kontrak.

### P2: Verifikasi DoD di branch `feat/akses-publik`

- [x] `node tests/check.mjs` + `node tests/check-map.mjs` lulus.
- [x] Regresi non-publik: `node server.mjs` → `http://<ip-lan>:<port>/admin` 200 tanpa token; jalankan satu sesi demo T1–T5 di localhost.
- [x] Windows-native: ulangi tes dengan `node.exe <versi>` pada port lain.
- [x] `grep` bersih: nol `/mnt/` di berkas kiriman; `data/` tidak memuat token; kedua skrip tunnel ada; PowerShell ASCII murni.

### P3: Smoke test nyata (DoD #5)

- [x] `node server.mjs --public` di WSL → URL `https://*.trycloudflare.com` tercetak.
- [x] Playwright MCP (Brave headless `--isolated`) buka tautan `?t=<token P1>&mode=pemula` dari internet: kolom kode terkunci `P1`, T1–T5 selesai, 0 error console, 0 respons ≥ 400.
- [x] `/admin?t=<tokenAdmin>` lewat URL tunnel: baris P1 muncul; `/admin.csv` terunduh lewat klik tautan relatif (uji jalur cookie).
- [x] Token negatif: `/admin` tanpa token → 401; `/api/state` token P1 dengan kode P2 → 403.
- [x] `--public --demo` → pesan + exit 1; tanpa cloudflared (jalankan dengan `CLOUDFLARED=/tmp/tidak-ada`) → dua perintah manual tercetak dan server tetap jalan lokal.

### P4: Bersih, catat, commit

- [x] `.ai/STATUS.md` tabel bukti Fase 3; `LESSONS.md` §6–§8 (biner cloudflared di luar `PATH` WSL, jebakan restart = tautan mati, atribusi palsu respons terlambat, biaya satu worker).
- [x] `assets/readme/*`: perbarui **hanya** bila `/admin` non-publik berubah (seharusnya tidak).
- [x] Commit lokal `feat/akses-publik`. **Berhenti. Tanpa push** sampai pemilik memeriksa.

## Definition of Done (Fase 3)

1. Non-publik: perilaku lama identik — `/admin`, `/admin.csv`, `/api/summary`, `/api/state` tanpa token → 200; kedua suite lulus tanpa mengubah ekspektasi lama.
2. Publik: `GET /admin`, `GET /admin.csv`, `GET /api/summary` tanpa token → `401`; token admin → `200`; token peserta → `401`.
3. Publik: `POST /api/state` tanpa token → `401`; token P1 + kode P2 → `403`; token P1 + kode P1 → `200`.
4. `/api/whoami`: non-publik → `{publik:false}`; publik + token → kode slot; publik tanpa token → `401`.
5. Smoke test internet nyata: tautan tunnel membuka layar terkunci `P1`, T1–T5 selesai, `/admin` mencerminkan hasilnya, CSV terunduh lewat tautan relatif, 0 error console, 0 respons ≥ 400.
6. Tanpa cloudflared: `--public` mencetak dua perintah manual dan server tetap jalan lokal.
7. `--public --demo` → pesan jelas + exit 1.
8. Empat notice tampil saat `--public`: laptop jangan sleep, koneksi harus hidup, jangan restart
   server, tunggu 10–15 detik sebelum membuka tautan (notice keempat ditambahkan 2026-12-11
   setelah uji manual pemilik menemui kegagalan DNS pertama).
9. Nol dependency npm; nol path `/mnt/` di berkas kiriman; `scripts/tunnel.sh` + `scripts/tunnel.ps1` (ASCII) ada; nol token di disk.
10. Jalan di WSL dan Windows langsung (`node server.mjs` lokal di kedua lingkungan).


# Fase 4 — Tampilan mirip Maze, input auto-isi, mode jelajah bebas

**Goal:** Alur peserta mengikuti pola Maze — lembar misi kiri 50% sebelum tiap tugas, kartu
instruksi yang tidak pernah menutup sendiri, kolom teks yang terisi sekali klik, pertanyaan
pasca-tugas sebagai lembar kiri, dan satu mode jelajah bebas.

**Spec:** [`docs/specs/2026-12-11-tampilan-maze-design.md`](../docs/specs/2026-12-11-tampilan-maze-design.md)

## Global Constraints (Fase 4)

- Node ≥ 20 stdlib, vanilla HTML/CSS/JS, **nol dependency npm**.
- Jalan di WSL dan Windows langsung; semua teks berbahasa Indonesia.
- `public/index.html`, `public/app.js`, `public/style.css` **tidak boleh** memuat literal
  `T1`–`T5` / `S1`–`S7` (`tests/check.mjs` baris 100 menjaga ini).
- Worker **tidak menyentuh** `.ai/*`, `docs/*`, `README.md`, `AGENTS.md` — itu wilayah Planner.
- Tidak menyentuh gerbang token, `/admin`, `tools/tunnel.mjs`, atau jalur `--public`.
- Setiap commit kecil dan berdiri sendiri; `node tests/check.mjs` + `node tests/check-map.mjs`
  harus hijau sebelum commit.

## Kontrak Nama Final Fase 4 (mengikat)

| Hal | Nilai |
|---|---|
| Lembar (semua jenis) | `.lembar` — `position: fixed; left:0; top:0; bottom:0; width:min(max(320px,50vw),100vw); overflow:auto; z-index:30` |
| Lembar misi | `#kartuMisi.lembar` — `role="dialog"` `aria-modal="true"` `aria-labelledby="kartuMisiJudul"` |
| Isi lembar misi | `#kartuMisiProgress` ("Tugas n dari m" / "Semua tugas selesai"), `h2#kartuMisiJudul` (teks = `task.id`), `p#skenario` (skenario tugas — **id lama dipertahankan, dipindah ke sini**), `p#kartuMisiMeta` (indikator + batasan), `#btnMulai`, `#btnLanjutKuesioner` |
| Kartu instruksi berjalan | `#dockPil` — wadah tetap kiri-bawah, state `.tertutup` menyisakan baris tombol saja; skenario di dalamnya = `#skenarioDock` |
| Tombol dock | `#btnDock` — "Sembunyikan instruksi" / "Tampilkan instruksi" |
| Kelas lembar terbuka | `body.lembar-terbuka` — `#viewport` diberi `margin-left` selebar lembar, lalu `updateScale()` dipanggil ulang |
| Pengumuman pembaca layar | `#srStatus` — `<p role="status" class="sr-only">` di `index.html` |
| Kolom auto-isi | `<button type="button" class="hotspot-input" data-index="<n>">` di dalam `#inputLayer`; **tetap aktif** setelah diklik (klik ulang idempoten) |
| Nilai contoh | `aturanInput[].nilaiContoh` (string opsional; `""` **sah** = kolom kosong) → `hotspot.input.nilaiContoh` |
| Rekaman jelajah bebas | `{ id: "BEBAS", role: "-", status: "Bebas", selesai_via: "manual", waktu_detik, jumlah_langkah, jumlah_kesalahan, jumlah_navigasi_buntu, jumlah_klik_tanpa_data, kesalahan_hambatan, jalur, kriteria_sukses: null, jalur_diharapkan: null, jalur_cocok: null, input }` |
| Mode | `modeSesiSah()` mengembalikan `"pemula" \| "expert" \| "freeroam" \| null` |
| Config pensiun | kunci `tampilan` dihapus dari `config.json`, `demo/config.json`, `tests/fixtures/config.json` |

Fungsi murni baru di `public/logic.js` (dipakai klien **dan** tes):

```
bagianTampil(step: number) -> number[]           // step 3 -> [2, 3]; lainnya -> [step]
kartuAwal(session, tasks) -> "aktif" | "misi" | "selesai"
validasiPeta(map, mode) -> string | null         // null = siap dipakai
nilaiContohUntuk(hotspot) -> string              // "" bila nilaiContoh ada tapi kosong
gabungInput(lama: object[], baru: object[]) -> object[]
```

## File Structure (Fase 4)

| Berkas | Tanggung jawab |
|---|---|
| `public/logic.js` | Fungsi murni: mode, tampilan langkah, validasi peta, nilai contoh, gabung input, ringkasan |
| `public/index.html` | Markup: lembar misi, dock, lembar pertanyaan, `#srStatus`; hapus `#startPrompt` + `#btnMulai` topbar |
| `public/style.css` | Lembar kiri, `body.lembar-terbuka`, dock, tombol auto-isi, `.sr-only` |
| `public/app.js` | Rangkaian state: kartu misi, dock, auto-isi, langkah 3 menumpang stage, freeroam |
| `tools/build-map.mjs` | Validasi + teruskan `nilaiContoh` |
| `tests/check.mjs`, `tests/check-map.mjs` | Kontrak baru + blok `RUN_BROWSER=1` diperbarui |
| `config.json`, `demo/config.json`, `tests/fixtures/config.json` | Buang `tampilan`, tambah contoh `nilaiContoh` |

## Review Focus (Fase 4)

1. **Muat ulang di langkah 2 sebelum menekan Mulai** — peserta harus melihat lembar misi, bukan
   stage gelap tanpa tombol. Tes: `kartuAwal` (Task 4.3) + cabang "selesai".
2. **`setLocked()` masih menyentuh `#startPrompt`** (`public/app.js:95-99`) — setelah elemen itu
   dihapus, setiap `renderTask()` akan melempar. Tes: Task 4.3 memastikan `#startPrompt` tidak
   disebut lagi di `app.js`.
3. **Prototipe di bawah lembar** — stage 1440×900 diskalakan dari lebar viewport penuh
   (`public/app.js:123-137`); tanpa `body.lembar-terbuka` prototipe tertutup/terpotong.
   Cek di Task 4.8 (ukuran aktual, bukan hanya ada kelas).
4. **Freeroam pada peta tanpa tugas** — `session.ui.frameId` saat ini diambil dari
   `map.tasks[0].start` (`public/app.js:525`); harus jatuh ke `map.frames[0].id`. Tes:
   `validasiPeta` (Task 4.7) + E2E.
5. **Klik kolom teks dua kali, atau pindah tugas** — rekaman tidak boleh berganda, tombol tidak
   boleh mati (spec §14), nilai tugas lama tidak boleh bocor. Tes: `gabungInput` (Task 4.5).

---

## Worker 1 — kode (`feat/tampilan-maze`)

Satu worker, satu checkout (tanpa worktree). Ruling `LESSONS.md` §8: `logic.js` dan
`tests/check.mjs` disentuh hampir semua task, jadi dua worker bertabrakan tanpa untung.

### Task 4.1: `public/logic.js` — mode freeroam + baris BEBAS di ringkasan

**Files:** Modify `public/logic.js:138-141` (mode), `public/logic.js:213-260` (computeSummary),
Test `tests/check.mjs` (setelah blok `modeSesiSah` yang sudah ada, sekitar baris 62).

**Interfaces:**
- Produces: `modeSesiSah("freeroam") === "freeroam"`; `computeSummary` mengisi `observation`
  untuk id yang hanya ada di rekaman (`"BEBAS"`), tetapi `successRate`/`efficiency`/narasi tetap
  hanya memuat id dari `konteks.tasks`.

- [x] **Step 1: Tulis tes yang gagal** — tambah di `tests/check.mjs`:

```js
// Fase 4: mode jelajah bebas.
assert.equal(modeSesiSah("freeroam"), "freeroam");
assert.equal(modeSesiSah("Bebas"), null);
// Fase 4: rekaman BEBAS muncul di observation, tidak mengotori successRate.
const SESI_BEBAS = [{ kode: "P1", tugas: [{ id: "BEBAS", status: "Bebas", waktu_detik: 42,
  jumlah_langkah: 3, kesalahan_hambatan: [{ layar: "01 Awal", x: 1, y: 1, kategori_klik: "berdekatan" }],
  jalur: [1, 2] }], kuesioner: { S1: 4 } }];
const sumB = computeSummary(SESI_BEBAS, { tasks: [{ id: "T1" }], kuesioner: [{ kode: "S1", pernyataan: "x" }] });
assert.ok(sumB.observation.some((row) => row.tugas === "BEBAS"));
assert.equal(sumB.observation.find((row) => row.tugas === "BEBAS").waktu, 42);
assert.equal(sumB.successRate.some((row) => row.tugas === "BEBAS"), false);
assert.equal(sumB.distribusiKategori.berdekatan, 1);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → gagal di
  `modeSesiSah("freeroam")`.

- [x] **Step 3: Implementasikan.** `modeSesiSah`: tambahkan `|| teks === "freeroam"`.
  `computeSummary`: tepat sebelum loop observasi hitung
  `const semuaIds = [...new Set([...taskIds, ...sessions.flatMap((session) => (session.tugas || []).map((task) => task.id))])];`
  lalu ganti `for (const id of taskIds)` **hanya pada loop observasi** (`for (const session of sessions) for (const id of taskIds) {`) menjadi `for (const id of semuaIds) {`. Loop lain tetap `taskIds`.

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.

- [x] **Step 5: Commit** — `git commit -m "feat(logic): mode freeroam + baris BEBAS di observation"`

### Task 4.2: `tools/build-map.mjs` — `nilaiContoh`

**Files:** Modify `tools/build-map.mjs:209-275`, Test `tests/check-map.mjs`.

**Interfaces:**
- Consumes: `aturanInput[].nilaiContoh` (string opsional; `""` sah).
- Produces: `hotspot.input.nilaiContoh` **hanya** bila kunci itu ada; tanpa kunci, bentuk
  `input` tetap `{ nama, jenis }` sehingga `tests/check-map.mjs:104` tidak berubah.

- [x] **Step 1: Tulis tes yang gagal** — tambah di `tests/check-map.mjs`:

```js
// Fase 4: nilaiContoh diteruskan apa adanya, termasuk string kosong.
const mapNilai = buildMap(figcraftRaw, cfg({ aturanInput: [{ cocok: "cta 03", jenis: "teks", label: "Cari", nilaiContoh: "sepatu" }] }));
assert.deepEqual(mapNilai.frames[0].hotspots[1].input, { nama: "Cari", jenis: "teks", nilaiContoh: "sepatu" });
const mapKosong = buildMap(figcraftRaw, cfg({ aturanInput: [{ cocok: "cta 03", jenis: "teks", label: "Cari", nilaiContoh: "" }] }));
assert.deepEqual(mapKosong.frames[0].hotspots[1].input, { nama: "Cari", jenis: "teks", nilaiContoh: "" });
// Fase 4: nilaiContoh bukan string -> gagal keras.
assert.throws(() => buildMap(figcraftRaw, cfg({ aturanInput: [{ cocok: "cta 03", jenis: "teks", nilaiContoh: 5 }] })), /nilaiContoh/);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check-map.mjs`.

- [x] **Step 3: Implementasikan.** Helper `nilaiContohDari(aturan)`: `undefined` bila
  `!Object.hasOwn(aturan, "nilaiContoh")`, lempar `Error("aturanInput ... nilaiContoh harus string")`
  bila bukan string, selain itu kembalikan nilainya. Sisipkan lewat
  `...(nilai !== undefined && { nilaiContoh: nilai })` di **dua** tempat (entri `cocok` dan manual).

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check-map.mjs` → `OK check-map`.

- [x] **Step 5: Commit** — `git commit -m "feat(build-map): teruskan nilaiContoh ke hotspot input"`

### Task 4.3: Lembar misi per tugas (termasuk cabang "semua tugas selesai")

**Files:** Modify `public/index.html`, `public/style.css`, `public/app.js` (`setLocked`,
`renderTask`, `startTask`, `init`), `public/logic.js` (`kartuAwal`), Test `tests/check.mjs`.

**Interfaces:**
- Consumes: `remainingTasks`, `activeTask`, `taskById`.
- Produces: `kartuAwal(session, tasks) -> "aktif"|"misi"|"selesai"`;
  `tampilKartuMisi(status: "aktif"|"misi"|"selesai")`; `#btnMulai` hanya hidup di `#kartuMisi`;
  `setLocked()` tidak menyebut `#startPrompt` lagi.

- [x] **Step 1: Tulis tes yang gagal** — tambah di `tests/check.mjs`:

```js
// Fase 4: lembar misi menggantikan #startPrompt dan tombol Mulai di topbar.
assert.match(indexSource, /id=["']kartuMisi["']/);
assert.match(indexSource, /id=["']kartuMisiJudul["']/);
assert.match(indexSource, /id=["']kartuMisiProgress["']/);
assert.match(indexSource, /id=["']kartuMisi["'][\s\S]*?id=["']btnMulai["']/);
assert.match(indexSource, /id=["']skenario["']/); // id lama, sekarang di dalam lembar misi
assert.doesNotMatch(indexSource, /id=["']startPrompt["']/);
assert.doesNotMatch(appSource, /startPrompt/);
assert.doesNotMatch(indexSource, /<header[^>]*class=["']topbar["'][\s\S]*?id=["']btnMulai["']/);
// Fase 4: tiga cabang kartu saat memuat ulang di langkah 2.
assert.equal(kartuAwal({ ui: { tugasAktif: { id: "T1" } } }, [{ id: "T1" }, { id: "T2" }]), "aktif");
assert.equal(kartuAwal({ ui: { tugasAktif: null }, tugas: [] }, [{ id: "T1" }]), "misi");
assert.equal(kartuAwal({ ui: { tugasAktif: null }, tugas: [{ id: "T1" }] }, [{ id: "T1" }]), "selesai");
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → `kartuAwal is not defined`.

- [x] **Step 3: Implementasikan.**
  `kartuAwal`: `"aktif"` bila `session.ui?.tugasAktif`; `"selesai"` bila semua `tasks` punya
  rekaman di `session.tugas`; selain itu `"misi"`.
  `index.html`: `<section id="kartuMisi" class="lembar" role="dialog" aria-modal="true" aria-labelledby="kartuMisiJudul">`
  berisi `#kartuMisiProgress`, `h2#kartuMisiJudul`, `p#skenario`, `p#kartuMisiMeta`,
  `div.lembar-aksi` dengan `#btnMulai` **dan** `#btnLanjutKuesioner` (dipindah dari topbar).
  Hapus `#startPrompt`, hapus `#btnMulai` dari topbar. Tambah `<p id="srStatus" role="status" class="sr-only"></p>`.
  `app.js`: hapus baris `$("#startPrompt")` dari `setLocked()`; `renderTask()` memanggil
  `tampilKartuMisi(kartuAwal(session, map.tasks))` dan mengisi
  judul/progress/skenario/meta; state `"selesai"` → progress "Semua tugas selesai",
  `#btnMulai` disembunyikan, `#btnLanjutKuesioner` tampil.
  `tampilKartuMisi("misi"|"selesai")` menambah `body.lembar-terbuka`, menyetel `inert` pada
  `#stage` + `.topbar`, memfokuskan `#btnMulai` (atau `#btnLanjutKuesioner` bila selesai), dan
  memanggil `updateScale()`; `"aktif"` melepas semuanya.
  `startTask()` memanggil `tampilKartuMisi("aktif")`.

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.

- [x] **Step 5: Commit** — `git commit -m "feat(klien): lembar misi per tugas, tombol Mulai pindah ke dalamnya"`

### Task 4.4: Dock instruksi yang tidak menutup sendiri

**Files:** Modify `public/app.js` (ganti `renderInstruksi`), `public/index.html` (ganti
`<aside id="instruksi">`), `public/style.css`, Test `tests/check.mjs`.

**Interfaces:**
- Produces: `renderDock()` menggambar `#dockPil` dari `session.ui.tugasAktif`; buka/tutup hanya
  lewat `#btnDock` atau `Esc`, tidak pernah lewat config.

- [x] **Step 1: Tulis tes yang gagal** — ganti asersi lama baris 106, 107, 112, 114 dengan:

```js
// Fase 4: dock instruksi; panel tidak boleh ditutup oleh config (bug Fase 2).
assert.match(indexSource, /id=["']dockPil["']/);
assert.match(indexSource, /id=["']btnDock["']/);
assert.match(indexSource, /id=["']skenarioDock["']/);
assert.doesNotMatch(indexSource, /id=["']instruksi["']/);
assert.doesNotMatch(appSource, /instruksiTerbuka\s*=\s*config\./);
assert.doesNotMatch(appSource, /ciutkanInstruksi/);
assert.match(cssSource, /#dockPil[^{]*\{[^}]*position\s*:\s*fixed/i);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs`.

- [x] **Step 3: Implementasikan.** Markup: `<aside id="dockPil" class="dock" aria-label="Instruksi tugas">`
  berisi `div.dock-isi` (`#skenarioDock`, `#roleBadge`, `#progress`) dan `div.dock-aksi` berisi
  `#btnDock`. `renderDock()` menyalin skenario/badge/progress dari tugas aktif dan menampilkan
  dock hanya saat `body.tugas-aktif` **dan** ada tugas aktif. Buang `session.tampilan` dari
  `terapkanMode()` dan `blankSession`. `#btnDock` men-toggle `.tertutup` dan teksnya; `Esc`
  melakukan hal yang sama. Jangan sentuh state itu di `startTask()`.

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.

- [x] **Step 5: Commit** — `git commit -m "feat(klien): dock instruksi yang tidak menutup sendiri"`

### Task 4.5: Kolom teks terisi sekali klik

**Files:** Modify `public/app.js:172-217` (`renderInputs`, `catatInput`, buang
`jadwalkanCatatInput`), `public/index.html` (`#srStatus` bila belum ada), `public/style.css`,
`public/logic.js` (`nilaiContohUntuk`, `gabungInput`), Test `tests/check.mjs`.

**Interfaces:**
- Consumes: `hotspot.input.nilaiContoh` (Task 4.2).
- Produces: `nilaiContohUntuk(hotspot) -> string`, `gabungInput(lama, baru) -> object[]`.

- [x] **Step 1: Tulis tes yang gagal** — tambah di `tests/check.mjs`:

```js
// Fase 4: kolom teks terisi sekali klik, tanpa pengetikan.
assert.equal(nilaiContohUntuk({ name: "Kotak Cari", input: { nilaiContoh: "sepatu" } }), "sepatu");
assert.equal(nilaiContohUntuk({ name: "Kotak Cari", input: { nilaiContoh: "" } }), "");
assert.equal(nilaiContohUntuk({ name: "Kotak Cari", input: {} }), "Contoh Kotak Cari");
assert.equal(nilaiContohUntuk({ name: "", input: {} }), "Contoh");
assert.equal(gabungInput([{ nama: "Cari", terisi: true, panjang: 6, nilai: "sepatu" }], [{ nama: "Cari", terisi: true, panjang: 6, nilai: "sepatu" }]).length, 1);
assert.deepEqual(gabungInput([{ nama: "Cari", terisi: true, panjang: 6, nilai: "a" }], [{ nama: "Kota", terisi: true, panjang: 1, nilai: "b" }]).map((item) => item.nama), ["Cari", "Kota"]);
assert.match(appSource, /hotspot-input/);
assert.match(appSource, /srStatus/);
assert.doesNotMatch(appSource, /jadwalkanCatatInput/);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs`.

- [x] **Step 3: Implementasikan.** `nilaiContohUntuk`: `nilaiContoh` yang ada dipakai apa adanya
  (`Object.hasOwn`), kalau tidak ada pakai `` `Contoh ${hotspot.name}`.trim() ``. `gabungInput`:
  buang entri `lama` yang namanya muncul di `baru`, lalu gabungkan.
  `renderInputs`: `<button type="button" class="hotspot-input">` dengan `aria-label`
  `Isi kolom ${identitas}`; bila tugas aktif sudah punya entri, tampilkan `textContent` = nilai
  dan `aria-label` `${identitas}: ${nilai} (terisi)` — **tombol tetap aktif**. Klik → tulis
  rekaman lewat `gabungInput`, isi ulang `#inputLayer`, isi `#srStatus`. Hapus debounce dan
  listener `input`.

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.

- [x] **Step 5: Commit** — `git commit -m "feat(klien): kolom teks terisi contoh sekali klik, tanpa pengetikan"`

### Task 4.6: Lembar kiri untuk follow-up dan kuesioner

**Files:** Modify `public/app.js` (`showStep`, `bukaFollowUp`, `tutupFollowUp`, `init`),
`public/style.css`, `public/index.html`, `public/logic.js` (`bagianTampil`), Test `tests/check.mjs`.

**Interfaces:**
- Produces: `bagianTampil(step) -> number[]`; saat langkah 3 aktif, `#app.testing`,
  `body.tugas-aktif`, `body.is-running` true dan `#stage.is-locked` true; `#kartuMisi` dan
  `#dockPil` disembunyikan; `#stage` diberi `inert`.

- [x] **Step 1: Tulis tes yang gagal** — tambah di `tests/check.mjs`:

```js
// Fase 4: langkah 3 menumpang stage supaya prototipe tetap terlihat.
assert.deepEqual(bagianTampil(3), [2, 3]);
assert.deepEqual(bagianTampil(2), [2]);
assert.deepEqual(bagianTampil(1), [1]);
assert.deepEqual(bagianTampil(4), [4]);
assert.match(cssSource, /\.lembar[^{]*\{[^}]*width\s*:\s*[^;]*50vw/i);
assert.match(cssSource, /\.lembar-terbuka[^{]*#viewport[^{]*\{[^}]*margin-left/i);
assert.match(appSource, /langkah 3|bagianTampil\(3\)|bagianTampil\(step\)/);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs`.

- [x] **Step 3: Implementasikan.** `bagianTampil(step)`: `step === 3 ? [2, 3] : [step]`.
  `showStep` memakai `bagianTampil(step).includes(Number(el.dataset.step))`; `app.testing` dan
  `body.tugas-aktif` true untuk step 2 **dan** 3; saat step 3 set `body.is-running` dan
  `#stage.is-locked` true, sembunyikan `#kartuMisi` + `#dockPil`, dan set `inert` pada `#stage`.
  `#followUpModal` tetap backdrop `inset:0` (z-index 40) dan kartunya jadi `div.lembar` di
  dalamnya; `[data-step="3"]` mendapat kelas `lembar`. Fokus dipindah ke radio pertama saat
  lembar terbuka, kembali ke `#btnLanjutKuesioner` saat ditutup.

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.

- [x] **Step 5: Commit** — `git commit -m "feat(klien): pertanyaan pasca-tugas dan kuesioner jadi lembar kiri 50%"`

### Task 4.7: Mode jelajah bebas `?mode=freeroam`

**Files:** Modify `public/app.js` (`terapkanMode`, `renderTask`, `startTask`, `attachEvents`,
`clickHotspot`, `finishTask`, `init`), `public/index.html` (`#btnSelesaiJelajah`),
`public/logic.js` (`validasiPeta`), Test `tests/check.mjs`.

**Interfaces:**
- Consumes: `modeSesiSah("freeroam")` (Task 4.1), `kartuAwal` (Task 4.3).
- Produces: `validasiPeta(map, mode) -> string | null`; rekaman `BEBAS` sesuai kontrak.

- [x] **Step 1: Tulis tes yang gagal** — tambah di `tests/check.mjs`:

```js
// Fase 4: freeroam boleh dipakai pada peta tanpa tugas.
assert.equal(validasiPeta({ viewBox: { width: 1, height: 1 }, frames: [{ id: 1 }], tasks: [] }, "freeroam"), null);
assert.match(validasiPeta({ viewBox: { width: 1, height: 1 }, frames: [{ id: 1 }], tasks: [] }, "expert"), /tugas/i);
assert.match(validasiPeta({ viewBox: { width: 1, height: 1 }, frames: [], tasks: [{ id: "T1" }] }, "expert"), /frame/i);
// Fase 4: cabang freeroam ada di klien, dan tidak memakai goal tugas.
assert.match(appSource, /Mulai menjelajah/);
assert.match(appSource, /Selesai menjelajah/);
assert.match(appSource, /["']BEBAS["']/);
assert.doesNotMatch(appSource, /taskById\(active\.id\)\.goal/);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs`.

- [x] **Step 3: Implementasikan.**
  `validasiPeta`: tolak `!map.viewBox`, `!Array.isArray(map.frames)` atau `!map.frames.length`
  ("Peta prototipe belum lengkap."); tolak `!Array.isArray(map.tasks)` atau
  `!map.tasks.length && mode !== "freeroam"` ("Peta belum punya daftar tugas.").
  `init()` memakai `validasiPeta(map, modeAktif())` sebelum render.
  Freeroam: `renderTask()` mencabang saat `modeAktif() === "freeroam"` → kartu pembuka
  (`#btnMulai` berteks "Mulai menjelajah", judul "Jelajah bebas", `#skenario` = `config.deskripsi`
  + "Jelajahi prototipe tanpa tugas. Klik apa saja.", `#kartuMisiProgress` = "Tanpa tugas"),
  sembunyikan `#chips`/`#btnBerhasil`/`#btnGagal`/`#btnLanjutKuesioner`, dan pasang
  `#btnSelesaiJelajah` di topbar.
  `startTask()` mencabang: set `session.ui.frameId = map.frames[0].id` **sebelum** render, buat
  `session.ui.tugasAktif` sesuai kontrak.
  `clickHotspot()`: lompati pemeriksaan `goal` bila `active.id === "BEBAS"`.
  `#btnSelesaiJelajah` menulis rekaman `BEBAS` ke `session.tugas`, `session.ui.tugasAktif = null`,
  lalu `renderQuestionnaire(); showStep(3)` — **tanpa** `bukaFollowUp`.
  `attachEvents()`: `#btnMulai` tetap memanggil `startTask()`, yang kini punya cabang freeroam.

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.

- [x] **Step 5: Commit** — `git commit -m "feat(klien): mode jelajah bebas ?mode=freeroam"`

### Task 4.8: Konfigurasi, tes kontrak, verifikasi peramban

**Files:** Modify `config.json`, `demo/config.json`, `tests/fixtures/config.json`,
`tests/check.mjs` (asersi config + blok `RUN_BROWSER=1`). **`AGENTS.md` tidak disentuh** —
asersi `agentsDoc` dibiarkan apa adanya sampai Planner mengubah dokumen + asersinya bersamaan.

- [x] **Step 1: Hapus kunci `tampilan`** dari ketiga config; tambah `nilaiContoh` pada satu entri
  `aturanInput` di `config.json` dan `demo/config.json`.

- [x] **Step 2: Perbarui asersi config** — daftar wajib di `tests/check.mjs` menjadi
  `["modeSesi", "aturanInput", "followUp"]`. Blok `RUN_BROWSER=1`: ganti `#skenario` jadi
  `#kartuMisiSkenario` **atau** `#skenario` — pilih locator yang menunjuk elemen skenario di
  lembar misi (id `skenario`), dan tambah asersi `#stage` terlihat di separuh kanan saat lembar
  terbuka.

- [x] **Step 3: Jalankan dua suite** — `node tests/check.mjs` dan `node tests/check-map.mjs`
  → `OK check`, `OK check-map`.

- [x] **Step 4: Verifikasi peramban** (Playwright MCP, Chromium `/usr/bin/chromium`, headless,
  profil terisolasi) pada `node server.mjs --demo --port 8099`:
  1. langkah 2 menampilkan lembar misi; `#btnMulai` di dalamnya; skenario terbaca;
  2. lebar lembar ≈ 50% layar dan stage masih terlihat penuh di sisi kanan (ukur
     `getBoundingClientRect`, jangan hanya percaya kelas);
  3. klik Mulai → dock **masih terbuka**; "Sembunyikan instruksi" → bilah; "Tampilkan instruksi" → terbuka;
  4. klik kolom teks → terisi contoh; klik ulang → tetap satu entri, tombol tidak mati;
  5. selesaikan T1–T5 → follow-up di kiri 50%, prototipe tetap terlihat; fokus pindah ke radio pertama;
  6. kuesioner juga lembar kiri; kirim; langkah Selesai;
  7. muat ulang di tengah tugas, sebelum Mulai, dan saat semua tugas selesai;
  8. `?mode=freeroam` di peta tanpa tugas (pakai `demo/` yang `tasks`-nya dikosongkan sementara
     lewat `--prototype-dir`): kartu pembuka, klik-klik, "Selesai menjelajah", kuesioner;
     CSV memuat baris `BEBAS` dengan `waktu_detik` > 0 dan `jalur` terisi;
  9. layar 360 px: lembar tidak meluap, tombol terjangkau;
  10. **0 error console, 0 respons ≥ 400**.

- [x] **Step 5: Commit** — `git commit -m "feat(config): buang kunci tampilan, tambah nilaiContoh, verifikasi E2E"`

## Briefing pra-eksekusi (ORCHESTRATION.md §4) — disposisi 2026-12-11

Reviewer panel herdr (`worker-maze`) menilai "perlu revisi". Semua temuan diterima:

| Temuan | Tindakan |
|---|---|
| `setLocked()` masih menyentuh `#startPrompt` → render melempar | Task 4.3: hapus referensi + asersi `doesNotMatch(/startPrompt/)` |
| `#btnMulai` / `taskById(BEBAS).goal` belum bercabang di `attachEvents`/`clickHotspot` | Task 4.7: cakupan + asersi `doesNotMatch(/taskById\(active\.id\)\.goal/)` |
| `frameId` dari `map.tasks[0].start` = null di freeroam | Task 4.7: set `map.frames[0].id` sebelum render |
| Blok `RUN_BROWSER` memakai `#skenario` | `#skenario` dipindah ke lembar misi (id dipertahankan); blok diperbarui di 4.8 |
| Asersi `AGENTS.md` di 4.8 vs larangan worker | Asersi itu **tidak** diubah worker; Planner mengubah dokumen + asersi bersamaan |
| Task 4.5 menonaktifkan tombol, spec bilang tetap aktif | Tombol tetap aktif; klik ulang idempoten |
| Kartu "semua tugas selesai" tidak masuk rencana | Task 4.3: state `"selesai"` + `#btnLanjutKuesioner` di dalam lembar |
| Stage 1440×900 tetap dihitung dari lebar penuh | `body.lembar-terbuka` + `#viewport` margin + `updateScale()`; diukur di 4.8 |
| `#followUpModal` sekaligus backdrop dan kartu | Backdrop tetap `inset:0`, panel jadi `.lembar` di dalamnya |
| Status kelas/inert saat langkah 3 tidak dipatok | Task 4.6 Interfaces: `testing`, `tugas-aktif`, `is-running`, `is-locked`, `inert` |
| Atribut dialog/fokus kuesioner & `#srStatus` belum dicakup | Task 4.5 (srStatus) + Task 4.6 (dialog + fokus) |
| Kontrak `BEBAS` tidak lengkap | Kontrak Nama Final: bentuk penuh + asersi `waktu` di 4.1 |
| `max(360px,50vw)` meluap di layar sangat sempit | `min(max(320px,50vw),100vw)` + cek 360 px |
| `nilaiContoh: ""` dibuang oleh truthiness | Kunci `""` sah: `Object.hasOwn` + tes |
| Tes `bagianTampil` lolos walau `showStep` salah | Ditambah asersi kelas/inert + butir E2E 2/5 |
| Tes freeroam hanya cek baris CSV | Ditambah asersi `waktu`/`jalur` + E2E 8 |

## Definition of Done (Fase 4)

1. Lembar misi kiri ~50% muncul **per tugas**; `#btnMulai` hanya di dalamnya; `#startPrompt` dan
   tombol Mulai di topbar hilang; reload sebelum Mulai menampilkan lembar, bukan stage gelap.
2. Dock instruksi tidak pernah menutup sendiri; sembunyikan/tampilkan hanya lewat `#btnDock`
   (atau `Esc`); `config.tampilan` pensiun dan tidak dibaca lagi.
3. Klik kolom teks mengisi nilai contoh dan mencatat `terisi` + `nilai` (password: nilai tidak
   disimpan); tombol tetap aktif; tidak ada jalur pengetikan.
4. Follow-up dan kuesioner tampil sebagai lembar kiri 50%, prototipe tetap terlihat dan
   `inert`; fokus masuk saat terbuka dan kembali saat ditutup.
5. `?mode=freeroam`: kartu pembuka → jelajah → "Selesai menjelajah" → kuesioner → tersimpan;
   rekaman `BEBAS` tampil di `/admin` + CSV lengkap, tanpa menggeser success rate tugas config,
   dan tanpa memanggil follow-up.
6. Muat ulang di langkah 2 (tiga cabang) dan langkah 3 memulihkan tampilan yang benar.
7. `node tests/check.mjs` + `node tests/check-map.mjs` hijau di WSL **dan** Windows langsung.
8. Verifikasi peramban nyata: 10 butir Task 4.8 lulus, 0 error console, 0 respons ≥ 400.
9. Nol dependency npm; gerbang token/`/admin`/tunnel tidak berubah; suite lama tetap lulus.
10. Dokumentasi (Planner, setelah merge): `AGENTS.md` Q11/Q12 + asersi `agentsDoc`-nya,
    `README.md`, `docs/PANDUAN-SESI.md`, `docs/PANDUAN-SETUP.md`, spec induk §5/§10.1,
    dan `docs/specs/2026-12-11-tampilan-maze-design.md` §15 (id `dockPil`).
---

# Fase 5 — Demo berisi prototipe FigCraft nyata, tautan freeroam publik, timer jelajah bebas

**Spec:** `docs/specs/2026-12-11-demo-fig-freeroam-publik-design.md`
**Keputusan pemilik (2026-12-11):** 2 worker + git worktree; Planner commit **setelah** DoD
terverifikasi; dokumentasi (README/PANDUAN/AGENTS) hanya Planner.

## Kepemilikan berkas (mengikat, ORCHESTRATION.md §3/§5)

| Pemilik | Berkas | Branch / worktree | Panel herdr |
|---|---|---|---|
| W1 | `server.mjs`, `public/app.js`, `tests/check.mjs` | `worker/5-klien` di `../wt-worker-1` | `worker-klien` (`wM:pB`) |
| W2 | `demo/**` (termasuk `demo/demo-fig.json`), `tests/check-map.mjs` | `worker/5-demo` di `../wt-worker-2` | `worker-demo` (`wM:pC`) |
| Planner | `README.md`, `docs/**`, `AGENTS.md`, `.ai/**`, `LESSONS.md`, integrasi, commit | `feat/fase-5` | `wM:p6` |

`demo/config.json` milik W2 walau kuncinya dipakai W1. Worker tidak menyentuh `.ai/*`, `docs/*`,
`README.md`, `AGENTS.md`.

## Global Constraints tambahan Fase 5

- Path berkas FigCraft **relatif ke akar workspace**; path absolut gagal (`os error 3`) — spec §5.4, §9.
- Satu chromium headless hanya untuk **satu** jalan `RUN_BROWSER=1`; tiap verifikasi peramban mulai
  dari peramban baru (temuan 2026-12-11).
- Worker **tidak** commit; Planner commit setelah verifikasi.
- Nol dependency npm; Node ≥ 20; wajib jalan di WSL **dan** Windows.
- Satu worktree hanya bergantung pada berkas miliknya; tes yang butuh artefak worker lain memakai
  fixture sendiri (`tests/fixtures/` sudah ada).
- Panel worker cwd-nya **akar workspace**, bukan worktree. Tiap worker wajib `cd` ke worktree-nya
  lebih dulu, dan karena itu path relatif FigCraft milik W2 berawalan `wt-worker-2/`.
- Panel worker disediakan pemilik (`wM:pB` = W1, `wM:pC` = W2); Planner tidak membuat panel baru.
- **Dump demo di `demo/demo-fig.json`, bukan `tools/raw/`** (`.gitignore:10` mengabaikan `tools/raw/*`).
- **Overlay `07 Menu` = frame 1440×900** (backdrop alpha + kartu 600×400) karena klien memaksa
  `#frameImg` selebar `viewBox` (`public/app.js:164-165`); PNG 600×400 akan melar dan hotspot meleset.
- **"Catatan" wajib ber-interaksi** (loop-diri → frame `04`): `build-map` hanya mengubah hotspot
  ber-`interactions` menjadi `input`, dan entri `cocok` yang tak terpakai melempar error.
- **`get_node` `depth: 6`;** hapus frame bawaan `file.new`; jangan ekspor `08 Bantuan` ke `demo/frames/`.

## Review Focus

1. `--public` tanpa cloudflared (`PUBLIC_BASE` kosong): tak ada tautan tercetak; teks "Menunggu URL tunnel..." tetap (Task 5.1).
2. `?mode=<tak dikenal>`: jatuh ke mode default, **bukan** freeroam — asersi lama `modeSesiSah("ngawur") === null` dipertahankan (Task 5.1).
3. Config tanpa kunci `server.hasil`: tetap menulis `data/results.json` (Task 5.2).
4. Baris `BEBAS`: `#timer` tersembunyi tetapi `waktu_detik` tetap terisi; di `?mode=expert` timer
   tampak lagi. **Pemula tetap menyembunyikan timer** (`style.css:108`) — jangan diubah (Task 5.3).
5. Peta demo: tepat satu hotspot `input` (+ `jenis:"teks"`, `nilaiContoh` string), tepat satu hotspot
   **non-input** `target: null`, `meta.targetLuarPeta.length === 1`, semua `goal` terjangkau (Task 5.5).

### Task 5.1: Tautan freeroam di jalur publik — W1

**Files:**
- Modify: `server.mjs` (`cetakTautanPublik` ~131, HTML `/admin` ~119-123)
- Test: `tests/check.mjs` (blok AUTH-1 ~344)

**Interfaces:**
- Produces: `barisTautanSlot(base, token, kode) -> string[]` (dua baris: pemula, "jelajah bebas"),
  `daftarTautanHtml(base, tokenSesi) -> string` (HTML `<li>` per slot, tiga tautan).
- Consumes: `publik.base`, `publik.tokenSesi` (Map token → kode).

- [x] **Step 1: Tulis tes gagal.** Di `tests/check.mjs`: impor keduanya dari `../server.mjs`;
  `assert.deepEqual(barisTautanSlot("https://x.trycloudflare.com", "abc", "P1"), ["P1: https://x.trycloudflare.com/?t=abc&mode=pemula", "P1 (jelajah bebas): https://x.trycloudflare.com/?t=abc&mode=freeroam"])`;
  `assert.match(daftarTautanHtml("https://x.trycloudflare.com", new Map([["abc", "P1"]])), /mode=freeroam/)`;
  dalam blok AUTH-1: body `/admin?t=<tokenAdmin>` memuat `mode=freeroam` untuk tiap slot.
- [x] **Step 2: Jalankan** `node tests/check.mjs` → GAGAL ("barisTautanSlot is not a function").
- [x] **Step 3: Implementasi.** Dua fungsi diekspor; `cetakTautanPublik` memakai `barisTautanSlot`;
  `<li>` di `/admin` memakai `daftarTautanHtml`; baris "Tautan sesi" tetap pemula + expert dan
  ditambah `?mode=freeroam`. Tautan tanpa token tidak diubah selain penambahan itu.
- [x] **Step 4: Jalankan** `node tests/check.mjs` → `OK check`.
- [x] **Step 5: Serahkan ke Planner** dengan bukti keluaran tes.

### Task 5.2: `config.server.hasil` menentukan berkas hasil — W1

**Files:**
- Modify: `server.mjs` (`createServer` ~146, pemanggilan di main ~295-299)
- Test: `tests/check.mjs`; Fixture: `tests/fixtures/config-hasil.json`

**Interfaces:**
- Produces: `pathHasil(config, bawaan) -> string` — absolut; `config.server.hasil` relatif terhadap akar repo.

- [x] **Step 1: Tulis tes gagal.** `pathHasil({ server: { hasil: "data/demo-results.json" } }, "data/results.json")` berakhir `data/demo-results.json`; tanpa kunci `server` → `data/results.json`; nilai absolut ditolak `/relatif/i`.
- [x] **Step 2: Jalankan** `node tests/check.mjs` → GAGAL.
- [x] **Step 3: Implementasi** `pathHasil` + `createServer` memakainya bila `resultsPath` tidak diberikan eksplisit; simulasi E2E di tes: server dengan `tests/fixtures/config-hasil.json`, POST `/api/state`, berkas muncul di dir temp.
- [x] **Step 4: Jalankan** `node tests/check.mjs` → `OK check`.
- [x] **Step 5: Serahkan ke Planner** (kunci `server.hasil` di `demo/config.json` dikerjakan W2 di Task 5.5).

### Task 5.3: Timer disembunyikan di jelajah bebas — W1

**Files:**
- Modify: `public/app.js` (`renderFreeroam` ~234, jalur tugas `renderTask`/`showStep`)
- Test: `tests/check.mjs` (blok `RUN_BROWSER=1`)

**Interfaces:**
- Produces: `#timer` `hidden` saat `modeAktif() === "freeroam"`, tampak di `expert`. Mode `pemula`
  tetap disembunyikan oleh CSS (`style.css:108`) — **jangan** ubah `style.css`.

- [x] **Step 1: Tulis tes gagal** (peramban baru, `RUN_BROWSER=1`): `?mode=freeroam` → isi identitas →
  `#timer` tak tampak sebelum **dan** sesudah "Mulai menjelajah"; lalu buka `/` `?mode=expert` dan
  `#timer` tampak. (Bukan `pemula` — di pemula `#timer` memang `display:none` dan tetap begitu.)
- [x] **Step 2: Jalankan** `RUN_BROWSER=1 node tests/check.mjs` → BLOKIR/GAGAL.
- [x] **Step 3: Implementasi:** sembunyikan `#timer` di cabang freeroam, tampilkan di cabang expert.
  Durasi tetap dihitung (`waktu_detik` tidak dikosongkan).
- [x] **Step 4: Jalankan** `RUN_BROWSER=1 node tests/check.mjs` → `BROWSER OK`.
- [x] **Step 5: Serahkan ke Planner.**

### Task 5.4: Dokumen FigCraft demo + aset — W2

**Files:**
- Create: `demo/demo-futsal.figcraft`, `demo/frames/<id>.png` (7 berkas), `demo/demo-fig.json`
- Delete: `demo/frames/01.png`, `demo/frames/02.png`, `demo/frames/03.png` (**hanya setelah** peta baru dibangun — Task 5.5 Step 4)

**Interfaces:**
- Produces: dump `PAGE` halaman 1 (`depth: 6`, bentuk dibuktikan spec §9) yang dibaca Task 5.5.

- [x] **Step 1: `file.new`** → halaman 1 + halaman 2; **hapus frame bawaan** (`edit.delete`) supaya
  tidak ada frame hantu di peta.
- [x] **Step 2: Susun 6 frame alur + `07 Menu`** halaman 1 sesuai tabel spec §5.4 (nama unik,
  tidak tumpang tindih, semua 1440×900 — overlay `07 Menu` = backdrop alpha penuh + kartu 600×400
  di `x 420, y 250`). Tiap hotspot = rectangle bernama sesuai label ("CTA Cari Lapangan", "Menu",
  "Kembali", "Catatan", dst.). Halaman 2: `08 Bantuan`.
- [x] **Step 3: Interaksi** `proto.interaction.add` untuk setiap hotspot (`navigate`/`openOverlay`,
  `dest` = id frame), **satu aksi per node**. Termasuk: item "Pembayaran" di `07 Menu` → `05`,
  "Bantuan" di `07 Menu` → `08 Bantuan` (halaman 2), dan **"Catatan" loop-diri → `04`** (wajib,
  supaya `cocok` bisa jadi input). Jangan beri interaksi pada gambar "Tutup" di overlay (klien punya
  `#overlayClose`).
- [x] **Step 4: Simpan + ekspor.** Probe prefix path dulu (`save_file` → `ls`), lalu
  `save_file({ path: "wt-worker-2/demo/demo-futsal.figcraft" })` dan
  `export({ ids: [<id frame>], format: "png", path: "wt-worker-2/demo/frames/<id>.png", scale: 1 })`
  untuk **7 frame halaman 1 saja** (`08 Bantuan` jangan diekspor). Laporkan prefix final yang benar.
- [x] **Step 5: Dump** `get_node({ id: <id halaman 1>, depth: 6 })` → `demo/demo-fig.json`.
- [x] **Step 6: Verifikasi** dump punya 7 anak `FRAME`, nama unik, `07 Menu` punya 4 interaksi, ada
  `interactions` dan `absoluteBounds`; **jangan** hapus placeholder dulu (lihat Task 5.5).
- [x] **Step 7: Serahkan ke Planner.**

### Task 5.5: Config demo, peta dibangun ulang, check-map — W2

**Files:**
- Modify: `demo/config.json`, `demo/prototype-map.json`, `tests/check-map.mjs` (B2 ~156-171)
- Delete (langkah terakhir): `demo/frames/01.png`, `demo/frames/02.png`, `demo/frames/03.png`

**Interfaces:**
- Consumes: dump Task 5.4 + PNG hasil ekspor.

**Urutan wajib (hindari jendela merah):** ekspor → config → build peta → ubah check-map → hapus
placeholder → jalankan kedua suite.

- [x] **Step 1: Sunting `demo/config.json`:** `sumber.halaman`; 5 `tugas.items` (T1 `01→02`,
  T2 `01→05` lewat Menu → **Pembayaran**, T3 `02→01`, T4 `04→05` isi Catatan, T5 `05→01` Batal);
  `aturanInput: [{ cocok: "catatan", label: "Catatan", jenis: "teks", nilaiContoh: "Tolong siapkan bola" }]`
  (**tanpa** kunci `frame`); `aturanPeran` awalan `01`..`07`; `server.hasil: "data/demo-results.json"`.
- [x] **Step 2: Bangun peta** `node tools/build-map.mjs --config demo/config.json --raw demo/demo-fig.json --out demo/prototype-map.json`
  lalu `node tools/export-frames.mjs --map demo/prototype-map.json` → sukses (7 PNG, tak ada ekstra).
- [x] **Step 3: Perbarui B2 `tests/check-map.mjs`:** `frames.length === 7`, `tasks.length === 5`,
  tepat 1 `kind === "input"` (+ `jenis === "teks"` + `nilaiContoh` string), `meta.targetLuarPeta.length === 1`,
  tepat satu hotspot `h.target === null && h.kind !== "input"`, tiap `goal` terjangkau BFS dari
  `start` (BFS lokal ±15 baris, tanpa impor `public/*`), tiap hotspot di dalam `viewBox`.
  Jangan mengunci koordinat persis.
- [x] **Step 4: Hapus placeholder** `demo/frames/01.png`, `02.png`, `03.png` (setelah peta baru ada);
  jalankan ulang `node tools/export-frames.mjs --map demo/prototype-map.json` → sukses.
- [x] **Step 5: Jalankan** `node tests/check-map.mjs` dan `node tests/check.mjs` → `OK` keduanya.
- [x] **Step 6: Serahkan ke Planner.**

### Task 5.6: Dokumentasi + asersi `agentsDoc` — Planner (setelah 5.1-5.5 digabung)

**Files:** Modify `README.md`, `docs/PANDUAN-SETUP.md`, `docs/PANDUAN-SESI.md`, `AGENTS.md`, `tests/check.mjs`

- [x] **Step 1: Isi dokumen** sesuai spec §5.5 (mode freeroam di README; demo + rebuild + berkas hasil
  di PANDUAN-SETUP; §2/§7 PANDUAN-SESI; Q11 disederhanakan, Q12 `nilaiContoh`, **Q14 jelajah bebas**,
  §5/§8.4 AGENTS.md).
- [x] **Step 2: Perbarui asersi** `agentsDoc` (~261-264) agar cocok dengan teks baru.
- [x] **Step 3: Jalankan** `node tests/check.mjs` → `OK check`.
- [x] **Step 4: Commit** (Planner).

### Task 5.7: Integrasi, verifikasi, status — Planner

- [x] **Step 1: Worktree** `git worktree add ../wt-worker-1 -b worker/5-klien feat/fase-5` dan
  `git worktree add ../wt-worker-2 -b worker/5-demo feat/fase-5`. (Selesai 2026-12-11.)
- [x] **Step 2: Briefing pra-eksekusi** ke kedua worker (ORCHESTRATION.md §4) lewat panel yang
  disediakan pemilik — `worker-klien` (`wM:pB`) dan `worker-demo` (`wM:pC`); kumpulkan kritik;
  revisi rencana bila perlu; konfirmasi ke pemilik. (Terkirim 2026-12-11.)
- [x] **Step 3: Dispatch** task ke masing-masing worker + poll berkala.
- [x] **Step 4: Merge** `worker/5-klien` → `feat/fase-5`, verifikasi DoD, lalu `worker/5-demo`.
- [x] **Step 5: Verifikasi mandiri** suite WSL + Windows, `RUN_BROWSER=1`, E2E Playwright MCP,
  pemeriksaan konsol/network via Brave DevTools.
- [x] **Step 6: Bersihkan** worktree + branch worker; perbarui `.ai/STATUS.md`; commit.

## DoD Fase 5

1. `OK check` + `OK check-map` hijau di WSL node v24.20.0 **dan** Windows `node.exe` v26.13.0.
2. `RUN_BROWSER=1` hijau pada peramban baru, termasuk regresi "Mulai menjelajah" dan tes timer.
3. `--public` (lewat `PUBLIC_BASE`, tanpa cloudflared) mencetak 5 slot × 2 tautan + 1 admin;
   `/admin` memuat `mode=freeroam`.
4. E2E peramban: `?mode=freeroam&t=<token>` terkunci ke kode slot, timer tak tampak, alur jelajah →
   kuesioner → baris CSV `BEBAS` dengan `Mode_sesi=freeroam`; `?mode=expert` timer tampak;
   T1-T5 demo bisa diselesaikan (kolom Catatan terisi); **0 error konsol, 0 respons ≥ 400**.
5. Sesi demo menulis `data/demo-results.json`; `data/results.json` tidak berubah.
6. Peta demo bisa diregenerasi: `build-map` dijalankan ulang dari `demo/demo-fig.json`
   menghasilkan peta identik (selain stempel waktu).
7. Empat dokumen diperbarui; tidak ada lagi kalimat yang menyebut demo "placeholder"; asersi
   `agentsDoc` cocok.
8. Diff tidak menyentuh `tools/tunnel.mjs`, gerbang `/admin`, mekanisme token, dan
   `scripts/allow-port.ps1`.

# FASE 6 — Dashboard reporting interaktif + Export PDF (2026-12-12)

**Goal:** Mengubah `/admin` dari tabel statis menjadi dashboard reporting bergaya Maze (Ringkasan /
Per Tugas / Per Partisipan, filter, sort, detail master-detail) dengan export PDF terpilih yang
ber-watermark logo, tautan GitHub, footer `with ♥ Dhiar Harianto`, dan disclaimer.

**Architecture:** Satu endpoint baca `GET /api/report` (server, Worker A) + satu aplikasi klien ESM
vanilla (`public/admin.js` + `public/admin.css` + helper murni di `public/logic.js`, Worker B).
Export PDF = Print-to-PDF (`window.print()`) atas container `#cetakLaporan` yang dibangun klien dari
data terpilih. Nol dependency npm.

**Tech Stack:** Node ≥ 20 stdlib, HTML/CSS/ESM vanilla, print CSS. Verifikasi: Brave headless via CDP.

**Spec:** [`docs/specs/2026-12-12-reporting-dashboard-export-pdf-design.md`](../docs/specs/2026-12-12-reporting-dashboard-export-pdf-design.md)
(dokumen ini mengimplementasikan spec itu; baca keduanya).

## Global Constraints (Fase 6)

- Nol dependency npm; hanya `node:*` stdlib di server dan ESM vanilla di klien.
- Node ≥ 20; wajib jalan di WSL **dan** Windows langsung; tak ada path `/mnt/*` di berkas terkirim.
- Semua teks UI berbahasa Indonesia. `config.json` satu-satunya sumber teks tugas/kuesioner.
- Data partisipan tidak masuk repo (`data/` gitignored). Nilai `jenis: "password"` tak pernah direkam.
- Tidak ada `git commit`/`git push` otomatis; worker hanya commit di worktree-nya sendiri bila diminta.
- Worker **tidak** menyentuh `.ai/*`, `docs/*`, `README.md`; planner yang memperbarui.
- Semua keluaran hasil memuat `DRAFT` + peringatan `area-tak-berfungsi`.
- Teks dari data wajib dirender lewat `textContent`/escape — **dilarang** `innerHTML` data mentah.
- **Kepemilikan berkas ketat** (anti-tabrakan, ORCHESTRATION §3/§5):
  - Worker A: `server.mjs`, `tests/check.mjs`
  - Worker B: `public/admin.js`, `public/admin.css`, `public/logic.js`, `tests/check-admin-logic.mjs`
  - Planner: `.ai/*`, `docs/*`, `README.md`, `assets/readme/*.png`

## Review Focus (Fase 6)

1. **XSS teks partisipan** — `karakteristik`, `komentar`, `input[].nilai`, jawaban `follow_up` bisa
   berisi `<img src=x onerror=...>`; dashboard/PDF harus menampilkannya sebagai teks.
2. **Footer/watermark hilang di halaman cetak kedua+** — watermark `position: fixed`; footer
   memakai `<tfoot>` tabel pembungkus (diulang browser, tidak menimpa isi).
3. **Sesi `BEBAS`** — tidak boleh hilang diam-diam, tidak boleh jadi tugas palsu di success rate.
4. **Seleksi kosong / kode di luar slot** — `P0` dan percobaan ganda tetap bisa dipilih & dicetak.
5. **Mode publik** — `/api/report` + `/admin` wajib 401 tanpa token penguji.
6. **Data lama** — rekaman tanpa `mode_sesi`/`input`/`jalur_cocok` tetap dirender tanpa crash.

## Kontrak lintas-worker (mengikat)

- **Endpoint** (Worker A): `GET /api/report` → `{ meta, tugas, kuesioner, followUp, records, summary }`.
  - `meta = { aplikasi, deskripsi, jumlahPartisipan, modeDefault, tanggal, publik }`.
  - `tugas = config.tugas.items` **penuh** (bukan `contextFrom`).
  - `kuesioner = config.kuesioner.items`; `followUp = config.followUp || []`.
  - `records` = isi `results.json` apa adanya; `summary` = `computeSummary(records, contextFrom(config))`.
  - Mode publik: `/api/report` masuk rute penguji (`ruteAdmin`) → 401 tanpa token admin.
- **Shell** (Worker A, `renderAdmin`): `<link rel="stylesheet" href="/public/admin.css">`,
  `<div id="laporanApp"></div>`, `<div id="cetakLaporan" aria-hidden="true"></div>`,
  `<script type="module" src="/public/admin.js"></script>`; blok "Tautan sesi"/tautan penguji tetap.
- **Helper** (Worker B, `public/logic.js`): `pilihSesi`, `ringkasPerTugas`, `detailPartisipan`,
  `urutkan`, `namaMode`, `persen`, `modelLaporan` — signature/return sesuai spec §7.3.
- **Atribut DOM** (dipakai E2E planner): tab `[data-tab="ringkasan|tugas|partisipan"]`, panel
  `[data-panel=...]`, item tugas `[data-tugas-id]`, item partisipan `[data-kode]`, filter `#filterMode`
  `#filterStatus` `#cariKode`, pilih `[data-pilih-kode]` `[data-pilih-id]`, tombol `#btnMuatUlang`
  `#btnUnduhPdf`, tabel `[data-tabel="respons"]`.
- **Logo** (Worker B): konstanta `LOGO_SVG` = isi `assets/readme/logo.svg` (inline, offline).
- **Footer** (Worker B): `with ♥ Dhiar Harianto · github.com/Alfar0nt/fig-usability-testing · DRAFT — wajib ditinjau manusia`.

## Worker A — server (`feat/report-server`, worktree `wt-6-server`)

### Task A1: `GET /api/report` + gating mode publik

**Files:** Modify `server.mjs`; Test `tests/check.mjs`.

**Interfaces:**
- Consumes: `config`, `readRecords()`, `summaryFor(records)`/`contextFrom(config)` yang sudah ada.
- Produces: rute `GET /api/report` sesuai Kontrak; `/api/report` ditambahkan ke `ruteAdmin`.

- [x] **Step 1: Tulis tes yang gagal** — di blok fixture server (`createServer(...)`, `base`), tambah:

```js
const report = await (await fetch(`${base}/api/report`)).json();
assert.equal(report.meta.aplikasi, "Fixture aplikasi");
assert.equal(report.tugas[0].skenario, "Buka tujuan.");      // wajib penuh, bukan contextFrom
assert.equal(report.kuesioner[0].kode, "S1");
assert.ok(Array.isArray(report.records));
assert.ok(Array.isArray(report.summary.successRate));
```

Di blok server publik (`pbase`), tambah:

```js
assert.equal((await fetch(`${pbase}/api/report`)).status, 401);
assert.equal((await fetch(`${pbase}/api/report?t=${t1}`)).status, 401);            // token peserta
assert.equal((await fetch(`${pbase}/api/report?t=${pub.publik.tokenAdmin}`)).status, 200);
```

- [x] **Step 2: Jalankan tes, pastikan gagal** — `node tests/check.mjs`; harapan: `404`/`undefined`
  pada `report.meta` atau status `200` vs `401` meleset.
- [x] **Step 3: Implementasi** — di `createServer`, sebelum cabang `/api/config`, tambah:

```js
if (pathname === "/api/report" && req.method === "GET") {
  await writeChain;
  const records = await readRecords();
  return sendJson(res, 200, {
    meta: { aplikasi: config.aplikasi, deskripsi: config.deskripsi, jumlahPartisipan: slotPeserta(config).length,
      modeDefault: config.modeSesi || "expert", tanggal: new Date().toISOString(), publik: publicMode },
    tugas: config.tugas?.items || [], kuesioner: config.kuesioner?.items || [], followUp: config.followUp || [],
    records, summary: summaryFor(records),
  });
}
```

Tambahkan `pathname === "/api/report"` ke definisi `ruteAdmin` (blok `publicMode`). Jangan pakai
`contextFrom` untuk `tugas`.
- [x] **Step 4: Jalankan tes, pastikan lulus** — `node tests/check.mjs` → `OK check`.
- [x] **Step 5: Commit** — `git add server.mjs tests/check.mjs && git commit -m "feat(admin): GET /api/report + gating token penguji"`.

### Task A2: shell `/admin` (mount dashboard)

**Files:** Modify `server.mjs` (`renderAdmin`); Test `tests/check.mjs`.

**Interfaces:**
- Produces: `renderAdmin(...)` tetap mengembalikan HTML; kini memuat mount + aset dashboard;
  tetap memuat `Tautan sesi` dan (mode publik) tautan penguji/per-slot.

- [x] **Step 1: Tulis tes yang gagal** — dekat asersi `adminHtml` yang ada:

```js
assert.match(adminHtml, /id=["']laporanApp["']/);
assert.match(adminHtml, /id=["']cetakLaporan["']/);
assert.match(adminHtml, /\/public\/admin\.js/);
assert.match(adminHtml, /\/public\/admin\.css/);
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs`.
- [x] **Step 3: Implementasi** — ubah `renderAdmin`: pertahankan `links`, ganti `<table>…</table>`
  dan blok distribusi menjadi `<div id="laporanApp"></div><div id="cetakLaporan" aria-hidden="true"></div>`;
  tambahkan `<link rel="stylesheet" href="/public/admin.css">` di `<head>` dan
  `<script type="module" src="/public/admin.js"></script>` sebelum `</body>`. Pertahankan
  `<a href="/admin.csv">Unduh CSV</a>` dan 3 tautan mode (tes lama wajib tetap lulus).
- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.
  (Berkas `public/admin.js`/`.css` belum ada di worktree A — sah; tes hanya memeriksa string.)
- [x] **Step 5: Commit** — `git add server.mjs tests/check.mjs && git commit -m "feat(admin): shell dashboard di /admin"`.

### Task A3: verifikasi suite A

- [x] **Step 1:** `node tests/check.mjs` → `OK check`.
- [x] **Step 2:** `node tests/check-map.mjs` → `OK check-map`.
- [x] **Step 3:** `git status --short` bersih; tulis hasil di blok Worker 1 `.ai/STATUS.md` (planner
  menyediakan blok; worker hanya bloknya). Commit bila ada perubahan status.

## Worker B — dashboard (`feat/report-dashboard`, worktree `wt-6-dashboard`)

### Task B1: helper murni di `public/logic.js` + tes

**Files:** Modify `public/logic.js` (append, jangan ubah fungsi lama); Create `tests/check-admin-logic.mjs`.

**Interfaces:**
- Produces: `pilihSesi`, `ringkasPerTugas`, `detailPartisipan`, `urutkan`, `namaMode`, `persen`,
  `modelLaporan` (spec §7.3).

- [x] **Step 1: Tulis tes yang gagal** — `tests/check-admin-logic.mjs`:

```js
import assert from "node:assert/strict";
import { pilihSesi, sesiTerakhirPerKode, urutkan, namaMode, persen, detailPartisipan, ringkasPerTugas, modelLaporan } from "../public/logic.js";

const R = [
  { kode: "P1", percobaan: 1, mode_sesi: "expert", tugas: [{ id: "T1", status: "Berhasil" }, { id: "T2", status: "Gagal" }] },
  { kode: "P1", percobaan: 2, mode_sesi: "pemula", tugas: [{ id: "T1", status: "Berhasil" }] },
  { kode: "P2", percobaan: 1, mode_sesi: "freeroam", tugas: [{ id: "T1", status: "Gagal" }, { id: "BEBAS", status: "Bebas", waktu_detik: 9 }] },
  { kode: "P3", tugas: [{ id: "T1", status: "Berhasil" }] }, // rekaman lama: tanpa mode_sesi/percobaan
];
const sebelum = structuredClone(R);
assert.equal(pilihSesi(R, { partisipan: ["P1"] }).length, 2);
// BEBAS WAJIB dipertahankan walau filter tugas diisi.
assert.deepEqual(pilihSesi(R, { tugas: ["T1"] }).find((s) => s.kode === "P2").tugas.map((t) => t.id), ["T1", "BEBAS"]);
assert.deepEqual(R, sebelum); // tak termutasi
assert.deepEqual(sesiTerakhirPerKode(R).map((s) => `${s.kode}#${s.percobaan || 1}`), ["P1#2", "P2#1", "P3#1"]);
assert.deepEqual(urutkan([{ n: 2 }, { n: 1 }, { n: null }], "n", "asc").map((r) => r.n), [1, 2, null]);
assert.deepEqual(urutkan([{ n: 2 }, { n: 1 }], "n", "desc").map((r) => r.n), [2, 1]);
assert.equal(namaMode("freeroam"), "jelajah bebas");
assert.equal(namaMode(undefined), "—");
assert.equal(persen(1, 4), "25%");
assert.equal(persen(5, 4), "100%"); // clamp
assert.equal(persen(0, 0), "—");
const d = detailPartisipan(R[1], [{ id: "T1", skenario: "A" }, { id: "T2", skenario: "B" }], [{ kode: "S1", pernyataan: "x" }]);
assert.equal(d.kode, "P1");
assert.deepEqual(d.tugas.map((t) => t.id), ["T1"]); // hanya tugas yang ada
assert.equal(d.bebas, null);
const db = detailPartisipan(R[2], [{ id: "T1", skenario: "A" }], []);
assert.equal(db.bebas.id, "BEBAS");
assert.deepEqual(db.tugas.map((t) => t.id), ["T1"]); // BEBAS tidak dobel
const subset = pilihSesi(R, { partisipan: ["P2"], tugas: ["T1"] });
assert.equal(ringkasPerTugas(subset, [{ id: "T1", skenario: "A" }]).some((r) => r.id === "BEBAS"), false);
const lama = detailPartisipan(R[3], [{ id: "T1", skenario: "A" }], []);
assert.equal(lama.mode, "—");
assert.deepEqual(lama.tugas[0].input, []);
const model = modelLaporan({ meta: { aplikasi: "X" }, tugas: [{ id: "T1", skenario: "A" }], kuesioner: [], followUp: [], records: R, pilihan: { partisipan: ["P1"], tugas: ["T1"] } });
assert.match(model.footer, /Dhiar Harianto/);
assert.match(model.footer, /Alfar0nt\/fig-usability-testing/);
assert.match(model.disclaimer, /DRAFT/);
assert.deepEqual(model.partisipan.map((p) => p.kode), ["P1"]);
assert.equal(model.modeLabel, "pemula"); // mode percobaan terakhir P1
assert.equal(model.jumlahPartisipan, 1);
// Seleksi kosong = null, BUKAN "semua" (cegah bocor data).
assert.equal(modelLaporan({ meta: {}, tugas: [{ id: "T1" }], kuesioner: [], followUp: [], records: R, pilihan: { partisipan: [], tugas: ["T1"] } }), null);
console.log("OK check-admin-logic");
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check-admin-logic.mjs` (import tak ada).
- [x] **Step 3: Implementasi** — append helper ke `public/logic.js` sesuai spec §7.3 & §13:
  - `pilihSesi(records, { partisipan, tugas } = {})` — salin dangkal; saring `kode`; saring `tugas`
    **tetapi selalu pertahankan `id === "BEBAS"`**; tanpa mutasi.
  - `sesiTerakhirPerKode(records)` — satu per `kode`, `percobaan` tertinggi (`Number(...)||1`).
  - `urutkan(rows, kunci, arah = "asc")` — angka finite vs string `localeCompare(..., "id")`;
    kosong/undefined di akhir; stabil.
  - `namaMode(mode)` — `pemula|expert|freeroam` → `pemula|expert|jelajah bebas`; lain `"—"`.
  - `persen(bagian, total)` — `total>0` → `Math.round(...)%` clamp 0..100; else `"—"`.
  - `detailPartisipan(record, tugas, kuesioner)` — `tugas` sesuai urutan config ∩ record **tanpa
    BEBAS**; `input` default `[]`; `bebas` = objek tugas `BEBAS` atau `null`.
  - `ringkasPerTugas(records, tugas)` — hitung sendiri:
    `computeSummary(records, { tasks: tugas.map(({ id }) => ({ id })) })`, gabungkan
    `successRate`/`efficiency` per id; `jalurCocok` dari `observation`; `kesalahan` = baris
    observation `kesalahan !== "-"`. **Tanpa parameter `summary`.**
  - `modelLaporan({ meta, tugas, kuesioner, followUp, records, pilihan })` — **`null` bila
    `pilihan.partisipan` atau `pilihan.tugas` kosong**. Urutan:
    `sesi = pilihSesi(sesiTerakhirPerKode(pilihSesi(records, { partisipan: pilihan.partisipan })), { tugas: pilihan.tugas })`;
    `computeSummary(sesi, { tasks: tugasTerpilih.map(({id})=>({id})), kuesioner, followUp })`; kembalikan
    `{ judul, aplikasi, tanggal, modeLabel, jumlahPartisipan: pilihan.partisipan.length, jumlahTugas,
    disclaimer, footer, ringkasan, perTugas, bebas, partisipan, followUp }`; `modeLabel` urut tetap
    `pemula, expert, freeroam` dari sesi terakhir; `bebas` agregat baris `BEBAS`.
- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check-admin-logic.mjs` → `OK check-admin-logic`.
- [x] **Step 5: Commit** — `git add public/logic.js tests/check-admin-logic.mjs && git commit -m "feat(report): helper pilihSesi/modelLaporan"`.

### Task B2: `public/admin.css` (dashboard + print)

**Files:** Create `public/admin.css`; Test append ke `tests/check-admin-logic.mjs`.

- [x] **Step 1: Tulis tes gagal** — tambah ke `tests/check-admin-logic.mjs`:

```js
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../public/admin.css", import.meta.url), "utf8");
assert.match(css, /@media print/);
assert.match(css, /@page/);
assert.match(css, /#cetakLaporan/);
assert.match(css, /print-color-adjust\s*:\s*exact/);
assert.match(css, /thead[^}]*table-header-group/);
assert.match(css, /\.cetak-watermark/);
assert.match(css, /\.cetak-footer/);
```

- [x] **Step 2: Jalankan, gagal** (berkas belum ada).
- [x] **Step 3: Implementasi** — tulis CSS dashboard (tab, kartu, tabel, sidebar, filter, tombol,
  responsif ≥ 1366×768 & 390×844) + blok print: `@page { size: A4; margin: 18mm 14mm 22mm }`;
  `@media print { #laporanApp, .admin-chrome { display: none } #cetakLaporan { display: block }
  tr,.kartu { break-inside: avoid } h2 { break-after: avoid } }`; `.cetak-watermark` dan
  watermark `position: fixed` + footer di `<tfoot class="cetak-footer">`; `print-color-adjust: exact`.
- [x] **Step 4: Jalankan, lulus** — `node tests/check-admin-logic.mjs`.
- [x] **Step 5: Commit** — `git add public/admin.css tests/check-admin-logic.mjs && git commit -m "feat(report): CSS dashboard + cetak"`.

### Task B3: `public/admin.js` — bootstrap + Ringkasan + Per Tugas

**Files:** Create `public/admin.js`; Test append ke `tests/check-admin-logic.mjs`.

- [x] **Step 1: Tulis tes gagal** (static source, mengikuti pola `appSource` di `tests/check.mjs`):

```js
const js = readFileSync(new URL("../public/admin.js", import.meta.url), "utf8");
assert.match(js, /fetch\(["'`]\/api\/report/);
assert.match(js, /data-tab/);
assert.match(js, /data-panel/);
assert.match(js, /data-tugas-id/);
assert.match(js, /textContent/);
const innerHtml = [...js.matchAll(/\.innerHTML\s*=\s*([^;\n]+)/g)].map((m) => m[1].trim());
assert.ok(innerHtml.every((v) => v === "LOGO_SVG"), "satu-satunya innerHTML sah: = LOGO_SVG");
assert.doesNotMatch(js, /insertAdjacentHTML|outerHTML|document\.write|new Function|eval\(/);
```

- [x] **Step 2: Jalankan, gagal**.
- [x] **Step 3: Implementasi** — `admin.js` (ESM, `import` helper dari `./logic.js`):
  - `main()`: `fetch("/api/report")` → simpan state; render top bar (Muat ulang, Unduh), tab.
  - Tab Ringkasan: kartu angka, narasi DRAFT, tabel success rate + bar CSS, distribusi kategori,
    masalah teratas, blok **Jelajah Bebas** (§8.7) bila ada.
  - Tab Per Tugas: sidebar `[data-tugas-id]` → panel tugas: header (skenario/indikator/batasan),
    success rate, statistik, follow-up agregat, tabel respons `[data-tabel="respons"]` + sort/cari.
  - Semua teks data → `textContent`/`createElement`; tak ada `innerHTML` data.
- [x] **Step 4: Jalankan** — `node tests/check-admin-logic.mjs` + `node --check public/admin.js` lulus.
- [x] **Step 5: Commit** — `git add public/admin.js tests/check-admin-logic.mjs && git commit -m "feat(report): dashboard Ringkasan + Per Tugas"`.

### Task B4: `public/admin.js` — Per Partisipan (master-detail)

**Files:** Modify `public/admin.js`; Test append.

- [x] **Step 1: Tulis tes gagal**:

```js
assert.match(js, /data-kode/);
assert.match(js, /detailPartisipan/);
assert.match(js, /namaMode/);
```

- [x] **Step 2: Jalankan, gagal**.
- [x] **Step 3: Implementasi** — daftar partisipan `sesiTerakhirPerKode` `[data-kode]`; panel detail:
  identitas, kartu tugas (`jalur_cocok`, input, follow-up, kesalahan per kategori), tabel kuesioner,
  komentar, kartu `BEBAS` bila ada; tombol Sebelumnya/Berikutnya; filter mode (termasuk opsi
  **`tanpa mode`** untuk rekaman lama) + status + cari.
- [x] **Step 4: Jalankan** — lulus.
- [x] **Step 5: Commit** — `git add public/admin.js tests/check-admin-logic.mjs && git commit -m "feat(report): tab Per Partisipan"`.

### Task B5: seleksi + dokumen cetak + `window.print()`

**Files:** Modify `public/admin.js`; Test append.

- [x] **Step 1: Tulis tes gagal**:

```js
assert.match(js, /getElementById\(\s*["']cetakLaporan["']\)/);
assert.match(js, /window\.print/);
assert.match(js, /data-pilih-kode/);
assert.match(js, /data-pilih-id/);
assert.match(js, /Dhiar Harianto/);
assert.match(js, /modelLaporan/);
assert.match(js, /LOGO_SVG/);
```

- [x] **Step 2: Jalankan, gagal**.
- [x] **Step 3: Implementasi** — panel "Pilih untuk laporan" (checkbox `[data-pilih-kode]` /
  `[data-pilih-id]` + Semua); `#btnUnduhPdf` → `modelLaporan({...pilihan})` (**bila `null`: jangan
  cetak**) → render ke `#cetakLaporan` (header+logo, disclaimer, section §8.3, watermark
  `.cetak-watermark`, footer `.cetak-footer`); set `document.title` (sanitasi nama file:
  buang `/\:*?"<>|`), `requestAnimationFrame(() => window.print())`, pulihkan judul di `finally`.
  Tombol nonaktif bila seleksi kosong. Fetch 401 → pesan "sesi penguji berakhir, buka ulang
  /admin?t=…", jangan retry buta.
- [x] **Step 4: Jalankan** — `node tests/check-admin-logic.mjs` + `node --check`.
- [x] **Step 5: Commit** — `git add public/admin.js public/admin.css tests/check-admin-logic.mjs && git commit -m "feat(report): pilih subset + export PDF"`.

### Task B6: verifikasi worktree B

- [x] `node tests/check-admin-logic.mjs` → `OK check-admin-logic`.
- [x] `node --check public/admin.js` dan `node --check public/logic.js` → exit 0.
- [x] Tulis hasil di blok Worker 2 `.ai/STATUS.md`.

## Planner — integrasi, E2E, dokumen

- [x] Merge worktree A + B ke `master` lokal (setelah worker melapor + planner review diff).
- [x] `node tests/check.mjs`, `node tests/check-map.mjs`, `node tests/check-admin-logic.mjs` → semua OK.
- [x] `node server.mjs --demo` + Brave headless (CDP): E2E dashboard — 3 tab, Ringkasan angka,
  Per Tugas tabel respons, Per Partisipan detail, filter mode mengubah baris (termasuk opsi
  "tanpa mode"), sort, seleksi `P1`+`T1` → `#cetakLaporan` hanya memuat itu; `window.print`
  terpanggil (stub). **Cetak:** `page.emulateMedia({ media: "print" })` → watermark
  `position: fixed` (tanpa leluhur `transform`/`filter`/`contain`), footer di `<tfoot>` yang
  berulang tiap halaman;
  `page.pdf({ format: "A4", printBackground: true })` → buffer diawali `%PDF`, ukuran > 20KB;
  screenshot print-media untuk cek watermark/footer tidak menimpa konten. 0 error konsol.
- [x] Mode publik: `/api/report` 401 tanpa token, 200 dengan token admin; `/admin` 401 tanpa token.
- [x] XSS check: masukkan komentar `<img src=x onerror=alert(1)>` → tampil sebagai teks.
- [x] Perbarui screenshot `assets/readme/04-admin.png` dari demo sekarang.
- [x] Perbarui `README.md` + `docs/PANDUAN-SESI.md` (cara buka dashboard, filter, pilih subset,
  export PDF + hint matikan *Headers and footers* browser). Perbarui `.ai/DESIGN.md` (daftar spec
  aditif) + `.ai/APP-FLOW.md` (alur ekspor) + `.ai/TRD.md` (rute `/api/report`).
- [x] Tulis bukti di `.ai/STATUS.md` (Fase 6). Hapus worktree + branch worker setelah merge.
- [x] **Jangan** commit/push remote tanpa instruksi pengguna (dipatuhi: tanpa push).

### Bukti integrasi (Planner, 2026-12-13)

- Merge lokal: `c89daff` (Worker 1) + `7f05f5a` (Worker 2) ke `master`; suite `OK check`,
  `OK check-map`, `OK check-admin-logic` hijau; `node --check` server/logic/admin exit 0.
- E2E `/tmp/opencode/e2e-admin.mjs` (Brave 159 headless CDP 9336, `--demo` port 8098, data
  sintetis P1×2 percobaan + expert/pemula, P2 freeroam + `BEBAS`, P3 rekaman lama tanpa mode):
  - 3 tab, sidebar tugas = 5, tabel respons T2 = baris P3 saja (aturan **percobaan terakhir**);
    filter `freeroam` → 1 partisipan; seleksi kosong → tombol PDF mati + `modelLaporan` `null`.
  - Seleksi `P1`+`T1` → `#cetakLaporan` hanya `P1`/`T1` (tanpa `P2`/`P3`/`T2`), footer
    `with ♥ Dhiar Harianto` + URL GitHub + `DRAFT`; `window.print` terpanggil 1×; judul pulih.
  - XSS: komentar `<img src=x onerror=…>` tampil sebagai teks (`img[src="x"]` = 0, `__xss` = 0).
  - Mode cetak: `#laporanApp`/`#tautanSesi` `display:none`, `#cetakLaporan` `block`;
    watermark `position:fixed`; footer via `<tfoot>` (diulang tiap halaman, isi berhenti di atasnya).
  - `page.pdf({format:"A4", printBackground:true})` = **3 halaman, 63 KB**, watermark + footer
    berulang tiap halaman, `thead` berulang (diverifikasi render PdfCraft).
  - Mode publik: suite `OK check` sudah menguji `/api/report` 401 (tanpa token & token peserta) /
    200 (token admin).
- **Bug ditemukan & ditolak:** skrip E2E sempat mengubah media ke `screen` sebelum `page.pdf()`
  sehingga PDF memuat dashboard, bukan dokumen cetak. PDF yang benar hanya dari media cetak;
  skrip diperbaiki (urutan `emulateMedia("print")` → screenshot → `page.pdf` → `screen`).
- Perbaikan planner setelah review visual: hapus header statis ganda (`h1`/catatan/CSV lama) →
  `#tautanSesi`; tombol "Muat ulang" tak lagi teks-putih-di-putih; panel seleksi tidak dibangun
  ulang tiap klik (fokus/checkbox tak lepas).
- **Umpan balik pengguna (2026-12-13):** (a) dashboard tidak memakai lebar layar — `#laporanApp`
  dibatasi 1180px *dan* `body` dibatasi 1100px oleh style shell; fix: hapus batas `body`, naikkan
  ke 1600px + padding fluid; terukur 1441px pada jendela 1521px. (b) footer PDF tertimpa teks
  panjang — ganti `position: fixed; bottom:-16mm` (terbukti naik & menimpa di halaman 3+) dengan
  `<table class="cetak-tabel"><tbody>…</tbody><tfoot>footer</tfoot></table>`; PDF 7 halaman dengan
  komentar panjang: footer berulang di tiap halaman, isi berhenti di atasnya (render PdfCraft).
  Regresi statis ditambahkan ke `tests/check-admin-logic.mjs`.

## DoD Fase 6

1. `OK check`, `OK check-map`, `OK check-admin-logic` hijau (WSL + Windows bila tersedia).
2. `/admin` menampilkan 3 tab; Ringkasan/Per Tugas/Per Partisipan berfungsi dengan data demo;
   filter + sort bekerja; 0 error konsol.
3. Export PDF: pilih `semua` dan pilih subset (mis. `P1`+`T1`) menghasilkan dokumen cetak berbeda;
   `#cetakLaporan` hanya memuat partisipan/tugas terpilih; `page.pdf({printBackground:true})`
   menghasilkan buffer diawali `%PDF` (> 20KB); DOM cetak + screenshot print-media membuktikan
   watermark logo, footer `with ♥ Dhiar Harianto`, link GitHub, dan disclaimer DRAFT; footer
   berulang tiap halaman **tanpa menimpa isi** (diuji dengan teks panjang 7 halaman).
4. Sesi `BEBAS` tampil sebagai blok terpisah, tidak masuk success rate, tidak hilang.
5. `/api/report` di mode publik: 401 tanpa token penguji, 200 dengan token; token peserta 401.
6. Teks partisipan berbahaya (`<img onerror>`) dirender sebagai teks (tanpa eksekusi).
7. Rekaman lama (tanpa `mode_sesi`/`input`/`jalur_cocok`) dirender tanpa crash.
8. README, `docs/PANDUAN-SESI.md`, `.ai/DESIGN.md`, `.ai/APP-FLOW.md`, `.ai/TRD.md`,
   `.ai/STATUS.md`, dan screenshot admin diperbarui; tidak ada klaim usang.
9. Diff tidak mengubah `tools/tunnel.mjs`, mekanisme token, `scripts/allow-port.ps1`, atau
   perilaku `/admin.csv`.

# FASE 7 — Heatmap klik per tugas (MVP: dashboard admin) (2026-12-15)

**Goal:** Merekam **setiap klik** peserta per tugas dan menampilkannya sebagai **gambar heatmap per
(tugas × frame)** di dashboard `/admin` (tab **Per Tugas** + tampilan cetak), agregat lintas
partisipan.

**Architecture:** Klien peserta (`public/app.js`) mencatat tiap klik ke `session.tugas[].klik[]`
(koordinat frame-space). Helper murni `heatmapPerTugas()` di `public/logic.js` mengubah klik menjadi
titik per frame. Dashboard (`public/admin.js` + `public/admin.css`) menggambar titik di atas PNG
frame pada `<canvas>` (0 dependensi) dan menyematkan PNG hasilnya ke dokumen cetak (`<img>`).
**Server tidak berubah.**

**Tech Stack:** Node ≥ 20 stdlib, ESM vanilla, Canvas 2D, print CSS. Verifikasi: Brave headless via CDP.

**Spec:** [`docs/specs/2026-12-15-heatmap-klik-design.md`](../docs/specs/2026-12-15-heatmap-klik-design.md)
(dokumen ini mengimplementasikan spec itu; baca keduanya).

## Global Constraints (Fase 7)

- Nol dependency npm; hanya `node:*` stdlib di server dan ESM vanilla di klien.
- Node ≥ 20; wajib jalan di WSL **dan** Windows langsung; tak ada path `/mnt/*` di berkas terkirim.
- Semua teks UI berbahasa Indonesia.
- Data partisipan tidak masuk repo (`data/` gitignored). Nilai `jenis: "password"` tak pernah direkam.
- Worker **tidak** menyentuh `.ai/*`, `docs/*`, `README.md`, `assets/readme/*`; planner yang memperbarui.
- Tidak ada `git commit`/`git push` otomatis; worker hanya commit di worktree-nya sendiri bila diminta.
- Teks dari data wajib dirender lewat `textContent`/`createElement` — **dilarang** `innerHTML` data
  mentah (satu-satunya `innerHTML` sah tetap `= LOGO_SVG`); `img.src = canvas.toDataURL(...)`
  diizinkan (bukan innerHTML).
- **Kepemilikan berkas ketat** (anti-tabrakan, ORCHESTRATION §3/§5):
  - **Worker 1** (`feat/heatmap-rekam`, worktree `wt-7-rekam`): `public/app.js`, `public/logic.js`,
    `tests/check-heatmap-logic.mjs` (baru).
  - **Worker 2** (`feat/heatmap-tampil`, worktree `wt-7-tampil`): `public/admin.js`,
    `public/admin.css`, `tests/check-heatmap-admin.mjs` (baru).
  - **Planner**: `.ai/*`, `docs/*`, `README.md`, `assets/readme/*.png`, skrip E2E di `/tmp`.

## Review Focus (Fase 7)

1. **Rekaman lama tanpa `klik`** — sesi/data lama harus merender heatmap kosong, bukan crash.
2. **Titik rusak** (`x`/`y` NaN/Infinity/missing) — dibuang, tak meracuni skala canvas.
3. **Gambar frame gagal dimuat / ukuran ≠ viewBox** — heatmap harus degradasi anggun (tetap menggambar
   titik + angka), tanpa `toDataURL` melempar.
4. **Ledakan volume klik** (khusus freeroam) — cap `KLIK_MAKS=1500`/tugas; ringkasan & CSV tak berubah.
5. **Tipe id** — `frame` numerik vs `id` tugas string; semua perbandingan pakai `String(...)`.

## Kontrak lintas-worker (mengikat)

- **Data klik** (W1): `session.tugas[].klik = [{ frame, x, y, jenis }]`,
  `jenis ∈ "hotspot" | "buntu" | "meleset" | "input"`; `x,y` frame-space; cap `KLIK_MAKS = 1500`;
  `klik_dipotong: true` bila terpotong.
- **Helper** (W1, `public/logic.js`): `heatmapPerTugas(sesi, tugasId)` →
  `[{ frame, jumlah, titik: [{ x, y, jenis }] }]`; urut `frame` menaik; hanya titik finite; `[]` bila
  tak ada. Fungsi murni, tanpa mutasi argumen.
- **Peta** (W2): `state.peta = await (await fetch("/api/prototype")).json()` →
  `{ viewBox: { width, height }, frames: [{ id, image }] }`; URL gambar frame = `/${frame.image}`.
- **Atribut DOM** (dipakai E2E planner): seksi `[data-heatmap]`,
  chip `[data-heatmap-frame="<id>"]`, `canvas[data-heatmap-canvas]`, `[data-heatmap-jumlah]`,
  pratinjau cetak `[data-heatmap-cetak]` (berisi `img`).
- **Gambar** (W2): ukuran canvas = `viewBox.width × viewBox.height`; ramp biru→merah;
  `globalCompositeOperation = "lighter"`; radius inti ≈ `Math.max(24, Math.min(w, h) / 12)`.

## Worker 1 — rekam klik + model (`feat/heatmap-rekam`, `wt-7-rekam`)

### Task 7.1: `heatmapPerTugas` + tes unit

**Files:** Modify `public/logic.js` (append, jangan ubah fungsi lama); Create `tests/check-heatmap-logic.mjs`.

**Interfaces:**
- Consumes: —
- Produces: `heatmapPerTugas(sesi, tugasId)` sesuai Kontrak.

- [x] **Step 1: Tulis tes yang gagal** — `tests/check-heatmap-logic.mjs`:

```js
import assert from "node:assert/strict";
import { heatmapPerTugas } from "../public/logic.js";

const klik = (frame, x, y, jenis = "hotspot") => ({ frame, x, y, jenis });
const S = [
  { kode: "P1", tugas: [{ id: "T1", klik: [klik(3, 10, 20), klik(3, 11, 21, "meleset"), klik(4, 30, 40)] }] },
  { kode: "P2", tugas: [{ id: "T1", klik: [klik(3, 5, 6)] }, { id: "BEBAS", klik: [klik(3, 99, 99)] }] },
  { kode: "P3", tugas: [{ id: "T1" }] }, // rekaman lama: tanpa klik
];
const f = heatmapPerTugas(S, "T1");
assert.deepEqual(f.map((g) => g.frame), [3, 4]);         // urut frame menaik
assert.equal(f[0].jumlah, 3);                             // P1 x2 + P2 x1 di frame 3
assert.equal(f[0].titik.length, 3);
assert.deepEqual(f[0].titik[0], { x: 10, y: 20, jenis: "hotspot" });
assert.equal(f[1].jumlah, 1);                             // frame 4
assert.deepEqual(heatmapPerTugas(S, "BEBAS").map((g) => g.frame), [3]); // BEBAS ikut
assert.deepEqual(heatmapPerTugas(S, "T9"), []);           // tugas tak ada
assert.deepEqual(heatmapPerTugas(undefined, "T1"), []);   // input tak sah
const sebelum = structuredClone(S);
heatmapPerTugas(S, "T1");
assert.deepEqual(S, sebelum);                             // tak termutasi
const bad = [{ kode: "PX", tugas: [{ id: "T1", klik: [klik(3, NaN, 1), klik(3, 2, 3), klik(3, 2, Infinity)] }] }];
assert.equal(heatmapPerTugas(bad, "T1")[0].jumlah, 1);    // titik rusak dibuang
console.log("OK check-heatmap-logic");
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check-heatmap-logic.mjs` (import tak ada / `TypeError`).
- [x] **Step 3: Implementasi** — append ke `public/logic.js`:

```js
export function heatmapPerTugas(sesi, tugasId) {
  const perFrame = new Map();
  for (const s of Array.isArray(sesi) ? sesi : []) {
    const tugas = (s.tugas || []).find((t) => String(t.id) === String(tugasId));
    if (!tugas) continue;
    for (const k of Array.isArray(tugas.klik) ? tugas.klik : []) {
      const x = Number(k?.x), y = Number(k?.y);
      if (k?.frame == null || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (!perFrame.has(k.frame)) perFrame.set(k.frame, []);
      perFrame.get(k.frame).push({ x, y, jenis: k.jenis || "hotspot" });
    }
  }
  return [...perFrame.entries()]
    .map(([frame, titik]) => ({ frame, jumlah: titik.length, titik }))
    .sort((a, b) => Number(a.frame) - Number(b.frame));
}
```

- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check-heatmap-logic.mjs` → `OK check-heatmap-logic`.
- [x] **Step 5: Commit** — `git add public/logic.js tests/check-heatmap-logic.mjs && git commit -m "feat(heatmap): helper heatmapPerTugas + tes"`.

### Task 7.2: rekam klik di klien + guard `restoreSession` + asersi statis

**Files:** Modify `public/app.js`, `public/logic.js`; Test append ke `tests/check-heatmap-logic.mjs`.

**Interfaces:**
- Consumes: pola `active.klik` / `finishTask` / `clickHotspot` / `isiContoh` yang ada.
- Produces: setiap klik terekam; record tugas memuat `klik` + `klik_dipotong`; `restoreSession`
  menjamin `tugas[].klik` array.

- [x] **Step 1: Tulis tes yang gagal** — tambah ke `tests/check-heatmap-logic.mjs`:

```js
import { readFileSync } from "node:fs";
import { restoreSession } from "../public/logic.js";
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
assert.match(app, /function catatKlik/);
assert.match(app, /catatKlik\(/);
assert.match(app, /KLIK_MAKS\s*=\s*1500/);
assert.match(app, /klik_dipotong/);
assert.match(app, /klik:\s*active\.klik/);              // finishTask + selesaiJelajah
const lama = restoreSession(JSON.stringify({ kode: "P1", tugas: [{ id: "T1" }] }));
assert.deepEqual(lama.tugas[0].klik, []);               // guard: klik dibuat array
console.log("OK check-heatmap-logic");
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check-heatmap-logic.mjs`.
- [x] **Step 3: Implementasi** —
  - `public/logic.js` — di `restoreSession`, setelah `if (!Array.isArray(session.tugas)) session.tugas = [];`
    tambah: `for (const t of session.tugas) if (t && !Array.isArray(t.klik)) t.klik = [];`
  - `public/app.js`:
    - Konstanta modul: `const KLIK_MAKS = 1500;`
    - Fungsi baru:
      ```js
      function catatKlik(frame, point, jenis) {
        const active = activeTask();
        if (!active || !Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return;
        if (!Array.isArray(active.klik)) active.klik = [];
        if (active.klik.length >= KLIK_MAKS) { active.klik_dipotong = true; return; }
        active.klik.push({ frame: frame?.id ?? session.ui.frameId, x: point.x, y: point.y, jenis });
      }
      ```
    - `startTask`: tambah `klik: []` pada kedua objek `session.ui.tugasAktif = { … }` (cabang freeroam
      dan cabang tugas biasa).
    - `finishTask` dan `selesaiJelajah`: tambah `klik: active.klik || [],` dan
      `klik_dipotong: Boolean(active.klik_dipotong),` ke objek `record`.
    - `clickHotspot`: setelah `const distance = …` di cabang `index < 0`, tambah
      `catatKlik(frame, point, "meleset");`; di cabang `hotspot.target == null` tambah
      `catatKlik(frame, point, "buntu");`; sebelum `active.jumlah_langkah++` tambah
      `catatKlik(frame, point, "hotspot");`.
    - `isiContoh(hotspot)`: di akhir, tambah
      `catatKlik(frameById(session.ui.frameId), { x: hotspot.x + hotspot.w / 2, y: hotspot.y + hotspot.h / 2 }, "input");`
      (tak direkam bila bukan saat tugas aktif — `catatKlik` sudah menolak bila `activeTask()` kosong).
- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check-heatmap-logic.mjs` → `OK check-heatmap-logic`.
  Pastikan `node --check public/app.js` dan `node --check public/logic.js` exit 0.
- [x] **Step 5: Commit** — `git add public/app.js public/logic.js tests/check-heatmap-logic.mjs && git commit -m "feat(heatmap): rekam semua klik per tugas + guard restoreSession"`.

### Task 7.3: verifikasi worktree 1

- [x] **Step 1:** `node tests/check-heatmap-logic.mjs` → `OK check-heatmap-logic`.
- [x] **Step 2:** `node tests/check.mjs` → `OK check` (regresi: `appSource`/`logicSource` lama tetap lulus).
- [x] **Step 3:** `node --check public/app.js` dan `node --check public/logic.js` → exit 0.
- [x] **Step 4:** Tulis hasil di blok **Worker 1 (Fase 7)** `.ai/STATUS.md` (worker hanya bloknya).
  Commit bila ada perubahan status.

## Worker 2 — render heatmap di dashboard (`feat/heatmap-tampil`, `wt-7-tampil`)

Catatan: `heatmapPerTugas` belum ada di worktree ini sampai Worker 1 digabung. Tes Worker 2 hanya
memeriksa **sumber statis** (`node --check` tak meresolusi import); perilaku nyata diuji planner saat E2E.

### Task 7.4: CSS heatmap + asersi statis

**Files:** Create `tests/check-heatmap-admin.mjs`; Modify `public/admin.css` (append).

**Interfaces:**
- Produces: kelas `.heatmap*`; tes statis.

- [x] **Step 1: Tulis tes yang gagal** — `tests/check-heatmap-admin.mjs`:

```js
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../public/admin.css", import.meta.url), "utf8");
assert.match(css, /\.heatmap/);
assert.match(css, /\.heatmap-canvas/);
assert.match(css, /@media print/);
console.log("OK check-heatmap-admin");
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check-heatmap-admin.mjs`.
- [x] **Step 3: Implementasi** — append ke `public/admin.css`: `.heatmap` (blok seksi),
  `.heatmap-chip`/`.heatmap-chip.aktif` (tombol pemilih frame), `.heatmap-canvas`
  (`max-width: 100%; height: auto; image-rendering: auto; border: 1px solid …;`),
  `.heatmap-jumlah` (teks angka), `.heatmap-cetak` (gambar pada dokumen cetak).
  Pastikan `@media print` tetap ada dan `.heatmap-cetak` tak tersembunyi saat cetak.
- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check-heatmap-admin.mjs`.
- [x] **Step 5: Commit** — `git add public/admin.css tests/check-heatmap-admin.mjs && git commit -m "feat(heatmap): CSS seksi heatmap dashboard + cetak"`.

### Task 7.5: `admin.js` — muat peta + seksi heatmap pada tab Per Tugas (canvas)

**Files:** Modify `public/admin.js`; Test append ke `tests/check-heatmap-admin.mjs`.

**Interfaces:**
- Consumes: `heatmapPerTugas` (Kontrak), `state.data.records`, `state.seleksi.kode`,
  `sesiTerakhirPerKode`/`pilihSesi` yang sudah ada.
- Produces: `state.peta`; seksi `[data-heatmap]` dengan chip + `canvas[data-heatmap-canvas]`.

- [x] **Step 1: Tulis tes yang gagal** — tambah ke `tests/check-heatmap-admin.mjs`:

```js
const js = readFileSync(new URL("../public/admin.js", import.meta.url), "utf8");
assert.match(js, /fetch\(\s*["'`]\/api\/prototype/);
assert.match(js, /heatmapPerTugas/);
assert.match(js, /createElement\(\s*["']canvas["']\s*\)/);
assert.match(js, /getContext\(\s*["']2d["']\s*\)/);
assert.match(js, /toDataURL\(\s*["']image\/png["']\s*\)/);
assert.match(js, /data-heatmap-frame/);
assert.match(js, /data-heatmap-canvas/);
const innerHtml = [...js.matchAll(/\.innerHTML\s*=\s*([^;\n]+)/g)].map((m) => m[1].trim());
assert.ok(innerHtml.every((v) => v === "LOGO_SVG"), "satu-satunya innerHTML sah: = LOGO_SVG");
console.log("OK check-heatmap-admin");
```

- [x] **Step 2: Jalankan, pastikan gagal** — `node tests/check-heatmap-admin.mjs`.
- [x] **Step 3: Implementasi** — di `public/admin.js`:
  - Impor `heatmapPerTugas` dari `./logic.js`.
  - `state.peta = null`; di `muat()`, setelah `state.data = await response.json();` tambah
    `try { state.peta = await (await fetch("/api/prototype", { cache: "no-store" })).json(); } catch { state.peta = null; }`.
  - Fungsi `gambarHeatmap(canvas, urlFrame, titik, viewBox)`: `ctx = canvas.getContext("2d")`;
    muat `new Image()` → `img.src = urlFrame`; `onload` → gambar PNG penuh
    (`ctx.drawImage(img, 0, 0, viewBox.width, viewBox.height)`), lalu tiap titik
    (`globalCompositeOperation = "lighter"`) radial gradient (ramp biru→merah), radius inti per
    Kontrak; `onerror` → isi latar gelap lalu tetap gambar titik (degradasi anggun, Review Focus #3).
  - Fungsi `seksiHeatmap(item)` → `<section class="heatmap" data-heatmap>`: hitung
    `sesi = pilihSesi(sesiTerakhirPerKode(state.data.records), { partisipan: [...state.seleksi.kode] })`,
    `frameList = heatmapPerTugas(sesi, item.id)`; bila kosong → teks "Belum ada klik terekam."
    Chip per `frameList` (`data-heatmap-frame="<frame>"`, kelas `aktif` untuk pilihan), `canvas`
    (`data-heatmap-canvas`), dan `[data-heatmap-jumlah]` berisi `n` titik **sebagai teks** (aksesibilitas).
    Klik chip → `state.heatmapFrame = frame` lalu `renderAktif()`.
    Frame terpilih = `state.heatmapFrame` bila ada di `frameList`, else frame dengan `jumlah` terbesar.
  - Panggil `konten.append(seksiHeatmap(item));` di `renderPerTugas` (setelah kartu angka).
  - Frame terpilih tunggal untuk seluruh panel: `state.heatmapFrame`.
- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check-heatmap-admin.mjs` + `node --check public/admin.js`.
- [x] **Step 5: Commit** — `git add public/admin.js tests/check-heatmap-admin.mjs && git commit -m "feat(heatmap): seksi heatmap canvas di tab Per Tugas"`.

### Task 7.6: `admin.js` — heatmap di dokumen cetak

**Files:** Modify `public/admin.js`; Test append ke `tests/check-heatmap-admin.mjs`.

**Interfaces:**
- Consumes: `heatmapPerTugas`, `state.data.records`, `state.seleksi`.
- Produces: `[data-heatmap-cetak]` berisi `<img>` (dataURL) pada fragmen cetak.

- [x] **Step 1: Tulis tes yang gagal** — tambah:

```js
assert.match(js, /data-heatmap-cetak/);
```

- [x] **Step 2: Jalankan, pastikan gagal**.
- [x] **Step 3: Implementasi** — di `bangunDokumen`, setelah fragmen `frag` selesai (sebelum `<tfoot>`),
  tambah seksi "Heatmap klik": untuk tiap `tugas` terpilih (`state.seleksi.tugas`), untuk tiap frame
  dari `heatmapPerTugas(sesi-terpilih, tugas.id)` → buat `canvas` offscreen, `gambarHeatmap(...)`,
  lalu `img.src = canvas.toDataURL("image/png")` di dalam wadah `[data-heatmap-cetak]` (dengan
  caption frame + `n` titik sebagai teks). **Judul: "Heatmap klik (pratinjau)"** dan catatan
  *"Penyematan ke PDF final menyusul."* Bila `state.peta` null → lewati seksi (tanpa crash).
- [x] **Step 4: Jalankan, pastikan lulus** — `node tests/check-heatmap-admin.mjs` + `node --check public/admin.js`.
- [x] **Step 5: Commit** — `git add public/admin.js tests/check-heatmap-admin.mjs && git commit -m "feat(heatmap): pratinjau heatmap di dokumen cetak"`.

### Task 7.7: verifikasi worktree 2

- [x] **Step 1:** `node tests/check-heatmap-admin.mjs` → `OK check-heatmap-admin`.
- [x] **Step 2:** `node --check public/admin.js` → exit 0.
- [x] **Step 3:** Tulis hasil di blok **Worker 2 (Fase 7)** `.ai/STATUS.md`.

## Planner — integrasi, E2E, dokumen

- [x] Merge worktree 1 (`feat/heatmap-rekam`) lalu worktree 2 (`feat/heatmap-tampil`) ke `master` lokal
  (setelah worker melapor + planner review diff).
- [x] `node tests/check.mjs`, `node tests/check-map.mjs`, `node tests/check-admin-logic.mjs`,
  `node tests/check-heatmap-logic.mjs`, `node tests/check-heatmap-admin.mjs` → semua OK.
- [x] `node server.mjs --demo` + Brave headless (CDP): E2E 3 mode —
  - `expert`/`pemula`: selesaikan ≥1 tugas dengan beberapa klik (termasuk satu klik meleset) →
    tab **Per Tugas** menampilkan seksi heatmap dengan `n>0`; chip frame mengganti gambar; angka
    `[data-heatmap-jumlah]` cocok.
  - `freeroam`: klik beberapa kali → baris `BEBAS` ikut punya heatmap.
  - **Cetak:** `page.emulateMedia({ media: "print" })` → `[data-heatmap-cetak]` memuat `<img>` dengan
    `src` diawali `data:image/png`; `page.pdf({ format: "A4", printBackground: true })` → buffer
    diawali `%PDF`; dashboard tersembunyi.
  - 0 error konsol. Verifikasi juga **data lama tanpa `klik`** (tanpa crash) dan **titik rusak**.
- [x] Regenerasi `assets/readme/04-admin.png` (tampilkan seksi heatmap).
- [x] Perbarui `README.md` (bagian dashboard: heatmap klik per tugas) + `docs/PANDUAN-SESI.md`
  (cara membaca heatmap; catatan MVP: PDF menyusul) + `.ai/DESIGN.md`/`.ai/APP-FLOW.md` bila perlu
  + `.ai/STATUS.md` (Fase 7) + `.ai/IMPLEMENTATION-PLAN.md` (centang task).
- [x] Hapus worktree + branch worker setelah verifikasi.
- [x] **Jangan** commit/push remote tanpa instruksi pengguna (dipatuhi: tanpa push).

## DoD Fase 7

1. `OK check`, `OK check-map`, `OK check-admin-logic`, `OK check-heatmap-logic`,
   `OK check-heatmap-admin` hijau (WSL + Windows bila tersedia).
2. Setiap klik terekam per tugas (`hotspot`/`buntu`/`meleset`/`input`); cap 1500 + `klik_dipotong`
   bila melimpah; freeroam ikut terekam.
3. Tab **Per Tugas** `/admin` menampilkan heatmap per frame (chip + canvas + angka `n`), agregat
   lintas partisipan mengikuti seleksi; 0 error konsol.
4. Tampilan cetak memuat `[data-heatmap-cetak]` berisi `<img>` dataURL; `page.pdf` menghasilkan
   `%PDF` dengan dashboard tersembunyi. (Penyematan PDF final **ditunda** — dicatat, tak dikerjakan.)
5. Data lama tanpa `klik` dan titik rusak (NaN/Infinity) tak membuat crash; gambar frame gagal dimuat
   → degradasi anggun.
6. Semua teks data dirender via `textContent`; tak ada `innerHTML` data mentah.
7. Diff tidak mengubah `server.mjs`, `tools/*`, mekanisme token, atau perilaku `/admin.csv`.
8. README, `docs/PANDUAN-SESI.md`, `.ai/STATUS.md`, dan screenshot admin diperbarui; tidak ada klaim usang.

### STATUS EKSEKUSI — Fast MVP (Planner, 2026-12-15)

Arahan pemilik: demo cepat — hanya jalur "heatmap tampil di `/admin`" dieksekusi sekarang; sisanya
dicatat untuk dilanjutkan. Dikerjakan **native oleh Planner** (tanpa worktree/worker), tanpa commit.

**Selesai (MVP):**
- [x] 7.1 `heatmapPerTugas(sesi, tugasId)` di `public/logic.js` + `tests/check-heatmap-logic.mjs`.
- [x] 7.2 rekam klik di `public/app.js` (`catatKlik`, `KLIK_MAKS=1500`, `klik_dipotong`) + guard
  `restoreSession` (rekaman lama tetap valid).
- [x] 7.4/7.5 `public/admin.js`/`admin.css`: `fetch /api/prototype` (`state.peta`), seksi
  `[data-heatmap]` di tab **Per Tugas** (chip `[data-heatmap-frame]` + `canvas[data-heatmap-canvas]`
  + `[data-heatmap-jumlah]` berisi `n` dan rincian jenis), agregasi ikut seleksi partisipan.
- [x] Verifikasi: `OK check`, `OK check-map`, `OK check-admin-logic`, `OK check-heatmap-logic`;
  Brave headless (CDP) smoke `--demo`: klik terekam (meleset + hotspot), heatmap tampil (2 chip,
  5/3 klik, kanvas PNG ~75 KB), ganti frame berfungsi, 0 error konsol.

**Ditunda (catat, lanjut nanti):**
- [x] **7.6 heatmap di dokumen cetak/PDF** + watermark/footer/pagination. Kritik W2: render cetak
  butuh **preload gambar** (async `img.onload` vs `bangunDokumen` sinkron) + cache dataURL; tanpa itu
  kanvas kosong. Tambah sprite radial + cache demi performa.
- [x] A11y lanjutan: `aria-pressed` pada chip, `alt` deskriptif per frame; rekam klik tombol overlay-close.
- [x] E2E 3 mode penuh, regenerasi `assets/readme/04-admin.png`, README/PANDUAN-SESI.
- [ ] (Opsional, belum dikerjakan) heatmap per partisipan di tab Per Partisipan.

**Catatan:** seleksi partisipan kosong → heatmap menampilkan pesan "Pilih minimal satu", bukan
"semua" (cegah bocor data); sengaja berbeda dari `pilihSesi([])`=semua.

## FASE 8 — SUS + First-click + Rage-click + tuntas Fase 7 (2026-12-19)

Pilihan pemilik: sisa Fase 7 (cetak heatmap, a11y, overlay-close, E2E, dokumen) + fitur baru
**#1 SUS otomatis, #2 first-click, #3 rage-click**. Eksekusi: Planner + 2 worker terisolasi.
Prasyarat: MVP heatmap Fase 7 sudah di-commit lokal di `master` (tanpa push).

### Kontrak data (Worker 1)

- `catatKlik(frame, point, jenis, target = null)` di `public/app.js` menambah field:
  - `t`: `Date.now() - active.mulai_tugas` (ms, integer ≥ 0, relatif awal tugas).
  - `target`: id frame tujuan hotspot untuk `jenis === "hotspot"`, selain itu `null`.
- `clickHotspot` memanggil `catatKlik(frame, point, "hotspot", hotspot.target)`.
- `#overlayClose` merekam `catatKlik(frameById(session.ui.frameId), point, "tutup-overlay")` dengan
  `point` = pusat tombol `#overlayClose` lewat `toFrameSpace($("#stage").getBoundingClientRect(), r.left + r.width/2, r.top + r.height/2, map.viewBox)`.
- Rekaman lama tanpa `t`/`target`/`klik` wajib tetap aman (fungsi metrik melewati field yang hilang).

### Kontrak logika (Worker 1, `public/logic.js`)

- `export const RAGE_MIN = 3, RAGE_JEDA_MS = 1000, RAGE_JARAK = 40;` (jarak satuan frame/viewBox).
- `export function targetDiharapkan(peta, tugas)` → `jalurTerpendek(peta, tugas?.start, tugas?.goal)?.[1] ?? null`.
- `export function firstClickPerTugas(sesi, tugasId, targetDiharapkan = null)` (agregat array sesi) →
  `{ total, benar, salah, rate, rataDetik }`:
  - per sesi: klik valid pertama (`x`,`y` finite) pada tugas (`String(id)` cocok); sesi tanpa klik tidak dihitung.
  - `benar` = `jenis === "hotspot"` DAN (`targetDiharapkan == null` ATAU `target == null` (rekaman lama)
    ATAU `String(target) === String(targetDiharapkan)`).
  - `waktuDetik` = `t` finite ≥ 0 ? `Math.round(t/100)/10` : null; `rataDetik` = rata-rata 1 desimal atau null.
  - `rate` = `total ? round(benar/total*100) : null`.
- `export function rageClickPerTugas(sesi, tugasId)` (agregat array sesi) → `{ total, klaster }`;
  `klaster` = `[{ frame, mulai, jumlah }]`.
  - hanya klik dengan `t`,`x`,`y` finite; kelompokkan per frame, urut rekaman.
  - klaster = klik beruntun yang `t - t_awal <= RAGE_JEDA_MS` DAN `hypot(x-x_awal, y-y_awal) <= RAGE_JARAK`;
    bila ukuran ≥ `RAGE_MIN` → hitung 1 klaster lalu lompati seluruh klaster; bila tidak → geser awal 1 klik.
- `export function skorSus(jawaban, items)` → angka 0–100 (1 desimal) atau `null`.
  - syarat: `items.length === 10`, semua `item.kode` di `jawaban` integer 1..5.
  - item indeks genap (1,3,5,7,9) positif: `nilai - 1`; indeks ganjil (2,4,6,8,10) negatif: `5 - nilai`;
    jumlah × 2.5, bulatkan 1 desimal.
- `export function gradeSus(skor)` → `{ grade, label }` atau null bila bukan angka finite:
  A ≥ 80.3 "Sangat baik"; B ≥ 68 "Baik"; C ≥ 51 "Cukup"; D ≥ 38 "Kurang"; selain itu F "Buruk".
- `export function ringkasSus(sesi, items, jenis = "")` → `{ aktif, skor, grade, label, jumlah, perPartisipan }`:
  - `aktif = String(jenis).toLowerCase() === "sus"` dan `items.length === 10`; bila tidak →
    `{ aktif: false, skor: null, grade: null, label: null, jumlah: 0, perPartisipan: [] }`.
  - `perPartisipan` = `[{ kode, skor }]` untuk sesi yang jawabannya lengkap; `jumlah` = panjangnya;
    `skor` = rata-rata dibulatkan 1 desimal atau null; `grade`/`label` dari `gradeSus(skor)`.

### Task 8.1 (Worker 1) — rekam `t`, `target`, `tutup-overlay`

**Files:** Modify `public/app.js`.
- [x] Tambah `t` dan `target` di `catatKlik`; teruskan `hotspot.target` dari `clickHotspot`.
- [x] Rekam `tutup-overlay` di handler `#overlayClose` (pusat tombol via `toFrameSpace`).
- [x] `node --check public/app.js`; jalankan suite yang ada → tetap hijau.

### Task 8.2 (Worker 1) — fungsi murni metrik klik + SUS

**Files:** Modify `public/logic.js`; Add `tests/check-fase8-logic.mjs`.
- [x] Tulis tes gagal dulu untuk semua kontrak logika di atas (kasus: SUS 100/0/setengah, jawaban
  hilang/range salah, grade batas; first-click benar/salah/rekaman lama tanpa target/waktu;
  `targetDiharapkan`; rage 3 cepat = 1, 2 = 0, jeda >1000ms = 0, jarak >40 = 0, 4 klik = 1 klaster).
- [x] Implementasi di `public/logic.js`.
- [x] Tambah asersi statis `public/app.js`: `t:\s*Date\.now\(\)\s*-\s*active\.mulai_tugas`,
  `hotspot\.target`, `tutup-overlay`, `overlayClose`.
- [x] `node tests/check-fase8-logic.mjs` → OK; `node --check public/logic.js`.

### Task 8.3 (Worker 1) — template & config SUS

**Files:** Add `templates/kuisioner-sus.json`; Modify `demo/config.json`.
- [x] Template `jenis: "sus"`, skala 1–5, instruksi, 10 item `SUS1..SUS10` (ganjil positif, genap negatif,
  pernyataan SUS baku berbahasa Indonesia).
- [x] `demo/config.json`: ganti `kuesioner` ke `jenis: "sus"` + 10 item yang sama.
- [x] **Jangan** ubah `templates/kuisioner.json` (tetap `baku-7`, diuji `check-map.mjs`).
- [x] Tes: `demo/config.json` jenis `sus` + 10 item; template ada + 10 item.
- [x] Jalankan `node tests/check.mjs`, `check-map.mjs`, `check-admin-logic.mjs`, `check-heatmap-logic.mjs`,
  `check-fase8-logic.mjs` → semua OK.
- [x] Tulis blok **Worker 1 (Fase 8)** di `.ai/STATUS.md` (worktree sendiri; Planner merge).

### Task 8.4 (Worker 2) — admin: metrik klik + SUS

**Files:** Modify `public/admin.js`, `public/admin.css`; Add `tests/check-fase8-admin.mjs`.
- [x] Impor `firstClickPerTugas, rageClickPerTugas, ringkasSus, targetDiharapkan` dari `./logic.js`.
- [x] `state.config = null`; di `muat()` ambil `/api/config` (try/catch → null) bersama `/api/prototype`.
- [x] Helper `sesiTerpilih()` = `pilihSesi(sesiTerakhirPerKode(state.data?.records || []), { partisipan: [...state.seleksi.kode] })`;
  `sesiLaporan()` = `pilihSesi(sesiTerakhirPerKode(pilihSesi(state.data?.records || [], { partisipan: [...state.seleksi.kode] })), { tugas: [...state.seleksi.tugas] })`.
- [x] Tab **Per Tugas**: setelah `seksiHeatmap(item)` tambah baris metrik (textContent via `el`):
  `[data-metrik-first="<id>"]` → `First-click benar 80% (4/5) · rata 2.3 dtk` (atau
  `First-click: belum ada klik terekam.` / `Pilih minimal satu partisipan.` bila seleksi kosong);
  `[data-metrik-rage="<id>"]` → `Rage-click 2×`. Pakai `targetDiharapkan(state.peta, item)`.
- [x] Tab **Ringkasan**: `const sus = ringkasSus(sesi(), state.data?.kuesioner || [], state.config?.kuesioner?.jenis)`.
  Bila `sus.aktif` → kartu/section `[data-sus]`: `[data-sus-skor]` berisi
  `78.5 / 100 · Grade B (Baik)` (atau `Belum ada jawaban lengkap.`) + tabel per partisipan.
  Bila tidak aktif → `<p class="muted" data-sus-nonaktif>` "Skor SUS belum aktif (kuesioner bukan jenis sus)."
- [x] **7.6 Heatmap cetak**:
  - `gambarHeatmap` jadi async + cache gambar `muatGambar(url)` (Map url → Promise<Image|null>) dan
    sprite gradien radial 128×128 (canvas offscreen, sekali buat) yang digambar per titik dengan
    `globalCompositeOperation = "lighter"`; `onerror` → latar gelap + titik tetap.
  - `siapkanHeatmapCetak()` async: hitung `sesiLaporan()`, untuk tiap tugas terpilih × frame dari
    `heatmapPerTugas`, render canvas offscreen ukuran `viewBox`, `toDataURL("image/png")`, simpan di
    `state.heatmapCetak` (Map `${tugasId}::${frame}` → `{ dataUrl, jumlah, rinci }`) + tanda tangan
    cache (kode+tugas+jumlah record). Bila `state.peta` null → cache kosong. Panggil di `muat()`,
    `pilihanBerubah()` (`.then(() => perbaruiDokumen())`), dan **await** di `cetakSekarang()` sebelum
    `perbaruiDokumen()`.
  - `bangunDokumen` (tetap sinkron) menambah section `[data-heatmap-cetak]` berjudul
    "Heatmap klik (pratinjau)" + catatan "Penyematan ke PDF final menyusul." berisi `<figure>` per
    (tugas, frame): `<img src=dataURL alt="Heatmap klik <tugas> frame <frame> — <n> klik">` +
    `<figcaption>`. Lewati section bila cache kosong.
- [x] **Cetak SUS + metrik klik**: di `bangunDokumen` tambah `[data-sus-cetak]` (bila SUS aktif: skor,
  grade, label, tabel Kode/Skor) dan `[data-metrik-cetak]` tabel "Metrik klik per tugas" (Tugas,
  First-click benar, Rata waktu klik pertama, Rage-click) memakai `sesiLaporan()`.
- [x] **A11y**: chip `aria-pressed: String(aktif)`; canvas `role: "img"`, `aria-label` deskriptif
  (`Heatmap klik frame <id> — <n> klik`).
- [x] Tes `tests/check-fase8-admin.mjs` **statis saja** (jangan impor fungsi logic baru — worktree 2
  belum punya merge Worker 1): asersi regex untuk impor 4 fungsi, `data-metrik-first`,
  `data-metrik-rage`, `data-sus-skor`, `data-sus-nonaktif`, `data-sus-cetak`, `data-metrik-cetak`,
  `data-heatmap-cetak`, `aria-pressed`, `aria-label`, `siapkanHeatmapCetak`, `/api/config`,
  `toDataURL("image/png")`; larangan `innerHTML`/`outerHTML`/`eval` sama seperti `check-admin-logic.mjs`;
  `node --check public/admin.js`.
- [x] `node tests/check-fase8-admin.mjs` → OK. Tulis blok **Worker 2 (Fase 8)** di `.ai/STATUS.md`.

### Task 8.5 (Planner) — integrasi, E2E, dokumen

- [x] Review diff kedua worker; merge `feat/fase8-data` lalu `feat/fase8-admin` ke `master` lokal.
- [x] `node tests/check.mjs`, `check-map.mjs`, `check-admin-logic.mjs`, `check-heatmap-logic.mjs`,
  `check-fase8-logic.mjs`, `check-fase8-admin.mjs` → semua OK; `node --check` app/logic/admin.
- [x] E2E Brave headless (CDP, `node server.mjs --demo --port <port>`):
  - expert/pemula: klik meleset + hotspot + 3 klik cepat berdekatan → sesi tersimpan dengan
    `tugas[].klik[].t` & `target`; tab Per Tugas menampilkan heatmap, `[data-metrik-first]` rate benar,
    `[data-metrik-rage]` ≥ 1×; chip frame ganti gambar; `aria-pressed` berubah.
  - freeroam: klik terekam, heatmap `BEBAS` tampil.
  - SUS: isi 10 item → tab Ringkasan `[data-sus-skor]` terisi; data `baku-7` → `[data-sus-nonaktif]`.
  - Cetak: `emulateMedia({ media: "print" })` → `[data-heatmap-cetak] img[src^="data:image/png"]`,
    `[data-sus-cetak]`, `[data-metrik-cetak]`; `page.pdf({ format: "A4", printBackground: true })`
    → `%PDF`; dashboard tersembunyi; 0 error konsol.
  - Data lama tanpa `t`/`target`/`klik` + titik rusak (NaN/Infinity) → tanpa crash.
- [x] Regenerasi `assets/readme/04-admin.png`; perbarui `README.md`, `docs/PANDUAN-SESI.md`,
  `.ai/DESIGN.md`/`.ai/APP-FLOW.md` bila perlu, `.ai/STATUS.md`, centang plan ini.
- [x] Hapus worktree + branch worker setelah verifikasi. **Jangan** push/commit remote tanpa instruksi.

## DoD Fase 8

1. Semua suite hijau: `check`, `check-map`, `check-admin-logic`, `check-heatmap-logic`,
   `check-fase8-logic`, `check-fase8-admin`.
2. Klik baru merekam `t` (ms relatif) + `target` (hotspot) + `tutup-overlay`; data lama tanpa field
   baru tidak membuat crash; cap 1500 tetap berlaku.
3. Tab Per Tugas menampilkan first-click (rate, benar/total, rata waktu) + rage-click mengikuti
   seleksi partisipan; Ringkasan menampilkan skor SUS + grade bila `kuesioner.jenis === "sus"` dan
   pesan nonaktif untuk `baku-7`.
4. Cetak/PDF memuat heatmap (dataURL via preload + cache + sprite gradien), skor SUS, dan tabel
   metrik klik; `page.pdf` menghasilkan `%PDF`; 0 error konsol; a11y (`aria-pressed`, `role=img` +
   `aria-label`, `alt` gambar cetak).
5. `templates/kuisioner-sus.json` + `demo/config.json` SUS; `templates/kuisioner.json` (baku-7) utuh.
6. Tidak ada `innerHTML` data mentah; `server.mjs`/`tools/*` tidak diubah.
7. README, PANDUAN-SESI, screenshot admin, `.ai/STATUS.md`, plan diperbarui; tanpa klaim usang.


### STATUS EKSEKUSI — Fase 8 (Planner, 2026-12-19)

- [x] **8.1–8.3 Worker 1** (`feat/fase8-data`, commit `c41e02e`): `catatKlik` merekam `t` (ms relatif)
  + `target`; `#overlayClose` → `tutup-overlay`; di `public/logic.js`:
  `targetDiharapkan`, `firstClickPerTugas`, `rageClickPerTugas` (klaster per partisipan — perbaikan
  Planner: tak digabung lintas sesi), `skorSus`, `gradeSus`, `ringkasSus` (`grade` string + `label`);
  `templates/kuisioner-sus.json` + `demo/config.json` jenis `sus` 10 item; `tests/check-fase8-logic.mjs`.
- [x] **8.4 Worker 2** (`feat/fase8-admin`, commit `a01df5d`): `state.config` via `/api/config`;
  `seksiMetrikKlik` (`[data-metrik-first]`, `[data-metrik-rage]`); kartu SUS Ringkasan
  (`[data-sus-skor]` / `[data-sus-nonaktif]`); `gambarHeatmap` async + cache `muatGambar` + sprite
  128×128 + `siapkanHeatmapCetak()` + `await` di `cetakSekarang()`; cetak `[data-heatmap-cetak]`
  (img dataURL + alt + figcaption), `[data-sus-cetak]`, `[data-metrik-cetak]`; a11y chip
  `aria-pressed`, canvas `role="img"` + `aria-label`; `tests/check-fase8-admin.mjs`.
- [x] **Merge** Planner: `feat/fase8-data` → `feat/fase8-admin` ke `master` lokal (tanpa push);
  konflik `.ai/STATUS.md` digabung manual.
- [x] **Suite:** `OK check`, `OK check-map`, `OK check-admin-logic`, `OK check-heatmap-logic`,
  `OK check-fase8-logic`, `OK check-fase8-admin`; `node --check` app/logic/admin exit 0.
- [x] **E2E Brave headless** (CDP 9339, `node server.mjs --demo --port 8091`, data seed dikosongkan
  lalu dipulihkan): P1 expert 3 klik cepat meleset (`t` 68/153/239 ms) + hotspot `target` →
  `T1` 4 klik; P2 freeroam 3 klik `BEBAS`; `/api/report` memuat `t`/`target`; Ringkasan
  `75 / 100 · Grade B (Baik)`; Per Tugas `First-click benar 0% (0/1) · rata 0.1 dtk`,
  `Rage-click 1×`; heatmap 4 klik (3 meleset · 1 hotspot) + `aria-pressed`/`role=img`; cetak:
  `[data-heatmap-cetak] img[src^="data:image/png"]`, `[data-sus-cetak]`, `[data-metrik-cetak]`,
  dashboard tersembunyi; `page.pdf` 115.776 byte diawali `%PDF`; 0 error konsol.
- [x] **7.6 + a11y + overlay-close** tuntas di atas; **dokumen & screenshot:** `README.md`,
  `docs/PANDUAN-SESI.md`, `.ai/DESIGN.md`, `.ai/APP-FLOW.md`, `.ai/STATUS.md`,
  `assets/readme/04-admin.png` (tab Per Tugas: heatmap + metrik klik).
- [x] Worktree `wt-8-data`/`wt-8-admin` + branch dihapus setelah merge; tanpa push remote.

## FASE 9 — Live demo statis Cloudflare Pages (2026-12-19)

- [x] **9.1 Branch + generator + shell** (`demo-live` dari `master`, `32ce840`, `b11f41b`): `scripts/build-demo-site.mjs`, `site-src/`, `site/` commit, `tests/check-demo-site.mjs`.
- [x] **9.2 Shim `/api/*` + localStorage** (`db39b38`, perbaikan `be3ab80` lazy): `site-src/demo-api.js` (`buatDemoFetch`, `buatDemoFetchLazy`, `bacaRecords` filter, `tulisRecords` boolean, POST 507, `gabungSeed` -1), `tests/check-demo-api.mjs`; `/api/report` pakai `computeSummary`.
- [x] **9.3 Banner/seed/reset/print** (`7dc4c1f`, `9cdb909`): `site-src/demo-notice.js/css`, `demo-seed.json` (D1 75 SUS, D2 100 SUS), `tests/check-demo-seed.mjs`.
- [x] **9.4 Fix final review** (`08483d9`): POST/gabungSeed gagal tulis → 507/-1 + pesan; filter record valid; **hapus `_redirects`** (loop 308 `/admin` di CF Pages; `/admin` lewat pretty URL `admin.html`) + docs/plan (`747ef8a`, `/admin` 200 terverifikasi); 9 suite OK + E2E 29 ok 0 error.
- [x] **9.5 Dokumen & verifikasi** (`ae76cd7`): `docs/LIVE-DEMO.md`, README, plan/spec, `.ai/STATUS.md`; re-review scope bersih (3 minor ditunda: gabungSeed seed invalid, plan snippet stale, test assert build-only).
- [x] **Push** `demo-live` → `origin/demo-live` (`dc042a1`); `master` tidak disentuh. Worktree `wt-demo-live` dipegang.
