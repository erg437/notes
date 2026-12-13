(function () {
  'use strict';

  function create({
    canvasScroller, pageSheet, zoomLabel, displayMode, getZoom, getPageWidth, setZoom,
    zoomCanvasAt, stopPan, scrollChanged, rememberWidth, repaint, paintReady, finishPaint, save
  }) {
    // Store the anchor in page coordinates and restore it after layout catches up with the requested zoom.
    var zoomPin = null;
    function sheetWidthNow(measured) {
      return displayMode() === 'vertical' ? getPageWidth() || measured : measured;
    }
    var pinFrame = 0, pinFrames = 0;
    function pinSoon() {
      pinFrames = 14; // Layout can take a few frames to catch up at the end of a pinch.
      if (pinFrame) return;
      var step = function () {
        pinFrame = 0;
        pinToAnchor();
        if (--pinFrames > 0) pinFrame = requestAnimationFrame(step);
      };
      pinFrame = requestAnimationFrame(step);
    }
    function zoomScrollTarget() {
      if (!zoomPin || displayMode() === 'canvas') return null;
      var g = zoomPin.geo, width = getPageWidth();
      var left, top;
      if (g && g.modelOk && displayMode() === 'vertical' && width) {
        // Use the pre-pinch geometry and known width while the DOM may still be reporting the scaled size.
        var avail = canvasScroller.clientWidth - g.padL - g.padR;
        left = g.inset + g.padL + Math.max(0, (avail - width) / 2) + zoomPin.fx * width - zoomPin.sx;
        top = g.top + zoomPin.fy * width - zoomPin.sy;
      } else {
        var rect = pageSheet.getBoundingClientRect();
        width = sheetWidthNow(rect.width);
        if (!width) return null;
        left = canvasScroller.scrollLeft + rect.left + zoomPin.fx * width - zoomPin.sx;
        top = canvasScroller.scrollTop + rect.top + zoomPin.fy * width - zoomPin.sy;
      }
      return {
        left: Math.max(0, Math.min(left, canvasScroller.scrollWidth - canvasScroller.clientWidth)),
        top: Math.max(0, Math.min(top, canvasScroller.scrollHeight - canvasScroller.clientHeight))
      };
    }

    function zoomTargetReached(target) {
      return !target || Math.abs(canvasScroller.scrollLeft - target.left) <= 1 && Math.abs(canvasScroller.scrollTop - target.top) <= 1;
    }

    function pinToAnchor() {
      var target = zoomScrollTarget();
      if (zoomTargetReached(target)) return;
      canvasScroller.scrollTo({ left: target.left, top: target.top, behavior: 'instant' });
      scrollChanged();
      if (window.NotesTouchDebug) window.NotesTouchDebug.note('pin', 'want ' + Math.round(target.left) + ',' + Math.round(target.top) + ' got ' + Math.round(canvasScroller.scrollLeft) + ',' + Math.round(canvasScroller.scrollTop) + ' width ' + pageSheet.clientWidth);
    }
    function zoomPinActive() { return zoomPin && performance.now() - zoomPin.t < 700; }
    function releaseZoomPin() {
      if (!zoomPin) return;
      zoomPin = null;
      cancelAnimationFrame(pinFrame);
      pinFrame = pinFrames = 0;
      rememberWidth(sheetWidthNow(pageSheet.clientWidth));
    }

    function zoomAtScreen(factor, screenX, screenY, targetZoom) {
      commitLiveZoom();
      applyZoom(factor, screenX, screenY, targetZoom);
    }

    function applyZoom(factor, screenX, screenY, targetZoom) {
      stopPan();
      if (displayMode() === 'canvas') {
        var bounds = canvasScroller.getBoundingClientRect();
        zoomCanvasAt(factor, screenX - bounds.left, screenY - bounds.top);
        return;
      }
      var oldZoom = getZoom();
      var now = performance.now();
      if (!zoomPin || now - zoomPin.t > 350 || Math.abs(zoomPin.sx - screenX) > 2 || Math.abs(zoomPin.sy - screenY) > 2) {
        var rect = pageSheet.getBoundingClientRect();
        var baseWidth = Math.max(1, sheetWidthNow(rect.width));
        zoomPin = { fx: (screenX - rect.left) / baseWidth, fy: (screenY - rect.top) / baseWidth, sx: screenX, sy: screenY, t: now };
      }
      zoomPin.t = now;
      var debugFrom = window.NotesTouchDebug && { top: Math.round(canvasScroller.scrollTop), left: Math.round(canvasScroller.scrollLeft) };
      var requestedZoom = targetZoom ?? oldZoom * factor;
      var zoom = typeof requestedZoom === 'number' && Number.isFinite(requestedZoom)
        ? Math.min(4, Math.max(.3, requestedZoom)) : oldZoom;
      if (zoom === oldZoom) return;
      setZoom(zoom);
      pinToAnchor();
      pinSoon();
      scrollChanged();
      if (debugFrom) window.NotesTouchDebug.zoom({ factor: factor, x: screenX, y: screenY, from: oldZoom, to: zoom, topFrom: debugFrom.top, topTo: Math.round(canvasScroller.scrollTop), leftFrom: debugFrom.left, leftTo: Math.round(canvasScroller.scrollLeft) });
      repaint();
    }

    // Preview a pinch with a transform. Re-layout and redraw the paper once at the end of the gesture.
    var liveZoom = null, pinchHandoff = null, lastPinchHandoff = -Infinity;
    function liveZoomBy(factor, screenX, screenY, idleMs) {
      if (displayMode() === 'canvas') { zoomAtScreen(factor, screenX, screenY); return; }
      if (pinchHandoff) commitLiveZoom();
      if (!liveZoom) {
        var rect = pageSheet.getBoundingClientRect();
        var ox = screenX - rect.left, oy = screenY - rect.top;
        var width = Math.max(1, sheetWidthNow(rect.width));
        liveZoom = {
          scale: 1, base: getZoom(), sx: screenX, sy: screenY, fx: ox / width, fy: oy / width,
          overflow: canvasScroller.style.overflow, timer: 0, geo: null
        };
        if (displayMode() === 'vertical') {
          var style = getComputedStyle(canvasScroller), padL = parseFloat(style.paddingLeft) || 0, padR = parseFloat(style.paddingRight) || 0;
          var board = canvasScroller.getBoundingClientRect(), inset = board.left + canvasScroller.clientLeft;
          var avail = canvasScroller.clientWidth - padL - padR;
          var modelled = inset + padL + Math.max(0, (avail - width) / 2);
          liveZoom.geo = { top: rect.top + canvasScroller.scrollTop, inset: inset, padL: padL, padR: padR,
            modelOk: Math.abs(rect.left + canvasScroller.scrollLeft - modelled) < 2 };
        }
        pageSheet.style.transformOrigin = ox + 'px ' + oy + 'px';
        pageSheet.style.willChange = 'transform';
        canvasScroller.style.overflow = 'hidden'; // the scaled page must not add or remove scrollbars (and so resize the layout) mid-pinch
      }
      liveZoom.scale = Math.min(4 / liveZoom.base, Math.max(.3 / liveZoom.base, liveZoom.scale * factor));
      pageSheet.style.transform = 'scale(' + liveZoom.scale.toFixed(4) + ')';
      zoomLabel.textContent = Math.round(liveZoom.base * liveZoom.scale * 100) + '%';
      clearTimeout(liveZoom.timer);
      if (idleMs) liveZoom.timer = setTimeout(settleLiveZoom, idleMs);
    }
    function takeLiveZoom() {
      var z = liveZoom;
      if (!z) return null;
      liveZoom = null;
      clearTimeout(z.timer);
      pageSheet.style.transform = '';
      pageSheet.style.transformOrigin = '';
      pageSheet.style.willChange = '';
      canvasScroller.style.overflow = z.overflow;
      return z;
    }

    function applyLiveZoom() {
      var z = takeLiveZoom();
      if (!z) return;
      zoomPin = { fx: z.fx, fy: z.fy, sx: z.sx, sy: z.sy, t: performance.now(), geo: z.geo };
      applyZoom(1, z.sx, z.sy, z.base * z.scale);
      // Keep the real width, scroll position and ink paint in the same update, including on browsers without scoped snapshots.
      finishPaint();
      save();
    }

    function cancelPinchHandoff() {
      var handoff = pinchHandoff;
      if (!handoff) return;
      pinchHandoff = null;
      lastPinchHandoff = performance.now();
      handoff.complete?.();
      handoff.transition?.skipTransition();
      canvasScroller.classList.remove('pinch-handoff');
    }

    function pinchHandoffAffectsInput() {
      return pinchHandoff || performance.now() - lastPinchHandoff < 150;
    }

    function commitLiveZoom() {
      var settling = pinchHandoff && !liveZoom;
      cancelPinchHandoff();
      if (settling) pinToAnchor();
      else applyLiveZoom();
    }

    function pinchPaintReady() {
      var width = getPageWidth();
      return pageSheet.clientWidth === width && Math.abs(pageSheet.getBoundingClientRect().width - width) <= 1 &&
        zoomTargetReached(zoomScrollTarget()) && paintReady();
    }

    function awaitPinchPaint(handoff) {
      return new Promise(function (resolve) {
        var frame, timer, previous;
        function complete() {
          cancelAnimationFrame(frame);
          clearTimeout(timer);
          handoff.complete = null;
          resolve();
        }
        function check() {
          // The viewport can gain a scrollbar or clamp its scroll position while the real paper is laid out.
          pinToAnchor();
          var geometry = [canvasScroller.clientWidth, canvasScroller.clientHeight, canvasScroller.scrollLeft, canvasScroller.scrollTop].join(',');
          if (geometry === previous && pinchPaintReady()) { complete(); return; }
          previous = geometry;
          frame = requestAnimationFrame(check);
        }
        handoff.complete = complete;
        // A cold or unavailable PDF must never hold the viewport indefinitely, so the hold ends after 220 ms. While the
        // scroll position itself has not arrived yet, though, letting go would show the page in the wrong place, so the
        // hold continues for that, up to 900 ms in all (8.8).
        var begun = performance.now();
        timer = setTimeout(function expire() {
          if (!zoomTargetReached(zoomScrollTarget()) && performance.now() - begun < 900) { pinToAnchor(); timer = setTimeout(expire, 40); return; }
          complete();
        }, 220);
        frame = requestAnimationFrame(check);
      });
    }

    function settleLiveZoom() {
      if (!liveZoom || pinchHandoff) return;
      if (!canvasScroller.startViewTransition || document.hidden || Math.abs(liveZoom.scale - 1) < .001) {
        applyLiveZoom();
        return;
      }
      // Keep the browser's last painted notebook frame while the real layout and its tiles settle.
      // The scope is the viewport so the header, dock and menus stay live.
      var handoff = { zoom: liveZoom };
      pinchHandoff = handoff;
      canvasScroller.classList.add('pinch-handoff');
      try {
        handoff.transition = canvasScroller.startViewTransition(function () {
          if (pinchHandoff !== handoff || liveZoom !== handoff.zoom) return;
          applyLiveZoom();
          return awaitPinchPaint(handoff);
        });
      } catch (error) {
        commitLiveZoom();
        return;
      }
      var finish = function () {
        if (pinchHandoff !== handoff) return;
        cancelPinchHandoff();
        if (liveZoom === handoff.zoom) applyLiveZoom();
      };
      handoff.transition.ready.catch(function () { /* The zoom still commits if the browser skips a snapshot. */ });
      handoff.transition.finished.then(finish, finish);
    }

    function discardLiveZoom() {
      cancelPinchHandoff();
      takeLiveZoom();
    }

    return {
      zoomAtScreen, liveZoomBy, settleLiveZoom, commitLiveZoom, discardLiveZoom,
      releaseZoomPin, zoomPinActive, pinToAnchor, pinchHandoffAffectsInput,
      get previewing() { return Boolean(liveZoom); },
      get handingOff() { return Boolean(pinchHandoff); }
    };
  }

  window.NotesPaperViewport = { create };
})();
