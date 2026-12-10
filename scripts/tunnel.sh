#!/bin/sh
# Jalankan harness dalam mode publik (tunnel Cloudflare) di WSL/Linux.
cd "$(dirname "$0")/.." && exec node server.mjs --public "$@"
