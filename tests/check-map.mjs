// Validasi kontrak pipeline prototipe. Tidak boleh mengimpor public/*.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildMap } from "../tools/build-map.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), "utf8"));

const figcraftRaw = readJson("tools/fixture/raw-figcraft.json");
const figmaRaw = readJson("tools/fixture/raw-figma.json");
const figmaTanpaReaksi = readJson("tools/fixture/raw-figma-tanpa-reaksi.json");

const cfg = (over = {}) => ({
  sumber: { jenis: "figcraft", link: "fixture", halaman: "Desktop Web" },
  viewBox: { width: 1440, height: 900 },
  aturanPeran: { "01": "customer", "02": "customer", "03": "customer" },
  tugas: {
    items: [
      { id: "T1", role: "customer", start: "02 Form Booking", goal: "03 Pembayaran",
        skenario: "s", indikator: "i", batasan: "b" },
    ],
  },
  ...over,
});

// Kontrak peta.
const map = buildMap(figcraftRaw, cfg());
assert.equal(map.viewBox.width, 1440);
assert.equal(map.viewBox.height, 900);
assert.equal(map.meta.sumber, "figcraft");

// Review Focus #2a: nama tak ada.
assert.throws(
  () => buildMap(figcraftRaw, cfg({ tugas: { items: [{ id: "T1", start: "tidak ada", goal: "02 Form Booking" }] } })),
  /tidak ada/,
);

// Review Focus #2b: nama ganda -> cetak semua id.
assert.throws(
  () => buildMap(figcraftRaw, cfg({ tugas: { items: [{ id: "T1", start: "01 Beranda", goal: "02 Form Booking" }] } })),
  /ganda|lebih dari satu/i,
);

// Review Focus #1: peran tak cocok tetap dirender sebagai umum.
assert.equal(map.frames.find((f) => f.name === "99 Lain").role, "umum");

// Figma tanpa reaksi -> gagal keras menuju mode manual.
assert.throws(
  () => buildMap(figmaTanpaReaksi, cfg({ sumber: { jenis: "figma" } })),
  /tidak mengekspos interaksi/i,
);

// Review Focus #3 (geometri): duplikat identik dibuang, urutan dipertahankan.
assert.equal(map.meta.duplikatDibuang, 1);
assert.deepEqual(map.frames[0].hotspots.map((h) => h.target), [2, 3, null]);

// Target di luar peta -> null + tercatat.
assert.equal(map.frames[0].hotspots.at(-1).target, null);
assert.ok(map.meta.targetLuarPeta.length > 0);

// viewBox dari config; hotspot di luar viewBox -> gagal.
assert.throws(
  () => buildMap(figcraftRaw, cfg({ viewBox: { width: 800, height: 600 } })),
  /viewBox/i,
);

// Adaptor Figma: id sintetis, nodeId tanpa ":", target dipetakan.
const figmaMap = buildMap(figmaRaw, cfg({
  sumber: { jenis: "figma" },
  tugas: { items: [{ id: "T1", start: "A", goal: "B" }] },
}));
assert.equal(figmaMap.frames[0].image, "frames/0-1.png");
assert.equal(figmaMap.frames[0].hotspots[0].target, 2);
assert.equal(figmaMap.frames[0].hotspots[1].kind, "overlay");

// B2: peta demo 3 frame, 5 tugas berarah, ada overlay + target null.
const demoMap = readJson("demo/prototype-map.json");
assert.equal(demoMap.frames.length, 3);
const demoHotspots = demoMap.frames.flatMap((f) => f.hotspots);
assert.ok(demoHotspots.length > 0);
assert.equal(demoMap.tasks.length, 5);
for (const t of demoMap.tasks) assert.notEqual(t.start, t.goal);
assert.ok(
  demoMap.tasks.some((t) =>
    demoMap.frames.find((f) => f.id === t.start)?.hotspots.some((h) => h.target === t.goal),
  ),
  "minimal satu tugas punya hotspot menuju goal",
);
assert.ok(demoHotspots.some((h) => h.kind === "overlay"));
assert.ok(demoHotspots.some((h) => h.target === null));

console.log("OK check-map");
