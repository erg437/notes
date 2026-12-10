(function () {
  'use strict';
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const easing = 'cubic-bezier(.23, 1, .32, 1)';
  const enabled = () => !preference.matches && document.documentElement.dataset.motion !== 'off';

  function stopAll() {
    for (const animation of active.values()) animation.cancel();
    active.clear();
  }
  preference.addEventListener('change', () => { if (!enabled()) stopAll(); });
  new MutationObserver(() => { if (!enabled()) stopAll(); })
    .observe(document.documentElement, {attributes: true, attributeFilter: ['data-motion']});

  function visible(element, rect) {
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight &&
      rect.right > 0 && rect.left < innerWidth && !element.closest('[hidden], .is-placeholder');
  }

  function capture(container, selector, key) {
    if (!enabled() || !container?.getClientRects().length) return null;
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
    for (const element of container.querySelectorAll(selector)) {
      const from = positions.get(element.dataset[key]);
      active.get(element)?.cancel();
      active.delete(element);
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
  window.NotesMotion = {capture, settle};
})();
