'use strict';

let tideAssets;
async function loadTide() {
  const bundle = await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'tide/assets.js';
    script.onload = () => {
      script.remove();
      resolve(script);
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load SameBoy.'));
    };
    document.head.append(script);
  });
  const decode = (data) => Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  let rom;
  if (location.protocol === 'file:') rom = decode(bundle.rom);
  else {
    const response = await fetch('Tide.gbc');
    if (!response.ok) throw new Error('Could not load Tide.gbc.');
    rom = new Uint8Array(await response.arrayBuffer());
  }
  if (rom.length !== 32768) throw new Error('Expected a 32 KB Tide.gbc cartridge.');
  return { module: await WebAssembly.compile(decode(bundle.wasm)), rom };
}

function tideMachine({ module, rom }) {
  // No WASI filesystem. The core reads its clock and cartridge from the host.
  const badFile = () => 8;
  const wasi = {
    fd_close: badFile,
    fd_fdstat_get: badFile,
    fd_prestat_get: badFile,
    fd_prestat_dir_name: badFile,
    fd_seek: badFile,
    fd_write: badFile,
    clock_time_get(id, precision, out) {
      new DataView(gb.memory.buffer).setBigUint64(out, BigInt(Date.now()) * 1000000n, true);
      return 0;
    },
    proc_exit(code) {
      throw new Error('SameBoy exited with code ' + code);
    },
  };
  const gb = new WebAssembly.Instance(module, { wasi_snapshot_preview1: wasi }).exports;
  gb._initialize();
  new Uint8Array(gb.memory.buffer, gb.cartridge(), rom.length).set(rom);
  const pixels = gb.start();
  return {
    display: new ImageData(new Uint8ClampedArray(gb.memory.buffer, pixels, 160 * 144 * 4), 160, 144),
    samples: new Int16Array(gb.memory.buffer, gb.samples(), 4096),
    frame: gb.frame,
  };
}

function playTide() {
  const win = createWindow('tide', 492, 594);
  const events = new AbortController();
  const { signal } = events;
  let machine,
    animation,
    nextFrame,
    nextAudio = 0,
    paused = false;
  const pause = [
    'Pause',
    () => {
      if (!machine) return;
      paused = !paused;
      pause[0] = paused ? 'Resume' : 'Pause';
      message.hidden = !paused;
      message.textContent = 'Paused';
    },
  ];
  menuBar(win, {
    Game: [pause, ['Restart', restart], null, ['Close', () => hideWindow(win, true)]],
    Help: [['SameBoy license', () => launch('waterwolf', 'tide/LICENSE')]],
  });
  win.insertAdjacentHTML(
    'beforeend',
    `
    <div class="tide-screen sunken">
      <canvas width="160" height="144" aria-label="Tide Texas Hold’em"></canvas>
      <span role="status">Loading Tide…</span>
    </div>
    <div class="tide-controls">
      <div class="tide-pad"></div>
      <div class="tide-center"></div>
      <div class="tide-actions"></div>
    </div>`,
  );
  const ctx = $('canvas', win).getContext('2d');
  const message = $('[role=status]', win);
  const saver = $('#saver');
  const audio = window.AudioContext && (chime.audio ??= new AudioContext());
  const gain = audio && audio.createGain();
  if (gain) {
    gain.gain.value = 0.45;
    gain.connect(audio.destination);
  }

  // The order of the buttons is SameBoy's GB_key_mask_t bit order.
  const controls = [
    ['Right', 'ArrowRight', '→'],
    ['Left', 'ArrowLeft', '←'],
    ['Up', 'ArrowUp', '↑'],
    ['Down', 'ArrowDown', '↓'],
    ['A', 'KeyX', 'X'],
    ['B', 'KeyZ', 'Z'],
    ['Select', 'ShiftLeft', 'Shift'],
    ['Start', 'Enter', 'Enter'],
  ];
  const held = new Map();
  let taps = 0;
  function press(source, index) {
    if (audio?.state === 'suspended' && prefs.sound) audio.resume().catch(console.warn);
    held.set(source, index);
    taps |= 1 << index; // Deliver even a quick tap between two frames.
    buttons[index].classList.add('pressed');
  }
  function release(source) {
    const index = held.get(source);
    held.delete(source);
    if (index !== undefined && ![...held.values()].includes(index))
      buttons[index].classList.remove('pressed');
  }
  function clearInput() {
    for (const source of held.keys()) release(source);
    taps = 0;
  }
  const buttons = controls.map(([name, code, label], index) => {
    const parent = $(index < 4 ? '.tide-pad' : index < 6 ? '.tide-actions' : '.tide-center', win);
    const key = button(index < 4 ? label : name, null, parent);
    key.title = name + ' (' + label + ')';
    key.ariaLabel = name;
    key.setAttribute('aria-keyshortcuts', code.replace('Key', '').replace('ShiftLeft', 'Shift'));
    if (index >= 4) key.dataset.key = label;
    key.onpointerdown = (e) => {
      if (e.button) return;
      e.preventDefault();
      key.setPointerCapture(e.pointerId);
      press(e.pointerId, index);
    };
    key.onlostpointercapture = (e) => release(e.pointerId);
    key.onclick = (e) => {
      if (!e.detail) taps |= 1 << index;
    };
    return key;
  });
  function active() {
    return (
      !paused && !win.hidden && activeWindow() === win && popup.hidden && saver.hidden && !document.hidden
    );
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (!active() || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const code = e.code === 'ShiftRight' ? 'ShiftLeft' : e.code;
      const index = controls.findIndex((control) => control[1] === code);
      if (index < 0) return;
      e.preventDefault();
      if (!e.repeat) press(e.code, index);
    },
    { signal },
  );
  window.addEventListener('keyup', (e) => release(e.code), { signal });
  window.addEventListener('blur', clearInput, { signal });
  document.addEventListener('visibilitychange', clearInput, { signal });

  function playSamples(count) {
    if (!count || !prefs.sound || audio?.state !== 'running') return;
    const buffer = audio.createBuffer(2, count, 48000);
    for (let c = 0; c < 2; c++) {
      const channel = buffer.getChannelData(c);
      for (let i = 0; i < count; i++) channel[i] = machine.samples[2 * i + c] / 32768;
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    if (nextAudio < audio.currentTime) nextAudio = audio.currentTime + 0.045;
    source.start(nextAudio);
    nextAudio += buffer.duration;
  }
  function tick(now) {
    if (!active()) {
      clearInput();
      nextFrame = undefined;
    } else {
      // 70,224 clocks per frame. Limit catch-up after a stalled browser tab.
      if (nextFrame === undefined || now - nextFrame > 80) nextFrame = now;
      if (now >= nextFrame) {
        let mask = 0;
        for (const index of held.values()) mask |= 1 << index;
        while (now >= nextFrame) {
          playSamples(machine.frame(mask | taps));
          taps = 0;
          nextFrame += (70224 * 1000) / 4194304;
        }
        ctx.putImageData(machine.display, 0, 0);
      }
    }
    animation = requestAnimationFrame(tick);
  }
  async function restart() {
    try {
      const assets = await (tideAssets ??= loadTide());
      if (signal.aborted) return;
      cancelAnimationFrame(animation);
      clearInput();
      nextFrame = undefined;
      paused = false;
      pause[0] = 'Pause';
      machine = tideMachine(assets);
      message.hidden = true;
      animation = requestAnimationFrame(tick);
    } catch (error) {
      tideAssets = null;
      message.hidden = false;
      message.textContent = 'Could not start Tide. Choose Game → Restart to retry.';
      console.error(error);
    }
  }
  win.cleanup = () => {
    events.abort();
    cancelAnimationFrame(animation);
    gain?.disconnect();
  };
  restart();
}
