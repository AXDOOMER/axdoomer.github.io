// Draw the shortcuts on a 32-pixel grid, keeping the original pixels at all sizes.
const icons = {};
function makeIcon(name, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const box = (color, x, y, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  function line(color, x, y, u, v) {
    const n = Math.max(Math.abs(x - u), Math.abs(y - v)) || 1;
    for (let i = 0; i <= n; i++)
      box(color, Math.round(x + ((u - x) * i) / n), Math.round(y + ((v - y) * i) / n));
  }
  function poly(color, ...xy) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1]);
    ctx.fill();
  }
  draw(box, line, poly);
  icons[name] = canvas.toDataURL();
}
const ink = '#171626',
  white = '#fff',
  gray = '#838193',
  light = '#dcdcdc';
function icon(name) {
  const el = new Image();
  el.dataset.icon = name;
  el.src = icons[name];
  el.draggable = false;
  el.alt = '';
  return el;
}
makeIcon('start', (b, l) => {
  for (let i = 0; i < 22; i++) {
    const y = Math.round(5 + 2.3 * Math.cos(i * 0.22));
    for (let j = 0; j < 21; j++) {
      const x = 10 + i - Math.floor(j / 4);
      const fill = j < 10 ? (i < 10 ? '#ff4625' : '#80cc20') : i < 10 ? '#2684fc' : '#ffcf10';
      b(
        i < 3 || i > 19 || j < 2 || j > 18 || i === 10 || i === 11 || j === 9 || j === 10 ? ink : fill,
        x,
        y + j,
      );
      if (!i && j % 4 < 3) {
        b(ink, x - 4, y + j - 1, 3);
        if (j % 4 < 2) b(ink, x - 7, y + j - 3, 2);
        if (!(j % 4)) b(ink, x - 9, y + j - 4);
      }
    }
  }
});
makeIcon('computer', (b, l, p) => {
  p(ink, 1, 22, 10, 17, 30, 17, 30, 26, 22, 31, 1, 31);
  b(ink, 1, 22, 21, 9);
  b(white, 2, 23, 20, 7);
  b(light, 3, 24, 18, 6);
  p(gray, 22, 23, 29, 19, 29, 26, 22, 30);
  b(ink, 12, 25, 8);
  b(white, 12, 26, 8);
  b('#16855e', 4, 26, 2, 2);
  b('#0f0', 4, 26);
  b(ink, 8, 18, 12, 5);
  b(gray, 9, 19, 10, 3);
  p(ink, 3, 5, 10, 1, 28, 1, 28, 17, 22, 21, 3, 21);
  p(white, 4, 5, 10, 2, 27, 2, 21, 6);
  p(gray, 21, 6, 27, 2, 27, 17, 21, 20);
  b(ink, 3, 5, 19, 16);
  b(white, 4, 6, 17, 14);
  b(light, 5, 7, 16, 13);
  b(gray, 6, 8, 13, 10);
  b(ink, 7, 9, 12, 9);
  b('#06519c', 8, 9, 10, 8);
  p('#00aebf', 8, 9, 18, 9, 18, 12, 12, 17, 8, 17);
  p('#6effff', 8, 9, 15, 9, 8, 15);
  b(white, 8, 9, 3);
  for (let i = 0; i < 3; i++) l(ink, 23, 8 + i * 2, 25, 7 + i * 2);
  b('#2a9466', 18, 19, 2);
});
makeIcon('docs', (b, l, p) => {
  b(ink, 2, 7, 27, 20);
  b(ink, 4, 5, 10, 3);
  b('#ffdd58', 3, 8, 25, 18);
  b('#ffe978', 5, 6, 8, 3);
  b(white, 4, 9, 23);
  b('#c5912b', 4, 10, 23, 10);
  b(ink, 6, 4, 18, 15);
  b(white, 7, 5, 16, 13);
  for (let i = 0; i < 4; i++) b('#91acd3', 9, 7 + i * 2, 12);
  for (let i = 0; i < 15; i++) {
    const x = 5 - Math.floor(i / 3);
    b(ink, x, 12 + i, 27);
    if (i && i < 14) b(i === 1 ? '#fffcd4' : '#ffdb53', x + 1, 12 + i, 25);
    if (i > 1 && i < 14) {
      b('#ffffa1', x + 1, i + 12);
      b('#d88e1c', x + 25, i + 12);
    }
  }
  b('#edab26', 3, 25, 23);
});
makeIcon('note', (b, l) => {
  for (let y = 0; y < 25; y++) {
    const x = 8 - Math.floor(y / 4);
    b(ink, x, y + 4, 22);
    b(ink, x + 1, y + 5, 22);
    if (y && y < 24) b(y < 5 ? '#58ceeb' : white, x + 1, y + 4, 20);
    if (y > 4 && y < 24) {
      b('#b0ebff', x + 19, y + 4, 2);
      b('#ffb1b1', x + 5, y + 4);
    }
    if (y > 5 && y < 23 && y % 3 === 1) b('#6493c8', x + 2, y + 4, 17);
    if (y > 1) b('#287ca9', x + 21, y + 4);
  }
  for (let x = 10; x < 29; x += 4) {
    b(ink, x, 2, 2, 5);
    b(white, x, 3, 1, 3);
    b(ink, x - 1, 6, 2);
  }
});
makeIcon('paint', (b, l, p) => {
  const oval = (x, y, rx, ry, c) => {
    for (let j = -ry; j <= ry; j++) {
      const w = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry)));
      b(c, x - w, y + j, 2 * w + 1);
    }
  };
  oval(13, 18, 13, 11, ink);
  oval(13, 17, 13, 11, ink);
  oval(13, 18, 12, 10, '#b86b25');
  oval(13, 17, 12, 10, '#ffce77');
  oval(13, 16, 11, 9, '#ffdf96');
  oval(18, 21, 3, 2, ink);
  b('#ad601e', 17, 20, 3);
  for (const [x, y, c] of [
    [6, 14, '#ff2424'],
    [11, 10, '#f90'],
    [5, 20, '#169544'],
    [10, 24, '#1374ed'],
    [17, 11, '#884bee'],
  ]) {
    oval(x, y, 2, 2, ink);
    b(c, x - 1, y - 1, 3, 3);
    b(white, x - 1, y - 1);
  }
  for (let i = -2; i <= 2; i++) l(ink, 13 + i, 19, 29, 1 + Math.abs(i));
  l('#f55', 15, 17, 28, 3);
  l('#ae2310', 16, 17, 27, 5);
  for (let i = -2; i <= 2; i++) l(ink, 12 + i, 19, 17 + i, 13);
  l(white, 12, 18, 16, 14);
  l(gray, 13, 18, 17, 14);
  p(ink, 7, 23, 10, 17, 13, 16, 16, 19, 14, 22);
  b('#224499', 10, 20, 3);
  b('#65d4ff', 11, 19);
});
makeIcon('help', (b) => {
  b(ink, 4, 3, 24, 27);
  b(white, 5, 4, 22, 25);
  b(gray, 6, 28, 21);
  b('#000080', 5, 4, 21, 22);
  b('#1555b5', 7, 5, 18, 20);
  b('#71baff', 7, 5, 1, 20);
  const mark = [' ### ', '#   #', '    #', '   # ', '  #  ', '     ', '  #  '];
  mark.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === '#') b(white, 12 + x * 2, 8 + y * 2, 2, 2);
    });
  });
});
makeIcon('about', (b) => {
  // Beveled ID badge with a metal clip and a small portrait.
  b(ink, 1, 6, 30, 22);
  b(white, 2, 7, 28, 20);
  b(gray, 3, 26, 27);
  b(gray, 29, 8, 1, 18);
  b('#000080', 3, 8, 26, 4);
  b('#0088cf', 17, 8, 12, 4);
  b(ink, 12, 2, 8, 8);
  b(light, 13, 3, 6, 6);
  b(white, 13, 3, 5);
  b(gray, 18, 4, 1, 5);
  b(ink, 14, 5, 4, 2);
  b('#bde7ff', 4, 13, 11, 12);
  b(ink, 7, 14, 5, 6);
  b(ink, 6, 15, 7, 3);
  b('#e59253', 7, 16, 5, 3);
  b('#ffce94', 7, 16, 4, 2);
  b('#ffce94', 8, 18, 3, 2);
  b(ink, 6, 20, 7, 5);
  b(ink, 5, 21, 9, 4);
  b('#1744ae', 6, 21, 7, 4);
  b(white, 8, 21, 3);
  b(white, 9, 22, 1, 2);
  b('#000080', 17, 14, 10, 2);
  b(gray, 17, 18, 9);
  b(gray, 17, 20, 10);
  b(gray, 17, 22, 6);
});
function drawBin(b, count) {
  const rim = count ? 5 : 0;
  for (let j = rim; j < 25; j++) {
    const x = 3 + Math.floor(j / 5);
    b(ink, x, j + 5, 32 - 2 * x);
    if (j < 24) {
      b('#e7f4f7', x + 1, j + 5, 30 - 2 * x);
      b('#91a3aa', 29 - x, j + 5, 2);
      b(white, x + 2, j + 5, 2);
    }
  }
  b(ink, 6, 3 + rim, 20, 7);
  b(ink, 2, 5 + rim, 28, 4);
  b(white, 4, 5 + rim, 24, 4);
  b('#778890', 6, 4 + rim, 20, 4);
  b(ink, 8, 5 + rim, 16, 2);
  if (count) {
    // Crumpled balls of paper, clipped by the front lip of the bin.
    const paper = [
      '   ## ###  ',
      '  #ww#wgw# ',
      ' #wwwgwww# ',
      '#wggwwwwgw#',
      '#wwwggwgsw#',
      ' #wgwsgwww#',
      '#wsgwwggg# ',
      ' #gwwwgss# ',
      '  #ggss##  ',
      '   ####    ',
    ];
    const colors = { '#': ink, w: white, g: '#c9d5df', s: '#8291a6' };
    const balls = count === 1 ? [[10, 4, false]] : [[5, 4, true], [16, 4, false]];
    if (count === 3) balls.unshift([10, 0, false]);
    for (const [x, y, mirror] of balls) {
      for (let j = 0; j < paper.length && y + j < 12; j++) {
        [...paper[j]].forEach((c, i) => {
          if (colors[c]) b(colors[c], x + (mirror ? 10 - i : i), y + j);
        });
      }
    }
  }
  const rows = [
    '    ###   #',
    '   ##  ### ',
    '  ##   ### ',
    '       ### ',
    ' ##       #',
    '####     ##',
    ' #   #   ##',
    ' ##  ######',
    '  ## #     ',
  ];
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === '#') b('#008050', 10 + x, (count ? 16 : 13) + y);
    }),
  );
  b(gray, 9, 28, 14);
}
for (let count = 0; count <= 3; count++) makeIcon('bin' + count, (b) => drawBin(b, count));
icons.bin = icons.bin0;
makeIcon('display', (b, l) => {
  b(ink, 8, 26, 16, 3);
  b(gray, 9, 26, 14, 2);
  b(ink, 11, 22, 10, 5);
  b(light, 12, 23, 8, 3);
  b(ink, 1, 3, 30, 21);
  b(white, 2, 4, 28, 19);
  b(light, 3, 5, 27, 18);
  b(gray, 4, 6, 24, 15);
  b('#183090', 5, 7, 22, 13);
  b('#ffc930', 9, 9, 5, 5);
  b('#ff8b2a', 5, 16, 22, 4);
  for (let i = 0; i < 6; i++) l('#159349', 13 + i, 19, 21, 13 + i);
});

function driveIcon(b, l, p, reading) {
  p(ink, 1, 15, 9, 8, 31, 8, 31, 20, 23, 27, 1, 27);
  p('#e1e0db', 2, 16, 10, 9, 29, 9, 22, 16);
  p(gray, 22, 16, 30, 10, 30, 20, 22, 26);
  b(ink, 1, 15, 22, 12);
  b(white, 2, 16, 20, 10);
  b('#c3c3c3', 3, 17, 19, 9);
  b(gray, 4, 18, 16, 3);
  b(ink, 5, 19, 15, 2);
  b(white, 4, 21, 16);
  b(ink, 14, 23, 6, 2);
  b(white, 14, 23, 5);
  b(ink, 4, 23, 4, 2);
  b(reading ? '#6bff00' : '#118440', 5, 23, 3, reading ? 2 : 1);
  if (reading) b('#d0ff80', 4, 23);
  for (let i = 0; i < 3; i++) l(ink, 25, 17 + i * 2, 28, 14 + i * 2);
}
makeIcon('drive', (b, l, p) => driveIcon(b, l, p, false));
makeIcon('reading', (b, l, p) => driveIcon(b, l, p, true));
makeIcon('nodisk', (b, l, p) => {
  b(ink, 2, 2, 24, 26);
  b(ink, 26, 4, 2, 24);
  b('#374d99', 3, 3, 22, 24);
  b('#233870', 25, 5, 2, 22);
  b(ink, 6, 3, 16, 10);
  b(light, 7, 3, 14, 9);
  b(white, 8, 3, 2, 9);
  b(ink, 16, 4, 3, 7);
  b(white, 6, 15, 18, 12);
  b('#71bbdb', 6, 15, 18, 3);
  for (let i = 0; i < 3; i++) b(gray, 8, 20 + i * 2, 14);
  for (let y = -8; y <= 8; y++) {
    const w = Math.round(Math.sqrt(64 - y * y));
    b(ink, 23 - w, 23 + y, 2 * w + 1);
    if (w > 1) b(y < -5 ? '#ff755e' : '#d3160b', 24 - w, 23 + y, 2 * w - 1);
  }
  for (let i = -1; i <= 1; i++) {
    l(white, 20 + i, 20, 26 + i, 26);
    l(white, 20 + i, 26, 26 + i, 20);
  }
});

makeIcon('verdun', (b, l, p) => {
  // A buck-toothed recruit in an oversized olive helmet.
  const fur = '#8d6553',
    shade = '#503837',
    olive = '#5a7335';
  p(ink, 4, 13, 26, 11, 28, 20, 22, 28, 15, 31, 6, 26, 4, 19, 1, 18, 1, 14);
  p(fur, 5, 13, 25, 13, 26, 20, 21, 26, 15, 29, 7, 25, 5, 19, 2, 17, 2, 14);
  p(shade, 24, 15, 27, 15, 24, 22, 21, 26, 15, 29, 14, 25, 21, 20);
  b('#e8907f', 3, 15, 3, 3);
  b(ink, 24, 12, 6, 7);
  b(fur, 24, 13, 5, 5);
  b('#ef9a85', 25, 14, 3, 3);
  b('#f6d6ad', 8, 21, 10, 4);
  b(ink, 8, 17, 3, 4);
  b(ink, 16, 17, 3, 4);
  b(white, 8, 18);
  b(white, 16, 18);
  b(ink, 10, 22, 5, 2);
  b('#f0948a', 10, 21, 5, 2);
  b(ink, 10, 24, 7, 4);
  b(white, 11, 24, 2, 3);
  b(white, 14, 24, 2, 3);
  l(ink, 1, 22, 7, 23);
  l(ink, 19, 23, 26, 21);
  l(ink, 2, 26, 7, 24);
  l(ink, 19, 24, 25, 25);
  p(ink, 1, 16, 1, 13, 4, 12, 5, 7, 10, 3, 14, 2, 20, 2, 25, 5, 28, 11, 31, 13, 30, 16, 19, 18);
  p(olive, 5, 13, 6, 8, 10, 5, 15, 3, 20, 3, 24, 6, 27, 13);
  p('#94a94c', 6, 12, 7, 8, 12, 5, 17, 4, 13, 7, 12, 12);
  l('#e1e99b', 8, 8, 13, 5);
  b('#2d4026', 5, 11, 22, 3);
  b(olive, 2, 14, 28, 2);
  b('#bcd175', 3, 14, 15);
  p('#ffedb9', 16, 4, 17, 7, 20, 7, 18, 9, 19, 12, 16, 10, 13, 12, 14, 9, 12, 7, 15, 7);
});

makeIcon('waterwolf', (b, l, p) => {
  // A silver wolf against the deep blue curl of a wave.
  for (let y = 2; y <= 30; y++) {
    const r = Math.round(Math.sqrt(210 - (y - 16) ** 2));
    b('#092d61', 16 - r, y, r * 2 + 1);
    if (r > 4) b(y < 13 ? '#3abfe5' : '#206dc1', 18 - r, y, 2 * r - 3);
  }
  p(ink, 3, 14, 4, 1, 13, 8, 20, 8, 28, 1, 29, 15, 25, 22, 16, 28, 8, 22);
  p('#d9f4ff', 5, 15, 5, 4, 13, 10, 20, 10, 27, 4, 27, 15, 23, 20, 16, 26, 9, 20);
  p('#427ba5', 7, 8, 15, 13, 18, 13, 25, 8, 23, 14, 19, 17, 16, 22, 12, 17, 8, 14);
  p(ink, 8, 14, 14, 16, 14, 19, 10, 18);
  p(ink, 24, 14, 18, 16, 18, 19, 22, 18);
  b(white, 11, 16, 2);
  b(white, 19, 16, 2);
  b(ink, 14, 21, 5, 2);
  b(ink, 15, 23, 3);
  p('#6ae7ff', 1, 16, 8, 24, 16, 27, 23, 24, 28, 19, 31, 13, 29, 24, 24, 29, 14, 31, 6, 27);
  l(white, 2, 18, 9, 25);
  l(white, 19, 27, 26, 23);
});
makeIcon('tide', (b, l, p) => {
  // A heart behind the ace of spades.
  const red = '#c51429';
  p(ink, 1, 6, 17, 1, 24, 22, 8, 28);
  p(white, 2, 7, 16, 2, 23, 21, 9, 27);
  const heart = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
  for (let y = 0; y < heart.length; y++) {
    const offset = Math.floor(y / 3);
    for (let x = 0; x < 7; x++) if (heart[y][x] === '1') b(red, 4 + x + offset, 9 + y - Math.floor(x / 3));
  }
  b(ink, 12, 6, 17, 24);
  b(ink, 11, 7, 19, 22);
  b(white, 12, 7, 17, 22);
  b('#c6c5ce', 28, 8, 1, 21);
  b('#c6c5ce', 13, 28, 15);
  for (const [x, y, d] of [[13, 9, 1], [27, 26, -1]]) {
    for (let i = 1; i <= 4; i++) {
      b(ink, x, y + i * d);
      b(ink, x + 2 * d, y + i * d);
    }
    b(ink, x + d, y);
    b(ink, x + d, y + 3 * d);
  }
  for (let i = 0; i < 5; i++) b(ink, 20 - i, 13 + i, 1 + i * 2, 2);
  b(ink, 17, 19, 3);
  b(ink, 21, 19, 3);
  b(ink, 20, 19, 1, 3);
  b(ink, 18, 22, 5);
});
makeIcon('doom', (b, l, p) => {
  // A half-unwrapped chocolate bar with a gold foil label.
  b(ink, 3, 1, 26, 29);
  for (let x = 4; x <= 20; x += 8) {
    for (let y = 2; y < 14; y += 7) {
      b('#4c2016', x, y, 8, 7);
      b('#b26136', x, y, 7, 6);
      b('#793520', x + 1, y + 1, 6, 5);
      l('#e6a25e', x, y, x + 5, y);
    }
  }
  p('#e4e5f8', 2, 8, 11, 12, 16, 10, 23, 12, 30, 7, 30, 18, 2, 18);
  b(ink, 1, 13, 30, 17);
  b('#97181c', 2, 14, 28, 15);
  b('#45162b', 2, 16, 28, 11);
  const gold = ['#fff9ac', '#ffdb53', '#ffae2b', '#ff901d', '#ed6b13', '#bd421c', '#8d2922'];
  const glyphs = [
    [30, 17, 17, 17, 17, 17, 30],
    [14, 17, 17, 17, 17, 17, 14],
    [17, 27, 21, 21, 17, 17, 17],
  ];
  [0, 1, 1, 2].forEach((letter, i) => {
    glyphs[letter].forEach((row, y) => {
      for (let x = 0; x < 5; x++) {
        if (!(row & (16 >> x))) continue;
        const left = 4 + 6 * i + x;
        b(ink, left + 1, y + 19, 1, 2);
        b(gold[y], left, y + 18);
      }
    });
  });
});
