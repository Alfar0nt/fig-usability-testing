import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const SITE = join(ROOT, "site");

rmSync(SITE, { recursive: true, force: true });
mkdirSync(join(SITE, "public"), { recursive: true });
mkdirSync(join(SITE, "frames"), { recursive: true });

for (const f of ["app.js", "logic.js", "admin.js", "style.css", "admin.css"]) {
  cpSync(join(ROOT, "public", f), join(SITE, "public", f));
}
cpSync(join(ROOT, "demo", "frames"), join(SITE, "frames"), { recursive: true });
cpSync(join(ROOT, "demo", "config.json"), join(SITE, "config.json"));
cpSync(join(ROOT, "demo", "prototype-map.json"), join(SITE, "prototype-map.json"));
for (const f of ["index.html", "admin.html"]) {
  cpSync(join(ROOT, "site-src", f), join(SITE, f));
}
for (const f of ["demo-api.js", "demo-notice.js", "demo-notice.css"]) {
  cpSync(join(ROOT, "site-src", f), join(SITE, "public", f));
}
cpSync(join(ROOT, "site-src", "demo-seed.json"), join(SITE, "demo-seed.json"));
cpSync(join(ROOT, "site-src", "_redirects"), join(SITE, "_redirects"));

const peta = JSON.parse(readFileSync(join(SITE, "prototype-map.json"), "utf8"));
for (const fr of peta.frames) {
  if (!existsSync(join(SITE, fr.image))) {
    console.error(`frame tidak ditemukan: site/${fr.image}`);
    process.exit(1);
  }
}

const hitung = (dir) =>
  readdirSync(dir).reduce(
    (n, e) => n + (statSync(join(dir, e)).isDirectory() ? hitung(join(dir, e)) : 1),
    0
  );
console.log(`site/ siap: ${hitung(SITE)} file (${peta.frames.length} frame)`);
