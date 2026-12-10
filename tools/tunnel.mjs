// Tunnel Cloudflare opsional untuk mode `--public`.
// Tanpa jaringan/cloudflared, fungsi-fungsi di sini tetap aman dipanggil.
import { spawn } from "node:child_process";

const URL_TUNNEL = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/;

// Kandidat biner cloudflared dalam urutan percobaan. Path Windows absolut sengaja
// literal: WSL tidak selalu mewarisi PATH Windows dan winget menaruh biner di
// `Program Files (x86)` (terbukti 2026-12-11).
function kandidatBin() {
  if (process.env.CLOUDFLARED) return [process.env.CLOUDFLARED];
  return [
    "cloudflared",
    "cloudflared.exe",
    "/mnt/c/Program Files (x86)/cloudflared/cloudflared.exe",
    "/mnt/c/Program Files/cloudflared/cloudflared.exe",
    process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}/Microsoft/WinGet/Links/cloudflared.exe` : null,
  ].filter(Boolean);
}

// Dua jalur manual siap tempel bila tunnel otomatis tak tersedia.
export function perintahManual(port) {
  return [
    `cloudflared tunnel --url http://localhost:${port}`,
    `ssh -R 80:localhost:${port} nokey@localhost.run`,
  ].join("\n");
}

function cobaKandidat(bin, port, timeoutMs) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(bin, ["tunnel", "--url", `http://localhost:${port}`, "--no-autoupdate"], { stdio: ["ignore", "pipe", "pipe"] });
    } catch {
      resolve({ status: "gagal" });
      return;
    }
    const stop = () => { try { child.kill(); } catch { /* sudah mati */ } };
    let selesai = false;
    let output = "";
    const selesaiDengan = (status, url = null) => {
      if (selesai) return;
      selesai = true;
      clearTimeout(timer);
      resolve({ status, url, stop });
    };
    const timer = setTimeout(() => selesaiDengan("timeout"), timeoutMs);
    const konsumsi = (chunk) => {
      output = (output + chunk).slice(-8000);
      const cocok = output.match(URL_TUNNEL);
      if (cocok) selesaiDengan("hidup", cocok[0]);
    };
    child.stdout.on("data", konsumsi);
    child.stderr.on("data", konsumsi);
    child.on("error", () => selesaiDengan("gagal"));
    child.on("exit", () => selesaiDengan("gagal"));
  });
}

// Coba tiap kandidat biner sampai satu proses hidup dan URL tunnel terbaca.
// url === null berarti cloudflared tak ada/gagal.
export async function startTunnel({ port, timeoutMs = 30000 } = {}) {
  const perintah = perintahManual(port);
  const batas = Date.now() + timeoutMs;
  for (const bin of kandidatBin()) {
    const sisa = batas - Date.now();
    if (sisa <= 0) break;
    const hasil = await cobaKandidat(bin, port, sisa);
    if (hasil.status === "hidup") return { url: hasil.url, perintah, stop: hasil.stop };
    if (hasil.stop) hasil.stop();
  }
  return { url: null, perintah, stop() {} };
}
