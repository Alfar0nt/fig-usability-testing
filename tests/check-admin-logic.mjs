import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
// ---- B2: gaya dashboard + cetak ----
const css = readFileSync(new URL("../public/admin.css", import.meta.url), "utf8");
assert.match(css, /@media print/);
assert.match(css, /@page/);
assert.match(css, /#cetakLaporan/);
assert.match(css, /print-color-adjust\s*:\s*exact/);
assert.match(css, /thead[^}]*table-header-group/);
assert.match(css, /\.cetak-watermark/);
assert.match(css, /\.cetak-footer/);
// ---- B3: dashboard (bootstrap + Ringkasan + Per Tugas) ----
const js = readFileSync(new URL("../public/admin.js", import.meta.url), "utf8");
assert.match(js, /fetch\(["'`]\/api\/report/);
assert.match(js, /data-tab/);
assert.match(js, /data-panel/);
assert.match(js, /data-tugas-id/);
assert.match(js, /textContent/);
const innerHtml = [...js.matchAll(/\.innerHTML\s*=\s*([^;\n]+)/g)].map((m) => m[1].trim());
assert.ok(innerHtml.every((v) => v === "LOGO_SVG"), "satu-satunya innerHTML sah: = LOGO_SVG");
assert.doesNotMatch(js, /insertAdjacentHTML|outerHTML|document\.write|new Function|eval\(/);
// Regresi cetak: footer berulang via <tfoot> (bukan position:fixed yang menimpa isi).
assert.match(js, /el\(\s*["']tfoot["']/);
assert.match(css, /\.cetak-tabel/);
assert.match(css, /tbody\s*>\s*tr\s*\{[^}]*break-inside\s*:\s*auto/);
assert.doesNotMatch(css, /\.cetak-footer\s*\{[^}]*position\s*:\s*fixed/);
// ---- B4: tab Per Partisipan (master-detail) ----
assert.match(js, /data-kode/);
assert.match(js, /detailPartisipan/);
assert.match(js, /namaMode/);
// ---- B5: seleksi + dokumen cetak + window.print ----
assert.match(js, /getElementById\(\s*["']cetakLaporan["']\)/);
assert.match(js, /window\.print/);
assert.match(js, /data-pilih-kode/);
assert.match(js, /data-pilih-id/);
assert.match(js, /Dhiar Harianto/);
assert.match(js, /modelLaporan/);
assert.match(js, /LOGO_SVG/);
assert.doesNotMatch(js, /\.style\.cssText/);
console.log("OK check-admin-logic");
