import {
  sesiTerakhirPerKode, urutkan, namaMode, persen, detailPartisipan, ringkasPerTugas,
  modelLaporan, pilihSesi,
} from "./logic.js";

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80" role="img" aria-label="fig-usability-testing">
  <rect x="2" y="2" width="76" height="76" rx="16" fill="#111827"/>
  <rect x="14" y="16" width="40" height="30" rx="3" fill="none" stroke="#00d084" stroke-width="3"/>
  <rect x="26" y="30" width="34" height="26" rx="3" fill="#111827" stroke="#f9fafb" stroke-width="3"/>
  <circle cx="42" cy="44" r="6" fill="none" stroke="#00d084" stroke-width="3"/>
  <path d="M46.5 48.5 L52 54" stroke="#00d084" stroke-width="3" stroke-linecap="round"/>
</svg>`;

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
};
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
    id: "btnUnduhPdf", type: "button", class: "primary", text: "Pilih & Unduh PDF", disabled: true,
    onclick: () => bukaPilihan(),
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
  root.append(chrome, el("div", { id: "laporanApp-body" }, [renderFilterBar(), panelWrap]));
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
  const tombol = document.getElementById("btnUnduhPdf");
  if (tombol) tombol.disabled = !(state.seleksi.kode.size && state.seleksi.tugas.size);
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
      onclick: () => { state.tugasId = item.id; renderAktif(); },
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

function bukaPilihan() {
  // Panel pemilihan + dokumen cetak diisi pada Task B5.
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
    state.seleksi.kode = new Set((state.data.records || []).map((sesiItem) => sesiItem.kode));
    state.seleksi.tugas = new Set((state.data.tugas || []).map((item) => item.id));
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
