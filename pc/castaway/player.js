// Browser adapter for Johnny Reborn (GPL-3.0-or-later). See LICENSE and src/.
'use strict';

function castawayEngine(module, archives, { seed, day, date, showIntro }) {
  let delay, pixels;
  // Binaryen Asyncify suspends the original story loop at each frame. The next
  // call resumes at the same point without blocking input or sleeping a thread.
  function frame(address, duration) {
    if (wasm.asyncify_get_state() === 2) {
      wasm.asyncify_stop_rewind();
      return;
    }
    pixels = address;
    delay = duration;
    wasm.asyncify_start_unwind(stack);
  }

  // The files are in memory. Only diagnostic writes go to the browser console.
  const wasi = {
    fd_close: () => 8,
    fd_fdstat_get: () => 8,
    fd_seek: () => 8,
    proc_exit(code) {
      throw new Error('Johnny Reborn exited with code ' + code);
    },
    fd_write(fd, vector, count, written) {
      const data = new DataView(wasm.memory.buffer);
      let total = 0,
        message = '';
      for (let i = 0; i < count; i++) {
        const ptr = data.getUint32(vector + 8 * i, true),
          size = data.getUint32(vector + 8 * i + 4, true);
        message += new TextDecoder().decode(new Uint8Array(data.buffer, ptr, size));
        total += size;
      }
      data.setUint32(written, total, true);
      if (message.trim()) console.warn(message.trim());
      return 0;
    },
  };
  const player = { nextFrame, sound: null, intro: showIntro };
  const env = { frame, sound: (id) => player.sound?.(id) };
  const wasm = new WebAssembly.Instance(module, { env, wasi_snapshot_preview1: wasi }).exports;
  wasm._initialize();
  const stack = wasm.malloc(65536);
  new Uint32Array(wasm.memory.buffer, stack, 2).set([stack + 8, stack + 65536]);
  archives.forEach((file, i) => {
    const address = wasm.resourceBuffer(i, file.byteLength);
    new Uint8Array(wasm.memory.buffer, address, file.byteLength).set(new Uint8Array(file));
  });
  wasm.setup(seed, day, date.getHours(), (date.getMonth() + 1) * 100 + date.getDate());
  function nextFrame() {
    if (pixels) wasm.asyncify_start_rewind(stack);
    wasm.storyPlay(showIntro);
    wasm.asyncify_stop_unwind();
    player.intro = Boolean(wasm.storyInIntro());
    return { delay, rgba: new Uint8ClampedArray(wasm.memory.buffer, pixels, 640 * 480 * 4) };
  }
  return player;
}

// Only the suspended interpreter survives dismissal. It owns no audio nodes
// or canvas, and expires when the local date or island lighting changes.
let castawayAssets, pausedCastaway;
async function loadCastaway() {
  // Classic scripts also work when the desktop is opened directly from disk.
  const assets = await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'castaway/assets.js';
    script.onload = () => {
      script.remove();
      resolve(script.assets);
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load ' + script.src));
    };
    document.head.append(script);
  });
  function decode(name) {
    const raw = atob(assets[name]);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes.buffer;
  }
  const engine = await WebAssembly.compile(decode('engine.wasm'));
  return { engine, archives: [decode('RESOURCE.MAP'), decode('RESOURCE.001')], sounds: decode('sounds.bin') };
}

async function castawaySounds(context) {
  const { sounds: bytes } = await (castawayAssets ??= loadCastaway());
  const view = new DataView(bytes),
    clips = [];
  for (let i = 0; i < bytes.byteLength; ) {
    const id = view.getUint8(i++);
    const size = view.getUint32(i + 4, true) + 8;
    clips.push(context.decodeAudioData(bytes.slice(i, i + size)).then((buffer) => [id, buffer]));
    i += size;
  }
  return new Map(await Promise.all(clips));
}

function castaway(canvas, audio) {
  canvas.width = 640;
  canvas.height = 480;
  canvas.style.objectFit = 'contain';
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.font = '16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Loading Johnny Castaway…', 320, 240);
  let samples,
    source,
    stopped = false,
    player,
    failure,
    firstLaunch,
    remaining = 0;
  function sound(id) {
    const clip = samples?.get(id || 25);
    if (!clip || stopped || audio.state !== 'running') return;
    source?.stop();
    source = audio.createBufferSource();
    const gain = audio.createGain();
    gain.gain.value = 0.4;
    source.buffer = clip;
    source.connect(gain).connect(audio.destination);
    source.start();
  }
  if (audio) {
    castawaySounds(audio)
      .then((clips) => {
        samples = clips;
      })
      .catch(console.warn);
  }
  castawayAssets ??= loadCastaway();
  castawayAssets
    .then(({ engine, archives }) => {
      if (stopped) return;
      const date = new Date();
      const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
      const start = previousRun('johnnyStart');
      firstLaunch = !start;
      const day = 1 + (Math.max(0, today - (start || today)) % 11);
      const night = [0, 7].includes(date.getHours() % 8);
      if (pausedCastaway?.today === today && pausedCastaway.night === night) {
        player = pausedCastaway;
      } else {
        player = castawayEngine(engine, archives, {
          seed: Math.random() * 0x100000000,
          day,
          date,
          showIntro: firstLaunch,
        });
        player.today = today;
        player.night = night;
      }
      pausedCastaway = null;
      player.sound = sound;
    })
    .catch((error) => {
      castawayAssets = null;
      failure = error;
    });

  function draw(dt) {
    if (failure) throw failure;
    if (!player) return;
    remaining -= dt * 1000;
    if (remaining > 0) return;
    try {
      const { rgba, delay } = player.nextFrame();
      ctx.putImageData(new ImageData(rgba, 640, 480), 0, 0);
      if (firstLaunch) {
        rememberRun('johnnyStart', player.today);
        firstLaunch = false;
      }
      remaining = Math.max(-20, remaining + delay);
    } catch (error) {
      // Never resume a failed interpreter.
      player = null;
      throw error;
    }
  }
  draw.dispose = () => {
    stopped = true;
    source?.stop();
    canvas.style.objectFit = '';
    if (player) {
      player.sound = null;
      // Dismissing the title should go directly to the story next time.
      if (!player.intro) pausedCastaway = player;
      player = null;
    }
  };
  return draw;
}
