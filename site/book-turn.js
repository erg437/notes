/* Reflect the back of a sheet around the crease between the corner and the pointer. */
(function () {
  'use strict';

  function clipSheet(sheet, nx, ny, seam) {
    const flat = [], folded = [];
    for (let index = 0; index < sheet.length; index += 1) {
      const a = sheet[index], b = sheet[(index + 1) % sheet.length];
      const da = a.x * nx + a.y * ny - seam, db = b.x * nx + b.y * ny - seam;
      (da <= 0 ? flat : folded).push(a);
      if ((da <= 0) !== (db <= 0)) {
        const fraction = da / (da - db);
        const edge = { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
        flat.push(edge);
        folded.push(edge);
      }
    }
    return { flat, folded };
  }

  function polygon(points) {
    if (points.length < 3) return 'polygon(0 0, 0 0, 0 0)';
    return 'polygon(' + points.map(point => point.x.toFixed(2) + 'px ' + point.y.toFixed(2) + 'px').join(', ') + ')';
  }

  function mount(api) {
    const { surface, root, corners } = api;
    const controls = [...corners.querySelectorAll('[data-book-turn]')];
    const capture = { capture: true, passive: false };
    let turn = null, gesture = null, frame = 0, wheelTime = -Infinity, ignoreClick = null;
    const touches = new Set();

    function possible(direction) {
      const target = api.first() + 2 * direction;
      return api.enabled() && target >= 0 && target < api.pages();
    }

    function cancel() {
      cancelAnimationFrame(frame);
      frame = 0;
      turn?.stage.remove();
      turn = null;
      const held = gesture;
      gesture = null;
      if (held?.capture) {
        ignoreClick = held.handle;
        if (held.capture.hasPointerCapture(held.id)) held.capture.releasePointerCapture(held.id);
      }
      root.classList.remove('turning-spread', 'grabbing-leaf');
    }

    function layer(name, parent, child) {
      const element = document.createElement('div');
      element.className = name;
      if (child) element.append(child);
      parent.append(element);
      return element;
    }

    function begin(direction, top) {
      const first = api.first(), page = first + (direction > 0 ? 1 : 0);
      const source = surface.querySelector('.page-card[data-page="' + page + '"]');
      const facing = surface.querySelector('.page-card[data-page="' + (page - direction) + '"]');
      if (!source || !facing) return null;
      const rect = source.getBoundingClientRect(), other = facing.getBoundingClientRect();
      const desk = root.getBoundingClientRect(), w = rect.width, h = rect.height;
      if (w < 1 || h < 1) return null;

      const stage = layer('turn-stage', root);
      stage.setAttribute('aria-hidden', 'true');
      stage.inert = true;
      Object.assign(stage.style, {
        left: (rect.left - desk.left) + 'px', top: (rect.top - desk.top) + 'px',
        width: w + 'px', height: h + 'px'
      });
      const frontIndex = page, backIndex = page + direction, underIndex = page + 2 * direction;
      const under = layer('turn-under', stage, api.render(underIndex, w, h));
      layer('turn-under-shadow', under);
      const front = layer('turn-front', stage, api.render(frontIndex, w, h));
      const shadow = layer('turn-shadow', stage);
      const back = layer('turn-back', shadow, api.render(backIndex, w, h));
      const gap = Math.max(0, direction > 0 ? rect.left - other.right : other.left - rect.right);
      const sheet = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
      const corner = { x: direction > 0 ? w : 0, y: top ? 0 : h };

      turn = { direction, first, stage, front, back, w, h, distance: 2 * w + gap, sheet, corner,
        top, progress: 0, lift: 0 };
      paint(turn, 0, 0);
      root.classList.add('turning-spread');
      return turn;
    }

    function naturalLift(t, progress) {
      return Math.sin(Math.PI * progress) * Math.min(t.w * .33, t.h * .22);
    }

    function paint(t, progress, lift) {
      t.progress = progress;
      t.lift = lift;
      const dx = t.direction * Math.max(.01, progress * t.distance);
      const dy = (t.top ? -1 : 1) * lift;
      const length = Math.hypot(dx, dy), nx = dx / length, ny = dy / length;
      const seam = nx * t.corner.x + ny * t.corner.y - length / 2;
      const { flat, folded } = clipSheet(t.sheet, nx, ny, seam);
      t.front.style.clipPath = polygon(flat);
      t.back.style.clipPath = polygon(folded);
      // The reverse artwork is mirrored inside its face. Reflect the face around
      // the crease to expose that artwork in reading order.
      t.back.style.transform = 'matrix(' + [
        1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny, 2 * nx * seam, 2 * ny * seam
      ].map(value => value.toFixed(5)).join(',') + ')';

      const angle = Math.atan2(nx, -ny) * 180 / Math.PI;
      const hinge = seam - Math.min(0, t.w * nx) - Math.min(0, t.h * ny);
      const radius = 10 + 24 * Math.sin(Math.PI * progress);
      const depth = Math.min(1, length / 30) * Math.min(1, (1 - progress) * 14);
      t.stage.style.setProperty('--crease-angle', angle + 'deg');
      t.stage.style.setProperty('--crease', hinge + 'px');
      t.stage.style.setProperty('--curl-radius', radius + 'px');
      t.stage.style.setProperty('--curl-depth', depth.toFixed(3));
    }

    function settle(commit) {
      const t = turn;
      if (!t) return;
      cancelAnimationFrame(frame);
      const start = t.progress, startLift = t.lift, destination = commit ? 1 : 0;
      const started = performance.now(), duration = Math.max(180, 540 * Math.abs(destination - start));
      function tick(now) {
        if (turn !== t || !possible(t.direction) || api.first() !== t.first || !api.canStart()) {
          cancel();
          return;
        }
        const time = Math.min(1, Math.max(0, now - started) / duration);
        const ease = time * time * (3 - 2 * time);
        const progress = start + (destination - start) * ease;
        const lift = naturalLift(t, progress) + (startLift - naturalLift(t, start)) * (1 - ease);
        paint(t, progress, Math.max(0, lift));
        if (time < 1) {
          frame = requestAnimationFrame(tick);
          return;
        }
        cancel();
        if (commit) api.go(t.first + 2 * t.direction);
      }
      frame = requestAnimationFrame(tick);
    }

    function busy() { return Boolean(turn || gesture?.capture); }

    function step(direction) {
      if (busy() || !possible(direction) || !api.canStart()) return false;
      const corner = controls.find(button => Number(button.dataset.bookTurn) === direction);
      if (!api.motion() || !begin(direction, corner?.dataset.corner === 'top')) {
        api.go(api.first() + 2 * direction);
      } else {
        settle(true);
      }
      return true;
    }

    function down(event) {
      const touch = event.pointerType === 'touch';
      if (touch) touches.add(event.pointerId);
      if (touches.size > 1) {
        if (gesture) cancel();
        return;
      }
      if (turn || !api.enabled() || !api.canStart() || !surface.contains(event.target) ||
          event.button !== 0 || !event.isPrimary) return;

      const handle = event.target.closest('[data-book-turn]');
      ignoreClick = null;
      if (handle?.dataset.addPage !== undefined) return;
      const direction = Number(handle?.dataset.bookTurn) || 0;
      if (handle ? !possible(direction) : !touch || !api.canSwipe() ||
          event.target.closest('button, input, textarea, select, [contenteditable], .note-object')) return;

      gesture = {
        id: event.pointerId, handle, direction, x: event.clientX, y: event.clientY,
        at: performance.now(), inward: 0
      };
      // The real button receives a normal click while the pointer is still in the corner.
    }

    function move(event) {
      const drag = gesture;
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!turn && !drag.capture) {
        const direction = drag.direction || (dx < 0 ? 1 : -1);
        if (!drag.handle && Math.abs(dy) > 11 && Math.abs(dy) > Math.abs(dx) * 1.2) {
          gesture = null;
          return;
        }
        if (-dx * direction < 5 || (!drag.handle && Math.abs(dx) < Math.abs(dy))) return;
        if (!possible(direction)) { gesture = null; return; }
        drag.direction = direction;
        drag.capture = drag.handle || surface;
        drag.capture.setPointerCapture(event.pointerId);
        drag.width = surface.querySelector('.page-card').getBoundingClientRect().width;
        if (api.motion()) begin(direction, drag.handle?.dataset.corner === 'top');
        root.classList.add('grabbing-leaf');
      }

      drag.inward = Math.max(0, -dx * drag.direction);
      event.preventDefault();
      event.stopImmediatePropagation();
      const t = turn;
      if (!t) return;
      drag.progress = Math.min(1, drag.inward / t.distance);
      const lift = dy * (t.top ? 1 : -1);
      drag.lift = Math.min(t.h * .45, drag.inward * .92, (1 - drag.progress) * t.w,
        Math.max(lift, naturalLift(t, drag.progress) * .74));
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (turn === t && gesture === drag) paint(t, drag.progress, drag.lift);
        });
      }
    }

    function end(event) {
      if (event.type !== 'lostpointercapture') touches.delete(event.pointerId);
      const drag = gesture;
      if (!drag || event.pointerId !== drag.id) return;
      if (event.type === 'lostpointercapture' && event.target !== drag.capture) return;
      gesture = null;
      if (!drag.capture) return;

      const cancelled = event.type !== 'pointerup';
      if (drag.capture.hasPointerCapture(event.pointerId)) drag.capture.releasePointerCapture(event.pointerId);
      if (drag.handle) {
        ignoreClick = drag.handle;
        event.preventDefault();
      }
      root.classList.remove('grabbing-leaf');
      const inward = cancelled ? drag.inward : Math.max(0, -(event.clientX - drag.x) * drag.direction);
      const flick = inward >= 20 && inward / Math.max(1, performance.now() - drag.at) > .33;
      const commit = !cancelled && possible(drag.direction) && (inward >= Math.min(64, drag.width * .25) || flick);
      if (turn) {
        if (drag.progress !== undefined) paint(turn, drag.progress, drag.lift);
        settle(commit);
      } else {
        cancel();
        if (commit) api.go(api.first() + 2 * drag.direction);
      }
    }

    controls.forEach(button => button.addEventListener('click', event => {
      if (ignoreClick === button && event.detail > 0) {
        ignoreClick = null;
        return;
      }
      if (button.dataset.addPage !== undefined) api.addPage();
      else step(Number(button.dataset.bookTurn));
    }));

    root.addEventListener('pointerdown', down, capture);
    window.addEventListener('pointermove', move, capture);
    window.addEventListener('pointerup', end, capture);
    window.addEventListener('pointercancel', end, capture);
    root.addEventListener('lostpointercapture', end, capture);
    surface.addEventListener('wheel', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || !api.enabled() || !api.canStart() || !api.fitView() ||
          event.target.closest('button, input, textarea, select, [contenteditable], .graph-plot')) return;
      const { deltaMode, deltaX, deltaY } = event;
      const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
      if (Math.abs(delta) < (deltaMode === 0 ? 3 : .25)) return;
      const now = performance.now(), fresh = now - wheelTime > 170;
      wheelTime = now;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (fresh) step(Math.sign(delta));
    }, capture);
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && (turn || gesture)) {
        event.preventDefault();
        cancel();
        return;
      }
      if (!api.enabled() || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey ||
          document.querySelector('dialog[open], .panel:not([hidden])') ||
          event.target.closest('input, textarea, select, [contenteditable], .graph-plot, .floating-tools, .page-rail')) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        if (step(event.key === 'ArrowRight' ? 1 : -1)) event.preventDefault();
      }
    }, true);
    window.addEventListener('resize', cancel);
    window.addEventListener('blur', () => { touches.clear(); cancel(); });
    return { step, cancel, busy };
  }

  window.NotesBookTurn = { mount };
})();
