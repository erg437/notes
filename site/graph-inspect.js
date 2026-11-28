(function () {
  'use strict';

  function stepAt(value, span) {
    return Math.max(Math.abs(value) * Number.EPSILON * 256, Math.min(span / 4096, (1 + Math.abs(value)) / 8192));
  }

  // Compare secants at two scales on each available side. A centred difference alone
  // gives a plausible zero at |x| and a very steep "slope" at a jump.
  function axisDerivative(fn, x, y, span, symbolic, allowEndpoint) {
    if (!Number.isFinite(y)) return null;
    var h = stepAt(x, span), k = h / 8;
    if (!(k > 0) || x + k === x || x - k === x) return null;
    var sides = [];
    for (var sign of [-1, 1]) {
      var farX = x + sign * h, nearX = x + sign * k;
      var farY = fn(farX), nearY = fn(nearX);
      if (!Number.isFinite(nearY) && !Number.isFinite(farY)) continue;
      if (!Number.isFinite(nearY) || !Number.isFinite(farY)) return null;
      var far = (farY - y) / (farX - x), near = (nearY - y) / (nearX - x);
      if (!Number.isFinite(far) || !Number.isFinite(near)) return null;
      // Bound cancellation when subtracting a large nonzero ordinate.
      var noise = 8 * Number.EPSILON * Math.max(Math.abs(y), Math.abs(farY), Math.abs(nearY)) / k;
      sides.push({ far: far, near: near, noise: noise });
    }
    if (!sides.length || sides.length === 1 && !allowEndpoint) return null;
    function consistent(slope) {
      return Number.isFinite(slope) && sides.every(function (s) {
        var error = Math.abs(s.near - slope);
        var tolerance = s.noise + 1e-5 * Math.max(Math.abs(slope), Math.abs(s.far), Math.abs(s.near));
        return error <= tolerance || error <= .68 * Math.abs(s.far - slope);
      });
    }
    var oneSided = sides.length === 1;
    if (consistent(symbolic)) return { slope: symbolic, oneSided: oneSided };
    // A continuous vertical tangent has growing secants of one sign, but the
    // ordinate itself still converges. A step retains a finite jump at every scale.
    if (sides.every(function (s) {
      var ratio = s.near / s.far;
      return ratio > 1.35 && ratio < 7.4 && Math.sign(s.near) === Math.sign(sides[0].near) &&
        Math.abs(s.near - s.far) > s.noise;
    })) return { slope: Infinity, oneSided: oneSided };
    if (consistent(0)) return { slope: 0, oneSided: oneSided };
    var estimate = sides.reduce(function (sum, s) { return sum + s.near + (s.near - s.far) / 7; }, 0) / sides.length;
    // Reject jumps or cusps even when their extrapolated slopes happen to cancel.
    if (sides.some(function (s) {
      var tolerance = s.noise + 1e-4 * Math.max(Math.abs(estimate), Math.abs(s.far), Math.abs(s.near));
      return Math.abs(estimate - s.near) > tolerance &&
        Math.abs(s.near - s.far) > .05 * Math.max(Math.abs(s.near), Math.abs(s.far));
    })) return null;
    return consistent(estimate) ? { slope: estimate, oneSided: oneSided } : null;
  }

  function tangentAt(model, point, spec) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
    var x = point.x, y = point.y, xs = spec.xMax - spec.xMin, ys = spec.yMax - spec.yMin;
    if (model.fn) {
      var d = axisDerivative(model.fn, x, model.fn(x), xs, model.derivative ? model.derivative(x) : NaN, true);
      if (!d) return null;
      return Number.isFinite(d.slope) ? { dx: 1, dy: d.slope, oneSided: d.oneSided } : { dx: 0, dy: 1, oneSided: d.oneSided };
    }
    // The tangent of F(x,y)=0 is perpendicular to its gradient. This form also
    // represents vertical tangents and rejects singular intersections.
    var f = model.relation, z = f(x, y);
    var gx = axisDerivative(function (u) { return f(u, y); }, x, z, xs, NaN, false);
    var gy = axisDerivative(function (v) { return f(x, v); }, y, z, ys, NaN, false);
    if (!gx || !gy || !Number.isFinite(gx.slope) || !Number.isFinite(gy.slope)) return null;
    var magnitude = Math.max(Math.abs(gx.slope), Math.abs(gy.slope));
    return magnitude ? { dx: gy.slope / magnitude, dy: -gx.slope / magnitude } : null;
  }

  // Refine a point from the drawn contour on the same branch. The iteration is in
  // viewport units so an unusually tall or wide axis cannot dominate the correction.
  function refineRelation(point, spec, f) {
    if (!point) return null;
    var x = point.x, y = point.y, xs = spec.xMax - spec.xMin, ys = spec.yMax - spec.yMin;
    for (var i = 0; i < 6; i++) {
      var z = f(x, y);
      if (!Number.isFinite(z)) return null;
      if (z === 0) break;
      var hx = stepAt(x, xs), hy = stepAt(y, ys);
      var gx = (f(x + hx, y) - f(x - hx, y)) / (2 * hx) * xs;
      var gy = (f(x, y + hy) - f(x, y - hy)) / (2 * hy) * ys;
      var scale = Math.max(Math.abs(gx), Math.abs(gy));
      if (!Number.isFinite(scale) || scale === 0) return null;
      gx /= scale;
      gy /= scale;
      var correction = (z / scale) / (gx * gx + gy * gy);
      if (!Number.isFinite(correction) || Math.abs(correction) > .035) return null;
      x -= correction * gx * xs;
      y -= correction * gy * ys;
      if (Math.abs(correction) < 1e-11) break;
      if (i === 5) return null;
    }
    if (x < spec.xMin || x > spec.xMax || y < spec.yMin || y > spec.yMax) return null;
    return { x: x, y: y, labels: point.labels };
  }

  // Clip in normalized data space, so horizontal, steep and vertical lines all
  // end at the plot boundary even when the x and y axes have different scales.
  function clipLine(point, direction, spec) {
    if (!direction) return null;
    var xs = spec.xMax - spec.xMin, ys = spec.yMax - spec.yMin;
    var u = (point.x - spec.xMin) / xs, v = (point.y - spec.yMin) / ys;
    var scale = Math.max(Math.abs(direction.dx), Math.abs(direction.dy));
    var du = (direction.dx / scale) / xs, dv = (direction.dy / scale) / ys;
    var norm = Math.max(Math.abs(du), Math.abs(dv));
    if (!(norm > 0) || !Number.isFinite(norm)) return null;
    du /= norm;
    dv /= norm;
    var start = -Infinity, end = Infinity;
    for (var [position, delta] of [[u, du], [v, dv]]) {
      if (delta === 0) {
        if (position < 0 || position > 1) return null;
      } else {
        var a = -position / delta, b = (1 - position) / delta;
        start = Math.max(start, Math.min(a, b));
        end = Math.min(end, Math.max(a, b));
      }
    }
    if (!(start <= end) || !Number.isFinite(start) || !Number.isFinite(end)) return null;
    return [start, end].map(function (t) {
      return { x: spec.xMin + (u + t * du) * xs, y: spec.yMin + (v + t * dv) * ys };
    });
  }

  function curveBreak(fn, x0, y0, x1, y1, ySpan) {
    if (!Number.isFinite(y0)) return false;
    var gap = Math.abs(y1 - y0);
    if (gap < ySpan / 300) return false;
    var mid = x0 + (x1 - x0) / 2, value = fn(mid);
    if (!Number.isFinite(value)) return true;
    // A pole can invert endpoint signs without ever generating a sampled Infinity.
    if (gap > ySpan * 1.75 && Math.abs(value - (y0 / 2 + y1 / 2)) > gap * .62) return true;
    // At a finite jump the distance between the two sides survives repeated
    // bisection. Smooth steep sections rapidly lose that gap.
    for (var i = 0; i < 4; i++) {
      if (Math.max(Math.abs(value - y0), Math.abs(y1 - value)) < gap * .995) return false;
      if (Math.abs(value - y0) > Math.abs(y1 - value)) { x1 = mid; y1 = value; }
      else { x0 = mid; y0 = value; }
      mid = x0 + (x1 - x0) / 2;
      value = fn(mid);
      if (!Number.isFinite(value)) return true;
    }
    return true;
  }

  window.MathpadGraphInspection = { tangentAt: tangentAt, clipLine: clipLine, refineRelation: refineRelation, curveBreak: curveBreak };
})();
