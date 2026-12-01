/* Touch diagnostics. Does nothing unless the address has ?debug=touch (or localStorage notes-touch-debug is "1").
   Shows a small panel with the live touch state and a rolling log of every pointer, touch, wheel, scroll and zoom event, with a
   Copy button, so a pinch that misbehaves on a real device can be read back exactly. It records no notebook content. */
(function () {
  // ?debug=touch anywhere in the address (also after the #, where it lands when typed on the end of a notebook's address), or the
  // Touch diagnostics switch in Settings → Labs, which needs no typing.
  var on = /debug=touch\b/.test(location.href);
  try { if (on) localStorage.setItem('notes-touch-debug', '1'); else if (/debug=off\b/.test(location.href)) localStorage.removeItem('notes-touch-debug'); else on = localStorage.getItem('notes-touch-debug') === '1'; } catch (error) { /* storage blocked */ }
  function wireSwitch() {
    var box = document.getElementById('touchDebug'); if (!box) return;
    box.checked = on;
    box.addEventListener('change', function () {
      try { if (box.checked) localStorage.setItem('notes-touch-debug', '1'); else localStorage.removeItem('notes-touch-debug'); } catch (error) { /* storage blocked */ }
      location.replace(location.pathname + location.hash); // reload without any ?debug in the address
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireSwitch); else wireSwitch();
  if (!on) return;
  var log = [], t0 = performance.now(), pointers = new Map(), touchesNow = 0, lastZoom = null;
  var panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:2147483647;width:min(460px,94vw);max-height:46vh;overflow:hidden;background:rgba(10,12,20,.88);color:#cfe8ff;font:11px/1.35 ui-monospace,Consolas,monospace;padding:6px 8px;border-radius:8px;pointer-events:none;white-space:pre;';
  var state = document.createElement('div'), lines = document.createElement('div');
  var bar = document.createElement('div'); bar.style.cssText = 'position:fixed;left:6px;bottom:calc(46vh + 12px);z-index:2147483647;display:flex;gap:6px;';
  function button(label, fn) { var b = document.createElement('button'); b.textContent = label; b.style.cssText = 'font:12px system-ui;padding:6px 10px;border-radius:6px;border:1px solid #fff5;background:#223;color:#fff;'; b.addEventListener('click', fn); bar.appendChild(b); }
  panel.append(state, lines);
  function ms() { return Math.round(performance.now() - t0); }
  function round(n) { return typeof n === 'number' ? Math.round(n * 100) / 100 : n; }
  function describe(el) {
    if (!el || !el.tagName) return String(el);
    var s = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '');
    return s;
  }
  function scroller() { return document.querySelector('.canvas-scroller'); }
  function snapshot() {
    var s = scroller(), vv = window.visualViewport, sheet = document.getElementById('pageSheet');
    return {
      scrollTop: s && Math.round(s.scrollTop), scrollLeft: s && Math.round(s.scrollLeft), sheetW: sheet && Math.round(sheet.getBoundingClientRect().width),
      vvScale: vv && round(vv.scale), vvX: vv && Math.round(vv.offsetLeft), vvY: vv && Math.round(vv.offsetTop), layout: s && s.dataset.layout,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, dpr: round(window.devicePixelRatio), doc: Math.round(document.documentElement.scrollTop + document.body.scrollTop)
    };
  }
  function add(kind, text) {
    var line = ms() + ' ' + kind + ' ' + text;
    log.push(line); if (log.length > 600) log.shift();
    render();
  }
  var renderQueued = false;
  function render() {
    if (renderQueued) return; renderQueued = true;
    requestAnimationFrame(function () {
      renderQueued = false;
      var snap = snapshot(), s = scroller();
      state.textContent = 'ptrs ' + pointers.size + ' [' + Array.from(pointers.entries()).map(function (e) { return e[0] + ':' + e[1]; }).join(' ') + ']  touches ' + touchesNow + '  maxTP ' + navigator.maxTouchPoints + '\n' +
        'top ' + snap.scrollTop + ' left ' + snap.scrollLeft + ' sheetW ' + snap.sheetW + ' layout ' + snap.layout + ' dpr ' + snap.dpr + '\n' +
        'visualViewport scale ' + snap.vvScale + ' at ' + snap.vvX + ',' + snap.vvY + '  docScroll ' + snap.doc + '\n' +
        'last zoom ' + (lastZoom || '-') + '\n--';
      lines.textContent = log.slice(-9).join('\n');
    });
  }
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'gotpointercapture'].forEach(function (type) {
    window.addEventListener(type, function (e) {
      if (type === 'pointerdown') pointers.set(e.pointerId, e.pointerType[0] + (e.isPrimary ? 'P' : ''));
      if (type === 'pointerup' || type === 'pointercancel') pointers.delete(e.pointerId);
      if (type === 'pointermove' && e.pointerType === 'touch' && log.length && /pointermove/.test(log[log.length - 1]) && log[log.length - 1].indexOf(' id' + e.pointerId + ' ') >= 0 && Math.random() < .75) { render(); return; } // thin out move spam
      add(type.replace('pointer', 'p.').replace('lostpointercapture', 'lostcap').replace('gotpointercapture', 'gotcap'), 'id' + e.pointerId + ' ' + e.pointerType + (e.isPrimary ? ' primary' : '') + (type === 'pointerdown' ? ' btn' + e.button + '/' + e.buttons + ' p' + round(e.pressure) : '') + ' (' + Math.round(e.clientX) + ',' + Math.round(e.clientY) + ') → ' + describe(e.target) + (e.cancelable ? '' : ' nc'));
    }, true);
  });
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (type) {
    window.addEventListener(type, function (e) {
      touchesNow = e.touches.length;
      if (type === 'touchmove' && Math.random() < .8) { render(); return; }
      add(type, 'touches ' + e.touches.length + ' cancelable ' + e.cancelable + ' defaultPrevented ' + e.defaultPrevented);
    }, { capture: true, passive: true });
  });
  window.addEventListener('wheel', function (e) { add('wheel', 'dy ' + round(e.deltaY) + ' ctrl ' + e.ctrlKey + ' (' + Math.round(e.clientX) + ',' + Math.round(e.clientY) + ')'); }, { capture: true, passive: true });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (type) { window.addEventListener(type, function (e) { add(type, 'scale ' + round(e.scale)); }, true); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () { add('vv.resize', 'scale ' + round(window.visualViewport.scale) + ' ' + Math.round(window.visualViewport.width) + 'x' + Math.round(window.visualViewport.height)); });
    window.visualViewport.addEventListener('scroll', function () { add('vv.scroll', 'at ' + Math.round(window.visualViewport.offsetLeft) + ',' + Math.round(window.visualViewport.offsetTop)); });
  }
  var lastTop = null, lastLeft = null;
  function watchScroller() {
    var s = scroller(); if (!s || s.dataset.debugWatched) return;
    s.dataset.debugWatched = '1';
    s.addEventListener('scroll', function () {
      var dTop = Math.round(s.scrollTop) - (lastTop ?? Math.round(s.scrollTop)), dLeft = Math.round(s.scrollLeft) - (lastLeft ?? Math.round(s.scrollLeft));
      lastTop = Math.round(s.scrollTop); lastLeft = Math.round(s.scrollLeft);
      add('scroll', 'top ' + lastTop + ' (' + (dTop >= 0 ? '+' : '') + dTop + ') left ' + lastLeft + ' (' + (dLeft >= 0 ? '+' : '') + dLeft + ')');
    }, { passive: true });
  }
  setInterval(watchScroller, 500);
  // The editor reports each zoom step here.
  window.NotesTouchDebug = {
    zoom: function (info) {
      lastZoom = 'x' + round(info.factor) + ' at (' + Math.round(info.x) + ',' + Math.round(info.y) + ') zoom ' + round(info.from) + '→' + round(info.to);
      add('ZOOM', 'factor ' + round(info.factor) + ' anchor (' + Math.round(info.x) + ',' + Math.round(info.y) + ') pageZoom ' + round(info.from) + '→' + round(info.to) + ' scrollTop ' + info.topFrom + '→' + info.topTo + ' left ' + info.leftFrom + '→' + info.leftTo);
    },
    detail: function (d) {
      var parts = []; Object.keys(d).forEach(function (k) { parts.push(k + ' ' + round(d[k])); });
      add('zoom+', parts.join(' '));
    },
    note: function (kind, text) { add(kind, text); }
  };
  function report() {
    return 'notes touch log ' + new Date().toISOString() + '\nua ' + navigator.userAgent + '\n' + JSON.stringify(snapshot()) + '\n' + log.join('\n');
  }
  button('Copy log', function () {
    var text = report();
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { add('copy', 'copied ' + log.length + ' lines'); }, function () {
      var area = document.createElement('textarea'); area.value = text; area.style.cssText = 'position:fixed;inset:10% 4%;width:92%;height:70%;z-index:2147483647'; document.body.appendChild(area); area.select();
      var close = document.createElement('button'); close.textContent = 'Close'; close.style.cssText = 'position:fixed;top:4%;right:6%;z-index:2147483647;padding:8px'; close.onclick = function () { area.remove(); close.remove(); }; document.body.appendChild(close);
    });
  });
  button('Clear', function () { log.length = 0; render(); });
  button('Hide', function () { panel.style.display = bar.style.display = 'none'; });
  function mount() { document.body.append(panel, bar); add('debug', 'touch debug on; ' + navigator.userAgent.slice(0, 80)); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
