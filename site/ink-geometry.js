/* Independent pen-filter and enclosed-region routines. All coordinates passed to the
 * filter are in paper units, with paperPerPixel specifying its display scale. */
(function (root) {
  'use strict';

  const levels = {
    light: { cutoff: 7.5, gain: .022, maximum: 36 },
    medium: { cutoff: 3.8, gain: .014, maximum: 27 },
    strong: { cutoff: 1.6, gain: .009, maximum: 18 }
  };

  function filterSample(state, input, timeMs, level, paperPerPixel, releasing) {
    const profile = levels[level];
    if (!profile || !state.raw || releasing) {
      state.raw = state.output = { x: input.x, y: input.y };
      state.time = Number(timeMs) || 0;
      state.vx = state.vy = 0;
      return input;
    }
    if (input.x === state.raw.x && input.y === state.raw.y) return state.output;
    const elapsed = (Number(timeMs) - state.time) / 1000;
    const dt = elapsed > 0 ? Math.min(.065, Math.max(1 / 480, elapsed)) : 1 / 120;
    const weight = cutoff => -Math.expm1(-2 * Math.PI * cutoff * dt);
    const velocityWeight = weight(3);
    state.vx += velocityWeight * ((input.x - state.raw.x) / dt - state.vx);
    state.vy += velocityWeight * ((input.y - state.raw.y) / dt - state.vy);
    const speed = Math.hypot(state.vx, state.vy) / Math.max(.001, paperPerPixel);
    const blend = weight(Math.min(profile.maximum, profile.cutoff + profile.gain * speed));
    state.output = {
      x: state.output.x + blend * (input.x - state.output.x),
      y: state.output.y + blend * (input.y - state.output.y)
    };
    state.raw = { x: input.x, y: input.y };
    state.time = Number(timeMs) || state.time;
    return state.output;
  }

  /* Find the transparent component at a point in an isolated ink mask. The return value
   * has integral pixel bounds and boxes relative to those bounds. A null result means
   * the point hit ink, the region leaks, or the bounded raster was too large. */
  function closedRegion(raster, width, height, x, y, rgba = false, threshold = 30, grow = 0, solid = 200) {
    const total = width * height;
    x = Math.floor(x);
    y = Math.floor(y);
    if (!Number.isInteger(width) || !Number.isInteger(height) || total < 1 ||
        total > 1600000 || !Number.isInteger(x) || !Number.isInteger(y) ||
        x < 1 || y < 1 || x >= width - 1 || y >= height - 1) return null;
    const stride = rgba ? 4 : 1, offset = rgba ? 3 : 0;
    if (raster.length < total * stride) return null;
    const open = i => raster[i * stride + offset] < threshold;
    const start = y * width + x;
    if (!open(start)) return null;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let next = 0, end = 1, left = x, right = x, top = y, bottom = y;
    visited[start] = 1;
    queue[0] = start;
    function enqueue(idx) {
      if (!visited[idx] && open(idx)) {
        visited[idx] = 1;
        queue[end++] = idx;
      }
    }
    while (next < end) {
      const i = queue[next++], py = Math.floor(i / width), px = i - py * width;
      if (px === 0 || px === width - 1 || py === 0 || py === height - 1) return null;
      if (px < left) left = px;
      if (px > right) right = px;
      if (py < top) top = py;
      if (py > bottom) bottom = py;
      enqueue(i - 1); enqueue(i + 1); enqueue(i - width); enqueue(i + width);
    }
    // Grow the region by `grow` pixels into the soft anti-aliased edge of the outline, so
    // no pale halo is left between the fill and the ink. Strongly inked pixels stay clear.
    if (grow > 0) {
      const added = [];
      for (let q = 0; q < end; q++) {
        const i = queue[q], py = Math.floor(i / width), px = i - py * width;
        for (let dy = -grow; dy <= grow; dy++) {
          for (let dx = -grow; dx <= grow; dx++) {
            const nx = px + dx, ny = py + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const n = ny * width + nx;
            if (visited[n] || raster[n * stride + offset] >= solid) continue;
            visited[n] = 1;
            added.push(n);
          }
        }
      }
      for (const n of added) {
        const py = Math.floor(n / width), px = n - py * width;
        if (px < left) left = px;
        if (px > right) right = px;
        if (py < top) top = py;
        if (py > bottom) bottom = py;
      }
    }
    const boxes = [];
    let previous = new Map();
    for (let py = top; py <= bottom; py++) {
      const current = new Map();
      let px = left;
      while (px <= right) {
        if (!visited[py * width + px]) { px++; continue; }
        const startX = px;
        do { px++; } while (px <= right && visited[py * width + px]);
        const id = startX + '/' + px;
        const rect = previous.get(id) || [startX - left, py - top, px - startX, 0];
        if (!rect[3]) boxes.push(rect);
        rect[3]++;
        current.set(id, rect);
      }
      previous = current;
    }
    return { x: left, y: top, w: right - left + 1, h: bottom - top + 1, boxes };
  }

  // The outline of a filled region as smooth closed loops, instead of the pixel rectangles it was found as (8.8).
  // The pixel edges between filled and empty cells are joined into loops, the staircases are cut at their midpoints,
  // rounded twice with Chaikin's corner cutting and thinned with Ramer-Douglas-Peucker. Holes come out as their own
  // loops, so the result is painted with the even-odd rule. Coordinates are in region pixels, like the boxes.
  function regionOutline(boxes, width, height, tolerance = .3) {
    if (!Array.isArray(boxes) || !boxes.length || !(width > 0) || !(height > 0) || width * height > 4e6) return null;
    const W = width + 2, H = height + 2, mask = new Uint8Array(W * H);
    for (const [bx, by, bw, bh] of boxes) {
      for (let y = by; y < by + bh; y++) mask.fill(1, (y + 1) * W + bx + 1, (y + 1) * W + bx + 1 + bw);
    }
    const C = W + 1, next = new Map();
    const edge = (x0, y0, x1, y1) => {
      const from = y0 * C + x0, list = next.get(from);
      if (list) list.push(y1 * C + x1); else next.set(from, [y1 * C + x1]);
    };
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (!mask[y * W + x]) continue;
        if (!mask[(y - 1) * W + x]) edge(x, y, x + 1, y);
        if (!mask[y * W + x + 1]) edge(x + 1, y, x + 1, y + 1);
        if (!mask[(y + 1) * W + x]) edge(x + 1, y + 1, x, y + 1);
        if (!mask[y * W + x - 1]) edge(x, y + 1, x, y);
      }
    }
    const loops = [];
    for (const [start] of next) {
      while (next.get(start)?.length) {
        const corners = [];
        let at = start, guard = 0;
        do {
          const list = next.get(at), to = list.pop();
          if (!list.length) next.delete(at);
          corners.push(at);
          at = to;
        } while (at !== start && next.has(at) && ++guard < 4e6);
        if (corners.length >= 4) loops.push(corners.map(key => [key % C - 1, Math.floor(key / C) - 1]));
      }
    }
    const area = loop => loop.reduce((sum, p, i) => { const q = loop[(i + 1) % loop.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
    const chaikin = loop => loop.flatMap((p, i) => {
      const q = loop[(i + 1) % loop.length];
      return [[p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75]];
    });
    function thin(points) {
      const keep = new Uint8Array(points.length); keep[0] = keep[points.length - 1] = 1;
      const stack = [[0, points.length - 1]];
      while (stack.length) {
        const [a, b] = stack.pop(), [ax, ay] = points[a], [bx, by] = points[b];
        const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy) || 1;
        let far = -1, worst = tolerance;
        for (let i = a + 1; i < b; i++) {
          const d = Math.abs((points[i][0] - ax) * dy - (points[i][1] - ay) * dx) / length;
          if (d > worst) { worst = d; far = i; }
        }
        if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
      }
      return points.filter((_, i) => keep[i]);
    }
    return loops.filter(loop => Math.abs(area(loop)) >= 4).map(loop => {
      let smooth = loop.map((p, i) => { const q = loop[(i + 1) % loop.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; });
      smooth = chaikin(chaikin(smooth));
      // Split the closed loop at the point farthest from its start, so each half has a real base line.
      let far = 0, best = -1;
      smooth.forEach((p, i) => { const d = (p[0] - smooth[0][0]) ** 2 + (p[1] - smooth[0][1]) ** 2; if (d > best) { best = d; far = i; } });
      const thinned = thin(smooth.slice(0, far + 1)).concat(thin(smooth.slice(far).concat([smooth[0]])).slice(1, -1));
      return thinned.flatMap(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]);
    }).filter(loop => loop.length >= 6);
  }

  const exports = { filterSample, closedRegion, regionOutline };
  if (typeof module !== 'undefined' && module.exports) module.exports = exports;
  else root.NotesInkGeometry = exports;
})(globalThis);
