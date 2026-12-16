#!/bin/sh
set -eu
cd "$(dirname "$0")"
temp=$(mktemp -d)
trap 'rm -f "$temp/engine.wasm"; rmdir "$temp"' EXIT
zig cc -target wasm32-wasi -mexec-model=reactor -std=gnu17 -O2 -I. \
  -Wl,--export=setup -Wl,--export=resourceBuffer -Wl,--export=storyPlay -Wl,--export=storyInIntro \
  -Wl,--export=malloc -Wl,--strip-all *.c -o "$temp/engine.wasm"
wasm-opt "$temp/engine.wasm" --all-features --asyncify --pass-arg=asyncify-imports@env.frame -O2 -o ../engine.wasm
