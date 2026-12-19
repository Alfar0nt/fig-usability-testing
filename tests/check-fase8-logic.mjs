import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  RAGE_MIN, RAGE_JEDA_MS, RAGE_JARAK,
  targetDiharapkan, firstClickPerTugas, rageClickPerTugas,
  skorSus, gradeSus, ringkasSus,
} from "../public/logic.js";

// ---------- ambang rage ----------
assert.equal(RAGE_MIN, 3);
assert.equal(RAGE_JEDA_MS, 1000);
assert.equal(RAGE_JARAK, 40);

// ---------- targetDiharapkan ----------
const PETA = {
  frames: [
    { id: 1, hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: 2 }] },
    { id: 2, hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: 3 }] },
    { id: 3, hotspots: [] },
    { id: 4, hotspots: [] },
  ],
};
assert.equal(targetDiharapkan(PETA, { start: 1, goal: 3 }), "2");
assert.equal(targetDiharapkan(PETA, { start: 1, goal: 4 }), null); // tak ada jalur
assert.equal(targetDiharapkan(PETA, null), null);
assert.equal(targetDiharapkan(null, { start: 1, goal: 3 }), null);

// ---------- first-click ----------
const klik = (extra) => ({ x: 1, y: 1, jenis: "hotspot", target: null, t: 0, ...extra });
const FC = [
  { kode: "P1", tugas: [{ id: "T1", klik: [klik({ x: 5, y: 5, target: 2, t: 500 })] }] },
  { kode: "P2", tugas: [{ id: "T1", klik: [klik({ jenis: "meleset", t: 200 }), klik({ target: 2, t: 900 })] }] },
  { kode: "P3", tugas: [{ id: "T1", klik: [{ x: 7, y: 7, jenis: "hotspot" }] }] }, // rekaman lama: tanpa target/t
  { kode: "P4", tugas: [{ id: "T1" }] }, // tanpa klik: tidak dihitung
];
const fc = firstClickPerTugas(FC, "T1", 2);
assert.equal(fc.total, 3);
assert.equal(fc.benar, 2);
assert.equal(fc.salah, 1);
assert.equal(fc.rate, 66.67);
assert.equal(fc.rataDetik, 0.4); // (0.5 + 0.2) / 2 = 0.35 -> dibulatkan 1 desimal = 0.4
// targetDiharapkan null -> cukup jenis hotspot
assert.equal(firstClickPerTugas(FC, "T1").benar, 2);
// titik rusak dilewati, klik valid pertama yang dipakai
const fcRusak = [{ kode: "P9", tugas: [{ id: "T1", klik: [klik({ x: NaN, target: 3 }), klik({ x: 9, target: 2, t: 1200 })] }] }];
const fc9 = firstClickPerTugas(fcRusak, "T1", 2);
assert.equal(fc9.total, 1);
assert.equal(fc9.benar, 1);
assert.equal(fc9.rataDetik, 1.2);
// kosong
assert.deepEqual(firstClickPerTugas([], "T1", 2), { total: 0, benar: 0, salah: 0, rate: null, rataDetik: null });
assert.equal(firstClickPerTugas(undefined, "T1").total, 0);

// ---------- rage-click ----------
const cepat = (n, jeda = 100) => Array.from({ length: n }, (_, i) => klik({ frame: 3, x: 10, y: 10, t: i * jeda }));
const RG = (klikList) => [{ kode: "P1", tugas: [{ id: "T1", klik: klikList }] }];
const r3 = rageClickPerTugas(RG(cepat(3)), "T1");
assert.equal(r3.total, 1);
assert.deepEqual(r3.klaster, [{ frame: 3, mulai: 0, jumlah: 3 }]);
assert.equal(rageClickPerTugas(RG(cepat(2)), "T1").total, 0); // 2 klik < RAGE_MIN
assert.equal(rageClickPerTugas(RG(cepat(3, 1500)), "T1").total, 0); // jeda > 1000 ms
assert.equal(rageClickPerTugas(RG([klik({ frame: 3, x: 0, y: 0, t: 0 }), klik({ frame: 3, x: 100, y: 0, t: 100 }), klik({ frame: 3, x: 200, y: 0, t: 200 })]), "T1").total, 0); // jarak > 40
assert.equal(rageClickPerTugas(RG(cepat(4)), "T1").total, 1); // 4 klik cepat = 1 klaster
// klik tanpa t/x/y dilewati
assert.equal(rageClickPerTugas(RG([{ jenis: "hotspot" }, ...cepat(3)]), "T1").total, 1);
// frame berbeda tidak digabung
const beda = [klik({ frame: 3, t: 0 }), klik({ frame: 4, t: 50 }), klik({ frame: 3, t: 100 })];
assert.equal(rageClickPerTugas(RG(beda), "T1").total, 0);
// lintas partisipan tidak digabung (t relatif per sesi)
const duaSesi = [
  { kode: "P1", tugas: [{ id: "T1", klik: cepat(2) }] },
  { kode: "P2", tugas: [{ id: "T1", klik: cepat(2) }] },
];
assert.equal(rageClickPerTugas(duaSesi, "T1").total, 0);
assert.deepEqual(rageClickPerTugas([], "T1"), { total: 0, klaster: [] });

// ---------- SUS ----------
const ITEMS = Array.from({ length: 10 }, (_, i) => ({ kode: `SUS${i + 1}`, pernyataan: `P${i + 1}` }));
const jawab = (nilai) => Object.fromEntries(ITEMS.map((item) => [item.kode, nilai]));
const sus100 = { ...jawab(1), ...Object.fromEntries(ITEMS.filter((_, i) => i % 2 === 0).map((item) => [item.kode, 5])) };
assert.equal(skorSus(sus100, ITEMS), 100);
const sus0 = { ...jawab(5), ...Object.fromEntries(ITEMS.filter((_, i) => i % 2 === 0).map((item) => [item.kode, 1])) };
assert.equal(skorSus(sus0, ITEMS), 0);
assert.equal(skorSus({ ...jawab(3) }, ITEMS), 50); // semua netral
assert.equal(skorSus(jawab(5), ITEMS), 50); // semua "sangat setuju" = netral
const sus75 = { ...jawab(2), ...Object.fromEntries(ITEMS.filter((_, i) => i % 2 === 0).map((item) => [item.kode, 4])) };
assert.equal(skorSus(sus75, ITEMS), 75);
// jawaban tidak lengkap / di luar 1..5 / bukan bilangan bulat / items bukan 10
const kurang = { ...jawab(3) };
delete kurang.SUS10;
assert.equal(skorSus(kurang, ITEMS), null);
assert.equal(skorSus({ ...jawab(3), SUS4: 6 }, ITEMS), null);
assert.equal(skorSus({ ...jawab(3), SUS4: 0 }, ITEMS), null);
assert.equal(skorSus({ ...jawab(3), SUS4: 3.5 }, ITEMS), null);
assert.equal(skorSus({ ...jawab(3), SUS4: "3" }, ITEMS), null);
assert.equal(skorSus(jawab(3), ITEMS.slice(0, 9)), null);
assert.equal(skorSus(null, ITEMS), null);
assert.equal(skorSus(jawab(3), null), null);

// grade batas
assert.deepEqual(gradeSus(80.3), { grade: "A", label: "Sangat baik" });
assert.deepEqual(gradeSus(80.2), { grade: "B", label: "Baik" });
assert.deepEqual(gradeSus(68), { grade: "B", label: "Baik" });
assert.deepEqual(gradeSus(67.9), { grade: "C", label: "Cukup" });
assert.deepEqual(gradeSus(51), { grade: "C", label: "Cukup" });
assert.deepEqual(gradeSus(50.9), { grade: "D", label: "Kurang" });
assert.deepEqual(gradeSus(38), { grade: "D", label: "Kurang" });
assert.deepEqual(gradeSus(37.9), { grade: "F", label: "Buruk" });
assert.equal(gradeSus(null), null);
assert.equal(gradeSus(NaN), null);
assert.equal(gradeSus("80"), null);

// ringkasSus
const nonaktif = { aktif: false, skor: null, grade: null, label: null, jumlah: 0, perPartisipan: [] };
assert.deepEqual(ringkasSus([], ITEMS, "baku-7"), nonaktif);
assert.deepEqual(ringkasSus([], ITEMS, ""), nonaktif);
assert.deepEqual(ringkasSus([], ITEMS.slice(0, 7), "sus"), nonaktif);
const SESI_SUS = [
  { kode: "P1", kuesioner: sus100 },
  { kode: "P2", kuesioner: sus75 },
  { kode: "P3", kuesioner: { SUS1: 3 } }, // tidak lengkap -> dilewati
  { kode: "P4", kuesioner: null },
];
const rs = ringkasSus(SESI_SUS, ITEMS, "SUS");
assert.equal(rs.aktif, true);
assert.equal(rs.jumlah, 2);
assert.deepEqual(rs.perPartisipan, [{ kode: "P1", skor: 100 }, { kode: "P2", skor: 75 }]);
assert.equal(rs.skor, 87.5);
assert.equal(rs.grade, "A");
assert.equal(rs.label, "Sangat baik");
assert.equal(ringkasSus(SESI_SUS, ITEMS, "sus").skor, 87.5); // case-insensitive
const rsKosong = ringkasSus([{ kode: "P1", kuesioner: null }], ITEMS, "sus");
assert.equal(rsKosong.aktif, true);
assert.equal(rsKosong.jumlah, 0);
assert.equal(rsKosong.skor, null);
assert.equal(rsKosong.grade, null);

// ---------- statis: klien merekam t/target/tutup-overlay ----------
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
assert.match(app, /t:\s*Date\.now\(\)\s*-\s*active\.mulai_tugas/);
assert.match(app, /hotspot\.target/);
assert.match(app, /tutup-overlay/);
assert.match(app, /overlayClose/);
assert.match(app, /function catatKlik\(frame, point, jenis, target = null\)/);

// ---------- Task 8.3: template & config SUS ----------
const SUS_KODE = ["SUS1", "SUS2", "SUS3", "SUS4", "SUS5", "SUS6", "SUS7", "SUS8", "SUS9", "SUS10"];
const tpl = JSON.parse(readFileSync(new URL("../templates/kuisioner-sus.json", import.meta.url), "utf8"));
assert.equal(tpl.jenis, "sus");
assert.equal(tpl.skala.min, 1);
assert.equal(tpl.skala.max, 5);
assert.ok(typeof tpl.instruksi === "string" && tpl.instruksi.length > 0);
assert.deepEqual(tpl.items.map((item) => item.kode), SUS_KODE);
assert.ok(tpl.items.every((item) => typeof item.pernyataan === "string" && item.pernyataan.length > 0));

const demo = JSON.parse(readFileSync(new URL("../demo/config.json", import.meta.url), "utf8"));
assert.equal(demo.kuesioner.jenis, "sus");
assert.deepEqual(demo.kuesioner.items.map((item) => item.kode), SUS_KODE);
// template baku-7 tidak boleh diubah
const baku = JSON.parse(readFileSync(new URL("../templates/kuisioner.json", import.meta.url), "utf8"));
assert.equal(baku.jenis, "baku-7");
assert.equal(baku.items.length, 7);

console.log("OK check-fase8-logic");
