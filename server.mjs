import http from "node:http";
import os from "node:os";
import { randomBytes } from "node:crypto";
import { promises as fs, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { computeSummary, csvCell } from "./public/logic.js";
import { startTunnel, perintahManual } from "./tools/tunnel.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const MAX_BODY = 1024 * 1024;
const COOKIE = "fut_t";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml" };

function parseToken(req, url) {
  const dariQuery = url.searchParams.get("t");
  if (dariQuery) return dariQuery;
  const dariHeader = req.headers["x-token"];
  if (dariHeader) return Array.isArray(dariHeader) ? dariHeader[0] : dariHeader;
  const dariCookie = String(req.headers.cookie || "").split(";").map((item) => item.trim()).find((item) => item.startsWith(`${COOKIE}=`));
  return dariCookie ? decodeURIComponent(dariCookie.slice(COOKIE.length + 1)) : null;
}
function slotPeserta(config) {
  const prefix = config.partisipan?.prefixKode || "P";
  const jumlah = Math.max(0, Number(config.partisipan?.jumlah) || 5);
  return Array.from({ length: jumlah }, (_, index) => `${prefix}${index + 1}`);
}
function buatToken() { return randomBytes(16).toString("hex"); }

export function parseArgs(argv = []) {
  const options = { demo: false, publicMode: false, port: Number(process.env.PORT) || 8080, prototypeDir: process.env.PROTOTYPE_DIR || "public", configPath: "config.json" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--public") options.publicMode = true;
    else if (argv[i] === "--demo") Object.assign(options, { demo: true, prototypeDir: "demo", configPath: "demo/config.json" });
    else if (argv[i] === "--port" && argv[i + 1]) options.port = Number(argv[++i]);
    else if (argv[i] === "--prototype-dir" && argv[i + 1]) options.prototypeDir = argv[++i];
    else if (argv[i] === "--config" && argv[i + 1]) options.configPath = argv[++i];
    else throw new Error(`Argumen tidak dikenal: ${argv[i]}`);
  }
  if (options.publicMode && options.demo) throw new Error("Mode demo tidak boleh dipublikasikan.");
  if (!Number.isInteger(options.port) || options.port < 1 || options.port > 65535) throw new Error("Port harus 1–65535.");
  return options;
}

function jsonFile(file, label) {
  try { return JSON.parse(readFileSync(file, "utf8")); }
  catch (error) { throw new Error(`${label} tidak dapat dibaca: ${error.message}`); }
}
function send(res, status, body, type = "text/plain; charset=utf-8", headers = {}) {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  res.writeHead(status, { "content-type": type, "content-length": bytes.length, ...headers });
  res.end(bytes);
}
function sendJson(res, status, value) { send(res, status, JSON.stringify(value), "application/json; charset=utf-8"); }
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        const error = new Error("Body melebihi 1 MiB.");
        error.status = 413;
        reject(error);
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
function contextFrom(config) {
  return {
    tasks: (config.tugas?.items || []).map(({ id }) => ({ id })),
    kuesioner: (config.kuesioner?.items || []).map(({ kode, pernyataan }) => ({ kode, pernyataan })),
    followUp: config.followUp || [],
  };
}
function lanBaseUrl(port = 8080) {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) if (net.family === "IPv4" && !net.internal) return `http://${net.address}:${port}`;
  }
  return `http://localhost:${port}`;
}
function renderReport(summary) {
  const rows = summary.successRate.map((row) => `| ${row.tugas} | ${row.berhasil} | ${row.gagal} | ${row.rate == null ? "-" : `${row.rate}%`} |`).join("\n");
  const distribution = Object.entries(summary.distribusiKategori).map(([category, count]) => `- ${category}: ${count}`).join("\n");
  const modes = {};
  for (const row of summary.observation || []) modes[row.modeSesi || "-"] = (modes[row.modeSesi || "-"] || 0) + 1;
  const modeText = Object.entries(modes).map(([mode, count]) => `- ${mode}: ${count}`).join("\n") || "-";
  const followUp = Object.entries(summary.ringkasFollowUp || {}).map(([kode, ringkas]) => {
    if (ringkas.jenis === "skala") return `- ${kode}: rata-rata ${ringkas.rataRata ?? "-"} (${JSON.stringify(ringkas.sebaran)})`;
    if (ringkas.jenis === "teks") return `- ${kode}: ${ringkas.contoh.length ? ringkas.contoh.join(" | ") : "-"}`;
    return `- ${kode}: ${JSON.stringify(ringkas.jumlah)}`;
  }).join("\n") || "-";
  return `# Laporan Usability — DRAFT\n\n> DRAFT: hasil otomatis wajib ditinjau manusia. Angka area-tak-berfungsi perlu ditinjau manual; sebagian dapat berasal dari elemen prototipe yang belum aktif.\n\n## Keberhasilan tugas\n\n| Tugas | Berhasil | Gagal | Success rate |\n|---|---:|---:|---:|\n${rows || "| - | 0 | 0 | - |"}\n\n## Distribusi kategori klik\n\n${distribution}\n\n## Mode sesi\n\n${modeText}\n\n### Jawaban lanjutan\n\n${followUp}\n`;
}
function renderCsv(records, summary) {
  const rows = [["Kode", "Tugas", "Status", "Selesai_via", "Waktu_detik", "Langkah", "Jumlah_kesalahan", "Jarak_hotspot_px", "Kategori_klik", "Navigasi_buntu", "Klik_tanpa_data", "Mode_sesi", "Jalur_cocok", "Input_terisi", "Input_nilai", "Follow_up"]];
  for (const session of records) for (const task of session.tugas || []) {
    const errors = (task.kesalahan_hambatan || []).filter((error) => error.kategori_klik && error.kategori_klik !== "navigasi-buntu" && error.kategori_klik !== "tanpa-data");
    const first = errors[0] || {};
    const input = Array.isArray(task.input) ? task.input : [];
    const terisi = input.map((item) => `${item.nama}=${item.terisi ? "terisi" : "kosong"}`).join(";");
    const nilai = input.filter((item) => String(item.jenis || "").toLowerCase() !== "password").map((item) => `${item.nama}=${item.nilai ?? ""}`).join(";");
    const followUp = Object.entries(task.follow_up || {}).filter(([, value]) => value != null && value !== "").map(([kode, value]) => `${kode}=${value}`).join(";");
    const jalurCocok = task.jalur_cocok === true ? "ya" : task.jalur_cocok === false ? "tidak" : "";
    rows.push([session.kode, task.id, task.status, task.selesai_via, task.waktu_detik, task.jumlah_langkah, task.jumlah_kesalahan, first.jarak_hotspot_px ?? "", first.kategori_klik ?? "", task.jumlah_navigasi_buntu, task.jumlah_klik_tanpa_data, session.mode_sesi || "", jalurCocok, terisi, nilai, followUp]);
  }
  rows.push([], ["DRAFT", "Peringatan: angka area-tak-berfungsi perlu ditinjau manual."]);
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
export function renderAdmin(records, summary, port = 8080, publik = null) {
  const base = lanBaseUrl(port);
  const rows = summary.observation.map((row) => `<tr><td>${escapeHtml(row.partisipan)}</td><td>${escapeHtml(row.tugas)}</td><td>${escapeHtml(row.status)}</td><td>${escapeHtml(row.waktu ?? "-")}</td><td>${escapeHtml(row.langkah ?? "-")}</td><td>${escapeHtml(row.kesalahan)}</td><td>${escapeHtml(row.modeSesi || "-")}</td></tr>`).join("");
  let links = `<p>Tautan sesi: <a href="${base}/?mode=pemula">pemula</a> · <a href="${base}/?mode=expert">expert</a> · <a href="${base}/?mode=freeroam">jelajah bebas</a></p>`;
  if (publik) {
    if (publik.base) {
      const daftar = [...publik.tokenSesi.entries()].map(([token, kode]) => `<li>${escapeHtml(kode)}: <a href="${escapeHtml(`${publik.base}/?t=${token}&mode=pemula`)}">pemula</a> · <a href="${escapeHtml(`${publik.base}/?t=${token}&mode=expert`)}">expert</a> · <a href="${escapeHtml(`${publik.base}/?t=${token}&mode=freeroam`)}">jelajah bebas</a></li>`).join("");
      links = `<p>Penguji: <a href="${escapeHtml(`${publik.base}/admin?t=${publik.tokenAdmin}`)}">buka /admin</a></p><ul>${daftar}</ul><p>Catatan: tautan ini memuat token, jangan disebar.</p>`;
    } else {
      links = "<p>Menunggu URL tunnel...</p>";
    }
  }
  return `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><title>Hasil — DRAFT</title><style>body{max-width:1100px;margin:auto;padding:1rem;font-family:system-ui,sans-serif}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:6px 10px;text-align:left}pre{background:#f4f6f9;padding:.5rem;overflow:auto}</style><body><h1>Hasil Usability (DRAFT)</h1><p>Area-tak-berfungsi perlu ditinjau manual.</p>${links}<p><a href="/">Harness</a> · <a href="/admin.csv">Unduh CSV</a></p><table><thead><tr><th>Partisipan</th><th>Tugas</th><th>Status</th><th>Waktu (detik)</th><th>Langkah</th><th>Kesalahan</th><th>Mode sesi</th></tr></thead><tbody>${rows || "<tr><td colspan=7>Belum ada data.</td></tr>"}</tbody></table><h2>Distribusi klik</h2><pre>${escapeHtml(JSON.stringify(summary.distribusiKategori, null, 2))}</pre><p>${records.length} sesi</p></body></html>`;
}

export function barisTautanSlot(base, token, kode) {
  return [
    `${kode}: ${base}/?t=${token}&mode=pemula`,
    `${kode} (jelajah bebas): ${base}/?t=${token}&mode=freeroam`,
  ];
}
export function daftarTautanHtml(base, tokenSesi) {
  const items = [...tokenSesi.entries()].map(([token, kode]) => {
    const t = encodeURIComponent(token);
    return `<li>${escapeHtml(kode)}: <a href="${escapeHtml(`${base}/?t=${t}&mode=pemula`)}">pemula</a> · <a href="${escapeHtml(`${base}/?t=${t}&mode=expert`)}">expert</a> · <a href="${escapeHtml(`${base}/?t=${t}&mode=freeroam`)}">jelajah bebas</a></li>`;
  }).join("");
  return `<ul>${items}</ul>`;
}

function cetakTautanPublik(server, base) {
  const { tokenAdmin, tokenSesi } = server.publik;
  console.log("Tautan peserta (satu per peserta, jangan disebar bebas):");
  for (const [token, kode] of tokenSesi) for (const baris of barisTautanSlot(base, token, kode)) console.log(`  ${baris}`);
  console.log(`Penguji: ${base}/admin?t=${tokenAdmin}`);
}
function cetakNotice() {
  console.log("Catatan penting:");
  console.log("  1. Laptop jangan tidur: Windows `powercfg /change standby-timeout-ac 0`; di WSL matikan sleep lewat pengaturan.");
  console.log("  2. Koneksi internet harus tetap hidup selama sesi; tunnel mati berarti tautan mati.");
  console.log("  3. Jangan restart server: URL tunnel akan berubah dan semua tautan yang sudah dibagikan mati.");
  console.log("  4. Tunggu 10-15 detik sebelum membuka tautan. Percobaan pertama bisa balas \"tidak dapat dijangkau\"");
  console.log("     atau DNS probe (record tunnel belum matang); muat ulang setelahnya dan halaman akan terbuka.");
}

export function pathHasil(config, bawaan) {
  const hasil = config?.server?.hasil;
  if (hasil === undefined) return path.resolve(ROOT, bawaan);
  if (path.isAbsolute(hasil)) throw new Error(`config.server.hasil harus relatif, bukan absolut: "${hasil}"`);
  return path.resolve(ROOT, hasil);
}
export function createServer({ resultsPath, prototypeDir = "public", configPath = "config.json", mapPath, dataDir, port = 8080, publicMode = false } = {}) {
  const configFile = path.resolve(ROOT, configPath);
  const prototypeRoot = path.resolve(ROOT, prototypeDir);
  const config = jsonFile(configFile, "config.json");
  const resultsFile = path.resolve(resultsPath ?? pathHasil(config, "data/results.json"));
  if (config.publik && config.publik.sumber !== undefined && config.publik.sumber !== "cloudflared") throw new Error(`config.publik.sumber tidak dikenal: "${config.publik.sumber}". Hanya "cloudflared" yang didukung.`);
  const publik = { base: null, tokenAdmin: "", tokenSesi: new Map() };
  if (publicMode) {
    publik.tokenAdmin = buatToken();
    for (const kode of slotPeserta(config)) publik.tokenSesi.set(buatToken(), kode);
  }
  const candidateMapPath = mapPath ? path.resolve(ROOT, mapPath) : [path.join(prototypeRoot, "prototype-map.json"), path.join(prototypeRoot, "map.json")].find((candidate) => {
    try { readFileSync(candidate); return true; } catch { return false; }
  });
  if (!candidateMapPath) throw new Error(`Peta prototipe tidak ditemukan di ${prototypeRoot}.`);
  const prototypeMap = jsonFile(candidateMapPath, "prototype-map.json");
  const frames = prototypeMap.frames || [];
  if (!frames.length) throw new Error("Peta prototipe kosong: tidak ada frame.");
  if (!frames.some((frame) => (frame.hotspots || []).length)) throw new Error("Peta prototipe tidak memiliki hotspot.");

  const outputDir = path.resolve(dataDir || path.dirname(resultsFile));
  let writeChain = Promise.resolve();
  const readRecords = async () => {
    try {
      const records = JSON.parse(await fs.readFile(resultsFile, "utf8"));
      return Array.isArray(records) ? records : [];
    } catch (error) {
      if (error.code !== "ENOENT") throw new Error(`Data sesi rusak: ${error.message}`);
      return [];
    }
  };
  const summaryFor = (records) => computeSummary(records, contextFrom(config));
  async function writeExports(records) {
    const summary = summaryFor(records);
    await fs.mkdir(outputDir, { recursive: true });
    await Promise.all([
      fs.writeFile(path.join(outputDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8"),
      fs.writeFile(path.join(outputDir, "laporan.md"), renderReport(summary), "utf8"),
    ]);
    return summary;
  }
  async function persist(records) {
    await fs.mkdir(path.dirname(resultsFile), { recursive: true });
    const tempFile = `${resultsFile}.${process.pid}.tmp`;
    await fs.writeFile(tempFile, `${JSON.stringify(records, null, 2)}\n`, "utf8");
    await fs.rename(tempFile, resultsFile);
  }

  const server = http.createServer((req, res) => {
    (async () => {
      const url = new URL(req.url, "http://localhost");
      const pathname = url.pathname;
      if (publicMode) {
        const token = parseToken(req, url);
        const tokenSah = Boolean(token) && (token === publik.tokenAdmin || publik.tokenSesi.has(token));
        if (tokenSah && url.searchParams.has("t")) res.setHeader("set-cookie", `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`);
        const ruteAdmin = pathname === "/admin" || pathname === "/admin.csv" || pathname === "/api/summary" || pathname === "/api/report";
        if (ruteAdmin && token !== publik.tokenAdmin) return sendJson(res, 401, { error: "Perlu token penguji." });
      }
      if (pathname === "/api/whoami" && req.method === "GET") {
        if (!publicMode) return sendJson(res, 200, { publik: false });
        const token = parseToken(req, url);
        const kode = token ? publik.tokenSesi.get(token) : null;
        if (!kode) return sendJson(res, 401, { error: "Perlu token peserta." });
        return sendJson(res, 200, { publik: true, kode });
      }
      if (pathname === "/api/config" && req.method === "GET") return sendJson(res, 200, config);
      if (pathname === "/api/prototype" && req.method === "GET") return sendJson(res, 200, prototypeMap);
      if (pathname === "/api/report" && req.method === "GET") {
        await writeChain;
        const records = await readRecords();
        return sendJson(res, 200, {
          meta: {
            aplikasi: config.aplikasi,
            deskripsi: config.deskripsi,
            jumlahPartisipan: slotPeserta(config).length,
            modeDefault: config.modeSesi || "expert",
            tanggal: new Date().toISOString(),
            publik: publicMode,
          },
          tugas: config.tugas?.items || [],
          kuesioner: config.kuesioner?.items || [],
          followUp: config.followUp || [],
          records,
          summary: summaryFor(records),
        });
      }
      if (pathname === "/api/state" && req.method === "GET") {
        const records = await readRecords();
        if (publicMode) {
          const token = parseToken(req, url);
          const slot = token ? publik.tokenSesi.get(token) : null;
          if (!slot) return sendJson(res, 401, { error: "Perlu token peserta." });
          return sendJson(res, 200, { sessions: records.filter((record) => record.kode === slot).map(({ kode, percobaan }) => ({ kode, percobaan: percobaan || 1 })) });
        }
        return sendJson(res, 200, { sessions: records.map(({ kode, percobaan }) => ({ kode, percobaan: percobaan || 1 })) });
      }
      if (pathname === "/api/state" && req.method === "POST") {
        let slotToken = null;
        if (publicMode) {
          const token = parseToken(req, url);
          slotToken = token ? publik.tokenSesi.get(token) : null;
          if (!slotToken) return sendJson(res, 401, { error: "Perlu token peserta." });
        }
        const contentType = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
        if (contentType !== "application/json") return sendJson(res, 415, { error: "Content-Type harus application/json." });
        let payload;
        try { payload = JSON.parse(await readBody(req)); }
        catch (error) { return sendJson(res, error.status || 400, { error: error.status ? error.message : "JSON tidak valid." }); }
        if (!payload || typeof payload !== "object" || Array.isArray(payload) || typeof payload.kode !== "string" || !payload.kode.trim() || typeof payload.mulai !== "string" || !payload.mulai.trim()) {
          return sendJson(res, 400, { error: "Body sesi wajib berupa objek dengan kode dan waktu mulai." });
        }
        if (slotToken && slotToken !== payload.kode) return sendJson(res, 403, { error: `Token ini milik sesi ${slotToken}, bukan ${payload.kode}.` });
        let result;
        const operation = writeChain.then(async () => {
          const records = await readRecords();
          const existing = records.find((record) => record.kode === payload.kode && record.mulai === payload.mulai);
          if (existing) { result = { duplicate: true, percobaan: existing.percobaan || 1 }; return; }
          const percobaan = records.filter((record) => record.kode === payload.kode).reduce((max, record) => Math.max(max, Number(record.percobaan) || 0), 0) + 1;
          records.push({ ...payload, percobaan });
          await persist(records);
          const summary = summaryFor(records);
          await fs.mkdir(outputDir, { recursive: true });
          await Promise.all([
            fs.writeFile(path.join(outputDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8"),
            fs.writeFile(path.join(outputDir, "laporan.md"), renderReport(summary), "utf8"),
          ]);
          result = { duplicate: false, percobaan };
        });
        writeChain = operation.catch((error) => { console.error("Gagal menyimpan sesi:", error); });
        await operation;
        return result ? sendJson(res, 200, { ok: true, ...result }) : sendJson(res, 500, { error: "Gagal menyimpan sesi." });
      }
      if (pathname === "/api/summary" && req.method === "GET") {
        await writeChain;
        const records = await readRecords();
        return sendJson(res, 200, await writeExports(records));
      }
      if ((pathname === "/admin" || pathname === "/admin.csv") && req.method === "GET") {
        const records = await readRecords();
        const summary = summaryFor(records);
        if (pathname === "/admin") return send(res, 200, renderAdmin(records, summary, port, publicMode ? publik : null), "text/html; charset=utf-8");
        return send(res, 200, renderCsv(records, summary), "text/csv; charset=utf-8", { "content-disposition": 'attachment; filename="usability-hasil.csv"' });
      }
      if (req.method !== "GET" && req.method !== "HEAD") return sendJson(res, 405, { error: "Metode tidak didukung." });
      const prefix = pathname.startsWith("/public/") ? pathname.slice("/public".length) : pathname.startsWith("/frames/") ? pathname : pathname === "/" ? "/index.html" : null;
      if (!prefix) return sendJson(res, 404, { error: "Tidak ditemukan." });
      let decoded;
      try { decoded = decodeURIComponent(prefix); } catch { return sendJson(res, 400, { error: "Path tidak valid." }); }
      const root = decoded.startsWith("/frames/") ? prototypeRoot : path.join(ROOT, "public");
      const filePath = path.resolve(root, `.${decoded}`);
      const relative = path.relative(root, filePath);
      if (relative.startsWith("..") || path.isAbsolute(relative)) return sendJson(res, 404, { error: "Tidak ditemukan." });
      try {
        const bytes = await fs.readFile(filePath);
        return send(res, 200, req.method === "HEAD" ? "" : bytes, MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream", { "cache-control": "no-cache" });
      } catch { return sendJson(res, 404, { error: "Tidak ditemukan." }); }
    })().catch((error) => {
      console.error("Handler error:", error);
      if (!res.headersSent) sendJson(res, 500, { error: "Kesalahan server." });
      else res.end();
    });
  });
  server.publik = publik;
  server.setPublicBase = (url) => { publik.base = url; };
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const server = createServer(options);
    server.listen(options.port, "0.0.0.0", () => console.log(`Harness siap di http://0.0.0.0:${options.port}`));
    if (options.publicMode) {
      let stop = () => {};
      let base = process.env.PUBLIC_BASE || null;
      if (!base) {
        const hasil = await startTunnel({ port: options.port });
        base = hasil.url;
        stop = hasil.stop;
        if (!base) {
          console.log("cloudflared tidak ditemukan atau gagal. Jalankan salah satu perintah manual ini, lalu pakai URL yang dicetak:");
          console.log(perintahManual(options.port));
        }
      }
      if (base) {
        server.setPublicBase(base);
        cetakTautanPublik(server, base);
      }
      cetakNotice();
      process.on("SIGINT", () => { stop(); process.exit(0); });
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
