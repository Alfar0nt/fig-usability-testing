import { blankSession, restoreSession, toFrameSpace, classifyClick, distanceToHotspot, kategoriKlik, modeSesiSah, inputDisimpan, jalurTerpendek, jalurCocok, kartuAwal } from "./logic.js";

const $ = (selector) => document.querySelector(selector);
const STORAGE_KEY = "fig_usability_session_v1";
const TOKEN_KEY = "fut_token";
const app = $("#app");
const steps = [...document.querySelectorAll("[data-step]")];
let config;
let map;
let session;
let remoteSessions = [];
let highlighted = false;
let scale = 1;
let inputTimer = null;

const activeTask = () => session?.ui?.tugasAktif;
const taskRecord = (id) => session?.tugas?.find((task) => task.id === id);
const frameById = (id) => map.frames.find((frame) => Number(frame.id) === Number(id));
const taskById = (id) => map.tasks.find((task) => task.id === id);
const remainingTasks = () => map.tasks.filter((task) => !taskRecord(task.id));

function save() {
  if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}
function tokenSesi() {
  try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
}
function headerToken() {
  const token = tokenSesi();
  return token ? { "x-token": token } : {};
}
function showStep(step) {
  session.ui.step = step;
  for (const element of steps) element.hidden = Number(element.dataset.step) !== step;
  app.classList.toggle("testing", step === 2);
  document.body.classList.toggle("tugas-aktif", step === 2);
  save();
}
function attemptNumber(code) {
  return remoteSessions.filter((item) => item.kode === code).reduce((max, item) => Math.max(max, Number(item.percobaan) || 0), 0) + 1;
}
function updateAttemptHint() {
  const code = $("#kode").value.trim();
  $("#kodeHint").textContent = code ? `Sesi ini akan disimpan sebagai percobaan ${attemptNumber(code)}.` : "Masukkan kode partisipan.";
}
function renderTaskStatus() {
  const root = $("#taskstatus");
  const chips = $("#chips");
  root.replaceChildren();
  chips.replaceChildren();
  for (const task of map.tasks) {
    const record = taskRecord(task.id);
    const status = activeTask()?.id === task.id ? "Berjalan" : record?.status || "Belum";
    const item = document.createElement("li");
    item.textContent = `${task.id}: ${status}`;
    root.append(item);
    const chip = document.createElement("span");
    chip.textContent = task.id;
    chip.dataset.status = status;
    chips.append(chip);
  }
}
function modeAktif() {
  return modeSesiSah(new URLSearchParams(location.search).get("mode")) || modeSesiSah(config?.modeSesi) || "expert";
}
function terapkanMode() {
  const mode = modeAktif();
  session.mode_sesi = mode;
  if (!session.tampilan || typeof session.tampilan !== "object") session.tampilan = {};
  if (typeof session.tampilan.instruksiTerbuka !== "boolean") session.tampilan.instruksiTerbuka = config?.tampilan?.ciutkanInstruksi !== true;
  document.body.classList.toggle("mode-pemula", mode === "pemula");
  if (mode === "pemula") {
    $("#btnBerhasil").textContent = "Sudah selesai";
    $("#btnGagal").textContent = "Lewati tugas";
  }
  renderInstruksi();
  save();
}
function renderInstruksi() {
  const aside = $("#instruksi");
  if (!aside) return;
  const buka = session?.tampilan?.instruksiTerbuka !== false;
  aside.dataset.posisi = config?.tampilan?.posisiInstruksi || "kiri-bawah";
  aside.classList.toggle("tertutup", !buka);
  const tombol = $("#btnInstruksi");
  tombol.textContent = buka ? "Sembunyikan instruksi" : "Tampilkan instruksi";
  tombol.setAttribute("aria-expanded", String(buka));
}
function masukLayarPenuh() {
  try {
    const hasil = document.documentElement.requestFullscreen?.();
    if (hasil && typeof hasil.catch === "function") hasil.catch(() => {});
  } catch { /* layar penuh opsional; kegagalan tidak menghentikan tugas */ }
}
function setLocked(locked) {
  const stage = $("#stage");
  stage.classList.toggle("is-locked", locked);
  document.body.classList.toggle("is-running", !locked);
  $("#btnBerhasil").disabled = locked;
  $("#btnGagal").disabled = locked;
  updateScale();
}
function tampilKartuMisi(status) {
  const terbuka = status === "misi" || status === "selesai";
  $("#kartuMisi").hidden = !terbuka;
  document.body.classList.toggle("lembar-terbuka", terbuka);
  $("#stage").inert = terbuka;
  document.querySelector(".topbar").inert = terbuka;
  if (terbuka) (status === "selesai" ? $("#btnLanjutKuesioner") : $("#btnMulai")).focus();
  updateScale();
}
function formatTimer(milliseconds) {
  const tenths = Math.floor(Math.max(0, milliseconds) / 100);
  return `${String(Math.floor(tenths / 600)).padStart(2, "0")}:${String(Math.floor((tenths % 600) / 10)).padStart(2, "0")}.${tenths % 10}`;
}
function updateTimer() {
  const active = activeTask();
  const completed = session?.ui?.tugasSelesai && taskRecord(session.ui.tugasSelesai);
  $("#timer").textContent = active ? formatTimer(Date.now() - active.mulai_tugas) : formatTimer((completed?.waktu_detik || 0) * 1000);
}
function updateScale() {
  if (!map?.viewBox) return;
  const topbar = document.querySelector(".topbar");
  const viewport = $("#viewport");
  const notice = $("#scaleNotice");
  if (!topbar || !viewport) return;
  if (!app.classList.contains("testing")) {
    $("#scaleNotice").hidden = true;
    return;
  }
  const containerW = Math.max(1, viewport.clientWidth);
  const topbarH = Math.max(1, topbar.getBoundingClientRect().height);
  const slack = 24;
  let availableHeight = Math.max(1, window.innerHeight - topbarH - slack);
  scale = Math.min(1, containerW / map.viewBox.width, availableHeight / map.viewBox.height);
  if (scale < 0.72) {
    availableHeight = Math.max(1, availableHeight - 44);
    scale = Math.min(1, containerW / map.viewBox.width, availableHeight / map.viewBox.height);
  }
  const stage = $("#stage");
  stage.style.width = `${map.viewBox.width}px`;
  stage.style.height = `${map.viewBox.height}px`;
  stage.style.transform = `scale(${scale})`;
  stage.style.marginLeft = `${Math.max(0, (containerW - map.viewBox.width * scale) / 2)}px`;
  viewport.style.height = `${map.viewBox.height * scale}px`;
  $("#frameImg").style.width = `${map.viewBox.width}px`;
  $("#frameImg").style.height = `${map.viewBox.height}px`;
  $("#scaleNotice").hidden = scale >= 0.72;
}
function renderFrame() {
  const frame = frameById(session.ui.frameId);
  if (!frame) return;
  const stage = $("#stage");
  const image = $("#frameImg");
  stage.dataset.frameName = frame.name;
  stage.classList.toggle("show-hotspots", highlighted);
  image.alt = frame.name;
  const prefix = frame.image.startsWith("/") ? "" : "/";
  image.src = `${prefix}${frame.image}`;
  const layer = $("#hotspots");
  layer.replaceChildren();
  (frame.hotspots || []).forEach((hotspot, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hotspot";
    button.dataset.index = String(index);
    button.setAttribute("aria-label", hotspot.name || "Area interaksi");
    button.style.left = `${hotspot.x}px`;
    button.style.top = `${hotspot.y}px`;
    button.style.width = `${Math.max(1, hotspot.w)}px`;
    button.style.height = `${Math.max(1, hotspot.h)}px`;
    layer.append(button);
  });
  renderInputs(frame);
  $("#hintFrame").hidden = true;
  $("#overlayWrap").hidden = !session.ui.overlayDari;
  renderInstruksi();
  updateScale();
}
function renderInputs(frame) {
  const layer = $("#inputLayer");
  layer.replaceChildren();
  (frame.hotspots || []).forEach((hotspot, index) => {
    if (hotspot.tipe !== "input") return;
    const spec = hotspot.input || {};
    const jenis = spec.jenis || "teks";
    const identitas = spec.nama || hotspot.name || "";
    const field = jenis === "teks" && Number(hotspot.h) > 48 ? document.createElement("textarea") : document.createElement("input");
    if (field.tagName === "INPUT") field.type = { password: "password", email: "email", cari: "search" }[jenis] || "text";
    field.dataset.index = String(index);
    field.setAttribute("aria-label", identitas || "Kolom input");
    const tersimpan = (activeTask()?.input || []).find((item) => item.nama === identitas);
    if (tersimpan && inputDisimpan(jenis)) field.value = tersimpan.nilai ?? "";
    field.style.left = `${hotspot.x}px`;
    field.style.top = `${hotspot.y}px`;
    field.style.width = `${Math.max(1, hotspot.w)}px`;
    field.style.height = `${Math.max(1, hotspot.h)}px`;
    field.addEventListener("input", jadwalkanCatatInput);
    layer.append(field);
  });
}
function catatInput() {
  const active = activeTask();
  if (!active) return;
  const frame = frameById(session.ui.frameId);
  const baru = [];
  const nama = new Set();
  for (const field of $("#inputLayer").querySelectorAll("[data-index]")) {
    const hotspot = frame.hotspots[Number(field.dataset.index)];
    const spec = hotspot.input || {};
    const jenis = spec.jenis || "teks";
    const identitas = spec.nama || hotspot.name || "";
    const teks = field.value;
    const lama = (active.input || []).find((item) => item.nama === identitas);
    nama.add(identitas);
    baru.push(teks.length === 0 && lama?.terisi ? lama : { nama: identitas, jenis, terisi: teks.length > 0, panjang: teks.length, nilai: inputDisimpan(jenis) ? teks : null });
  }
  active.input = [...(active.input || []).filter((item) => !nama.has(item.nama)), ...baru];
  save();
}
function jadwalkanCatatInput() {
  clearTimeout(inputTimer);
  const frameId = session.ui.frameId;
  inputTimer = setTimeout(() => { if (session.ui.frameId === frameId) catatInput(); }, 300);
}
function renderTask() {
  const current = activeTask();
  const next = remainingTasks()[0];
  const statusKartu = kartuAwal(session, map.tasks);
  $("#btnLanjutKuesioner").hidden = !session.ui.tugasSelesai;
  $("#btnLanjutKuesioner").inert = false;
  const task = current ? taskById(current.id) : next;
  if (task && !session.ui.tugasSelesai) $("#btnLanjutKuesioner").hidden = true;
  if (!task) {
    $("#kartuMisiProgress").textContent = "Semua tugas selesai";
    $("#kartuMisiJudul").textContent = "Semua tugas selesai";
    $("#skenario").textContent = "Lanjut ke kuesioner untuk menutup sesi.";
    $("#kartuMisiMeta").textContent = "";
    $("#btnMulai").hidden = true;
    $("#btnLanjutKuesioner").hidden = false;
    $("#btnLanjutKuesioner").textContent = "Lanjut ke Kuesioner";
    renderTaskStatus();
    renderFrame();
    setLocked(true);
    tampilKartuMisi(statusKartu);
    return;
  }
  $("#btnMulai").hidden = false;
  $("#btnLanjutKuesioner").hidden = Boolean(current) || !session.ui.tugasSelesai;
  $("#btnLanjutKuesioner").textContent = next ? "Lanjut" : "Lanjut ke Kuesioner";
  $("#btnLanjutKuesioner").title = next ? "Lanjut ke tugas berikutnya" : "";
  $("#kartuMisiJudul").textContent = task.id;
  $("#kartuMisiProgress").textContent = `Tugas ${map.tasks.findIndex((item) => item.id === task.id) + 1} dari ${map.tasks.length}`;
  $("#skenario").textContent = task.skenario || "";
  $("#kartuMisiMeta").textContent = [task.indikator, task.batasan].filter(Boolean).join(" · ");
  $("#instruksi .skenario").textContent = `${task.id} — ${task.skenario || ""}`;
  $("#roleBadge").textContent = task.role || "";
  $("#progress").textContent = `Tugas ${map.tasks.findIndex((item) => item.id === task.id) + 1} dari ${map.tasks.length}`;
  if (!current) {
    session.ui.frameId = task.start;
    session.ui.overlayDari = null;
  }
  renderTaskStatus();
  renderFrame();
  setLocked(!current);
  tampilKartuMisi(statusKartu);
  updateTimer();
  save();
}
function recordMiss(frame, point, category, distance) {
  const active = activeTask();
  const event = {
    layar: frame?.name || "Tidak diketahui",
    frameId: frame?.id ?? session.ui.frameId,
    x: point.x,
    y: point.y,
    jarak_hotspot_px: distance,
    kategori_klik: category,
  };
  active.kesalahan_hambatan.push(event);
  if (category === "navigasi-buntu") active.jumlah_navigasi_buntu++;
  else if (category === "tanpa-data") active.jumlah_klik_tanpa_data++;
  else active.jumlah_kesalahan++;
}
function finishTask(status, via = "manual") {
  const active = activeTask();
  if (!active) return;
  const task = taskById(active.id);
  const jalurDiharapkan = jalurTerpendek(map, task.start, task.goal);
  const record = {
    id: active.id, role: task.role, status, selesai_via: via,
    waktu_detik: Math.round((Date.now() - active.mulai_tugas) / 100) / 10,
    jumlah_langkah: active.jumlah_langkah,
    jumlah_kesalahan: active.jumlah_kesalahan,
    jumlah_navigasi_buntu: active.jumlah_navigasi_buntu,
    jumlah_klik_tanpa_data: active.jumlah_klik_tanpa_data,
    kesalahan_hambatan: active.kesalahan_hambatan,
    jalur: active.jalur,
    kriteria_sukses: "goal",
    jalur_diharapkan: jalurDiharapkan,
    jalur_cocok: jalurDiharapkan ? jalurCocok(active.jalur, jalurDiharapkan) : null,
    input: active.input || [],
  };
  const index = session.tugas.findIndex((item) => item.id === active.id);
  if (index === -1) session.tugas.push(record);
  else session.tugas.splice(index, 1, record);
  session.ui.tugasAktif = null;
  session.ui.tugasSelesai = active.id;
  session.ui.frameId = task.goal;
  save();
  renderTask();
  bukaFollowUp(active.id);
}
function startTask() {
  if (activeTask()) return;
  const task = remainingTasks()[0];
  if (!task) return;
  session.tampilan = session.tampilan || {};
  session.tampilan.instruksiTerbuka = config.tampilan?.ciutkanInstruksi !== true;
  tampilKartuMisi("aktif");
  renderInstruksi();
  session.ui.tugasSelesai = null;
  session.ui.tugasAktif = {
    id: task.id, mulai_tugas: Date.now(), jumlah_langkah: 0, jumlah_kesalahan: 0,
    jumlah_navigasi_buntu: 0, jumlah_klik_tanpa_data: 0, kesalahan_hambatan: [], jalur: [task.start],
  };
  session.ui.frameId = task.start;
  renderTask();
}
function clickHotspot(event) {
  const active = activeTask();
  if (!active) return;
  const frame = frameById(session.ui.frameId);
  let point;
  if (event.detail === 0 && event.target.closest(".hotspot")) {
    const index = Number(event.target.closest(".hotspot").dataset.index);
    const hotspot = frame.hotspots[index];
    point = { x: hotspot.x + hotspot.w / 2, y: hotspot.y + hotspot.h / 2 };
  } else {
    point = toFrameSpace($("#stage").getBoundingClientRect(), event.clientX, event.clientY, map.viewBox);
  }
  const index = classifyClick(frame, point.x, point.y);
  if (index === -2) return;
  if (index < 0) {
    const distance = distanceToHotspot(frame, point.x, point.y);
    recordMiss(frame, point, kategoriKlik(distance), distance);
    save();
    return;
  }
  const hotspot = frame.hotspots[index];
  if (hotspot.target == null) {
    recordMiss(frame, point, "navigasi-buntu", 0);
    save();
    return;
  }
  active.jumlah_langkah++;
  clearTimeout(inputTimer);
  catatInput();
  if (hotspot.kind === "overlay") session.ui.overlayDari = frame.id;
  else session.ui.overlayDari = null;
  session.ui.frameId = hotspot.target;
  active.jalur.push(hotspot.target);
  renderTask();
  if (Number(hotspot.target) === Number(taskById(active.id).goal)) finishTask("Berhasil", "goal");
}
function bukaFollowUp(taskId) {
  const items = config?.followUp || [];
  const record = taskRecord(taskId);
  if (!items.length || !record) return;
  const body = $("#followUpBody");
  body.replaceChildren();
  for (const item of items) {
    if (!item?.kode) continue;
    const wajib = item.wajib ?? item.jenis !== "teks";
    const wrap = document.createElement("div");
    wrap.className = "fu-item";
    wrap.dataset.kode = item.kode;
    wrap.dataset.jenis = item.jenis || "pilihan";
    wrap.dataset.wajib = String(Boolean(wajib));
    const label = document.createElement("p");
    label.textContent = item.pertanyaan || item.kode;
    wrap.append(label);
    const sebelumnya = record.follow_up?.[item.kode];
    if (item.jenis === "teks") {
      const area = document.createElement("textarea");
      area.rows = 3;
      area.setAttribute("aria-label", item.pertanyaan || item.kode);
      area.value = sebelumnya ?? "";
      wrap.append(area);
    } else if (item.jenis === "skala") {
      const grup = document.createElement("div");
      grup.className = "fu-skala";
      const min = Number(item.min) || 1;
      const max = Number(item.max) || 5;
      for (let nilai = min; nilai <= max; nilai++) {
        const opsi = document.createElement("label");
        const teks = item.label?.[String(nilai)] ? `${nilai} ${escapeHtml(item.label[String(nilai)])}` : String(nilai);
        opsi.innerHTML = `<input type="radio" name="${escapeHtml(item.kode)}" value="${nilai}" ${Number(sebelumnya) === nilai ? "checked" : ""}> ${teks}`;
        grup.append(opsi);
      }
      wrap.append(grup);
    } else {
      const pilihan = item.jenis === "pilihan" ? (item.opsi || []) : ["ya", "tidak"];
      const terpilih = sebelumnya ?? (item.jenis === "pilihan" ? null : record.status === "Berhasil" ? "ya" : "tidak");
      for (const opsi of pilihan) {
        const o = document.createElement("label");
        o.className = "fu-opsi";
        o.innerHTML = `<input type="radio" name="${escapeHtml(item.kode)}" value="${escapeHtml(opsi)}" ${terpilih === opsi ? "checked" : ""}> ${escapeHtml(opsi)}`;
        wrap.append(o);
      }
    }
    body.append(wrap);
  }
  $("#followUpError").hidden = true;
  $("#btnLanjutKuesioner").disabled = true;
  $("#followUpModal").hidden = false;
  updateTombolFollowUp();
}
function semuaFollowUpWajibTerjawab() {
  for (const wrap of $("#followUpBody").querySelectorAll(".fu-item")) {
    if (wrap.dataset.wajib !== "true") continue;
    const area = wrap.querySelector("textarea");
    const radio = wrap.querySelector(`input[name="${CSS.escape(wrap.dataset.kode)}"]:checked`);
    if (area ? !area.value.trim() : !radio) return false;
  }
  return true;
}
function updateTombolFollowUp() {
  $("#btnFollowUpLanjut").disabled = !semuaFollowUpWajibTerjawab();
}
function tutupFollowUp() {
  $("#followUpModal").hidden = true;
  $("#btnLanjutKuesioner").disabled = false;
}
function simpanFollowUp() {
  if (!$("#followUpModal").hidden && !semuaFollowUpWajibTerjawab()) {
    $("#followUpError").hidden = false;
    return;
  }
  const record = taskRecord(session.ui.tugasSelesai);
  if (record) {
    const jawaban = {};
    for (const wrap of $("#followUpBody").querySelectorAll(".fu-item")) {
      const area = wrap.querySelector("textarea");
      const radio = wrap.querySelector(`input[name="${CSS.escape(wrap.dataset.kode)}"]:checked`);
      jawaban[wrap.dataset.kode] = area ? area.value.trim() : radio ? (wrap.dataset.jenis === "skala" ? Number(radio.value) : radio.value) : null;
    }
    record.follow_up = jawaban;
  }
  tutupFollowUp();
  save();
}
function pulihkanFollowUp() {
  const items = config?.followUp || [];
  const terakhir = session?.tugas?.at(-1);
  if (!items.length || !terakhir) return;
  if (items.some((item) => item?.kode && terakhir.follow_up?.[item.kode] == null)) bukaFollowUp(terakhir.id);
}
function renderQuestionnaire() {
  const items = config.kuesioner?.items || [];
  $("#likert").innerHTML = `<div class="likert-wrap"><table class="likert"><thead><tr><th>Pernyataan</th>${[1, 2, 3, 4, 5].map((score) => `<th>${score}</th>`).join("")}</tr></thead><tbody>${items.map((item) => `<tr><td>${escapeHtml(item.pernyataan)}</td>${[1, 2, 3, 4, 5].map((score) => `<td><input type="radio" name="${escapeHtml(item.kode)}" value="${score}" aria-label="${escapeHtml(item.kode)} ${score}" ${Number(session.kuesioner?.[item.kode]) === score ? "checked" : ""}></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  $("#instruksiSkala").textContent = config.kuesioner?.instruksi || "Beri nilai 1 sampai 5 untuk setiap pernyataan.";
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}
function perangkatTerdeteksi() {
  const ua = navigator.userAgent;
  const merek = (navigator.userAgentData?.brands || []).filter((b) => !/not.?a.?brand/i.test(b.brand));
  return {
    browser: merek.length ? merek.map((b) => `${b.brand} ${b.version}`).join(", ") : ua.replace(/^Mozilla\/5\.0 /, "").split(") ")[1] || ua,
    os: navigator.userAgentData?.platform || (/Windows/i.test(ua) ? "Windows" : /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" : /Mac OS X/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "Tidak diketahui"),
    layar: `${screen.width}x${screen.height}`,
    ua,
  };
}
function renderIdentity() {
  const prefix = config.partisipan?.prefixKode || "P";
  const code = session?.kode || `${prefix}1`;
  const deteksi = perangkatTerdeteksi();
  $("#appName").textContent = config.aplikasi || "Usability Test";
  document.title = config.aplikasi || "Usability Test";
  $("#formTitle").textContent = `Identitas partisipan — ${config.aplikasi || "Usability Test"}`;
  $("#formIntro").textContent = config.deskripsi || "Isi identitas sebelum memulai sesi.";
  $("#kode").value = code;
  $("#karakteristik").value = session?.karakteristik || "";
  $("#perangkatBrowser").value = session?.perangkat?.browser || deteksi.browser;
  $("#perangkatOs").value = session?.perangkat?.os || deteksi.os;
  $("#perangkatLayar").value = session?.perangkat?.layar || deteksi.layar;
  $("#komentar").value = session?.komentar || "";
  for (const input of document.querySelectorAll('input[name="pengalaman"]')) input.checked = input.value === session?.pengalaman;
  updateAttemptHint();
}
async function submitSession() {
  const questionnaire = {};
  for (const item of config.kuesioner?.items || []) {
    const answer = document.querySelector(`input[name="${CSS.escape(item.kode)}"]:checked`);
    if (answer) questionnaire[item.kode] = Number(answer.value);
  }
  if (Object.keys(questionnaire).length !== (config.kuesioner?.items || []).length) {
    $("#kuesionerError").textContent = "Jawab semua pernyataan sebelum mengirim.";
    $("#kuesionerError").hidden = false;
    return;
  }
  $("#kuesionerError").hidden = true;
  session.kuesioner = questionnaire;
  session.komentar = $("#komentar").value;
  session.selesai = new Date().toISOString();
  const button = $("#btnKirim");
  button.disabled = true;
  try {
    const response = await fetch("/api/state", { method: "POST", headers: { "content-type": "application/json", ...headerToken() }, body: JSON.stringify(session) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
    session.percobaan = result.percobaan;
    $("#hasil").textContent = `Terima kasih. Jawaban tersimpan sebagai ${session.kode}, percobaan ${result.percobaan}.`;
    localStorage.removeItem(STORAGE_KEY);
    showStep(4);
  } catch (error) {
    $("#kuesionerError").textContent = `Gagal menyimpan: ${error.message}. Jawaban tetap ada di browser; coba lagi.`;
    $("#kuesionerError").hidden = false;
    button.disabled = false;
  }
}
function attachEvents() {
  $("#kode").addEventListener("input", updateAttemptHint);
  $("#formIdentitas").addEventListener("submit", (event) => {
    event.preventDefault();
    const prefix = config.partisipan?.prefixKode || "P";
    const code = $("#kode").value.trim();
    const experience = document.querySelector('input[name="pengalaman"]:checked')?.value;
    if (!code.startsWith(prefix) || !/^\d+$/.test(code.slice(prefix.length)) || !$("#karakteristik").value.trim() || !experience) {
      $("#identitasError").textContent = "Isi kode partisipan, karakteristik, dan pengalaman.";
      $("#identitasError").hidden = false;
      return;
    }
    session = session?.kode === code ? session : blankSession(code);
    session.kode = code;
    session.percobaan = attemptNumber(code);
    session.karakteristik = $("#karakteristik").value.trim();
    session.pengalaman = experience;
    session.perangkat = { browser: $("#perangkatBrowser").value, os: $("#perangkatOs").value, layar: $("#perangkatLayar").value, ua: navigator.userAgent };
    terapkanMode();
    session.ui.frameId = map.tasks[0]?.start ?? null;
    $("#identitasError").hidden = true;
    showStep(2);
    renderTask();
  });
  $("#btnMulai").addEventListener("click", () => { masukLayarPenuh(); startTask(); });
  $("#btnInstruksi").addEventListener("click", () => {
    session.tampilan.instruksiTerbuka = session.tampilan.instruksiTerbuka === false;
    renderInstruksi();
    save();
  });
  $("#btnBerhasil").addEventListener("click", () => { clearTimeout(inputTimer); catatInput(); finishTask("Berhasil"); });
  $("#btnGagal").addEventListener("click", () => { clearTimeout(inputTimer); catatInput(); finishTask("Gagal"); });
  $("#hotspots").addEventListener("click", clickHotspot);
  $("#overlayClose").addEventListener("click", () => {
    if (!activeTask() || session.ui.overlayDari == null) return;
    session.ui.frameId = session.ui.overlayDari;
    session.ui.overlayDari = null;
    renderTask();
  });
  $("#btnSorot").addEventListener("click", () => {
    highlighted = !highlighted;
    $("#btnSorot").setAttribute("aria-pressed", String(highlighted));
    $("#stage").classList.toggle("show-hotspots", highlighted);
    if (highlighted) {
      session.bantuan.sorotKlik = true;
      session.bantuan.sorotKlikKali++;
    }
    save();
  });
  $("#btnLanjutKuesioner").addEventListener("click", () => {
    session.ui.tugasSelesai = null;
    if (remainingTasks().length) {
      tampilKartuMisi("misi");
      renderTask();
      return;
    }
    tampilKartuMisi("aktif");
    renderQuestionnaire();
    showStep(3);
  });
  $("#likert").addEventListener("change", () => {
    session.kuesioner = Object.fromEntries((config.kuesioner?.items || []).flatMap((item) => {
      const answer = document.querySelector(`input[name="${CSS.escape(item.kode)}"]:checked`);
      return answer ? [[item.kode, Number(answer.value)]] : [];
    }));
    save();
  });
  $("#komentar").addEventListener("input", () => { session.komentar = $("#komentar").value; save(); });
  $("#followUpBody").addEventListener("change", updateTombolFollowUp);
  $("#followUpBody").addEventListener("input", updateTombolFollowUp);
  $("#btnFollowUpLanjut").addEventListener("click", simpanFollowUp);
  $("#btnKirim").addEventListener("click", submitSession);
  $("#btnBaru").addEventListener("click", () => { localStorage.removeItem(STORAGE_KEY); location.reload(); });
  window.addEventListener("resize", updateScale);
  new ResizeObserver(updateScale).observe($("#viewport"));
}
async function init() {
  const params = new URLSearchParams(location.search);
  const dariTautan = params.get("t");
  if (dariTautan) {
    try { sessionStorage.setItem(TOKEN_KEY, dariTautan); } catch { /* penyimpanan sesi bisa diblokir peramban */ }
    params.delete("t");
    history.replaceState(null, "", `${location.pathname}${params.size ? `?${params}` : ""}`);
  }
  attachEvents();
  try {
    const [configResponse, mapResponse, stateResponse, whoamiResponse] = await Promise.all([
      fetch("/api/config", { cache: "no-store" }), fetch("/api/prototype", { cache: "no-store" }), fetch("/api/state", { cache: "no-store", headers: headerToken() }), fetch("/api/whoami", { cache: "no-store", headers: headerToken() }),
    ]);
    // 401 hanya muncul di mode publik (tanpa token/kadaluarsa); jangan lempar agar peserta dapat petunjuk.
    if (stateResponse.status === 401 || whoamiResponse.status === 401) {
      $("#identitasError").textContent = "Tautan ini tidak lengkap atau sudah tidak berlaku. Minta tautan baru ke penguji.";
      $("#identitasError").hidden = false;
      $("#formIdentitas button[type='submit']").disabled = true;
      return;
    }
    if (!configResponse.ok || !mapResponse.ok || !stateResponse.ok) throw new Error("Konfigurasi, peta, atau status sesi tidak tersedia.");
    [config, map] = await Promise.all([configResponse.json(), mapResponse.json()]);
    remoteSessions = (await stateResponse.json()).sessions || [];
    const whoami = await whoamiResponse.json().catch(() => ({}));
    if (!map.viewBox || !Array.isArray(map.frames) || !Array.isArray(map.tasks) || !map.tasks.length) throw new Error("Peta prototipe belum lengkap.");
    session = restoreSession(localStorage.getItem(STORAGE_KEY));
    if (!session) session = blankSession(`${config.partisipan?.prefixKode || "P"}1`);
    terapkanMode();
    renderIdentity();
    if (whoami?.publik && whoami.kode) {
      $("#kode").value = whoami.kode;
      $("#kode").readOnly = true;
      $("#kodeHint").textContent = "Kode partisipan dikunci untuk tautan ini.";
    }
    const step = Math.min(3, Math.max(1, Number(session.ui.step) || 1));
    if (step === 2) {
      showStep(2);
      renderTask();
      pulihkanFollowUp();
    } else if (step === 3) {
      renderQuestionnaire();
      $("#komentar").value = session.komentar || "";
      showStep(3);
    } else showStep(1);
    updateScale();
  } catch (error) {
    console.error("Gagal memuat harness:", error);
    app.innerHTML = `<section class="panel"><h1>Harness belum siap</h1><p>${escapeHtml(error.message)}</p></section>`;
  }
}

setInterval(updateTimer, 100);
init();
