/* Evaluate a graph spec and render its SVG. The editor owns the controls and gestures. */
(function () {
  'use strict';
  const GRAPH_WIDTH = 600, GRAPH_HEIGHT = 310;
  const { GRAPH_PLOT, evaluateCompiled, graphWave, graphAreaBounds, estimateGraphArea,
    validGraphRange, niceStep, traceRelation } = window.MathpadGraphMaths;
  const { compileGraphExpression, formatEquationNode, validateGraphNode } = window.NotesMathInput;
  const { sampledZeros, sameNumber } = window.NotesGraphAnalysis;
  const { actionTex } = window.MathpadCalculate;

  function graphExpressionLatex(compiled) {
    return actionTex(compiled.node, { handler: formatEquationNode, parenthesis: 'auto' });
  }

  function prepareGraph(spec, compiled) {
    compiled = compiled || compileGraphExpression(spec.expression, true);
    var params = Object.assign({ a: 1, b: 0, c: 0 }, spec.params);
    if (compiled.relation) {
      var [left, right] = compiled.relation;
      return {
        compiled, params,
        expression: compiled.expression,
        formulaLatex: graphExpressionLatex(left) + ' = ' + graphExpressionLatex(right),
        relation: function (x, y) { return evaluateCompiled(left.code, x, params, y) - evaluateCompiled(right.code, x, params, y); }
      };
    }
    var wave = graphWave(compiled.node, params);
    var fn = function (x) {
      if (spec.timeAxis && x < 0) return NaN;
      return evaluateCompiled(compiled.code, x, params);
    };
    var needDerivative = spec.roots || spec.derivative || spec.secondDerivative || spec.turning || spec.tangent || spec.hoverTangent || spec.inflection;
    var derivativeCode = null;
    var secondDerivativeCode = null;
    var derivativeNode, secondDerivativeNode;
    if (needDerivative) {
      try {
        derivativeNode = window.math.derivative(compiled.node, 'x');
        if (validateGraphNode(derivativeNode)) {
          derivativeCode = derivativeNode.compile();
          if (spec.secondDerivative || spec.inflection) {
            secondDerivativeNode = window.math.derivative(derivativeNode, 'x');
            if (validateGraphNode(secondDerivativeNode)) secondDerivativeCode = secondDerivativeNode.compile();
          }
        }
      } catch (derivativeError) {}
    }
    var derivativeFn = derivativeCode ? function (x) {
      if (wave?.kind === 'sinc' && x === 0 || spec.timeAxis && x < 0) return NaN;
      if (wave?.kind === 'sinc' && Math.abs(wave.frequency * x) < 1e-4) return -wave.amplitude * wave.frequency ** 3 * x / 3;
      return evaluateCompiled(derivativeCode, x, params);
    } : null;
    var secondDerivativeFn = secondDerivativeCode ? function (x) {
      if (wave?.kind === 'sinc' && x === 0 || spec.timeAxis && x < 0) return NaN;
      if (wave?.kind === 'sinc' && Math.abs(wave.frequency * x) < 1e-4) return -wave.amplitude * wave.frequency ** 3 / 3;
      return evaluateCompiled(secondDerivativeCode, x, params);
    } : null;
    // Up to three more curves to compare with the first, written after semicolons: x^2; 2x + 1 (8.7).
    var others = (spec.also || []).slice(0, 3).map(function (source) {
      var other = compileGraphExpression(source, true);
      if (other.relation) throw new Error('Extra curves must be functions of x, such as 2x + 1.');
      return { expression: other.expression, formulaLatex: graphExpressionLatex(other),
        fn: function (x) { return spec.timeAxis && x < 0 ? NaN : evaluateCompiled(other.code, x, params); } };
    });
    var bounds = graphAreaBounds(spec);
    var exactArea = spec.area && window.MathpadMath?.reciprocalQuadratic(compiled.node, 'x');
    var area;
    if (exactArea) {
      var [from, to] = bounds, factor = exactArea.gain, offset = exactArea.offset, spread = exactArea.spread;
      var signed = factor * (Math.atan((to + offset) / spread) - Math.atan((from + offset) / spread));
      area = { signed: signed, total: Math.abs(signed), exactSigned: true };
    } else if (spec.area) {
      // A removable hole contributes no area. Its limiting value belongs only in quadrature.
      var integrand = wave?.kind === 'sinc' ? function (x) { return x === 0 ? wave.amplitude * wave.frequency : fn(x); } : fn;
      area = estimateGraphArea(integrand, bounds, spec.timeAxis ? null : wave);
    }
    return {
      compiled, params, derivativeNode, secondDerivativeNode,
      hole: wave?.kind === 'sinc' ? { x: 0, y: wave.amplitude * wave.frequency } : null,
      fn: fn, expression: compiled.expression, derivative: derivativeFn, secondDerivative: secondDerivativeFn, others: others,
      formulaLatex: graphExpressionLatex(compiled),
      areaBounds: bounds, area: area || null
    };
  }

  function updateGraphLabels(plot) {
    if (!plot) return; // a graph still waiting for the maths engine has no plot yet
    var scale = Math.min(plot.clientWidth / GRAPH_WIDTH, plot.clientHeight / GRAPH_HEIGHT);
    if (scale) plot.style.setProperty('--axis-font', Math.max(12, Math.min(22, 10 / scale)) + 'px');
  }

  function graphPointer(svg, event) {
    var rect = svg.getBoundingClientRect();
    var scale = Math.min(rect.width / GRAPH_WIDTH, rect.height / GRAPH_HEIGHT);
    if (!scale) return null;
    return {
      x: (event.clientX - rect.left - (rect.width - GRAPH_WIDTH * scale) / 2) / scale,
      y: (event.clientY - rect.top - (rect.height - GRAPH_HEIGHT * scale) / 2) / scale,
      scale: scale
    };
  }

  function inGraphPlot(point) {
    return point && point.x >= GRAPH_PLOT.x && point.x <= GRAPH_PLOT.x + GRAPH_PLOT.w &&
      point.y >= GRAPH_PLOT.y && point.y <= GRAPH_PLOT.y + GRAPH_PLOT.h;
  }

  function createView({ svgElement, makeId, useExactValues }) {
    function graphAreaSummary(area, bounds) {
      var total = Number.isFinite(area.total) ? 'Shaded area ≈ ' + formatCoordinate(area.total) :
        area.total === Infinity ? 'Shaded area = ∞' : 'Shaded area could not be estimated';
      var sign = useExactValues() && area.exactSigned && window.MathpadMath.exactNumber(area.signed) ? ' = ' : ' ≈ ';
      var signed = Number.isFinite(area.signed) ? 'Signed integral' + sign + formatCoordinate(area.signed) :
        area.divergent ? 'Signed integral diverges' :
          bounds.every(Number.isFinite) ? 'Check for a break or asymptote within the bounds' : 'Could not confirm convergence at infinity';
      return [total, signed];
    }

    function makeGraphVisualization(spec, model) {
      var svg = svgElement('svg', { viewBox: '0 0 ' + GRAPH_WIDTH + ' ' + GRAPH_HEIGHT, 'aria-hidden': 'true' });
      var plot = GRAPH_PLOT;
      var xMin = spec.xMin, xMax = spec.xMax, yMin = spec.yMin, yMax = spec.yMax;
      if (!validGraphRange(spec)) throw new Error('This graph view is out of range.');
      var fn = model.fn, derivativeFn = model.derivative, secondDerivativeFn = model.secondDerivative;
      var px = function (x) { return plot.x + (x - xMin) / (xMax - xMin) * plot.w; };
      var py = function (y) { return plot.y + (yMax - y) / (yMax - yMin) * plot.h; };
      var clampY = function (y) { return Math.max(-2000, Math.min(2000, py(y))); };
      var markers = [];
      var clipId = 'plot-' + makeId();
      var defs = svgElement('defs');
      var clip = svgElement('clipPath', { id: clipId });
      clip.appendChild(svgElement('rect', { x: plot.x, y: plot.y, width: plot.w, height: plot.h }));
      defs.appendChild(clip);
      svg.appendChild(defs);
      function appendPlotNode(node) {
        node.setAttribute('clip-path', 'url(#' + clipId + ')');
        svg.appendChild(node);
      }
      function addMarker(kind, x, y, fill) {
        if (!Number.isFinite(y) || x < xMin || x > xMax || y < yMin || y > yMax) return;
        var existing = markers.find(function (marker) {
          return Math.abs(marker.x - x) < (xMax - xMin) * 1e-7 && Math.abs(marker.y - y) < (yMax - yMin) * 1e-7;
        });
        if (existing) {
          existing.labels.push(kind);
          return;
        }
        var circle = svgElement('circle', { cx: px(x), cy: py(y), r: 5.4, fill: fill, class: 'graph-marker' });
        markers.push({ x: x, y: y, labels: [kind], element: circle });
      }
      svg.appendChild(svgElement('rect', { x: plot.x, y: plot.y, width: plot.w, height: plot.h, fill: 'var(--panel)' }));
      var xStep = niceStep(xMax - xMin, 8), yStep = niceStep(yMax - yMin, 7);
      if (useExactValues() && /\b(?:sin|cos|tan|sec|cot|csc)\s*\(/.test(model.expression || '')) {
        var wanted = (xMax - xMin) / 8;
        var radians = [1/12, 1/8, 1/6, 1/4, 1/3, 1/2, 1, 2, 3, 4, 6, 8].map(function (f) { return f * Math.PI; });
        if (wanted >= radians[0] * .7 && wanted <= radians.at(-1) * 1.5) {
          xStep = radians.reduce(function (best, step) {
            return Math.abs(Math.log(step / wanted)) < Math.abs(Math.log(best / wanted)) ? step : best;
          });
        }
      }
      var firstX = Math.ceil(xMin / xStep), firstY = Math.ceil(yMin / yStep);
      for (var xi = 0; xi <= 12; xi += 1) {
        var xt = (firstX + xi) * xStep;
        if (xt > xMax + xStep * .001) break;
        var gx = px(xt);
        svg.appendChild(svgElement('line', { x1: gx, y1: plot.y, x2: gx, y2: plot.y + plot.h, stroke: 'var(--plot-grid)', 'stroke-width': 1 }));
        if (xt !== 0) {
          var tickY = Math.min(plot.y + plot.h, Math.max(plot.y, py(0))) + 5;
          svg.appendChild(svgElement('text', { x: gx, y: tickY, 'text-anchor': 'middle', class: 'graph-axis graph-axis-x' }, formatGraphTick(xt, xStep)));
        }
      }
      for (var yi = 0; yi <= 12; yi += 1) {
        var yt = (firstY + yi) * yStep;
        if (yt > yMax + yStep * .001) break;
        var gy = py(yt);
        svg.appendChild(svgElement('line', { x1: plot.x, y1: gy, x2: plot.x + plot.w, y2: gy, stroke: 'var(--plot-grid)', 'stroke-width': 1 }));
        if (yt !== 0) {
          svg.appendChild(svgElement('text', { x: plot.x - 7, y: gy, 'text-anchor': 'end', class: 'graph-axis graph-axis-y' }, formatGraphTick(yt, yStep)));
        }
      }
      if (spec.timeAxis) {
        svg.appendChild(svgElement('text', { x: plot.x + plot.w / 2, y: GRAPH_HEIGHT - 8, 'text-anchor': 'middle', class: 'graph-axis' }, 'Time (s)'));
      }
      if (xMin <= 0 && xMax >= 0) svg.appendChild(svgElement('line', { x1: px(0), y1: plot.y, x2: px(0), y2: plot.y + plot.h, stroke: 'var(--plot-axis)', 'stroke-width': 1.35 }));
      if (yMin <= 0 && yMax >= 0) svg.appendChild(svgElement('line', { x1: plot.x, y1: py(0), x2: plot.x + plot.w, y2: py(0), stroke: 'var(--plot-axis)', 'stroke-width': 1.35 }));
      if (model.relation) {
        var relation = model.relation, segments = traceRelation(spec, relation);
        var contour = segments.map(function (segment) {
          return segment.map(function (point, i) { return (i ? 'L' : 'M') + px(point.x).toFixed(2) + ' ' + py(point.y).toFixed(2); }).join(' ');
        }).join(' ');
        if (contour) appendPlotNode(svgElement('path', { d: contour, fill: 'none', stroke: 'var(--plot-primary)',
          'stroke-width': 2.8, 'stroke-linecap': 'round' }));
        if (spec.roots && yMin <= 0 && yMax >= 0) {
          sampledZeros(function (x) { return relation(x, 0); }, xMin, xMax, 460).slice(0, 12).forEach(function (x) {
            addMarker('x-intercept', x, 0, 'var(--plot-intercept)');
          });
        }
        if (spec.yIntercept && xMin <= 0 && xMax >= 0) {
          sampledZeros(function (y) { return relation(0, y); }, yMin, yMax, 460).slice(0, 12).forEach(function (y) {
            addMarker('y-intercept', 0, y, 'var(--plot-intercept)');
          });
        }
        markers.forEach(function (marker) { appendPlotNode(marker.element); });
        return { svg: svg, markers: markers, px: px, py: py, relationSegments: segments,
          summary: contour ? 'Relation in x and y' : 'No curve found in this view' };
      }
      var summary = [];
      if (!derivativeFn && (spec.derivative || spec.turning)) summary.push('The symbolic derivative is unavailable for this function.');
      if (spec.area) {
        var [from, to] = model.areaBounds;
        var a = Math.max(xMin, Math.min(from, to)), b = Math.min(xMax, Math.max(from, to));
        summary.push(...graphAreaSummary(model.area, model.areaBounds));
        if (a < b) {
          var baseline = clampY(0), path = '', previousX, previousY;
          function closeArea() {
            if (path) appendPlotNode(svgElement('path', {
              d: path + ' L ' + px(previousX) + ' ' + baseline + ' Z',
              fill: 'var(--plot-primary)', 'fill-opacity': .19
            }));
            path = '';
          }
          for (var ai = 0; ai <= 330; ai += 1) {
            var ax = a + (b - a) * ai / 330, ay = fn(ax);
            if (!Number.isFinite(ay)) { closeArea(); previousY = NaN; continue; }
            if (hasJump(fn, previousX, previousY, ax, ay)) closeArea();
            if (!path) path = 'M ' + px(ax) + ' ' + baseline;
            path += ' L ' + px(ax).toFixed(2) + ' ' + clampY(ay).toFixed(2);
            previousX = ax;
            previousY = ay;
          }
          closeArea();
        }
      }

      function hasJump(func, x0, y0, x1, y1) {
        return window.MathpadGraphInspection.curveBreak(func, x0, y0, x1, y1, yMax - yMin);
      }

      function plotFunction(func, color, strokeWidth, dash) {
        var d = '', started = false, lastX, lastY;
        var samples = 900;
        for (var i = 0; i <= samples; i += 1) {
          var x = xMin + (xMax - xMin) * i / samples;
          var y = func(x);
          if (!Number.isFinite(y)) { started = false; lastY = NaN; continue; }
          if (hasJump(func, lastX, lastY, x, y)) started = false;
          d += (started ? ' L ' : ' M ') + px(x).toFixed(2) + ' ' + clampY(y).toFixed(2);
          started = true;
          lastX = x;
          lastY = y;
        }
        if (d) appendPlotNode(svgElement('path', { d: d, fill: 'none', stroke: color, 'stroke-width': strokeWidth,
          'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': dash || '' }));
      }
      plotFunction(fn, 'var(--plot-primary)', 2.8);
      var curveColours = ['var(--plot-curve-2, var(--plot-turning))', 'var(--plot-curve-3, var(--plot-tangent))', 'var(--plot-curve-4, var(--plot-second-derivative))'];
      var curveNames = ['g', 'h', 'k'], meetings = [];
      (model.others || []).forEach(function (other, i) {
        plotFunction(other.fn, curveColours[i], 2.4);
        var gap = function (x) { return fn(x) - other.fn(x); };
        sampledZeros(gap, xMin, xMax, analysisStepsFor()).filter(function (x) {
          var y = fn(x);
          return Number.isFinite(y) && Number.isFinite(other.fn(x)) && Math.abs(y - other.fn(x)) <= Math.max(1e-6, (yMax - yMin) * 1e-4);
        }).slice(0, 8).forEach(function (x) {
          addMarker('Intersection with ' + curveNames[i] + '(x)', x, fn(x), 'var(--plot-intersection, var(--plot-axis))');
          meetings.push('(' + formatCoordinate(x) + ', ' + formatCoordinate(fn(x)) + ')');
        });
      });
      if (model.others?.length) {
        summary.push(model.others.map(function (other, i) { return curveNames[i] + '(x) = ' + other.expression; }).join('; ') + ' plotted for comparison.');
        summary.push('Intersections: ' + (meetings.length ? meetings.slice(0, 8).join(', ') : 'none found in this range'));
      }
      function analysisStepsFor() { return 580; }
      if (model.hole && xMin <= 0 && xMax >= 0 && model.hole.y >= yMin && model.hole.y <= yMax) {
        appendPlotNode(svgElement('circle', { cx: px(0), cy: py(model.hole.y), r: 3.6, fill: 'var(--panel)', stroke: 'var(--plot-primary)', 'stroke-width': 1.5 }));
        summary.push('Open circle at x = 0, where the expression is undefined.');
      }
      if (spec.derivative && derivativeFn) {
        plotFunction(derivativeFn, 'var(--plot-derivative)', 1.8, '6 5');
        summary.push('f′(x) is shown as the purple curve.');
      }
      if (spec.secondDerivative && secondDerivativeFn) {
        plotFunction(secondDerivativeFn, 'var(--plot-second-derivative)', 1.8, '3 5');
        summary.push('f″(x) is shown as the orange curve.');
      } else if ((spec.secondDerivative || spec.inflection) && !secondDerivativeFn) {
        summary.push('The second derivative was not available for this function.');
      }
      if (spec.tangent) {
        var x0 = Number(spec.tangentX), anchor = { x: x0, y: fn(x0) };
        var direction = window.MathpadGraphInspection.tangentAt(model, anchor, spec);
        var ends = window.MathpadGraphInspection.clipLine(anchor, direction, spec);
        if (ends) {
          appendPlotNode(svgElement('line', { x1: px(ends[0].x), y1: py(ends[0].y), x2: px(ends[1].x), y2: py(ends[1].y),
            stroke: 'var(--plot-tangent)', 'stroke-width': 1.8, 'stroke-dasharray': '7 5' }));
          addMarker('Tangent', x0, anchor.y, 'var(--plot-tangent)');
        }
        if (direction) summary.push('Tangent at x = ' + formatCoordinate(x0) +
          (direction.dx === 0 ? ' is vertical.' : ', slope ≈ ' + Number((direction.dy / direction.dx).toPrecision(5))));
        else summary.push('The tangent is undefined at this x value.');
      }
      var analysisSteps = 580;
      var analysisDelta = Math.max(1e-8, (xMax - xMin) / 10000);
      var roots = [];
      if (spec.roots || spec.inflection) {
        roots = sampledZeros(fn, xMin, xMax, analysisSteps);
        if (derivativeFn) {
          sampledZeros(derivativeFn, xMin, xMax, analysisSteps).forEach(function (candidate) {
            var noise = 32 * Number.EPSILON * Math.max(Math.abs(fn(candidate - analysisDelta)), Math.abs(fn(candidate + analysisDelta)));
            if ((fn(candidate) === 0 || Math.abs(fn(candidate)) <= noise) && !roots.some(function (root) { return Math.abs(root - candidate) < analysisDelta; })) roots.push(candidate);
          });
          roots.sort(function (left, right) { return left - right; });
        }
      }
      var yAtFeature = function (x) { return roots.some(function (root) { return sameNumber(root, x); }) ? 0 : fn(x); };
      if (spec.roots) {
        if (yMin <= 0 && yMax >= 0) roots.slice(0, 12).forEach(function (root) {
          addMarker('x-intercept', root, 0, 'var(--plot-intercept)');
        });
        summary.push('x-intercepts: ' + (roots.length ? roots.slice(0, 6).map(function (root) { return formatCoordinate(root); }).join(', ') : 'none found in this range'));
      }
      if (spec.turning && derivativeFn) {
        var turning = sampledZeros(derivativeFn, xMin, xMax, analysisSteps).filter(function (root) {
          return derivativeFn(root - analysisDelta) * derivativeFn(root + analysisDelta) < 0 && Number.isFinite(fn(root));
        });
        turning.slice(0, 10).forEach(function (root) {
          var kind = derivativeFn(root - analysisDelta) > 0 ? 'Local maximum' : 'Local minimum';
          addMarker(kind, root, yAtFeature(root), 'var(--plot-turning)');
        });
        summary.push('Turning points: ' + (turning.length ? turning.slice(0, 5).map(function (root) {
          var kind = derivativeFn(root - analysisDelta) > 0 ? 'max' : 'min';
          return kind + ' (' + formatCoordinate(root) + ', ' + formatCoordinate(yAtFeature(root)) + ')';
        }).join(', ') : 'none found in this range'));
      }
      var yIntercept = yAtFeature(0);
      if (spec.yIntercept !== false && Number.isFinite(yIntercept) && yMin <= yIntercept && yIntercept <= yMax && xMin <= 0 && xMax >= 0) {
        addMarker('y-intercept', 0, yIntercept, 'var(--plot-intercept)');
        summary.push('y-intercept: (0, ' + formatCoordinate(yIntercept) + ')');
      }
      if (spec.inflection && secondDerivativeFn) {
        var inflections = sampledZeros(secondDerivativeFn, xMin, xMax, analysisSteps).filter(function (root) {
          return secondDerivativeFn(root - analysisDelta) * secondDerivativeFn(root + analysisDelta) < 0 && Number.isFinite(fn(root));
        });
        inflections.slice(0, 10).forEach(function (root) {
          addMarker('Inflection point', root, yAtFeature(root), 'var(--plot-tangent)');
        });
        summary.push('Inflection points: ' + (inflections.length ? inflections.slice(0, 5).map(function (root) {
          return '(' + formatCoordinate(root) + ', ' + formatCoordinate(yAtFeature(root)) + ')';
        }).join(', ') : 'none found in this range'));
      }
      markers.forEach(function (marker) { appendPlotNode(marker.element); });
      return { svg: svg, markers: markers, px: px, py: py, summary: summary.join('\n') };
    }

    function formatCoordinate(value, latex, precision = 4) {
      if (value === Infinity) return latex ? '\\infty' : '∞';
      if (value === -Infinity) return latex ? '-\\infty' : '−∞';
      var exact = useExactValues() && window.MathpadMath.exactNumber(value);
      if (exact) return latex ? exact.latex : exact.text;
      var decimal = String(Number(value.toPrecision(precision)));
      return latex ? decimal.replace(/e\+?(-?\d+)$/, '\\times 10^{$1}') : decimal.replaceAll('-', '−');
    }

    function formatGraphTick(value, step) {
      var exact = useExactValues() && window.MathpadMath.exactNumber(value, true);
      if (exact) return exact.text;
      var digits = Math.max(3, Math.min(15, Math.ceil(Math.log10(Math.abs(value) / step)) + 2));
      return String(Number(value.toPrecision(digits))).replaceAll('-', '−');
    }

    return { makeGraphVisualization, formatCoordinate, graphAreaSummary };
  }

  window.NotesGraphRenderer = { prepareGraph, updateGraphLabels, graphPointer, inGraphPlot,
    createView };
})();
