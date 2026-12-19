const ERROR_CATEGORIES = new Set(["target-kekecilan", "berdekatan", "area-tak-berfungsi"]);
const IGNORED_CATEGORIES = new Set(["navigasi-buntu", "tanpa-data"]);
const DRAFT = "DRAFT OTOMATIS — wajib direview. ";

export function toFrameSpace(rect, clientX, clientY, viewBox) {
  return {
    x: Math.round(((clientX - rect.left) / rect.width) * viewBox.width * 10) / 10,
    y: Math.round(((clientY - rect.top) / rect.height) * viewBox.height * 10) / 10,
  };
}

export function classifyClick(frame, x, y) {
  const hotspots = frame?.hotspots || [];
  for (let i = hotspots.length - 1; i >= 0; i--) {
    const h = hotspots[i];
    if (!(x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h)) continue;
    return h.tipe === "input" ? -2 : i;
  }
  return -1;
}

export function distanceToHotspot(frame, x, y) {
  let nearest = Infinity;
  for (const h of frame?.hotspots || []) {
    const dx = Math.max(h.x - x, 0, x - (h.x + h.w));
    const dy = Math.max(h.y - y, 0, y - (h.y + h.h));
    nearest = Math.min(nearest, Math.hypot(dx, dy));
  }
  return Number.isFinite(nearest) ? Math.round(nearest * 10) / 10 : Infinity;
}

export function kategoriKlik(jarak) {
  if (jarak === Infinity || !Number.isFinite(Number(jarak))) return "tanpa-data";
  if (Number(jarak) <= 6) return "target-kekecilan";
  if (Number(jarak) <= 50) return "berdekatan";
  return "area-tak-berfungsi";
}

export function blankSession(kode, perangkat) {
  return {
    kode,
    karakteristik: "",
    pengalaman: "",
    perangkat: perangkat || { browser: "", os: "", ua: "", layar: "" },
    mulai: new Date().toISOString(),
    selesai: null,
    percobaan: 1,
    ui: { step: 1, frameId: null, tugasAktif: null, overlayDari: null },
    tugas: [],
    kuesioner: null,
    komentar: "",
    bantuan: { sorotKlik: false, sorotKlikKali: 0 },
  };
}

export function restoreSession(json) {
  if (!json) return null;
  let session;
  try { session = JSON.parse(json); } catch { return null; }
  if (!session || typeof session !== "object" || Array.isArray(session) || typeof session.kode !== "string") return null;
  if (!Array.isArray(session.tugas)) session.tugas = [];
  // Rekaman lama tak punya klik; siapkan array agar heatmap aman dan .push tak meledak.
  for (const t of session.tugas) if (t && !Array.isArray(t.klik)) t.klik = [];
  if (session.kuesioner === undefined) session.kuesioner = null;
  if (typeof session.komentar !== "string") session.komentar = "";
  if (!session.bantuan || typeof session.bantuan !== "object") session.bantuan = { sorotKlik: false, sorotKlikKali: 0 };
  if (typeof session.bantuan.sorotKlik !== "boolean") session.bantuan.sorotKlik = false;
  if (!Number.isInteger(session.bantuan.sorotKlikKali) || session.bantuan.sorotKlikKali < 0) session.bantuan.sorotKlikKali = 0;
  if (!session.ui || typeof session.ui !== "object") session.ui = { step: 1, frameId: null, tugasAktif: null, overlayDari: null };
  if (typeof session.ui.step !== "number") session.ui.step = 1;
  for (const key of ["frameId", "tugasAktif", "overlayDari"]) if (session.ui[key] === undefined) session.ui[key] = null;
  if (!session.perangkat || typeof session.perangkat !== "object") session.perangkat = { browser: "", os: "", ua: "", layar: "" };
  if (!session.mulai) session.mulai = new Date().toISOString();
  if (!session.percobaan) session.percobaan = 1;
  return session;
}

export function nextPercobaan(sessions, kode) {
  return (sessions || []).filter((s) => s.kode === kode)
    .reduce((max, s) => Math.max(max, Number(s.percobaan) || 0), 0) + 1;
}

export function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function normalisasiNama(teks) {
  return String(teks ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function inputCocok(namaHotspot, aturanInput) {
  const nama = normalisasiNama(namaHotspot);
  for (const aturan of Array.isArray(aturanInput) ? aturanInput : []) {
    if (!aturan || typeof aturan.cocok !== "string") continue;
    const pola = normalisasiNama(aturan.cocok);
    if (pola && nama.includes(pola)) return { jenis: aturan.jenis || "teks", label: aturan.label || String(namaHotspot ?? "") };
  }
  return null;
}

export function inputDisimpan(jenis) {
  return String(jenis ?? "").toLowerCase() !== "password";
}

export function bagianTampil(step) {
  return step === 3 ? [2, 3] : [step];
}

export function validasiPeta(map, mode) {
  if (!map?.viewBox || !Array.isArray(map.frames) || !map.frames.length) return "Peta prototipe belum lengkap: frame tidak ada.";
  if (!Array.isArray(map.tasks) || (!map.tasks.length && mode !== "freeroam")) return "Peta belum punya daftar tugas.";
  return null;
}

export function nilaiContohUntuk(hotspot) {
  const input = hotspot?.input || {};
  return Object.hasOwn(input, "nilaiContoh") ? input.nilaiContoh : `Contoh ${hotspot?.name}`.trim();
}

export function gabungInput(lama, baru) {
  const namaBaru = new Set(baru.map((item) => item.nama));
  return [...lama.filter((item) => !namaBaru.has(item.nama)), ...baru];
}

export function jalurTerpendek(map, dariId, keId) {
  const frames = map?.frames || [];
  const byId = new Map(frames.map((frame) => [String(frame.id), frame]));
  const awal = String(dariId);
  const tujuan = String(keId);
  if (!byId.has(awal) || !byId.has(tujuan)) return null;
  if (awal === tujuan) return [awal];
  const antre = [awal];
  const asal = new Map([[awal, null]]);
  while (antre.length) {
    const kini = antre.shift();
    for (const hotspot of byId.get(kini)?.hotspots || []) {
      if (hotspot.tipe === "input" || hotspot.target == null) continue;
      const next = String(hotspot.target);
      if (!byId.has(next) || asal.has(next)) continue;
      asal.set(next, kini);
      if (next === tujuan) {
        const jalur = [next];
        for (let node = kini; node != null; node = asal.get(node)) jalur.unshift(node);
        return jalur;
      }
      antre.push(next);
    }
  }
  return null;
}

export function jalurCocok(jalur, diharapkan) {
  const a = Array.isArray(jalur) ? jalur.map(String) : [];
  const b = Array.isArray(diharapkan) ? diharapkan.map(String) : [];
  return a.length > 0 && a.length === b.length && a.every((nilai, index) => nilai === b[index]);
}

export function modeSesiSah(nilai) {
  const teks = normalisasiNama(nilai);
  return teks === "pemula" || teks === "expert" || teks === "freeroam" ? teks : null;
}

export function kartuAwal(session, tasks) {
  if (session?.ui?.tugasAktif) return "aktif";
  return (tasks || []).every((task) => (session?.tugas || []).some((record) => record.id === task.id)) ? "selesai" : "misi";
}

export function ringkasFollowUp(records, followUp) {
  const ringkas = {};
  const tugas = (Array.isArray(records) ? records : []).flatMap((session) => session.tugas || []);
  for (const item of Array.isArray(followUp) ? followUp : []) {
    if (!item?.kode) continue;
    const jawaban = tugas.map((task) => task.follow_up?.[item.kode]).filter((value) => value != null && value !== "");
    if (item.jenis === "teks") {
      ringkas[item.kode] = { jenis: "teks", contoh: jawaban.map(String).slice(0, 5) };
    } else if (item.jenis === "skala") {
      const angka = jawaban.map(Number).filter(Number.isFinite);
      const sebaran = {};
      for (const nilai of angka) sebaran[nilai] = (sebaran[nilai] || 0) + 1;
      ringkas[item.kode] = { jenis: "skala", rataRata: round(average(angka)), sebaran };
    } else {
      const jumlah = {};
      for (const nilai of jawaban) jumlah[String(nilai)] = (jumlah[String(nilai)] || 0) + 1;
      ringkas[item.kode] = { jenis: item.jenis || "pilihan", jumlah };
    }
  }
  return ringkas;
}

function average(values) {
  const numbers = values.filter((value) => value != null && value !== "").map(Number).filter(Number.isFinite);
  return numbers.length ? numbers.reduce((sum, value) => sum + value, 0) / numbers.length : null;
}
function round(value) { return value == null || !Number.isFinite(value) ? null : Math.round(value * 100) / 100; }
function lastSessions(sessions) {
  const byCode = new Map();
  for (const session of sessions || []) {
    const previous = byCode.get(session.kode);
    if (!previous || Number(session.percobaan) > Number(previous.percobaan)) byCode.set(session.kode, session);
  }
  return [...byCode.values()].sort((a, b) => String(a.kode).localeCompare(String(b.kode), "id"));
}
function categoryOf(error) {
  if (error.kategori_klik) return error.kategori_klik;
  return kategoriKlik(error.jarak_hotspot_px);
}
function isUserError(error) { return !IGNORED_CATEGORIES.has(categoryOf(error)); }
function flattenErrors(sessions, taskId = null) {
  const counts = new Map();
  for (const session of sessions) for (const task of session.tugas || []) {
    if (taskId && task.id !== taskId) continue;
    for (const error of task.kesalahan_hambatan || []) {
      if (!isUserError(error)) continue;
      const screen = error.layar || "Tidak diketahui";
      counts.set(screen, (counts.get(screen) || 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "id"));
}
function satisfactionCategory(value) {
  if (value == null || !Number.isFinite(Number(value))) return "-";
  const score = Math.round(Number(value) * 100) / 100;
  if (score <= 1.8) return "Sangat Tidak Puas";
  if (score <= 2.6) return "Tidak Puas";
  if (score <= 3.4) return "Cukup";
  if (score <= 4.2) return "Puas";
  return "Sangat Puas";
}
function withDraft(text) { return DRAFT + text; }
function recommendationFor(screen) {
  const name = screen.toLowerCase();
  if (/form|booking|nama|telepon|hp/.test(name)) return "perjelas label & validasi inline";
  if (/bayar|pembayaran|qris|va|dp/.test(name)) return "perjelas status transaksi & tombol utama";
  if (/menu|beranda|jadwal|navigasi|dashboard/.test(name)) return "rapikan hierarki menu & penanda posisi";
  return "tinjau ulang tata letak dan hierarki informasi";
}

export function computeSummary(input, konteks) {
  const sessions = lastSessions(Array.isArray(input) ? input : []);
  const tasks = konteks?.tasks || [...new Set(sessions.flatMap((session) => (session.tugas || []).map((task) => task.id)))].map((id) => ({ id }));
  const questionnaire = konteks?.kuesioner || [...new Set(sessions.flatMap((session) => Object.keys(session.kuesioner || {})))].map((kode) => ({ kode }));
  const taskIds = tasks.map((task) => task.id);
  const observation = [];
  const successRate = [];
  const efficiency = [];
  const satisfaction = [];
  const taskData = new Map();

  for (const id of taskIds) {
    const records = sessions.flatMap((session) => (session.tugas || []).filter((task) => task.id === id).map((task) => ({ ...task, kode: session.kode })));
    const succeeded = records.filter((task) => task.status === "Berhasil").length;
    const failed = records.filter((task) => task.status === "Gagal").length;
    const times = records.map((task) => task.waktu_detik);
    const steps = records.map((task) => task.jumlah_langkah);
    const rate = records.length ? round(succeeded / records.length * 100) : null;
    successRate.push({ tugas: id, berhasil: succeeded, gagal: failed, total: records.length, rate });
    const errors = flattenErrors(sessions, id);
    efficiency.push({ tugas: id, rataWaktu: round(average(times)), rataLangkah: round(average(steps)), temuan: errors[0]?.[0] || "-" });
    taskData.set(id, { records, succeeded, failed, times: times.filter((n) => n != null && n !== "" && Number.isFinite(Number(n))).map(Number), steps: steps.filter((n) => n != null && n !== "" && Number.isFinite(Number(n))).map(Number), rate });
  }

  const semuaIds = [...new Set([...taskIds, ...sessions.flatMap((session) => (session.tugas || []).map((task) => task.id))])];
  for (const session of sessions) for (const id of semuaIds) {
    const task = (session.tugas || []).find((item) => item.id === id);
    if (!task) continue;
    const groups = new Map();
    for (const error of task.kesalahan_hambatan || []) {
      if (!isUserError(error)) continue;
      const screen = error.layar || "Tidak diketahui";
      if (!groups.has(screen)) groups.set(screen, []);
      groups.get(screen).push(error);
    }
    const errText = [...groups].map(([screen, errors]) => `${errors.length}× — ${screen} (${errors.map((error) => `${error.x ?? "-"},${error.y ?? "-"}`).join("; ")})`).join("; ") || "-";
    const events = task.kesalahan_hambatan || [];
    observation.push({
      partisipan: session.kode, tugas: id, status: task.status || "-",
      waktu: task.waktu_detik != null && Number.isFinite(Number(task.waktu_detik)) ? Number(task.waktu_detik) : null,
      langkah: task.jumlah_langkah != null && Number.isFinite(Number(task.jumlah_langkah)) ? Number(task.jumlah_langkah) : null,
      kesalahan: errText, selesai_via: task.selesai_via || "-",
      modeSesi: session.mode_sesi || "",
      jalurCocok: task.jalur_cocok === undefined ? "" : task.jalur_cocok,
      input: Array.isArray(task.input) ? task.input : [],
      followUp: task.follow_up || {},
      jumlah_navigasi_buntu: Number(task.jumlah_navigasi_buntu) || events.filter((error) => categoryOf(error) === "navigasi-buntu").length,
      jumlah_klik_tanpa_data: Number(task.jumlah_klik_tanpa_data) || events.filter((error) => categoryOf(error) === "tanpa-data").length,
    });
  }

  for (const item of questionnaire) {
    const avg = average(sessions.map((session) => session.kuesioner?.[item.kode]).filter((value) => Number.isInteger(value) && value >= 1 && value <= 5));
    satisfaction.push({ pernyataan: `${item.kode}. ${item.pernyataan || item.kode}`, rata: round(avg), interpretasi: satisfactionCategory(avg) });
  }
  const allAnswers = sessions.flatMap((session) => Object.values(session.kuesioner || {}).filter((value) => Number.isInteger(value) && value >= 1 && value <= 5));
  const rataKeseluruhan = round(average(allAnswers));

  const kategori = { "target-kekecilan": 0, berdekatan: 0, "area-tak-berfungsi": 0, "navigasi-buntu": 0, "tanpa-data": 0 };
  for (const session of sessions) for (const task of session.tugas || []) for (const error of task.kesalahan_hambatan || []) {
    const category = categoryOf(error);
    if (Object.hasOwn(kategori, category)) kategori[category]++;
  }
  const globalErrors = flattenErrors(sessions);
  const masalahTeratas = globalErrors.slice(0, 3).map(([layar, frekuensi]) => ({ layar, frekuensi, rekomendasi: recommendationFor(layar) }));
  while (masalahTeratas.length < 3) masalahTeratas.push({ layar: "-", frekuensi: 0, rekomendasi: "-" });

  const available = taskIds.map((id) => ({ id, ...taskData.get(id) }));
  const easy = available.filter((task) => task.records.length && task.rate === 100 && task.times.length).sort((a, b) => average(a.times) - average(b.times))[0];
  const mostFailed = [...available].filter((task) => task.records.length).sort((a, b) => b.failed - a.failed || String(a.id).localeCompare(String(b.id)))[0];
  const taskErrors = mostFailed ? flattenErrors(sessions, mostFailed.id) : [];
  const mostDifficultScreen = globalErrors[0]?.[0] || "belum tercatat";
  const cause = taskErrors[0]?.[0] || "belum ada hambatan tercatat";
  const narrativeEffectiveness = [
    withDraft(easy ? `${easy.id} tercatat paling mudah berdasarkan tingkat keberhasilan 100% dan waktu rata-rata ${round(average(easy.times))} detik.` : "Belum ada tugas dengan data keberhasilan 100% dan waktu yang cukup untuk menentukan tugas paling mudah."),
    withDraft(mostFailed ? `${mostFailed.id} memiliki kegagalan terbanyak (${mostFailed.failed} dari ${mostFailed.records.length} pengujian).` : "Belum ada data tugas untuk menentukan kegagalan terbanyak."),
    withDraft(mostFailed ? `Dugaan penyebab kesulitan ${mostFailed.id}: hambatan paling sering pada layar ${cause}.` : "Belum ada data hambatan untuk menduga penyebab kegagalan."),
    withDraft(globalErrors.length ? `Bagian antarmuka yang paling sering memicu klik meleset: ${mostDifficultScreen} (${globalErrors[0][1]} kejadian).` : "Belum ada klik meleset yang tercatat."),
    withDraft(`Distribusi klik: ${kategori["target-kekecilan"]} target-kekecilan, ${kategori.berdekatan} berdekatan, ${kategori["area-tak-berfungsi"]} area-tak-berfungsi, ${kategori["navigasi-buntu"]} navigasi-buntu, ${kategori["tanpa-data"]} tanpa-data. Area-tak-berfungsi perlu ditinjau manual.`),
  ];

  const longest = [...available].filter((task) => task.times.length).sort((a, b) => average(b.times) - average(a.times))[0];
  const mostSteps = [...available].filter((task) => task.steps.length).sort((a, b) => average(b.steps) - average(a.steps))[0];
  let repeatedTask = null;
  let overSteps = 0;
  for (const id of taskIds) {
    const records = taskData.get(id).records;
    if (records.some((task) => (task.jalur || []).length !== new Set(task.jalur || []).size)) repeatedTask ||= id;
    const counts = records.map((task) => Number(task.jumlah_langkah)).filter(Number.isFinite);
    if (counts.length && counts.some((count) => count > Math.min(...counts))) overSteps++;
  }
  const narrativeEfficiency = [
    withDraft(longest ? `${longest.id} memiliki rata-rata waktu terlama (${round(average(longest.times))} detik).` : "Belum ada data waktu tugas."),
    withDraft(mostSteps ? `${mostSteps.id} memiliki rata-rata langkah terbanyak (${round(average(mostSteps.steps))}).` : "Belum ada data jumlah langkah."),
    withDraft(repeatedTask == null ? "Belum ditemukan layar berulang pada jalur tugas." : `Pola langkah berulang terdeteksi pada ${repeatedTask}: layar dikunjungi berulang.`),
    withDraft(`${overSteps} tugas memiliki peserta dengan jumlah langkah di atas minimum teramati untuk tugas yang sama.`),
    withDraft(globalErrors.length ? `Kemungkinan penyebab inefisiensi: klik meleset paling sering terjadi pada ${mostDifficultScreen}.` : "Belum ada kesalahan klik untuk mengidentifikasi penyebab inefisiensi."),
  ];
  const validMeans = satisfaction.map((item) => item.rata).filter((value) => value != null);
  const high = validMeans.length ? satisfaction.filter((item) => item.rata === Math.max(...validMeans)).map((item) => item.pernyataan.split(".")[0]).join(", ") : "belum tersedia";
  const low = validMeans.length ? satisfaction.filter((item) => item.rata === Math.min(...validMeans)).map((item) => item.pernyataan.split(".")[0]).join(", ") : "belum tersedia";
  const rates = successRate.filter((item) => item.rate != null).map((item) => item.rate);
  const avgRate = average(rates);
  const comments = sessions.map((session) => `${session.kode}: ${String(session.komentar || "").trim()}`).filter((comment) => !comment.endsWith(": "));
  const narrativeSatisfaction = [
    withDraft(validMeans.length ? `Aspek dengan skor tertinggi: ${high} (rata-rata ${Math.max(...validMeans)}).` : "Belum ada jawaban kuesioner."),
    withDraft(validMeans.length ? `Aspek dengan skor terendah: ${low} (rata-rata ${Math.min(...validMeans)}).` : "Belum ada jawaban kuesioner."),
    withDraft(rataKeseluruhan == null || avgRate == null ? "Kesesuaian skor dan keberhasilan belum dapat dibandingkan karena data belum lengkap." : `Rata-rata kepuasan ${rataKeseluruhan}/5 dibanding rata-rata keberhasilan ${round(avgRate)}%.`),
    withDraft(comments.length ? `Komentar partisipan: ${comments.join(" | ")}` : "Belum ada komentar partisipan."),
  ];

  return {
    observation, successRate, efficiency, satisfaction, rataKeseluruhan,
    kategori: satisfactionCategory(rataKeseluruhan),
    narrative: { effectiveness: narrativeEffectiveness, efficiency: narrativeEfficiency, satisfaction: narrativeSatisfaction },
    masalahTeratas, distribusiKategori: kategori,
    ringkasFollowUp: ringkasFollowUp(sessions, konteks?.followUp),
  };
}

// ---- Dashboard reporting (Fase 6) ----

const LABEL_MODE = { pemula: "pemula", expert: "expert", freeroam: "jelajah bebas" };
const URUTAN_MODE = ["pemula", "expert", "freeroam"];
const FOOTER_LAPORAN = "with ♥ Dhiar Harianto · github.com/Alfar0nt/fig-usability-testing · DRAFT — wajib ditinjau manusia";
const DISCLAIMER_LAPORAN = "Laporan ini dihasilkan otomatis oleh fig-usability-testing dari data sesi yang direkam. "
  + "Angka dan narasi bersifat DRAFT dan wajib ditinjau penguji manusia sebelum dijadikan dasar keputusan. "
  + "Kategori \"area-tak-berfungsi\" dapat berasal dari elemen prototipe yang belum aktif, bukan semata kebingungan partisipan. "
  + "Laporan ini bukan pengganti evaluasi ahli dan tidak memuat kesimpulan final.";

export function pilihSesi(records, { partisipan, tugas } = {}) {
  const kode = Array.isArray(partisipan) && partisipan.length ? new Set(partisipan.map(String)) : null;
  const ids = Array.isArray(tugas) && tugas.length ? new Set(tugas.map(String)) : null;
  return (Array.isArray(records) ? records : [])
    .filter((sesi) => sesi && (!kode || kode.has(String(sesi.kode))))
    .map((sesi) => {
      const daftar = Array.isArray(sesi.tugas) ? sesi.tugas : [];
      if (!ids) return { ...sesi, tugas: daftar.slice() };
      return { ...sesi, tugas: daftar.filter((item) => item && (ids.has(String(item.id)) || item.id === "BEBAS")) };
    });
}

export function sesiTerakhirPerKode(records) {
  const byCode = new Map();
  for (const sesi of Array.isArray(records) ? records : []) {
    if (!sesi || typeof sesi.kode !== "string") continue;
    const sebelumnya = byCode.get(sesi.kode);
    if (!sebelumnya || (Number(sesi.percobaan) || 1) > (Number(sebelumnya.percobaan) || 1)) byCode.set(sesi.kode, sesi);
  }
  return [...byCode.values()].sort((a, b) => String(a.kode).localeCompare(String(b.kode), "id"));
}

function nilaiKosong(value) {
  return value == null || value === "" || (typeof value === "number" && !Number.isFinite(value));
}

export function urutkan(rows, kunci, arah = "asc") {
  const turun = arah === "desc";
  return (Array.isArray(rows) ? rows : [])
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const va = a.row?.[kunci];
      const vb = b.row?.[kunci];
      const ea = nilaiKosong(va);
      const eb = nilaiKosong(vb);
      if (ea && eb) return a.index - b.index;
      if (ea) return 1;
      if (eb) return -1;
      const na = Number(va);
      const nb = Number(vb);
      const hasil = Number.isFinite(na) && Number.isFinite(nb) && typeof va !== "boolean" && typeof vb !== "boolean"
        ? na - nb
        : String(va).localeCompare(String(vb), "id");
      if (!hasil) return a.index - b.index;
      return turun ? -hasil : hasil;
    })
    .map((entry) => entry.row);
}

export function namaMode(mode) {
  return LABEL_MODE[normalisasiNama(mode)] || "—";
}

export function persen(bagian, total) {
  const nilai = Number(bagian);
  const jumlah = Number(total);
  if (!Number.isFinite(jumlah) || jumlah <= 0 || !Number.isFinite(nilai)) return "—";
  return `${Math.min(100, Math.max(0, Math.round((nilai / jumlah) * 100)))}%`;
}

function ringkasKesalahan(task) {
  const kategori = {};
  for (const error of Array.isArray(task?.kesalahan_hambatan) ? task.kesalahan_hambatan : []) {
    const nama = error?.kategori_klik || kategoriKlik(error?.jarak_hotspot_px);
    if (!kategori[nama]) kategori[nama] = { jumlah: 0, layar: [] };
    kategori[nama].jumlah++;
    if (error?.layar && !kategori[nama].layar.includes(error.layar)) kategori[nama].layar.push(error.layar);
  }
  return kategori;
}

function kartuTugas(config, task) {
  return {
    id: task?.id ?? config?.id,
    skenario: config?.skenario || "",
    role: config?.role || task?.role || "",
    indikator: config?.indikator || "",
    batasan: config?.batasan || "",
    status: task?.status || "",
    selesaiVia: task?.selesai_via || "",
    waktuDetik: task?.waktu_detik ?? null,
    langkah: task?.jumlah_langkah ?? null,
    jalurCocok: task?.jalur_cocok ?? null,
    input: Array.isArray(task?.input) ? task.input : [],
    followUp: task?.follow_up || {},
    kesalahan: ringkasKesalahan(task),
    jumlahKesalahan: Number(task?.jumlah_kesalahan) || 0,
  };
}

export function detailPartisipan(record, tugas, kuesioner) {
  const sesi = record || {};
  const daftar = Array.isArray(sesi.tugas) ? sesi.tugas : [];
  const config = Array.isArray(tugas) ? tugas.filter((item) => item && item.id !== "BEBAS") : [];
  const kartu = [];
  for (const item of config) {
    const task = daftar.find((entry) => entry && String(entry.id) === String(item.id));
    if (task) kartu.push(kartuTugas(item, task));
  }
  const bebasTask = daftar.find((entry) => entry && entry.id === "BEBAS");
  const perangkat = sesi.perangkat && typeof sesi.perangkat === "object" ? sesi.perangkat : {};
  const bantuan = sesi.bantuan && typeof sesi.bantuan === "object" ? sesi.bantuan : {};
  return {
    kode: sesi.kode || "",
    karakteristik: sesi.karakteristik || "",
    pengalaman: sesi.pengalaman || "",
    perangkat: {
      browser: perangkat.browser || "",
      os: perangkat.os || "",
      layar: perangkat.layar || "",
    },
    mulai: sesi.mulai || "",
    selesai: sesi.selesai || "",
    mode: namaMode(sesi.mode_sesi),
    percobaan: Number(sesi.percobaan) || 1,
    tugas: kartu,
    bebas: bebasTask ? kartuTugas({ id: "BEBAS", skenario: "Jelajah bebas" }, bebasTask) : null,
    kuesioner: (Array.isArray(kuesioner) ? kuesioner : []).map((item) => ({
      kode: item.kode,
      pernyataan: item.pernyataan || item.kode,
      nilai: sesi.kuesioner?.[item.kode] ?? null,
    })),
    komentar: typeof sesi.komentar === "string" ? sesi.komentar : "",
    bantuan: { sorotKlik: Boolean(bantuan.sorotKlik), sorotKlikKali: Number(bantuan.sorotKlikKali) || 0 },
  };
}

function barisPerTugas(summary, tugas) {
  const rate = new Map((summary?.successRate || []).map((row) => [String(row.tugas), row]));
  const efisiensi = new Map((summary?.efficiency || []).map((row) => [String(row.tugas), row]));
  const observation = summary?.observation || [];
  const hasil = [];
  for (const item of Array.isArray(tugas) ? tugas : []) {
    if (!item || item.id === "BEBAS") continue;
    const id = String(item.id);
    const r = rate.get(id) || { berhasil: 0, gagal: 0, total: 0, rate: null };
    const e = efisiensi.get(id) || {};
    const rows = observation.filter((row) => String(row.tugas) === id);
    hasil.push({
      id: item.id,
      skenario: item.skenario || "",
      role: item.role || "",
      berhasil: r.berhasil,
      gagal: r.gagal,
      total: r.total,
      rate: r.rate,
      rataWaktu: e.rataWaktu ?? null,
      rataLangkah: e.rataLangkah ?? null,
      jalurCocok: rows.filter((row) => row.jalurCocok === true).length,
      kesalahan: rows.filter((row) => row.kesalahan !== "-").length,
    });
  }
  return hasil;
}

export function ringkasPerTugas(records, tugas) {
  const daftar = (Array.isArray(tugas) ? tugas : []).filter((item) => item && item.id !== "BEBAS");
  const summary = computeSummary(records, { tasks: daftar.map(({ id }) => ({ id })) });
  return barisPerTugas(summary, daftar);
}

function labelModeSeleksi(sessions) {
  const ada = [...new Set((sessions || []).map((sesi) => namaMode(sesi?.mode_sesi)).filter((label) => label !== "—"))];
  if (!ada.length) return "—";
  if (ada.length === 1) return ada[0];
  return `campuran (${URUTAN_MODE.map((mode) => namaMode(mode)).filter((label) => ada.includes(label)).join(", ")})`;
}

function agregatBebas(sessions) {
  const baris = [];
  for (const sesi of sessions || []) {
    for (const task of sesi.tugas || []) {
      if (task?.id !== "BEBAS") continue;
      baris.push({
        kode: sesi.kode,
        percobaan: Number(sesi.percobaan) || 1,
        mode: namaMode(sesi.mode_sesi),
        waktuDetik: task.waktu_detik ?? null,
        langkah: task.jumlah_langkah ?? null,
        jumlahKesalahan: task.jumlah_kesalahan ?? null,
      });
    }
  }
  if (!baris.length) return null;
  const waktu = baris.map((entry) => Number(entry.waktuDetik)).filter(Number.isFinite);
  return {
    jumlahSesi: baris.length,
    rataDurasi: waktu.length ? round(waktu.reduce((total, nilai) => total + nilai, 0) / waktu.length) : null,
    baris,
  };
}

export function modelLaporan({ meta = {}, tugas = [], kuesioner = [], followUp = [], records = [], pilihan } = {}) {
  const partisipan = Array.isArray(pilihan?.partisipan) ? pilihan.partisipan.map(String) : [];
  const ids = Array.isArray(pilihan?.tugas) ? pilihan.tugas.map(String) : [];
  if (!partisipan.length || !ids.length) return null;
  const config = (Array.isArray(tugas) ? tugas : []).filter((item) => item && ids.includes(String(item.id)));
  if (!config.length) return null;
  const terpilih = pilihSesi(sesiTerakhirPerKode(pilihSesi(records, { partisipan })), { tugas: ids });
  const konteks = { tasks: config.map(({ id }) => ({ id })), kuesioner, followUp };
  const summary = computeSummary(terpilih, konteks);
  return {
    judul: `Laporan Usability — ${meta.aplikasi || "—"}`,
    aplikasi: meta.aplikasi || "—",
    deskripsi: meta.deskripsi || "",
    tanggal: meta.tanggal || "",
    modeLabel: labelModeSeleksi(terpilih),
    jumlahPartisipan: partisipan.length,
    jumlahTugas: config.length,
    disclaimer: DISCLAIMER_LAPORAN,
    footer: FOOTER_LAPORAN,
    ringkasan: summary,
    perTugas: barisPerTugas(summary, config),
    bebas: agregatBebas(terpilih),
    partisipan: terpilih.map((sesi) => detailPartisipan(sesi, config, kuesioner)),
    followUp: { daftar: Array.isArray(followUp) ? followUp : [], ringkas: summary.ringkasFollowUp },
  };
}

// Heatmap klik: agregasi titik per frame untuk satu tugas, dari daftar sesi yang sudah
// dipilih pemanggil (mis. hasil sesiTerakhirPerKode + pilihSesi). Murni, tanpa mutasi.
// `frame` numerik, `id` tugas bisa string — semua perbandingan pakai String().
export function heatmapPerTugas(sesi, tugasId) {
  const perFrame = new Map();
  for (const s of Array.isArray(sesi) ? sesi : []) {
    const tugas = (s.tugas || []).find((t) => String(t.id) === String(tugasId));
    if (!tugas) continue;
    for (const k of Array.isArray(tugas.klik) ? tugas.klik : []) {
      const x = Number(k?.x), y = Number(k?.y);
      if (k?.frame == null || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (!perFrame.has(k.frame)) perFrame.set(k.frame, []);
      perFrame.get(k.frame).push({ x, y, jenis: k.jenis || "hotspot" });
    }
  }
  return [...perFrame.entries()]
    .map(([frame, titik]) => ({ frame, jumlah: titik.length, titik }))
    .sort((a, b) => Number(a.frame) - Number(b.frame));
}

// Metrik klik lanjutan (Fase 8). Semua murni; rekaman lama tanpa `t`/`target` aman.
export const RAGE_MIN = 3;
export const RAGE_JEDA_MS = 1000;
export const RAGE_JARAK = 40;

const bulat1 = (nilai) => (Number.isFinite(nilai) ? Math.round(nilai * 10) / 10 : null);

export function targetDiharapkan(peta, tugas) {
  return jalurTerpendek(peta, tugas?.start, tugas?.goal)?.[1] ?? null;
}

export function firstClickPerTugas(sesi, tugasId, targetDiharapkan = null) {
  const harapan = targetDiharapkan == null ? null : String(targetDiharapkan);
  let total = 0, benar = 0, waktu = [];
  for (const s of Array.isArray(sesi) ? sesi : []) {
    const tugas = (s.tugas || []).find((t) => String(t.id) === String(tugasId));
    const klik = (tugas?.klik || []).find((k) => Number.isFinite(Number(k?.x)) && Number.isFinite(Number(k?.y)));
    if (!klik) continue;
    total++;
    const cocokTarget = harapan == null || klik.target == null || String(klik.target) === harapan;
    if (klik.jenis === "hotspot" && cocokTarget) benar++;
    const t = Number(klik.t);
    if (Number.isFinite(t) && t >= 0) waktu.push(Math.round(t / 100) / 10);
  }
  return {
    total,
    benar,
    salah: total - benar,
    rate: total ? round((benar / total) * 100) : null,
    rataDetik: waktu.length ? bulat1(average(waktu)) : null,
  };
}

export function rageClickPerTugas(sesi, tugasId) {
  const klaster = [];
  // Per sesi: `t` relatif awal tugas masing-masing, jadi klik lintas partisipan tak boleh digabung.
  for (const s of Array.isArray(sesi) ? sesi : []) {
    const tugas = (s.tugas || []).find((t) => String(t.id) === String(tugasId));
    const perFrame = new Map();
    for (const k of Array.isArray(tugas?.klik) ? tugas.klik : []) {
      const t = Number(k?.t), x = Number(k?.x), y = Number(k?.y);
      if (!Number.isFinite(t) || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      const frame = k.frame ?? "";
      if (!perFrame.has(frame)) perFrame.set(frame, []);
      perFrame.get(frame).push({ t, x, y });
    }
    for (const [frame, daftar] of perFrame) {
      daftar.sort((a, b) => a.t - b.t);
      let awal = 0;
      while (awal < daftar.length) {
        let akhir = awal;
        while (
          akhir + 1 < daftar.length
          && daftar[akhir + 1].t - daftar[awal].t <= RAGE_JEDA_MS
          && Math.hypot(daftar[akhir + 1].x - daftar[awal].x, daftar[akhir + 1].y - daftar[awal].y) <= RAGE_JARAK
        ) akhir++;
        const jumlah = akhir - awal + 1;
        if (jumlah >= RAGE_MIN) {
          klaster.push({ frame, mulai: daftar[awal].t, jumlah });
          awal = akhir + 1;
        } else awal++;
      }
    }
  }
  klaster.sort((a, b) => a.mulai - b.mulai);
  return { total: klaster.length, klaster };
}

export function skorSus(jawaban, items) {
  if (!Array.isArray(items) || items.length !== 10) return null;
  if (!jawaban || typeof jawaban !== "object") return null;
  let jumlah = 0;
  for (const [index, item] of items.entries()) {
    const nilai = jawaban[item?.kode];
    if (!Number.isInteger(nilai) || nilai < 1 || nilai > 5) return null;
    jumlah += index % 2 === 0 ? nilai - 1 : 5 - nilai;
  }
  return bulat1(jumlah * 2.5);
}

export function gradeSus(skor) {
  if (typeof skor !== "number" || !Number.isFinite(skor)) return null;
  if (skor >= 80.3) return { grade: "A", label: "Sangat baik" };
  if (skor >= 68) return { grade: "B", label: "Baik" };
  if (skor >= 51) return { grade: "C", label: "Cukup" };
  if (skor >= 38) return { grade: "D", label: "Kurang" };
  return { grade: "F", label: "Buruk" };
}

export function ringkasSus(sesi, items, jenis = "") {
  const nonaktif = { aktif: false, skor: null, grade: null, label: null, jumlah: 0, perPartisipan: [] };
  if (String(jenis ?? "").toLowerCase() !== "sus" || !Array.isArray(items) || items.length !== 10) return nonaktif;
  const perPartisipan = (Array.isArray(sesi) ? sesi : []).flatMap((s) => {
    const skor = skorSus(s?.kuesioner, items);
    return skor == null ? [] : [{ kode: s.kode, skor }];
  });
  const skor = perPartisipan.length ? bulat1(average(perPartisipan.map((p) => p.skor))) : null;
  const nilaiGrade = gradeSus(skor);
  return { aktif: true, skor, grade: nilaiGrade?.grade ?? null, label: nilaiGrade?.label ?? null, jumlah: perPartisipan.length, perPartisipan };
}
