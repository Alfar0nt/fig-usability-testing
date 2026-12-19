import { gabungSeed, resetDemo } from "./demo-api.js";

if (typeof document !== "undefined") {
  document.body.classList.add("demo-mode");
  const panel = document.getElementById("demoAdminPanel");

  if (!document.getElementById("demoBanner")) {
    const banner = document.createElement("aside");
    banner.id = "demoBanner";
    banner.setAttribute("role", "status");
    banner.append("MODE DEMO — data hanya tersimpan di browser Anda (localStorage), tidak dikirim ke server. ");
    const tautan = document.createElement("a");
    tautan.href = panel ? "/" : "/admin.html";
    tautan.textContent = panel ? "Kembali ke uji coba" : "Buka dashboard admin";
    banner.append(tautan);
    document.body.prepend(banner);
  }

  if (panel) {
    const judul = document.createElement("strong");
    judul.textContent = "Kontrol data demo";
    const tombolSeed = document.createElement("button");
    tombolSeed.type = "button";
    tombolSeed.setAttribute("data-demo-seed", "");
    tombolSeed.textContent = "Isi data contoh";
    const tombolReset = document.createElement("button");
    tombolReset.type = "button";
    tombolReset.setAttribute("data-demo-reset", "");
    tombolReset.textContent = "Reset data demo";
    const status = document.createElement("span");
    status.setAttribute("data-demo-status", "");
    status.setAttribute("role", "status");
    tombolSeed.addEventListener("click", async () => {
      status.textContent = "Memuat data contoh…";
      try {
        const response = await fetch("/demo-seed.json", { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const seed = await response.json();
        const baru = gabungSeed(localStorage, seed);
        if (baru < 0) {
          status.textContent = "Gagal menyimpan data contoh: penyimpanan browser penuh atau diblokir. Data tidak ditambahkan.";
          return;
        }
        status.textContent = `${baru} data contoh ditambahkan. Memuat ulang…`;
        location.reload();
      } catch (error) {
        status.textContent = `Gagal memuat data contoh: ${error.message}`;
      }
    });
    tombolReset.addEventListener("click", () => {
      resetDemo(localStorage, sessionStorage);
      location.reload();
    });
    panel.replaceChildren(judul, tombolSeed, tombolReset, status);
  }
}