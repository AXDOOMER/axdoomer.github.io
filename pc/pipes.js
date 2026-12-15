'use strict';

// Software 3D renderer. Only the three growing ends change from frame to frame.
// Keep the finished tube surfaces and their depth buffer until the next reset.
function pipes(canvas) {
  const w = (canvas.width = Math.min(1600, innerWidth, Math.round((1320 * innerWidth) / innerHeight)));
  const h = (canvas.height = Math.round((w * innerHeight) / innerWidth));
  const ctx = canvas.getContext('2d');
  const frame = ctx.createImageData(w, h),
    pixels = new Uint32Array(frame.data.buffer);
  const depth = new Float32Array(w * h);
  const focal = Math.min(w, h) * 1.38;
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
    [0.04, 0.78, 0.84],
    [1, 0.28, 0.025],
    [0.85, 0.85, 0.89],
    [0.89, 0.06, 0.4],
  ];
  let yaw, pitch;
  function rotate([x, y, z]) {
    const a = x * Math.cos(yaw) - z * Math.sin(yaw),
      b = x * Math.sin(yaw) + z * Math.cos(yaw);
    return [a, y * Math.cos(pitch) - b * Math.sin(pitch), b * Math.cos(pitch) + y * Math.sin(pitch)];
  }
  function vertex(point, normal, color) {
    const [x, y, z] = rotate(point),
      [nx, ny, nz] = rotate(normal);
    const d = 18 - z,
      inv = 1 / d;
    const len = Math.hypot(x, y, d);
    const eye = (-nx * x - ny * y + nz * d) / len;
    // Two broad studio lights and a tight white highlight on polished enamel.
    const lit = Math.max(0, -0.44 * nx - 0.51 * ny + 0.74 * nz);
    const rim = Math.max(0, 0.74 * nx + 0.62 * ny - 0.26 * nz);
    const spec = Math.max(0, 2 * lit * eye - (0.44 * x + 0.51 * y + 0.74 * d) / len);
    const glint = Math.max(0, 2 * eye * nz - d / len);
    const shine = Math.pow(spec, 38) * 1.02 + Math.pow(glint, 32) * 0.57;
    const diffuse = (0.105 + 0.9 * lit + 0.44 * rim + 0.16 * Math.max(0, eye)) * (0.98 + z * 0.033);
    return [
      w / 2 + x * focal * inv,
      h / 2 + y * focal * inv,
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
  const radius = 0.207,
    bend = 0.36,
    sides = 32;
  const circle = Array.from({ length: sides }, (_, i) => [
    Math.cos((i * 2 * Math.PI) / sides),
    Math.sin((i * 2 * Math.PI) / sides),
  ]);
  // A ring is perpendicular to the local tangent. Sweep it along a straight
  // segment or around a quarter circle, then join neighboring rings.
  function ring({ center, u, v, dir }, color, angle = 0) {
    return circle.map(([a, b]) => {
      const radial = add([a * u[0], a * u[1], a * u[2]], v, b);
      const normal = add(
        radial.map((v) => v * Math.cos(angle)),
        dir,
        Math.sin(angle),
      );
      return vertex(add(center, normal, radius), normal, color);
    });
  }
  function join(a, b, temporary = false) {
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      triangle(a[i], b[i], b[next], temporary);
      triangle(a[i], b[next], a[next], temporary);
    }
  }
  function cap(pose, color, sign, temporary = false) {
    let prev = ring(pose, color);
    for (let i = 1; i <= 8; i++) {
      const next = ring(pose, color, (sign * i * Math.PI) / 16);
      join(prev, next, temporary);
      prev = next;
    }
  }
  function pose(track, t) {
    const { pos, from, to, axis } = track;
    const curved = from !== to;
    const arc = curved ? (Math.PI * bend) / 2 : 0;
    const dist = curved ? t * (arc + 1 - 2 * bend) : t;
    if (dist < arc) {
      const angle = dist / bend,
        c = Math.cos(angle),
        s = Math.sin(angle);
      const center = add(add(pos, from, bend * (s - 1)), to, bend * (1 - c));
      const dir = add([0, 0, 0], from, c);
      const u = add([0, 0, 0], to, c);
      return { center, u: add(u, from, -s), v: axis, dir: add(dir, to, s) };
    }
    return {
      center: add(pos, to, (curved ? bend - arc : -bend) + dist),
      u: cross(axis, to),
      v: axis,
      dir: to,
    };
  }
  const tracks = [{}, {}, {}],
    occupied = new Set();
  const bounds = [w, h].map((n) => Math.min(16, Math.floor((6 * n) / Math.min(w, h))));
  bounds.push(5);
  function visible(point) {
    const [x, y, z] = rotate(point);
    return Math.abs(x) * focal < w * 0.49 * (18 - z) && Math.abs(y) * focal < h * 0.49 * (18 - z);
  }
  function start(track) {
    if (track.to) cap(track.pose, track.color, 1);
    // Spread starting points across the longer screen axis.
    const axis = w >= h ? 0 : 1;
    let pos,
      tries = 0;
    do {
      pos = bounds.map((n) => Math.round((Math.random() * 2 - 1) * n * 0.76));
      if (tries++ < 18) pos[axis] = Math.round((tracks.indexOf(track) - 1) * bounds[axis] * 0.62);
    } while (occupied.has(pos.join()) || !visible(pos));
    track.pos = pos;
    track.to = null;
    track.length = 0;
    track.color = pick(colors.filter((c) => !tracks.some((t) => t.color === c)));
    occupied.add(pos.join());
  }
  function advance(track) {
    let options;
    do {
      if (!track.pos || track.length > 43) start(track);
      options = axes.filter((dir) => {
        const next = add(track.pos, dir);
        return next.every((v, i) => Math.abs(v) <= bounds[i]) && visible(next) && !occupied.has(next.join());
      });
      if (!options.length) track.pos = null;
    } while (!options.length);
    const prev = track.to;
    const planar = options.filter((d) => !d[2]);
    track.to =
      options.includes(prev) && Math.random() < 0.42 ? prev : pick(!prev && planar.length ? planar : options);
    track.from = prev || track.to;
    track.axis = track.from === track.to ? (track.to[0] ? axes[4] : axes[0]) : cross(track.from, track.to);
    track.length++;
    track.target = add(track.pos, track.to);
    occupied.add(track.target.join());
    track.pose = pose(track, 0);
    track.ring = ring(track.pose, track.color);
    if (!prev) cap(track.pose, track.color, -1);
  }
  function reset() {
    yaw = pick([-1, 1]) * (0.12 + 0.24 * Math.random());
    pitch = pick([-1, 1]) * (0.08 + 0.18 * Math.random());
    depth.fill(0);
    pixels.fill(0xff000000);
    occupied.clear();
    for (const t of tracks) {
      t.pos = t.to = null;
      advance(t);
    }
  }
  function grow(t, begin, end) {
    const steps = t.from === t.to ? 1 : Math.ceil((end - begin) * 24);
    for (let i = 1; i <= steps; i++) {
      t.pose = pose(t, begin + ((end - begin) * i) / steps);
      const next = ring(t.pose, t.color);
      join(t.ring, next);
      t.ring = next;
    }
  }
  reset();
  let progress = 0;
  return (dt) => {
    let remaining = dt * 9.0;
    while (remaining > 0) {
      const step = Math.min(1 - progress, remaining);
      for (const t of tracks) grow(t, progress, progress + step);
      remaining -= step;
      progress += step;
      if (progress >= 1) {
        progress = 0;
        if (occupied.size > 310) reset();
        else
          for (const t of tracks) {
            t.pos = t.target;
            advance(t);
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
