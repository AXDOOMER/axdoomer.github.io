// Browser adapter for Johnny Reborn (GPL-3.0-or-later). See LICENSE and src/.
'use strict';

function castawayEngine(module, archives, { seed, day, date, sound }) {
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
  const wasm = new WebAssembly.Instance(module, { env: { sound, frame }, wasi_snapshot_preview1: wasi })
    .exports;
  wasm._initialize();
  const stack = wasm.malloc(65536);
  new Uint32Array(wasm.memory.buffer, stack, 2).set([stack + 8, stack + 65536]);
  archives.forEach((file, i) => {
    const address = wasm.resourceBuffer(i, file.byteLength);
    new Uint8Array(wasm.memory.buffer, address, file.byteLength).set(new Uint8Array(file));
  });
  wasm.setup(seed, day, date.getHours(), (date.getMonth() + 1) * 100 + date.getDate());
  return function nextFrame() {
    if (pixels) wasm.asyncify_start_rewind(stack);
    wasm.storyPlay();
    wasm.asyncify_stop_unwind();
    return { delay, rgba: new Uint8ClampedArray(wasm.memory.buffer, pixels, 640 * 480 * 4) };
  };
}

// Load only when this saver is selected. Share the compiled engine and immutable
// files between previews, but release the whole running instance on dismissal.
let castawayAssets;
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
    next,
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
      let day = 1;
      try {
        const key = 'pc.johnnyStart';
        const start = Number(localStorage.getItem(key)) || today;
        if (start === today) localStorage.setItem(key, String(start));
        day = 1 + (Math.max(0, today - start) % 11);
      } catch {
        /* Private browsing can disable storage. */
      }
      next = castawayEngine(engine, archives, { seed: Math.random() * 0x100000000, day, date, sound });
    })
    .catch((error) => {
      castawayAssets = null;
      if (!stopped)
        next = () => {
          throw error;
        };
    });

  function draw(dt) {
    if (!next) return;
    remaining -= dt * 1000;
    if (remaining > 0) return;
    const { rgba, delay } = next();
    ctx.putImageData(new ImageData(rgba, 640, 480), 0, 0);
    remaining = Math.max(-20, remaining + delay);
  }
  draw.dispose = () => {
    stopped = true;
    source?.stop();
    canvas.style.objectFit = '';
    next = null;
  };
  return draw;
}
