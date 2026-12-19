import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KUNCI_RECORDS, bacaRecords, tulisRecords, buatDemoFetch, buatDemoFetchLazy, gabungSeed, resetDemo } from "../site-src/demo-api.js";

const config = JSON.parse(readFileSync(new URL("../demo/config.json", import.meta.url)));
const peta = JSON.parse(readFileSync(new URL("../demo/prototype-map.json", import.meta.url)));
const buatStorage = (awal = {}) => { const m = new Map(Object.entries(awal)); return { getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

// JSON rusak -> []
const rusak = buatStorage({ [KUNCI_RECORDS]: "{bukan json" });
assert.deepEqual(bacaRecords(rusak), []);

// localStorage diblokir -> []
assert.deepEqual(bacaRecords({ getItem() { throw new Error("blocked"); } }), []);

// route statis + whoami
let delegasi = 0;
const storage = buatStorage();
const f = await buatDemoFetch({ config, peta, storage, fetchAsli: async () => { delegasi++; return new Response("asli"); } });
const json = async (res) => ({ status: res.status, body: await res.json() });
assert.equal((await json(await f("/api/config"))).body.aplikasi, "Demo Futsal");
assert.equal((await json(await f("/api/prototype"))).body.frames.length, peta.frames.length);
assert.deepEqual((await json(await f("/api/whoami"))).body, { publik: false });
assert.deepEqual((await json(await f("/api/state"))).body, { sessions: [] });

// POST validasi
const post = (body, tipe = "application/json") => f("/api/state", { method: "POST", headers: { "content-type": tipe }, body: typeof body === "string" ? body : JSON.stringify(body) });
assert.equal((await post({ kode: "P1", mulai: "2026-01-01T00:00:00Z" }, "text/plain")).status, 415);
assert.equal((await post("{rusak")).status, 400);
assert.equal((await post({ kode: "", mulai: "x" })).status, 400);
const sesi = { kode: "P1", mulai: "2026-01-01T00:00:00Z", tugas: [], kuesioner: {} };
assert.deepEqual((await json(await post(sesi))).body, { ok: true, duplicate: false, percobaan: 1 });
assert.deepEqual((await json(await post(sesi))).body, { ok: true, duplicate: true, percobaan: 1 });
assert.deepEqual((await json(await post({ ...sesi, mulai: "2026-01-01T01:00:00Z" }))).body, { ok: true, duplicate: false, percobaan: 2 });
assert.equal((await json(await f("/api/state"))).body.sessions.length, 2);

// report: computeSummary di browser
const rep = (await json(await f("/api/report"))).body;
assert.equal(rep.meta.aplikasi, "Demo Futsal");
assert.equal(rep.records.length, 2);
assert.ok(Array.isArray(rep.summary.successRate));
assert.equal(rep.meta.publik, false);

// record tidak valid dibuang; valid tetap utuh
const campur = buatStorage({ [KUNCI_RECORDS]: JSON.stringify([null, { kode: "X" }, { kode: "Y", mulai: "z" }, { kode: "", mulai: "z" }, "teks", 7]) });
assert.deepEqual(bacaRecords(campur), [{ kode: "Y", mulai: "z" }]);

// /api/report dengan [null] -> 200, 0 record (bukan throw)
const repRusak = buatStorage({ [KUNCI_RECORDS]: JSON.stringify([null]) });
const fRusak = await buatDemoFetch({ config, peta, storage: repRusak, fetchAsli: async () => { throw new Error("tidak diharapkan"); } });
const repNull = await json(await fRusak("/api/report"));
assert.equal(repNull.status, 200);
assert.deepEqual(repNull.body.records, []);

// gagal tulis (quota/diblokir) -> 507, tidak ada record; gabungSeed -> -1
const penuh = buatStorage();
penuh.setItem = () => { throw new Error("QuotaExceededError"); };
const fGagal = await buatDemoFetch({ config, peta, storage: penuh, fetchAsli: async () => { throw new Error("tidak diharapkan"); } });
const postGagal = await json(await fGagal("/api/state", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kode: "P9", mulai: "2026-02-01T00:00:00Z" }) }));
assert.equal(postGagal.status, 507);
assert.equal(postGagal.body.ok, undefined);
assert.match(postGagal.body.error, /tidak tersimpan/);
assert.deepEqual((await json(await fGagal("/api/state"))).body.sessions, []);
assert.equal(gabungSeed(penuh, [{ kode: "D1", mulai: "a" }]), -1);
assert.deepEqual(bacaRecords(penuh), []);

// non-API diteruskan
await f("/frames/3.png");
assert.equal(delegasi, 1);

// shim lazy: tidak menunggu top-level await, aset dimuat saat pertama /api/*
const asetFetch = async (input) => {
  const path = new URL(input, "http://demo.local").pathname;
  if (path === "/config.json") return new Response(JSON.stringify(config), { headers: { "content-type": "application/json" } });
  if (path === "/prototype-map.json") return new Response(JSON.stringify(peta), { headers: { "content-type": "application/json" } });
  return new Response("asli");
};
const fl = await buatDemoFetchLazy({ storage: buatStorage(), fetchAsli: asetFetch });
assert.equal((await json(await fl("/api/config"))).body.aplikasi, "Demo Futsal");
assert.equal((await json(await fl("/api/prototype"))).body.frames.length, peta.frames.length);
assert.equal((await json(await fl("/api/state"))).body.sessions.length, 0);
assert.equal((await json(await fl("/api/report"))).body.records.length, 0);
assert.equal(await fl("/frames/3.png").then((r) => r.text()), "asli");

// seed merge idempoten + reset
const st = buatStorage();
const seed = [{ kode: "D1", mulai: "a", tugas: [] }];
assert.equal(gabungSeed(st, seed), 1);
assert.equal(gabungSeed(st, seed), 0);
assert.equal(bacaRecords(st).length, 1);
const st2 = buatStorage();
assert.equal(tulisRecords(st2, seed), true);
const ss = buatStorage({ fut_token: "x" });
st2.setItem("fig_usability_session_v1", "{}");
resetDemo(st2, ss);
assert.deepEqual(bacaRecords(st2), []);
assert.equal(st2.getItem("fig_usability_session_v1"), null);
assert.equal(ss.getItem("fut_token"), null);

console.log("OK check-demo-api");
