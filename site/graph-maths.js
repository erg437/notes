/* Graph maths: default ranges, fitting and zooming the view, roots, areas and tracing implicit relations. Pure functions of the graph spec; editor.js imports them. */
(function () {
  'use strict';
  // The plot area inside a graph card, in card pixels (the card is 600 × 310).
  var GRAPH_PLOT = { x: 49, y: 14, w: 533, h: 267 };

  var CURVE_NAMES = ['g', 'h', 'k'];
  function graphFormulaLatex(spec, model) {
    if (model.relation) return model.formulaLatex;
    var others = (model.others || []).map(function (other, i) { return ',\\quad ' + CURVE_NAMES[i] + '(x) = ' + other.formulaLatex; }).join('');
    return spec.timeAxis ? '\\mathrm{Time}\\ (t)\\quad ' + model.formulaLatex.replace(/\bx\b/g, 't') :
      'f(x) = ' + model.formulaLatex + others;
  }

  function evaluateCompiled(code, x, params, y) {
    try {
      var value = code.evaluate({ x: x, y: y, a: params.a, b: params.b, c: params.c, pi: Math.PI, e: Math.E, tau: Math.PI * 2 });
      return typeof value === 'number' && Number.isFinite(value) ? value : NaN;
    } catch (error) { return NaN; }
  }

  function niceStep(range, ticks) {
    var rough = Math.abs(range) / Math.max(1, ticks);
    var power = Math.pow(10, Math.floor(Math.log10(rough)));
    var fraction = rough / power;
    var step = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
    return step * power;
  }

  function findRoots(fn, min, max, steps) {
    var roots = [];
    var count = steps || 300;
    var lastX = min;
    var lastY = fn(lastX);
    var distance = (max - min) / count;
    var zero = 1e-10;
    if (Math.abs(lastY) < zero && Math.abs(fn(min + distance)) >= zero) roots.push(lastX);
    for (var i = 1; i <= count; i += 1) {
      var x = min + (max - min) * i / count;
      var y = fn(x);
      if (Math.abs(y) < zero && (Math.abs(lastY) >= zero || Math.abs(fn(x + distance)) >= zero)) roots.push(x);
      if (Number.isFinite(lastY) && Number.isFinite(y) && lastY * y < 0) {
        var left = lastX, right = x, fl = lastY;
        for (var j = 0; j < 32; j += 1) {
          var mid = left + (right - left) / 2;
          var fm = fn(mid);
          if (!Number.isFinite(fm)) break;
          if (fl * fm <= 0) right = mid;
          else { left = mid; fl = fm; }
        }
        var candidate = (left + right) / 2;
        var candidateY = fn(candidate);
        if (Number.isFinite(candidateY) && Math.abs(candidateY) < 1e-4) roots.push(candidate);
      }
      lastX = x; lastY = y;
    }
    return roots.filter(function (root, index) {
      return index === 0 || Math.abs(root - roots[index - 1]) >= distance * .2;
    });
  }

  function unwrappedGraphNode(node) {
    while (node.isParenthesisNode) node = node.content;
    return node;
  }

  function graphConstant(node, params) {
    var containsX = false;
    node.traverse(function (part) { if (part.isSymbolNode && part.name === 'x') containsX = true; });
    return containsX ? NaN : evaluateCompiled(node.compile(), 0, params);
  }

  function scaledGraphNode(node, params) {
    node = unwrappedGraphNode(node);
    if (node.isOperatorNode && node.args.length === 1 && (node.op === '+' || node.op === '-')) {
      var signed = scaledGraphNode(node.args[0], params);
      return { scale: node.op === '-' ? -signed.scale : signed.scale, node: signed.node };
    }
    if (node.isOperatorNode && (node.op === '*' || node.op === '/')) {
      var divisor = graphConstant(node.args[1], params);
      if (node.op === '/' && divisor && Number.isFinite(divisor)) {
        var numerator = scaledGraphNode(node.args[0], params);
        return { scale: numerator.scale / divisor, node: numerator.node };
      }
      if (node.op === '*') {
        for (var i = 0; i < 2; i += 1) {
          var scale = i === 1 ? divisor : graphConstant(node.args[0], params);
          if (!Number.isFinite(scale)) continue;
          var rest = scaledGraphNode(node.args[1 - i], params);
          return { scale: scale * rest.scale, node: rest.node };
        }
      }
    }
    return { scale: 1, node: node };
  }

  function graphWave(node, params) {
    var outer = scaledGraphNode(node, params), core = outer.node;
    var quotient = core.isOperatorNode && core.op === '/';
    var numerator = quotient ? scaledGraphNode(core.args[0], params) : outer;
    var wave = numerator.node;
    if (!wave.isFunctionNode || !['sin', 'cos'].includes(wave.fn.name) || wave.args.length !== 1) return null;
    var argument = scaledGraphNode(wave.args[0], params);
    if (!argument.node.isSymbolNode || argument.node.name !== 'x') return null;
    if (!quotient) return { kind: wave.fn.name, amplitude: numerator.scale, frequency: argument.scale };
    var denominator = scaledGraphNode(core.args[1], params);
    if (wave.fn.name !== 'sin' || !denominator.node.isSymbolNode || denominator.node.name !== 'x' || !denominator.scale) return null;
    return { kind: 'sinc', amplitude: outer.scale * numerator.scale / denominator.scale, frequency: argument.scale };
  }

  function estimateIntegral(fn, from, to) {
    if (!Number.isFinite(from) || !Number.isFinite(to)) return NaN;
    if (from === to) return 0;
    if (to < from) return -estimateIntegral(fn, to, from);
    // Open quadrature avoids evaluating integrable singularities at endpoints.
    var evaluations = 0;
    function quadrature(integrand, a, b) {
      evaluations += 3;
      var half = (b - a) / 2, mid = a + half, offset = Math.sqrt(.6) * half;
      return half / 9 * (5 * integrand(mid - offset) + 8 * integrand(mid) + 5 * integrand(mid + offset));
    }
    function integrate(integrand, a, b, coarse, budget, depth) {
      var mid = a + (b - a) / 2;
      var left = quadrature(integrand, a, mid), right = quadrature(integrand, mid, b);
      var fine = left + right;
      if (!Number.isFinite(fine) || evaluations > 16000) return NaN;
      if (Number.isFinite(coarse) && Math.abs(fine - coarse) <= budget + Math.abs(fine) * 2e-8) return fine;
      if (depth === 0 || mid === a || mid === b) return NaN;
      return integrate(integrand, a, mid, left, budget * .66, depth - 1) +
        integrate(integrand, mid, b, right, budget * .66, depth - 1);
    }
    function integrateSegment(left, right) {
      var midpoint = left + (right - left) / 2;
      if (Number.isFinite(fn(left)) && Number.isFinite(fn(right))) {
        return integrate(fn, left, right, quadrature(fn, left, right), 1e-8, 21);
      }
      if (!Number.isFinite(fn(midpoint))) return NaN;
      var span = right - left;
      // Smooth the steep behaviour at an open endpoint before sampling.
      function substituted(t) {
        var angle = Math.PI * t / 2;
        var x = t <= .5 ? left + span * Math.sin(angle) ** 2 : right - span * Math.cos(angle) ** 2;
        return fn(x) * span * Math.PI / 2 * Math.sin(Math.PI * t);
      }
      return integrate(substituted, 0, 1, quadrature(substituted, 0, 1), 1e-8, 21);
    }
    var total = 0, segments = 12;
    for (var i = 0; i < segments; i += 1) {
      var a = from + (to - from) * i / segments, b = from + (to - from) * (i + 1) / segments;
      var estimate = integrateSegment(a, b);
      if (!Number.isFinite(estimate)) return NaN;
      total += estimate;
    }
    return total;
  }

  function graphAreaBounds(spec) {
    return [spec.areaLeftInfinite ? -Infinity : Number(spec.areaFrom), spec.areaRightInfinite ? Infinity : Number(spec.areaTo)];
  }

  function estimateGraphArea(fn, bounds, wave) {
    var [from, to] = bounds;
    var absolute = function (x) { return Math.abs(fn(x)); };
    if (Number.isFinite(from) && Number.isFinite(to)) {
      var total = estimateIntegral(absolute, Math.min(from, to), Math.max(from, to));
      var signed = Number.isFinite(total) ? estimateIntegral(fn, from, to) : NaN;
      if (total && Math.abs(signed) < 1e-12 * total) signed = 0;
      return { signed: signed, total: total };
    }

    if (wave && Number.isFinite(wave.amplitude) && Number.isFinite(wave.frequency)) {
      if (!wave.amplitude || !wave.frequency && wave.kind !== 'cos') return { signed: 0, total: 0 };
      if (wave.kind === 'sinc') {
        // Each tail converges by the Dirichlet integral. The absolute integral diverges.
        var half = wave.amplitude * Math.sign(wave.frequency) * Math.PI / 2;
        var signed = from === -Infinity && to === Infinity ? 2 * half :
          from === -Infinity ? half + estimateIntegral(fn, 0, to) : half - estimateIntegral(fn, 0, from);
        return { signed: signed, total: Infinity, exactSigned: (from === -Infinity && to === Infinity) || from === 0 || to === 0 };
      }
      return { signed: NaN, total: Infinity, divergent: true };
    }

    function tail(integrand, start, direction) {
      var total = 0, stable = 0, length = Math.max(1, Math.abs(start) / 2);
      for (var i = 0; i < 29; i += 1) {
        var end = start + direction * length;
        var increment = estimateIntegral(integrand, Math.min(start, end), Math.max(start, end));
        if (!Number.isFinite(increment)) return NaN;
        total += increment;
        stable = Math.abs(increment) <= 2e-7 * Math.max(1, Math.abs(total)) ? stable + 1 : 0;
        if (stable === 3) return total;
        start = end;
        length *= 2;
      }
      return NaN;
    }

    function integrateTails(integrand) {
      if (from === -Infinity && to === Infinity) return tail(integrand, 0, -1) + tail(integrand, 0, 1);
      if (from === -Infinity && Number.isFinite(to)) return tail(integrand, to, -1);
      if (to === Infinity && Number.isFinite(from)) return tail(integrand, from, 1);
      return NaN;
    }
    var totalArea = integrateTails(absolute);
    return { signed: Number.isFinite(totalArea) ? integrateTails(fn) : NaN, total: totalArea };
  }

  function traceRelation(spec, relation) {
    var columns = 80, rows = 62;
    var xStep = (spec.xMax - spec.xMin) / columns, yStep = (spec.yMax - spec.yMin) / rows;
    var samples = Array.from({ length: rows + 1 }, function (_, row) {
      return Array.from({ length: columns + 1 }, function (_, col) {
        var x = spec.xMin + col * xStep, y = spec.yMin + row * yStep;
        return { x: x, y: y, value: relation(x, y) };
      });
    });
    function crossing(a, b) {
      if (a.value === 0) return a;
      if (b.value === 0) return b;
      var weight = Math.abs(a.value) / 2, other = Math.abs(b.value) / 2;
      var t = weight / (weight + other);
      var point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      var value = relation(point.x, point.y);
      return Number.isFinite(value) && Math.abs(value) <= Math.max(Math.abs(a.value), Math.abs(b.value)) ? point : null;
    }
    var segments = [];
    for (var row = 0; row < rows; row += 1) {
      for (var col = 0; col < columns; col += 1) {
        var corners = [samples[row][col], samples[row][col + 1], samples[row + 1][col + 1], samples[row + 1][col]];
        if (corners.some(function (corner) { return !Number.isFinite(corner.value); })) continue;
        var crossings = [];
        corners.forEach(function (corner, i) {
          var next = corners[(i + 1) % 4];
          if ((corner.value >= 0) === (next.value >= 0)) return;
          var point = crossing(corner, next);
          if (point) crossings.push(point);
        });
        if (crossings.length === 2) segments.push(crossings);
        if (crossings.length === 4) {
          var centre = relation(corners[0].x + xStep / 2, corners[0].y + yStep / 2);
          if ((centre >= 0) === (corners[0].value >= 0)) segments.push(crossings.slice(0, 2), crossings.slice(2));
          else segments.push([crossings[0], crossings[3]], crossings.slice(1, 3));
        }
      }
    }
    return segments;
  }

  function nearestRelationPoint(point, view) {
    var nearest = null, best = 18 / point.scale;
    view.relationSegments.forEach(function (segment) {
      var [a, b] = segment;
      var ax = view.px(a.x), ay = view.py(a.y), dx = view.px(b.x) - ax, dy = view.py(b.y) - ay;
      var t = Math.max(0, Math.min(1, ((point.x - ax) * dx + (point.y - ay) * dy) / (dx * dx + dy * dy || 1)));
      var distance = Math.hypot(point.x - ax - dx * t, point.y - ay - dy * t);
      if (distance >= best) return;
      best = distance;
      nearest = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, labels: ['Relation'] };
    });
    return nearest;
  }

  function validGraphRange(spec) {
    function axis(min, max) {
      var span = max - min;
      var scale = Math.max(Math.abs(min), Math.abs(max));
      // Keep adjacent samples and grid ticks distinguishable at the current zoom.
      return Number.isFinite(scale) && scale < 1e100 && span > Math.max(1e-16, scale * Number.EPSILON * 128);
    }
    return axis(spec.xMin, spec.xMax) && axis(spec.yMin, spec.yMax);
  }

  function graphDefaults(saved) {
    var defaults = {
      hoverInspect: true, hoverTangent: false, expression: 'x^2 - 4', roots: true, yIntercept: true, turning: true,
      tangentX: 1, areaFrom: -2, areaTo: 2, areaLeftInfinite: false, areaRightInfinite: false, xMin: -6, xMax: 6, yMin: -6, yMax: 8,
      params: { a: 1, b: 0, c: 0 }
    };
    var spec = Object.assign({}, defaults, saved);
    spec.params = Object.assign({}, defaults.params, spec.params);
    ['xMin', 'xMax', 'yMin', 'yMax'].forEach(function (key) { spec[key] = Number(spec[key]); });
    return spec;
  }

  function legacyAutoRange(spec, model) {
    var wide = fitGraphRanges(spec, model, true);
    return ['xMin', 'xMax', 'yMin', 'yMax'].every(function (key) {
      return Math.abs(spec[key] - wide[key]) <= 1e-5 * Math.max(1, Math.abs(wide[key]));
    });
  }

  // Where a graph's roots, turning points and y-intercept are, even far from the origin, within +-300. A graph with a few of them
  // outside the usual -6 to 6 window (x^2 - 4000, (x - 30)^2, x^2 - 40x + 300) is framed around them, so the interesting part is on
  // screen instead of an unlabelled slope; one with many (a wave) keeps the usual window. A function defined only for positive x
  // (ln x, sqrt x) is framed so its curve fills the view instead of half of it.
  function frameInterestingPoints(fitted, model) {
    var keys = [];
    try {
      // Only real crossings count: e^x gets very close to zero on the left but never crosses it.
      keys = findRoots(model.fn, -300, 300, 3000).filter(function (x) { var d = Math.max(1e-3, Math.abs(x) * 1e-4); return model.fn(x - d) * model.fn(x + d) < 0; });
      if (model.derivative) keys = keys.concat(findRoots(model.derivative, -300, 300, 3000).filter(function (x) { return model.derivative(x - .001) * model.derivative(x + .001) < 0; }));
    } catch (error) { keys = []; }
    keys = keys.filter(Number.isFinite);
    if (keys.length && keys.length <= 10 && keys.some(function (x) { return Math.abs(x) > 6; })) {
      var near = Math.max.apply(null, keys.map(Math.abs)) <= 150 ? keys.concat([0]) : keys;
      var lo = Math.min.apply(null, near), hi = Math.max.apply(null, near), pad = Math.max(2, (hi - lo) * .3);
      fitted.xMin = lo - pad; fitted.xMax = hi + pad;
      return;
    }
    var left = 0, right = 0;
    for (var i = 1; i <= 60; i += 1) {
      if (Number.isFinite(model.fn(-6 * i / 60 - 1e-9))) left += 1;
      if (Number.isFinite(model.fn(6 * i / 60))) right += 1;
    }
    if (left === 0 && right > 30) { fitted.xMin = -2; fitted.xMax = 10; }
  }

  function fitGraphRanges(spec, model, full) {
    var fitted = Object.assign({}, spec, spec.timeAxis ? { xMin: 0, xMax: 10 } : { xMin: -6, xMax: 6 }, { viewFitVersion: 2 });
    if (model.relation) {
      var range = (fitted.xMax - fitted.xMin) / 2 * GRAPH_PLOT.h / GRAPH_PLOT.w;
      fitted.yMin = -range;
      fitted.yMax = range;
      return fitted;
    }
    var anchors = [];
    if (spec.tangent) anchors.push(spec.tangentX);
    if (spec.area) anchors.push(...model.areaBounds);
    anchors = anchors.filter(function (x) { return Number.isFinite(x) && Math.abs(x) < 1e4; });
    anchors.forEach(function (x) {
      if (!spec.timeAxis) fitted.xMin = Math.min(fitted.xMin, x - 1);
      fitted.xMax = Math.max(fitted.xMax, x + 1);
    });
    var comparing = Boolean(model.others?.length);
    if (!full && !spec.timeAxis && !anchors.length) frameInterestingPoints(fitted, model);
    // With several curves, frame where they meet instead of zooming in on one curve's turning point (8.7).
    if (!full && !spec.timeAxis && comparing) {
      var meets = [];
      model.others.forEach(function (other) {
        findRoots(function (x) { return model.fn(x) - other.fn(x); }, -60, 60, 2400).forEach(function (x) {
          if (Number.isFinite(model.fn(x)) && Math.abs(model.fn(x) - other.fn(x)) < 1e-6 * Math.max(1, Math.abs(model.fn(x)))) meets.push(x);
        });
      });
      if (meets.length && meets.length <= 12) {
        var near = meets.concat([0]), lo = Math.min.apply(null, near), hi = Math.max.apply(null, near), pad = Math.max(2, (hi - lo) * .35);
        fitted.xMin = lo - pad; fitted.xMax = hi + pad;
      }
    }
    var functions = [model.fn].concat((model.others || []).map(function (other) { return other.fn; }));
    if (spec.derivative && model.derivative) functions.push(model.derivative);
    if (spec.secondDerivative && model.secondDerivative) functions.push(model.secondDerivative);

    function samples(min, max) {
      var result = [];
      for (var i = 0; i <= 480; i += 1) {
        var x = min + (max - min) * i / 480;
        functions.forEach(function (fn) {
          var y = fn(x);
          if (Number.isFinite(y) && Math.abs(y) < 4e4) result.push(y);
        });
      }
      return result.sort(function (a, b) { return a - b; });
    }

    var values = samples(fitted.xMin, fitted.xMax);
    var low = values[0] ?? -6, high = values.at(-1) ?? 6;
    if (values.length > 80) {
      var trim = Math.floor(values.length * .04), ordinarySpan = Math.max(1, values.at(-1 - trim) - values[trim]);
      if (high - low > ordinarySpan * 5) { low = values[trim]; high = values.at(-1 - trim); }
    }
    if (!full && !spec.timeAxis && !comparing) {
      var left = fitted.xMin, right = fitted.xMax;
      var roots = spec.roots ? findRoots(model.fn, left, right, 560) : [];
      var turns = spec.turning && model.derivative ? findRoots(model.derivative, left, right, 560).filter(function (x) {
        var delta = (right - left) / 10000;
        return model.derivative(x - delta) * model.derivative(x + delta) < 0;
      }) : [];
      var key = roots.concat(turns, anchors, spec.yIntercept && Number.isFinite(model.fn(0)) ? [0] : []);
      var heights = key.map(model.fn).filter(Number.isFinite);
      if (spec.area || roots.length) heights.push(0);
      if (turns.length && key.length > 1 && heights.length > 1) {
        var keyLow = Math.min(...heights), keyHigh = Math.max(...heights);
        var keySpan = Math.max(keyHigh - keyLow, Math.abs(keyHigh) * .02, .04);
        if (high - low > keySpan * 6 && high - low > 1) {
          var first = Math.min(...key), last = Math.max(...key), span = Math.max(.8, last - first);
          var space = Math.max(.4, span * .32);
          fitted.xMin = Math.max(left, first - space);
          fitted.xMax = Math.min(right, last + space);
          if (spec.derivative || spec.secondDerivative) {
            var nearby = samples(fitted.xMin, fitted.xMax);
            low = Math.min(keyLow, nearby[0] ?? keyLow);
            high = Math.max(keyHigh, nearby.at(-1) ?? keyHigh);
          } else {
            low = keyLow - keySpan * .64;
            high = keyHigh + keySpan * .64;
          }
        }
      }
    }
    if (spec.area || spec.roots && low <= 0 && high >= 0) { low = Math.min(0, low); high = Math.max(0, high); }
    var padding = Math.max((high - low) * .11, 0.05);
    padding = Math.max(padding, high - low < .25 && !full ? .12 : .5);
    fitted.yMin = low - padding;
    fitted.yMax = high + padding;
    return fitted;
  }

  function panGraphSpec(spec, dx, dy) {
    var xShift = dx * (spec.xMax - spec.xMin) / GRAPH_PLOT.w;
    var yShift = dy * (spec.yMax - spec.yMin) / GRAPH_PLOT.h;
    return Object.assign({}, spec, {
      xMin: spec.xMin - xShift, xMax: spec.xMax - xShift,
      yMin: spec.yMin + yShift, yMax: spec.yMax + yShift
    });
  }

  function zoomGraphSpec(spec, point, factor) {
    var xFraction = Math.max(0, Math.min(1, (point.x - GRAPH_PLOT.x) / GRAPH_PLOT.w));
    var yFraction = Math.max(0, Math.min(1, (point.y - GRAPH_PLOT.y) / GRAPH_PLOT.h));
    var xAt = spec.xMin + xFraction * (spec.xMax - spec.xMin);
    var yAt = spec.yMax - yFraction * (spec.yMax - spec.yMin);
    return Object.assign({}, spec, {
      xMin: xAt + (spec.xMin - xAt) * factor, xMax: xAt + (spec.xMax - xAt) * factor,
      yMin: yAt + (spec.yMin - yAt) * factor, yMax: yAt + (spec.yMax - yAt) * factor
    });
  }

  window.MathpadGraphMaths = { GRAPH_PLOT: GRAPH_PLOT, graphFormulaLatex: graphFormulaLatex, evaluateCompiled: evaluateCompiled, niceStep: niceStep, findRoots: findRoots, unwrappedGraphNode: unwrappedGraphNode, graphConstant: graphConstant, scaledGraphNode: scaledGraphNode, graphWave: graphWave, estimateIntegral: estimateIntegral, graphAreaBounds: graphAreaBounds, estimateGraphArea: estimateGraphArea, traceRelation: traceRelation, nearestRelationPoint: nearestRelationPoint, validGraphRange: validGraphRange, graphDefaults: graphDefaults, legacyAutoRange: legacyAutoRange, fitGraphRanges: fitGraphRanges, panGraphSpec: panGraphSpec, zoomGraphSpec: zoomGraphSpec };
})();
