'use strict';

// Verdun: All out war. Positions and distances use the same cells as 3D Maze.
function verdunBattle(sound, record = () => {}) {
  const grid = mazeMap(mazeDirections);
  // Open up a crossroads for the first encounter and add escape routes.
  for (let i = 10; i <= 16; i++) grid[13][i] = grid[i][13] = 0;
  for (let y = 2; y < 25; y++)
    for (let x = 2; x < 25; x++) {
      if ((x + y) % 2 && Math.random() < 0.27) grid[y][x] = 0;
    }
  const player = { x: 13.5, y: 13.5, angle: 0, hp: 100 };
  const game = {
    grid,
    player,
    rats: [],
    shots: [],
    effects: [],
    fallen: [],
    score: 0,
    lastKill: -Infinity,
    blood: false,
    wave: 0,
    kills: 0,
    time: 0,
    hurt: 0,
    recoil: 0,
    result: '',
    banner: 0,
  };
  const distance = (a, b = player) => Math.hypot(a.x - b.x, a.y - b.y);
  const solid = (x, y) => grid[Math.floor(y)][Math.floor(x)];
  function clear(a, b, radius = 0) {
    const steps = Math.ceil(distance(a, b) * 10);
    for (let i = 1; i < steps; i++) {
      const x = a.x + ((b.x - a.x) * i) / steps,
        y = a.y + ((b.y - a.y) * i) / steps;
      if (
        solid(x - radius, y - radius) ||
        solid(x + radius, y + radius) ||
        solid(x + radius, y - radius) ||
        solid(x - radius, y + radius)
      )
        return false;
    }
    return true;
  }
  // One breadth-first search serves all the rats. Refresh on changing cells.
  const paths = grid.map((row) => row.map(() => null));
  let cells = [];
  function route() {
    const x = Math.floor(player.x),
      y = Math.floor(player.y);
    if (paths[y][x]?.steps === 0) return;
    cells = [{ x: x + 0.5, y: y + 0.5, steps: 0 }];
    for (const row of paths) row.fill(null);
    paths[y][x] = cells[0];
    for (const cell of cells) {
      for (const [dx, dy] of mazeDirections) {
        const i = Math.floor(cell.x) + dx,
          j = Math.floor(cell.y) + dy;
        if (grid[j][i] || paths[j][i]) continue;
        const next = { x: i + 0.5, y: j + 0.5, steps: cell.steps + 1, next: cell };
        paths[j][i] = next;
        cells.push(next);
      }
    }
  }
  function deploy() {
    game.wave++;
    game.banner = 1.65;
    const spots = cells.filter((p) => p.steps >= 3 && p.steps <= 7);
    for (let i = 0; i < game.wave + 2; i++) {
      const { x, y } =
        game.wave === 1 && i === 0
          ? { x: 15.65, y: 13.5 }
          : (spots.splice(Math.floor(Math.random() * spots.length), 1)[0] ?? cells[8 + i]);
      game.rats.push({ x, y, ranged: i % 2 === 1, attack: 0, rise: 0, cooldown: 0, stride: i });
    }
    sound(380, 760, 0.24);
  }
  route();
  deploy();
  function hit(damage) {
    if (game.hurt > 0) return;
    game.hurt = 0.5;
    player.hp = Math.max(0, player.hp - damage);
    sound(160, 38, 0.28);
    if (!player.hp) game.result = 'defeat';
  }
  function advance(rat, dt) {
    const dx = player.x - rat.x,
      dy = player.y - rat.y,
      d = distance(rat);
    rat.cooldown = Math.max(0, rat.cooldown - dt);
    const range = rat.ranged ? 3.6 : 0.95;
    if (!rat.attack && !rat.cooldown && d < range && clear(rat, player)) {
      rat.attack = 0.001;
      sound(rat.ranged ? 580 : 790, 1150, 0.12);
    }
    if (rat.attack) {
      const before = rat.attack;
      rat.attack += dt;
      rat.rise = Math.max(0, Math.min(1, rat.attack * 3.5, (1.32 - rat.attack) * 4));
      if (before < 0.87 && rat.attack >= 0.87) {
        if (rat.ranged) {
          const speed = 2.6 / Math.max(d, 0.01);
          game.shots.push({ x: rat.x, y: rat.y, vx: dx * speed, vy: dy * speed, life: 3 });
          sound(520, 110, 0.19, 'enemy-shot');
        } else if (d < 1.18 && clear(rat, player)) hit(20);
      }
      if (rat.attack >= 1.32) {
        rat.attack = 0;
        rat.cooldown = rat.ranged ? 1.5 : 0.85;
      }
      return;
    }
    if (d < (rat.ranged ? 2 : 0.75) && clear(rat, player)) return;
    const cell = paths[Math.floor(rat.y)][Math.floor(rat.x)];
    let target = player;
    if (cell.next && !clear(rat, player, 0.1)) target = clear(rat, cell.next, 0.1) ? cell.next : cell;
    const step = Math.min(1, (dt * (0.72 + game.wave * 0.17)) / Math.max(0.001, distance(rat, target)));
    rat.x += (target.x - rat.x) * step;
    rat.y += (target.y - rat.y) * step;
    rat.stride += dt * 15;
  }
  function tumble(body, dt) {
    if (body.still) {
      body.still += dt;
      return body.still < 1.55;
    }
    const x = body.x + body.vx * dt,
      y = body.y + body.vy * dt;
    if (solid(x, body.y)) body.vx *= -0.35;
    else body.x = x;
    if (solid(body.x, y)) body.vy *= -0.35;
    else body.y = y;
    body.vz -= 4.6 * dt;
    body.height += body.vz * dt;
    body.roll = Math.min(body.end, body.roll + dt * 6.5);
    if (body.height <= 0) {
      body.height = 0;
      body.vz *= -0.27;
      body.vx *= 0.42;
      body.vy *= 0.42;
      if (body.vz < 0.22 && body.roll === body.end) body.still = 0.001;
    }
    return true;
  }
  game.update = (dt, keys) => {
    game.time += dt;
    for (const prop of ['hurt', 'recoil', 'banner']) game[prop] = Math.max(0, game[prop] - dt);
    const down = (...codes) => Number(codes.some((code) => keys.has(code)));
    player.angle += dt * 2.3 * (down('ArrowRight', 'KeyE') - down('ArrowLeft', 'KeyQ'));
    const dx = Math.cos(player.angle),
      dy = Math.sin(player.angle);
    const f = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'),
      s = down('KeyD') - down('KeyA');
    const speed = (dt * 2.1) / Math.max(1, Math.hypot(f, s));
    const x = player.x + (dx * f - dy * s) * speed,
      y = player.y + (dy * f + dx * s) * speed;
    function open(x, y) {
      if (game.rats.some((rat) => Math.hypot(rat.x - x, rat.y - y) < 0.62)) return false;
      return [-0.17, 0.17].every((i) => [-0.17, 0.17].every((j) => !solid(x + i, y + j)));
    }
    if (open(x, player.y)) player.x = x;
    if (open(player.x, y)) player.y = y;
    route();
    for (const rat of game.rats) advance(rat, dt);
    game.shots = game.shots.filter((shot) => {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.life -= dt;
      if (shot.life <= 0 || solid(shot.x, shot.y)) return false;
      if (distance(shot) > 0.19) return true;
      hit(15);
      return false;
    });
    game.fallen = game.fallen.filter((body) => tumble(body, dt));
    game.effects = game.effects.filter((fx) => (fx.life -= dt) > 0);
    if (!game.result && !game.rats.length && !game.effects.length) {
      if (game.wave === 3) {
        if (!game.fallen.length) game.result = 'victory';
      } else {
        game.shots.length = 0;
        player.hp = Math.min(100, player.hp + 20);
        deploy();
      }
    }
  };
  // Click a projected target directly, or use horizontal auto-aim with Space.
  game.fire = (screenX = 320, screenY) => {
    if (game.recoil || game.result) return;
    if (Math.hypot(screenX - 320, screenY - 200) < 15) screenY = undefined;
    game.recoil = 0.26;
    sound(340, 68, 0.15, 'player-shot');
    const rat = game.rats
      .filter((r) => {
        const p = r.projection;
        if (!p || Math.abs(p.x - screenX) > Math.max(13, p.size * 0.26)) return false;
        if (
          screenY !== undefined &&
          (screenY < p.ground - p.size * (0.52 + 0.57 * r.rise) - 7 || screenY > p.ground + 7)
        )
          return false;
        return clear(player, r);
      })
      .sort((a, b) => distance(a) - distance(b))[0];
    if (!rat) return;
    game.kills++;
    game.score += game.time - game.lastKill < 2 ? 150 : 100;
    game.lastKill = game.time;
    record(game.score);
    const launch = Math.random() < 0.32;
    const speed = (launch ? 2.6 : 0.48) / distance(rat);
    game.fallen.push({
      x: rat.x,
      y: rat.y,
      height: 0.04,
      roll: 0,
      end: Math.random() < 0.5 ? Math.PI : Math.PI / 2,
      vx: (rat.x - player.x) * speed,
      vy: (rat.y - player.y) * speed,
      vz: launch ? 1.85 : 1.12,
      still: 0,
    });
    game.effects.push({ x: rat.x, y: rat.y, life: 0.52, text: ['POW!', 'SPLAT!', 'BONK!'][game.kills % 3] });
    game.rats.splice(game.rats.indexOf(rat), 1);
    sound(820, 1500, 0.14, 'scream');
  };
  return game;
}

function verdunView(canvas, game, best = () => 0) {
  const w = (canvas.width = 640),
    h = (canvas.height = 400);
  const output = canvas.getContext('2d');
  const { grid, player } = game;
  const { scene, ctx, render, focal, clipSprite } = mazeRenderer(w, h, grid);
  const gold = '#ffd453',
    cream = '#fff2c4',
    ink = '#161711',
    red = '#d53d2c';
  function box(x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }
  function label(text, x, y, size, color = cream, align = 'left', font = 'monospace') {
    ctx.font = '900 ' + size + 'px ' + font;
    ctx.textAlign = align;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size * 0.08);
    ctx.strokeStyle = ink;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  function disc(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function burst(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12,
        d = i % 2 ? r * 0.53 : r;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.fill();
  }
  function recruit(x, ground, size, rat) {
    ctx.save();
    ctx.translate(x, ground);
    ctx.scale(size / 128, size / 128);
    ctx.fillStyle = '#27150677';
    ctx.beginPath();
    ctx.ellipse(0, 0, 37, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = Math.sin(rat.stride);
    ctx.translate(0, -Math.abs(bob) * 3);
    const rise = rat.rise;
    ratSprite(ctx, 0, 0, 128, -0.064 + 0.018 * bob, rise, bob);
    if (rise > 0.4) {
      ctx.translate(4, -15 - 42 * rise);
      if (rat.ranged) {
        // Toy cork gun with a red plunger and brass bell.
        box(0, -7, 32, 16, ink);
        box(0, -5, 29, 10, '#5a6e36');
        box(5, -3, 19, 3, '#acb957');
        disc(29, 0, 13, ink);
        disc(29, 0, 11, gold);
        disc(29, 0, 8, ink);
        disc(30, -1, 5, red);
        disc(32, -3, 2, cream);
        disc(7, 6, 6, '#eca088');
        if (rat.attack > 0.86 && rat.attack < 1) burst(30, 0, 21, gold);
      } else {
        const punch = rat.attack > 0.76 && rat.attack < 1.02;
        for (const side of [-1, 1]) {
          const cx = side * (punch ? 14 : 21),
            radius = punch ? 17 : 11;
          disc(cx, 0, radius + 2, ink);
          disc(cx, 0, radius, red);
          disc(cx - 3, -4, radius * 0.4, '#ff8771');
          disc(cx - side * 8, 5, radius * 0.44, '#b72d1e');
        }
      }
    }
    ctx.restore();
    if (rat.attack > 0 && rat.attack < 0.86)
      label('!', x, Math.max(53, ground - size * (0.6 + 0.52 * rise)), 26, gold, 'center');
  }
  function project(item, dx, dy) {
    const a = item.x - player.x,
      b = item.y - player.y,
      d = a * dx + b * dy;
    if (d < 0.07) return null;
    const scale = focal / d,
      x = w / 2 + (b * dx - a * dy) * scale;
    if (x < -0.55 * scale || x > w + 0.55 * scale) return null;
    return { x, d, size: 0.77 * scale, ground: Math.min(h + 8, h / 2 + 0.48 * scale) };
  }
  function actors(dx, dy) {
    // Draw far to near, clipping at the visible wall depth of every column.
    const items = [...game.fallen, ...game.rats, ...game.shots, ...game.effects];
    for (const item of items) item.projection = project(item, dx, dy);
    const visible = items.filter((item) => item.projection).sort((a, b) => b.projection.d - a.projection.d);
    for (const item of visible) {
      const { x, ground, d, size } = item.projection;
      ctx.save();
      clipSprite(x, size, d, w, h);
      if (item.roll !== undefined) {
        ctx.globalAlpha = Math.min(1, (1.55 - item.still) / 0.95);
        ctx.beginPath();
        ctx.ellipse(x, ground, size * 0.31, size * 0.05, 0, 0, 2 * Math.PI);
        ctx.fillStyle = game.blood && item.still ? '#891609' : '#32180959';
        ctx.fill();
        ratSprite(ctx, x, ground - size * item.height, size, -0.135, 0, 0, item.roll);
      } else if (item.text) {
        if (game.blood) {
          const t = (0.52 - item.life) / 0.52;
          for (let i = 0; i < 15; i++) {
            const a = i * 2.4;
            disc(
              x + Math.sin(a) * size * t * 0.4,
              ground + size * (0.5 * t * t - 0.42 - t * (0.25 + 0.26 * Math.cos(a))),
              size * 0.019,
              '#aa100a',
            );
          }
        }
      } else if (item.vx !== undefined) {
        disc(x, h / 2, size * 0.065, ink);
        disc(x, h / 2, size * 0.057, red);
        disc(x, h / 2, size * 0.033, gold);
      } else recruit(x, ground, size, item);
      ctx.restore();
      // Draw the caption after removing the wall clip, before nearer sprites.
      if (item.text) {
        const y = ground - size * 0.4 - 110 * (0.52 - item.life);
        burst(x, y, 45, gold);
        label(item.text, x, y + 7, 22, cream, 'center', 'sans-serif');
      }
    }
  }
  function radar(dx, dy) {
    ctx.save();
    ctx.translate(580, 59);
    disc(0, 0, 50, ink);
    disc(0, 0, 48, '#aeb179');
    disc(0, 0, 46, '#20291d');
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.clip();
    ctx.save();
    ctx.rotate(-player.angle - Math.PI / 2);
    for (let j = 0; j < grid.length; j++)
      for (let i = 0; i < grid.length; i++) {
        if (!grid[j][i]) box((i - player.x) * 10, (j - player.y) * 10, 10.5, 10.5, '#647043');
      }
    ctx.restore();
    ctx.save();
    for (const rat of game.rats) {
      const x = rat.x - player.x,
        y = rat.y - player.y;
      const k = Math.min(10, 41 / Math.hypot(x, y));
      const a = k * (y * dx - x * dy),
        b = -k * (x * dx + y * dy);
      ctx.globalAlpha = k < 10 ? 0.5 : 1;
      disc(a, b, 4, ink);
      disc(a, b, 3, rat.attack ? gold : '#ff6350');
    }
    ctx.restore();
    ctx.fillStyle = cream;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(-5, 5);
    ctx.fill();
    ctx.restore();
  }
  function hud(dx, dy) {
    // First-person cheese launcher.
    ctx.save();
    ctx.translate(410 + Math.sin(game.time * 3) * 3, 307 + game.recoil * 65);
    ctx.rotate(-0.26);
    if (game.recoil > 0.16) {
      burst(0, 0, 63, '#ff9325');
      burst(0, 0, 40, '#fff4a0');
    }
    box(-24, 0, 49, 52, ink);
    box(-20, 4, 41, 49, '#84877c');
    box(-14, 4, 8, 49, '#c0c4ad');
    for (let i = 0; i < 3; i++) box(-19, 9 + i * 8, 38, 4, '#35392f');
    box(-38, 34, 76, 100, ink);
    box(-33, 38, 66, 96, '#cc7a18');
    box(-29, 38, 50, 96, gold);
    for (const [x, y, r] of [
      [-16, 48, 6],
      [16, 61, 8],
      [-2, 75, 9],
      [-22, 91, 5],
    ])
      disc(x, y, r, '#cd7b20');
    box(-11, 24, 22, 16, ink);
    box(-5, 28, 10, 6, '#f25937');
    box(31, 74, 28, 55, ink);
    box(36, 79, 19, 49, '#697a35');
    ctx.restore();
    if (game.hurt) {
      const gradient = ctx.createRadialGradient(320, 200, 90, 320, 200, 345);
      gradient.addColorStop(0, '#ff000000');
      gradient.addColorStop(1, 'rgba(255,30,0,' + game.hurt * 1.7 + ')');
      box(0, 0, w, h, gradient);
    }
    radar(dx, dy);
    box(12, 12, 176, 50, '#11170fde');
    label('WAVE ' + game.wave + '/3', 21, 33, 17, gold);
    label('RATS ' + game.rats.length, 111, 33, 16);
    box(22, 41, 155, 11, '#502820');
    box(22, 41, 1.55 * player.hp, 11, player.hp > 30 ? '#b7d654' : '#ef4732');
    label('+ ' + player.hp, 17, 381, 25);
    label(game.score + ' PTS', 620, 381, 20, gold, 'right');
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(320, 200);
      ctx.rotate((i * Math.PI) / 2);
      box(-2, 4, 4, 10, ink);
      box(-1, 5, 2, 8, cream);
      ctx.restore();
    }
    if (game.banner > 0)
      label(
        ['', 'HOLD THE CHEESE!', 'THEY BROUGHT FRIENDS', 'LAST STAND'][game.wave],
        350,
        42,
        19,
        gold,
        'center',
      );
  }
  function title(mode) {
    const shade = ctx.createLinearGradient(0, 0, 640, 120);
    shade.addColorStop(0, '#10150bfa');
    shade.addColorStop(0.55, '#1b2314d9');
    shade.addColorStop(1, '#171d1177');
    box(0, 0, w, h, shade);
    recruit(503, 358, 290, { stride: 0.1, rise: 1, ranged: true, attack: 0 });
    ctx.save();
    ctx.translate(38, 54);
    ctx.rotate(-0.048);
    label('★   ★   ★', 8, 3, 21, gold);
    label('VERDUN', -3, 85, 77, cream, 'left', 'Arial Black, sans-serif');
    box(2, 98, 286, 45, '#ae271d');
    label('ALL OUT WAR', 16, 131, 31, cream, 'left', 'sans-serif');
    ctx.restore();
    const captions = {
      title: 'Defend the cheese in 3 waves.',
      options: 'Options',
      pause: 'Paused',
      victory: 'Victory! The cheese is safe.',
      defeat: 'You’ve been out-ratted!',
    };
    label('HIGH SCORE  ' + best(), 616, 32, 16, gold, 'right');
    label(captions[mode], 42, 235, 18, gold);
    if (mode === 'title') label('Shoot the rats before they strike.', 42, 261, 16);
    else if (mode !== 'options') label('Wave ' + game.wave + ' of 3    •    ' + game.score + ' PTS', 42, 261, 16);
    box(0, 365, w, 35, '#10120ff2');
    label('WASD move   ← → turn   Click or Space fire   Esc pause', 320, 388, 16, cream, 'center');
  }
  return (mode) => {
    const dx = Math.cos(player.angle),
      dy = Math.sin(player.angle);
    render(w, h, player.x, player.y, dx, dy);
    if (mode === 'play') {
      actors(dx, dy);
      hud(dx, dy);
    } else title(mode);
    output.drawImage(scene, 0, 0, w, h, 0, 0, w, h);
  };
}

// Cookies are unavailable when opening index.html from disk.
function verdunBest() {
  try {
    const score = document.cookie.match(/(?:^|; *)verdunBest=(\d+)/);
    if (score) return Number(score[1]);
  } catch {}
  return Number(read('verdunBest', 0)) || 0;
}

function verdun() {
  let high = verdunBest(),
    blood = false;
  function record(score) {
    if (score <= high) return;
    high = score;
    try {
      document.cookie = 'verdunBest=' + high + '; Max-Age=31536000; SameSite=Lax';
      if (document.cookie.split('; ').includes('verdunBest=' + high)) return;
    } catch {}
    store('verdunBest', high);
  }
  const width = Math.min(innerWidth, 840);
  const win = createWindow(
    'verdun',
    width,
    Math.round((width - 12) / 1.6) + (matchMedia('(pointer:coarse)').matches ? 85 : 78),
  );
  win.insertAdjacentHTML(
    'beforeend',
    `
    <div class="battlefield sunken">
      <div class="viewport">
        <canvas tabindex="0" aria-label="Verdun. WASD to move, left and right arrows to turn, click or Space to fire. Escape pauses."></canvas>
      </div>
    </div>
    <div class="controls"></div>`,
  );
  const canvas = $('canvas', win),
    controls = $('.controls', win);
  const keys = new Set();
  let game, draw, mode, last, animation;
  const events = new AbortController();
  let soundPack = new URLSearchParams(location.search).get('verdunAudio') === 'gbc'
    ? 'Cannon Fodder'
    : read('verdunSoundPack', 'Original');
  const clips = new Map();
  function silence() {
    for (const clip of clips.values()) clip.pause();
  }
  $('#sound').addEventListener('click', silence, { signal: events.signal });
  function sound(from, to, duration, effect) {
    if (!prefs.sound) return;
    if (effect && soundPack === 'Cannon Fodder') {
      if (effect === 'scream') effect += '-' + (1 + Math.floor(Math.random() * 8));
      if (!clips.has(effect)) clips.set(effect, new Audio('verdun-audio/' + effect + '.wav'));
      const clip = clips.get(effect);
      clip.volume = effect.startsWith('scream') ? 0.25 : 0.35;
      clip.currentTime = 0;
      clip.play().catch((error) => {
        if (mode === 'play' && win.isConnected && error.name !== 'AbortError') sound(from, to, duration);
      });
      return;
    }
    if (!window.AudioContext) return;
    const audio = (chime.audio ??= new AudioContext());
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(from, audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(to, audio.currentTime + duration);
    gain.gain.setValueAtTime(0.085, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + duration);
  }
  function reset() {
    game = verdunBattle((...args) => {
      if (mode) sound(...args);
    }, record);
    game.blood = blood;
    draw = verdunView(canvas, game, () => high);
  }
  function setMode(next) {
    cancelAnimationFrame(animation);
    mode = next;
    keys.clear();
    controls.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'));
    menuPanel.hidden = mode === 'play';
    menuPanel.classList.toggle('options', mode === 'options');
    packButton.hidden = mode !== 'options';
    packButton.textContent = 'Sound pack: ' + soundPack;
    canvas.parentElement.classList.toggle('cover', mode !== 'play');
    controls.hidden = mode !== 'play';
    if (mode === 'play') {
      canvas.focus();
      last = performance.now();
      animation = requestAnimationFrame(tick);
    } else {
      silence();
      deploy.textContent = {
        title: 'Play',
        options: 'Blood: ' + (blood ? 'On' : 'Off'),
        pause: 'Resume',
        victory: 'Play Again',
        defeat: 'Retry',
      }[mode];
      secondary.textContent = mode === 'title' ? 'Options' : mode === 'options' ? 'Back' : 'Main Menu';
      if (mode === 'options') deploy.setAttribute('aria-pressed', String(blood));
      else deploy.removeAttribute('aria-pressed');
    }
    draw(mode);
  }
  function start() {
    if (mode === 'play') return;
    if (mode === 'options') {
      blood = !blood;
      game.blood = blood;
      return setMode('options');
    }
    if (mode !== 'pause') reset();
    setMode('play');
  }
  function suspend() {
    if (mode === 'play') setMode('pause');
  }
  function tick(now) {
    if (activeWindow() !== win || win.hidden || !popup.hidden || !$('#saver').hidden || document.hidden)
      return suspend();
    game.update(Math.max(0, Math.min(0.05, (now - last) / 1000)), keys);
    last = now;
    if (game.result) return setMode(game.result);
    if (keys.has('Space')) game.fire();
    draw(mode);
    animation = requestAnimationFrame(tick);
  }
  const menuPanel = document.createElement('div');
  menuPanel.className = 'game-menu';
  canvas.parentElement.append(menuPanel);
  const deploy = button('', start, menuPanel, 'deploy');
  const packButton = button('', () => {
    soundPack = soundPack === 'Original' ? 'Cannon Fodder' : 'Original';
    store('verdunSoundPack', soundPack);
    setMode('options');
  }, menuPanel, 'sound-pack');
  const secondary = button('', () => setMode(mode === 'title' ? 'options' : 'title'), menuPanel, 'secondary');
  const bindings = [
    ['◀', 'ArrowLeft', 'Turn left'],
    ['A', 'KeyA', 'Strafe left'],
    ['↑', 'KeyW', 'Move forward'],
    ['↓', 'KeyS', 'Move backward'],
    ['D', 'KeyD', 'Strafe right'],
    ['▶', 'ArrowRight', 'Turn right'],
    ['Fire', 'Space', 'Fire'],
  ];
  for (const [label, code, hint] of bindings) {
    const el = button(label, null, controls, 'raised');
    el.title = el.ariaLabel = hint;
    el.onpointerdown = (e) => {
      if (mode !== 'play') return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('pressed');
      keys.add(code);
      if (code === 'Space') game.fire();
    };
    el.onlostpointercapture = () => {
      keys.delete(code);
      el.classList.remove('pressed');
    };
  }
  button('Pause', suspend, controls, 'raised');
  canvas.onpointerdown = (e) => {
    if (mode !== 'play' || e.button) return;
    canvas.focus();
    const rect = canvas.getBoundingClientRect();
    game.fire(((e.clientX - rect.left) * 640) / rect.width, ((e.clientY - rect.top) * 400) / rect.height);
  };
  const codes = ['ArrowUp', 'ArrowDown', 'KeyQ', 'KeyE', ...bindings.map((b) => b[1])];
  window.addEventListener(
    'keydown',
    (e) => {
      if (activeWindow() !== win || !popup.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      if (mode !== 'play') {
        if (e.code === 'Escape' && mode === 'options') return setMode('title');
        if (['ArrowDown', 'ArrowUp'].includes(e.code)) {
          e.preventDefault();
          const items = mode === 'options' ? [deploy, packButton, secondary] : [deploy, secondary];
          const current = items.indexOf(document.activeElement);
          const delta = e.code === 'ArrowDown' ? 1 : -1;
          items[current < 0 ? 0 : (current + delta + items.length) % items.length].focus();
          return;
        }
        if (!e.repeat && !e.target.closest('button') && (e.code === 'Enter' || e.code === 'Space')) {
          e.preventDefault();
          start();
        }
      } else if (e.code === 'Escape') suspend();
      else if (codes.includes(e.code)) {
        e.preventDefault();
        keys.add(e.code);
        if (e.code === 'Space' && !e.repeat) game.fire();
      }
    },
    { signal: events.signal },
  );
  window.addEventListener('keyup', (e) => keys.delete(e.code), { signal: events.signal });
  window.addEventListener('blur', suspend, { signal: events.signal });
  document.addEventListener('visibilitychange', suspend, { signal: events.signal });
  win.cleanup = () => {
    cancelAnimationFrame(animation);
    silence();
    events.abort();
  };
  reset();
  setMode('title');
}
