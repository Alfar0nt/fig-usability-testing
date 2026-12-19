import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { heatmapPerTugas, restoreSession } from "../public/logic.js";

const klik = (frame, x, y, jenis = "hotspot") => ({ frame, x, y, jenis });
const S = [
  { kode: "P1", tugas: [{ id: "T1", klik: [klik(3, 10, 20), klik(3, 11, 21, "meleset"), klik(4, 30, 40)] }] },
  { kode: "P2", tugas: [{ id: "T1", klik: [klik(3, 5, 6)] }, { id: "BEBAS", klik: [klik(3, 99, 99)] }] },
  { kode: "P3", tugas: [{ id: "T1" }] }, // rekaman lama: tanpa klik
];

const f = heatmapPerTugas(S, "T1");
assert.deepEqual(f.map((g) => g.frame), [3, 4]); // urut frame menaik
assert.equal(f[0].jumlah, 3); // P1 x2 + P2 x1 di frame 3
assert.equal(f[0].titik.length, 3);
assert.deepEqual(f[0].titik[0], { x: 10, y: 20, jenis: "hotspot" });
assert.equal(f[1].jumlah, 1);
assert.deepEqual(heatmapPerTugas(S, "BEBAS").map((g) => g.frame), [3]); // BEBAS ikut
assert.deepEqual(heatmapPerTugas(S, "T9"), []);
assert.deepEqual(heatmapPerTugas(undefined, "T1"), []);

const sebelum = structuredClone(S);
heatmapPerTugas(S, "T1");
assert.deepEqual(S, sebelum); // tak termutasi

const bad = [{ kode: "PX", tugas: [{ id: "T1", klik: [klik(3, NaN, 1), klik(3, 2, 3), klik(3, 2, Infinity)] }] }];
assert.equal(heatmapPerTugas(bad, "T1")[0].jumlah, 1); // titik rusak dibuang

// Guard restoreSession: rekaman lama tanpa klik tetap valid.
const lama = restoreSession(JSON.stringify({ kode: "P1", tugas: [{ id: "T1" }] }));
assert.deepEqual(lama.tugas[0].klik, []);

// Asersi statis: rekaman klik tertanam di klien.
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
assert.match(app, /function catatKlik/);
assert.match(app, /catatKlik\(/);
assert.match(app, /KLIK_MAKS\s*=\s*1500/);
assert.match(app, /klik_dipotong/);
assert.match(app, /klik:\s*active\.klik/);

console.log("OK check-heatmap-logic");