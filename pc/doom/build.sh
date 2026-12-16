#!/bin/sh
# Run after sourcing emsdk_env.sh (Emscripten 4.0.14). See README.md.
set -eu
cd "$(dirname "$0")"
work=$(mktemp -d)
tar -xzf chocolate-doom-src.tar.gz -C "$work"
emcmake cmake -S "$work/chocolate-doom" -B "$work/build" \
  -DCMAKE_BUILD_TYPE=Release -DCMAKE_EXECUTABLE_SUFFIX=.js \
  -DENABLE_SDL2_NET=OFF -DENABLE_SDL2_MIXER=ON \
  '-DCMAKE_C_FLAGS=-sSDL2_MIXER_FORMATS=[]'
cmake --build "$work/build" --target chocolate-doom --parallel 6
cp "$work/build/src/chocolate-doom.js" engine.js
