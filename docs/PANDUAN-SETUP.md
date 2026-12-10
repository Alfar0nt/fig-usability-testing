# Panduan Setup — fig-usability-testing

Dua jalur. Pilih satu.

## Jalur A — dipandu agen (disarankan)

1. Buka folder repo ini di harness agen kamu (OpenCode, Claude Code, Codex, Cursor, …).
2. Tempel prompt ini:

> Baca `AGENTS.md` di repo ini dan jalankan alur setup fig-usability-testing untuk proyek
> saya. Tanyakan satu per satu, jangan asumsi. Setelah selesai, jalankan satu sesi uji-coba
> dan tunjukkan hasilnya.

3. Agen akan menanyakan: aplikasi apa, sumber Figma/FigCraft + halaman, MCP sudah ada atau
   belum, jumlah partisipan, daftar tugas (sudah ada atau digenerate), indikator + batasan,
   peran, kuesioner, port.
4. Jawab seadanya. Semua jawaban menjadi `config.json`.

## Jalur B — manual

```sh
git clone https://github.com/Alfar0nt/fig-usability-testing.git
cd fig-usability-testing
node -v            # harus v20 atau lebih
```

Lalu:

1. Salin `templates/kuisioner.json` menjadi bagian `kuesioner` di `config.json` bila ingin
   mengubah pernyataan.
2. Ekspor frame ke `public/frames/<id>.png` (lebar 1440).
3. `node tools/build-map.mjs --config config.json --raw tools/raw/<nama>.json`
4. `node tools/export-frames.mjs --map public/prototype-map.json`
5. `node server.mjs`
6. Buka `http://localhost:8080/` (partisipan) dan `/admin` (penguji).

## Persyaratan

| Hal | Nilai |
|---|---|
| Node | ≥ 20 (tanpa dependency npm) |
| Browser | Chrome/Brave/Firefox terbaru, zoom 100% |
| Layar partisipan | laptop; 1366×768 ke atas |
| Jaringan | server dan partisipan di LAN yang sama |

### Windows vs WSL

Keduanya didukung, tetapi perintahnya berbeda:

| | WSL / Linux | Windows langsung |
|---|---|---|
| Jalankan server | `node server.mjs` (node WSL) | `node server.mjs` (PowerShell) |
| Buka firewall | PowerShell host: `scripts/allow-port.ps1 -Port 8080` | sama |
| Cek IP LAN | `ip addr` / `hostname -I` | `ipconfig` |
| Path di config | relatif | relatif |

Jangan jalankan server WSL sambil `node` menunjuk binari Windows (atau sebaliknya): server
tidak akan benar-benar *listen* dan peserta tidak bisa membuka. Pastikan `node -v` berhasil di
terminal tempat kamu menjalankan `node server.mjs`.

## Mode manual (tanpa MCP Figma/FigCraft)

Kalau MCP tidak ada, atau ada tapi tidak mengekspos interaksi prototipe:

1. Ekspor PNG tiap frame sendiri ke `public/frames/<nama>.png`.
2. Susun `public/prototype-map.json` mengikuti bentuk di
   `docs/specs/2026-12-10-fig-usability-testing-design.md` §10.2.
3. Lanjutkan `node tools/export-frames.mjs` → `node server.mjs`.

`build-map` **tidak** dipakai di jalur ini. Jangan mengarang koordinat hotspot: lebih baik
menanyakan pemilik desain.

## Mode demo

```sh
node server.mjs --demo
```

Memakai `demo/` (3 frame placeholder, 5 tugas) untuk mencoba antarmuka tanpa prototipe nyata.
Jangan memakai hasil demo sebagai data laporan.

## Kalau gagal

| Gejala | Sebab | Tindakan |
|---|---|---|
| `Peta tidak punya hotspot (0)` | MCP tidak mengekspos interaksi | Jalur manual, atau lengkapi hotspot di prototipe |
| `frame tidak ditemukan: <nama>` | `config.tugas.items` salah nama | Samakan dengan nama frame di peta |
| `frame ganda: ...` | dua frame bernama sama | Beri nama unik di Figma/FigCraft |
| Peserta tidak bisa membuka | port tertutup / beda jaringan | `allow-port.ps1`, cek IP LAN |
| Halaman kosong / gambar tidak muncul | `frames/` tidak lengkap | `node tools/export-frames.mjs` |

## Setelah setup

- Jalankan satu sesi uji-coba (`P0`) lalu hapus atau arsipkan.
- Ikuti `docs/PANDUAN-SESI.md` saat menguji partisipan sungguhan.
- Hasil: `/admin`, `/admin.csv`, `data/laporan.md`, `data/summary.json`.