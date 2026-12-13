/* How the app adapts to a pen and fingers (written for a touch-screen laptop with a stylus).

   1. Sliders follow a pen or a finger.
   On a touch screen laptop the browser can treat a pen or finger drag on a slider as the start of a
   scroll, so the value stops moving after the first touch. Every range input in the app is driven
   here instead: the value follows the pointer from the moment it touches the track, and the slider
   fires the same input and change events a mouse would. Mouse and keyboard keep the browser's own
   behaviour.

   2. Opening a dialog with a pen or finger does not bring up the on-screen keyboard.
   A dialog normally puts the cursor in its first text field, and on a touch screen the system
   keyboard then slides up over the page. When the dialog was opened by pen or touch, focus goes to
   the dialog instead; tapping the field still opens the keyboard. */
(function () {
  'use strict';
  var active = null;

  // Horizontal sliders follow the pointer's x; vertical ones (the tool strip beside a side toolbar) follow its y.
  function valueAt(slider, event) {
    var rect = slider.getBoundingClientRect();
    var min = Number(slider.min || 0), max = Number(slider.max || 100);
    var step = slider.step === 'any' ? 0 : Number(slider.step || 1);
    var style = getComputedStyle(slider), vertical = style.writingMode.indexOf('vertical') === 0;
    var span = vertical ? rect.height : rect.width;
    var ratio = span ? Math.min(1, Math.max(0, ((vertical ? event.clientY - rect.top : event.clientX - rect.left)) / span)) : 0;
    if (style.direction === 'rtl') ratio = 1 - ratio;
    var value = min + ratio * (max - min);
    if (step) value = min + Math.round((value - min) / step) * step;
    // Let the range input apply its own step base, including fractional minima.
    return String(Math.min(max, Math.max(min, value)));
  }

  function setValue(slider, value) {
    var previous = slider.value;
    slider.value = value;
    if (slider.value === previous) return;
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  }

  document.addEventListener('pointerdown', function (event) {
    var slider = event.target;
    if (event.pointerType === 'mouse' || !(slider instanceof HTMLInputElement) || slider.type !== 'range' || slider.disabled) return;
    event.preventDefault();
    if (active) return;
    active = { slider: slider, id: event.pointerId, start: slider.value };
    try { slider.setPointerCapture(event.pointerId); } catch (error) { /* Capture is optional; window listeners still follow. */ }
    slider.focus({ preventScroll: true });
    setValue(slider, valueAt(slider, event));
  }, true);

  window.addEventListener('pointermove', function (event) {
    if (!active || event.pointerId !== active.id) return;
    event.preventDefault();
    setValue(active.slider, valueAt(active.slider, event));
  }, { capture: true, passive: false });

  function finish(event) {
    if (!active || event.pointerId !== active.id) return;
    var slider = active.slider, changed = slider.value !== active.start;
    active = null;
    if (changed) slider.dispatchEvent(new Event('change', { bubbles: true }));
  }
  window.addEventListener('pointerup', finish, true);
  window.addEventListener('pointercancel', finish, true);
  window.addEventListener('lostpointercapture', finish, true);
  window.addEventListener('blur', function () { if (active) finish({ pointerId: active.id }); });

  // ---- 2. no keyboard on open ----
  var lastPointer = 'mouse', pressed = null, opened = 0;
  document.addEventListener('pointerdown', function (event) { lastPointer = event.pointerType || 'mouse'; pressed = event.target; }, true);
  document.addEventListener('keydown', function () { lastPointer = 'keyboard'; }, true);
  var showModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    opened = performance.now();
    var result = showModal.apply(this, arguments);
    guard(document.activeElement);
    return result;
  };
  function typing(element) {
    return element && (element.isContentEditable || element.tagName === 'TEXTAREA' ||
      element.tagName === 'INPUT' && !['button', 'checkbox', 'radio', 'range', 'color', 'file', 'submit', 'reset'].includes(element.type));
  }
  function guard(element) {
    if (lastPointer !== 'touch' && lastPointer !== 'pen') return;
    if (performance.now() - opened > 600 || !typing(element)) return;
    if (pressed && (pressed === element || element.contains(pressed) || pressed.closest?.('label')?.contains(element))) return;
    var dialog = element.closest('dialog');
    if (!dialog) return;
    if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');
    element.blur();
    dialog.focus({ preventScroll: true });
  }
  document.addEventListener('focusin', function (event) { guard(event.target); }, true);
})();

/* A scratch pad in Settings. Use the editor's actual filter and renderer,
   with isolated strokes that never enter history, storage or sync. */
window.NotesPenCheck = {
  mount({app, drawInkRegion, penButtonContact}) {
    const get = id => document.getElementById(id);
    const dialog = get('penCheck'), pad = get('penCheckCanvas'), output = get('penCheckResult');
    const controls = dialog.querySelectorAll('[data-check-setting]');
    let strokes = [], contact, frame;
    function draw() {
      frame = 0;
      if (!dialog.open || !pad.clientWidth || !pad.clientHeight) return;
      const w = pad.clientWidth, h = pad.clientHeight, density = Math.min(devicePixelRatio || 1, 2);
      if (pad.width !== Math.round(w*density)) pad.width = Math.round(w*density);
      if (pad.height !== Math.round(h*density)) pad.height = Math.round(h*density);
      drawInkRegion(pad, {x:0,y:0,w,h}, strokes, contact?.stroke, app.paperDark ?? app.darkMode, false);
    }
    function queue() { if (!frame) frame = requestAnimationFrame(draw); }
    const size = new ResizeObserver(queue);
    for (const select of controls) {
      const source = get(select.dataset.checkSetting);
      for (const option of source.options) select.add(new Option(option.label, option.value));
      select.onchange = () => {
        source.value = select.value;
        source.dispatchEvent(new Event('change', {bubbles:true}));
      };
    }
    function clear() {
      contact = null;
      strokes = [];
      output.textContent = 'Ready to write';
      queue();
    }
    get('checkPen').onclick = () => {
      for (const select of controls) select.value = get(select.dataset.checkSetting).value;
      dialog.showModal();
      size.observe(pad);
      clear();
    };
    get('penCheckClear').onclick = clear;
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      size.disconnect();
      clear();
      cancelAnimationFrame(frame);
      frame = 0;
      pad.width = pad.height = 1;
    });

    function point(event, bounds) {
      return {x:event.clientX-bounds.left, y:event.clientY-bounds.top};
    }
    function reportButton() {
      const select = dialog.querySelector('[data-check-setting="penButtonMode"]');
      output.textContent = 'Pen button · '+select.selectedOptions[0].label;
    }
    function finish() {
      if (!contact) return;
      strokes.push(contact.stroke);
      if (strokes.length > 80) strokes.shift();
      contact = null;
      queue();
    }
    pad.addEventListener('contextmenu', e=>e.preventDefault());
    pad.addEventListener('pointerdown', event => {
      if (contact && event.pointerType !== 'pen') return;
      finish();
      if (penButtonContact(event)) { reportButton(); return; }
      if (event.button !== 0) return;
      const touch = event.pointerType === 'touch';
      if (touch && app.fingerMode === 'scroll') { output.textContent = 'Finger · Scroll and zoom'; return; }
      output.textContent = (touch ? 'Finger' : event.pointerType === 'pen' ? 'Pen tip' : 'Mouse')+' · Drawing';
      const start = point(event,pad.getBoundingClientRect());
      pad.setPointerCapture(event.pointerId);
      contact = {
        id:event.pointerId,
        filter:{raw:start,output:start,time:event.timeStamp,vx:0,vy:0},
        stroke:{mode:'pen',style:app.penStyle,color:app.color,width:app.size,smooth:app.smoothing,points:[start]}
      };
      queue();
    });
    function move(event) {
      if (penButtonContact(event)) { finish(); reportButton(); return; }
      if (contact?.id !== event.pointerId) return;
      const rect = pad.getBoundingClientRect(), points = contact.stroke.points;
      const end = event.type === 'pointerup';
      for (const e of [...(event.getCoalescedEvents?.() || []),event]) {
        const p = NotesInkGeometry.filterSample(contact.filter,point(e,rect),e.timeStamp,app.stabilization,1,end && e===event);
        const last = points.at(-1);
        if (Math.hypot(last.x-p.x,last.y-p.y) > (end ? .03 : .22)) points.push(p);
      }
      queue();
    }
    pad.addEventListener('pointermove', move);
    pad.addEventListener('pointerup', e=>{ if (e.pointerId===contact?.id) { move(e); finish(); } });
    for (const type of ['lostpointercapture','pointercancel']) {
      pad.addEventListener(type, e=>{ if (e.pointerId===contact?.id) finish(); });
    }
    window.addEventListener('blur', finish);
  }
};
