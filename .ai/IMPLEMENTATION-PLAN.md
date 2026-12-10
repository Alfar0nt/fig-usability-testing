# fig-usability-testing — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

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

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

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

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (Worker 1) atau `superpowers:executing-plans`. Langkah memakai kotak centang (`- [ ]`).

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
