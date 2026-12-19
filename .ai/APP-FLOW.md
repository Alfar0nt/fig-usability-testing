# APP-FLOW — fig-usability-testing

## Alur setup (dijalankan agen, sekali per proyek)

```
prompt dari README
  └─ agen baca AGENTS.md
      ├─ Q1 nama aplikasi ──────────────┐
      ├─ Q2 sumber: figma|figcraft + link + halaman
      ├─ Q3 MCP ada? ── tidak ──> panduan pasang / jatuh ke mode manual
      ├─ Q4 jumlah partisipan (≥5)
      ├─ Q5 daftar soal tugas? ada ──> tempel
      │                        belum ──> generate 5 dari alur frame
      ├─ Q6 indikator + batasan tiap tugas
      ├─ Q7 peran/persona + aturanPeran
      ├─ Q8 kuesioner: 7 baku | SUS 10 item (templates/kuisioner-sus.json) | ubah/tambah/hapus
      ├─ Q9 port + nama berkas hasil
      ├─ Q10 mode sesi default (pemula|expert)
      ├─ Q11 posisi panel instruksi + ciutkan otomatis
      ├─ Q12 kolom input di prototipe
      └─ Q13 akses publik? (cloudflared) ──> config.publik
      ↓ tulis config.json
  ekspor frame PNG ─> demo/public/frames/
  node tools/build-map.mjs        ← gagal keras bila frame/hotspot 0
  node tools/export-frames.mjs    ← gagal bila PNG ≠ frame
  node server.mjs [--demo] [--public]
      ↓
  http://<ip-lan>:<port>/   (peserta)   http://<ip-lan>:<port>/admin   (penguji)
```

## Cabang akses publik (Q13 = ya)

```
node server.mjs --public
  ├─ ada cloudflared  → spawn → URL https://<acak>.trycloudflare.com
  └─ tidak ada        → cetak dua perintah manual (cloudflared / ssh -R localhost.run)
      ↓
  tautan per slot: https://<host>/?t=<tokenP1>&mode=pemula   ... P5
  tautan penguji:  https://<host>/admin?t=<tokenAdmin>
      ↓ peserta lepas: kode partisipan terkunci dari tokennya
      ↓ empat notice: laptop jangan sleep · koneksi hidup · jangan restart server · tunggu 10-15 detik sebelum buka
```

## Alur sesi uji (dijalankan partisipan, diulang 1× per orang)

```
Langkah 1 Identitas  ── kode P1..P5, karakteristik, pengalaman, perangkat terdeteksi
        ↓
Langkah 2 Tugas      ── frame TERKUNCI + diredupkan, teks soal selalu terlihat
        ↓ tekan "Mulai Tugas" → timer mulai, klik dihitung
        setiap klik direkam: frame, x, y, jenis, t (ms relatif), target
                     hotspot? → navigasi (langkah++)
                     selain itu → kesalahan + jarak + kategori
                     hotspot target:null → navigasi-buntu
                     tutup overlay → jenis "tutup-overlay"
        tugas dinilai selesai otomatis (goal tercapai) atau lewat tombol manual
        ulangi untuk T1..T5 (chips progres di topbar)
        ↓
Langkah 3 Kuesioner  ── grid Likert 1–5 dari config.kuesioner.items (7 baku atau SUS 10 item) + kolom komentar
        ↓
Langkah 4 Simpan     ── POST /api/state, tampil ringkasan; kode boleh diulang → percobaan++
```

## Alur ekspor (penguji)

```
/admin                dashboard interaktif:
                      Ringkasan  — angka + skor SUS + narasi DRAFT + bar per tugas (BEBAS terpisah)
                      Per Tugas  — sidebar tugas, heatmap klik per frame (chip + canvas),
                                   first-click & rage-click, tabel respons, sort kolom
                      Per Partisipan — master-detail, percobaan terakhir, BEBAS
                      filter mode/status + cari; pilih subset partisipan × tugas
      ↓ Unduh PDF (window.print → Save as PDF; matikan Headers and footers)
PDF laporan            watermark logo + tautan GitHub + footer `with ♥ Dhiar Harianto`
                      + disklaimer DRAFT + metrik klik + SUS + heatmap PNG (dataURL)
                      hanya partisipan/tugas terpilih
/admin.csv            unduhan mentah (semua percobaan)
data/laporan.md       tabel ringkas + narasi DRAFT + distribusi kategori
data/summary.json     untuk dibaca agen
      ↓
[agen + MCP WordCraft] isi templates/Pedoman-Evaluasi-Usability.docx  (opsional)
```

Sumber data dashboard = `GET /api/report` (meta, `tugas` penuh dari `config.tugas.items`,
kuesioner, followUp, records, summary). Di mode `--public`, route ini digerbangi token penguji
seperti `/admin`, `/admin.csv`, dan `/api/summary`.

## Cabang Windows vs WSL (spec §8.1)

Perintah agen menyesuaikan shell yang tersedia; `config.json` selalu memakai path relatif;
firewall dibuka lewat `scripts/allow-port.ps1` (ASCII) atau `netsh advfirewall`.
