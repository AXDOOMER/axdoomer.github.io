'use strict';
const files = new Map(read('files', []));
function refreshBinIcon() {
  let count = 0;
  for (const file of files.values()) {
    if (file.deleted) count++;
    if (count === 3) break;
  }
  const src = icons['bin' + count];
  if (icons.bin === src) return;
  icons.bin = src;
  for (const image of document.querySelectorAll('img[data-icon="bin"]')) image.src = src;
}
refreshBinIcon();
function updateFiles(name, file) {
  const next = new Map(files);
  if (file) next.set(name, file);
  else next.delete(name);
  if (!store('files', [...next])) return false;
  if (file) files.set(name, file);
  else files.delete(name);
  refreshBinIcon();
  for (const id of ['docs', 'bin']) windows.get(id)?.refresh();
  return true;
}
function explorer(id) {
  const win = createWindow(id, 490, 330);
  const bin = id === 'bin';
  if (bin)
    menuBar(win, {
      File: [
        [
          'Empty Recycle Bin',
          () => {
            if (confirm('Permanently delete all files in the Recycle Bin?'))
              for (const [name, file] of files) if (file.deleted) updateFiles(name, null);
          },
        ],
      ],
    });
  win.insertAdjacentHTML(
    'beforeend',
    '<div class="files sunken"></div><div class="status"><span></span></div>',
  );
  const list = $('.files', win);
  win.refresh = () => {
    list.replaceChildren();
    if (id === 'computer') {
      for (const app of Object.keys(names)) {
        if (app === 'computer') continue;
        const [label, open, image] = appItem(app);
        button(label, open, list).prepend(icon(image));
      }
    } else {
      for (const [name, file] of files) {
        if (!!file.deleted !== bin) continue;
        const restore = () => updateFiles(name, { ...file, deleted: false });
        const open = () => launch(file.app, { name, data: file.data, stored: file });
        const el = button(
          name,
          bin
            ? () => {
                if (confirm('Restore ' + name + '?')) restore();
              }
            : open,
          list,
        );
        el.prepend(icon(file.app));
        el.oncontextmenu = (e) => {
          e.preventDefault();
          menu(
            [
              bin ? ['Restore', restore] : ['Open', open],
              [
                'Delete',
                () => {
                  if (!bin) updateFiles(name, { ...file, deleted: true });
                  else if (confirm('Permanently delete ' + name + '?')) updateFiles(name, null);
                },
              ],
            ],
            null,
            e,
          );
        };
      }
    }
    $('.status span', win).textContent = list.childElementCount + ' object(s)';
    if (!list.childElementCount)
      list.append(bin ? 'The Recycle Bin is empty.' : 'Save a note or drawing to see it here.');
  };
  win.refresh();
}
// Common document commands. Save writes to this browser, Download exports a copy.
function documentCommands(win, editor) {
  const text = win.id === 'note',
    ext = text ? '.txt' : '.png';
  let filename = '',
    dirty = false,
    stored;
  function title() {
    win.caption.textContent = (dirty ? '*' : '') + (filename || 'Untitled') + ' - ' + names[win.id];
  }
  function save(as = false) {
    let name = filename;
    if (!name || as) {
      name = prompt('Save in My Documents as', filename || 'Untitled' + ext)?.trim();
      if (!name) return false;
      if (!name.toLowerCase().endsWith(ext)) name += ext;
    }
    if (files.has(name) && (files.get(name) !== stored || as) && !confirm('Replace ' + name + '?'))
      return false;
    if (!updateFiles(name, { app: win.id, data: editor.get() })) return false;
    filename = name;
    stored = files.get(name);
    dirty = false;
    title();
    return true;
  }
  function download() {
    const a = document.createElement('a');
    a.download = filename || 'Untitled' + ext;
    a.href = text ? 'data:text/plain;charset=utf-8,' + encodeURIComponent(editor.get()) : editor.get();
    a.click();
  }
  function open() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = text ? '.txt,text/plain' : 'image/*';
    input.onchange = () => {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () =>
        win.load({ name: text ? file.name : file.name.replace(/\.[^.]+$/, '') + ext, data: reader.result });
      reader.onerror = () => alert('Could not open this file.');
      if (text) reader.readAsText(file);
      else reader.readAsDataURL(file);
    };
    input.click();
  }
  win.canClose = () => !dirty || confirm('Discard unsaved changes to ' + (filename || 'Untitled') + '?');
  win.load = async (doc) => {
    if (!win.canClose()) return;
    try {
      await editor.set(doc?.data);
      filename = doc?.name || '';
      stored = doc?.stored;
      dirty = false;
      title();
    } catch {
      alert('Could not open this file.');
    }
  };
  win.changed = () => {
    dirty = true;
    title();
  };
  const fresh = () => win.load('new');
  const commands = { s: save, o: open, n: fresh, ...editor.keys };
  win.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey) {
      const action = commands[e.key.toLowerCase()];
      if (action) {
        e.preventDefault();
        action();
      }
    }
  };
  return [
    ['New', fresh, null, 'Ctrl+N'],
    ['Open…', open, null, 'Ctrl+O'],
    ['My Documents…', () => launch('docs')],
    null,
    ['Save', save, null, 'Ctrl+S'],
    ['Save As…', () => save(true)],
    ['Download…', download],
    null,
    ['Exit', () => hideWindow(win, true)],
  ];
}
function notepad(doc) {
  const win = createWindow('note', 610, 415);
  const area = document.createElement('textarea');
  area.className = 'sunken';
  area.spellcheck = false;
  area.ariaLabel = 'Notepad text';
  area.wrap = 'off';
  const file = documentCommands(win, {
    get: () => area.value,
    set: (data) => {
      area.value = data || '';
      area.focus();
    },
    keys: { f: find },
  });
  function edit(action) {
    area.focus();
    document.execCommand(action);
  }
  function insert(str) {
    area.focus();
    if (!document.execCommand('insertText', false, str)) {
      area.setRangeText(str, area.selectionStart, area.selectionEnd, 'end');
      win.changed();
    }
  }
  let query = '';
  function find(again = false) {
    if (!again || !query) query = prompt('Find what?', query) ?? '';
    if (!query) return;
    let i = area.value.indexOf(query, area.selectionEnd);
    if (i < 0) i = area.value.indexOf(query);
    if (i < 0) {
      alert('Cannot find "' + query + '"');
      return;
    }
    area.focus();
    area.setSelectionRange(i, i + query.length);
    area.scrollTop = Math.max(0, (area.value.slice(0, i).split('\n').length - 2) * 21);
  }
  function timestamp() {
    insert(new Date().toLocaleString());
  }
  menuBar(win, {
    File: file,
    Edit: () => [
      ['Undo', () => edit('undo'), null, 'Ctrl+Z'],
      null,
      ['Cut', () => edit('cut'), null, 'Ctrl+X'],
      ['Copy', () => edit('copy'), null, 'Ctrl+C'],
      [
        'Paste',
        async () => {
          try {
            insert(await navigator.clipboard.readText());
          } catch {
            alert('Press Ctrl+V or Command+V to paste.');
          }
        },
        null,
        'Ctrl+V',
      ],
      ['Delete', () => edit('delete')],
      null,
      ['Select All', () => area.select(), null, 'Ctrl+A'],
      ['Time/Date', timestamp, null, 'F5'],
      null,
      [
        (area.wrap === 'off' ? '' : '✓ ') + 'Word Wrap',
        () => {
          area.wrap = area.wrap === 'off' ? 'soft' : 'off';
        },
      ],
    ],
    Search: [
      ['Find…', find, null, 'Ctrl+F'],
      ['Find Next', () => find(true), null, 'F3'],
    ],
    Help: [appItem('help')],
  });
  area.onkeydown = (e) => {
    if (e.key === 'F5') {
      e.preventDefault();
      timestamp();
    }
    if (e.key === 'F3') {
      e.preventDefault();
      find(true);
    }
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      insert('\t');
    }
  };
  area.oninput = win.changed;
  win.append(area);
  win.load(doc);
}

const toolbox = {
  'Free-form Select': '<path stroke-dasharray="2 2" d="M7 17Q0 14 4 7T12 5Q20 2 20 11T14 18L9 21Z"/>',
  Select: '<rect x="2" y="5" width="20" height="14" stroke="#003080" stroke-dasharray="3 2"/>',
  Eraser:
    '<path fill="#f49aa9" d="M2 14L11 5H20L22 10L13 19H4Z"/><path fill="#ffd3e0" d="M2 14H11L20 5H11Z"/><path d="M11 14L13 19"/>',
  'Fill with Color':
    '<path fill="#aaa" d="M2 13L12 3L20 11L10 21Z"/><path fill="#fff" d="M3 12L12 3L19 10Z"/><path d="M8 11V3Q8 0 11 4L15 9"/><path fill="#133bb8" d="M19 10L22 18H19Z"/>',
  'Pick Color':
    '<path fill="white" d="M3 21L5 16L15 6L18 9L8 19Z"/><path fill="black" d="M12 6L18 12L17 9L22 5L19 2L15 7Z"/>',
  Magnifier:
    '<circle cx="9" cy="9" r="7" fill="#9aeaff"/><path d="M14 14L21 21" stroke-width="4"/><path d="M5 9Q5 5 10 5" stroke="white"/>',
  Pencil:
    '<path fill="#ffe650" d="M3 21L5 15L17 3L21 7L9 19Z"/><path d="M5 15L9 19M15 5L19 9M3 21L5 19"/><path fill="#ed8787" d="M16 4L19 1L23 5L20 8Z"/>',
  Brush:
    '<path fill="#c76a1e" d="M9 14L19 2Q24 0 21 5L12 16Z"/><path fill="#bbb" d="M8 13L12 9L16 13L11 17Z"/><path fill="#1423a4" d="M2 21Q5 20 6 16Q8 11 12 16Q14 22 2 21"/>',
  Airbrush:
    '<path fill="#fedf26" d="M3 20L6 10L10 8L15 12V15L10 23Z"/><path d="M9 8L11 5L15 7L14 10M16 4H18M19 2H21M20 6H22M16 8H18"/>',
  Text: '<text x="3" y="20" font-family="serif" font-weight="bold" font-size="22" stroke="none" fill="black">A</text>',
  Line: '<path d="M2 21L22 3" stroke-width="2"/>',
  Curve: '<path d="M3 21C24 17 0 7 21 3" stroke-width="2"/>',
  Rectangle: '<path d="M2 5H22V19H2Z" stroke-width="2"/>',
  Polygon: '<path d="M2 17L10 4L13 11L21 5L19 20Z" stroke-width="2"/>',
  Ellipse: '<ellipse cx="12" cy="12" rx="10" ry="7" stroke-width="2"/>',
  'Rounded Rectangle': '<rect x="2" y="5" width="20" height="14" rx="4" stroke-width="2"/>',
};
const palette = [
  '000000',
  '808080',
  '800000',
  '808000',
  '008000',
  '008080',
  '000080',
  '800080',
  '808040',
  '004040',
  '0080ff',
  '004080',
  '4000ff',
  '804000',
  'ffffff',
  'c0c0c0',
  'ff0000',
  'ffff00',
  '00ff00',
  '00ffff',
  '0000ff',
  'ff00ff',
  'ffff80',
  '00ff80',
  '80ffff',
  '8080ff',
  'ff0080',
  'ff8040',
];

function paint(doc) {
  const initialWidth = Math.min(
    824,
    Math.max(570, Math.round(innerWidth * 0.61)),
    Math.round(((innerHeight - 250) * 16) / 9) + 86,
  );
  const win = createWindow(
    'paint',
    Math.max(500, initialWidth),
    Math.max(486, Math.round(((initialWidth - 86) * 9) / 16) + 154),
  );
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.ariaLabel = 'Drawing canvas';
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let fg = '#000000',
    bg = '#ffffff',
    tool;
  let drag, selection, curve, polygon, spray;
  const past = [],
    future = [];
  function snapshot() {
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  }
  function resetTool() {
    drag = selection = curve = polygon = null;
    clearInterval(spray);
    overlay.hidden = true;
  }
  function commit(before) {
    past.push(before);
    if (past.length > 15) past.shift();
    future.length = 0;
    win.changed();
  }
  function history(from, to) {
    resetTool();
    if (!from.length) return;
    to.push(snapshot());
    ctx.putImageData(from.pop(), 0, 0);
    win.changed();
  }
  const undo = () => history(past, future),
    redo = () => history(future, past);
  function clear() {
    resetTool();
    commit(snapshot());
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  function fit(z = options.zoom) {
    options.zoom = z;
    if (tool === 'Magnifier') choices.highlight();
    const scale =
      Math.min((paper.clientWidth - 12) / canvas.width, (paper.clientHeight - 12) / canvas.height) * z;
    canvas.style.width = Math.max(1, Math.floor(canvas.width * scale)) + 'px';
    canvas.style.height = Math.max(1, Math.floor(canvas.height * scale)) + 'px';
    if (selection) markSelection(selection);
  }
  const file = documentCommands(win, {
    get: () => canvas.toDataURL(),
    set: async (data) => {
      const img = new Image();
      if (data) {
        img.src = data;
        await img.decode();
      }
      const limit = data === 'meadow.webp' ? 960 : 1600;
      const scale = data ? Math.min(1, limit / Math.max(img.width, img.height)) : 1;
      canvas.width = data ? Math.max(1, Math.round(img.width * scale)) : 736;
      canvas.height = data ? Math.max(1, Math.round(img.height * scale)) : innerWidth < 540 ? 736 : 414;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (data) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resetTool();
      past.length = future.length = 0;
      dimensions.textContent = canvas.width + ' × ' + canvas.height;
      fit(1);
    },
    keys: { z: undo, y: redo },
  });
  menuBar(win, {
    File: file,
    Edit: [
      ['Undo', undo, null, 'Ctrl+Z'],
      ['Redo', redo, null, 'Ctrl+Y'],
      null,
      [
        'Select All',
        () => {
          choose('Select');
          selection = { x: 0, y: 0, w: canvas.width, h: canvas.height };
          markSelection(selection);
        },
      ],
      ['Delete Selection', deleteSelection],
    ],
    View: [
      ['Fit to Window', () => fit(1)],
      ['Zoom In', () => fit(Math.min(8, options.zoom * 2))],
      ['Zoom Out', () => fit(Math.max(1, options.zoom / 2))],
    ],
    Image: () => [
      [
        (options.smooth ? '✓ ' : '') + 'Anti-alias Lines',
        () => {
          options.smooth = !options.smooth;
        },
      ],
      null,
      [
        'Flip Horizontal',
        () => {
          const before = snapshot();
          const data = new Uint32Array(before.data.buffer).slice();
          for (let y = 0; y < canvas.height; y++)
            data.subarray(y * canvas.width, (y + 1) * canvas.width).reverse();
          resetTool();
          commit(before);
          ctx.putImageData(new ImageData(new Uint8ClampedArray(data.buffer), canvas.width), 0, 0);
        },
      ],
      [
        'Invert Colors',
        () => {
          resetTool();
          commit(snapshot());
          ctx.globalCompositeOperation = 'difference';
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.globalCompositeOperation = 'source-over';
        },
      ],
      ['Clear Image', clear],
    ],
    Colors: [['Edit Colors…', () => picker.click()]],
    Help: [
      [
        'Paint Help',
        () =>
          alert(
            'Choose a tool, then drag on the canvas. Right-click a color for the background. Drag a selection to move it. For curves, draw a line then drag to bend it. Double-click to finish a polygon. Image → Anti-alias Lines toggles smooth edges on lines, curves and shapes.',
          ),
      ],
      appItem('help'),
    ],
  });
  win.insertAdjacentHTML(
    'beforeend',
    `<div class="workspace">
    <div class="tools"></div><div class="paper"><div class="outline" hidden></div></div></div>
    <div class="palette"><button class="swatches" title="Swap colors"><span></span><span></span></button><div class="colors"></div><input type="color" hidden></div>
    <div class="status"><span>For Help, click Help Topics on the Help Menu.</span><span></span><span></span></div>`,
  );
  const paper = $('.paper', win),
    overlay = $('.outline', win),
    tools = $('.tools', win),
    picker = $('input', win);
  const [status, coords, dimensions] = win.querySelectorAll('.status span');
  paper.append(canvas);
  const observer = new ResizeObserver(() => fit());
  observer.observe(paper);
  win.cleanup = () => {
    observer.disconnect();
    clearInterval(spray);
  };
  const buttons = {};
  function choose(name) {
    resetTool();
    buttons[tool]?.classList.remove('selected');
    tool = name;
    buttons[name].classList.add('selected');
    choices.show(name);
    status.textContent = name;
    canvas.style.cursor = name === 'Text' ? 'text' : name === 'Magnifier' ? 'zoom-in' : 'crosshair';
  }
  for (const [name, path] of Object.entries(toolbox)) {
    const el = (buttons[name] = button('', () => choose(name), tools));
    el.title = el.ariaLabel = name;
    el.innerHTML = '<svg viewBox="0 0 24 24">' + path + '</svg>';
    el.onmouseenter = () => (status.textContent = name);
    el.onmouseleave = () => (status.textContent = tool);
  }
  const choices = paintTools(tools, fit);
  const options = choices.settings;
  const paintPath = paintPaths(ctx, options);
  function colors(front, back) {
    fg = front;
    bg = back;
    $('.swatches span', win).style.background = bg;
    $('.swatches span:last-child', win).style.background = fg;
    picker.value = fg;
  }
  colors(fg, bg);
  $('.swatches', win).onclick = () => colors(bg, fg);
  picker.oninput = () => colors(picker.value, bg);
  for (const hex of palette) {
    const color = '#' + hex;
    const el = button('', () => colors(color, bg), $('.colors', win));
    el.style.background = color;
    el.title = color;
    el.oncontextmenu = (e) => {
      e.preventDefault();
      colors(fg, color);
    };
    el.ondblclick = () => picker.click();
  }
  function markSelection({ x, y, w, h }) {
    const s = canvas.clientWidth / canvas.width;
    Object.assign(overlay.style, {
      left: 6 + x * s + 'px',
      top: 6 + y * s + 'px',
      width: w * s + 'px',
      height: h * s + 'px',
    });
    overlay.hidden = false;
  }
  function deleteSelection() {
    if (!selection) return;
    const { x, y, w, h } = selection;
    commit(snapshot());
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    resetTool();
  }
  win.addEventListener('keydown', (e) => {
    if (!drag && (e.key === 'Escape' || e.key === 'Enter')) resetTool();
    if (!drag && e.key === 'Delete') deleteSelection();
  });
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(canvas.width - 1, Math.floor(((e.clientX - r.left) * canvas.width) / r.width))),
      Math.max(0, Math.min(canvas.height - 1, Math.floor(((e.clientY - r.top) * canvas.height) / r.height))),
    ];
  };
  function flood(x, y) {
    const image = snapshot(),
      w = canvas.width;
    const data = new Uint32Array(image.data.buffer);
    const start = y * w + x,
      original = data[start];
    ctx.fillRect(x, y, 1, 1);
    const fill = new Uint32Array(ctx.getImageData(x, y, 1, 1).data.buffer)[0];
    if (fill === original) return;
    const queue = [start];
    function visit(i) {
      if (data[i] === original) {
        data[i] = fill;
        queue.push(i);
      }
    }
    while (queue.length) {
      const p = queue.pop();
      data[p] = fill;
      if (p % w) visit(p - 1);
      if (p % w < w - 1) visit(p + 1);
      visit(p - w);
      visit(p + w);
    }
    ctx.putImageData(image, 0, 0);
  }
  function sprayDots() {
    if (!drag) return;
    for (let i = 0; i < options.spray * 2; i++) {
      const a = Math.random() * Math.PI * 2,
        r = Math.sqrt(Math.random()) * options.spray;
      ctx.fillRect(Math.round(drag.lastX + Math.cos(a) * r), Math.round(drag.lastY + Math.sin(a) * r), 1, 1);
    }
  }
  function draw(x, y) {
    const { a, b, lastX, lastY, before, moving, path } = drag;
    const left = Math.min(x, a),
      top = Math.min(y, b),
      w = Math.abs(x - a),
      h = Math.abs(y - b);
    if (['Brush', 'Pencil', 'Eraser'].includes(tool)) {
      paintStroke(ctx, tool, options, lastX, lastY, x, y);
    } else if (tool === 'Airbrush') sprayDots();
    else {
      ctx.putImageData(before, 0, 0);
      const outline = new Path2D();
      switch (tool) {
        case 'Free-form Select':
        case 'Select':
          if (moving) {
            ctx.save();
            ctx.translate(selection.x, selection.y);
            if (selection.mask) ctx.clip(selection.mask);
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, selection.w, selection.h);
            ctx.restore();
            ctx.drawImage(moving, x - a + selection.x, y - b + selection.y);
            markSelection({ ...selection, x: x - a + selection.x, y: y - b + selection.y });
          } else if (tool === 'Select') markSelection({ x: left, y: top, w, h });
          else {
            ctx.beginPath();
            path.push([x, y]);
            for (const p of path) ctx.lineTo(...p);
            ctx.save();
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();
          }
          return;
        case 'Curve':
          if (curve) {
            outline.moveTo(curve.a, curve.b);
            outline.quadraticCurveTo(x, y, curve.x, curve.y);
            break;
          }
        // The first drag places the endpoints just like the line tool.
        case 'Line':
          if (!options.smooth && options.width === 1) {
            // Visit every pixel along the major axis, even at half-pixel crossings.
            ctx.fillStyle = drag.front;
            paintStroke(ctx, 'Pencil', options, a, b, x, y);
            return;
          }
          outline.moveTo(a, b);
          outline.lineTo(x, y);
          break;
        case 'Rectangle':
          outline.rect(left, top, w, h);
          break;
        case 'Rounded Rectangle':
          outline.roundRect(left, top, w, h, 12);
          break;
        case 'Ellipse':
          outline.ellipse((x + a) / 2, (y + b) / 2, w / 2, h / 2, 0, 0, 2 * Math.PI);
          break;
        case 'Polygon':
          for (const p of polygon?.points || [[a, b]]) outline.lineTo(...p);
          outline.lineTo(x, y);
          if (options.fill !== 'outline') outline.closePath();
          break;
      }
      paintPath(outline, tool !== 'Line' && tool !== 'Curve', drag.front, drag.back);
    }
    drag.lastX = x;
    drag.lastY = y;
  }
  canvas.onpointerdown = (e) => {
    if (drag || e.button === 1) return;
    canvas.focus({ preventScroll: true });
    const [a, b] = point(e);
    canvas.setPointerCapture(e.pointerId);
    ctx.lineCap = ctx.lineJoin = 'round';
    const front = e.button === 2 ? bg : fg,
      back = e.button === 2 ? fg : bg;
    ctx.fillStyle = ctx.strokeStyle = tool === 'Eraser' || e.button === 2 ? bg : fg;
    if (tool === 'Magnifier') {
      fit(e.button === 2 ? 1 : Math.max(2, options.zoom));
      paper.scrollTo(
        (a * canvas.clientWidth) / canvas.width - paper.clientWidth / 2,
        (b * canvas.clientHeight) / canvas.height - paper.clientHeight / 2,
      );
      return;
    }
    if (tool === 'Pick Color') {
      const rgb = ctx.getImageData(a, b, 1, 1).data;
      const color = '#' + [...rgb.slice(0, 3)].map((c) => c.toString(16).padStart(2, '0')).join('');
      if (e.button === 2) colors(fg, color);
      else colors(color, bg);
      choose('Pencil');
      return;
    }
    if (tool === 'Text') {
      const text = prompt('Text');
      if (text) {
        commit(snapshot());
        ctx.font = '19px Arial';
        ctx.textBaseline = 'top';
        if (!options.transparent) {
          ctx.fillStyle = back;
          ctx.fillRect(a, b, Math.ceil(ctx.measureText(text).width), 22);
          ctx.fillStyle = front;
        }
        ctx.fillText(text, a, b);
      }
      return;
    }
    const before = curve?.before || polygon?.before || snapshot();
    if (tool === 'Fill with Color') {
      commit(before);
      flood(a, b);
      return;
    }
    drag = { a, b, front, back, lastX: a, lastY: b, before, path: [[a, b]], id: e.pointerId };
    if (selection) {
      const { x, y, w, h, mask } = selection;
      if (a >= x && a <= x + w && b >= y && b <= y + h) {
        const moving = (drag.moving = document.createElement('canvas'));
        moving.width = w;
        moving.height = h;
        const sub = moving.getContext('2d');
        if (mask) sub.clip(mask);
        sub.drawImage(canvas, -x, -y);
        if (options.transparent) {
          const image = sub.getImageData(0, 0, w, h);
          const data = image.data;
          const key = parseInt(bg.slice(1), 16);
          for (let i = 0; i < data.length; i += 4) {
            if (((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]) === key) data[i + 3] = 0;
          }
          sub.putImageData(image, 0, 0);
        }
      } else {
        selection = null;
        overlay.hidden = true;
      }
    }
    if (tool === 'Airbrush') spray = setInterval(sprayDots, 40);
    draw(a, b);
  };
  canvas.onpointermove = (e) => {
    const [x, y] = point(e);
    coords.textContent = x + ', ' + y;
    if (drag?.id === e.pointerId) draw(x, y);
  };
  canvas.onpointerleave = () => (coords.textContent = '');
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (drag?.id !== e.pointerId) return;
    const [x, y] = point(e),
      { a, b, before, moving, path } = drag;
    draw(x, y);
    if (tool.endsWith('Select')) {
      if (moving) {
        commit(before);
        selection.x += x - a;
        selection.y += y - b;
      } else {
        ctx.putImageData(before, 0, 0);
        const points =
          tool === 'Select'
            ? [
                [a, b],
                [x, y],
              ]
            : path;
        const xs = points.map((p) => p[0]),
          ys = points.map((p) => p[1]);
        const l = Math.min(...xs),
          t = Math.min(...ys),
          w = Math.max(...xs) - l,
          h = Math.max(...ys) - t;
        if (w && h) {
          selection = { x: l, y: t, w, h };
          if (tool === 'Free-form Select') {
            const mask = (selection.mask = new Path2D());
            points.forEach(([u, v]) => mask.lineTo(u - l, v - t));
            mask.closePath();
          }
          markSelection(selection);
        } else resetTool();
      }
    } else {
      if (!curve && !polygon) commit(before);
      if (tool === 'Curve') curve = curve ? null : { a, b, x, y, before };
      if (tool === 'Polygon') {
        polygon ??= { before, points: [[a, b]], front: drag.front, back: drag.back };
        polygon.points.push([x, y]);
      }
    }
    drag = null;
    clearInterval(spray);
  };
  canvas.ondblclick = () => {
    if (!polygon) return;
    const outline = new Path2D();
    for (const p of polygon.points) outline.lineTo(...p);
    outline.closePath();
    ctx.putImageData(polygon.before, 0, 0);
    paintPath(outline, true, polygon.front, polygon.back);
    polygon = null;
  };
  choose('Pencil');
  win.load(doc);
}

// Open the sample once on larger screens. Reopening Paint starts a blank drawing.
// Browsers restrict pixel access to local images when opened via file://.
if (new URLSearchParams(location.search).has('about')) {
  launch('about');
} else if (new URLSearchParams(location.search).get('verdunAudio') === 'gbc') {
  // The title screen draws the rat just once, after its texture has loaded.
  window.addEventListener('load', () => launch('verdun'), { once: true });
} else if (innerWidth >= 850 && innerHeight >= 580 && location.protocol !== 'file:') {
  paint({ name: 'Meadow.png', data: 'meadow.webp' });
}
