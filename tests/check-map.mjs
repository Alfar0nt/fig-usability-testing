// Validasi kontrak pipeline prototipe. Tidak boleh mengimpor public/*.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { buildMap } from "../tools/build-map.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), "utf8"));

function zipEntry(buf, wanted) {
  let p = buf.length - 22;
  while (p >= 0 && buf.readUInt32LE(p) !== 0x06054b50) p--;
  assert.ok(p >= 0, "EOCD zip tidak ditemukan");
  const total = buf.readUInt16LE(p + 10);
  let q = buf.readUInt32LE(p + 16);
  for (let i = 0; i < total; i++) {
    assert.equal(buf.readUInt32LE(q), 0x02014b50, "central directory rusak");
    const method = buf.readUInt16LE(q + 10);
    const compSize = buf.readUInt32LE(q + 20);
    const nameLen = buf.readUInt16LE(q + 28);
    const extraLen = buf.readUInt16LE(q + 30);
    const commentLen = buf.readUInt16LE(q + 32);
    const localOff = buf.readUInt32LE(q + 42);
    const name = buf.toString("utf8", q + 46, q + 46 + nameLen);
    if (name === wanted) {
      const localNameLen = buf.readUInt16LE(localOff + 26);
      const localExtraLen = buf.readUInt16LE(localOff + 28);
      const start = localOff + 30 + localNameLen + localExtraLen;
      const data = buf.subarray(start, start + compSize);
      return method === 0 ? data : inflateRawSync(data);
    }
    q += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`entry zip tidak ada: ${wanted}`);
}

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

// F2.2: aturanInput "cocok" -> hotspot jadi input, tanpa target.
const mapInputCocok = buildMap(figcraftRaw, cfg({ aturanInput: [{ cocok: "cta 03", jenis: "teks", label: "Cari" }] }));
assert.equal(mapInputCocok.frames[0].hotspots[0].kind, "navigate");
assert.equal(mapInputCocok.frames[0].hotspots[1].kind, "input");
assert.equal(mapInputCocok.frames[0].hotspots[1].target, null);
assert.deepEqual(mapInputCocok.frames[0].hotspots[1].input, { nama: "Cari", jenis: "teks" });
// Fase 4: nilaiContoh diteruskan apa adanya, termasuk string kosong.
const mapNilai = buildMap(figcraftRaw, cfg({ aturanInput: [{ cocok: "cta 03", jenis: "teks", label: "Cari", nilaiContoh: "sepatu" }] }));
assert.deepEqual(mapNilai.frames[0].hotspots[1].input, { nama: "Cari", jenis: "teks", nilaiContoh: "sepatu" });
const mapKosong = buildMap(figcraftRaw, cfg({ aturanInput: [{ cocok: "cta 03", jenis: "teks", label: "Cari", nilaiContoh: "" }] }));
assert.deepEqual(mapKosong.frames[0].hotspots[1].input, { nama: "Cari", jenis: "teks", nilaiContoh: "" });
assert.throws(() => buildMap(figcraftRaw, cfg({ aturanInput: [{ cocok: "cta 03", jenis: "teks", nilaiContoh: 5 }] })), /nilaiContoh/);

// F2.2: entri "cocok" tanpa hasil -> gagal keras.
assert.throws(
  () => buildMap(figcraftRaw, cfg({ aturanInput: [{ cocok: "tidak-ada-samasekali", jenis: "teks" }] })),
  /tidak cocok/i,
);

// F2.2: entri manual (frame + koordinat) disuntikkan walau tak ada di raw.
const beforeManual = map.frames.find((f) => f.name === "02 Form Booking").hotspots.length;
const mapManual = buildMap(figcraftRaw, cfg({ aturanInput: [{ frame: "02 Form Booking", label: "Kode pos", jenis: "teks", x: 400, y: 620, w: 300, h: 40 }] }));
const manualHotspots = mapManual.frames.find((f) => f.name === "02 Form Booking").hotspots;
assert.equal(manualHotspots.length, beforeManual + 1);
const injected = manualHotspots.at(-1);
assert.equal(injected.kind, "input");
assert.equal(injected.target, null);
assert.deepEqual(injected.input, { nama: "Kode pos", jenis: "teks" });
assert.deepEqual([injected.x, injected.y, injected.w, injected.h], [400, 620, 300, 40]);

// F2.2: input menutup >50% hotspot navigasi -> gagal keras.
assert.throws(
  () => buildMap(figcraftRaw, cfg({ aturanInput: [{ frame: "02 Form Booking", label: "Tumpang", jenis: "teks", x: 1200, y: 700, w: 80, h: 40 }] })),
  /tumpang tindih|menutup/i,
);

// Fix review: rasio tumpang tindih dihitung terhadap luas HOTSPOT NAVIGASI, bukan luas input.
assert.throws(
  () => buildMap(figcraftRaw, cfg({ aturanInput: [{ frame: "02 Form Booking", label: "Raksasa", jenis: "teks", x: 1180, y: 680, w: 220, h: 120 }] })),
  /tumpang tindih|menutup/i,
);

// Fix review: jenis input tak dikenal -> build-map gagal keras (cegah password bocor murni).
assert.throws(
  () => buildMap(figcraftRaw, cfg({ aturanInput: [{ cocok: "cta 03", jenis: "passwrod" }] })),
  /jenis/i,
);

// Adaptor Figma: id sintetis, nodeId tanpa ":", target dipetakan.
const figmaMap = buildMap(figmaRaw, cfg({
  sumber: { jenis: "figma" },
  tugas: { items: [{ id: "T1", start: "A", goal: "B" }] },
}));
assert.equal(figmaMap.frames[0].image, "frames/0-1.png");
assert.equal(figmaMap.frames[0].hotspots[0].target, 2);
assert.equal(figmaMap.frames[0].hotspots[1].kind, "overlay");

// B2: peta demo 7 frame (6 alur + 1 overlay), 5 tugas berarah, ada overlay + target null.
const demoMap = readJson("demo/prototype-map.json");
assert.equal(demoMap.frames.length, 7);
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
assert.equal(demoHotspots.filter((h) => h.kind === "input").length, 1, "peta demo harus punya tepat satu hotspot input");
const demoInput = demoHotspots.find((h) => h.kind === "input");
assert.equal(demoInput.input?.jenis, "teks");
assert.equal(typeof demoInput.input?.nilaiContoh, "string");
// Satu-satunya hotspot buntu yang sah: "Bantuan" di halaman 2, di luar peta.
assert.equal(demoMap.meta.targetLuarPeta.length, 1, "tepat satu destinasi di luar peta (08 Bantuan)");
const buntu = demoHotspots.filter((h) => h.target === null && h.kind !== "input");
assert.equal(buntu.length, 1, "tepat satu hotspot buntu non-input");
assert.equal(buntu[0].name, "Bantuan");
// Tiap hotspot di dalam viewBox.
for (const frame of demoMap.frames) {
  for (const h of frame.hotspots) {
    assert.ok(h.x >= 0 && h.y >= 0, `${frame.name}: hotspot ${h.name} di luar viewBox`);
    assert.ok(h.x + h.w <= demoMap.viewBox.width && h.y + h.h <= demoMap.viewBox.height, `${frame.name}: hotspot ${h.name} di luar viewBox`);
  }
}
// Tiap goal terjangkau dari start lewat hotspot navigasi/overlay (BFS lokal, tanpa impor public/*).
function terjangkau(peta, start, goal) {
  const byId = new Map(peta.frames.map((f) => [f.id, f]));
  const antre = [start];
  const dilihat = new Set([start]);
  while (antre.length) {
    const id = antre.shift();
    if (id === goal) return true;
    for (const h of byId.get(id)?.hotspots || []) {
      if (h.kind === "input" || h.target == null || dilihat.has(h.target)) continue;
      dilihat.add(h.target);
      antre.push(h.target);
    }
  }
  return false;
}
for (const t of demoMap.tasks) {
  assert.ok(terjangkau(demoMap, t.start, t.goal), `${t.id}: goal tidak terjangkau dari start`);
}

// B3: firewall ASCII murni + parameter port.
const ps1 = readFileSync(join(ROOT, "scripts/allow-port.ps1"));
for (const byte of ps1) assert.ok(byte < 128, "allow-port.ps1 harus ASCII murni");
const ps1Text = ps1.toString("utf8");
assert.ok(/-Port/.test(ps1Text));
assert.ok(/8080/.test(ps1Text));

// B3: kuisioner baku tepat 7 pernyataan S1..S7.
const kuis = readJson("templates/kuisioner.json");
assert.equal(kuis.items.length, 7);
assert.deepEqual(kuis.items.map((i) => i.kode), ["S1", "S2", "S3", "S4", "S5", "S6", "S7"]);

// B3: contoh 5 tugas.
assert.equal(readJson("templates/tugas-contoh.json").items.length, 5);

// B3: export-frames gagal bila jumlah PNG != jumlah frame peta.
const tmp = mkdtempSync(join(tmpdir(), "fut-b-export-"));
try {
  mkdirSync(join(tmp, "frames"));
  writeFileSync(join(tmp, "map.json"), JSON.stringify({
    frames: [{ id: 1, image: "frames/1.png" }, { id: 2, image: "frames/2.png" }],
  }));
  writeFileSync(join(tmp, "frames/1.png"), Buffer.from([1]));
  const run = () => spawnSync(process.execPath, [join(ROOT, "tools/export-frames.mjs"), "--map", join(tmp, "map.json")], { encoding: "utf8" });

  let r = run();
  assert.equal(r.status, 1, "PNG kurang harus exit 1");

  writeFileSync(join(tmp, "frames/2.png"), Buffer.from([1]));
  r = run();
  assert.equal(r.status, 0, r.stderr);

  writeFileSync(join(tmp, "frames/3.png"), Buffer.from([1]));
  r = run();
  assert.equal(r.status, 1, "PNG berlebih harus exit 1");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// B4: docx anonim berisi bagian wajib (dibaca sebagai zip).
const docx = readFileSync(join(ROOT, "templates/Pedoman-Evaluasi-Usability.docx"));
assert.ok(docx.length > 1000, "docx terlalu kecil");
const docText = zipEntry(docx, "word/document.xml").toString("utf8").replace(/&amp;/g, "&");
const bagian = [
  "IDENTITAS KELOMPOK",
  "PENYUSUNAN SKENARIO PENGUJIAN",
  "PELAKSANAAN USABILITY TESTING",
  "PENGUKURAN EFFECTIVENESS",
  "PENGUKURAN EFFICIENCY",
  "PENGUKURAN SATISFACTION",
  "ANALISIS & REKOMENDASI",
];
for (const nama of bagian) assert.match(docText, new RegExp(nama.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), `bagian hilang: ${nama}`);
for (const nama of ["Dhiaurrahman Rabbani Harianto", "Helder Abel Freitas", "Ifaliantsoa Shearia Yiska Fankasitrahana", "Migon Murib"]) {
  assert.ok(!docText.includes(nama), `nama mahasiswa masih ada: ${nama}`);
}
for (const npm of ["25082010042", "25082010277", "25082010278", "25082010288"]) {
  assert.ok(!docText.includes(npm), `NPM masih ada: ${npm}`);
}

// B5: kontrak peta lengkap (berlaku untuk peta fixture dan demo).
function assertMapContract(peta, label) {
  assert.ok(["figma", "figcraft"].includes(peta.meta.sumber), `${label}: meta.sumber tidak valid`);
  const frameIds = new Set(peta.frames.map((f) => f.id));
  for (const frame of peta.frames) {
    const seen = new Set();
    for (const h of frame.hotspots) {
      for (const key of ["x", "y", "w", "h", "kind", "target"]) {
        assert.ok(Object.hasOwn(h, key), `${label}: hotspot tanpa ${key}`);
      }
      assert.ok(["navigate", "overlay", "input"].includes(h.kind), `${label}: kind ${h.kind} tidak valid`);
      if (h.kind === "input") {
        assert.equal(h.target, null, `${label}: hotspot input harus tanpa target`);
        assert.equal(typeof h.input?.nama, "string", `${label}: hotspot input tanpa input.nama`);
        assert.equal(typeof h.input?.jenis, "string", `${label}: hotspot input tanpa input.jenis`);
      }
      assert.equal(typeof h.x, "number");
      assert.equal(typeof h.y, "number");
      assert.equal(typeof h.w, "number");
      assert.equal(typeof h.h, "number");
      const key = [h.x, h.y, h.w, h.h, h.kind, h.target].join("|");
      assert.ok(!seen.has(key), `${label}: hotspot duplikat identik`);
      seen.add(key);
    }
  }
  for (const t of peta.tasks) {
    assert.ok(frameIds.has(t.start), `${label}: start ${t.start} tidak ada di frames`);
    assert.ok(frameIds.has(t.goal), `${label}: goal ${t.goal} tidak ada di frames`);
  }
}
assertMapContract(map, "fixture");
assertMapContract(demoMap, "demo");

console.log("OK check-map");
