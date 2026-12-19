import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const url = (p) => new URL(`../${p}`, import.meta.url);
const js = readFileSync(url("public/admin.js"), "utf8");
const css = readFileSync(url("public/admin.css"), "utf8");

// Kontrak impor dari Worker 1 (tanpa impor runtime: logic.js Worktree 2 belum di-merge).
const impor = js.match(/import\s*\{[\s\S]*?\}\s*from\s*["']\.\/logic\.js["']/);
assert.ok(impor, "blok impor ./logic.js ada");
for (const fn of ["targetDiharapkan", "firstClickPerTugas", "rageClickPerTugas", "ringkasSus"]) {
  assert.ok(new RegExp(`\\b${fn}\\b`).test(impor[0]), `impor ${fn}`);
}

// Config + helper seleksi.
assert.match(js, /fetch\(\s*["']\/api\/config["']/);
assert.match(js, /config:\s*null/);
assert.match(js, /function sesiTerpilih\(/);
assert.match(js, /function sesiLaporan\(/);

// Metrik klik di tab Per Tugas.
assert.match(js, /"data-metrik-first":\s*item\.id/);
assert.match(js, /"data-metrik-rage":\s*item\.id/);
assert.match(js, /First-click benar/);
assert.match(js, /Belum ada klik terekam|belum ada klik terekam/i);
assert.match(js, /Rage-click/);
assert.match(js, /targetDiharapkan\(state\.peta,\s*item\)/);

// SUS di Ringkasan + cetak.
assert.match(js, /"data-sus":\s*""/);
assert.match(js, /"data-sus-skor":\s*""/);
assert.match(js, /"data-sus-nonaktif":\s*""/);
assert.match(js, /ringkasSus\(sesi\(\),\s*state\.data\?\.kuesioner \|\| \[\],\s*state\.config\?\.kuesioner\?\.jenis\)/);
assert.match(js, /"data-sus-cetak":\s*""/);
assert.match(js, /"data-metrik-cetak":\s*""/);
assert.match(js, /Metrik Klik per Tugas|Metrik klik per tugas/i);
assert.match(js, /Grade \$\{sus\.grade\}/);

// Heatmap cetak (7.6).
assert.match(js, /async function gambarHeatmap/);
assert.match(js, /function muatGambar/);
assert.match(js, /createRadialGradient/);
assert.match(js, /globalCompositeOperation\s*=\s*["']lighter["']/);
assert.match(js, /async function siapkanHeatmapCetak/);
assert.match(js, /await siapkanHeatmapCetak\(\)/);
assert.match(js, /toDataURL\("image\/png"\)/);
assert.match(js, /"data-heatmap-cetak":\s*""/);
assert.match(js, /el\(\s*["']img["'],\s*\{\s*src:\s*isi\.dataUrl,\s*alt:/);
assert.match(js, /el\(\s*["']figcaption["']/);
assert.match(js, /Penyematan ke PDF final menyusul/);
assert.match(js, /state\.heatmapCetak/);

// A11y.
assert.match(js, /"aria-pressed":\s*String\(aktif\)/);
assert.match(js, /role:\s*"img"/);
assert.match(js, /"aria-label":\s*`Heatmap klik frame \$\{grup\.frame\}/);

// Larangan lama: innerHTML hanya boleh = LOGO_SVG.
const innerHtml = [...js.matchAll(/\.innerHTML\s*=\s*([^;\n]+)/g)].map((m) => m[1].trim());
assert.ok(innerHtml.length >= 1 && innerHtml.every((v) => v === "LOGO_SVG"), "satu-satunya innerHTML sah: = LOGO_SVG");
assert.doesNotMatch(js, /insertAdjacentHTML|outerHTML|document\.write|new Function|eval\(/);

// CSS pendukung.
assert.match(css, /\.metrik-klik/);
assert.match(css, /\.sus-skor/);
assert.match(css, /\.heatmap-cetak-item/);
assert.match(css, /\[data-heatmap-cetak\] figure\s*\{[^}]*break-inside:\s*avoid/);

// Sintaks.
const cek = spawnSync(process.execPath, ["--check", fileURLToPath(url("public/admin.js"))], { encoding: "utf8" });
assert.equal(cek.status, 0, cek.stderr || "node --check public/admin.js gagal");

console.log("OK check-fase8-admin");
