// build-map.mjs - raw MCP (FigCraft/Figma) + config.json -> prototype-map.json
// Node murni tanpa dependency. buildMap() tidak melakukan I/O supaya mudah diuji.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE_KINDS = new Set(["figma", "figcraft"]);
const INPUT_JENIS = new Set(["teks", "email", "password", "nomor", "cari", "multi"]);
const round2 = (n) => Math.round(n * 100) / 100;

function validJenis(jenis, label) {
  const nilai = jenis || "teks";
  if (!INPUT_JENIS.has(nilai)) throw new Error(`aturanInput "${label}" pakai jenis "${nilai}" yang tidak dikenal (sah: ${[...INPUT_JENIS].join(", ")}).`);
  return nilai;
}

function nilaiContohDari(aturan) {
  if (!Object.hasOwn(aturan, "nilaiContoh")) return undefined;
  if (typeof aturan.nilaiContoh !== "string") throw new Error("aturanInput nilaiContoh harus string.");
  return aturan.nilaiContoh;
}

function pageOf(raw) {
  if (raw && raw.type === "PAGE") return raw;
  const byId = (raw?.pages || []).find((p) => p.id === 1);
  if (byId) return byId;
  const byType = (raw?.children || []).find((c) => c.type === "PAGE");
  return byType || raw;
}

function boundsOf(node) {
  const b = node?.absoluteBounds || node?.absoluteBoundingBox || node?.bounds;
  if (!b) return null;
  return {
    x: Number(b.x) || 0,
    y: Number(b.y) || 0,
    width: Number(b.width ?? b.w) || 0,
    height: Number(b.height ?? b.h) || 0,
  };
}

function isClick(trigger) {
  if (!trigger) return true;
  return /^(onClick|ON_CLICK|CLICK)$/i.test(String(trigger));
}

export function adaptFigcraft(raw) {
  const page = pageOf(raw);
  const frameNodes = (page?.children || []).filter((n) => n.type === "FRAME");
  const frames = frameNodes.map((n, i) => {
    const id = typeof n.id === "number" ? n.id : i + 1;
    return {
      id,
      nodeId: String(n.id ?? id),
      name: n.name ?? "",
      bounds: boundsOf(n) || { x: 0, y: 0, width: 0, height: 0 },
      interactions: [],
    };
  });

  frames.forEach((frame, i) => {
    const walk = (node) => {
      for (const it of node.interactions || []) {
        if (!isClick(it.trigger?.type)) continue;
        const action = (it.actions || [])[0] || it.action;
        if (!action) continue;
        if (action.type !== "navigate" && action.type !== "openOverlay") continue;
        const b = boundsOf(node);
        if (!b) continue;
        frame.interactions.push({
          node: { name: node.name ?? "", bounds: b },
          target: action.dest == null ? null : String(action.dest),
          kind: action.type === "navigate" ? "navigate" : "overlay",
        });
      }
      for (const child of node.children || []) walk(child);
    };
    walk(frameNodes[i]);
  });

  return { frames };
}

export function adaptFigma(raw) {
  const page = pageOf(raw);
  const frameNodes = (page?.children || []).filter((n) => n.type === "FRAME");
  const frames = frameNodes.map((n, i) => ({
    id: i + 1,
    nodeId: String(n.id ?? i + 1).replace(/:/g, "-"),
    name: n.name ?? "",
    bounds: boundsOf(n) || { x: 0, y: 0, width: 0, height: 0 },
    interactions: [],
  }));
  const rawToId = new Map(frames.map((f, i) => [String(frameNodes[i].id), f.id]));

  let reactionCount = 0;
  frames.forEach((frame, i) => {
    const walk = (node) => {
      const reactions = node.reactions || node.interactions || [];
      for (const r of reactions) {
        const actions = r.actions || (r.action ? [r.action] : []);
        for (const action of actions) {
          if (!isClick(r.trigger?.type)) continue;
          const type = String(action.type || "").toUpperCase();
          if (!/NODE|NAVIGATE|OVERLAY/.test(type)) continue;
          const dest = action.destinationId ?? action.dest ?? action.target ?? null;
          if (dest == null) continue;
          const b = boundsOf(node);
          if (!b) continue;
          const navigation = String(action.navigation || "").toUpperCase();
          const kind = /OVERLAY/.test(type) || /OVERLAY/.test(navigation) ? "overlay" : "navigate";
          const mapped = rawToId.get(String(dest));
          frame.interactions.push({
            node: { name: node.name ?? "", bounds: b },
            target: mapped == null ? String(dest) : String(mapped),
            kind,
          });
          reactionCount++;
        }
      }
      for (const child of node.children || []) walk(child);
    };
    walk(frameNodes[i]);
  });

  if (reactionCount === 0) {
    throw new Error("Raw Figma tidak mengekspos interaksi; gunakan mode manual.");
  }

  return { frames };
}

function normalize(raw, config) {
  if (raw && Array.isArray(raw.frames)) return raw;
  return config?.sumber?.jenis === "figma" ? adaptFigma(raw) : adaptFigcraft(raw);
}

export function resolveFrameId(nameOrId, frames) {
  if (typeof nameOrId === "number") {
    if (frames.some((f) => f.id === nameOrId)) return nameOrId;
    throw new Error(`Frame "${nameOrId}" tidak ada di peta. Kandidat: ${frames.map((f) => `${f.id} ${f.name}`).join(", ")}`);
  }
  const name = String(nameOrId ?? "").trim();
  if (/^\d+$/.test(name)) {
    const id = Number(name);
    if (frames.some((f) => f.id === id)) return id;
  }
  const matches = frames.filter((f) => String(f.name).trim() === name);
  if (matches.length === 1) return matches[0].id;
  if (matches.length === 0) {
    throw new Error(`Frame "${name}" tidak ada di peta. Kandidat: ${frames.map((f) => `${f.id} ${f.name}`).join(", ")}`);
  }
  throw new Error(`Nama frame "${name}" ganda (lebih dari satu): ${matches.map((f) => f.id).join(", ")}`);
}

// Salinan aturan pencocokan dari public/logic.js (`inputCocok`). Sengaja digandakan:
// tools/* tidak boleh mengimpor public/* (LESSONS.md §1) supaya perkakas build tetap
// jalan tanpa bundel browser. `tests/check-map.mjs` memakai kasus uji identik.
function normalisasiNama(teks) {
  return String(teks ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

function cocokAturan(nama, entriCocok) {
  const namaNorm = normalisasiNama(nama);
  for (const aturan of entriCocok) {
    const pola = normalisasiNama(aturan.cocok);
    if (pola && namaNorm.includes(pola)) return aturan;
  }
  return null;
}

function roleOf(name, aturanPeran) {
  const m = /^(\d{2})/.exec(String(name).trim());
  return (m && aturanPeran?.[m[1]]) || "umum";
}

export function buildMap(raw, config = {}) {
  if (!SOURCE_KINDS.has(config?.sumber?.jenis)) {
    throw new Error('config.sumber.jenis wajib "figma" atau "figcraft"');
  }
  const viewBox = config.viewBox;
  if (!viewBox || !Number.isFinite(viewBox.width) || !Number.isFinite(viewBox.height)) {
    throw new Error("config.viewBox wajib ada (width, height)");
  }

  const normalized = normalize(raw, config);
  if (!normalized.frames || normalized.frames.length === 0) {
    throw new Error("Peta tidak punya frame.");
  }

  const frames = [];
  const allFrames = [];
  for (const f of normalized.frames) {
    const role = roleOf(f.name, config.aturanPeran);
    const frame = {
      id: f.id,
      name: f.name,
      image: `frames/${f.nodeId}.png`,
      role,
      hotspots: [],
    };
    allFrames.push({ source: f, frame });
    if (role !== "error") frames.push(frame);
  }

  const liveIds = new Set(frames.map((f) => String(f.id)));
  const idByKey = new Map();
  for (const { source, frame } of allFrames) {
    idByKey.set(String(source.id), frame.id);
    idByKey.set(String(source.nodeId), frame.id);
  }

  const targetLuarPeta = [];
  let duplikatDibuang = 0;
  const aturanInput = Array.isArray(config.aturanInput) ? config.aturanInput : [];
  const entriCocok = aturanInput.filter((aturan) => aturan && typeof aturan.cocok === "string");
  const entriManual = aturanInput.filter((aturan) => aturan && typeof aturan.cocok !== "string");
  const terpakai = new Set();

  for (const { source, frame } of allFrames) {
    if (frame.role === "error") continue;
    const seen = new Set();
    for (const it of source.interactions || []) {
      const b = it.node?.bounds;
      if (!b) continue;
      const x = round2(b.x - source.bounds.x);
      const y = round2(b.y - source.bounds.y);
      const w = round2(b.width);
      const h = round2(b.height);

      if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > viewBox.width + 1e-9 || y + h > viewBox.height + 1e-9) {
        throw new Error(`Hotspot "${it.node?.name || ""}" frame "${frame.name}" di luar viewBox ${viewBox.width}x${viewBox.height}.`);
      }

      let target = null;
      if (it.target != null) {
        const resolved = idByKey.get(String(it.target));
        if (resolved != null && liveIds.has(String(resolved))) {
          target = resolved;
        } else {
          const rawTarget = String(it.target);
          if (!targetLuarPeta.includes(rawTarget)) targetLuarPeta.push(rawTarget);
        }
      }

      const aturan = cocokAturan(it.node?.name, entriCocok);
      if (aturan) terpakai.add(aturan);
      const jenis = aturan ? validJenis(aturan.jenis, aturan.label || it.node?.name) : null;
      const nilaiContoh = aturan ? nilaiContohDari(aturan) : undefined;
      const hotspot = aturan
        ? { name: it.node?.name ?? "", kind: "input", x, y, w, h, target: null, tipe: "input", input: { nama: aturan.label || it.node?.name || "Input", jenis, ...(nilaiContoh !== undefined && { nilaiContoh }) } }
        : { name: it.node?.name ?? "", kind: it.kind, x, y, w, h, target };
      const key = [hotspot.x, hotspot.y, hotspot.w, hotspot.h, hotspot.target, hotspot.kind].join("|");
      if (seen.has(key)) {
        duplikatDibuang++;
        continue;
      }
      seen.add(key);
      frame.hotspots.push(hotspot);
    }
  }

  for (const aturan of entriCocok) {
    if (!terpakai.has(aturan)) throw new Error(`aturanInput "cocok: ${aturan.cocok}" tidak cocok ke hotspot mana pun.`);
  }

  for (const aturan of entriManual) {
    const frame = frames.find((item) => item.id === resolveFrameId(aturan.frame, frames));
    const x = round2(Number(aturan.x));
    const y = round2(Number(aturan.y));
    const w = round2(Number(aturan.w));
    const h = round2(Number(aturan.h));
    const label = aturan.label || "Input";
    if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) {
      throw new Error(`aturanInput manual "${label}" butuh x, y, w, h berupa angka dan w/h > 0.`);
    }
    if (x < 0 || y < 0 || x + w > viewBox.width + 1e-9 || y + h > viewBox.height + 1e-9) {
      throw new Error(`Hotspot input "${label}" frame "${frame.name}" di luar viewBox ${viewBox.width}x${viewBox.height}.`);
    }
    const nilaiContoh = nilaiContohDari(aturan);
    frame.hotspots.push({ name: label, kind: "input", x, y, w, h, target: null, tipe: "input", input: { nama: label, jenis: validJenis(aturan.jenis, label), ...(nilaiContoh !== undefined && { nilaiContoh }) } });
  }

  for (const frame of frames) {
    const inputs = frame.hotspots.filter((hotspot) => hotspot.kind === "input");
    const navigasi = frame.hotspots.filter((hotspot) => hotspot.kind !== "input");
    for (const input of inputs) for (const nav of navigasi) {
      const lebar = Math.max(0, Math.min(input.x + input.w, nav.x + nav.w) - Math.max(input.x, nav.x));
      const tinggi = Math.max(0, Math.min(input.y + input.h, nav.y + nav.h) - Math.max(input.y, nav.y));
      const luasNav = nav.w * nav.h;
      const rasio = luasNav > 0 ? lebar * tinggi / luasNav : 0;
      if (rasio > 0.5) {
        throw new Error(`Hotspot input "${input.name}" menutup ${Math.round(rasio * 100)}% hotspot navigasi "${nav.name}" pada frame "${frame.name}" (maks 50%).`);
      }
    }
  }

  const hotspotCount = frames.reduce((n, f) => n + f.hotspots.length, 0);
  if (hotspotCount === 0) throw new Error("Peta tidak punya hotspot (0). Periksa interaksi prototipe.");

  const tasks = (config.tugas?.items || []).map((t) => {
    const start = resolveFrameId(t.start, frames);
    const goal = resolveFrameId(t.goal, frames);
    const role = t.role || frames.find((f) => f.id === start)?.role || "umum";
    return {
      id: t.id,
      role,
      start,
      goal,
      skenario: t.skenario ?? "",
      indikator: t.indikator ?? "",
      batasan: t.batasan ?? "",
    };
  });
  const sumber = config.sumber.jenis;
  return {
    generated: new Date().toISOString(),
    source: `${config.sumber.link || ""}${config.sumber.link ? "#" : ""}${config.sumber.halaman || ""}`,
    viewBox: { width: viewBox.width, height: viewBox.height },
    frames,
    tasks,
    meta: { targetLuarPeta, duplikatDibuang, sumber },
  };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === "--config" || key === "--raw" || key === "--out") {
      const value = argv[++i];
      if (!value) throw new Error(`${key} butuh path`);
      args[key.slice(2)] = value;
    } else {
      throw new Error(`Argumen tidak dikenal: ${key}. Pakai --config --raw --out.`);
    }
  }
  return args;
}

function defaultRaw() {
  const dir = "tools/raw";
  if (!existsSync(dir)) return join(dir, "raw.json");
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  return files.length ? join(dir, files[0]) : join(dir, "raw.json");
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const configPath = args.config || "config.json";
  const rawPath = args.raw || defaultRaw();
  const outPath = args.out || "public/prototype-map.json";

  const config = JSON.parse(readFileSync(configPath, "utf8"));
  const raw = JSON.parse(readFileSync(rawPath, "utf8"));
  const map = buildMap(raw, config);

  mkdirSync(dirname(resolve(outPath)), { recursive: true });
  writeFileSync(outPath, JSON.stringify(map, null, 2) + "\n");
  const hs = map.frames.reduce((n, f) => n + f.hotspots.length, 0);
  console.log(`tulis ${outPath}: ${map.frames.length} frame, ${hs} hotspot, ${map.meta.duplikatDibuang} dup, ${map.meta.targetLuarPeta.length} target luar peta`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (err) {
    console.error(`build-map gagal: ${err.message}`);
    process.exit(1);
  }
}
