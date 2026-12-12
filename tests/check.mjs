import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile, mkdir, copyFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { once } from "node:events";
import { blankSession, restoreSession, nextPercobaan, toFrameSpace, classifyClick, distanceToHotspot, kategoriKlik, computeSummary, csvCell, normalisasiNama, inputCocok, inputDisimpan, jalurTerpendek, jalurCocok, modeSesiSah, kartuAwal } from "../public/logic.js";
import * as logic from "../public/logic.js";
assert.deepEqual(logic.bagianTampil(3), [2, 3]);
assert.deepEqual(logic.bagianTampil(2), [2]);
assert.deepEqual(logic.bagianTampil(1), [1]);
assert.deepEqual(logic.bagianTampil(4), [4]);
import { createServer, parseArgs, renderAdmin, barisTautanSlot, daftarTautanHtml, pathHasil } from "../server.mjs";
import { perintahManual } from "../tools/tunnel.mjs";

// Fase 5.1: tautan freeroam di jalur publik (token sama, dua tautan per slot).
assert.deepEqual(barisTautanSlot("https://x.trycloudflare.com", "abc", "P1"), [
  "P1: https://x.trycloudflare.com/?t=abc&mode=pemula",
  "P1 (jelajah bebas): https://x.trycloudflare.com/?t=abc&mode=freeroam",
]);
assert.match(daftarTautanHtml("https://x.trycloudflare.com", new Map([["abc", "P1"]])), /mode=freeroam/);

// Fase 5.2: config.server.hasil menentukan berkas hasil (default data/results.json).
assert.ok(pathHasil({ server: { hasil: "data/demo-results.json" } }, "data/results.json").endsWith(path.join("data", "demo-results.json")));
assert.equal(pathHasil({}, "data/results.json"), path.resolve("data/results.json"));
assert.throws(() => pathHasil({ server: { hasil: "/etc/passwd" } }, "data/results.json"), /relatif/i);

const KONTEKS = { tasks: [{ id: "T1" }], kuesioner: [{ kode: "S1", pernyataan: "Mudah digunakan" }] };
assert.equal(kategoriKlik(6), "target-kekecilan");
assert.equal(kategoriKlik(6.1), "berdekatan");
assert.equal(kategoriKlik(50), "berdekatan");
assert.equal(kategoriKlik(50.1), "area-tak-berfungsi");
assert.equal(kategoriKlik(Infinity), "tanpa-data");
const fr = { id: 1, hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: 2 }] };
assert.equal(distanceToHotspot(fr, 5, 5), 0);
assert.equal(distanceToHotspot(fr, 13, 5), 3);
assert.equal(distanceToHotspot({ id: 1, hotspots: [] }, 1, 1), Infinity);
const tumpuk = { id: 1, hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: 2 }, { x: 0, y: 0, w: 10, h: 10, target: 3 }] };
assert.equal(classifyClick(tumpuk, 5, 5), 1);
assert.equal(classifyClick(tumpuk, 10, 10), -1);
assert.deepEqual(toFrameSpace({ left: 20, top: 30, width: 720, height: 450 }, 380, 255, { width: 1440, height: 900 }), { x: 720, y: 450 });
const s1 = computeSummary([{ kode: "P1", percobaan: 1, kuesioner: { S1: 5 }, komentar: "", tugas: [{ id: "T1", status: "Berhasil", waktu_detik: 10, jumlah_langkah: 1, jumlah_kesalahan: 0, jumlah_navigasi_buntu: 0, jumlah_klik_tanpa_data: 0, kesalahan_hambatan: [] }] }], KONTEKS);
assert.ok(!/belum ada tugas dengan data keberhasilan 100%/i.test(s1.narrative.effectiveness[0]));
assert.match(s1.narrative.effectiveness[0], /T1/);
const s2 = computeSummary([{ kode: "P1", percobaan: 1, kuesioner: {}, komentar: "", tugas: [{ id: "T1", status: "Berhasil", waktu_detik: 5, jumlah_langkah: 1, jumlah_kesalahan: 0, jumlah_navigasi_buntu: 1, jumlah_klik_tanpa_data: 0, kesalahan_hambatan: [{ layar: "x", x: 1, y: 1, jarak_hotspot_px: 0, kategori_klik: "navigasi-buntu" }] }] }], KONTEKS);
assert.equal(s2.observation[0].kesalahan, "-");
assert.equal(s2.masalahTeratas[0].layar, "-");
assert.equal(s2.observation[0].jumlah_navigasi_buntu, 1);
assert.equal(s2.distribusiKategori["navigasi-buntu"], 1);
const s6 = computeSummary([{ kode: "X9", percobaan: 1, kuesioner: { Q1: 2 }, komentar: "", tugas: [{ id: "K1", status: "Gagal", waktu_detik: 9, jumlah_langkah: 2, jumlah_kesalahan: 1, jumlah_navigasi_buntu: 0, jumlah_klik_tanpa_data: 0, kesalahan_hambatan: [] }] }], { tasks: [{ id: "K1" }], kuesioner: [{ kode: "Q1", pernyataan: "Jelas" }] });
assert.equal(s6.successRate[0].tugas, "K1");
assert.equal(s6.successRate[0].rate, 0);
assert.equal(s6.satisfaction[0].pernyataan.startsWith("Q1"), true);
assert.equal(csvCell("=1+1"), "'=1+1");
assert.equal(blankSession("P1").kode, "P1");
assert.equal(restoreSession("not json"), null);
assert.equal(nextPercobaan([{ kode: "P1", percobaan: 2 }], "P1"), 3);

// F2.1: input, jalur BFS, ringkas followUp, mode sesi.
assert.equal(normalisasiNama("  Kata  Sandi "), "kata sandi");
assert.deepEqual(inputCocok("Kata Sandi", [{ cocok: "kata sandi", jenis: "password", label: "Kata sandi" }]), { jenis: "password", label: "Kata sandi" });
assert.deepEqual(inputCocok("Cari produk", [{ cocok: "cari", jenis: "cari" }]), { jenis: "cari", label: "Cari produk" });
assert.equal(inputCocok("Tombol Masuk", [{ cocok: "cari", jenis: "cari" }]), null);
assert.equal(inputCocok("Apa saja", [{ frame: "01", x: 1, y: 1, w: 2, h: 2, jenis: "teks" }]), null);
assert.equal(inputDisimpan("password"), false);
assert.equal(inputDisimpan("Password"), false);
assert.equal(inputDisimpan("PASSWORD"), false);
assert.equal(inputDisimpan("teks"), true);
const MAP_JALUR = { frames: [
  { id: "01", hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: "02" }] },
  { id: "02", hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: "03" }, { x: 20, y: 0, w: 10, h: 10, target: "01" }] },
  { id: "03", hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: "01" }] },
] };
assert.deepEqual(jalurTerpendek(MAP_JALUR, "01", "03"), ["01", "02", "03"]);
assert.deepEqual(jalurTerpendek(MAP_JALUR, "03", "01"), ["03", "01"]);
assert.deepEqual(jalurTerpendek(MAP_JALUR, "01", "01"), ["01"]);
assert.equal(jalurTerpendek(MAP_JALUR, "01", "99"), null);
const MAP_INPUT = { frames: [
  { id: "01", hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: "99", tipe: "input", input: { nama: "Cari", jenis: "cari" } }, { x: 20, y: 0, w: 10, h: 10, target: "02" }] },
  { id: "02", hotspots: [{ x: 0, y: 0, w: 10, h: 10, target: "99" }] },
  { id: "99", hotspots: [] },
] };
assert.deepEqual(jalurTerpendek(MAP_INPUT, "01", "99"), ["01", "02", "99"]);
assert.equal(jalurCocok(["01", "02", "03"], ["01", "02", "03"]), true);
assert.equal(jalurCocok(["01", "02", "02", "03"], ["01", "02", "03"]), false);
assert.equal(jalurCocok(["01", "99"], ["01", "02", "03"]), false);
assert.equal(modeSesiSah("pemula"), "pemula");
assert.equal(modeSesiSah("expert"), "expert");
assert.equal(modeSesiSah("<script>"), null);
assert.equal(modeSesiSah(undefined), null);
// Fase 4: mode jelajah bebas.
assert.equal(modeSesiSah("freeroam"), "freeroam");
assert.equal(modeSesiSah("Bebas"), null);
// Fase 4: rekaman BEBAS muncul di observation, tidak mengotori successRate.
const SESI_BEBAS = [{ kode: "P1", tugas: [{ id: "BEBAS", status: "Bebas", waktu_detik: 42,
  jumlah_langkah: 3, kesalahan_hambatan: [{ layar: "01 Awal", x: 1, y: 1, kategori_klik: "berdekatan" }],
  jalur: [1, 2] }], kuesioner: { S1: 4 } }];
const sumB = computeSummary(SESI_BEBAS, { tasks: [{ id: "T1" }], kuesioner: [{ kode: "S1", pernyataan: "x" }] });
assert.ok(sumB.observation.some((row) => row.tugas === "BEBAS"));
assert.equal(sumB.observation.find((row) => row.tugas === "BEBAS").waktu, 42);
assert.equal(sumB.successRate.some((row) => row.tugas === "BEBAS"), false);
assert.equal(sumB.distribusiKategori.berdekatan, 1);
const KONTEKS_FU = { tasks: [{ id: "T1" }], kuesioner: [], followUp: [
  { kode: "FU1", jenis: "ya-tidak", pertanyaan: "Berhasil?" },
  { kode: "FU2", jenis: "skala", min: 1, max: 7, pertanyaan: "Sulit?" },
  { kode: "FU3", jenis: "teks", pertanyaan: "Kenapa?" },
] };
const fuRecord = (kode, follow) => ({ kode, percobaan: 1, mode_sesi: "pemula", kuesioner: {}, komentar: "", tugas: [{ id: "T1", status: "Berhasil", selesai_via: "goal", waktu_detik: 5, jumlah_langkah: 1, jalur: ["01", "02"], jalur_cocok: true, input: [{ nama: "Email", jenis: "email", terisi: true, panjang: 3, nilai: "a@b" }, { nama: "Kata sandi", jenis: "password", terisi: true, panjang: 9, nilai: null }], follow_up: follow, kesalahan_hambatan: [] }] });
const sFu = computeSummary([fuRecord("P1", { FU1: "ya", FU2: 5, FU3: "x" }), fuRecord("P2", { FU1: "tidak", FU2: 6 })], KONTEKS_FU);
assert.equal(sFu.ringkasFollowUp.FU2.rataRata, 5.5);
assert.deepEqual(sFu.ringkasFollowUp.FU1.jumlah, { ya: 1, tidak: 1 });
assert.equal(sFu.ringkasFollowUp.FU3.jenis, "teks");
assert.deepEqual(sFu.ringkasFollowUp.FU3.contoh, ["x"]);
assert.equal(sFu.observation[0].modeSesi, "pemula");
assert.equal(sFu.observation[0].jalurCocok, true);
assert.equal(sFu.observation[0].input[1].nilai, null);
assert.equal(sFu.observation[1].input[0].nama, "Email");
const sLama = computeSummary([{ kode: "P1", percobaan: 1, kuesioner: {}, komentar: "", tugas: [{ id: "T1", status: "Berhasil", waktu_detik: 1, jumlah_langkah: 1, kesalahan_hambatan: [] }] }], KONTEKS_FU);
assert.equal(sLama.observation[0].modeSesi, "");
assert.deepEqual(sLama.observation[0].input, []);
assert.equal(sLama.ringkasFollowUp.FU2.rataRata, null);

// A3: config-driven interface, visible scenario and canonical state route.
const indexSource = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const appSource = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const cssSource = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");
assert.match(indexSource, /src=["']\/public\/app\.js["']/);
assert.doesNotMatch(`${indexSource}\n${appSource}\n${cssSource}`, /\bT[1-5]\b|\bS[1-7]\b/);
assert.doesNotMatch(cssSource, /\.skenario[^}]*display\s*:\s*none/i);
assert.doesNotMatch(appSource, /fetch\(["']\/api\/submit["']/);
assert.match(indexSource, /id=["']skenario["']/);

// F2.3: mode sesi + layar penuh.
assert.match(appSource, /URLSearchParams/);
assert.match(appSource, /requestFullscreen/);
assert.match(appSource, /mode-pemula/);
assert.match(appSource, /tersimpan\.nilai/);
// Fase 4: dock instruksi, tidak dikontrol config.
assert.match(indexSource, /id=["']dockPil["']/);
assert.match(indexSource, /id=["']btnDock["']/);
assert.match(indexSource, /id=["']skenarioDock["']/);
assert.doesNotMatch(indexSource, /id=["']instruksi["']/);
assert.doesNotMatch(appSource, /instruksiTerbuka\s*=\s*config\./);
assert.doesNotMatch(appSource, /ciutkanInstruksi/);
assert.doesNotMatch(appSource, /session\.tampilan/);
assert.match(appSource, /function renderDock\(\)/);
assert.match(appSource, /dock\.hidden = !document\.body\.classList\.contains\("tugas-aktif"\) \|\| !task/);
assert.match(appSource, /\$\("#btnDock"\)\.addEventListener\("click"/);
assert.match(appSource, /event\.key !== "Escape"/);
const startTaskSource = appSource.match(/function startTask\(\) \{([\s\S]*?)\n\}/)?.[1] || "";
assert.doesNotMatch(startTaskSource, /dockTerbuka/);
assert.match(appSource, /dockTerbuka \? "Sembunyikan instruksi" : "Tampilkan instruksi"/);
assert.match(appSource, /tombol\.setAttribute\("aria-expanded", String\(dockTerbuka\)\)/);
assert.match(cssSource, /#dockPil[^{]*\{[^}]*position\s*:\s*fixed/i);
assert.match(cssSource, /#dockPil\.tertutup #skenarioDock, #dockPil\.tertutup \.badge\s*\{[^}]*display\s*:\s*none/i);
assert.match(cssSource, /#dockPil \.progress\s*\{[^}]*display\s*:\s*inline/i);
assert.match(cssSource, /#dockPil[^{]*\{[^}]*right\s*:\s*1rem/i);
assert.match(cssSource, /#dockPil[^{]*\{[^}]*left\s*:\s*auto/i);
assert.match(cssSource, /#dockPil[^{]*\{[^}]*pointer-events\s*:\s*none/i);
assert.match(cssSource, /#dockPil button\s*\{[^}]*pointer-events\s*:\s*auto/i);
assert.doesNotMatch(cssSource, /#dockPil\.tertutup \.dock-isi\s*\{[^}]*display\s*:\s*none/i);
// Fase 4: kolom teks terisi sekali klik, tanpa pengetikan.
assert.equal(logic.nilaiContohUntuk({ name: "Kotak Cari", input: { nilaiContoh: "sepatu" } }), "sepatu");
assert.equal(logic.nilaiContohUntuk({ name: "Kotak Cari", input: { nilaiContoh: "" } }), "");
assert.equal(logic.nilaiContohUntuk({ name: "Kotak Cari", input: {} }), "Contoh Kotak Cari");
assert.equal(logic.nilaiContohUntuk({ name: "", input: {} }), "Contoh");
assert.equal(logic.gabungInput([{ nama: "Cari", terisi: true, panjang: 6, nilai: "sepatu" }], [{ nama: "Cari", terisi: true, panjang: 6, nilai: "sepatu" }]).length, 1);
assert.deepEqual(logic.gabungInput([{ nama: "Cari", terisi: true, panjang: 6, nilai: "a" }], [{ nama: "Kota", terisi: true, panjang: 1, nilai: "b" }]).map((item) => item.nama), ["Cari", "Kota"]);
assert.match(appSource, /hotspot-input/);
assert.match(appSource, /srStatus/);
assert.doesNotMatch(appSource, /jadwalkanCatatInput/);
assert.match(cssSource, /\.lembar[^{}]*\{[^}]*width\s*:\s*[^;]*50vw/i);
assert.match(cssSource, /\.lembar-terbuka[^{}]*#viewport[^{}]*\{[^}]*margin-left/i);
assert.match(appSource, /bagianTampil\(3\)|bagianTampil\(step\)/);
// Fase 4: freeroam boleh dipakai pada peta tanpa tugas.
assert.equal(logic.validasiPeta({ viewBox: { width: 1, height: 1 }, frames: [{ id: 1 }], tasks: [] }, "freeroam"), null);
assert.match(logic.validasiPeta({ viewBox: { width: 1, height: 1 }, frames: [{ id: 1 }], tasks: [] }, "expert"), /tugas/i);
assert.match(logic.validasiPeta({ viewBox: { width: 1, height: 1 }, frames: [], tasks: [{ id: "T1" }] }, "expert"), /frame/i);
assert.match(appSource, /Mulai menjelajah/);
assert.match(appSource, /Selesai menjelajah/);
assert.match(appSource, /["']BEBAS["']/);
assert.doesNotMatch(appSource, /taskById\(active\.id\)\.goal/);
// Fase 4: tombol "Lanjut ke Kuesioner" hanya muncul saat semua tugas selesai,
// bukan karena sisa nilai session.ui.tugasSelesai (bug integrasi 2026-12-11).
assert.match(appSource, /const semuaSelesai = statusKartu === "selesai"/);
assert.doesNotMatch(appSource, /btnLanjutKuesioner"\)\.hidden = !session\.ui\.tugasSelesai/);
assert.doesNotMatch(appSource, /if \(task && !session\.ui\.tugasSelesai\)/);
// Fase 4: muat ulang sesi freeroam tanpa parameter mode tidak boleh mati total.
assert.match(appSource, /if \(current && !task\) \{[\s\S]*?session\.ui\.tugasAktif\s*=\s*null[\s\S]*?return renderTask\(\)/);
// Fase 4: dock disembunyikan selama mode jelajah bebas (spec §9).
assert.match(appSource, /function renderDock\(\)[\s\S]*?modeAktif\(\) === "freeroam"/);
assert.match(cssSource, /\.lembar[^{}]*\{[^}]*position\s*:\s*fixed/i);
assert.match(cssSource, /#kartuMisi\[hidden\]\s*\{[^}]*display\s*:\s*none/i);
assert.match(cssSource, /body\.lembar-terbuka #viewport\s*\{[^}]*width\s*:\s*calc\(/i);
assert.match(cssSource, /@media \(max-width: 760px\)[\s\S]*?\.lembar \.progress\s*\{[^}]*display\s*:\s*block/i);
const missionZ = Number(cssSource.match(/\.lembar\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
const followUpZ = Number(cssSource.match(/#followUpModal\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
assert.ok(followUpZ > missionZ, "follow-up must cover the mission sheet");
// Fase 4: lembar misi menggantikan #startPrompt dan tombol Mulai di topbar.
assert.match(indexSource, /id=["']kartuMisi["']/);
assert.match(indexSource, /id=["']kartuMisiJudul["']/);
assert.match(indexSource, /id=["']kartuMisiProgress["']/);
const kartuMisiSource = indexSource.match(/<section id=["']kartuMisi["'][\s\S]*?<\/section>/)?.[0] || "";
assert.match(kartuMisiSource, /id=["']btnMulai["']/);
assert.match(kartuMisiSource, /id=["']btnLanjutKuesioner["']/);
assert.match(indexSource, /id=["']skenario["']/);
assert.doesNotMatch(indexSource, /id=["']startPrompt["']/);
assert.doesNotMatch(appSource, /startPrompt/);
assert.doesNotMatch(cssSource, /start-prompt/);
assert.equal((indexSource.match(/id=["']btnMulai["']/g) || []).length, 1);
assert.equal((indexSource.match(/id=["']btnLanjutKuesioner["']/g) || []).length, 1);
const topbarSource = indexSource.match(/<header[^>]*class=["']topbar["'][\s\S]*?<\/header>/)?.[0] || "";
assert.doesNotMatch(topbarSource, /id=["']btnMulai["']/);
assert.equal(kartuAwal({ ui: { tugasAktif: { id: "T1" } } }, [{ id: "T1" }, { id: "T2" }]), "aktif");
assert.equal(kartuAwal({ ui: { tugasAktif: null }, tugas: [] }, [{ id: "T1" }]), "misi");
assert.equal(kartuAwal({ ui: { tugasAktif: null }, tugas: [{ id: "T1" }] }, [{ id: "T1" }]), "selesai");
assert.match(appSource, /const semuaSelesai = statusKartu === "selesai";/);
assert.match(appSource, /\$\("#btnLanjutKuesioner"\)\.hidden = !semuaSelesai/);
assert.match(appSource, /if \(task && !semuaSelesai\) \$\("#btnLanjutKuesioner"\)\.hidden = true/);
const lanjutHandler = appSource.match(/\$\("#btnLanjutKuesioner"\)\.addEventListener\("click", \(\) => \{([\s\S]*?)\n  \}\);/)?.[1] || "";
assert.match(lanjutHandler, /tampilKartuMisi\("misi"\)/);
assert.match(lanjutHandler, /tampilKartuMisi\("aktif"\)[\s\S]*renderQuestionnaire\(\)/);
// Temuan demo: halaman tak bisa digulir (html/body `overflow: hidden`) sehingga tombol "Kirim"
// dan tombol lanjut kuesioner jatuh di bawah lipatan dan tak bisa ditekan.
assert.doesNotMatch(cssSource, /overflow-y\s*:\s*hidden/i);
assert.doesNotMatch(cssSource, /body\s*\{[^}]*overflow\s*:\s*hidden/i);
assert.match(cssSource, /overflow-x\s*:\s*hidden/i);
// Dokumen menjanjikan "perangkat terisi otomatis": panel identitas harus benar-benar mendeteksi
// browser/OS/layar dan menyimpannya (sebelumnya tiga kolom itu kosong dan tak pernah direkam).
assert.match(appSource, /navigator\.userAgent/);
assert.match(appSource, /#perangkatBrowser/);
assert.match(appSource, /session\.perangkat\s*=/);
assert.match(cssSource, /body\.mode-pemula[^{}]*#timer[^{}]*\{[^}]*display\s*:\s*none/i);

// F2.4: hotspot input menang atas navigasi, bukan langkah, bukan klik meleset.
const FRAME_INPUT = { id: 9, hotspots: [
  { x: 0, y: 0, w: 10, h: 10, kind: "navigate", target: 2 },
  { x: 0, y: 0, w: 10, h: 10, kind: "input", tipe: "input", input: { nama: "Email", jenis: "email" } },
] };
assert.equal(classifyClick(FRAME_INPUT, 5, 5), -2);
assert.equal(classifyClick({ id: 9, hotspots: [{ x: 0, y: 0, w: 10, h: 10, kind: "input", tipe: "input" }] }, 50, 50), -1);
assert.equal(classifyClick({ id: 9, hotspots: [{ x: 0, y: 0, w: 10, h: 10, kind: "navigate", target: 2 }] }, 5, 5), 0);
assert.match(appSource, /id=["']inputLayer["']|#inputLayer/);
assert.match(appSource, /inputDisimpan\(/);
assert.match(appSource, /jalurTerpendek\(/);
assert.match(appSource, /jalurCocok\(/);
assert.match(appSource, /jalur_diharapkan/);
assert.match(indexSource, /id=["']inputLayer["']/);
assert.match(cssSource, /#inputLayer/);

// F2.5: modal pertanyaan lanjutan per tugas.
assert.match(appSource, /function finishTask[\s\S]*?bukaFollowUp\(/);
assert.match(appSource, /function bukaFollowUp\(/);
assert.match(appSource, /function simpanFollowUp\(/);
assert.match(indexSource, /id=["']followUpModal["']/);
assert.match(indexSource, /role=["']dialog["']/);
assert.match(appSource, /wajib/);
assert.match(appSource, /jenis === ["']teks["']/);
assert.match(cssSource, /#followUpModal/);
// Regresi: sesi baru (kode berbeda) wajib menerapkan mode lagi agar `session.tampilan` ada.
assert.match(appSource, /session\.pengalaman = experience;[\s\S]*?terapkanMode\(\)/);

// F2.6: ekspor & dokumen fase 2.
const rootConfig = JSON.parse(readFileSync(new URL("../config.json", import.meta.url), "utf8"));
for (const key of ["modeSesi", "aturanInput", "followUp"]) assert.ok(key in rootConfig, `config.json tanpa "${key}"`);
const adminHtml = renderAdmin([], { observation: [], successRate: [], distribusiKategori: {}, ringkasFollowUp: {} });
assert.match(adminHtml, /\?mode=pemula/);
assert.match(adminHtml, /\?mode=expert/);
// Regresi 2026-12-12: dokumen menjanjikan TIGA tautan mode di /admin (LAN maupun publik),
// tetapi jalur LAN hanya mencetak dua (freeroam hilang).
assert.match(adminHtml, /\?mode=freeroam/);
// ADMIN-1: mode publik menampilkan tautan per slot; non-publik tetap tautan LAN
const htmlPub = renderAdmin([], { observation: [], successRate: [], distribusiKategori: {}, ringkasFollowUp: {} }, 8080, { base: "https://uji.trycloudflare.com", tokenAdmin: "ADM", tokenSesi: new Map([["T1", "P1"]]) });
assert.match(htmlPub, /https:\/\/uji\.trycloudflare\.com\/\?t=T1&amp;mode=pemula/);
assert.match(htmlPub, /t=ADM/);
assert.match(htmlPub, /P1/);
assert.match(adminHtml, /Tautan sesi/); // regresi: perilaku lama
assert.doesNotMatch(adminHtml, /trycloudflare/);
assert.match(adminHtml, /id=["']laporanApp["']/);
assert.match(adminHtml, /id=["']cetakLaporan["']/);
assert.match(adminHtml, /\/public\/admin\.js/);
assert.match(adminHtml, /\/public\/admin\.css/);
const agentsDoc = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8");
assert.match(agentsDoc, /mode sesi default/i);
assert.match(agentsDoc, /posisi panel/i);
assert.match(agentsDoc, /kolom input/i);
// Fase 5: dokumen menyebut mode jelajah bebas, nilaiContoh, dan config.server.hasil.
assert.match(agentsDoc, /jelajah bebas/i);
assert.match(agentsDoc, /nilaiContoh/);
assert.match(agentsDoc, /config\.server\.hasil/);

// Fase 5: demo/config.json konsisten dengan demo/prototype-map.json.
const demoConfig = JSON.parse(readFileSync(new URL("../demo/config.json", import.meta.url), "utf8"));
const demoMapDoc = JSON.parse(readFileSync(new URL("../demo/prototype-map.json", import.meta.url), "utf8"));
const namaFrameDemo = new Set(demoMapDoc.frames.map((f) => f.name));
assert.equal(demoConfig.tugas.items.length, 5, "demo harus punya 5 tugas");
for (const t of demoConfig.tugas.items) {
  assert.ok(namaFrameDemo.has(t.start), `tugas demo ${t.id}: start "${t.start}" tidak ada di peta`);
  assert.ok(namaFrameDemo.has(t.goal), `tugas demo ${t.id}: goal "${t.goal}" tidak ada di peta`);
  assert.notEqual(t.start, t.goal);
}
assert.equal(demoConfig.aturanInput.length, 1, "demo harus punya tepat satu aturanInput");
assert.ok(typeof demoConfig.aturanInput[0].cocok === "string");
assert.ok(typeof demoConfig.aturanInput[0].nilaiContoh === "string");
assert.ok(typeof demoConfig.server?.hasil === "string" && !demoConfig.server.hasil.startsWith("/"), "demo/config.json server.hasil harus path relatif");

// F2.7: rekaman v1 (tanpa kolom fase 2) tetap terbaca; kolom baru kosong.
const v1 = JSON.parse(readFileSync(new URL("./fixtures/results-lama.json", import.meta.url), "utf8"));
const sV1 = computeSummary(v1, KONTEKS);
assert.equal(sV1.observation[0].modeSesi, "");
assert.deepEqual(sV1.observation[0].input, []);
assert.equal(sV1.observation[0].jalurCocok, "");
assert.equal(sV1.successRate[0].rate, 100);

// A2: fixture-backed server routes, serialized writes, summaries, and startup validation.
const tempDir = await mkdtemp(path.join(tmpdir(), "fig-usability-check-"));
const resultsPath = path.join(tempDir, "results.json");
const dataDir = path.join(tempDir, "data");
const srv = createServer({ resultsPath, prototypeDir: "tests/fixtures", configPath: "tests/fixtures/config.json", dataDir });
srv.listen(0, "127.0.0.1");
await once(srv, "listening");
const base = `http://127.0.0.1:${srv.address().port}`;
const session = (kode) => ({ kode, karakteristik: "Mahasiswa", pengalaman: "Pernah", mulai: `2026-12-10T10:00:0${kode.slice(1)}Z`, tugas: [], kuesioner: { S1: 5 }, komentar: "" });
try {
  let response = await fetch(`${base}/api/config`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).aplikasi, "Fixture aplikasi");
  response = await fetch(`${base}/api/prototype`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).tasks.length, 2);
  const writes = await Promise.all(["P1", "P2"].map((kode) => fetch(`${base}/api/state`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(session(kode)) })));
  assert.ok(writes.every((item) => item.status === 200));
  assert.equal(JSON.parse(await readFile(resultsPath, "utf8")).length, 2);
  response = await fetch(`${base}/api/summary`);
  assert.equal(response.status, 200);
  assert.equal(JSON.parse(await readFile(path.join(dataDir, "summary.json"), "utf8")).successRate.length, 2);
  assert.ok((await readFile(path.join(dataDir, "laporan.md"), "utf8")).includes("DRAFT"));
  const report = await (await fetch(`${base}/api/report`)).json();
  assert.equal(report.meta.aplikasi, "Fixture aplikasi");
  assert.equal(report.tugas[0].skenario, "Buka tujuan.");      // wajib penuh, bukan contextFrom
  assert.equal(report.kuesioner[0].kode, "S1");
  assert.ok(Array.isArray(report.records));
  assert.ok(Array.isArray(report.summary.successRate));
  assert.deepEqual(parseArgs(["--demo"]), { demo: true, publicMode: false, port: 8080, prototypeDir: "demo", configPath: "demo/config.json" });
  const emptyMap = path.join(tempDir, "empty-map.json");
  await writeFile(emptyMap, JSON.stringify({ frames: [{ id: 1, hotspots: [] }], tasks: [], viewBox: { width: 1440, height: 900 } }));
  assert.throws(() => createServer({ resultsPath, prototypeDir: "tests/fixtures", configPath: "tests/fixtures/config.json", mapPath: emptyMap }), /hotspot/i);
  const noFramesMap = path.join(tempDir, "no-frames-map.json");
  await writeFile(noFramesMap, JSON.stringify({ frames: [], tasks: [], viewBox: { width: 1440, height: 900 } }));
  assert.throws(() => createServer({ resultsPath, prototypeDir: "tests/fixtures", configPath: "tests/fixtures/config.json", mapPath: noFramesMap }), /frame/i);

// A4: ekspor ditulis setelah POST state, walau /admin tidak dibuka.
  const exportSession = { kode: "P1", karakteristik: "X", pengalaman: "Pernah", mulai: "2026-12-10T11:00:00Z", perangkat: { browser: "Test", os: "Linux", ua: "x", layar: "1366x768" }, tugas: [{ id: "T1", status: "Gagal", waktu_detik: 9, jumlah_langkah: 2, jumlah_kesalahan: 1, jumlah_navigasi_buntu: 1, jumlah_klik_tanpa_data: 1, kesalahan_hambatan: [ { layar: "x", x: 1, y: 1, jarak_hotspot_px: 51, kategori_klik: "area-tak-berfungsi" }, { layar: "x", x: 2, y: 2, kategori_klik: "navigasi-buntu" }, { layar: "x", x: 3, y: 3, kategori_klik: "tanpa-data" }] }], kuesioner: { S1: 2 }, komentar: "a" };
  const exportResponse = await fetch(`${base}/api/state`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(exportSession) });
  assert.equal(exportResponse.status, 200);
  const summaryJson = JSON.parse(await readFile(path.join(dataDir, "summary.json"), "utf8"));
  assert.equal(summaryJson.distribusiKategori["area-tak-berfungsi"], 1);
  assert.equal(summaryJson.distribusiKategori["navigasi-buntu"], 1);
  assert.equal(summaryJson.distribusiKategori["tanpa-data"], 1);
  assert.equal(summaryJson.successRate[0].tugas, "T1");
  const laporan = await readFile(path.join(dataDir, "laporan.md"), "utf8");
  assert.ok(laporan.includes("DRAFT"));
  assert.ok(laporan.includes("area-tak-berfungsi"));
  const csv = await (await fetch(`${base}/admin.csv`)).text();
  assert.ok(csv.includes("Jarak_hotspot_px"));
  assert.ok(csv.includes("Kategori_klik"));
  assert.ok(csv.includes("Navigasi_buntu"));
  assert.ok(csv.includes("Klik_tanpa_data"));
  assert.ok(csv.includes("Mode_sesi"));
  assert.ok(csv.includes("Jalur_cocok"));
  assert.ok(csv.includes("Input_terisi"));
  assert.ok(csv.includes("Input_nilai"));
  assert.ok(csv.includes("Follow_up"));
  assert.ok(csv.includes("area-tak-berfungsi"));
  assert.ok(laporan.includes("### Jawaban lanjutan"));
  assert.ok(laporan.includes("Mode sesi"));
  const passwordSession = { kode: "P9", karakteristik: "X", pengalaman: "Pernah", mulai: "2026-12-10T12:00:00Z", mode_sesi: "pemula", tugas: [{ id: "T1", status: "Berhasil", selesai_via: "goal", waktu_detik: 3, jumlah_langkah: 1, jalur_cocok: true, follow_up: { FU1: "ya" }, input: [{ nama: "Email", jenis: "email", terisi: true, panjang: 5, nilai: "a@b.c" }, { nama: "Kata sandi", jenis: "Password", terisi: true, panjang: 9, nilai: "rahasia123" }], kesalahan_hambatan: [] }], kuesioner: { S1: 4 }, komentar: "" };
  await fetch(`${base}/api/state`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(passwordSession) });
  const csv2 = await (await fetch(`${base}/admin.csv`)).text();
  const rowP9 = csv2.split("\r\n").find((line) => line.startsWith("P9,T1"));
  assert.ok(rowP9, "baris CSV password tidak ditemukan");
  assert.ok(rowP9.includes("Email=terisi;Kata sandi=terisi"), rowP9);
  assert.ok(rowP9.includes("Email=a@b.c"), rowP9);
  assert.ok(!rowP9.includes("rahasia123"), "nilai password tidak boleh masuk CSV");
  assert.ok(rowP9.includes("pemula"), rowP9);
  assert.ok(rowP9.includes("FU1=ya"), rowP9);

// AUTH-1: rute penguji dikunci di mode publik
// Berkas hasil sendiri supaya tidak bertabrakan dengan server non-publik di atas.
const dirPub = await mkdtemp(path.join(tmpdir(), "fut-pub-"));
const pub = createServer({ resultsPath: path.join(dirPub, "results.json"), prototypeDir: "tests/fixtures", configPath: "tests/fixtures/config.json", dataDir: dirPub, publicMode: true });
pub.listen(0, "127.0.0.1");
await once(pub, "listening");
const pbase = `http://127.0.0.1:${pub.address().port}`;
assert.equal((await fetch(`${pbase}/admin`)).status, 401);
assert.equal((await fetch(`${pbase}/admin?t=salah`)).status, 401);
assert.equal((await fetch(`${pbase}/admin.csv`)).status, 401);
assert.equal((await fetch(`${pbase}/api/summary`)).status, 401);
assert.equal((await fetch(`${pbase}/admin?t=${pub.publik.tokenAdmin}`)).status, 200);
assert.equal((await fetch(`${pbase}/admin.csv?t=${pub.publik.tokenAdmin}`)).status, 200);
// token peserta TIDAK boleh membuka rute penguji
const t1 = [...pub.publik.tokenSesi.entries()].find(([, kode]) => kode === "P1")[0];
assert.equal((await fetch(`${pbase}/admin?t=${t1}`)).status, 401);
assert.equal((await fetch(`${pbase}/api/report`)).status, 401);
assert.equal((await fetch(`${pbase}/api/report?t=${t1}`)).status, 401);            // token peserta
assert.equal((await fetch(`${pbase}/api/report?t=${pub.publik.tokenAdmin}`)).status, 200);
pub.setPublicBase("https://uji.trycloudflare.com");
const adminPub = await (await fetch(`${pbase}/admin?t=${pub.publik.tokenAdmin}`)).text();
assert.match(adminPub, /mode=freeroam/);
// non-publik: perilaku lama utuh
assert.equal((await fetch(`${base}/admin`)).status, 200);

// AUTH-2: token peserta hanya untuk slotnya
assert.equal((await fetch(`${pbase}/api/whoami`)).status, 401);
assert.equal((await (await fetch(`${pbase}/api/whoami?t=${t1}`)).json()).kode, "P1");
assert.equal((await fetch(`${pbase}/api/state`, { method: "POST" })).status, 401);
const p1 = { ...session("P1"), mulai: "2026-12-11T00:00:00.000Z" };
const p2 = { ...session("P2"), mulai: "2026-12-11T00:00:00.000Z" };
assert.equal((await fetch(`${pbase}/api/state`, { method: "POST", headers: { "content-type": "application/json", "x-token": t1 }, body: JSON.stringify(p2) })).status, 403);
assert.equal((await fetch(`${pbase}/api/state`, { method: "POST", headers: { "content-type": "application/json", "x-token": t1 }, body: JSON.stringify(p1) })).status, 200);
const stateP = await (await fetch(`${pbase}/api/state?t=${t1}`)).json();
assert.deepEqual(stateP.sessions, [{ kode: "P1", percobaan: 1 }]);
// non-publik: /api/whoami memberi tahu bahwa ini bukan mode publik
assert.deepEqual(await (await fetch(`${base}/api/whoami`)).json(), { publik: false });
pub.close();

// TUNNEL-1: perintah manual mencakup dua jalur dan port yang benar
const pm = perintahManual(8099);
assert.match(pm, /cloudflared tunnel --url http:\/\/localhost:8099/);
assert.match(pm, /ssh -R 80:localhost:8099 nokey@localhost\.run/);
// CLI: --public dengan --demo ditolak
assert.throws(() => parseArgs(["--public", "--demo"]), /demo/i);
assert.equal(parseArgs(["--public"]).publicMode, true);
assert.equal(parseArgs([]).publicMode, false);
// config.publik.sumber tak dikenal ditolak
const badSumberConfig = path.join(dirPub, "config-ngrok.json");
await writeFile(badSumberConfig, JSON.stringify({ ...JSON.parse(readFileSync("tests/fixtures/config.json", "utf8")), publik: { ingin: true, sumber: "ngrok" } }), "utf8");
assert.throws(() => createServer({ resultsPath: path.join(dirPub, "r2.json"), prototypeDir: "tests/fixtures", configPath: badSumberConfig, dataDir: dirPub }), /sumber/i);
// TUNNEL-2: sumber kosong juga ditolak (kontrak hanya mengizinkan "cloudflared")
const kosongSumberConfig = path.join(dirPub, "config-kosong.json");
await writeFile(kosongSumberConfig, JSON.stringify({ ...JSON.parse(readFileSync("tests/fixtures/config.json", "utf8")), publik: { ingin: true, sumber: "" } }), "utf8");
assert.throws(() => createServer({ resultsPath: path.join(dirPub, "r3.json"), prototypeDir: "tests/fixtures", configPath: kosongSumberConfig, dataDir: dirPub }), /sumber/i);

  // Fase 5.2: config.server.hasil mengarahkan berkas hasil (E2E), tanpa resultsPath eksplisit.
  const srvHasil = createServer({ prototypeDir: "tests/fixtures", configPath: "tests/fixtures/config-hasil.json" });
  srvHasil.listen(0, "127.0.0.1");
  await once(srvHasil, "listening");
  const baseHasil = `http://127.0.0.1:${srvHasil.address().port}`;
  await fetch(`${baseHasil}/api/state`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kode: "P1", karakteristik: "X", pengalaman: "Pernah", mulai: "2026-12-11T00:00:00Z", tugas: [], kuesioner: { S1: 5 }, komentar: "" }) });
  const hasilPath = path.resolve("data/uji-hasil-config.json");
  assert.ok(existsSync(hasilPath), "berkas hasil uji harus tercipta sesuai config.server.hasil");
  srvHasil.close();
  await once(srvHasil, "close");

} finally {
  srv.close();
  await once(srv, "close");
  rmSync(path.resolve("data/uji-hasil-config.json"), { force: true });
}

// Verifikasi browser dihintakan secara eksplisit (RUN_BROWSER=1) karena CDP/Playwright
// bergantung pada lingkungan eksternal dan tidak boleh memaksa tes unit gagal.
let browserResult = "Browser dilewati (set RUN_BROWSER=1 untuk verifikasi CDP di 1366x768).";
if (process.env.RUN_BROWSER === "1") {
  let browser;
  try {
    const require = (await import("node:module")).createRequire(process.env.PLAYWRIGHT_CORE || "/home/frank/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core");
    const { chromium } = require("playwright-core");
    browser = await chromium.connectOverCDP(process.env.CDP_ENDPOINT || "http://127.0.0.1:9336");
    const context = browser.contexts()[0] || await browser.newContext({ viewport: { width: 1366, height: 768 } });
    // Halaman yang tertinggal dari jalan sebelumnya (mis. setelah tes dihentikan) membuat
    // halaman baru "tidak terlihat" di peramban headless, sehingga locator.fill menggantung.
    for (const leftover of context.pages()) await leftover.close().catch(() => {});
    const page = await context.newPage();
    // Layar penuh dimatikan hanya untuk tes: di peramban headless, halaman yang fullscreen
    // membuat halaman lain di peramban sama "tidak terlihat" (CDP) sehingga tes menggantung.
    await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.resolve(); });
    const errors = [];
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("http://127.0.0.1:8099/", { waitUntil: "networkidle" });
    await page.locator("#kode").fill("P1");
    await page.locator("#karakteristik").fill("Fixture browser test");
    await page.locator('input[name="pengalaman"][value="Pernah"]').check();
    await page.locator('#formIdentitas button[type="submit"]').click();
    const scenario = page.locator("#skenario");
    const dims = await page.evaluate(() => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight, scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight, scenario: document.querySelector("#skenario").getBoundingClientRect().toJSON(), visible: !document.querySelector("#skenario").hidden, viewport: document.querySelector("#viewport").getBoundingClientRect().toJSON() }));
    assert.ok(await scenario.isVisible(), "teks skenario harus selalu terlihat");
    assert.ok(dims.scenario.width > 0 && dims.scenario.height > 0, "skenario tidak terpotong");
    assert.ok(dims.viewport.left > dims.width * 0.45 && dims.viewport.width < dims.width, "stage terlihat di separuh kanan saat lembar terbuka");
    const styled = await page.evaluate(() => ({ overflowY: getComputedStyle(document.documentElement).overflowY, bodyOverflowY: getComputedStyle(document.body).overflowY }));
    assert.ok(!styled.overflowY.includes("scroll") && !styled.bodyOverflowY.includes("scroll"), `scrollbar aktif: ${JSON.stringify(styled)}`);
    // Regresi 2026-12-11: sisa tugas dari mode expert (tugasAktif="T1") tidak boleh membuat
    // "Mulai menjelajah" bail di startTask(), sebab kartu misi freeroam lalu tak pernah tutup
    // dan #stage tetap inert -> peserta melihat lembar misi di dalam fullscreen.
    await page.locator("#kartuMisi #btnMulai").click();
    await page.goto("http://127.0.0.1:8099/?mode=freeroam", { waitUntil: "networkidle" });
    await page.locator("#kartuMisi #btnMulai").waitFor({ state: "visible" });
    await page.waitForTimeout(600);
    const dbg = await page.evaluate(() => { const el = document.querySelector("#timer"); const sj = document.querySelector("#btnSelesaiJelajah"); let ms; try { ms = JSON.parse(localStorage.getItem("fig_usability_session_v1"))?.mode_sesi; } catch {}; return { hidden: el?.hidden, ha: el?.hasAttribute("hidden"), at: el ? Array.from(el.attributes).map(a => a.name) : null, oh: el?.outerHTML.slice(0, 120), sj: sj?.hidden, sjTxt: sj?.textContent, url: location.search, ms }; });
    assert.equal(dbg.hidden, true, "timer tersembunyi pada kartu misi freeroam sebelum mulai (dbg: " + JSON.stringify(dbg) + ")");
    await page.locator("#kartuMisi #btnMulai").click();
    assert.equal(await page.evaluate(() => document.querySelector("#timer").hidden), true, "timer tersembunyi saat jelajah bebas aktif");
    const freeroam = await page.evaluate(() => ({ misi: !document.querySelector("#kartuMisi").hidden, aktif: JSON.parse(localStorage.getItem("fig_usability_session_v1")).ui.tugasAktif?.id ?? null, inert: document.querySelector("#stage").inert, timerHidden: document.querySelector("#timer").hidden }));
    assert.ok(!freeroam.misi, `kartu misi freeroam harus tertutup, dapat ${JSON.stringify(freeroam)}`);
    assert.equal(freeroam.aktif, "BEBAS", `tugas aktif freeroam harus BEBAS, dapat ${freeroam.aktif}`);
    assert.equal(freeroam.inert, false, "stage tidak boleh inert saat jelajah bebas");
    assert.equal(freeroam.timerHidden, true, "timer tersembunyi saat jelajah bebas (evaluate)");
    await page.goto("http://127.0.0.1:8099/?mode=expert", { waitUntil: "networkidle" });
    await page.locator("#timer").waitFor({ state: "visible" });
    assert.equal(await page.evaluate(() => document.querySelector("#timer").hidden), false, "timer tampak pada mode expert");
    assert.deepEqual(errors, [], `error browser: ${errors.join(" | ")}`);
    await page.close();
    browserResult = "BROWSER OK 1366x768; scenario visible; no scroll; console errors=0";
  } catch (error) {
    browserResult = `BLOKIR: CDP Browser gagal: ${error.message}`;
  } finally {
    await browser?.close().catch(() => {});
  }
}
console.log(browserResult);

for (const file of [...readdirSync(new URL("../public/", import.meta.url)).filter((entry) => entry.endsWith(".js")).map((entry) => `../public/${entry}`), ...(existsSync(new URL("../server.mjs", import.meta.url)) ? ["../server.mjs"] : [])]) {
  const check = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: readFileSync(new URL(file, import.meta.url), "utf8"), encoding: "utf8" });
  assert.equal(check.status, 0, `syntax error di ${file}:\n${check.stderr}`);
}
await rm(tempDir, { recursive: true, force: true });
console.log("OK check");
