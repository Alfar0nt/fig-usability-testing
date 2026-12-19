import { computeSummary } from "../public/logic.js";

export const KUNCI_RECORDS = "fig_ut_demo_records_v1";
const KUNCI_SESI = "fig_usability_session_v1";
const KUNCI_TOKEN = "fut_token";

const recordSahih = (record) =>
  !!record && typeof record === "object" && !Array.isArray(record) &&
  typeof record.kode === "string" && record.kode.trim() !== "" &&
  typeof record.mulai === "string" && record.mulai.trim() !== "";

export function bacaRecords(storage) {
  try {
    const data = JSON.parse(storage.getItem(KUNCI_RECORDS));
    if (!Array.isArray(data)) return [];
    return data.filter(recordSahih);
  } catch {
    return [];
  }
}

export function tulisRecords(storage, records) {
  try {
    storage.setItem(KUNCI_RECORDS, JSON.stringify(records));
    return true;
  } catch {
    return false; // localStorage bisa diblokir atau penuh
  }
}

function konteksDari(config) {
  return {
    tasks: (config.tugas?.items || []).map(({ id }) => ({ id })),
    kuesioner: (config.kuesioner?.items || []).map(({ kode, pernyataan }) => ({ kode, pernyataan })),
    followUp: config.followUp || [],
  };
}

function contentTipe(headers) {
  if (!headers) return "";
  if (typeof Headers !== "undefined" && headers instanceof Headers) return headers.get("content-type") || "";
  if (typeof headers.get === "function") return headers.get("content-type") || "";
  const entri = Object.entries(headers).find(([nama]) => nama.toLowerCase() === "content-type");
  return entri ? String(entri[1] ?? "") : "";
}

function balasJson(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export function buatDemoFetch({ config, peta, storage, fetchAsli }) {
  const konteks = konteksDari(config);
  return async (input, init) => {
    const url = new URL(input?.url || input, "http://demo.local");
    const pathname = url.pathname;
    const method = String(init?.method || input?.method || "GET").toUpperCase();

    if (pathname === "/api/config" && method === "GET") return balasJson(200, config);
    if (pathname === "/api/prototype" && method === "GET") return balasJson(200, peta);
    if (pathname === "/api/whoami" && method === "GET") return balasJson(200, { publik: false });

    if (pathname === "/api/state" && method === "GET") {
      const records = bacaRecords(storage);
      return balasJson(200, { sessions: records.map(({ kode, percobaan }) => ({ kode, percobaan: percobaan || 1 })) });
    }

    if (pathname === "/api/state" && method === "POST") {
      const tipe = contentTipe(init?.headers).split(";")[0].trim().toLowerCase();
      if (tipe !== "application/json") return balasJson(415, { error: "Content-Type harus application/json." });
      let payload;
      try {
        payload = JSON.parse(init?.body);
      } catch {
        return balasJson(400, { error: "JSON tidak valid." });
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload) || typeof payload.kode !== "string" || !payload.kode.trim() || typeof payload.mulai !== "string" || !payload.mulai.trim()) {
        return balasJson(400, { error: "Body sesi wajib berupa objek dengan kode dan waktu mulai." });
      }
      const records = bacaRecords(storage);
      const existing = records.find((record) => record.kode === payload.kode && record.mulai === payload.mulai);
      if (existing) return balasJson(200, { ok: true, duplicate: true, percobaan: existing.percobaan || 1 });
      const percobaan = records.filter((record) => record.kode === payload.kode).reduce((max, record) => Math.max(max, Number(record.percobaan) || 0), 0) + 1;
      records.push({ ...payload, percobaan });
      if (!tulisRecords(storage, records)) {
        return balasJson(507, { error: "Data sesi tidak tersimpan: penyimpanan browser penuh atau diblokir." });
      }
      return balasJson(200, { ok: true, duplicate: false, percobaan });
    }

    if (pathname === "/api/report" && method === "GET") {
      const records = bacaRecords(storage);
      return balasJson(200, {
        meta: {
          aplikasi: config.aplikasi,
          deskripsi: config.deskripsi,
          jumlahPartisipan: Math.max(0, Number(config.partisipan?.jumlah) || 5),
          modeDefault: config.modeSesi || "expert",
          tanggal: new Date().toISOString(),
          publik: false,
        },
        tugas: config.tugas?.items || [],
        kuesioner: config.kuesioner?.items || [],
        followUp: config.followUp || [],
        records,
        summary: computeSummary(records, konteks),
      });
    }

    return fetchAsli(input, init);
  };
}

export function gabungSeed(storage, seed) {
  const records = bacaRecords(storage);
  let baru = 0;
  for (const item of seed || []) {
    if (!item || records.some((record) => record.kode === item.kode && record.mulai === item.mulai)) continue;
    records.push(item);
    baru++;
  }
  if (!baru) return 0;
  return tulisRecords(storage, records) ? baru : -1;
}

export function resetDemo(storage, sessionStorage) {
  for (const s of [storage, sessionStorage]) {
    for (const kunci of [KUNCI_RECORDS, KUNCI_SESI, KUNCI_TOKEN]) {
      try { s?.removeItem(kunci); } catch { /* penyimpanan bisa diblokir */ }
    }
  }
}

// Shim lazy: patik `window.fetch` langsung (bukan setelah top-level await), karena
// `app.js`/`admin.js` bisa memanggil `/api/config` sebelum aset siap.
export function buatDemoFetchLazy({ storage, fetchAsli = globalThis.fetch }) {
  let assets = null;
  const muat = async () => {
    if (assets) return assets;
    const ambil = (path) => fetchAsli(path, { cache: "no-store" }).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status} — ${path}`);
      return response.json();
    });
    const [config, peta] = await Promise.all([ambil("/config.json"), ambil("/prototype-map.json")]);
    assets = { config, peta };
    return assets;
  };
  return async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, "http://demo.local");
    if (!url.pathname.startsWith("/api/")) return fetchAsli(input, init);
    const { config, peta } = await muat();
    return buatDemoFetch({ config, peta, storage, fetchAsli })(input, init);
  };
}

if (typeof window !== "undefined" && !window.__demoApiTerpasang) {
  window.__demoApiTerpasang = true;
  const fetchAsli = window.fetch.bind(window);
  window.fetch = buatDemoFetchLazy({ storage: window.localStorage, fetchAsli });
}
