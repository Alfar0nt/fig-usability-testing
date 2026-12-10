import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import {
  blankSession, restoreSession, nextPercobaan, toFrameSpace, classifyClick,
  distanceToHotspot, kategoriKlik, computeSummary, csvCell,
} from "../public/logic.js";

const KONTEKS = { tasks: [{ id: "T1" }], kuesioner: [{ kode: "S1", pernyataan: "Mudah digunakan" }] };

// A wrong threshold would mislabel a miss at either boundary.
assert.equal(kategoriKlik(6), "target-kekecilan");
assert.equal(kategoriKlik(6.1), "berdekatan");
assert.equal(kategoriKlik(50), "berdekatan");
assert.equal(kategoriKlik(50.1), "area-tak-berfungsi");
assert.equal(kategoriKlik(Infinity), "tanpa-data");

// Distances are measured to hotspot edges in frame units; empty maps have no data.
const fr = { id: 1, hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: 2 }] };
assert.equal(distanceToHotspot(fr, 5, 5), 0);
assert.equal(distanceToHotspot(fr, 13, 5), 3);
assert.equal(distanceToHotspot({ id: 1, hotspots: [] }, 1, 1), Infinity);

// Overlap resolution must match the topmost (last) hotspot.
const tumpuk = { id: 1, hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: 2 }, { x: 0, y: 0, w: 10, h: 10, target: 3 }] };
assert.equal(classifyClick(tumpuk, 5, 5), 1);
assert.equal(classifyClick(tumpuk, 10, 10), -1);
assert.deepEqual(toFrameSpace({ left: 20, top: 30, width: 720, height: 450 }, 380, 255, { width: 1440, height: 900 }), { x: 720, y: 450 });

const s1 = computeSummary([{ kode: "P1", percobaan: 1, kuesioner: { S1: 5 }, komentar: "",
  tugas: [{ id: "T1", status: "Berhasil", waktu_detik: 10, jumlah_langkah: 1, jumlah_kesalahan: 0,
    jumlah_navigasi_buntu: 0, jumlah_klik_tanpa_data: 0, kesalahan_hambatan: [] }] }], KONTEKS);
assert.ok(!/belum ada tugas dengan data keberhasilan 100%/i.test(s1.narrative.effectiveness[0]));
assert.match(s1.narrative.effectiveness[0], /T1/);

const s2 = computeSummary([{ kode: "P1", percobaan: 1, kuesioner: {}, komentar: "",
  tugas: [{ id: "T1", status: "Berhasil", waktu_detik: 5, jumlah_langkah: 1, jumlah_kesalahan: 0,
    jumlah_navigasi_buntu: 1, jumlah_klik_tanpa_data: 0,
    kesalahan_hambatan: [{ layar: "x", x: 1, y: 1, jarak_hotspot_px: 0, kategori_klik: "navigasi-buntu" }] }] }], KONTEKS);
assert.equal(s2.observation[0].kesalahan, "-");
assert.equal(s2.masalahTeratas[0].layar, "-");
assert.equal(s2.observation[0].jumlah_navigasi_buntu, 1);
assert.equal(s2.distribusiKategori["navigasi-buntu"], 1);

const s6 = computeSummary([{ kode: "X9", percobaan: 1, kuesioner: { Q1: 2 }, komentar: "",
  tugas: [{ id: "K1", status: "Gagal", waktu_detik: 9, jumlah_langkah: 2, jumlah_kesalahan: 1,
    jumlah_navigasi_buntu: 0, jumlah_klik_tanpa_data: 0, kesalahan_hambatan: [] }] }],
  { tasks: [{ id: "K1" }], kuesioner: [{ kode: "Q1", pernyataan: "Jelas" }] });
assert.equal(s6.successRate[0].tugas, "K1");
assert.equal(s6.successRate[0].rate, 0);
assert.equal(s6.satisfaction[0].pernyataan.startsWith("Q1"), true);
assert.equal(csvCell("=1+1"), "'=1+1");
assert.equal(blankSession("P1").kode, "P1");
assert.equal(restoreSession("not json"), null);
assert.equal(nextPercobaan([{ kode: "P1", percobaan: 2 }], "P1"), 3);

// Parse browser ESM with the module grammar; CJS `node --check` misses module errors.
const syntaxFiles = [
  ...readdirSync(new URL("../public/", import.meta.url)).filter((file) => file.endsWith(".js")).map((file) => `../public/${file}`),
  ...(existsSync(new URL("../server.mjs", import.meta.url)) ? ["../server.mjs"] : []),
];
for (const file of syntaxFiles) {
  const check = spawnSync(process.execPath, ["--input-type=module", "--check"], {
    input: readFileSync(new URL(file, import.meta.url), "utf8"), encoding: "utf8",
  });
  assert.equal(check.status, 0, `syntax error di ${file}:\n${check.stderr}`);
}

console.log("OK check");
