'use strict';

// Software 3D renderer. Only the growing ends change from frame to frame.
// Keep the finished tube surfaces and their depth buffer until the next reset.
function pipes(canvas) {
  const w = (canvas.width = Math.min(1600, innerWidth, Math.round((1320 * innerWidth) / innerHeight)));
  const h = (canvas.height = Math.round((w * innerHeight) / innerWidth));
  const ctx = canvas.getContext('2d');
  const frame = ctx.createImageData(w, h),
    pixels = new Uint32Array(frame.data.buffer);
  const depth = new Float32Array(w * h);
  // Look down the lattice with the camera level. Vertical runs stay vertical,
  // while both horizontal axes recede toward their own vanishing points.
  const focal = Math.min(w, h) * 1.15;
  const camera = 12.7;
  const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
  const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const axes = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const colors = [
    [0.95, 0.055, 0.02],
    [0.02, 0.24, 0.97],
    [0.04, 0.85, 0.13],
    [0.99, 0.74, 0.045],
    [0.65, 0.06, 0.94],
    [0.46, 0.93, 0.93],
    [1, 0.28, 0.025],
    [0.84, 0.84, 0.84],
    [0.89, 0.06, 0.4],
  ];
  let cosYaw, sinYaw, elevation;
  function rotate([x, y, z]) {
    return [x * cosYaw - z * sinYaw, y, x * sinYaw + z * cosYaw];
  }
  function vertex(point, normal, color) {
    const [x, y, z] = rotate(point),
      [nx, ny, nz] = rotate(normal);
    const inv = 1 / (camera - z);
    // A broad, fixed light gives straight cylinders a continuous band of
    // color and concentrates the white highlights on elbows and spheres.
    const lit = Math.max(0, 0.54 * nx - 0.56 * ny + 0.63 * nz);
    const diffuse = 0.29 + 0.72 * lit;
    const shine = 0.65 * Math.pow(Math.max(0, 0.3 * nx - 0.31 * ny + 0.902 * nz), 36);
    return [
      w / 2 + x * focal * inv,
      h / 2 + (y - elevation) * focal * inv,
      inv,
      Math.min(255, (color[0] * diffuse + shine) * 255),
      Math.min(255, (color[1] * diffuse + shine) * 255),
      Math.min(255, (color[2] * diffuse + shine) * 255),
    ];
  }

  // Interpolate inverse depth per pixel, so even a long tilted tube can pass
  // both in front of and behind different parts of the same pipe.
  const restore = [];
  function triangle(a, b, c, temporary) {
    const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))),
      x1 = Math.min(w - 1, Math.floor(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))),
      y1 = Math.min(h - 1, Math.floor(Math.max(a[1], b[1], c[1])));
    const bx = b[0] - a[0],
      by = b[1] - a[1],
      cx = c[0] - a[0],
      cy = c[1] - a[1];
    const area = bx * cy - by * cx;
    if (Math.abs(area) < 1e-7) return;
    for (let y = y0; y <= y1; y++) {
      let u = ((x0 - a[0]) * cy - (y - a[1]) * cx) / area;
      let v = ((y - a[1]) * bx - (x0 - a[0]) * by) / area;
      for (let x = x0; x <= x1; x++, u += cy / area, v -= by / area) {
        const s = 1 - u - v;
        if (u < -0.00001 || v < -0.00001 || s < -0.00001) continue;
        const i = y * w + x,
          z = s * a[2] + u * b[2] + v * c[2];
        if (z <= depth[i]) continue;
        if (temporary) restore.push(i, pixels[i], depth[i]);
        depth[i] = z;
        const r = s * a[3] + u * b[3] + v * c[3],
          g = s * a[4] + u * b[4] + v * c[4],
          blue = s * a[5] + u * b[5] + v * c[5];
        pixels[i] = 0xff000000 | (blue << 16) | (g << 8) | r;
      }
    }
  }
  // One unit between grid points. Leave just enough room inside each
  // quarter torus for its inner surface to turn without folding over.
  const radius = 0.12,
    bend = 0.135,
    jointRadius = 0.184,
    arc = (Math.PI * bend) / 2,
    turnLength = arc + 1 - 2 * bend,
    sides = 32;
  const circle = Array.from({ length: sides }, (_, i) => [
    Math.cos((i * 2 * Math.PI) / sides),
    Math.sin((i * 2 * Math.PI) / sides),
  ]);
  // A ring is perpendicular to the local tangent. Sweep it along a straight
  // segment or around a quarter circle, then join neighboring rings.
  function ring({ center, u, v, dir }, color, angle = 0, r = radius) {
    return circle.map(([a, b]) => {
      const radial = add([a * u[0], a * u[1], a * u[2]], v, b);
      const normal = add(
        radial.map((v) => v * Math.cos(angle)),
        dir,
        Math.sin(angle),
      );
      return vertex(add(center, normal, r), normal, color);
    });
  }
  function join(a, b, temporary = false) {
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      triangle(a[i], b[i], b[next], temporary);
      triangle(a[i], b[next], a[next], temporary);
    }
  }
  function cap(pose, color, sign, temporary = false, r = radius) {
    let prev = ring(pose, color, 0, r);
    for (let i = 1; i <= 8; i++) {
      const next = ring(pose, color, (sign * i * Math.PI) / 16, r);
      join(prev, next, temporary);
      prev = next;
    }
  }
  function ball(center, color) {
    const sphere = { center, u: axes[0], v: axes[2], dir: axes[4] };
    cap(sphere, color, -1, false, jointRadius);
    cap(sphere, color, 1, false, jointRadius);
  }
  function pose(track, t) {
    const { pos, from, to, axis, curved } = track;
    const dist = curved ? t * turnLength : t;
    if (curved && dist < arc) {
      const angle = dist / bend,
        c = Math.cos(angle),
        s = Math.sin(angle);
      const center = add(add(pos, from, bend * (s - 1)), to, bend * (1 - c));
      const dir = add([0, 0, 0], from, c);
      const u = add([0, 0, 0], to, c);
      return { center, u: add(u, from, -s), v: axis, dir: add(dir, to, s) };
    }
    // A socket hides the center of the junction. All three paths finish
    // exactly one bend radius before the next lattice point.
    let offset = t - bend;
    if (curved) offset = bend + dist - arc;
    else if (track.socket) offset = t * (1 - bend);
    return {
      center: add(pos, to, offset),
      u: cross(axis, to),
      v: axis,
      dir: to,
    };
  }
  const tracks = [{ side: 1 }, { side: -1 }];
  const occupied = new Set();
  const bounds = [8, Math.min(15, Math.ceil((6 * h) / Math.min(w, h))), 8];
  function visible(point) {
    const [x, y, z] = rotate(point);
    const scale = focal / (camera - z);
    return Math.abs(x * scale) < w * 0.49 && Math.abs((y - elevation) * scale) < h * 0.49;
  }
  function exits(pos) {
    return axes.filter((dir) => {
      const next = add(pos, dir);
      return next.every((v, i) => Math.abs(v) <= bounds[i]) && visible(next) && !occupied.has(next.join());
    });
  }
  function seedPosition(side) {
    // Project two starting points back into the grid at different depths.
    const d = side > 0 ? 3.8 : 9;
    const x = (side * w * (side > 0 ? 0.31 : 0.23) * d) / focal;
    const z = camera - d;
    const y = elevation - (side * h * 0.14 * d) / focal;
    return [x * cosYaw + z * sinYaw, y, z * cosYaw - x * sinYaw].map(Math.round);
  }
  function start(track) {
    // After a dead end, scan the grid from a random cell. A full pass
    // guarantees termination without repeatedly guessing occupied cells.
    const [cols, rows, layers] = bounds.map((n) => n * 2 + 1);
    const cells = cols * rows * layers;
    const first = Math.floor(Math.random() * cells);
    for (let i = track.to ? 0 : -1; i < cells; i++) {
      const k = (first + i) % cells;
      const pos =
        i < 0
          ? seedPosition(track.side)
          : [
              (k % cols) - bounds[0],
              (Math.floor(k / cols) % rows) - bounds[1],
              Math.floor(k / (cols * rows)) - bounds[2],
            ];
      if (pos.some((v, j) => Math.abs(v) > bounds[j]) || occupied.has(pos.join()) || !visible(pos)) continue;
      const options = exits(pos);
      if (!options.length) continue;
      track.pos = pos;
      track.to = null;
      occupied.add(pos.join());
      return options;
    }
    return null;
  }
  function advance(track) {
    let options = track.to && exits(track.pos);
    if (!options?.length) {
      if (track.to) ball(track.pos, track.color);
      options = start(track);
      if (!options) return false;
    }
    // Lead the foreground pipe into the scene so that its larger runs
    // frame the distant elbows instead of obscuring them.
    if (rotate(track.pos)[2] > camera - 7 && Math.random() < 0.32) {
      const receding = options.filter((dir) => rotate(dir)[2] < 0);
      if (receding.length) options = receding;
    }
    const prev = track.to;
    track.to = options.includes(prev) && Math.random() < 0.32 ? prev : pick(options);
    track.from = prev || track.to;
    const turning = track.from !== track.to;
    track.curved = turning && Math.random() < 0.7;
    track.socket = !prev || (turning && !track.curved);
    if (track.socket) ball(track.pos, track.color);
    track.axis = track.curved ? cross(track.from, track.to) : track.to[0] ? axes[4] : axes[0];
    track.target = add(track.pos, track.to);
    occupied.add(track.target.join());
    track.pose = pose(track, 0);
    track.ring = ring(track.pose, track.color);
    return true;
  }
  function reset() {
    const yaw = pick([-1, 1]) * (0.44 + 0.22 * Math.random());
    sinYaw = Math.sin(yaw);
    cosYaw = Math.cos(yaw);
    elevation = Math.random() - 0.5;
    depth.fill(0);
    pixels.fill(0xff000000);
    occupied.clear();
    // Exclude both previous colors, even if this is a new preview or page.
    const last = previousRun('pipeColors');
    const palette = colors.map((_, i) => i).filter((i) => i !== last?.[0] && i !== last?.[1]);
    const chosen = [];
    for (const t of tracks) {
      const [index] = palette.splice(Math.floor(Math.random() * palette.length), 1);
      chosen.push(index);
      t.color = colors[index];
      t.to = null;
      advance(t);
    }
    rememberRun('pipeColors', chosen);
  }
  function extend(t, progress) {
    t.pose = pose(t, progress);
    const next = ring(t.pose, t.color);
    join(t.ring, next);
    t.ring = next;
  }
  function grow(t, begin, end) {
    // Keep the bend tangent to both straight pieces even when a single
    // animation frame spans the entire corner.
    if (t.curved) {
      const step = arc / turnLength / 10;
      for (let i = 1; i <= 10; i++) {
        if (i * step > begin && i * step < end) extend(t, i * step);
      }
    }
    extend(t, end);
  }
  reset();
  let progress = 0;
  return (dt) => {
    let remaining = dt * 11;
    while (remaining > 0) {
      const step = Math.min(1 - progress, remaining);
      for (const t of tracks) grow(t, progress, progress + step);
      remaining -= step;
      progress += step;
      if (progress >= 1) {
        progress = 0;
        if (occupied.size > 440) reset();
        else
          for (const t of tracks) {
            t.pos = t.target;
            if (!advance(t)) {
              reset();
              break;
            }
          }
      }
    }
    for (const t of tracks) cap(t.pose, t.color, 1, true);
    ctx.putImageData(frame, 0, 0);
    // Only the moving hemispheres disappear on the following frame.
    for (let i = restore.length - 3; i >= 0; i -= 3) {
      pixels[restore[i]] = restore[i + 1];
      depth[restore[i]] = restore[i + 2];
    }
    restore.length = 0;
  };
}
