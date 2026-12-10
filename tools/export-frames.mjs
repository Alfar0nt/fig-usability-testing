// export-frames.mjs - pastikan jumlah PNG sama dengan jumlah frame di peta.
// Node murni tanpa dependency. Exit 1 bila tidak lengkap/berlebih.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--map" || argv[i] === "--dir") {
      const value = argv[++i];
      if (!value) throw new Error(`${argv[i - 1]} butuh path`);
      args[argv[i - 1].slice(2)] = value;
    } else {
      throw new Error(`Argumen tidak dikenal: ${argv[i]}. Pakai --map [--dir].`);
    }
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const mapPath = resolve(args.map || "public/prototype-map.json");
  const map = JSON.parse(readFileSync(mapPath, "utf8"));
  const frames = Array.isArray(map.frames) ? map.frames : [];
  if (frames.length === 0) throw new Error("Peta tidak punya frame.");

  const root = args.dir ? resolve(args.dir) : dirname(mapPath);
  const dirs = new Set();
  const missing = [];
  for (const frame of frames) {
    if (!frame.image) {
      missing.push(`frame ${frame.id} tanpa field image`);
      continue;
    }
    const file = resolve(root, frame.image);
    dirs.add(dirname(file));
    if (!existsSync(file)) missing.push(frame.image);
  }

  let pngCount = 0;
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    pngCount += readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".png")).length;
  }

  if (missing.length || pngCount !== frames.length) {
    if (missing.length) console.error(`PNG hilang: ${missing.join(", ")}`);
    console.error(`Jumlah PNG (${pngCount}) != jumlah frame (${frames.length}). Ekspor ulang frame.`);
    process.exit(1);
  }
  console.log(`OK export-frames: ${frames.length} frame, ${pngCount} PNG.`);
}

try {
  main();
} catch (err) {
  console.error(`export-frames gagal: ${err.message}`);
  process.exit(1);
}
