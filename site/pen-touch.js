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
