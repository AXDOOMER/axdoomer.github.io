# Johnny Castaway browser player

This directory contains a WebAssembly adaptation of [Johnny Reborn](https://github.com/jno6809/jc_reborn)
by Jeremie Guillaume (copyright 2019). The engine, browser port, and adapter are available
under [GPL version 3 or later](LICENSE), without warranty. The original Screen Antics
artwork, scripts, and audio from Dynamix and Sierra are separate from the engine.

## Running the player

Open index.html directly or serve the desktop over HTTP or HTTPS. In Settings, choose Screen saver, Johnny Castaway,
then Preview. The player loads assets.js on demand. It uses a
640 × 480 canvas, local time for lighting and holidays, and the browser's local
storage for the 11-day story cycle. The title plays on the first launch only.
While the desktop stays open, dismissing the saver pauses the story. A reload
or a change of date or island lighting starts a fresh sequence for the current
story day. The desktop mute setting and the browser's
audio playback permissions apply.

No build step is needed to serve this copy. Keep this directory, including the
license and source, alongside the desktop. The Windows installer and executable
are not used by the website.

## Source and build

The corresponding C source is in [src](src/). The browser port replaces SDL with
a small RGBA framebuffer and clipping routines in [browser.c](src/browser.c).
Resource archives are read in memory. Binaryen Asyncify yields after each frame so
[player.js](player.js) can return control to the browser between frames. The
JavaScript adapter supplies the clock, audio playback and canvas display. The
desktop benchmark and command-line options are omitted.

To rebuild engine.wasm from this directory, put Zig 0.16.0 and wasm-opt from
Binaryen 123 on PATH and run `sh src/build.sh`.

To prepare the animation archives and sound clips from an installed copy of
Screen Antics, run `python3 src/extract.py /path/to/installed/files`. The input
directory should contain RESOURCE.MAP, RESOURCE.001 and SCRANTIC.SCR. This copies
the two archives and packs the embedded WAVESFX clips into sounds.bin. The
executable is never started.

After both steps, run `python3 src/pack.py` to package the four binary outputs
in assets.js. Only the bundle is needed for playback.

The engine interprets the original scene scripts. Some instructions refer to
unloaded sprites or indexes outside their sprite sheet. The player skips those
draws, so individual frames can differ from the Windows version.
