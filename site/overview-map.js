/* Overview map for the infinite canvas (5.37).
   A small picture of everything on the canvas with a rectangle showing what is on screen. It follows the view as you pan and zoom,
   and a press or drag on it moves the view. The − and + buttons zoom around the centre; the percentage fits everything in view.
   The picture is drawn once per change to the content; moving the view only moves the rectangle. */
(function () {
  'use strict';
  const W = 164, H = 112, PAD = 7;
  const KEY = 'notes-overview-collapsed';

  function create(api) {
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
    const root = el('section', 'overview-map');
    root.setAttribute('aria-label', 'Canvas overview');
    root.hidden = true;
    const bar = el('div', 'overview-bar');
    const out = el('button', 'overview-button', '−'), label = el('button', 'overview-zoom', '100%'), into = el('button', 'overview-button', '+');
    const fold = el('button', 'overview-button overview-fold');
    out.type = label.type = into.type = fold.type = 'button';
    out.setAttribute('aria-label', 'Zoom out'); into.setAttribute('aria-label', 'Zoom in');
    label.setAttribute('aria-label', 'Zoom to fit everything'); label.title = 'Zoom to fit everything';
    fold.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg>';
    bar.append(out, label, into, fold);
    const body = el('div', 'overview-body');
    body.tabIndex = 0;
    body.setAttribute('role', 'application');
    body.setAttribute('aria-label', 'Overview map. Drag to move the view, or use the arrow keys.');
    const picture = el('canvas', 'overview-picture');
    const view = el('div', 'overview-view');
    body.append(picture, view);
    root.append(bar, body);
    document.body.append(root);

    let collapsed = false;
    try { collapsed = localStorage.getItem(KEY) === '1'; } catch (error) { /* optional */ }
    let frame = 0, drawn = '', map = null, dragging = false, frozen = null;
    const boxes = new WeakMap();

    function setCollapsed(on) {
      collapsed = on;
      root.classList.toggle('is-collapsed', on);
      fold.setAttribute('aria-expanded', String(!on));
      fold.setAttribute('aria-label', on ? 'Show the overview map' : 'Hide the overview map');
      try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (error) { /* optional */ }
      place();
    }
    fold.addEventListener('click', () => setCollapsed(!collapsed));
    out.addEventListener('click', () => api.zoom(1 / 1.25));
    into.addEventListener('click', () => api.zoom(1.25));
    label.addEventListener('click', () => { const b = contentBox(); if (b) api.fit(b); else api.reset(); });

    function strokeBox(stroke) {
      const points = stroke.points || [];
      let cached = boxes.get(stroke);
      if (cached && cached.n === points.length) return cached;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < points.length; i++) { const p = points[i]; if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
      cached = { n: points.length, x0, y0, x1, y1 };
      boxes.set(stroke, cached);
      return cached;
    }

    function contentBox() {
      const note = api.note();
      if (!note) return null;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const stroke of note.strokes || []) {
        if (!stroke.points?.length) continue;
        const b = strokeBox(stroke);
        if (b.x0 < x0) x0 = b.x0; if (b.x1 > x1) x1 = b.x1; if (b.y0 < y0) y0 = b.y0; if (b.y1 > y1) y1 = b.y1;
      }
      for (const object of note.objects || []) {
        const b = api.objectBox(object);
        if (!b) continue;
        if (b.x < x0) x0 = b.x; if (b.x + b.w > x1) x1 = b.x + b.w; if (b.y < y0) y0 = b.y; if (b.y + b.h > y1) y1 = b.y + b.h;
      }
      return x0 === Infinity ? null : { x0, y0, x1, y1 };
    }

    // The part of the canvas the picture covers: the content and the screen together, so the rectangle is always inside it.
    function layout() {
      if (dragging && frozen) return { ...frozen, cam: api.camera(), vw: frozen.vw, vh: frozen.vh };
      const cam = api.camera(), size = api.viewport();
      const vw = size.w / cam.zoom, vh = size.h / cam.zoom;
      const c = contentBox();
      let x0 = cam.x, y0 = cam.y, x1 = cam.x + vw, y1 = cam.y + vh;
      if (c) { x0 = Math.min(x0, c.x0); y0 = Math.min(y0, c.y0); x1 = Math.max(x1, c.x1); y1 = Math.max(y1, c.y1); }
      const mx = (x1 - x0) * .06 + 4, my = (y1 - y0) * .06 + 4;
      x0 -= mx; y0 -= my; x1 += mx; y1 += my;
      const scale = Math.min((W - PAD * 2) / (x1 - x0), (H - PAD * 2) / (y1 - y0));
      const ox = (W - (x1 - x0) * scale) / 2 - x0 * scale, oy = (H - (y1 - y0) * scale) / 2 - y0 * scale;
      return { scale, ox, oy, vw, vh, cam };
    }

    function paint(m) {
      const note = api.note();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (picture.width !== W * dpr) { picture.width = W * dpr; picture.height = H * dpr; }
      const g = picture.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      let total = 0;
      for (const stroke of note.strokes || []) total += stroke.points?.length || 0;
      const stride = Math.max(1, Math.ceil(total / 7000));
      g.lineWidth = 1; g.lineJoin = g.lineCap = 'round';
      for (const stroke of note.strokes || []) {
        const points = stroke.points || [];
        if (!points.length) continue;
        // Automatic ink is resolved for the current paper, as the page does, so dark ink on a dark paper still shows (5.42.2).
        g.strokeStyle = api.ink ? api.ink(stroke.color) : (stroke.color || '#888');
        g.globalAlpha = stroke.tool === 'highlighter' || stroke.highlighter ? .35 : .9;
        g.beginPath();
        g.moveTo(points[0].x * m.scale + m.ox, points[0].y * m.scale + m.oy);
        for (let i = stride; i < points.length; i += stride) g.lineTo(points[i].x * m.scale + m.ox, points[i].y * m.scale + m.oy);
        if ((points.length - 1) % stride) g.lineTo(points[points.length - 1].x * m.scale + m.ox, points[points.length - 1].y * m.scale + m.oy);
        else if (points.length === 1) g.lineTo(points[0].x * m.scale + m.ox + .5, points[0].y * m.scale + m.oy);
        g.stroke();
      }
      g.globalAlpha = .45;
      g.fillStyle = getComputedStyle(root).getPropertyValue('--overview-object') || '#888';
      for (const object of note.objects || []) {
        const b = api.objectBox(object);
        if (b) g.fillRect(b.x * m.scale + m.ox, b.y * m.scale + m.oy, Math.max(2, b.w * m.scale), Math.max(2, b.h * m.scale));
      }
      g.globalAlpha = 1;
    }

    function place() {
      if (root.hidden) return;
      const area = api.area();
      root.style.setProperty('--overview-left', Math.round(area.left + 12) + 'px');
      root.style.setProperty('--overview-bottom', Math.round(window.innerHeight - area.bottom + 12) + 'px');
      root.style.left = 'var(--overview-left)'; root.style.bottom = 'var(--overview-bottom)'; root.style.right = 'auto';
      const tools = api.toolbar();
      if (tools) {
        const mine = root.getBoundingClientRect();
        const clash = !(tools.right < mine.left - 6 || tools.left > mine.right + 6 || tools.bottom < mine.top - 6 || tools.top > mine.bottom + 6);
        if (clash) {
          if (api.toolbarSide() === 'bottom') root.style.bottom = Math.round(window.innerHeight - tools.top + 10) + 'px';
          else { root.style.left = 'auto'; root.style.right = Math.round(window.innerWidth - area.right + 12) + 'px'; }
        }
      }
    }

    function update() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const show = api.visible();
        root.hidden = !show;
        if (!show) return;
        root.classList.toggle('is-collapsed', collapsed);
        fold.setAttribute('aria-expanded', String(!collapsed));
        fold.setAttribute('aria-label', collapsed ? 'Show the overview map' : 'Hide the overview map');
        const percent = Math.round(api.camera().zoom * 100) + '%';
        if (label.textContent !== percent) label.textContent = percent;
        place();
        if (collapsed) return;
        const m = layout(); map = m;
        const note = api.note();
        const key = [note.id, note.strokes?.length, note.objects?.length, note.updatedAt, api.ink ? api.ink(null) : '', m.scale.toFixed(5), Math.round(m.ox), Math.round(m.oy)].join('|');
        if (key !== drawn) { drawn = key; paint(m); }
        const x = m.cam.x * m.scale + m.ox, y = m.cam.y * m.scale + m.oy;
        view.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        view.style.width = Math.max(6, m.vw * m.scale).toFixed(1) + 'px';
        view.style.height = Math.max(6, m.vh * m.scale).toFixed(1) + 'px';
      });
    }

    function moveTo(event, glide) {
      if (!map) return;
      const rect = body.getBoundingClientRect();
      const wx = (event.clientX - rect.left - map.ox) / map.scale, wy = (event.clientY - rect.top - map.oy) / map.scale;
      api.centre(wx, wy, glide);
    }
    body.addEventListener('pointerdown', event => {
      if (event.button > 0) return;
      event.preventDefault(); dragging = { x: event.clientX, y: event.clientY, moved: false }; frozen = map;   // the picture holds still while the view is dragged
      body.setPointerCapture(event.pointerId); body.focus({ preventScroll: true });
      root.classList.add('is-dragging');
      moveTo(event, true);   // a tap glides there; dragging afterwards follows the finger
    });
    body.addEventListener('pointermove', event => {
      if (!dragging) return;
      // A tap's small wobble leaves the glide running; a real drag follows the finger.
      if (!dragging.moved && Math.hypot(event.clientX - dragging.x, event.clientY - dragging.y) < 5) return;
      dragging.moved = true;
      moveTo(event);
    });
    const stop = () => { dragging = false; frozen = null; root.classList.remove('is-dragging'); update(); };
    body.addEventListener('pointerup', stop); body.addEventListener('pointercancel', stop); body.addEventListener('lostpointercapture', stop);
    body.addEventListener('keydown', event => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!step) return;
      event.preventDefault();
      const cam = api.camera(), size = api.viewport();
      api.centre(cam.x + size.w / cam.zoom / 2 + step[0] * size.w / cam.zoom * .25, cam.y + size.h / cam.zoom / 2 + step[1] * size.h / cam.zoom * .25, true);
    });
    window.addEventListener('resize', update);
    // A palette change sets the page's colours on the root element; repaint the picture so its ink follows the paper (5.42.2).
    new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme'] });
    new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    const floating = document.getElementById('floatingTools');
    if (floating) new MutationObserver(update).observe(floating, { attributes: true, attributeFilter: ['data-position', 'class', 'style'] });
    setCollapsed(collapsed);
    return { update, element: root };
  }

  window.NotesOverviewMap = { create };
})();
