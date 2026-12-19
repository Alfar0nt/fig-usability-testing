import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { KUNCI_RECORDS, bacaRecords, buatDemoFetch, gabungSeed } from "../site-src/demo-api.js";
import { modelLaporan, ringkasSus, rageClickPerTugas, firstClickPerTugas, targetDiharapkan } from "../public/logic.js";

const baca = (rel) => JSON.parse(readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8"));
const seed = baca("../site-src/demo-seed.json");
const config = baca("../demo/config.json");
const peta = baca("../demo/prototype-map.json");

const buatStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const storage = buatStorage();
assert.equal(gabungSeed(storage, seed), seed.length, "seed masuk semua");
assert.equal(gabungSeed(storage, seed), 0, "seed idempoten");

const f = await buatDemoFetch({ config, peta, storage, fetchAsli: async () => { throw new Error("tidak diharapkan"); } });
const res = await f("/api/report");
assert.equal(res.status, 200);
const rep = await res.json();
const records = bacaRecords(storage);
assert.equal(records.length, seed.length);
assert.equal(rep.records.length, seed.length);

// bentuk record fiktif
const d1 = records.find((r) => r.kode === "D1");
assert.equal(d1.mode_sesi, "expert");
assert.equal(d1.tugas.length, 5);
assert.ok(d1.tugas.every((t) => t.status === "Berhasil" && t.jalur_cocok === true), "D1 semua tugas Berhasil + jalur cocok");
const d2 = records.find((r) => r.kode === "D2");
assert.equal(d2.mode_sesi, "freeroam");
assert.equal(d2.tugas.length, 1);
assert.equal(d2.tugas[0].id, "BEBAS");

// modelLaporan
const pilihan = { partisipan: [...new Set(records.map((r) => r.kode))], tugas: rep.tugas.map((t) => t.id) };
const model = modelLaporan({ ...rep, pilihan });
assert.ok(model, "modelLaporan tidak null");
assert.equal(model.partisipan.length, seed.length);
assert.equal(model.jumlahPartisipan, seed.length);
assert.ok(model.bebas && model.bebas.jumlahSesi === 1, "agregat jelajah bebas ada");

// summary
const total = rep.summary.successRate.reduce((n, row) => n + row.total, 0);
assert.ok(total > 0, "successRate punya total > 0");
assert.ok(rep.summary.successRate.every((row) => row.rate === 100), "D1 semua tugas berhasil");

// SUS
const sus = ringkasSus(rep.records, rep.kuesioner, "sus");
assert.notEqual(sus.skor, null, "skor SUS ada");
assert.equal(sus.jumlah, seed.length);
assert.equal(sus.perPartisipan.find((p) => p.kode === "D1").skor, 75);
assert.equal(sus.perPartisipan.find((p) => p.kode === "D2").skor, 100);

// rage-click + first-click
assert.equal(rageClickPerTugas(rep.records, "T1").total, 1, "satu rage-click di T1");
const firstClicks = peta.tasks.map((tugas) => ({ id: tugas.id, ...firstClickPerTugas(rep.records, tugas.id, targetDiharapkan(peta, tugas)) }));
assert.ok(firstClicks.some((row) => row.rate === 100), "ada tugas dengan first-click benar");
assert.ok(firstClicks.filter((row) => row.rate === 100).length >= 3, "T2, T3, T5 first-click benar");
assert.equal(firstClicks.find((row) => row.id === "T4").benar, 0, "T4 pertama input Catatan, bukan hotspot");

console.log("OK check-demo-seed");
