'use strict';

// Short bursts of stepper pulses resonate in the drive housing. A quieter
// spindle motor spins up underneath them, then coasts down after the retry.
function driveSound(audio) {
  const rate = audio.sampleRate;
  const samples = audio.createBuffer(1, Math.round(rate * 2.25), rate);
  const output = samples.getChannelData(0);
  const tau = 2 * Math.PI;
  let phase = 0,
    rumble = 0;
  for (let i = 0; i < output.length; i++) {
    const t = i / rate;
    const speed = Math.min(1, t / 0.19, Math.max(0, (2.25 - t) / 0.46));
    phase += (tau * (105 + 1.3 * Math.sin(t * 31)) * speed) / rate;
    rumble = rumble * 0.93 + (Math.random() - 0.5) * 0.07;
    output[i] =
      speed *
      (rumble * 0.35 +
        0.023 * Math.sin(phase) +
        0.018 * Math.sin(phase * 3.02) +
        0.009 * Math.sin(phase * 7));
  }
  function knock(at, level) {
    const start = Math.floor(at * rate);
    for (let i = 0; i < 0.055 * rate; i++) {
      const t = i / rate;
      const click = (Math.random() - 0.5) * Math.exp(-700 * t);
      const ring =
        (0.38 * Math.sin(tau * 427 * t) + 0.25 * Math.sin(tau * 958 * t) + 0.14 * Math.sin(tau * 2110 * t)) *
        Math.exp(-185 * t);
      output[start + i] += level * (click + ring);
    }
  }
  knock(0, 0.46);
  for (const start of [0.18, 0.88, 1.55]) {
    for (let i = 0; i < 17; i++) knock(start + i * 0.0065, 0.21 + Math.random() * 0.1);
    knock(start + 0.12, 0.56);
    knock(start + 0.26, 0.38);
    knock(start + 0.31, 0.22);
  }
  knock(2, 0.25);
  return samples;
}

let driveSource;
function readDrive() {
  const shortcut = $('#floppy');
  if (shortcut.hasAttribute('aria-busy')) return;
  const dialog = windows.get('drive');
  if (dialog) hideWindow(dialog, true);
  shortcut.setAttribute('aria-busy', 'true');
  $('img', shortcut).src = icons.reading;
  if (prefs.sound && window.AudioContext) {
    const audio = (chime.audio ??= new AudioContext());
    audio.resume();
    driveSource = audio.createBufferSource();
    driveSource.buffer = driveSound(audio);
    driveSource.connect(audio.destination);
    driveSource.start();
  }
  setTimeout(() => {
    driveSource = null;
    shortcut.removeAttribute('aria-busy');
    $('img', shortcut).src = icons.drive;
    const win = createWindow('drive', 365, 161);
    win.setAttribute('role', 'alertdialog');
    win.setAttribute('aria-label', 'No disk found in drive A');
    win.insertAdjacentHTML(
      'beforeend',
      `<div class="disk-message">
      <div>No disk found in drive A.<br>Insert a floppy disk and try again.</div>
    </div><div class="buttons"></div>`,
    );
    const img = icon('nodisk');
    img.alt = 'No disk';
    $('.disk-message', win).prepend(img);
    const cancel = () => hideWindow(win, true);
    const actions = $('.buttons', win);
    button('Retry', readDrive, actions, 'raised').focus();
    button('Cancel', cancel, actions, 'raised');
    win.onkeydown = (e) => {
      if (e.key === 'Escape') cancel();
    };
  }, 2250);
}
