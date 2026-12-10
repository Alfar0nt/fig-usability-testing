<#
.SYNOPSIS
    Membuka port TCP untuk server fig-usability-testing di Windows Firewall.
.DESCRIPTION
    Jalankan di PowerShell sebagai Administrator. Skrip ini ASCII murni agar
    kompatibel dengan Windows PowerShell 5.1 yang gagal mem-parse berkas
    non-ASCII tanpa BOM.
.EXAMPLE
    powershell -ExecutionPolicy Bypass -File scripts\allow-port.ps1 -Port 8080
#>
param(
    [int]$Port = 8080
)

$ruleName = "fig-usability-testing-$Port"

Write-Host "Membuka port TCP $Port untuk fig-usability-testing..."
netsh advfirewall firewall delete rule name=$ruleName | Out-Null
netsh advfirewall firewall add rule name=$ruleName dir=in action=allow protocol=TCP localport=$Port

if ($LASTEXITCODE -ne 0) {
    Write-Error "Gagal membuka port. Pastikan PowerShell dijalankan sebagai Administrator."
    exit 1
}

Write-Host "Selesai. Peserta dapat membuka http://<ip-lan>:$Port/"
Write-Host "Alternatif manual: netsh advfirewall firewall add rule name=$ruleName dir=in action=allow protocol=TCP localport=$Port"
