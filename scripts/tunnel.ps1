# Jalankan harness dalam mode publik (tunnel Cloudflare) di Windows.
Set-Location (Join-Path $PSScriptRoot "..")
node server.mjs --public @args
