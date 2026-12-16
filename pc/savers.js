'use strict';
// Preview and idle launches share the same history. Keep a session copy
// when storage is blocked so dismissing a saver still changes the next run.
const saverHistory = new Map();
function previousRun(key) {
  return saverHistory.get(key) ?? read(key, null);
}
function rememberRun(key, value) {
  saverHistory.set(key, value);
  try {
    localStorage.setItem('pc.' + key, JSON.stringify(value));
  } catch {
    // A storage restriction shouldn't interrupt a screen saver.
  }
}

const savers = {
  '3D Maze': maze,
  '3D Pipes': pipes,
  'Johnny Castaway': (canvas) => {
    let audio;
    if (prefs.sound && window.AudioContext && navigator.userActivation?.hasBeenActive) {
      audio = chime.audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(console.warn);
    }
    return castaway(canvas, audio);
  },
};
let timer, animation, currentSaver;
function stopSaver() {
  cancelAnimationFrame(animation);
  currentSaver?.dispose?.();
  currentSaver = null;
}
function showSaver(choice) {
  clearTimeout(timer);
  stopSaver();
  const canvas = document.getElementById('saver');
  canvas.hidden = false;
  const choices = Object.values(savers);
  const start = choices[choice - 1] ?? choices[Math.floor(Math.random() * choices.length)];
  currentSaver = start(canvas);
  let last = performance.now();
  function frame(now) {
    if (now - last >= 1000 / 65) {
      try {
        currentSaver(Math.min(0.075, (now - last) / 1000));
      } catch (error) {
        console.error(error);
        stopSaver();
        canvas.width = 640;
        canvas.height = 480;
        canvas.style.objectFit = 'contain';
        const ctx = canvas.getContext('2d');
        ctx.font = '16px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'white';
        ctx.fillText('Could not play ' + Object.keys(savers)[choices.indexOf(start)] + '.', 320, 220);
        ctx.fillText('Check the screen saver files and try again.', 320, 250);
        return;
      }
      last = now;
    }
    animation = requestAnimationFrame(frame);
  }
  animation = requestAnimationFrame(frame);
}
function activity(e) {
  const canvas = document.getElementById('saver');
  if (!canvas.hidden) {
    stopSaver();
    canvas.hidden = true;
    canvas.style.objectFit = '';
    canvas.width = 1;
    e?.stopImmediatePropagation();
    e?.preventDefault();
  }
  clearTimeout(timer);
  timer = setTimeout(() => showSaver(prefs.saver), 60000);
}
for (const event of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'input', 'touchstart'])
  window.addEventListener(event, activity, { capture: true, passive: false });
window.addEventListener('load', () => activity());
