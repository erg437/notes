(function () {
  'use strict';
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const surfaces = new Map();
  const contents = new Map();
  const rangeContacts = new Map(), heldSurfaces = new Map();
  const easing = 'cubic-bezier(.23, 1, .32, 1)';
  const enabled = () => !preference.matches && document.documentElement.dataset.motion !== 'off';
  // Whether an element is rendered, from style alone: unlike getClientRects() this never forces a layout in the middle of
  // the caller's DOM changes (8.6).
  const rendered = element => element.checkVisibility ? element.checkVisibility() : element.getClientRects().length > 0;

  function stopAll() {
    for (const animation of active.values()) animation.cancel();
    active.clear();
    for (const record of surfaces.values()) record.animations.forEach(animation => animation.cancel());
    surfaces.clear();
    for (const record of contents.values()) record.finish();
    contents.clear();
    rangeContacts.clear(); heldSurfaces.clear();
  }
  preference.addEventListener('change', () => { if (!enabled()) stopAll(); });
  new MutationObserver(() => { if (!enabled()) stopAll(); })
    .observe(document.documentElement, {attributes: true, attributeFilter: ['data-motion']});

  function visible(element, rect) {
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight &&
      rect.right > 0 && rect.left < innerWidth && !element.closest('[hidden], .is-placeholder');
  }

  function capture(container, selector, key) {
    if (!enabled() || !container || !rendered(container)) return null;
    const positions = new Map();
    for (const element of container.querySelectorAll(selector)) {
      const rect = element.getBoundingClientRect();
      if (visible(element, rect)) positions.set(element.dataset[key], rect);
      if (positions.size >= 36) break;
    }
    return positions;
  }

  function settle(container, selector, key, positions) {
    if (!positions || !enabled()) return;
    const targets = [];
    const elements = container.querySelectorAll(selector);
    for (const element of elements) {
      active.get(element)?.cancel();
      active.delete(element);
    }
    for (const element of elements) {
      const from = positions.get(element.dataset[key]);
      const to = element.getBoundingClientRect();
      if (visible(element, to)) targets.push({element, from, to});
      if (targets.length >= 36) break;
    }
    let arrivals = 0;
    for (const {element, from, to} of targets) {
      const x = from ? from.left - to.left : 0, y = from ? from.top - to.top : 6;
      if (from && Math.hypot(x, y) < 1) continue;
      if (!from && arrivals++ >= 12) continue;
      const frames = from
        ? [{transform: 'translate(' + x + 'px,' + y + 'px)'}, {transform: 'none'}]
        : [{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'none'}];
      const animation = element.animate(frames, {duration: 220, easing});
      active.set(element, animation);
      const clear = () => { if (active.get(element) === animation) active.delete(element); };
      animation.onfinish = clear;
      animation.oncancel = clear;
    }
  }

  const duration = 400, frequency = 26;
  function spring(from, to, velocity, seconds) {
    const delta = from - to, rate = velocity + frequency * delta;
    const decay = Math.exp(-frequency * seconds);
    return [to + (delta + rate * seconds) * decay, (velocity - frequency * rate * seconds) * decay];
  }

  function surface(element, key, settled) {
    let previous = surfaces.get(element);
    if (element.hidden || element.tagName === 'DIALOG' && !element.open) {
      if (previous) previous.visible = false;
      return;
    }
    if (!enabled()) return;
    element.classList.add('motion-surface');
    if (previous?.visible && previous.key === key) return;
    const time = Math.min(duration, previous?.animations[0]?.currentTime || 0) / 1000;
    const from = previous ? previous.from.map((value, i) => spring(value, previous.to[i], previous.velocity[i], time)[0]) : null;
    const velocity = previous ? previous.from.map((value, i) => spring(value, previous.to[i], previous.velocity[i], time)[1]) : [0, 0, 0, 0];
    previous?.animations.forEach(animation => animation.cancel());
    const box = element.getBoundingClientRect(), to = [box.left, box.top, box.width, box.height];
    if (!box.width || !box.height) { surfaces.delete(element); return; }
    const style = getComputedStyle(element), originPoint = style.transformOrigin.split(' ').map(parseFloat);
    const ox = originPoint[0] || 0, oy = originPoint[1] || 0;
    const origin = from || [to[0] + ox * .015, to[1] + oy * .015 + 4, to[2] * .985, to[3] * .985];
    if (element.tagName === 'DIALOG' || style.overflowX !== 'visible') { origin[2] = to[2]; velocity[2] = 0; }
    if (origin.every((value, i) => Math.abs(value - to[i]) < .4)) {
      surfaces.set(element, {from: to, to, velocity: [0, 0, 0, 0], key, visible: true, animations: []});
      return;
    }
    const samples = [], radius = parseFloat(style.borderTopLeftRadius) || 0;
    let stretch = 0;
    for (let ms = 0; ms <= duration; ms += 16) {
      const value = origin.map((start, i) => ms === duration ? to[i] : spring(start, to[i], velocity[i], ms / 1000)[0]);
      const sx = Math.max(1, value[2]) / to[2], sy = Math.max(1, value[3]) / to[3];
      stretch = Math.max(stretch, Math.abs(1 - sx), Math.abs(1 - sy));
      samples.push({ms, value, sx, sy});
    }
    // Only a surface that visibly changes shape needs its corners and contents corrected while it scales. Corner radius and
    // the contents' counter-scale run on the main thread every frame, so a surface that only appears, moves or barely
    // resizes animates its transform alone, which the compositor runs by itself (8.6).
    const reshapes = stretch > .04;
    const frames = samples.map(({ms, value, sx, sy}) => Object.assign({offset: ms / duration,
      transform: `translate(${value[0] - to[0] - ox * (1 - sx)}px, ${value[1] - to[1] - oy * (1 - sy)}px) scale(${sx}, ${sy})`,
      transformOrigin: style.transformOrigin}, reshapes && radius ? {borderRadius: `${radius / sx}px / ${radius / sy}px`} : {}));
    const animation = element.animate(frames, {duration, easing: 'linear'});
    const animations = [animation];
    if (reshapes) {
      const counter = samples.map(({ms, sx, sy}) => ({offset: ms / duration, scale: `${1 / sx} ${1 / sy}`, transformOrigin: '0 0'}));
      for (const child of element.children) {
        if (!child.hidden && child.getClientRects().length) animations.push(child.animate(counter, {duration, easing: 'linear'}));
        if (animations.length >= 17) break;
      }
    }
    const record = {from: origin, to, velocity, key, visible: true, animations};
    surfaces.set(element, record);
    if (heldSurfaces.has(element)) animations.forEach(hold);
    animation.onfinish = () => {
      if (surfaces.get(element) !== record) return;
      animations.forEach(item => item.cancel());
      if (!record.visible) surfaces.delete(element);
      else { record.from = to; record.velocity = [0, 0, 0, 0]; record.animations = []; }
      settled?.();
    };
  }

  // pause() only takes effect at the next frame, so a busy frame let a held surface keep springing under the pen. Setting the
  // time completes the pause at once (8.6).
  function hold(animation) { animation.pause(); animation.currentTime = animation.currentTime; }

  function releaseRange(id) {
    const elements = rangeContacts.get(id);
    if (!elements) return;
    rangeContacts.delete(id);
    for (const element of elements) {
      const contacts = heldSurfaces.get(element);
      contacts?.delete(id);
      if (!contacts?.size) {
        heldSurfaces.delete(element);
        surfaces.get(element)?.animations.forEach(animation => animation.play());
      }
    }
  }
  window.addEventListener('pointerdown', event => {
    releaseRange(event.pointerId);
    if (!enabled() || !event.target.matches?.('input[type="range"]')) return;
    const elements = [];
    for (let element = event.target.closest('.motion-surface'); element; element = element.parentElement?.closest('.motion-surface')) {
      if (!surfaces.has(element)) continue;
      const contacts = heldSurfaces.get(element) || new Set(); contacts.add(event.pointerId); heldSurfaces.set(element, contacts);
      surfaces.get(element).animations.forEach(hold); elements.push(element);
    }
    if (elements.length) rangeContacts.set(event.pointerId, elements);
  }, true);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) window.addEventListener(type, event => releaseRange(event.pointerId), true);
  window.addEventListener('blur', () => { for (const id of rangeContacts.keys()) releaseRange(id); });

  function bounds(element) {
    const record = surfaces.get(element);
    if (!record?.visible) return element.getBoundingClientRect();
    const [x, y, w, h] = record.to, [fx, fy, fw, fh] = record.from;
    return {left: Math.min(x, fx), top: Math.min(y, fy), right: Math.max(x + w, fx + fw), bottom: Math.max(y + h, fy + fh)};
  }

  function reveal(element, distance = 6, duration = 200) {
    if (!element || !enabled() || !rendered(element)) return;
    const previous = contents.get(element), style = previous && getComputedStyle(element);
    const opacity = style ? style.opacity : 0;
    const y = style && style.transform !== 'none' ? new DOMMatrixReadOnly(style.transform).m42 : distance;
    previous?.finish();
    const animation = element.animate([{opacity, transform: `translateY(${y}px)`}, {opacity: 1, transform: 'none'}], {duration, easing});
    const finish = () => {
      if (contents.get(element)?.animation !== animation) return;
      animation.cancel(); contents.delete(element);
      for (const type of ['pointerdown', 'wheel', 'keydown']) element.removeEventListener(type, finish, true);
    };
    contents.set(element, {animation, finish});
    animation.onfinish = finish;
    for (const type of ['pointerdown', 'wheel', 'keydown']) element.addEventListener(type, finish, {capture: true, once: true});
  }
  window.NotesMotion = {capture, settle, surface, reveal, bounds};
  const dialogSizes = new ResizeObserver(entries => {
    for (const {target} of entries) surface(target, [target.offsetLeft, target.offsetTop, target.offsetWidth, target.offsetHeight].join('/'));
  });
  document.querySelectorAll('dialog').forEach(dialog => dialogSizes.observe(dialog));
})();
