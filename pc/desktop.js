'use strict';
const $ = (selector, parent = document) => parent.querySelector(selector);
const desktop = $('#desktop'),
  popup = $('#popup'),
  tasks = $('#tasks');
const names = {
  computer: 'My Computer',
  drive: 'Floppy (A:/)',
  docs: 'My Documents',
  display: 'Display Properties',
  note: 'Notepad',
  paint: 'Paint',
  waterwolf: 'Waterwolf',
  verdun: 'Verdun: All out war',
  tide: 'poker.gbc',
  doom: 'Chocolate Doom',
  about: 'About me',
  help: 'Help',
  bin: 'Recycle Bin',
};
const windows = new Map();
const wallpapers = {
  Watercolor: 'url(wallpaper.png) center / cover',
  Teal: '#008080',
  Clouds: 'radial-gradient(ellipse at 25% 110%,#fff,transparent 65%),linear-gradient(#1957aa,#7bbfec)',
  'Midnight blue': '#132345',
  Rose: 'linear-gradient(130deg,#febda7,#eaaaaf,#a292d6)',
};
const saverNames = ['Random', ...Object.keys(savers)];
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('pc.' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function store(key, value) {
  try {
    localStorage.setItem('pc.' + key, JSON.stringify(value));
    return true;
  } catch {
    alert('Your browser could not save this change. Check storage space or download a copy.');
    return false;
  }
}
let prefs = read('preferences', { wall: 'Watercolor', saver: 0, sound: true });
function customBackground(data) {
  return 'url("' + data + '") center / cover';
}
if (prefs.custom) wallpapers.Custom = customBackground(prefs.custom);
desktop.style.background = wallpapers[prefs.wall];
function button(text, action, parent, cls = '') {
  const el = document.createElement('button');
  el.textContent = text;
  el.className = cls;
  el.onclick = action;
  parent.append(el);
  return el;
}
function chime() {
  if (!prefs.sound || !window.AudioContext) return;
  const audio = (chime.audio ??= new AudioContext());
  const wave = audio.createOscillator(),
    gain = audio.createGain();
  wave.frequency.value = 720;
  gain.gain.value = 0.035;
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.1);
  wave.connect(gain).connect(audio.destination);
  wave.start();
  wave.stop(audio.currentTime + 0.12);
}
function closeMenu() {
  popup.hidden = true;
  popup.anchor?.classList.remove('open');
  popup.anchor?.setAttribute('aria-expanded', 'false');
  popup.anchor = null;
}
function menu(items, anchor, point) {
  const toggle = anchor && popup.anchor === anchor;
  closeMenu();
  if (toggle) return;
  popup.anchor = anchor;
  anchor?.classList.add('open');
  anchor?.setAttribute('aria-expanded', 'true');
  popup.className = anchor?.closest('.menus') ? 'classic' : '';
  popup.replaceChildren();
  for (const item of items) {
    if (!item) {
      popup.append(document.createElement('hr'));
      continue;
    }
    const [label, action, img, shortcut] = item;
    const el = button(
      label,
      () => {
        closeMenu();
        action();
      },
      popup,
    );
    if (img) el.prepend(icon(img));
    if (shortcut) el.append(Object.assign(document.createElement('small'), { textContent: shortcut }));
  }
  const rect = anchor?.getBoundingClientRect();
  popup.style.maxHeight = '';
  popup.hidden = false;
  let top = rect ? rect.bottom + 2 : point.clientY;
  if (rect) {
    // Keep the whole menu bar reachable even close to the bottom of the screen.
    const below = innerHeight - top - 4;
    const above = rect.top - 6;
    const up = below < popup.offsetHeight && above > below;
    popup.style.maxHeight = (up ? above : below) + 'px';
    if (up) top = rect.top - 2 - popup.offsetHeight;
  }
  popup.style.left =
    Math.max(0, Math.min(rect?.left ?? point.clientX, innerWidth - popup.offsetWidth - 4)) + 'px';
  popup.style.top = Math.max(0, Math.min(top, innerHeight - popup.offsetHeight - 4)) + 'px';
}
document.addEventListener('pointerdown', (e) => {
  if (!popup.contains(e.target) && !popup.anchor?.contains(e.target)) closeMenu();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMenu();
  if (popup.anchor && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    const bar = popup.anchor.parentElement;
    const menus = [...bar.querySelectorAll(':scope > [aria-haspopup="menu"]')].filter((el) => el.offsetWidth);
    if (menus.length < 2) return;
    const delta = e.key === 'ArrowLeft' ? -1 : 1;
    menus[(menus.indexOf(popup.anchor) + delta + menus.length) % menus.length].click();
    $('button', popup).focus();
  }
  if (!popup.hidden && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
    e.preventDefault();
    const entries = [...popup.querySelectorAll('button')],
      current = entries.indexOf(document.activeElement);
    entries[(current + (e.key === 'ArrowUp' ? -1 : 1) + entries.length) % entries.length].focus();
  }
});
function menuBar(win, menus) {
  const bar = document.createElement('div');
  bar.className = 'menus';
  for (const [name, items] of Object.entries(menus)) {
    const el = button(name, null, bar);
    bindMenu(el, items);
    el.onpointerdown = (e) => e.preventDefault();
  }
  win.append(bar);
}
function activeWindow() {
  return $('.window.active');
}
function activate(win) {
  if (activeWindow() === win) return;
  for (const other of windows.values()) {
    other.classList.toggle('active', win === other);
    other.task.classList.toggle('active', win === other);
  }
  if (win) {
    win.hidden = false;
    document.body.append(win);
    if (!win.classList.contains('max')) place(win, win.offsetLeft, win.offsetTop);
    win.querySelector('textarea')?.focus();
  }
}
function hideWindow(win, close = false) {
  if (close && win.canClose && !win.canClose()) return;
  if (close) rememberWindow(win);
  win.hidden = true;
  if (close) {
    windows.delete(win.id);
    win.task.remove();
    win.remove();
    win.cleanup?.();
  }
  const visible = [...document.querySelectorAll('.window:not([hidden])')];
  activate(visible.at(-1));
}
function barHeight() {
  return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--bar'));
}
function place(win, x, y) {
  win.style.left = Math.max(0, Math.min(innerWidth - win.offsetWidth, x)) + 'px';
  win.style.top = Math.max(barHeight(), Math.min(innerHeight - win.offsetHeight, y)) + 'px';
}
const windowLayouts = new Map();
function rememberWindow(win) {
  // Maximizing overrides the normal bounds in CSS, leaving the inline values intact.
  const maximized = win.classList.contains('max');
  const layout = {
    x: parseFloat(win.style.left),
    y: parseFloat(win.style.top),
    width: parseFloat(win.style.width),
    height: parseFloat(win.style.height),
    maximized,
  };
  windowLayouts.set(win.id, layout);
  try {
    localStorage.setItem('pc.window.' + win.id, JSON.stringify(layout));
  } catch {
    // The in-memory layout still works when browser storage is blocked.
  }
}
window.addEventListener('pagehide', () => {
  for (const win of windows.values()) rememberWindow(win);
});
function addResizeHandles(win) {
  for (const edge of ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se']) {
    const handle = document.createElement('div');
    handle.className = 'resize-handle ' + edge;
    handle.style.cursor = edge + '-resize';
    win.append(handle);
    handle.onpointerdown = (e) => {
      if (e.button || !e.isPrimary || win.classList.contains('max')) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const start = win.getBoundingClientRect();
      const top = barHeight();
      handle.onpointermove = (move) => {
        if (move.pointerId !== e.pointerId) return;
        const dx = move.clientX - e.clientX,
          dy = move.clientY - e.clientY;
        // Let CSS clamp to each window's minimum, then anchor its opposite edge.
        if (edge.includes('w')) {
          win.style.width = Math.min(start.right, Math.max(0, start.width - dx)) + 'px';
          win.style.left = start.right - win.offsetWidth + 'px';
        } else if (edge.includes('e')) {
          win.style.width = Math.min(innerWidth - start.left, Math.max(0, start.width + dx)) + 'px';
        }
        if (edge.includes('n')) {
          win.style.height = Math.min(start.bottom - top, Math.max(0, start.height - dy)) + 'px';
          win.style.top = start.bottom - win.offsetHeight + 'px';
        } else if (edge.includes('s')) {
          win.style.height = Math.min(innerHeight - start.top, Math.max(0, start.height + dy)) + 'px';
        }
      };
      handle.onlostpointercapture = () => (handle.onpointermove = null);
    };
  }
}
function createWindow(id, width, height) {
  const saved = windowLayouts.get(id) ?? read('window.' + id, null);
  const layout = saved && [saved.x, saved.y, saved.width, saved.height].every(Number.isFinite) ? saved : null;
  const win = document.createElement('section');
  win.id = id;
  win.className = 'window';
  win.style.width = (layout?.width ?? width) + 'px';
  win.style.height = (layout?.height ?? height) + 'px';
  win.innerHTML = '<div class="title"><strong></strong></div>';
  const title = $('.title', win);
  title.prepend(icon(icons[id] ? id : 'computer'));
  win.caption = $('strong', title);
  win.caption.textContent = names[id];
  function maximize() {
    win.classList.toggle('max');
    if (!win.classList.contains('max')) place(win, win.offsetLeft, win.offsetTop);
    maxButton.title = maxButton.ariaLabel = win.classList.contains('max') ? 'Restore' : 'Maximize';
  }
  function control(label, path, action) {
    const el = button('', action, title);
    el.title = el.ariaLabel = label;
    el.innerHTML = '<svg viewBox="0 0 12 12"><path d="' + path + '"/></svg>';
    return el;
  }
  control('Minimize', 'M0 10H8', () => hideWindow(win));
  const maxButton = control('Maximize', 'M1 1H11V11H1ZM1 3H11', maximize);
  control('Close', 'M1 1L11 11M1 11L11 1', () => hideWindow(win, true));
  title.ondblclick = (e) => {
    if (!e.target.closest('button')) maximize();
  };
  title.onpointerdown = (e) => {
    if (e.target.closest('button') || e.button || win.classList.contains('max')) return;
    const dx = e.clientX - win.offsetLeft,
      dy = e.clientY - win.offsetTop;
    title.setPointerCapture(e.pointerId);
    title.onpointermove = (ev) => place(win, ev.clientX - dx, ev.clientY - dy);
    title.onlostpointercapture = () => (title.onpointermove = null);
  };
  addResizeHandles(win);
  win.addEventListener('pointerdown', () => activate(win), true);
  win.onfocusin = () => activate(win);
  win.task = button('', () => (activeWindow() === win ? hideWindow(win) : activate(win)), tasks);
  win.task.title = win.task.ariaLabel = names[id];
  win.task.append(
    icon(icons[id] ? id : 'computer'),
    Object.assign(document.createElement('span'), { textContent: names[id] }),
  );
  windows.set(id, win);
  activate(win);
  const offset = ((windows.size - 1) % 3) * 22;
  place(
    win,
    layout?.x ?? Math.round((innerWidth - win.offsetWidth) / 2) + offset,
    layout?.y ?? Math.round((innerHeight + barHeight() - win.offsetHeight) / 2) + offset,
  );
  if (layout?.maximized) maximize();
  return win;
}
function launch(id, option) {
  closeMenu();
  if (id === 'about') return launch('waterwolf', 'about.html');
  if (id === 'drive') return readDrive();
  const win = windows.get(id);
  if (win) {
    activate(win);
    if (option != null) win.load?.(option);
    return;
  }
  chime();
  switch (id) {
    case 'waterwolf':
      waterwolf(option);
      break;
    case 'verdun':
      verdun();
      break;
    case 'tide':
      playTide();
      break;
    case 'doom':
      chocolateDoom();
      break;
    case 'paint':
      paint(option);
      break;
    case 'note':
      notepad(option);
      break;
    case 'display':
      displaySettings(option);
      break;
    case 'help':
      helpWindow();
      break;
    default:
      explorer(id);
  }
}
function appItem(id) {
  return [names[id], () => launch(id), icons[id] ? id : 'computer'];
}
for (const [i, id] of [
  'computer',
  'docs',
  'note',
  'paint',
  'drive',
  'about',
  'verdun',
  'waterwolf',
  'tide',
  'doom',
  'bin',
].entries()) {
  const el = button(names[id], () => launch(id), desktop, 'shortcut');
  el.prepend(icon(id));
  if (id === 'drive') el.id = 'floppy';
  if (id === 'about') el.id = 'about-shortcut';
  const right = ['bin', 'verdun', 'waterwolf', 'tide', 'doom'].indexOf(id);
  el.style.setProperty('--order', right < 0 ? i : right);
  if (right > 0) el.id = id + '-shortcut';
}
const displayMenu = [
  ['Change wallpaper…', () => launch('display', 0), 'display'],
  ['Screen saver…', () => launch('display', 1), 'computer'],
];
const contextMenu = [
  ...displayMenu,
  null,
  ['New text document', () => launch('note', 'new'), 'note'],
  ['New bitmap image', () => launch('paint', 'new'), 'paint'],
];
desktop.oncontextmenu = (e) => {
  e.preventDefault();
  menu(contextMenu, null, e);
};
document.oncontextmenu = (e) => {
  if (!e.target.closest('textarea,input')) e.preventDefault();
};
function bindMenu(el, items) {
  el.setAttribute('aria-haspopup', 'menu');
  el.setAttribute('aria-expanded', 'false');
  const open = () => menu(typeof items === 'function' ? items() : items, el);
  el.onclick = open;
  el.onpointerenter = (e) => {
    if (e.pointerType !== 'touch' && popup.anchor !== el && popup.anchor?.parentElement === el.parentElement)
      open();
  };
}
$('#start').prepend(icon('start'));
bindMenu($('#start'), [
  appItem('note'),
  appItem('paint'),
  appItem('waterwolf'),
  appItem('verdun'),
  appItem('tide'),
  appItem('doom'),
  null,
  appItem('docs'),
  appItem('computer'),
  appItem('display'),
  null,
  appItem('help'),
]);
bindMenu($('#settings'), displayMenu);
bindMenu($('#view'), [
  [
    'Show desktop',
    () => {
      for (const win of windows.values()) win.hidden = true;
      activate(null);
    },
  ],
  [
    'Restore windows',
    () => {
      for (const win of windows.values()) activate(win);
    },
  ],
  [
    'Toggle desktop icons',
    () => {
      desktop.classList.toggle('empty');
    },
  ],
]);
bindMenu($('#help-menu'), [
  appItem('about'),
  ['Desktop Help', () => launch('help'), 'computer'],
  ['Johnny Castaway', () => launch('waterwolf', 'castaway/README.md'), 'waterwolf'],
  ['License', () => launch('waterwolf', 'castaway/LICENSE'), 'waterwolf'],
]);
function soundLabel() {
  $('#sound').classList.toggle('muted', !prefs.sound);
  $('#sound').ariaLabel = $('#sound').title = prefs.sound ? 'Mute sounds' : 'Enable sounds';
}
soundLabel();
$('#sound').onclick = () => {
  prefs.sound = !prefs.sound;
  if (!prefs.sound) driveSource?.stop();
  store('preferences', prefs);
  soundLabel();
  chime();
};
if (!document.fullscreenEnabled) $('#full').hidden = true;
$('#full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
document.onfullscreenchange = () =>
  ($('#full').ariaLabel = $('#full').title = document.fullscreenElement ? 'Exit full screen' : 'Full screen');
function tick() {
  const now = new Date();
  $('time').textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  $('time').title = now.toLocaleDateString(undefined, { dateStyle: 'full' });
}
tick();
setInterval(tick, 1000);
window.addEventListener('resize', () => {
  closeMenu();
  for (const win of windows.values())
    if (!win.hidden && !win.classList.contains('max')) place(win, win.offsetLeft, win.offsetTop);
});
function displaySettings(tab = 0) {
  const win = createWindow('display', 412, 440);
  win.insertAdjacentHTML(
    'beforeend',
    '<div class="tabs"></div><div class="panel content"><div class="monitor"><div></div></div><section></section></div><div class="buttons"></div>',
  );
  const screen = $('.monitor div', win),
    area = $('section', win);
  let { wall, saver, custom } = prefs;
  const choicesByName = { ...wallpapers };
  function browse() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      const image = new Image();
      image.src = URL.createObjectURL(file);
      try {
        await image.decode();
        const size = Math.min(1, 1920 / Math.max(image.width, image.height));
        const scaled = document.createElement('canvas');
        scaled.width = Math.max(1, Math.round(image.width * size));
        scaled.height = Math.max(1, Math.round(image.height * size));
        scaled.getContext('2d').drawImage(image, 0, 0, scaled.width, scaled.height);
        custom = scaled.toDataURL('image/jpeg', 0.87);
        choicesByName.Custom = customBackground(custom);
        wall = 'Custom';
        win.load(0);
      } catch {
        alert('Could not load the wallpaper. Choose another image.');
      } finally {
        URL.revokeObjectURL(image.src);
      }
    };
    input.click();
  }
  const tabs = ['Wallpaper', 'Screen Saver'].map((name, i) =>
    button(name, () => win.load(i), $('.tabs', win)),
  );
  win.load = (index) => {
    tabs.forEach((el, i) => el.setAttribute('aria-selected', i === index));
    area.innerHTML = '<label>' + tabs[index].textContent + '<select></select></label>';
    const select = $('select', area);
    const choices = index ? saverNames : Object.keys(choicesByName);
    choices.forEach((name) => select.add(new Option(name, name)));
    select.selectedIndex = index ? saver : choices.indexOf(wall);
    select.onchange = () => {
      if (index) saver = select.selectedIndex;
      else wall = select.value;
      screen.style.background = index ? '#000' : choicesByName[wall];
      screen.style.color = '#fff';
      screen.style.display = 'grid';
      screen.style.placeItems = 'center';
      screen.textContent = index ? saverNames[saver] : '';
    };
    select.onchange();
    if (index) {
      const preview = button('Preview', () => showSaver(saver), area, 'raised');
      preview.style.float = 'right';
      area.append('Wait: 1 minute');
    } else {
      button('Browse…', browse, area, 'raised').style.float = 'right';
    }
  };
  function apply() {
    Object.assign(prefs, { wall, saver, custom });
    Object.assign(wallpapers, choicesByName);
    desktop.style.background = wallpapers[wall];
    store('preferences', prefs);
  }
  const actions = $('.buttons', win);
  button(
    'OK',
    () => {
      apply();
      hideWindow(win, true);
    },
    actions,
    'raised',
  );
  button('Cancel', () => hideWindow(win, true), actions, 'raised');
  button('Apply', apply, actions, 'raised');
  win.load(tab);
}
function helpWindow() {
  const win = createWindow('help', 430, 335);
  win.onclick = (e) => {
    const link = e.target.closest('a');
    if (!link) return;
    e.preventDefault();
    launch('waterwolf', link.getAttribute('href'));
  };
  win.insertAdjacentHTML(
    'beforeend',
    `<div class="content sunken">
    <b>My Desktop</b>
    <p>Click a shortcut to open an app. Drag its title bar to move it, double-click to maximize, or drag any edge or corner to resize. Click its name in the top bar to minimize or restore it.</p>
    <p>Open a menu, then move across the menu bar or use the left and right arrow keys to switch menus.</p>
    <p>Use File → New for a blank page. Save keeps files in My Documents in this browser. Download saves a copy to your device.</p>
    <p>Right-click the desktop or open Settings to change the wallpaper and screen saver. The screen saver starts after one idle minute. Move the pointer or press a key to return.</p>
    <p>Johnny Castaway runs on <a href="castaway/README.md">Johnny Reborn</a>. <a href="castaway/LICENSE">License</a></p>
    </div>`,
  );
}
