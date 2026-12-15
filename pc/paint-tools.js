'use strict';

// The option well belongs to the active tool. Related tools share their
// settings, so switching from a wide brush to a line preserves both sizes.
function paintTools(tools, fit) {
  const settings = {
    width: 1,
    eraser: 6,
    brush: 'round-6',
    spray: 9,
    zoom: 1,
    fill: 'outline',
    transparent: false,
    smooth: true,
  };
  const panel = document.createElement('div');
  panel.className = 'tool-options';
  panel.setAttribute('role', 'group');
  tools.append(panel);

  function option(key, value, label, preview) {
    const el = button(
      '',
      () => {
        settings[key] = value;
        if (key === 'zoom') fit(value);
        highlight();
      },
      panel,
    );
    el.title = el.ariaLabel = label;
    el.innerHTML = preview;
    el.selectedOption = () => settings[key] === value;
  }
  function highlight() {
    for (const el of panel.children) {
      const selected = el.selectedOption();
      el.classList.toggle('chosen', selected);
      el.setAttribute('aria-pressed', selected);
    }
  }
  function show(tool) {
    panel.replaceChildren();
    panel.ariaLabel = tool + ' options';
    panel.style.gridTemplateColumns = '1fr';
    switch (tool) {
      case 'Line':
      case 'Curve':
        for (const n of [1, 2, 3, 4, 5, 8])
          option('width', n, n + ' px', '<i style="height:' + n + 'px;width:85%"></i>');
        break;
      case 'Eraser':
        for (const n of [4, 6, 8, 10])
          option('eraser', n, n + ' px eraser', '<i style="width:' + n + 'px;height:' + n + 'px"></i>');
        break;
      case 'Brush':
        panel.style.gridTemplateColumns = 'repeat(3, 1fr)';
        for (const shape of ['round', 'square', 'slash', 'backslash']) {
          for (const size of [10, 6, 3]) {
            const diagonal = shape.endsWith('slash');
            const angle = shape === 'slash' ? -45 : 45;
            const style = diagonal
              ? 'height:2px;transform:rotate(' + angle + 'deg)'
              : 'height:' + size + 'px;border-radius:' + (shape === 'round' ? '50%' : '0');
            option(
              'brush',
              shape + '-' + size,
              size + ' px ' + shape + ' brush',
              '<i style="width:' + size + 'px;' + style + '"></i>',
            );
          }
        }
        break;
      case 'Airbrush':
        for (const radius of [5, 9, 15]) {
          let dots = '';
          for (let i = 1; i <= radius * 3; i++) {
            const r = Math.sqrt(i / (radius * 3)) * radius * 0.78;
            const x = Math.round(15 + r * Math.cos(i * 2.4)),
              y = Math.round(13 + r * Math.sin(i * 2.4));
            dots += '<rect x="' + x + '" y="' + y + '" width="1.5" height="1.5"/>';
          }
          option('spray', radius, radius * 2 + ' px spray', '<svg viewBox="0 0 30 26">' + dots + '</svg>');
        }
        break;
      case 'Magnifier':
        for (const z of [1, 2, 4, 6, 8]) option('zoom', z, z + '× zoom', z + '×');
        break;
      case 'Polygon':
      case 'Rectangle':
      case 'Ellipse':
      case 'Rounded Rectangle':
        for (const [mode, label] of [
          ['outline', 'Outline only'],
          ['both', 'Outline and fill'],
          ['solid', 'Fill only'],
        ]) {
          const fill = mode === 'both' ? '#868686' : mode === 'solid' ? 'currentColor' : 'none';
          option(
            'fill',
            mode,
            label,
            '<svg viewBox="0 0 32 22"><rect x="3" y="3" width="26" height="16" fill="' +
              fill +
              '" stroke="currentColor" stroke-width="2"/></svg>',
          );
        }
        break;
      case 'Free-form Select':
      case 'Select':
      case 'Text':
        for (const clear of [false, true]) {
          const sky = clear ? 'none' : 'white';
          option(
            'transparent',
            clear,
            clear ? 'Transparent background' : 'Opaque background',
            '<svg viewBox="0 0 36 34"><path fill="#53ceff" d="M1 2H28V25H1Z"/><circle cx="13" cy="11" r="6" fill="#ffe431"/><path fill="' +
              sky +
              '" d="M8 9H35V32H8Z"/><path fill="#148543" d="M8 30L20 14L33 30Z"/></svg>',
          );
        }
    }
    highlight();
  }
  return { settings, show, highlight };
}

// Stamp each pixel along the pointer path, even when pointer events are far apart.
function paintStroke(ctx, tool, options, x0, y0, x1, y1) {
  const [shape, size] = options.brush.split('-');
  const n = tool === 'Eraser' ? options.eraser : tool === 'Pencil' ? 1 : Number(size);
  const half = Math.floor(n / 2);
  const steps = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
  if (tool === 'Brush' && shape === 'round') {
    ctx.lineWidth = n;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 + 0.001, y1);
    ctx.stroke();
    return;
  }
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps),
      y = Math.round(y0 + ((y1 - y0) * i) / steps);
    if (tool === 'Brush' && shape.endsWith('slash')) {
      for (let j = 0; j < n; j++)
        ctx.fillRect(x - half + j, y - half + (shape === 'slash' ? n - 1 - j : j), 1, 2);
    } else ctx.fillRect(x - half, y - half, n, n);
  }
}

// Canvas smoothing flags only affect scaled images. For hard edges, threshold
// path coverage in a separate mask so existing artwork never gets quantized.
function paintPaths(ctx, settings) {
  const layer = document.createElement('canvas');
  const mask = layer.getContext('2d', { willReadFrequently: true });
  function render(path, operation, color) {
    const target = settings.smooth ? ctx : mask;
    const { width, height } = ctx.canvas;
    if (!settings.smooth) {
      if (layer.width !== width || layer.height !== height) {
        layer.width = width;
        layer.height = height;
      }
      mask.clearRect(0, 0, width, height);
    }
    target.save();
    target.lineWidth = settings.width;
    target.lineJoin = target.lineCap = 'round';
    target.fillStyle = target.strokeStyle = color;
    if (settings.width % 2) target.translate(0.5, 0.5);
    target[operation](path);
    target.restore();
    if (settings.smooth) return;
    const coverage = mask.getImageData(0, 0, width, height).data;
    const image = ctx.getImageData(0, 0, width, height);
    const r = parseInt(color.slice(1, 3), 16),
      g = parseInt(color.slice(3, 5), 16),
      b = parseInt(color.slice(5, 7), 16);
    for (let i = 0; i < coverage.length; i += 4) {
      if (coverage[i + 3] < 128) continue;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  }
  return (path, shape, front, back) => {
    const mode = shape ? settings.fill : 'outline';
    if (mode !== 'outline') render(path, 'fill', mode === 'solid' ? front : back);
    if (mode !== 'solid') render(path, 'stroke', front);
  };
}
