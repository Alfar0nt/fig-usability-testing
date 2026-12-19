import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = spawnSync(process.execPath, ["scripts/build-demo-site.mjs"], { cwd: ROOT, encoding: "utf8" });
assert.equal(run.status, 0, run.stderr);
for (const f of ["index.html","admin.html","config.json","prototype-map.json","demo-seed.json",
  "public/app.js","public/logic.js","public/admin.js","public/style.css","public/admin.css",
  "public/demo-api.js","public/demo-notice.js","public/demo-notice.css"]) {
  assert.ok(existsSync(join(ROOT, "site", f)), `site/${f} ada`);
}
const peta = JSON.parse(readFileSync(join(ROOT, "site/prototype-map.json"), "utf8"));
for (const fr of peta.frames) assert.ok(existsSync(join(ROOT, "site", fr.image)), `gambar ${fr.image}`);
const index = readFileSync(join(ROOT, "site/index.html"), "utf8");
const admin = readFileSync(join(ROOT, "site/admin.html"), "utf8");
assert.match(index, /\/public\/demo-api\.js/);
assert.match(index, /\/public\/demo-notice\.js/);
assert.match(admin, /\/public\/demo-api\.js/);
assert.match(admin, /\/public\/demo-notice\.js/);
assert.match(admin, /\/public\/admin\.js/);
assert.doesNotMatch(admin, /tautan-sesi|Menunggu URL tunnel/);
assert.match(index, /\/public\/app\.js/);
assert.equal(JSON.parse(readFileSync(join(ROOT, "site/config.json"), "utf8")).kuesioner.jenis, "sus");
console.log("OK check-demo-site");
