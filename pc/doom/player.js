// Chocolate Doom desktop adapter, GPL-2.0-or-later. See COPYING.md.
'use strict';

function doomScript(doc, name) {
  return new Promise((resolve, reject) => {
    const script = doc.createElement('script');
    script.src = new URL('doom/' + name, location.href).href;
    script.onload = () => {
      script.remove();
      resolve(script);
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load ' + name));
    };
    doc.head.append(script);
  });
}

function doomBytes(base64) {
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function doomData() {
  const script = await doomScript(document, 'iwad.js');
  const stream = new Blob([doomBytes(script.iwad)]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function chocolateDoom() {
  const width = Math.min(654, innerWidth);
  const chromeHeight = matchMedia('(pointer: coarse)').matches ? 112 : 91;
  const win = createWindow('doom', width, Math.round((width - 14) * 0.75) + chromeHeight);
  const events = new AbortController();
  const { signal } = events;
  let engine,
    frame,
    pauseTime,
    paused = false,
    audioOn;
  const pause = [
    'Pause',
    () => {
      paused = !paused;
      pause[0] = paused ? 'Resume' : 'Pause';
      message.hidden = !paused;
      message.textContent = 'Paused';
    },
  ];
  menuBar(win, {
    Game: [
      ['Menu', () => tap(27), null, 'Esc'],
      pause,
      null,
      ['Save game…', () => tap(0xbc), null, 'F2'],
      ['Load game…', () => tap(0xbd), null, 'F3'],
      null,
      ['Close', () => hideWindow(win, true)],
    ],
    Help: [
      ['Controls and credits', () => launch('waterwolf', 'doom/README.md')],
      ['Engine license', () => launch('waterwolf', 'doom/COPYING.md')],
      ['Third-party notices', () => launch('waterwolf', 'doom/NOTICES.txt')],
      [
        'Download engine source',
        () => {
          const a = document.createElement('a');
          a.href = 'doom/chocolate-doom-src.tar.gz';
          a.download = 'chocolate-doom-src.tar.gz';
          a.click();
        },
      ],
    ],
  });
  win.insertAdjacentHTML(
    'beforeend',
    `
    <div class="doom-screen sunken">
      <canvas width="320" height="200" aria-label="Chocolate Doom"></canvas>
      <span role="status" class="doom-message">Loading Chocolate Doom…</span>
    </div>
    <div class="doom-pad"></div>
    <div class="status"><span>Arrows or WASD to move · F to fire · Space to use · Click to capture mouse · Esc for menu</span></div>`,
  );
  const canvas = $('canvas', win);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  const message = $('.doom-message', win);
  const saver = $('#saver');

  // SDL owns its document's keyboard handlers, title and #canvas. Keep that
  // document separate so raising or moving a desktop window never reloads it.
  const host = document.createElement('iframe');
  host.hidden = true;
  host.title = 'Chocolate Doom runtime';
  document.body.append(host);
  const doc = host.contentDocument;
  const screen = doc.createElement('canvas');
  screen.id = 'canvas';
  doc.body.append(screen);
  const audio = window.AudioContext && new AudioContext();
  const held = new Map();
  const keys = {
    ArrowLeft: 0xac,
    ArrowRight: 0xae,
    ArrowUp: 0xad,
    ArrowDown: 0xaf,
    KeyW: 0xad,
    KeyS: 0xaf,
    KeyA: 44,
    KeyD: 46,
    KeyF: 0x9d,
    ControlLeft: 0x9d,
    ControlRight: 0x9d,
    ShiftLeft: 0xb6,
    ShiftRight: 0xb6,
    Enter: 13,
    NumpadEnter: 13,
    Escape: 27,
    Space: 32,
    Tab: 9,
    Backspace: 127,
    Pause: 255,
    F11: 0xd7,
    F12: 0xd8,
  };
  for (let i = 1; i <= 10; i++) keys['F' + i] = 0xba + i;
  function active() {
    return (
      engine &&
      !paused &&
      !win.hidden &&
      activeWindow() === win &&
      popup.hidden &&
      saver.hidden &&
      !document.hidden
    );
  }
  function tap(key) {
    if (!engine) return;
    if (paused) pause[1]();
    engine._DB_Key(key, 1, 0);
    engine._DB_Key(key, 0, 0);
  }
  function press(id, key, ascii = 0) {
    if (!active()) return;
    if (prefs.sound && audio?.state === 'suspended') audio.resume().catch(console.warn);
    if (!held.has(id)) {
      held.set(id, key);
      engine._DB_Key(key, 1, ascii);
    }
  }
  function release(id) {
    const key = held.get(id);
    held.delete(id);
    if (key && ![...held.values()].includes(key)) engine._DB_Key(key, 0, 0);
  }
  function releaseAll() {
    for (const id of held.keys()) release(id);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (!active() || e.metaKey || e.altKey || e.defaultPrevented) return;
      const ascii = e.key.length === 1 ? e.key.charCodeAt(0) : 0;
      const key = keys[e.code] || (ascii && e.key.toLowerCase().charCodeAt(0));
      if (!key || key > 255) return;
      e.preventDefault();
      if (!e.repeat) press(e.code, key, ascii);
    },
    { signal },
  );
  window.addEventListener('keyup', (e) => release(e.code), { signal });
  window.addEventListener('blur', releaseAll, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && engine) {
        releaseAll();
        pauseTime ??= performance.now();
        audioOn = false;
        audio?.suspend().catch(console.warn);
      }
    },
    { signal },
  );
  let freeMouse = false;
  function useFreeMouse() {
    freeMouse = true;
    $('.status span', win).textContent =
      'Move over the game to turn · Left-click to fire · Right-click to use · Esc for menu';
  }
  if (!canvas.requestPointerLock) useFreeMouse();
  document.addEventListener('pointerlockerror', useFreeMouse, { signal });
  canvas.onpointerdown = (e) => {
    if (!active() || e.pointerType === 'touch') return;
    if (!engine._D_GrabMouseCallback()) return tap(e.button === 2 ? 27 : 13);
    if (document.pointerLockElement !== canvas && !freeMouse) {
      canvas.requestPointerLock()?.catch(useFreeMouse);
      return;
    }
    press('mouse', e.button === 2 ? 32 : 0x9d);
  };
  window.addEventListener('pointerup', () => release('mouse'), { signal });
  document.addEventListener(
    'mousemove',
    (e) => {
      if (
        active() &&
        (document.pointerLockElement === canvas || (freeMouse && e.target === canvas)) &&
        engine._D_GrabMouseCallback()
      )
        engine._DB_Turn(e.movementX * 2);
    },
    { signal },
  );
  const pad = $('.doom-pad', win);
  for (const [label, code] of [
    ['←', 'ArrowLeft'],
    ['↑', 'ArrowUp'],
    ['↓', 'ArrowDown'],
    ['→', 'ArrowRight'],
    ['Esc', 'Escape'],
    ['OK', 'Enter'],
    ['Use', 'Space'],
    ['Fire', 'ControlLeft'],
  ]) {
    const control = button(label, null, pad, 'raised');
    control.onpointerdown = (e) => {
      e.preventDefault();
      control.setPointerCapture(e.pointerId);
      control.classList.add('pressed');
      press(e.pointerId, keys[code]);
    };
    control.onlostpointercapture = (e) => {
      control.classList.remove('pressed');
      release(e.pointerId);
    };
  }

  function saveSlot(slot, path) {
    const bytes = engine.FS.readFile(path);
    let raw = '';
    for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
    store('doom.save.' + slot, btoa(raw));
  }
  function fail(error) {
    if (signal.aborted) return;
    if (error?.status === 0) return hideWindow(win, true);
    console.error('Chocolate Doom', error);
    message.textContent = 'Chocolate Doom stopped. Close the window and reopen it to try again.';
    message.hidden = false;
    audio?.suspend().catch(console.warn);
  }
  function update() {
    if (signal.aborted) return;
    const running = active();
    const sound = running && prefs.sound;
    if (audio && sound !== audioOn) {
      audioOn = sound;
      (sound ? audio.resume() : audio.suspend()).catch(console.warn);
    }
    if (!running) {
      releaseAll();
      pauseTime ??= performance.now();
    } else {
      if (pauseTime !== undefined) {
        engine._DB_SkipTime(Math.round(performance.now() - pauseTime));
        pauseTime = undefined;
      }
      try {
        engine._D_RunFrame();
        if (document.pointerLockElement === canvas && !engine._D_GrabMouseCallback()) releaseAll();
        ctx.drawImage(screen, 0, 0, 320, 200);
      } catch (error) {
        return fail(error);
      }
    }
    frame = requestAnimationFrame(update);
  }
  async function start() {
    const [wad] = await Promise.all([doomData(), doomScript(doc, 'engine.js')]);
    if (signal.aborted) return;
    const game = await host.contentWindow.ChocolateDoomModule({
      canvas: screen,
      SDL2: { audioContext: audio },
      saveSlot,
      noInitialRun: true,
    });
    if (signal.aborted) return;
    engine = game;
    const fs = game.FS;
    fs.writeFile('/doom1.wad', wad);
    fs.mkdir('/saves');
    for (let i = 0; i < 6; i++) {
      const saved = read('doom.save.' + i, null);
      if (saved) fs.writeFile('/saves/doomsav' + i + '.dsg', doomBytes(saved));
    }
    fs.writeFile('/default.cfg', 'snd_musicdevice 3\nsnd_sfxdevice 3\n');
    fs.writeFile(
      '/chocolate.cfg',
      [
        'window_width 320',
        'window_height 200',
        'aspect_ratio_correct 0',
        'smooth_pixel_scaling 0',
        'force_software_renderer 1',
        'show_endoom 0',
        'vanilla_keyboard_mapping 0',
        '',
      ].join('\n'),
    );
    game.callMain([
      '-window',
      '-nomouse',
      '-nograbmouse',
      '-iwad',
      '/doom1.wad',
      '-savedir',
      '/saves',
      '-config',
      '/default.cfg',
      '-extraconfig',
      '/chocolate.cfg',
    ]);
    message.hidden = !paused;
    update();
  }
  win.cleanup = () => {
    events.abort();
    releaseAll();
    cancelAnimationFrame(frame);
    if (audio && audio.state !== 'closed') audio.close().catch(console.warn);
    host.remove();
  };
  start().catch(fail);
}
