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

const noticeJs = readFileSync(join(ROOT, "site/public/demo-notice.js"), "utf8");
const noticeCss = readFileSync(join(ROOT, "site/public/demo-notice.css"), "utf8");
assert.match(noticeJs, /MODE DEMO/);
assert.match(noticeJs, /localStorage/);
assert.match(noticeJs, /data-demo-seed/);
assert.match(noticeJs, /data-demo-reset/);
assert.match(noticeJs, /\/admin\.html/);
assert.match(noticeCss, /@media print/);
assert.match(noticeCss, /admin\.csv/);
assert.match(noticeCss, /DEMO — data lokal browser/);
const seed = JSON.parse(readFileSync(join(ROOT, "site/demo-seed.json"), "utf8"));
assert.ok(Array.isArray(seed) && seed.length >= 2);
assert.ok(seed.some((r) => (r.tugas || []).some((t) => (t.klik || []).length >= 3)));
assert.equal(seed.find((r) => r.kode === "D1")?.mode_sesi, "expert");
assert.equal(seed.find((r) => r.kode === "D2")?.mode_sesi, "freeroam");
// Tidak ada _redirects: aturan /admin -> /admin.html memicu loop 308 di Cloudflare
// (pretty URL /admin.html -> /admin). /admin dilayani Pages dari admin.html.
assert.ok(!existsSync(join(ROOT, "site/_redirects")), "tidak ada site/_redirects (anti loop)");
assert.ok(existsSync(join(ROOT, "site/admin.html")), "site/admin.html ada");
console.log("OK check-demo-site");
