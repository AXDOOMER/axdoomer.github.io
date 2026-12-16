'use strict';

// Rasterize the supplied mesh into a small cache of transparent, pixelated views.
// The maze and game can then clip these against the same wall depth buffer.
const ratSprite = (() => {
  const image = new Image();
  image.src = ratModel.texture;
  const views = new Map();
  let texels;
  const size = 144;
  const width = size * 3,
    height = 207,
    baseline = 156;
  const vertices = ratModel.vertices.map(([x, y, z, u, v]) => [
    x / 1550,
    y / 1550,
    (z + 98) / 1550,
    u * 128,
    v * 128,
  ]);
  function render(angle, rise, soldier, stride, roll) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!texels) {
      ctx.drawImage(image, 0, 0);
      texels = new Uint32Array(ctx.getImageData(0, 0, 128, 128).data.buffer);
    }
    const frame = ctx.createImageData(width, height);
    const pixels = new Uint32Array(frame.data.buffer);
    const depth = new Float32Array(width * height).fill(Infinity);
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const pitch = 1.1 * rise,
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    const tilt = soldier ? 0.09 : 0.21;
    function project([x, y, z, u, v]) {
      // The four paws alternate in diagonal pairs when scampering.
      if (stride && z < 0.009) {
        const step = stride * Math.sign(x * y);
        y += step * 0.05;
        z += Math.max(0, step) * 0.033;
      }
      // Tip the body up around the hind legs, leaving the tail on the ground.
      if (rise && y < 0.38) {
        // Counter-rotate the head at the neck so the snout stays level.
        if (y < -0.27) {
          const neck = y + 0.27;
          y = -0.27 + neck * cp - (z - 0.16) * sp;
          z = 0.16 + neck * sp + (z - 0.16) * cp;
        }
        const forward = 0.28 - y;
        y = 0.28 - forward * cp + (z - 0.11) * sp;
        z = 0.11 + forward * sp + (z - 0.11) * cp;
      }
      if (roll) {
        // Roll the mesh around its long axis, keeping its center above the floor.
        const side = x;
        x = side * Math.cos(roll) - (z - 0.15) * Math.sin(roll);
        z = 0.15 + side * Math.sin(roll) + (z - 0.15) * Math.cos(roll);
      }
      const d = x * s + y * c;
      return [width / 2 + size * (x * c - y * s), baseline - size * (z + d * tilt), d - z * tilt, u, v];
    }
    const points = vertices.map(project);
    function triangle(a, b, c) {
      const ax = b[0] - a[0],
        ay = b[1] - a[1],
        bx = c[0] - a[0],
        by = c[1] - a[1];
      const det = ax * by - ay * bx;
      if (Math.abs(det) < 0.001) return;
      const left = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))),
        right = Math.min(width - 1, Math.max(a[0], b[0], c[0]));
      const top = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))),
        bottom = Math.min(height - 1, Math.max(a[1], b[1], c[1]));
      for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++) {
          const t = ((x - a[0]) * by - (y - a[1]) * bx) / det,
            r = ((y - a[1]) * ax - (x - a[0]) * ay) / det,
            q = 1 - t - r;
          if (q < -0.0001 || t < -0.0001 || r < -0.0001) continue;
          const i = y * width + x,
            z = a[2] * q + b[2] * t + c[2] * r;
          if (z >= depth[i]) continue;
          depth[i] = z;
          const u = (a[3] * q + b[3] * t + c[3] * r) & 127,
            v = (a[4] * q + b[4] * t + c[4] * r) & 127;
          pixels[i] = texels[u + 128 * v];
        }
    }
    const ids = ratModel.indices;
    for (let i = 0; i < ids.length; i += 3) triangle(points[ids[i]], points[ids[i + 1]], points[ids[i + 2]]);
    // Leave a one-pixel matte like a hastily keyed meme.
    for (let i = width; i < pixels.length - width; i++) {
      if (
        !pixels[i] &&
        (depth[i - 1] < Infinity ||
          depth[i + 1] < Infinity ||
          depth[i - width] < Infinity ||
          depth[i + width] < Infinity)
      )
        pixels[i] = soldier ? 0xff131412 : 0xffffffff;
    }
    ctx.putImageData(frame, 0, 0);
    if (soldier) {
      const [hx, hy] = project([0.02, -0.35, 0.279]);
      ctx.translate(hx, hy);
      ctx.rotate(0.09 - roll);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#192116';
      const green = ctx.createLinearGradient(-22, -12, 20, 0);
      green.addColorStop(0, '#c0c969');
      green.addColorStop(0.3, '#829343');
      green.addColorStop(0.74, '#4f642a');
      green.addColorStop(1, '#303d1e');
      ctx.fillStyle = green;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 22, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#647838';
      ctx.beginPath();
      ctx.ellipse(0, 0, 31, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff4bd';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('★', -9, -5);
    }
    return canvas;
  }
  return function draw(ctx, x, ground, scale, phase, rise = null, gait = 0, roll = 0) {
    if (!image.naturalWidth) return;
    const frame = Math.round((phase % 1) * 48),
      pose = rise === null ? -1 : Math.round(rise * 6);
    const stride = pose === 0 ? Math.round(gait) : 0;
    const turn = Math.round(roll * 12);
    const key = [frame, pose, stride, turn].join(':');
    if (!views.has(key))
      views.set(key, render((frame * Math.PI) / 24, Math.max(0, pose) / 6, pose >= 0, stride, turn / 12));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      views.get(key),
      x - scale * 1.5,
      ground - (scale * baseline) / size,
      scale * 3,
      (scale * height) / size,
    );
  };
})();
