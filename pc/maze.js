'use strict';

function mazeTextures() {
  const brick = new Uint32Array(128 * 128),
    floor = brick.slice(),
    ceiling = brick.slice();
  const color = (r, g, b) => 0xff000000 | (b << 16) | (g << 8) | r;
  for (let i = 0; i < brick.length; i++) {
    const x = i % 128,
      y = i >> 7;
    const u = (x + 32 * (y >> 5)) % 64,
      v = y % 32;
    const noise = Math.random() - 0.5;
    // A wall spans four courses and about 1.25 bricks. Keep the mortar
    // narrow in world space and soften the corners of each brick.
    const edgeX = Math.min(u, 63 - u) * 1.6,
      edgeY = Math.min(v, 31 - v);
    const edge = Math.min(edgeX, edgeY) - Math.max(0, 6 - edgeX - edgeY) * 0.45;
    const grout = 226 + noise * 40;
    const red = 133 + noise * 37 + Math.sin(x * 0.35) * 8 + Math.cos(y * 0.73 + x * 0.18) * 7;
    brick[i] =
      edge < 2
        ? color(grout, grout - 6, grout)
        : edge < 3
          ? color(82, 17, 16)
          : color(red, 12 + noise * 20, 12 + noise * 22);
    const grain = 38 * noise + 7 * Math.sin(0.34 * x + 2 * Math.sin(0.18 * y));
    floor[i] = color(183 + grain, 120 + grain, 60 + grain);
    const tile = Math.min(x % 32, y % 32);
    const gray = tile === 0 ? 125 : tile === 1 ? 250 : 206 + noise * 89;
    ceiling[i] = color(gray, gray, gray);
  }
  return { floor, ceiling, brick };
}

// Carve connected passages, favoring a perpendicular exit at each junction.
function mazeMap(dirs, startX = 1, startY = 1, turnBias = 0.91) {
  const cells = Array.from({ length: 27 }, () => Array(27).fill(1));
  const stack = [[startX, startY, 0]];
  cells[startY][startX] = 0;
  while (stack.length) {
    const [x, y, axis] = stack.at(-1);
    const free = dirs.filter(([u, v]) => cells[y + v * 2]?.[x + u * 2]);
    if (!free.length) {
      stack.pop();
      continue;
    }
    const corners = free.filter(([u]) => Math.abs(u) !== axis);
    const choices = corners.length && Math.random() < turnBias ? corners : free;
    const [u, v] = choices[Math.floor(Math.random() * choices.length)];
    cells[y + v][x + u] = cells[y + 2 * v][x + 2 * u] = 0;
    stack.push([x + 2 * u, y + 2 * v, Math.abs(u)]);
  }
  return cells;
}

const mazeDirections = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
// Odd coordinates in the carved map are rooms. The entry between two
// rooms is a single shared wall plane, visible from either side.
function mazeWall(grid, x, y, dx, dy) {
  return grid[2 * y + 1 + dy]?.[2 * x + 1 + dx];
}

function mazeRenderer(width, height, grid, thinWalls = false) {
  const focal = Math.max(width * 0.445, height * 0.58);
  // Only render the extra corners during a barrel roll.
  const scene = document.createElement('canvas');
  const side = (scene.width = scene.height = Math.ceil(Math.hypot(width, height)) + 2);
  const ctx = scene.getContext('2d');
  const frame = ctx.createImageData(side, side);
  const pixels = new Uint32Array(frame.data.buffer);
  const depths = new Float32Array(side);
  const { brick, ceiling, floor } = mazeTextures();
  function shade(color, light) {
    return (
      0xff000000 |
      ((((color >> 16) & 255) * light) << 16) |
      ((((color >> 8) & 255) * light) << 8) |
      ((color & 255) * light)
    );
  }
  // sink moves the bricks down in world space, keeping the floor fixed.
  function render(w, h, x, y, dx, dy, sink = 0) {
    for (let j = 0; j < h; j++) {
      const distance = focal / Math.abs(h - 2 * j || 1),
        light = 1 / (1 + 0.055 * distance);
      let tx = x + distance * (dx + (dy * w) / (2 * focal)),
        ty = y + distance * (dy - (dx * w) / (2 * focal));
      const sx = (-dy * distance) / focal,
        sy = (dx * distance) / focal;
      const texture = j < h / 2 ? ceiling : floor;
      for (let i = 0; i < w; i++) {
        pixels[j * side + i] = shade(texture[((tx * 128) & 127) + 128 * ((ty * 128) & 127)], light);
        tx += sx;
        ty += sy;
      }
    }
    for (let i = 0; i < w && sink < 1; i++) {
      const u = (i - w / 2) / focal,
        rx = dx - dy * u,
        ry = dy + dx * u;
      const sx = rx < 0 ? -1 : 1,
        sy = ry < 0 ? -1 : 1;
      let gx = Math.floor(x),
        gy = Math.floor(y);
      let ax = (gx + (sx > 0 ? 1 : 0) - x) / rx,
        ay = (gy + (sy > 0 ? 1 : 0) - y) / ry;
      let limit = h;
      while (true) {
        const vertical = ax < ay;
        const d = vertical ? ax : ay;
        const stepX = vertical ? sx : 0;
        const stepY = vertical ? 0 : sy;
        // Verdun still uses solid cells for collision and rendering.
        const cell = thinWalls
          ? mazeWall(grid, gx, gy, stepX, stepY)
          : grid[gy + stepY]?.[gx + stepX];
        if (cell === undefined) break;
        if (vertical) {
          gx += sx;
          ax += Math.abs(1 / rx);
        } else {
          gy += sy;
          ay += Math.abs(1 / ry);
        }
        if (!cell) continue;
        if (limit === h) depths[i] = d;
        const tex = ((vertical ? y + d * ry : x + d * rx) * 80) & 127;
        const wall = focal / d,
          raisedTop = (h - wall) / 2,
          top = raisedTop + sink * wall,
          bottom = Math.min(limit, raisedTop + wall),
          light = (vertical ? 0.91 : 1) / (1 + d * 0.045);
        for (let j = Math.max(0, Math.ceil(top)); j < bottom; j++)
          pixels[j * side + i] = shade(brick[tex + 128 * Math.floor(((j - top) * 128) / wall)], light);
        if (sink <= 0.5) break;

        // Once the edge drops below eye level, see the next panel over it.
        limit = Math.min(limit, top);
      }
    }
    ctx.putImageData(frame, 0, 0, 0, 0, w, h);
  }
  function clipSprite(cx, halfWidth, d, w, h) {
    ctx.beginPath();
    for (let i = Math.max(0, Math.floor(cx - halfWidth)); i < Math.min(w, cx + halfWidth); i++)
      if (depths[i] > d) ctx.rect(i, 0, 1, h);
    ctx.clip();
  }
  return { scene, ctx, side, focal, clipSprite, render };
}

// A new map can still look identical at the entrance. Pick a different
// combination of corridor length and visible exits from the last launch.
function mazeEntrance(grid) {
  const previous = previousRun('mazeEntrance');
  const choices = [];
  const size = (grid.length - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      mazeDirections.forEach(([dx, dy], heading) => {
        let view = '';
        for (let i = x, j = y; !mazeWall(grid, i, j, dx, dy); ) {
          i += dx;
          j += dy;
          // Each digit records the two side walls in one cell ahead.
          view += mazeWall(grid, i, j, dy, -dx) + 2 * mazeWall(grid, i, j, -dy, dx);
        }
        if (view && view !== previous) choices.push({ x, y, heading, view });
      });
    }
  }
  const entrance = choices[Math.floor(Math.random() * choices.length)];
  rememberRun('mazeEntrance', entrance.view);
  return entrance;
}

function maze(canvas) {
  const width = (canvas.width = Math.min(640, Math.round((800 * innerWidth) / innerHeight)));
  const height = (canvas.height = Math.round((width * innerHeight) / innerWidth));
  const output = canvas.getContext('2d');
  const dirs = mazeDirections;
  const oddCell = () => 1 + 2 * Math.floor(Math.random() * 13);
  const flag = document.querySelector('#start img');
  const route = [];
  let grid, renderer, x, y, heading, flipAt, ratAt, flipsLeft, finishAt;
  let step = 0,
    elapsed = 0,
    roll = 0,
    inverted = false,
    transition = null,
    sink = 0;
  function newMaze() {
    // Each step now reaches a junction, so allow occasional straight runs.
    grid = mazeMap(dirs, oddCell(), oddCell(), 0.65);
    const entrance = mazeEntrance(grid);
    renderer = mazeRenderer(width, height, grid, true);
    x = entrance.x + 0.5;
    y = entrance.y + 0.5;
    heading = entrance.heading;
    step = roll = 0;
    inverted = false;
    route.length = 0;
    flipAt = 5 + Math.floor(Math.random() * 5);
    ratAt = 1 + Math.floor(Math.random() * 3);
    // Finish upright, with a clear approach to the flag after the last roll.
    flipsLeft = Math.random() < 0.5 ? 6 : 8;
    finishAt = Infinity;
    plan();
  }
  function plan() {
    while (route.length < 7 && !route.at(-1)?.finish) {
      const last = route.at(-1) ?? { x, y, dir: heading, index: 0 };
      const turns = Math.random() < 0.5 ? [-1, 1, 0] : [1, -1, 0];
      const exits = turns.filter((turn) => {
        const [u, v] = dirs[(last.dir + turn + 4) % 4];
        return !mazeWall(grid, Math.floor(last.x), Math.floor(last.y), u, v);
      });
      const turn = last.index === 0 ? 0 : (exits[0] ?? 2);
      const dir = (last.dir + turn + 4) % 4;
      const [u, v] = dirs[dir],
        index = last.index + 1;
      const item = { x: last.x + u, y: last.y + v, dir, index, turn };
      if (index >= finishAt && (!turn || index >= finishAt + 8)) {
        item.finish = true;
      } else if (flipsLeft && index === flipAt) {
        item.flip = true;
        ratAt = index + 2;
        flipAt += 11 + Math.floor(Math.random() * 6);
        if (--flipsLeft === 0) finishAt = index + 9;
      } else if (index === ratAt && index < finishAt - 3) {
        item.rat = true;
        ratAt += 4 + Math.floor(Math.random() * 3);
      }
      route.push(item);
    }
  }
  newMaze();
  function walk(dt) {
    const next = route[0];
    if (roll) {
      roll = Math.min(1, roll + dt / 0.7);
      if (roll === 1) {
        roll = 0;
        inverted = !inverted;
      }
    } else if (next.turn) {
      const change = Math.sign(next.turn) * Math.min(Math.abs(next.turn), dt * 5.1);
      heading += change;
      next.turn -= change;
      if (!next.turn) heading = next.dir;
    } else {
      const target = next.finish ? 0.75 : 1;
      const move = Math.min(target - step, dt * 4);
      x += dirs[heading][0] * move;
      y += dirs[heading][1] * move;
      step += move;
      if (next.finish && step >= target) {
        transition = 'lower';
        return;
      }
      if (next.flip && step >= 0.65) {
        next.flip = false;
        roll = 0.001;
      }
      if (step >= 1) {
        x = next.x;
        y = next.y;
        step = 0;
        plan();
        route.shift();
      }
    }
  }
  function object(item, w, h, dx, dy) {
    const { ctx, focal, clipSprite } = renderer;
    const [u, v] = dirs[item.dir];
    // A route can double back through the same corridor before its final approach.
    if (item.finish && u * dx + v * dy < 0.5) return;
    const offset = item.rat ? 0.16 * Math.sin(elapsed * 4) : 0;
    const a = item.x - x - v * offset,
      b = item.y - y + u * offset;
    const d = a * dx + b * dy;
    if (d < 0.1) return;
    const scale = focal / d,
      cx = w / 2 + (b * dx - a * dy) * scale;
    ctx.save();
    clipSprite(cx, scale * (item.rat ? 1.05 : 0.5), d, w, h);
    ctx.translate(cx, h / 2);
    ctx.scale(scale, scale);
    if (item.finish) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(flag, -0.21, -0.21, 0.42, 0.42);
    } else if (item.rat) {
      ratSprite(ctx, 0, 0.46, 0.7, (elapsed * 1.65) % 1);
    } else {
      // Faceted, slowly spinning polyhedron centered on the travel path.
      const ring = Array.from({ length: 6 }, (_, i) => {
        const angle = (i * Math.PI) / 3 + elapsed * 0.65;
        return [0.235 * Math.cos(angle), 0.17 * Math.sin(angle)];
      });
      ['#141416', '#393939', '#242424', '#aaa', '#c1c1c1', '#777'].forEach((fill, i) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(-0.035, 0.02);
        ctx.lineTo(...ring[i]);
        ctx.lineTo(...ring[(i + 1) % 6]);
        ctx.fill();
      });
    }
    ctx.restore();
  }
  return (dt) => {
    elapsed += dt;
    if (transition === null) walk(dt);
    if (transition === 'lower') {
      sink = Math.min(1, sink + dt);
      if (sink === 1) transition = 'teleport';
    } else if (transition === 'teleport') {
      newMaze();
      transition = 'raise';
    } else if (transition === 'raise') {
      sink = Math.max(0, sink - dt);
      if (sink === 0) transition = null;
    }
    const { scene, side, render } = renderer;
    const angle = (heading * Math.PI) / 2,
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    const w = roll ? side : width,
      h = roll ? side : height;
    render(w, h, x, y, dx, dy, sink);
    if (transition === null) {
      for (let i = route.length - 1; i >= 0; i--)
        if (route[i].flip || route[i].rat || route[i].finish) object(route[i], w, h, dx, dy);
    }
    output.save();
    output.translate(width / 2, height / 2);
    output.rotate(Math.PI * ((inverted ? 1 : 0) + roll * roll * (3 - 2 * roll)));
    output.drawImage(scene, 0, 0, w, h, -w / 2, -h / 2, w, h);
    output.restore();
  };
}
