import {
  sesiTerakhirPerKode, urutkan, namaMode, persen, detailPartisipan, ringkasPerTugas,
  modelLaporan, pilihSesi, heatmapPerTugas,
  targetDiharapkan, firstClickPerTugas, rageClickPerTugas, ringkasSus,
} from "./logic.js";

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80" role="img" aria-label="fig-usability-testing">
  <rect x="2" y="2" width="76" height="76" rx="16" fill="#111827"/>
  <rect x="14" y="16" width="40" height="30" rx="3" fill="none" stroke="#00d084" stroke-width="3"/>
  <rect x="26" y="30" width="34" height="26" rx="3" fill="#111827" stroke="#f9fafb" stroke-width="3"/>
  <circle cx="42" cy="44" r="6" fill="none" stroke="#00d084" stroke-width="3"/>
  <path d="M46.5 48.5 L52 54" stroke="#00d084" stroke-width="3" stroke-linecap="round"/>
</svg>`;

const FOOTER_CETAK = "with ♥ Dhiar Harianto · github.com/Alfar0nt/fig-usability-testing · DRAFT — wajib ditinjau manusia";

const TABS = ["ringkasan", "tugas", "partisipan"];
const LABEL_TAB = { ringkasan: "Ringkasan", tugas: "Per Tugas", partisipan: "Per Partisipan" };
const KOLOM_RESPONS = [
  ["partisipan", "Partisipan"], ["status", "Status"], ["selesai_via", "Selesai via"],
  ["waktu", "Waktu"], ["langkah", "Langkah"], ["kesalahan", "Kesalahan"],
  ["jalurCocok", "Jalur cocok"], ["input", "Input"], ["followUp", "Follow-up"],
];

const state = {
  data: null,
  tab: "ringkasan",
  tugasId: null,
  kode: null,
  filter: { mode: "", status: "", cari: "" },
  sortRespons: { kunci: "partisipan", arah: "asc" },
  seleksi: { kode: new Set(), tugas: new Set() },
  peta: null,
  config: null,
  heatmapFrame: null,
  heatmapCetak: new Map(),
  heatmapCetakCache: null,
};
const gambarCache = new Map();
let spriteHeatmap = null;
let panels = {};

const app = () => document.getElementById("laporanApp");

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = String(value);
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child == null) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function svgDari(teks) {
  const wadah = document.createElement("span");
  wadah.className = "logo";
  wadah.innerHTML = LOGO_SVG;
  return wadah;
}

function angka(nilai, satuan = "") {
  const n = Number(nilai);
  if (nilai == null || nilai === "" || !Number.isFinite(n)) return "—";
  return `${Math.round(n * 10) / 10}${satuan}`;
}

function singkat(teks, batas = 60) {
  const isi = String(teks || "").trim();
  return isi.length > batas ? `${isi.slice(0, batas - 1)}…` : isi;
}

function bar(nilai, kelas = "") {
  const n = Number(nilai);
  const isi = el("div", { class: `bar-isi ${kelas}`.trim() });
  isi.style.width = `${Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0}%`;
  return el("div", { class: "bar", role: "img", "aria-label": `${Number.isFinite(n) ? Math.round(n) : 0}%` }, [isi]);
}

function badge(status) {
  const teks = status || "—";
  return el("span", { class: "badge", "data-status": teks, text: teks });
}

function teksInput(input) {
  const daftar = Array.isArray(input) ? input : [];
  return daftar.map((item) => `${item.nama}: ${item.nilai == null ? "(disembunyikan)" : item.nilai}`).join("; ") || "—";
}

function teksFollowUp(followUp) {
  const daftar = Object.entries(followUp || {}).filter(([, value]) => value != null && value !== "");
  return daftar.map(([kode, value]) => `${kode}=${value}`).join("; ") || "—";
}

function modeCocok(mode) {
  const filter = state.filter.mode;
  if (!filter) return true;
  if (filter === "__none") return !mode;
  return String(mode || "") === filter;
}

function statusCocok(status) {
  return !state.filter.status || String(status || "") === state.filter.status;
}

function cariCocok(...teks) {
  const kata = state.filter.cari.trim().toLowerCase();
  if (!kata) return true;
  return teks.join(" ").toLowerCase().includes(kata);
}

function sesi() {
  return sesiTerakhirPerKode(state.data?.records || []);
}

function sesiTerpilih() {
  return pilihSesi(sesiTerakhirPerKode(state.data?.records || []), { partisipan: [...state.seleksi.kode] });
}

function sesiLaporan() {
  const records = pilihSesi(state.data?.records || [], { partisipan: [...state.seleksi.kode] });
  return pilihSesi(sesiTerakhirPerKode(records), { tugas: [...state.seleksi.tugas] });
}

function renderFilterBar() {
  const opsiMode = [["", "Semua mode"], ["pemula", "pemula"], ["expert", "expert"], ["freeroam", "jelajah bebas"], ["__none", "tanpa mode"]]
    .map(([value, label]) => el("option", { value, text: label, selected: state.filter.mode === value || null }));
  const opsiStatus = [["", "Semua status"], ["Berhasil", "Berhasil"], ["Gagal", "Gagal"]]
    .map(([value, label]) => el("option", { value, text: label, selected: state.filter.status === value || null }));
  return el("div", { class: "filter-bar" }, [
    el("label", {}, [el("span", { text: "Mode sesi" }), el("select", {
      id: "filterMode",
      onchange: (event) => { state.filter.mode = event.target.value; renderAktif(); },
    }, opsiMode)]),
    el("label", {}, [el("span", { text: "Status" }), el("select", {
      id: "filterStatus",
      onchange: (event) => { state.filter.status = event.target.value; renderAktif(); },
    }, opsiStatus)]),
    el("label", {}, [el("span", { text: "Cari kode / teks" }), el("input", {
      id: "cariKode", type: "search", value: state.filter.cari, placeholder: "mis. P1",
      oninput: (event) => { state.filter.cari = event.target.value; renderAktif(); },
    })]),
  ]);
}

function renderChrome() {
  const root = app();
  root.textContent = "";
  const logoKotak = svgDari(LOGO_SVG);
  const cetak = el("button", {
    id: "btnUnduhPdf", type: "button", class: "primary", text: "Unduh PDF", disabled: true,
    onclick: () => cetakSekarang(),
  });
  const chrome = el("header", { class: "admin-chrome" }, [
    el("div", { class: "admin-top" }, [
      logoKotak,
      el("h1", { text: "Dashboard Usability" }),
      el("span", { class: "muted", text: state.data?.meta?.aplikasi || "—" }),
      el("div", { class: "admin-actions" }, [
        el("button", { id: "btnMuatUlang", type: "button", text: "Muat ulang", onclick: () => muat() }),
        el("a", { class: "muted", href: "/admin.csv", text: "CSV penuh" }),
        cetak,
      ]),
    ]),
    el("nav", { class: "tabs", role: "tablist" }, TABS.map((name) => el("button", {
      class: "tab", type: "button", role: "tab", "data-tab": name,
      "aria-selected": String(state.tab === name), text: LABEL_TAB[name],
      onclick: () => pilihTab(name),
    }))),
  ]);
  const panelWrap = el("div", { class: "panel-wrap" });
  panels = {};
  for (const name of TABS) {
    panels[name] = el("section", { "data-panel": name, role: "tabpanel", hidden: state.tab !== name });
    panelWrap.append(panels[name]);
  }
  root.append(chrome, el("div", { id: "laporanApp-body" }, [
    renderFilterBar(),
    el("div", { id: "pilihanPanel" }),
    panelWrap,
  ]));
  renderPilihan();
  perbaruiDokumen();
}

function pilihTab(name) {
  state.tab = name;
  for (const tombol of app().querySelectorAll("[data-tab]")) {
    tombol.setAttribute("aria-selected", String(tombol.dataset.tab === name));
  }
  for (const [nama, panel] of Object.entries(panels)) panel.hidden = nama !== name;
  renderAktif();
}

function bukaPartisipan(kode) {
  state.kode = kode;
  pilihTab("partisipan");
}

function renderAktif() {
  const panel = panels[state.tab];
  if (!panel) return;
  panel.textContent = "";
  if (state.tab === "ringkasan") renderRingkasan(panel);
  else if (state.tab === "tugas") renderPerTugas(panel);
  else renderPerPartisipan(panel);
  updateTombolCetak();
}

function kartuAngka(label, nilai, sub) {
  return el("div", { class: "kartu" }, [
    el("div", { class: "angka", text: nilai }),
    el("div", { class: "label", text: label }),
    sub ? el("div", { class: "label", text: sub }) : null,
  ]);
}

function renderRingkasan(panel) {
  const summary = state.data?.summary || {};
  const rates = Array.isArray(summary.successRate) ? summary.successRate : [];
  const efisiensi = Array.isArray(summary.efficiency) ? summary.efficiency : [];
  const total = rates.reduce((jumlah, row) => jumlah + (Number(row.total) || 0), 0);
  const berhasil = rates.reduce((jumlah, row) => jumlah + (Number(row.berhasil) || 0), 0);
  const waktu = efisiensi.map((row) => Number(row.rataWaktu)).filter(Number.isFinite);
  const rataWaktu = waktu.length ? waktu.reduce((a, b) => a + b, 0) / waktu.length : null;
  const sesiTerpilih = sesi();

  panel.append(el("div", { class: "grid-kartu" }, [
    kartuAngka("Rata-rata success rate", total ? persen(berhasil, total) : "—", `${rates.length} tugas`),
    kartuAngka("Rata-rata waktu", angka(rataWaktu, " dtk"), "per tugas"),
    kartuAngka("Kepuasan", summary.rataKeseluruhan == null ? "—" : `${angka(summary.rataKeseluruhan)}/5`, summary.kategori || "—"),
    kartuAngka("Total sesi", String((state.data?.records || []).length), `${sesiTerpilih.length} partisipan`),
  ]));

  const bebas = barisBebas(sesiTerpilih);
  if (bebas.length) {
    const waktuBebas = bebas.map((row) => Number(row.waktu_detik)).filter(Number.isFinite);
    const rata = waktuBebas.length ? waktuBebas.reduce((a, b) => a + b, 0) / waktuBebas.length : null;
    panel.append(el("div", { class: "kartu bebas" }, [
      el("div", { class: "angka", text: `${bebas.length} sesi` }),
      el("div", { class: "label", text: `Jelajah bebas — rata-rata durasi ${angka(rata, " detik")}` }),
    ]));
  }

  const sus = ringkasSus(sesi(), state.data?.kuesioner || [], state.config?.kuesioner?.jenis);
  if (sus.aktif) {
    const seksiSus = el("section", { class: "sus", "data-sus": "" }, [
      el("h2", { text: "Skor SUS" }),
      el("p", {
        class: "sus-skor", "data-sus-skor": "",
        text: sus.skor == null
          ? "Belum ada jawaban lengkap."
          : `${sus.skor} / 100 · Grade ${sus.grade} (${sus.label})`,
      }),
    ]);
    const tabelSus = el("table", { class: "tabel" });
    tabelSus.append(el("thead", {}, [el("tr", {}, [el("th", { text: "Kode" }), el("th", { class: "num", text: "Skor" })])]));
    const tbodySus = el("tbody");
    if (!sus.perPartisipan.length) {
      tbodySus.append(el("tr", {}, [el("td", { colspan: 2, text: "Belum ada jawaban lengkap." })]));
    }
    for (const row of sus.perPartisipan) {
      tbodySus.append(el("tr", {}, [
        el("td", { text: row.kode }),
        el("td", { class: "num", text: row.skor == null ? "—" : String(row.skor) }),
      ]));
    }
    tabelSus.append(tbodySus);
    seksiSus.append(tabelSus);
    panel.append(seksiSus);
  } else {
    panel.append(el("p", { class: "muted", "data-sus-nonaktif": "", text: "Skor SUS belum aktif (kuesioner bukan jenis sus)." }));
  }

  panel.append(el("h2", { text: "Narasi DRAFT" }));
  const narasi = summary.narrative || {};
  for (const [kunci, judul] of [["effectiveness", "Efektivitas"], ["efficiency", "Efisiensi"], ["satisfaction", "Kepuasan"]]) {
    panel.append(el("h3", { text: judul }));
    const daftar = Array.isArray(narasi[kunci]) ? narasi[kunci] : [];
    const ul = el("ul");
    if (!daftar.length) ul.append(el("li", { class: "muted", text: "Belum ada data." }));
    for (const baris of daftar) ul.append(el("li", { text: baris }));
    panel.append(ul);
  }

  panel.append(el("h2", { text: "Keberhasilan per tugas" }));
  const tabel = el("table", { class: "tabel" }, [
    el("thead", {}, [el("tr", {}, [
      el("th", { text: "Tugas" }), el("th", { class: "num", text: "Berhasil" }),
      el("th", { class: "num", text: "Gagal" }), el("th", { class: "num", text: "Total" }),
      el("th", { class: "num", text: "Rate" }), el("th", { class: "bar-sel", text: "Bar" }),
    ])]),
  ]);
  const tbody = el("tbody");
  if (!rates.length) tbody.append(el("tr", {}, [el("td", { colspan: 6, text: "Belum ada data." })]));
  for (const row of rates) {
    tbody.append(el("tr", {}, [
      el("td", { text: row.tugas }), el("td", { class: "num", text: angka(row.berhasil) }),
      el("td", { class: "num", text: angka(row.gagal) }), el("td", { class: "num", text: angka(row.total) }),
      el("td", { class: "num", text: row.rate == null ? "—" : persen(row.berhasil, row.total) }),
      el("td", {}, [bar(row.rate)]),
    ]));
  }
  tabel.append(tbody);
  panel.append(tabel);

  panel.append(el("h2", { text: "Distribusi kategori klik" }));
  const distribusi = Object.entries(summary.distribusiKategori || {});
  const tabelDistribusi = el("table", { class: "tabel" });
  const tbodyDistribusi = el("tbody");
  if (!distribusi.length) tbodyDistribusi.append(el("tr", {}, [el("td", { text: "Belum ada data." })]));
  for (const [kategori, jumlah] of distribusi) {
    tbodyDistribusi.append(el("tr", {}, [el("td", { text: kategori }), el("td", { class: "num", text: angka(jumlah) })]));
  }
  tabelDistribusi.append(tbodyDistribusi);
  panel.append(tabelDistribusi, el("p", { class: "muted", text: "Kategori area-tak-berfungsi perlu ditinjau manual." }));

  panel.append(el("h2", { text: "Masalah teratas" }));
  const masalah = Array.isArray(summary.masalahTeratas) ? summary.masalahTeratas : [];
  if (!masalah.length) panel.append(el("p", { class: "muted", text: "Belum ada masalah tercatat." }));
  for (const item of masalah) {
    panel.append(el("div", { class: "kartu" }, [
      el("div", { class: "angka", text: item.layar || "—" }),
      el("div", { class: "label", text: `${item.frekuensi || 0} kejadian` }),
      el("p", { text: `Rekomendasi: ${item.rekomendasi || "—"}` }),
    ]));
  }
}

function barisBebas(daftarSesi) {
  const hasil = [];
  for (const sesiItem of daftarSesi || []) {
    for (const task of sesiItem.tugas || []) if (task?.id === "BEBAS") hasil.push(task);
  }
  return hasil;
}

function ringkasFollowUpTugas(rows, daftar) {
  return (Array.isArray(daftar) ? daftar : []).map((item) => {
    const nilai = rows.map((row) => row.followUp?.[item.kode]).filter((value) => value != null && value !== "");
    if (item.jenis === "teks") return { item, teks: nilai.map(String).slice(0, 5).join(" | ") || "—" };
    if (item.jenis === "skala") {
      const angkaNilai = nilai.map(Number).filter(Number.isFinite);
      const rata = angkaNilai.length ? angkaNilai.reduce((a, b) => a + b, 0) / angkaNilai.length : null;
      return { item, teks: rata == null ? "—" : `rata ${angka(rata)} (${nilai.length} jawaban)` };
    }
    const jumlah = {};
    for (const value of nilai) jumlah[String(value)] = (jumlah[String(value)] || 0) + 1;
    return { item, teks: Object.entries(jumlah).map(([value, count]) => `${value}: ${count}`).join("; ") || "—" };
  });
}

function donut(rate) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 42 42");
  svg.setAttribute("width", "96");
  svg.setAttribute("height", "96");
  svg.setAttribute("role", "img");
  const nilai = Number(rate);
  svg.setAttribute("aria-label", `Success rate ${Number.isFinite(nilai) ? Math.round(nilai) : 0}%`);
  const latar = document.createElementNS(ns, "circle");
  latar.setAttribute("cx", "21"); latar.setAttribute("cy", "21"); latar.setAttribute("r", "15.9155");
  latar.setAttribute("fill", "none"); latar.setAttribute("stroke", "#e3e9f0"); latar.setAttribute("stroke-width", "6");
  const isi = document.createElementNS(ns, "circle");
  isi.setAttribute("cx", "21"); isi.setAttribute("cy", "21"); isi.setAttribute("r", "15.9155");
  isi.setAttribute("fill", "none"); isi.setAttribute("stroke", "#155eef"); isi.setAttribute("stroke-width", "6");
  isi.setAttribute("stroke-dasharray", `${Number.isFinite(nilai) ? Math.min(100, Math.max(0, nilai)) : 0} 100`);
  isi.setAttribute("transform", "rotate(-90 21 21)");
  const teks = document.createElementNS(ns, "text");
  teks.setAttribute("x", "21"); teks.setAttribute("y", "22.6");
  teks.setAttribute("text-anchor", "middle"); teks.setAttribute("font-size", "8");
  teks.textContent = Number.isFinite(nilai) ? `${Math.round(nilai)}%` : "—";
  svg.append(latar, isi, teks);
  return svg;
}

function barisRespons(tugasId) {
  const rows = (state.data?.summary?.observation || []).filter((row) => String(row.tugas) === String(tugasId));
  return rows.filter((row) => modeCocok(row.modeSesi) && statusCocok(row.status)
    && cariCocok(row.partisipan, teksInput(row.input), teksFollowUp(row.followUp)));
}

function muatGambar(url) {
  if (!url) return Promise.resolve(null);
  if (!gambarCache.has(url)) {
    gambarCache.set(url, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    }));
  }
  return gambarCache.get(url);
}

function ambilSpriteHeatmap() {
  if (spriteHeatmap) return spriteHeatmap;
  const ukuran = 128;
  const canvas = document.createElement("canvas");
  canvas.width = ukuran;
  canvas.height = ukuran;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(ukuran / 2, ukuran / 2, 0, ukuran / 2, ukuran / 2, ukuran / 2);
    g.addColorStop(0, "rgba(255,80,40,0.55)");
    g.addColorStop(0.45, "rgba(255,180,0,0.30)");
    g.addColorStop(1, "rgba(40,120,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, ukuran, ukuran);
  }
  spriteHeatmap = canvas;
  return spriteHeatmap;
}

async function gambarHeatmap(canvas, frameId, titik, viewBox) {
  const w = Number(viewBox?.width) || 1440;
  const h = Number(viewBox?.height) || 900;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // Catatan: PNG frame diasumsikan seukuran viewBox (1440×900); bila tidak, titik sesat.
  const frame = (state.peta?.frames || []).find((f) => String(f.id) === String(frameId));
  const img = frame?.image ? await muatGambar(`/${frame.image}`) : null;
  ctx.save();
  if (img) ctx.drawImage(img, 0, 0, w, h);
  else { ctx.fillStyle = "#0b1020"; ctx.fillRect(0, 0, w, h); }
  ctx.restore();
  const sprite = ambilSpriteHeatmap();
  const radius = Math.max(24, Math.min(w, h) / 12);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const t of titik) {
    ctx.drawImage(sprite, t.x - radius, t.y - radius, radius * 2, radius * 2);
  }
  ctx.restore();
}

function rinciJenis(titik) {
  const rinci = {};
  for (const t of titik || []) rinci[t.jenis] = (rinci[t.jenis] || 0) + 1;
  return rinci;
}

async function siapkanHeatmapCetak() {
  const kode = [...state.seleksi.kode].sort().join(",");
  const tugas = [...state.seleksi.tugas].sort().join(",");
  const kunci = `${kode}|${tugas}|${(state.data?.records || []).length}`;
  if (state.heatmapCetakCache === kunci) return state.heatmapCetak;
  const peta = new Map();
  if (!state.peta || !kode || !tugas) {
    state.heatmapCetak = peta;
    state.heatmapCetakCache = kunci;
    return peta;
  }
  const terpilih = sesiLaporan();
  const viewBox = state.peta.viewBox;
  for (const item of state.data?.tugas || []) {
    if (!state.seleksi.tugas.has(item.id)) continue;
    for (const grup of heatmapPerTugas(terpilih, item.id)) {
      try {
        const canvas = document.createElement("canvas");
        await gambarHeatmap(canvas, grup.frame, grup.titik, viewBox);
        peta.set(`${item.id}::${grup.frame}`, {
          dataUrl: canvas.toDataURL("image/png"),
          jumlah: grup.jumlah,
          rinci: rinciJenis(grup.titik),
        });
      } catch {
        // Degradasi: lewati frame yang gagal di-encode (mis. SecurityError) agar cetak tetap jalan.
      }
    }
  }
  state.heatmapCetak = peta;
  state.heatmapCetakCache = kunci;
  return peta;
}

function seksiHeatmap(item) {
  const seksi = el("section", { class: "heatmap", "data-heatmap": "" });
  seksi.append(el("h3", { text: "Heatmap klik" }));
  if (!state.seleksi.kode.size) {
    seksi.append(el("p", { class: "muted", text: "Pilih minimal satu partisipan untuk melihat heatmap." }));
    return seksi;
  }
  const terpilih = pilihSesi(sesiTerakhirPerKode(state.data?.records || []), { partisipan: [...state.seleksi.kode] });
  const frameList = heatmapPerTugas(terpilih, item.id);
  if (!frameList.length) {
    seksi.append(el("p", { class: "muted", text: "Belum ada klik terekam untuk tugas ini." }));
    return seksi;
  }
  const frameAktif = frameList.some((g) => String(g.frame) === String(state.heatmapFrame))
    ? state.heatmapFrame
    : frameList.reduce((a, b) => (b.jumlah > a.jumlah ? b : a)).frame;
  const chips = el("div", { class: "heatmap-chips" });
  for (const g of frameList) {
    const nama = (state.peta?.frames || []).find((f) => String(f.id) === String(g.frame))?.name;
    const aktif = String(g.frame) === String(frameAktif);
    chips.append(el("button", {
      type: "button",
      class: `heatmap-chip${aktif ? " aktif" : ""}`,
      "data-heatmap-frame": g.frame,
      "aria-pressed": String(aktif),
      text: `Frame ${g.frame}${nama ? ` · ${nama}` : ""} (${g.jumlah})`,
      onclick: () => { state.heatmapFrame = g.frame; renderAktif(); },
    }));
  }
  const grup = frameList.find((g) => String(g.frame) === String(frameAktif)) || frameList[0];
  const rinci = rinciJenis(grup.titik);
  const teksRinci = Object.entries(rinci).map(([jenis, n]) => `${n} ${jenis}`).join(" · ");
  const canvas = el("canvas", {
    class: "heatmap-canvas", "data-heatmap-canvas": "",
    role: "img", "aria-label": `Heatmap klik frame ${grup.frame} — ${grup.jumlah} klik${teksRinci ? ` (${teksRinci})` : ""}`,
  });
  const jumlah = el("p", { class: "heatmap-jumlah", "data-heatmap-jumlah": "", text: `${grup.jumlah} klik${teksRinci ? ` — ${teksRinci}` : ""}` });
  seksi.append(chips, canvas, jumlah);
  queueMicrotask(() => { gambarHeatmap(canvas, grup.frame, grup.titik, state.peta?.viewBox); });
  return seksi;
}

function seksiMetrikKlik(item) {
  const seksi = el("section", { class: "metrik-klik", "data-metrik-klik": "" });
  const barisFirst = el("p", { class: "metrik-baris", "data-metrik-first": item.id });
  const barisRage = el("p", { class: "metrik-baris", "data-metrik-rage": item.id });
  if (!state.seleksi.kode.size) {
    barisFirst.textContent = "First-click: Pilih minimal satu partisipan.";
  } else {
    const terpilih = sesiTerpilih();
    const target = targetDiharapkan(state.peta, item);
    const first = firstClickPerTugas(terpilih, item.id, target);
    barisFirst.textContent = first.total
      ? `First-click benar ${first.rate == null ? "—" : `${first.rate}%`} (${first.benar}/${first.total}) · rata ${first.rataDetik == null ? "—" : `${first.rataDetik} dtk`}`
      : "First-click: belum ada klik terekam.";
    const rage = rageClickPerTugas(terpilih, item.id);
    barisRage.textContent = `Rage-click ${rage.total}×`;
  }
  seksi.append(barisFirst, barisRage);
  return seksi;
}

function renderPerTugas(panel) {
  const daftar = state.data?.tugas || [];
  if (!daftar.length) {
    panel.append(el("section", { class: "panel" }, [el("p", { class: "muted", text: "Belum ada tugas di config." })]));
    return;
  }
  if (!state.tugasId || !daftar.some((item) => String(item.id) === String(state.tugasId))) state.tugasId = daftar[0].id;
  const ringkas = ringkasPerTugas(sesi(), daftar);
  const sidebar = el("aside", { class: "sidebar" });
  for (const item of daftar) {
    const r = ringkas.find((row) => String(row.id) === String(item.id));
    sidebar.append(el("button", {
      class: `daftar-item${String(item.id) === String(state.tugasId) ? " aktif" : ""}`,
      type: "button", "data-tugas-id": item.id,
      onclick: () => { state.tugasId = item.id; state.heatmapFrame = null; renderAktif(); },
    }, [
      el("strong", { text: item.id }),
      el("span", { class: "sub", text: `${singkat(item.skenario, 48)} · ${r ? persen(r.berhasil, r.total) : "—"}` }),
    ]));
  }

  const item = daftar.find((tugas) => String(tugas.id) === String(state.tugasId));
  const r = ringkas.find((row) => String(row.id) === String(item.id)) || { berhasil: 0, gagal: 0, total: 0, rate: null, rataWaktu: null, rataLangkah: null, jalurCocok: 0, kesalahan: 0 };
  const rows = barisRespons(item.id);
  const konten = el("section", { class: "panel" }, [
    el("h2", { text: `${item.id} — ${item.role || "tugas"}` }),
    el("p", { text: item.skenario || "—" }),
    el("p", { class: "muted", text: `Indikator: ${item.indikator || "—"}` }),
    el("p", { class: "muted", text: `Batasan: ${item.batasan || "—"}` }),
    el("div", { class: "grid-kartu" }, [
      el("div", { class: "kartu" }, [donut(r.rate), el("div", { class: "label", text: "Success rate" })]),
      kartuAngka("Berhasil", angka(r.berhasil), `${r.total} sesi`),
      kartuAngka("Rata-rata waktu", angka(r.rataWaktu, " dtk"), "per sesi"),
      kartuAngka("Rata-rata langkah", angka(r.rataLangkah), "klik"),
      kartuAngka("Jalur cocok", `${angka(r.jalurCocok)} / ${angka(r.total)}`, "sesi sesuai jalur"),
      kartuAngka("Kesalahan", angka(r.kesalahan), "baris dengan hambatan"),
    ]),
  ]);
  konten.append(seksiHeatmap(item), seksiMetrikKlik(item));

  if (Array.isArray(state.data?.followUp) && state.data.followUp.length) {
    konten.append(el("h3", { text: "Jawaban lanjutan (agregat)" }));
    const tabelFollow = el("table", { class: "tabel" });
    const tbodyFollow = el("tbody");
    for (const baris of ringkasFollowUpTugas(rows, state.data.followUp)) {
      tbodyFollow.append(el("tr", {}, [
        el("td", { text: baris.item.kode }),
        el("td", { text: baris.item.pertanyaan || baris.item.label || baris.item.kode }),
        el("td", { text: baris.teks }),
      ]));
    }
    tabelFollow.append(tbodyFollow);
    konten.append(tabelFollow);
  }

  konten.append(el("h3", { text: `Respons (${rows.length})` }));
  const tabel = el("table", { class: "tabel", "data-tabel": "respons" });
  const thead = el("thead");
  const trHead = el("tr");
  for (const [kunci, label] of KOLOM_RESPONS) {
    trHead.append(el("th", {}, [el("button", {
      type: "button", text: `${label}${state.sortRespons.kunci === kunci ? (state.sortRespons.arah === "asc" ? " ▲" : " ▼") : ""}`,
      onclick: () => {
        if (state.sortRespons.kunci === kunci) state.sortRespons.arah = state.sortRespons.arah === "asc" ? "desc" : "asc";
        else state.sortRespons = { kunci, arah: "asc" };
        renderAktif();
      },
    })]));
  }
  thead.append(trHead);
  const tbody = el("tbody");
  if (!rows.length) tbody.append(el("tr", {}, [el("td", { colspan: KOLOM_RESPONS.length, text: "Tidak ada baris cocok filter." })]));
  for (const row of urutkan(rows, state.sortRespons.kunci, state.sortRespons.arah)) {
    const tr = el("tr", {
      "data-partisipan": row.partisipan, tabindex: 0,
      onclick: () => bukaPartisipan(row.partisipan),
      onkeydown: (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); bukaPartisipan(row.partisipan); } },
    });
    tr.append(
      el("td", { text: row.partisipan }),
      el("td", {}, [badge(row.status)]),
      el("td", { text: row.selesai_via || "—" }),
      el("td", { class: "num", text: angka(row.waktu, " dtk") }),
      el("td", { class: "num", text: angka(row.langkah) }),
      el("td", { text: row.kesalahan || "—" }),
      el("td", { text: row.jalurCocok === true ? "ya" : row.jalurCocok === false ? "tidak" : "—" }),
      el("td", { text: teksInput(row.input) }),
      el("td", { text: teksFollowUp(row.followUp) }),
    );
    tbody.append(tr);
  }
  tabel.append(thead, tbody);
  konten.append(tabel);
  panel.append(el("div", { class: "dua-kolom" }, [sidebar, konten]));
}

function kartuInfo(label, nilai) {
  return el("div", { class: "kartu" }, [
    el("div", { class: "nilai", text: nilai || "—" }),
    el("div", { class: "label", text: label }),
  ]);
}

function formatWaktu(iso) {
  if (!iso) return "—";
  const tanggal = new Date(iso);
  return Number.isNaN(tanggal.getTime())
    ? String(iso)
    : tanggal.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

function kartuTugasDetail(kartu) {
  const wadah = el("div", { class: "kartu-tugas" }, [
    el("h4", {}, [el("span", { text: kartu.id }), " ", badge(kartu.status || "—")]),
    el("div", { class: "baris", text: `Waktu: ${angka(kartu.waktuDetik, " dtk")} · Langkah: ${angka(kartu.langkah)} · Selesai via: ${kartu.selesaiVia || "—"}` }),
    el("div", { class: "baris", text: `Jalur cocok: ${kartu.jalurCocok === true ? "ya" : kartu.jalurCocok === false ? "tidak" : "—"}` }),
  ]);
  if (Array.isArray(kartu.input) && kartu.input.length) {
    wadah.append(el("div", { class: "baris" }, [
      el("span", { text: "Input: " }),
      el("span", { class: "input-nilai", text: teksInput(kartu.input) }),
    ]));
  }
  const followUp = teksFollowUp(kartu.followUp);
  if (followUp !== "—") wadah.append(el("div", { class: "baris", text: `Follow-up: ${followUp}` }));
  const kategori = Object.entries(kartu.kesalahan || {});
  if (!kategori.length) {
    wadah.append(el("div", { class: "baris muted", text: "Kesalahan klik: tidak ada" }));
  } else {
    const ul = el("ul", { class: "baris" });
    for (const [nama, detail] of kategori) {
      ul.append(el("li", { text: `${nama}: ${detail.jumlah}× (${detail.layar.join(", ") || "layar tidak diketahui"})` }));
    }
    wadah.append(el("div", { class: "baris", text: "Kesalahan klik:" }), ul);
  }
  return wadah;
}

function renderPerPartisipan(panel) {
  const daftar = sesi().filter((sesiItem) => modeCocok(sesiItem.mode_sesi || "")
    && cariCocok(sesiItem.kode, sesiItem.karakteristik, sesiItem.pengalaman)
    && (!state.filter.status || (sesiItem.tugas || []).some((task) => task.id !== "BEBAS" && statusCocok(task.status))));
  if (!state.kode || !daftar.some((sesiItem) => sesiItem.kode === state.kode)) state.kode = daftar[0]?.kode || null;

  const sidebar = el("aside", { class: "sidebar" });
  if (!daftar.length) sidebar.append(el("p", { class: "muted", text: "Tidak ada partisipan cocok filter." }));
  for (const sesiItem of daftar) {
    sidebar.append(el("button", {
      class: `daftar-item${sesiItem.kode === state.kode ? " aktif" : ""}`,
      type: "button", "data-kode": sesiItem.kode,
      onclick: () => { state.kode = sesiItem.kode; renderAktif(); },
    }, [
      el("strong", { text: sesiItem.kode }),
      el("span", { class: "sub", text: `${namaMode(sesiItem.mode_sesi)} · percobaan ${Number(sesiItem.percobaan) || 1}` }),
    ]));
  }

  const record = daftar.find((sesiItem) => sesiItem.kode === state.kode);
  const konten = el("section", { class: "panel" });
  if (!record) {
    konten.append(el("p", { class: "muted", text: "Pilih partisipan di kiri." }));
    panel.append(el("div", { class: "dua-kolom" }, [sidebar, konten]));
    return;
  }
  const detail = detailPartisipan(record, state.data?.tugas || [], state.data?.kuesioner || []);
  const index = daftar.findIndex((sesiItem) => sesiItem.kode === state.kode);
  const navigasi = el("div", { class: "pilih-aksi" }, [
    el("button", {
      type: "button", text: "← Sebelumnya", disabled: index <= 0,
      onclick: () => { state.kode = daftar[index - 1].kode; renderAktif(); },
    }),
    el("button", {
      type: "button", text: "Berikutnya →", disabled: index >= daftar.length - 1,
      onclick: () => { state.kode = daftar[index + 1].kode; renderAktif(); },
    }),
  ]);
  konten.append(el("h2", { text: `Partisipan ${detail.kode}` }), navigasi);

  konten.append(el("div", { class: "grid-kartu" }, [
    kartuInfo("Mode sesi", detail.mode),
    kartuInfo("Percobaan", `ke-${detail.percobaan}`),
    kartuInfo("Karakteristik", detail.karakteristik),
    kartuInfo("Pengalaman", detail.pengalaman),
    kartuInfo("Perangkat", [detail.perangkat.browser, detail.perangkat.os, detail.perangkat.layar].filter(Boolean).join(" · ")),
    kartuInfo("Mulai", formatWaktu(detail.mulai)),
    kartuInfo("Selesai", formatWaktu(detail.selesai)),
    kartuInfo("Bantuan sorot klik", detail.bantuan.sorotKlik ? `${detail.bantuan.sorotKlikKali}×` : "tidak dipakai"),
  ]));

  konten.append(el("h3", { text: "Tugas" }));
  if (!detail.tugas.length) konten.append(el("p", { class: "muted", text: "Tidak ada tugas terpilih atau tercatat pada sesi terakhir." }));
  for (const kartu of detail.tugas) konten.append(kartuTugasDetail(kartu));

  if (detail.bebas) {
    konten.append(el("h3", { text: "Jelajah bebas" }));
    konten.append(kartuTugasDetail(detail.bebas));
  }

  konten.append(el("h3", { text: "Kuesioner" }));
  if (!detail.kuesioner.length) {
    konten.append(el("p", { class: "muted", text: "Belum ada kuesioner." }));
  } else {
    const tabel = el("table", { class: "tabel" });
    const tbody = el("tbody");
    for (const item of detail.kuesioner) {
      tbody.append(el("tr", {}, [
        el("td", { text: item.kode }),
        el("td", { text: item.pernyataan }),
        el("td", { class: "num", text: item.nilai == null ? "—" : `${item.nilai}/5` }),
      ]));
    }
    tabel.append(tbody);
    konten.append(tabel);
  }

  konten.append(el("h3", { text: "Komentar" }));
  konten.append(el("p", { text: detail.komentar || "Tidak ada komentar." }));
  panel.append(el("div", { class: "dua-kolom" }, [sidebar, konten]));
}

function kotakPilih(attrs, tercentang, saatUbah) {
  const kotak = el("input", { type: "checkbox", ...attrs });
  kotak.checked = Boolean(tercentang);
  kotak.addEventListener("change", saatUbah);
  return kotak;
}

function renderPilihan() {
  const wadah = document.getElementById("pilihanPanel");
  if (!wadah) return;
  wadah.textContent = "";
  const panel = el("section", { class: "pilih-panel", "aria-label": "Pilih untuk laporan" }, [
    el("h2", { text: "Pilih untuk laporan" }),
  ]);
  const kodes = [...new Set((state.data?.records || []).map((sesiItem) => sesiItem.kode).filter(Boolean))]
    .sort((a, b) => String(a).localeCompare(String(b), "id"));
  const daftarTugas = state.data?.tugas || [];

  const grupKode = el("fieldset", {}, [el("legend", { text: "Partisipan" })]);
  const semuaKode = kotakPilih({ id: "pilihSemuaKode" }, kodes.length > 0 && kodes.every((kode) => state.seleksi.kode.has(kode)), () => {
    for (const kode of kodes) {
      if (semuaKode.checked) state.seleksi.kode.add(kode);
      else state.seleksi.kode.delete(kode);
    }
    pilihanBerubah(true);
  });
  grupKode.append(el("label", {}, [semuaKode, el("span", { text: "Semua partisipan" })]));
  if (!kodes.length) grupKode.append(el("p", { class: "muted", text: "Belum ada data partisipan." }));
  const daftarKode = el("div", { class: "pilih-grup" });
  for (const kode of kodes) {
    daftarKode.append(el("label", {}, [
      kotakPilih({ "data-pilih-kode": kode }, state.seleksi.kode.has(kode), (event) => {
        if (event.target.checked) state.seleksi.kode.add(kode);
        else state.seleksi.kode.delete(kode);
        pilihanBerubah();
      }),
      el("span", { text: kode }),
    ]));
  }
  grupKode.append(daftarKode);

  const grupTugas = el("fieldset", {}, [el("legend", { text: "Tugas" })]);
  const semuaTugas = kotakPilih({ id: "pilihSemuaTugas" }, daftarTugas.length > 0 && daftarTugas.every((item) => state.seleksi.tugas.has(item.id)), () => {
    for (const item of daftarTugas) {
      if (semuaTugas.checked) state.seleksi.tugas.add(item.id);
      else state.seleksi.tugas.delete(item.id);
    }
    pilihanBerubah(true);
  });
  grupTugas.append(el("label", {}, [semuaTugas, el("span", { text: "Semua tugas" })]));
  if (!daftarTugas.length) grupTugas.append(el("p", { class: "muted", text: "Belum ada tugas di config." }));
  const daftarId = el("div", { class: "pilih-grup" });
  for (const item of daftarTugas) {
    daftarId.append(el("label", {}, [
      kotakPilih({ "data-pilih-id": item.id }, state.seleksi.tugas.has(item.id), (event) => {
        if (event.target.checked) state.seleksi.tugas.add(item.id);
        else state.seleksi.tugas.delete(item.id);
        pilihanBerubah();
      }),
      el("span", { text: `${item.id} — ${singkat(item.skenario, 42)}` }),
    ]));
  }
  grupTugas.append(daftarId);

  panel.append(grupKode, grupTugas, el("p", {
    id: "pesanPilihan", class: "muted",
    text: state.seleksi.kode.size && state.seleksi.tugas.size
      ? `${state.seleksi.kode.size} partisipan · ${state.seleksi.tugas.size} tugas dipilih`
      : "Pilih minimal satu partisipan dan satu tugas.",
  }), el("p", { class: "hint", text: "Di dialog cetak, matikan Headers and footers agar footer laporan tidak ganda." }));
  wadah.append(panel);
  updateTombolCetak();
}

function updateTombolCetak() {
  const tombol = document.getElementById("btnUnduhPdf");
  const sah = state.seleksi.kode.size > 0 && state.seleksi.tugas.size > 0;
  if (tombol) tombol.disabled = !sah;
  const pesan = document.getElementById("pesanPilihan");
  if (pesan) {
    pesan.textContent = sah
      ? `${state.seleksi.kode.size} partisipan · ${state.seleksi.tugas.size} tugas dipilih`
      : "Pilih minimal satu partisipan dan satu tugas.";
  }
}

function namaBerkas(teks) {
  return String(teks || "aplikasi").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim() || "aplikasi";
}

function tanggalBerkas(iso) {
  const tanggal = iso ? new Date(iso) : new Date();
  return Number.isNaN(tanggal.getTime()) ? new Date().toISOString().slice(0, 10) : tanggal.toISOString().slice(0, 10);
}

function cetakKartu(label, nilai) {
  return el("div", { class: "cetak-kartu" }, [
    el("div", { class: "angka", text: nilai }),
    el("div", { class: "label", text: label }),
  ]);
}

function tabelDokumen(kolom, baris) {
  const tabel = el("table");
  tabel.append(el("thead", {}, [el("tr", {}, kolom.map((judul) => el("th", { text: judul })))]));
  const tbody = el("tbody");
  if (!baris.length) tbody.append(el("tr", {}, [el("td", { colspan: kolom.length, text: "Belum ada data." })]));
  for (const isi of baris) {
    tbody.append(el("tr", {}, isi.map((sel) => (sel instanceof Node
      ? el("td", {}, [sel])
      : el("td", { text: sel == null || sel === "" ? "—" : String(sel) })))));
  }
  tabel.append(tbody);
  return tabel;
}

function ringkasFollowUpDokumen(item) {
  if (!item) return "—";
  if (item.jenis === "teks") return (item.contoh || []).join(" | ") || "—";
  if (item.jenis === "skala") {
    const sebaran = Object.entries(item.sebaran || {}).map(([nilai, jumlah]) => `${nilai}: ${jumlah}`).join(", ");
    return `${item.rataRata == null ? "—" : `rata ${angka(item.rataRata)}`}${sebaran ? ` (${sebaran})` : ""}`;
  }
  return Object.entries(item.jumlah || {}).map(([nilai, jumlah]) => `${nilai}: ${jumlah}`).join("; ") || "—";
}

function bangunDokumen(model) {
  const summary = model.ringkasan || {};
  const rates = Array.isArray(summary.successRate) ? summary.successRate : [];
  const totalSesi = rates.reduce((jumlah, row) => jumlah + (Number(row.total) || 0), 0);
  const berhasil = rates.reduce((jumlah, row) => jumlah + (Number(row.berhasil) || 0), 0);
  const waktu = (summary.efficiency || []).map((row) => Number(row.rataWaktu)).filter(Number.isFinite);
  const rataWaktu = waktu.length ? waktu.reduce((a, b) => a + b, 0) / waktu.length : null;
  const frag = document.createDocumentFragment();

  frag.append(el("header", { class: "cetak-header" }, [
    el("div", { class: "cetak-logo" }, [svgDari(LOGO_SVG), el("strong", { text: "fig-usability-testing" })]),
    el("h1", { text: model.judul }),
    el("div", { class: "cetak-baris" }, [
      el("span", { text: `Tanggal: ${formatWaktu(model.tanggal)}` }),
      el("span", { text: `${model.jumlahPartisipan} partisipan · ${model.jumlahTugas} tugas` }),
      el("span", { text: `Mode sesi: ${model.modeLabel}` }),
    ]),
    el("p", { class: "cetak-draft", text: "DRAFT — wajib ditinjau manusia" }),
  ]));
  frag.append(el("div", { class: "cetak-disclaimer" }, [el("p", { text: model.disclaimer })]));

  frag.append(el("section", {}, [
    el("h2", { text: "Ringkasan Eksekutif" }),
    el("div", { class: "cetak-ringkasan" }, [
      cetakKartu("Success rate", totalSesi ? persen(berhasil, totalSesi) : "—"),
      cetakKartu("Rata-rata waktu", angka(rataWaktu, " dtk")),
      cetakKartu("Kepuasan", summary.rataKeseluruhan == null ? "—" : `${angka(summary.rataKeseluruhan)}/5`),
      cetakKartu("Partisipan", String(model.partisipan.length)),
    ]),
  ]));
  const narasi = summary.narrative || {};
  for (const [kunci, judul] of [["effectiveness", "Efektivitas"], ["efficiency", "Efisiensi"], ["satisfaction", "Kepuasan"]]) {
    const daftar = Array.isArray(narasi[kunci]) ? narasi[kunci] : [];
    frag.append(el("section", {}, [
      el("h3", { text: judul }),
      el("ul", {}, daftar.length ? daftar.map((teks) => el("li", { text: teks })) : [el("li", { class: "muted", text: "Belum ada data." })]),
    ]));
  }

  frag.append(el("section", {}, [
    el("h2", { text: "Keberhasilan Tugas" }),
    tabelDokumen(["Tugas", "Berhasil", "Gagal", "Total", "Rate", "Bar"], model.perTugas.map((row) => [
      row.id, row.berhasil, row.gagal, row.total, row.rate == null ? "—" : persen(row.berhasil, row.total), bar(row.rate),
    ])),
  ]));

  if (model.bebas) {
    frag.append(el("section", { class: "cetak-bebas" }, [
      el("h2", { text: "Jelajah Bebas" }),
      el("p", { text: `${model.bebas.jumlahSesi} sesi · rata-rata durasi ${angka(model.bebas.rataDurasi, " detik")}` }),
      tabelDokumen(["Partisipan", "Percobaan", "Mode", "Durasi", "Langkah"], model.bebas.baris.map((row) => [
        row.kode, row.percobaan, row.mode, angka(row.waktuDetik, " dtk"), angka(row.langkah),
      ])),
    ]));
  }

  frag.append(el("section", {}, [
    el("h2", { text: "Efisiensi" }),
    tabelDokumen(["Tugas", "Rata waktu", "Rata langkah", "Temuan"], (summary.efficiency || []).map((row) => [
      row.tugas, angka(row.rataWaktu, " dtk"), angka(row.rataLangkah), row.temuan || "—",
    ])),
  ]));

  frag.append(el("section", {}, [
    el("h2", { text: "Kepuasan" }),
    tabelDokumen(["Pernyataan", "Rata-rata", "Interpretasi"], (summary.satisfaction || []).map((row) => [
      row.pernyataan, angka(row.rata), row.interpretasi || "—",
    ])),
    el("p", { text: `Rata-rata keseluruhan: ${summary.rataKeseluruhan == null ? "—" : `${angka(summary.rataKeseluruhan)}/5`}` }),
  ]));

  const susCetak = ringkasSus(sesi(), state.data?.kuesioner || [], state.config?.kuesioner?.jenis);
  if (susCetak.aktif) {
    frag.append(el("section", { "data-sus-cetak": "" }, [
      el("h2", { text: "Skor SUS" }),
      el("p", {
        text: susCetak.skor == null
          ? "Belum ada jawaban lengkap."
          : `${susCetak.skor} / 100 · Grade ${susCetak.grade} (${susCetak.label})`,
      }),
      tabelDokumen(["Kode", "Skor"], susCetak.perPartisipan.map((row) => [row.kode, row.skor == null ? "—" : row.skor])),
    ]));
  }

  const terpilihCetak = sesiLaporan();
  const tugasCetak = (state.data?.tugas || []).filter((item) => state.seleksi.tugas.has(item.id));
  frag.append(el("section", { "data-metrik-cetak": "" }, [
    el("h2", { text: "Metrik Klik per Tugas" }),
    tabelDokumen(["Tugas", "First-click benar", "Rata waktu klik pertama", "Rage-click"], tugasCetak.map((item) => {
      const first = firstClickPerTugas(terpilihCetak, item.id, targetDiharapkan(state.peta, item));
      const rage = rageClickPerTugas(terpilihCetak, item.id);
      return [
        item.id,
        first.total ? `${first.rate == null ? "—" : `${first.rate}%`} (${first.benar}/${first.total})` : "belum ada klik",
        first.rataDetik == null ? "—" : `${first.rataDetik} dtk`,
        `Rage-click ${rage.total}×`,
      ];
    })),
  ]));

  if (state.heatmapCetak?.size) {
    const seksiCetak = el("section", { "data-heatmap-cetak": "" }, [
      el("h2", { text: "Heatmap klik (pratinjau)" }),
      el("p", { class: "muted", text: "Penyematan ke PDF final menyusul." }),
    ]);
    for (const [kunci, isi] of state.heatmapCetak) {
      const [tugasId, frame] = kunci.split("::");
      const rinci = Object.entries(isi.rinci || {}).map(([jenis, n]) => `${n} ${jenis}`).join(" · ");
      seksiCetak.append(el("figure", { class: "heatmap-cetak-item" }, [
        el("img", { src: isi.dataUrl, alt: `Heatmap klik ${tugasId} frame ${frame} — ${isi.jumlah} klik` }),
        el("figcaption", { text: `Tugas ${tugasId} · Frame ${frame} · ${isi.jumlah} klik${rinci ? ` — ${rinci}` : ""}` }),
      ]));
    }
    frag.append(seksiCetak);
  }

  const distribusi = Object.entries(summary.distribusiKategori || {});
  const maks = Math.max(1, ...distribusi.map(([, jumlah]) => Number(jumlah) || 0));
  frag.append(el("section", {}, [
    el("h2", { text: "Distribusi Kategori Klik" }),
    tabelDokumen(["Kategori", "Jumlah", "Bar"], distribusi.map(([kategori, jumlah]) => [
      kategori, jumlah, bar(((Number(jumlah) || 0) / maks) * 100),
    ])),
    el("p", { class: "muted", text: "Kategori area-tak-berfungsi perlu ditinjau manual; sebagian berasal dari elemen prototipe yang belum aktif." }),
  ]));

  frag.append(el("section", {}, [
    el("h2", { text: "Masalah Teratas" }),
    el("ul", {}, (summary.masalahTeratas || []).map((item) => el("li", {
      text: `${item.layar || "—"} — ${item.frekuensi || 0} kejadian. Rekomendasi: ${item.rekomendasi || "—"}`,
    }))),
  ]));

  for (const partisipan of model.partisipan) {
    const blok = el("section", { class: "cetak-partisipan" }, [
      el("h2", { text: `Partisipan ${partisipan.kode} — ${partisipan.mode}` }),
      el("p", { class: "cetak-baris", text: `Karakteristik: ${partisipan.karakteristik || "—"} · Pengalaman: ${partisipan.pengalaman || "—"} · Perangkat: ${[partisipan.perangkat.browser, partisipan.perangkat.os, partisipan.perangkat.layar].filter(Boolean).join(" · ") || "—"}` }),
      el("p", { class: "cetak-baris", text: `Percobaan ke-${partisipan.percobaan} · Mulai: ${formatWaktu(partisipan.mulai)} · Selesai: ${formatWaktu(partisipan.selesai)}` }),
    ]);
    const barisTugas = partisipan.tugas.map((task) => [
      task.id, task.status || "—", angka(task.waktuDetik, " dtk"), angka(task.langkah),
      task.jalurCocok === true ? "ya" : task.jalurCocok === false ? "tidak" : "—",
      teksInput(task.input), teksFollowUp(task.followUp),
    ]);
    if (partisipan.bebas) {
      barisTugas.push([partisipan.bebas.id, "Bebas", angka(partisipan.bebas.waktuDetik, " dtk"),
        angka(partisipan.bebas.langkah), "—", teksInput(partisipan.bebas.input), teksFollowUp(partisipan.bebas.followUp)]);
    }
    blok.append(tabelDokumen(["Tugas", "Status", "Waktu", "Langkah", "Jalur cocok", "Input", "Follow-up"], barisTugas));
    if (partisipan.kuesioner.length) {
      blok.append(tabelDokumen(["Kode", "Pernyataan", "Nilai"], partisipan.kuesioner.map((item) => [
        item.kode, item.pernyataan, item.nilai == null ? "—" : `${item.nilai}/5`,
      ])));
    }
    blok.append(el("p", { text: `Komentar: ${partisipan.komentar || "—"}` }));
    frag.append(blok);
  }

  const pertanyaan = new Map((model.followUp?.daftar || []).map((item) => [item.kode, item.pertanyaan || item.kode]));
  frag.append(el("section", {}, [
    el("h2", { text: "Jawaban Lanjutan (Agregat)" }),
    tabelDokumen(["Kode", "Pertanyaan", "Ringkasan"], Object.entries(model.followUp?.ringkas || {}).map(([kode, item]) => [
      kode, pertanyaan.get(kode) || kode, ringkasFollowUpDokumen(item),
    ])),
  ]));

  const kisi = el("table", { class: "cetak-tabel" });
  const tbody = el("tbody");
  const barisIsi = el("tr");
  const selIsi = el("td");
  selIsi.append(frag);
  barisIsi.append(selIsi);
  tbody.append(barisIsi);
  const tfoot = el("tfoot");
  const barisKaki = el("tr");
  barisKaki.append(el("td", { class: "cetak-footer", text: FOOTER_CETAK }));
  tfoot.append(barisKaki);
  kisi.append(tbody, tfoot);

  const hasil = document.createDocumentFragment();
  hasil.append(kisi);
  hasil.append(el("div", { class: "cetak-watermark", "aria-hidden": "true" }, [
    svgDari(LOGO_SVG), el("span", { text: "fig-usability-testing" }),
  ]));
  return hasil;
}

function perbaruiDokumen() {
  const wadah = document.getElementById("cetakLaporan");
  if (!wadah || !state.data) return null;
  const model = modelLaporan({
    meta: state.data.meta || {},
    tugas: state.data.tugas || [],
    kuesioner: state.data.kuesioner || [],
    followUp: state.data.followUp || [],
    records: state.data.records || [],
    pilihan: { partisipan: [...state.seleksi.kode], tugas: [...state.seleksi.tugas] },
  });
  wadah.textContent = "";
  if (model) wadah.append(bangunDokumen(model));
  return model;
}

function pilihanBerubah(penuh = false) {
  if (penuh) renderPilihan();
  else {
    // Jangan bangun ulang panel: checkbox yang baru diklik akan terlepas & fokus hilang.
    const semuaKode = document.getElementById("pilihSemuaKode");
    const semuaTugas = document.getElementById("pilihSemuaTugas");
    const kodes = [...new Set((state.data?.records || []).map((sesiItem) => sesiItem.kode).filter(Boolean))];
    const tugasIds = (state.data?.tugas || []).map((item) => item.id);
    if (semuaKode) semuaKode.checked = kodes.length > 0 && kodes.every((kode) => state.seleksi.kode.has(kode));
    if (semuaTugas) semuaTugas.checked = tugasIds.length > 0 && tugasIds.every((id) => state.seleksi.tugas.has(id));
  }
  updateTombolCetak();
  siapkanHeatmapCetak().then(() => { if (state.data) perbaruiDokumen(); });
}

async function cetakSekarang() {
  await siapkanHeatmapCetak();
  const model = perbaruiDokumen();
  if (!model) {
    updateTombolCetak();
    return;
  }
  const judulLama = document.title;
  document.title = `Laporan-Usability-${namaBerkas(model.aplikasi)}-${tanggalBerkas(model.tanggal)}`;
  try {
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    window.print();
  } finally {
    document.title = judulLama;
  }
}

async function muat() {
  const root = app();
  if (!root) return;
  root.textContent = "";
  root.append(el("p", { class: "muted", text: "Memuat laporan…" }));
  try {
    const response = await fetch("/api/report", { cache: "no-store" });
    if (response.status === 401) {
      root.textContent = "";
      root.append(el("section", { class: "panel" }, [
        el("h1", { text: "Sesi penguji berakhir" }),
        el("p", { class: "muted", text: "Token penguji tidak berlaku. Buka ulang /admin?t=… dari terminal server, lalu muat ulang." }),
      ]));
      return;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.data = await response.json();
    try { state.peta = await (await fetch("/api/prototype", { cache: "no-store" })).json(); }
    catch { state.peta = null; }
    try { state.config = await (await fetch("/api/config", { cache: "no-store" })).json(); }
    catch { state.config = null; }
    state.seleksi.kode = new Set((state.data.records || []).map((sesiItem) => sesiItem.kode));
    state.seleksi.tugas = new Set((state.data.tugas || []).map((item) => item.id));
    state.heatmapCetakCache = null;
    await siapkanHeatmapCetak();
    renderChrome();
    renderAktif();
  } catch (error) {
    root.textContent = "";
    root.append(el("section", { class: "panel" }, [
      el("h1", { text: "Gagal memuat laporan" }),
      el("p", { class: "error", text: error.message || String(error) }),
      el("button", { type: "button", class: "primary", text: "Coba lagi", onclick: () => muat() }),
    ]));
  }
}

if (typeof document !== "undefined") muat();
