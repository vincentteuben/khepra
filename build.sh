#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
"${CC:-clang}" --target=wasm32 -Oz -nostdlib -Wl,--no-entry -Wl,--export=khepra_boot -Wl,--strip-all -o dist/khepra.wasm src/kernel.c
node tools/render.mjs dist/khepra.wasm dist/khepra.html
