# Chocolate Doom

The desktop runs Chocolate Doom 3.1.1 with the shareware episode of DOOM.
Press **Enter** to open the menu, choose **New Game**, then select the first episode and a difficulty.

## Controls

- Use the arrow keys to move and turn. W and S also move forward and backward. A and D strafe.
- Hold Shift to run. Use F or Ctrl to fire and Space to open doors or press switches.
- Click inside a level to capture the mouse. Move to turn, left-click to fire, and right-click to use. Escape releases the pointer. If the browser declines capture, move over the game to turn.
- Use Tab for the map and Escape for the game menu.
- F2 saves and F3 loads. Give the save a name and press Enter. The six slots stay in this browser.
- Select Game → Pause to stop play. Minimizing or switching apps also pauses the game.

## Credits and source

[Chocolate Doom](https://github.com/chocolate-doom/chocolate-doom) by Simon Howard and contributors,
based on the DOOM engine by id Software. The browser build uses the
[doom-wasm port](https://github.com/OscarRevollo/doom-wasm) of Chocolate Doom
commit 3e0cd5dc0cd0d5b6788100a2fbc1cdd4ce014b35.

This build and its browser adapter are available under the [GNU GPL version 2 or later](COPYING.md)
without warranty. See the [third-party notices](NOTICES.txt) for SDL, SDL_mixer and Emscripten.
DOOM1.WAD is the original shareware game data, copyright id Software, and is separate from the engine.

Use Chocolate Doom's Help menu to download the modified engine source.
It includes the browser input, timekeeping, OPL, frame scheduling and save hooks.
The browser adapter is in player.js and player.css alongside the engine.

## Rebuilding

With CMake and Emscripten 4.0.14 on PATH, place chocolate-doom-src.tar.gz next to
build.sh and run `sh build.sh` from this directory. This builds engine.js with
Emscripten's [SDL 2.32.8](https://github.com/libsdl-org/SDL/releases/tag/release-2.32.8)
and [SDL_mixer 2.8.0](https://github.com/libsdl-org/SDL_mixer/releases/tag/release-2.8.0) ports.

To regenerate iwad.js, run `python3 pack.py /path/to/shareware_doom_iwad.zip`.
To refresh the desktop documentation, run `python3 ../waterwolf/pack.py`.
The website loads the compiled files on demand and needs no build tools at runtime.
