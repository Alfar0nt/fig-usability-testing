# fig-usability-testing — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repo template yang, lewat satu prompt dan bimbingan agen, mengubah prototipe Figma/FigCraft apa pun menjadi sesi usability testing 5 partisipan yang terukur (effectiveness, efficiency, satisfaction) plus ekspor hasil siap disalin ke `Pedoman Evaluasi Usability`.

**Architecture:** Server Node stdlib yang menyajikan prototipe sebagai gambar per-frame + peta hotspot dari `public/prototype-map.json`; aplikasi klien vanilla JS menjalankan wizard 4 langkah dan mencatat klik; `tools/build-map.mjs` mengubah keluaran MCP Figma/FigCraft + `config.json` menjadi peta itu.

**Tech Stack:** Node ≥ 20 stdlib, vanilla HTML/CSS/JS, nol dependency npm. Verifikasi browser: Brave headless via CDP (`LESSONS.md` §10 proyek induk).

**Spec:** [`docs/specs/2026-12-10-fig-usability-testing-design.md`](../../docs/specs/2026-12-10-fig-usability-testing-design.md)

## Global Constraints

- Nol dependency npm. Hanya `node:*` stdlib.
- Node ≥ 20. Wajib jalan **di WSL maupun langsung di Windows**; tidak ada perintah `bash`-only, tidak ada path `/mnt/*` di berkas yang dikirim pengguna.
- Semua teks antarmuka berbahasa Indonesia.
- `viewBox` prototipe tetap `{ "width": 1440, "height": 900 }`.
- `prototype-map.json` beku (spec §10.2). Hanya `tools/build-map.mjs` yang menulisnya.
- Tidak ada `git commit`/`git push` otomatis (`AGENTS.md` §4). Worker **tidak** menyentuh `.ai/*`, `docs/*`, `README.md`.
- Skrip PowerShell wajib ASCII murni (tanpa em dash) — `LESSONS.md` §14.
- Setiap keluaran hasil wajib memuat label `DRAFT` dan peringatan `area-tak-berfungsi` (spec §13).

## File Structure

| Berkas | Tanggung jawab | Pemilik |
|---|---|---|
| `public/logic.js` | fungsi murni: klasifikasi klik, jarak hotspot, ringkasan, CSV | Worker A |
| `public/app.js` | mesin status wizard, pencatatan klik, lock/hotspot/sorot | Worker A |
| `public/index.html`, `public/style.css` | kerangka + tampilan | Worker A |
| `server.mjs` | HTTP, `/api/prototype`, `/api/config`, `/api/summary`, `/admin`, `/admin.csv` | Worker A |
| `tests/check.mjs` | asersi logic + integrasi HTTP + penjaga sintaks ESM | Worker A |
| `tools/build-map.mjs` | adaptor sumber + resolusi nama→id + penulisan peta | Worker B |
| `tools/export-frames.mjs` | verifikasi kelengkapan frame PNG | Worker B |
| `tools/fixture/*.json` | contoh raw figcraft & figma untuk tes | Worker B |
| `demo/*` | 3 frame placeholder + config + peta demo | Worker B |
| `tests/check-map.mjs` | validasi kontrak peta | Worker B |
| `templates/*` | docx kosong, kuisioner baku, tugas contoh | Worker B |
| `scripts/allow-port.ps1` | aturan firewall (ASCII) | Worker B |
| `config.json` | hasil wawancara agen | Planner |
| `AGENTS.md`, `README.md`, `docs/PANDUAN-*.md` | panduan | Planner |
| `.ai/*` | PRD/TRD/APP-FLOW/DESIGN/PLAN/STATUS | Planner |

## Review Focus

Kelas masukan yang spec tidak sebutkan tapi paling mungkin menjatuhkan pemakai — tiap baris punya tesnya di task yang memiliki kodenya:

1. Frame yang tidak cocok `aturanPeran` mana pun → harus tetap dirender dengan `role: "umum"`, tidak boleh crash atau hilang.
2. `config.tugas.items` menunjuk nama frame yang tidak ada → `build-map.mjs` gagal (exit ≠ 0) sambil mencetak nama yang salah, bukan diam-diam menulis peta tanpa tugas.
3. Hotspot bertumpuk → yang **terakhir** di array menang; regresi di sini membisukan navigasi tanpa pesan.
4. Harness dijalankan langsung di Windows sementara `node` menunjuk binari WSL (atau sebaliknya) → server tidak benar-benar *listen*; panduan harus memverifikasi `node -v` di lingkungan yang dipakai.
5. Peta hasil build punya frame tapi **nol hotspot** (MCP tidak mengekspos reaksi) → server menolak memulai sesi uji dan mencetak sebabnya, bukan menyajikan prototipe yang tak bisa diuji.

---

## ## Worker A (`wFUT-A`) — Harness & Ekspor

Worktree: `../wt-fut-A`, branch `worker/A-harness`.

### Task A1: `public/logic.js` generik + perbaikan alat ukur F1–F3

**Files:**
- Create: `public/logic.js`, `tests/check.mjs`
- Test: `tests/check.mjs`

**Interfaces:**
- Consumes: `config.json` (spec §10.1), `prototype-map.json` (spec §10.2).
- Produces (dipakai Task A2/A3):
  - `toFrameSpace(rect, clientX, clientY, viewBox) -> {x, y}`
  - `classifyClick(frame, x, y) -> number` (indeks hotspot, `-1` bila di luar semua)
  - `distanceToHotspot(frame, x, y) -> number` (jarak px ke tepi kotak terdekat, `Infinity` bila frame tanpa hotspot)
  - `kategoriKlik(jarak) -> "target-kekecilan" | "berdekatan" | "area-tak-berfungsi"`
  - `computeSummary(sessions) -> { observation, successRate, efficiency, satisfaction, kategori, narrative, masalahTeratas, distribusiKategori }`
  - `csvCell(value) -> string`, `blankSession(kode)`, `restoreSession(json)`, `nextPercobaan(sessions, kode)`, `TASK_IDS`

- [ ] **Step 1: Tulis tes yang gagal** — `tests/check.mjs`, blok `F1/F2/F3`:

```js
// F1: narasi TIDAK boleh bilang "belum ada tugas 100%" bila ada
const sum = computeSummary([
  { kode: "P1", percobaan: 1, tugas: [{ id: "T1", status: "Berhasil", waktu_detik: 10, jumlah_langkah: 1, kesalahan_hambatan: [] }],
    kuesioner: { S1: 5 }, komentar: "" },
]);
assert.ok(!/belum ada tugas dengan data keberhasilan 100%/i.test(sum.narrative.effectiveness[0]), "F1: narasi salah");
assert.ok(/T1/.test(sum.narrative.effectiveness[0]), "F1: tugas termudah harus disebut");

// F2: jarak + kategori
assert.equal(kategoriKlik(3), "target-kekecilan");
assert.equal(kategoriKlik(20), "berdekatan");
assert.equal(kategoriKlik(200), "area-tak-berfungsi");
const frame = { id: 1, hotspots: [{ name: "a", x: 0, y: 0, w: 10, h: 10, target: 2 }] };
assert.equal(distanceToHotspot(frame, 5, 5), 0);
assert.equal(distanceToHotspot(frame, 13, 5), 3);
assert.equal(Math.round(distanceToHotspot({ id: 1, hotspots: [{ x: 0, y: 0, w: 10, h: 10 }] }, 40, 5)), 30);
assert.equal(distanceToHotspot({ id: 1, hotspots: [] }, 1, 1), Infinity);

// F3: navigasi buntu terpisah, tidak menambah jumlah_kesalahan
const t = { id: "T1", status: "Berhasil", waktu_detik: 5, jumlah_langkah: 1, jumlah_kesalahan: 0,
            kesalahan_hambatan: [{ layar: "x", x: 1, y: 1, kategori_klik: "navigasi-buntu" }] };
const s2 = computeSummary([{ kode: "P1", percobaan: 1, tugas: [t], kuesioner: {}, komentar: "" }]);
assert.equal(s2.observation[0].jumlah_navigasi_buntu, 1);
assert.equal(s2.observation[0].kesalahan, "-");
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → `kategoriKlik is not a function`.
- [ ] **Step 3: Implementasikan** di `public/logic.js`. Perbaikan wajib: F1 memakai `records.length` (bukan `t.total`); `classifyClick` memilih indeks **terbesar** yang cocok (terakhir di array menang). Ambang kategori: ≤6 px `target-kekecilan`, ≤50 px `berdekatan`, sisanya `area-tak-berfungsi`; `jarak Infinity` → `area-tak-berfungsi`.
- [ ] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs` → `OK check`.
- [ ] **Step 5: Tambahkan penjaga sintaks ESM** — `node --check file.js` tidak menangkap galat ESM (`LESSONS.md` §11). Pipa isi tiap `public/*.js` dan `server.mjs` ke `node --input-type=module --check` lewat stdin; galat → exit ≠ 0.
- [ ] **Step 6: Commit** — `git commit -m "feat(logic): peta generik + perbaikan alat ukur F1-F3"`

### Task A2: `server.mjs` generik + mode demo

**Files:** Create `server.mjs`; Modify `tests/check.mjs`
**Interfaces:**
- Consumes: `computeSummary` (A1), `config.json`, `public/prototype-map.json`.
- Produces: `createServer({ resultsPath, prototypeDir, configPath }) -> http.Server`; rute spec §10.3; `GET /api/summary -> data/summary.json` shape = keluaran `computeSummary`.

- [ ] **Step 1: Tulis tes yang gagal** (integrasi HTTP di `tests/check.mjs`): `/api/config` 200 + `aplikasi` dari config; `PROTOTYPE_DIR=demo` membuat `/api/prototype` memuat tugas demo; `/api/summary` menulis `data/summary.json`; dua POST `/api/state` konkuren tidak kehilangan sesi (tempdir, idempoten).
- [ ] **Step 2: Jalankan, pastikan gagal** — `node tests/check.mjs` → 404/ECONNREFUSED.
- [ ] **Step 3: Implementasikan.** `--demo` = `PROTOTYPE_DIR=demo`; direktori prototipe dari `config.server.direktoriPrototipe`. **Tolak memulai** bila peta punya 0 frame atau 0 hotspot: cetak sebab + `exit 1` (Review Focus #5).
- [ ] **Step 4: Jalankan, pastikan lulus** — `node tests/check.mjs`.
- [ ] **Step 5: Commit** — `git commit -m "feat(server): rute generik, /api/config, /api/summary, mode demo"`

### Task A3: Aplikasi klien generik (`index.html`, `app.js`, `style.css`)

**Files:** Create `public/index.html`, `public/app.js`, `public/style.css`; Modify `tests/check.mjs`
**Interfaces:** Consumes `classifyClick`, `distanceToHotspot`, `kategoriKlik`, `TASK_IDS` (A1); `/api/prototype`, `/api/config` (A2).

- [ ] **Step 1: Tulis tes yang gagal** — asersi statis di `tests/check.mjs`: `index.html` memuat `/public/app.js`; **tidak ada** nama aplikasi, jumlah tugas, atau teks pernyataan Likert yang di-hardcode di `public/*` (cari string dari `config.json` contoh → harus 0 hit); `#skenario` tidak punya aturan `display:none` di `style.css`.
- [ ] **Step 2: Jalankan, pastikan gagal.**
- [ ] **Step 3: Implementasikan.** Angkat dari harness induk (`../usability/public/*`) lalu ganti semua teks dari `/api/config`. Wajib dipertahankan: wizard 4 langkah, frame terkunci + diredupkan sampai "Mulai Tugas", auto-fit `k = min(1, w/1440, h/900)`, topbar 2 baris dengan teks soal **selalu terlihat**, chrome ringkas 72 px, `#scaleNotice` bila skala < 0,72, toggle sorot area klik yang tercatat di `bantuan`. Setiap klik meleset menulis `jarak_hotspot_px` + `kategori_klik`; klik ke hotspot `target: null` menulis `navigasi-buntu` dan menaikkan `jumlah_navigasi_buntu` (tidak menambah `jumlah_kesalahan`).
- [ ] **Step 4: Verifikasi browser** — Brave headless CDP (`LESSONS.md` §10), 1366×768: skenario terlihat & tidak terpotong, 0 error console, tanpa scroll.
- [ ] **Step 5: Commit** — `git commit -m "feat(ui): harness klien generik dari config"`

### Task A4: Ekspor CSV + markdown

**Files:** Modify `server.mjs`, `public/logic.js`, `tests/check.mjs`
- [ ] **Step 1: Tulis tes yang gagal** — CSV memuat kolom `Jarak_hotspot_px`, `Kategori_klik`, `Navigasi_buntu`; nilai diawali `= + - @` diberi awalan `'` (`csvCell`); `data/laporan.md` memuat `DRAFT` dan kalimat peringatan `area-tak-berfungsi`.
- [ ] **Step 2: Jalankan, pastikan gagal.**
- [ ] **Step 3: Implementasikan** `/admin.csv` + penulisan `data/laporan.md` (tabel ringkas + narasi DRAFT + distribusi `Kategori_klik` + grafik ASCII).
- [ ] **Step 4: Jalankan, pastikan lulus.**
- [ ] **Step 5: Commit** — `git commit -m "feat(export): CSV + laporan.md dengan peringatan DRAFT"`

---

## ## Worker B (`wFUT-B`) — Pipeline Prototipe & Template

Worktree: `../wt-fut-B`, branch `worker/B-pipeline`.

### Task B1: `tools/build-map.mjs` generik + adaptor

**Files:** Create `tools/build-map.mjs`, `tools/fixture/raw-figcraft.json`, `tools/fixture/raw-figma.json`, `tools/fixture/config-contoh.json`; Test: `tests/check-map.mjs`
**Interfaces:**
- Consumes: raw JSON (keluaran MCP) + `config.json`.
- Produces: `buildMap(raw, config) -> prototypeMap` (spec §10.2), `adaptFigcraft(raw) -> {page}`, `adaptFigma(raw) -> {page}`, `resolveFrameId(nameOrId, frames) -> number`.
  - `buildMap` menerima `config.tugas.items[].start|goal` berupa **nama frame atau id angka**, dan memakai `config.aturanPeran` (awalan 2 digit nama frame) untuk `role`.

- [ ] **Step 1: Tulis tes yang gagal** — `tests/check-map.mjs`:
```js
import { classifyClick } from "../public/logic.js";   // dari Task A1

// kontrak peta
assert.ok(map.viewBox.width === 1440 && map.viewBox.height === 900);
// Review Focus #2: nama frame salah -> gagal, bukan peta kosong
assert.throws(() => buildMap(raw, { tugas: { items: [{ id: "T1", start: "tidak ada", goal: "01" }] }, aturanPeran: {} }), /tidak ada/);
// Review Focus #1: peran tak cocok
assert.equal(map.frames.find((f) => f.name === "99 Lain").role, "umum");
// Review Focus #3: hotspot bertumpuk -> yang terakhir di array menang
assert.equal(classifyClick(map.frames[0], 5, 5), map.frames[0].hotspots.length - 1);
// target di luar peta -> null, tercatat di meta
assert.ok(Array.isArray(map.meta.targetLuarPeta));
```
- [ ] **Step 2: Jalankan, pastikan gagal.**
- [ ] **Step 3: Implementasikan.** Buang `TASKS`/`roleOf` hardcode dari versi induk. `roleOf` diganti pemetaan dari `aturanPeran`; tak cocok → `"umum"` (peran `error` dibuang). Bila nama frame pada `start`/`goal` tak ketemu → `throw new Error(\`frame tidak ditemukan: <nama>\`)`. CLI: `node tools/build-map.mjs` membaca `config.json` + `tools/fixture/raw-<jenis>.json` → menulis `public/prototype-map.json`, mencetak jumlah frame/hotspot; **exit 1** bila frame = 0 atau hotspot = 0.
- [ ] **Step 4: Jalankan, pastikan lulus** — `node tests/check-map.mjs`.
- [ ] **Step 5: Commit** — `git commit -m "feat(build-map): pipeline generik + adaptor figma/figcraft"`

### Task B2: `demo/` 3 frame + peta demo

**Files:** Create `demo/frames/01.png`, `demo/frames/02.png`, `demo/frames/03.png`, `demo/config.json`, `demo/prototype-map.json`
**Interfaces:** Consumes `buildMap` (B1).

- [ ] **Step 1: Tulis tes yang gagal** — `tests/check-map.mjs`: `demo/prototype-map.json` punya 3 frame, hotspot > 0, dan **5 tugas**; setiap `start`/`goal` menunjuk id yang ada di `frames`.
- [ ] **Step 2: Buat 3 PNG placeholder** (1440×900, dibuat sendiri, berisi label "DEMO 01/02/03"), lalu tulis `demo/config.json` berisi 5 tugas yang berbagi 3 frame.
- [ ] **Step 3: Build peta** — jalankan `build-map` terhadap fixture demo → `demo/prototype-map.json`.
- [ ] **Step 4: Jalankan, pastikan lulus.**
- [ ] **Step 5: Commit** — `git commit -m "feat(demo): 3 frame placeholder + 5 tugas demo"`

### Task B3: `tools/export-frames.mjs` + `scripts/allow-port.ps1` + template JSON

**Files:** Create `tools/export-frames.mjs`, `scripts/allow-port.ps1`, `templates/kuisioner.json`, `templates/tugas-contoh.json`
- [ ] **Step 1: Tulis tes yang gagal** — `scripts/allow-port.ps1` **ASCII murni** (assert semua byte < 128); `templates/kuisioner.json` berisi tepat 7 pernyataan `S1..S7`; `export-frames.mjs` exit 1 bila jumlah PNG ≠ jumlah frame di peta.
- [ ] **Step 2: Jalankan, pastikan gagal.**
- [ ] **Step 3: Implementasikan.** `allow-port.ps1` dibuat ASCII (tanpa em dash) — `LESSONS.md` §14; terima `-Port` dengan default 8080.
- [ ] **Step 4: Jalankan, pastikan lulus.**
- [ ] **Step 5: Commit** — `git commit -m "feat(tools,templates): export-frames, firewall ASCII, kuisioner baku"`

### Task B4: `templates/Pedoman-Evaluasi-Usability.docx` kosong

**Files:** Create `templates/Pedoman-Evaluasi-Usability.docx`
- [ ] **Step 1: Tulis pemeriksaan yang gagal** — tes: docx bisa dibuka sebagai zip dan `word/document.xml` memuat judul + 6 nama bagian (Identitas Kelompok, Penyusunan Skenario Pengujian, Pelaksanaan Usability Testing, Effectiveness, Efficiency, Satisfaction), dan **tidak** memuat nama/NPM mahasiswa mana pun.
- [ ] **Step 2: Jalankan, pastikan gagal** (`ENOENT`).
- [ ] **Step 3: Hasilkan docx** dari `../usability/docs/Pedoman-Evaluasi-Usability-IMK-terisi.docx` dengan nama & NPM dihapus, atau bangun ulang; simpan ke `templates/`.
- [ ] **Step 4: Jalankan, pastikan lulus.**
- [ ] **Step 5: Commit** — `git commit -m "feat(templates): pedoman evaluasi kosong untuk template"`

### Task B5: `tests/check-map.mjs` final

**Files:** Modify `tests/check-map.mjs`
- [ ] **Step 1: Tambahkan asersi kontrak lengkap** — setiap hotspot punya `x,y,w,h,kind,target`; `kind ∈ {navigate,overlay}`; tidak ada duplikat identik; `meta.sumber ∈ {figma,figcraft}`.
- [ ] **Step 2: Jalankan, pastikan gagal** bila ada field hilang.
- [ ] **Step 3: Perbaiki `build-map` bila ada yang kurang** (bukan tesnya).
- [ ] **Step 4: Jalankan, pastikan lulus.**
- [ ] **Step 5: Commit** — `git commit -m "test(map): validasi kontrak peta lengkap"`

---

## ## Integrasi (Planner)

Owner: Planner. Tidak ada worker yang menyentuh berkas di bagian ini.

- [ ] **P1** `AGENTS.md` template: skrip wawancara 9 pertanyaan (spec §8) + cabang WSL vs Windows (spec §8.1) + aturan larangan push.
- [ ] **P2** `config.json` contoh dari wawancara tiruan; `LICENSE` MIT.
- [ ] **P3** `docs/PANDUAN-SETUP.md` (alur dipandu agen, termasuk prosedur manual bila MCP tidak ada) + `docs/PANDUAN-SESI.md` (diangkat dari `../usability/docs/PANDUAN-SESI.md`).
- [ ] **P4** `README.md` format `BLANK_README` dengan blok prompt instalasi dan `Alfar0nt/fig-usability-testing`.
- [ ] **P5** QC integrasi di branch `integrasi`: `node tests/check.mjs` + `node tests/check-map.mjs` lulus; `node server.mjs --demo` menyelesaikan T1–T5 lewat CDP tanpa error console.
- [ ] **P6** 4 screenshot `assets/readme/*.png` diambil dari mode demo (identitas, tugas, kuesioner, admin).
- [ ] **P7** Uji kering alur-dipandu sekali pada proyek tiruan (prompt → config → build-map → server), catat hasilnya di `LESSONS.md` repo ini.
- [ ] **P8** Bersihkan worktree worker; `data/` tetap bersih; laporkan hasil; **tidak** push tanpa izin.

## Definition of Done (keseluruhan)

1. `node tests/check.mjs` dan `node tests/check-map.mjs` lulus di branch integrasi.
2. `node server.mjs --demo` menyelesaikan T1–T5 sekali jalan: 0 error console, 0 respons ≥ 400, tanpa scroll di 1366×768.
3. `build-map.mjs` gagal keras (exit 1) bila frame = 0/hotspot = 0 atau nama frame tugas tak ada — dibuktikan dengan menjalankannya pada input rusak.
4. `/admin` dan `/admin.csv` menampilkan `Jarak_hotspot_px` + `Kategori_klik`; `data/laporan.md` memuat `DRAFT`.
5. Empat screenshot README benar-benar dari `demo/`; `README.md` mengikuti bagian `BLANK_README`.
6. Alur-dipandu terbukti pada proyek tiruan, termasuk cabang Windows-native (perintah versi PowerShell, path relatif).
7. Tidak ada dependency npm; tidak ada path `/mnt/` di kode, `config.json`, atau perintah yang dikirim ke pengguna (prosa aturan yang melarangnya tentu boleh).
8. Semua ini diverifikasi Planner di branch integrasi sebelum task dicentang.
