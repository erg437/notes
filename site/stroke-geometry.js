/* Stroke geometry: shape outlines, stroke widths and patterns, and the hit tests used by the eraser, lasso and selection. Pure functions of their arguments; editor.js imports them. */
(function () {
  'use strict';

  function strokePaintWidth(stroke) {
    var width = stroke.width || 4;
    if (stroke.mode === 'highlight') return width;
    if (stroke.style === 'fine') return Math.max(1.25, width * .62);
    if (stroke.style === 'pencil') return Math.max(1.5, width * 1.15);
    if (stroke.style === 'marker') return Math.max(5, width * 1.7);
    if (stroke.style === 'calligraphy') return Math.max(2.2, width * 1.45);
    return width;
  }

  function applyStrokePattern(context, style) {
    var width = context.lineWidth;
    if (style === 'dashed') context.setLineDash([Math.max(5, width * 2.8), Math.max(3, width * 1.7)]);
    if (style === 'dotted') context.setLineDash([Math.max(1.2, width * .36), Math.max(4, width * 1.85)]);
  }

  function paintInkPath(context, points, smoothing) {
    if (!points || !points.length) return;
    context.beginPath();
    if (points.length === 1) {
      var dot = points[0], radius = Math.max(.5, context.lineWidth / 2);
      if (context.lineCap === 'square') context.rect(dot.x - radius, dot.y - radius, radius * 2, radius * 2);
      else if (context.lineCap === 'butt') context.rect(dot.x - radius * .42, dot.y - radius, radius * .84, radius * 2);
      else context.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
      context.fill();
      return;
    }
    context.moveTo(points[0].x, points[0].y);
    for (var i = 1; i < points.length - 1; i += 1) {
      var previous = points[i - 1], point = points[i], next = points[i + 1];
      if (smoothing === undefined) {
        // Preserve the original curve on strokes saved before smoothing was stored with the stroke.
        context.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
        continue;
      }
      var ax = point.x - previous.x, ay = point.y - previous.y;
      var bx = next.x - point.x, by = next.y - point.y;
      var incoming = Math.hypot(ax, ay), outgoing = Math.hypot(bx, by);
      if (!smoothing || !incoming || !outgoing || (ax * bx + ay * by) / (incoming * outgoing) < .3) {
        context.lineTo(point.x, point.y);
        continue;
      }
      var trim = Math.min(4, incoming * .44, outgoing * .44);
      context.lineTo(point.x - trim * ax / incoming, point.y - trim * ay / incoming);
      context.quadraticCurveTo(point.x, point.y, point.x + trim * bx / outgoing, point.y + trim * by / outgoing);
    }
    var last = points.at(-1);
    context.lineTo(last.x, last.y);
    context.stroke();
  }

  function shapeFromDrag(drag) {
    var start = drag.start, end = drag.end;
    if (drag.kind === 'square' || drag.kind === 'circle') {
      var side = Math.max(1, Math.min(Math.abs(end.x - start.x), Math.abs(end.y - start.y)));
      end = { x: start.x + Math.sign(end.x - start.x || 1) * side, y: start.y + Math.sign(end.y - start.y || 1) * side };
    }
    var x = Math.min(start.x, end.x), y = Math.min(start.y, end.y);
    var w = Math.max(1, Math.abs(end.x - start.x));
    var h = Math.max(1, Math.abs(end.y - start.y));
    return {
      type: 'shape', shape: drag.kind, x: x, y: y, w: w, h: h,
      x1: (start.x - x) / w, y1: (start.y - y) / h,
      x2: (end.x - x) / w, y2: (end.y - y) / h,
      color: drag.color, lineWidth: drag.lineWidth, style: drag.style
    };
  }

  function scaleShape(shape, x, y, sx, sy) {
    var w = shape.w * sx, h = shape.h * sy;
    var kind = shape.shape;
    if (Math.abs(Math.abs(sx) - Math.abs(sy)) > .005) {
      if (kind === 'square') kind = 'rectangle';
      if (kind === 'circle') kind = 'ellipse';
    }
    return Object.assign({}, shape, {
      x: x + Math.min(0, w), y: y + Math.min(0, h), w: Math.abs(w), h: Math.abs(h), shape: kind,
      flipX: Boolean(shape.flipX) !== (sx < 0), flipY: Boolean(shape.flipY) !== (sy < 0)
    });
  }

  function shapePaths(shape) {
    function point(x, y) {
      return { x: shape.x + (shape.flipX ? 1 - x : x) * shape.w, y: shape.y + (shape.flipY ? 1 - y : y) * shape.h };
    }
    var kind = shape.shape;
    if(kind==='region')return [[point(0,0),point(1,0),point(1,1),point(0,1),point(0,0)]];
    if ((kind === 'angle' || kind === 'right-angle') && Array.isArray(shape.vertices) && shape.vertices.length >= 3) {
      var [vertex, first, second] = shape.vertices.map(function (p) { return point(p[0], p[1]); });
      var from = Math.atan2(first.y - vertex.y, first.x - vertex.x);
      var to = Math.atan2(second.y - vertex.y, second.x - vertex.x);
      var turn = Math.atan2(Math.sin(to - from), Math.cos(to - from));
      var radius = Math.min(54, Math.hypot(first.x - vertex.x, first.y - vertex.y) * .32,
        Math.hypot(second.x - vertex.x, second.y - vertex.y) * .32);
      function at(theta) { return { x: vertex.x + radius * Math.cos(theta), y: vertex.y + radius * Math.sin(theta) }; }
      var a = at(from), b = at(to);
      var mark = kind === 'right-angle' ? [a, { x: a.x + b.x - vertex.x, y: a.y + b.y - vertex.y }, b] :
        Array.from({ length: 25 }, function (_, i) { return at(from + turn * i / 24); });
      return [[first, vertex, second], mark];
    }
    if (kind === 'line' || kind === 'arrow') {
      var start = point(shape.x1 || 0, shape.y1 || 0);
      var end = point(shape.x2 === undefined ? 1 : shape.x2, shape.y2 === undefined ? 1 : shape.y2);
      if (kind === 'line') return [[start, end]];
      var dx = end.x - start.x, dy = end.y - start.y;
      var angle = Math.atan2(dy, dx);
      var head = Math.min(Math.hypot(dx, dy) * .65, Math.max(12, (shape.lineWidth || 4) * 3.4));
      function wing(offset) {
        return { x: end.x - head * Math.cos(angle + offset), y: end.y - head * Math.sin(angle + offset) };
      }
      return [[start, end], [wing(-Math.PI / 6), end, wing(Math.PI / 6)]];
    }
    if (kind === 'ellipse' || kind === 'circle') {
      var ring = [];
      for (var i = 0; i <= 80; i += 1) {
        var t = i * Math.PI * 2 / 80;
        ring.push(point(.5 + Math.cos(t) / 2, .5 + Math.sin(t) / 2));
      }
      return [ring];
    }
    var vertices = (shape.vertices || polygonPoints(kind)).map(function (vertex) { return point(vertex[0], vertex[1]); });
    return [vertices.concat(vertices[0])];
  }

  function polygonPoints(kind) {
    if (kind === 'square') kind = 'rectangle';
    var shapes = {
      rectangle: [[0,0],[1,0],[1,1],[0,1]],
      triangle: [[.5,.03],[.97,.97],[.03,.97]],
      'right-triangle': [[.03,.03],[.03,.97],[.97,.97]],
      diamond: [[.5,.03],[.97,.5],[.5,.97],[.03,.5]],
      trapezoid: [[.2,.04],[.8,.04],[.97,.96],[.03,.96]],
      pentagon: [[.5,.03],[.97,.38],[.79,.97],[.21,.97],[.03,.38]],
      hexagon: [[.25,.03],[.75,.03],[.97,.5],[.75,.97],[.25,.97],[.03,.5]]
    };
    return shapes[kind] || shapes.triangle;
  }

  function sweepBounds(from, to, radius) {
    return { x: Math.min(from.x, to.x) - radius, y: Math.min(from.y, to.y) - radius,
      w: Math.abs(from.x - to.x) + 2 * radius, h: Math.abs(from.y - to.y) + 2 * radius };
  }

  function eraserHitsBox(box, from, to, radius) {
    if (!boxesIntersect(box, sweepBounds(from, to, radius))) return false;
    var right = box.x + box.w, bottom = box.y + box.h;
    function inside(point) { return point.x >= box.x && point.x <= right && point.y >= box.y && point.y <= bottom; }
    if (inside(from) || inside(to)) return true;
    var corners = [{ x: box.x, y: box.y }, { x: right, y: box.y }, { x: right, y: bottom }, { x: box.x, y: bottom }];
    return pathHitsSweep(corners.concat(corners[0]), from, to, radius);
  }

  function pointSegmentDistance(point, start, end) {
    var dx = end.x - start.x;
    var dy = end.y - start.y;
    var lengthSquared = dx * dx + dy * dy;
    if (!lengthSquared) return Math.hypot(point.x - start.x, point.y - start.y);
    var t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
    return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
  }

  function strokeBounds(stroke) {
    if (!stroke.points || !stroke.points.length) return null;
    var left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    stroke.points.forEach(function (point) {
      left = Math.min(left, point.x);
      top = Math.min(top, point.y);
      right = Math.max(right, point.x);
      bottom = Math.max(bottom, point.y);
    });
    var pad = Math.max(4, strokePaintWidth(stroke) / 2 + 2);
    return { x: left - pad, y: top - pad, w: right - left + pad * 2, h: bottom - top + pad * 2 };
  }

  function boxesIntersect(a, b) {
    return a && b && a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
  }

  function selectionRect(start, point) {
    return { x: Math.min(start.x, point.x), y: Math.min(start.y, point.y),
      w: Math.abs(point.x - start.x), h: Math.abs(point.y - start.y) };
  }

  function pointInLasso(point, path) {
    var inside = false;
    for (var i = 0, j = path.length - 1; i < path.length; j = i++) {
      var a = path[i], b = path[j];
      if ((a.y > point.y) !== (b.y > point.y) &&
          point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }

  function lassoHitsPolyline(points, outline) {
    return points.some(function (point, i) {
      if (pointInLasso(point, outline)) return true;
      return i > 0 && outline.some(function (next, j) {
        return segmentsIntersect(points[i - 1], point, outline[(j + outline.length - 1) % outline.length], next);
      });
    });
  }

  function rectangleOutline(box) {
    return [{ x: box.x, y: box.y }, { x: box.x + box.w, y: box.y }, { x: box.x + box.w, y: box.y + box.h },
      { x: box.x, y: box.y + box.h }];
  }

  function insideSelection(point, outline) {
    return pointInLasso(point, outline) || outline.some(function (next, i) {
      return pointSegmentDistance(point, outline[(i + outline.length - 1) % outline.length], next) < 1e-6;
    });
  }

  function segmentsIntersect(a, b, c, d) {
    function cross(p, q, r) { return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); }
    var abC = cross(a, b, c), abD = cross(a, b, d), cdA = cross(c, d, a), cdB = cross(c, d, b);
    var eps = 1e-8;
    function onSegment(p, q, r) {
      return q.x <= Math.max(p.x, r.x) + eps && q.x + eps >= Math.min(p.x, r.x) &&
        q.y <= Math.max(p.y, r.y) + eps && q.y + eps >= Math.min(p.y, r.y);
    }
    if (Math.abs(abC) <= eps && onSegment(a, c, b)) return true;
    if (Math.abs(abD) <= eps && onSegment(a, d, b)) return true;
    if (Math.abs(cdA) <= eps && onSegment(c, a, d)) return true;
    if (Math.abs(cdB) <= eps && onSegment(c, b, d)) return true;
    return ((abC > eps && abD < -eps) || (abC < -eps && abD > eps)) &&
      ((cdA > eps && cdB < -eps) || (cdA < -eps && cdB > eps));
  }

  function segmentDistance(a, b, c, d) {
    if (segmentsIntersect(a, b, c, d)) return 0;
    return Math.min(
      pointSegmentDistance(a, c, d), pointSegmentDistance(b, c, d),
      pointSegmentDistance(c, a, b), pointSegmentDistance(d, a, b)
    );
  }

  function strokeHitsSweep(stroke, from, to, radius) {
    if (!stroke.points || !stroke.points.length || stroke.mode === 'erase') return false;
    return pathHitsSweep(stroke.points, from, to, radius + strokePaintWidth(stroke) / 2);
  }

  function pathHitsSweep(points, from, to, limit) {
    if (points.length === 1) return pointSegmentDistance(points[0], from, to) <= limit;
    for (var i = 1; i < points.length; i += 1) {
      if (segmentDistance(from, to, points[i - 1], points[i]) <= limit) return true;
    }
    return false;
  }

  function angleShape(kind, points, style) {
    var xs = points.map(function (point) { return point.x; }), ys = points.map(function (point) { return point.y; });
    var x = Math.min(...xs), y = Math.min(...ys);
    var w = Math.max(1, Math.max(...xs) - x), h = Math.max(1, Math.max(...ys) - y);
    return { type: 'shape', shape: kind, x: x, y: y, w: w, h: h,
      flipX: false, flipY: false,
      vertices: points.map(function (p) { return [(p.x - x) / w, (p.y - y) / h]; }),
      lineWidth: style.lineWidth, color: style.color, style: style.style };
  }

  window.MathpadStrokeGeometry = { strokePaintWidth: strokePaintWidth, applyStrokePattern: applyStrokePattern, paintInkPath: paintInkPath, shapeFromDrag: shapeFromDrag, scaleShape: scaleShape, shapePaths: shapePaths, polygonPoints: polygonPoints, sweepBounds: sweepBounds, eraserHitsBox: eraserHitsBox, pointSegmentDistance: pointSegmentDistance, strokeBounds: strokeBounds, boxesIntersect: boxesIntersect, selectionRect: selectionRect, pointInLasso: pointInLasso, lassoHitsPolyline: lassoHitsPolyline, rectangleOutline: rectangleOutline, insideSelection: insideSelection, segmentsIntersect: segmentsIntersect, segmentDistance: segmentDistance, strokeHitsSweep: strokeHitsSweep, pathHitsSweep: pathHitsSweep, angleShape: angleShape };
})();
