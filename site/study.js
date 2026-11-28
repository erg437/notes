(function () {
  'use strict';

  function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function simplifyOutline(points, tolerance, segmentDistance) {
    var keep = new Set([0, points.length - 1]), stack = [[0, points.length - 1]];
    while (stack.length) {
      var [start, end] = stack.pop(), far = -1, error = tolerance;
      for (var i = start + 1; i < end; i += 1) {
        var deviation = segmentDistance(points[i], points[start], points[end]);
        if (deviation > error) { error = deviation; far = i; }
      }
      if (far < 0) continue;
      keep.add(far);
      stack.push([start, far], [far, end]);
    }
    return points.filter(function (_, index) { return keep.has(index); });
  }

  function resampleStroke(points) {
    var lengths = [0];
    for (var i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
    var total = lengths.at(-1), segment = 1;
    if (!total) return { points: [points[0]], length: 0 };
    var samples = Array.from({ length: 65 }, function (_, index) {
      var offset = index * total / 64;
      while (segment < lengths.length - 1 && lengths[segment] < offset) segment += 1;
      var t = (offset - lengths[segment - 1]) / (lengths[segment] - lengths[segment - 1] || 1);
      var [a, b] = [points[segment - 1], points[segment]];
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    });
    return { points: samples, length: total };
  }

  function fitLine(points, segmentDistance, minSpan, tolerance) {
    if (points.length < 2) return null;
    var start = points[0], end = points.at(-1), span = distance(start, end);
    if (span < minSpan) return null;
    var sampled = resampleStroke(points);
    if (sampled.length > span * 1.28) return null;
    var errors = sampled.points.map(function (p) { return segmentDistance(p, start, end); });
    var limit = Math.max(tolerance, span * .035);
    if (Math.max(...errors) > limit * 1.6 ||
        errors.reduce(function (sum, n) { return sum + n * n; }, 0) / errors.length > limit * limit * .48) return null;
    return { kind: 'line', start: start, end: end };
  }

  function shapeBox(points, kind, vertices) {
    var xs = points.map(function (point) { return point.x; }), ys = points.map(function (point) { return point.y; });
    return { kind: kind, start: { x: Math.min(...xs), y: Math.min(...ys) },
      end: { x: Math.max(...xs), y: Math.max(...ys) }, vertices: vertices };
  }

  function outlineError(points, vertices, segmentDistance, size) {
    var error = points.map(function (point) {
      return Math.min(...vertices.map(function (v, i) {
        return segmentDistance(point, v, vertices[(i + 1) % vertices.length]);
      })) / size;
    });
    return {
      mean: error.reduce(function (sum, item) { return sum + item; }, 0) / error.length,
      worst: error.sort(function (a, b) { return a - b; })[Math.floor(error.length * .94)]
    };
  }

  function fitRectangle(vertices) {
    var angles = [], cosines = [];
    vertices.forEach(function (point, index) {
      var next = vertices[(index + 1) % 4], prev = vertices[(index + 3) % 4];
      var dx = next.x - point.x, dy = next.y - point.y;
      var dot = dx * (prev.x - point.x) + dy * (prev.y - point.y);
      cosines.push(Math.abs(dot) / (distance(point, next) * distance(point, prev)));
      angles.push(Math.atan2(dy, dx) * 4);
    });
    if (Math.max(...cosines) > .67 || cosines.reduce(function (sum, n) { return sum + n; }, 0) > 1.85) return null;
    var sin = angles.reduce(function (sum, angle) { return sum + Math.sin(angle); }, 0);
    var cos = angles.reduce(function (sum, angle) { return sum + Math.cos(angle); }, 0);
    var theta = Math.atan2(sin, cos) / 4;
    var u = Math.cos(theta), v = Math.sin(theta);
    var along = vertices.map(function (p) { return u * p.x + v * p.y; });
    var across = vertices.map(function (p) { return u * p.y - v * p.x; });
    var x = (Math.min(...along) + Math.max(...along)) / 2;
    var y = (Math.min(...across) + Math.max(...across)) / 2;
    var w = Math.max(...along) - Math.min(...along), h = Math.max(...across) - Math.min(...across);
    var square = Math.min(w, h) / Math.max(w, h) >= .84;
    if (square) w = h = (w + h) / 2;
    var corners = [[-1,-1], [1,-1], [1,1], [-1,1]].map(function (sign) {
      var a = x + sign[0] * w / 2, b = y + sign[1] * h / 2;
      return { x: a * u - b * v, y: a * v + b * u };
    });
    return { vertices: corners, kind: square ? 'square' : 'rectangle' };
  }

  function fitRegularPolygon(vertices, size) {
    var n = vertices.length;
    var centre = vertices.reduce(function (c, v) { return { x: c.x + v.x / n, y: c.y + v.y / n }; }, { x: 0, y: 0 });
    var radii = vertices.map(function (v) { return distance(v, centre); });
    var radius = radii.reduce(function (sum, item) { return sum + item / n; }, 0);
    if (radii.some(function (item) { return Math.abs(item - radius) > size * .19; })) return null;
    var angles = vertices.map(function (v) { return Math.atan2(v.y - centre.y, v.x - centre.x); });
    var turn = Math.sign(Math.sin(angles[1] - angles[0])) * 2 * Math.PI / n;
    var adjustments = angles.map(function (angle, i) { return angle - i * turn; });
    var theta = Math.atan2(adjustments.reduce(function (sum, v) { return sum + Math.sin(v); }, 0),
      adjustments.reduce(function (sum, v) { return sum + Math.cos(v); }, 0));
    var corners = angles.map(function (_, i) {
      return { x: centre.x + radius * Math.cos(theta + i * turn), y: centre.y + radius * Math.sin(theta + i * turn) };
    });
    if (corners.some(function (corner, i) { return distance(corner, vertices[i]) > size * .21; })) return null;
    return { vertices: corners, kind: { 3: 'triangle', 5: 'pentagon', 6: 'hexagon' }[n] };
  }

  function fitTriangle(vertices, snapRightAngles) {
    var apex = vertices.findIndex(function (point, i) {
      var a = vertices[(i + 1) % 3], b = vertices[(i + 2) % 3];
      var cosine = ((a.x - point.x) * (b.x - point.x) + (a.y - point.y) * (b.y - point.y)) /
        (distance(point, a) * distance(point, b));
      return snapRightAngles && Math.abs(cosine) < .23;
    });
    if (apex >= 0) {
      var corner = vertices[apex], first = vertices[(apex + 1) % 3], second = vertices[(apex + 2) % 3];
      var a = Math.atan2(first.y - corner.y, first.x - corner.x);
      var b = Math.atan2(second.y - corner.y, second.x - corner.x);
      var turn = Math.sign(Math.sin(b - a)) * Math.PI / 2;
      var angle = a + Math.atan2(Math.sin(b - a - turn), Math.cos(b - a - turn)) / 2;
      function at(length, theta) {
        return { x: corner.x + length * Math.cos(theta), y: corner.y + length * Math.sin(theta) };
      }
      return { kind: 'right-triangle', vertices: [corner, at(distance(first, corner), angle), at(distance(second, corner), angle + turn)] };
    }
    var legs = vertices.map(function (point, i) {
      var a = distance(point, vertices[(i + 1) % 3]), b = distance(point, vertices[(i + 2) % 3]);
      return Math.min(a, b) / Math.max(a, b);
    });
    if (Math.min(...legs) >= .84) {
      var regular = fitRegularPolygon(vertices, Math.max(...vertices.map(function (p, i) {
        return distance(p, vertices[(i + 1) % 3]);
      })));
      if (regular) return regular;
    }
    apex = legs.indexOf(Math.max(...legs));
    if (legs[apex] < .87) return { kind: 'triangle', vertices: vertices };
    var baseA = vertices[(apex + 1) % 3], baseB = vertices[(apex + 2) % 3];
    var mid = { x: (baseA.x + baseB.x) / 2, y: (baseA.y + baseB.y) / 2 };
    var length = distance(baseA, baseB), dx = (baseA.y - baseB.y) / length, dy = (baseB.x - baseA.x) / length;
    var height = (vertices[apex].x - mid.x) * dx + (vertices[apex].y - mid.y) * dy;
    return { kind: 'triangle', vertices: [{ x: mid.x + height * dx, y: mid.y + height * dy }, baseA, baseB] };
  }

  function shapeCandidates(loop, size, segmentDistance) {
    // Split the ring into two open paths so its start point need not be a corner.
    var a = loop.reduce(function (best, point, i) { return point.x < loop[best].x ? i : best; }, 0);
    var ring = loop.slice(a).concat(loop.slice(0, a), loop[a]);
    var opposite = ring.reduce(function (best, point, i) {
      return distance(point, ring[0]) > distance(ring[best], ring[0]) ? i : best;
    }, 0);
    var first = ring.slice(0, opposite + 1), second = ring.slice(opposite);
    var seen = new Set();
    return [.028, .042, .058, .078, .10, .13, .165].flatMap(function (tolerance) {
      var head = simplifyOutline(first, size * tolerance, segmentDistance).slice(0, -1);
      var tail = simplifyOutline(second, size * tolerance, segmentDistance).slice(0, -1);
      var vertices = head.concat(tail);
      // Drop points on a side and small corners caused by rounding or an imperfect closure.
      while (vertices.length > 3) {
        var deviations = vertices.map(function (p, i) {
          return segmentDistance(p, vertices[(i + vertices.length - 1) % vertices.length], vertices[(i + 1) % vertices.length]);
        });
        var smallest = Math.min(...deviations);
        if (smallest > size * Math.max(.057, tolerance * .61)) break;
        vertices.splice(deviations.indexOf(smallest), 1);
      }
      if (vertices.length < 3 || vertices.length > 6) return [];
      var key = vertices.map(function (p) { return loop.indexOf(p); }).join(',');
      if (seen.has(key)) return [];
      seen.add(key);
      return [vertices];
    });
  }

  function convexOutline(points) {
    var sorted = points.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    function edge(sequence) {
      var out = [];
      sequence.forEach(function (point) {
        while (out.length >= 2) {
          var a = out[out.length - 2], b = out[out.length - 1];
          if ((b.x - a.x) * (point.y - b.y) - (b.y - a.y) * (point.x - b.x) > 0) break;
          out.pop();
        }
        out.push(point);
      });
      return out.slice(0, -1);
    }
    return edge(sorted).concat(edge(sorted.reverse()));
  }

  function cornerTurn(ring, index, width) {
    var n = ring.length, centre = ring[index];
    var before = ring[(index - width + n) % n], after = ring[(index + width) % n];
    var ax = centre.x - before.x, ay = centre.y - before.y;
    var bx = after.x - centre.x, by = after.y - centre.y;
    return Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
  }

  function cornerCandidates(ring) {
    var n = ring.length;
    var peaks = ring.map(function (_, i) { return { index: i, turn: cornerTurn(ring, i, 4) }; })
      .filter(function (candidate) { return candidate.turn >= .44; })
      .sort(function (a, b) { return b.turn - a.turn; });
    var chosen = [];
    peaks.forEach(function (candidate) {
      if (chosen.length === 6 || chosen.some(function (index) {
        var gap = Math.abs(candidate.index - index);
        return Math.min(gap, n - gap) < n * .085;
      })) return;
      chosen.push(candidate.index);
    });
    var candidates = [];
    for (var count = 3; count <= chosen.length; count += 1) {
      candidates.push(chosen.slice(0, count).sort(function (a, b) { return a - b; }).map(function (i) { return ring[i]; }));
    }
    return candidates;
  }

  function sharpCorners(vertices, ring) {
    var width = Math.max(3, Math.round(ring.length / (vertices.length * 4.4))), n = ring.length;
    var points = vertices.map(function (vertex) {
      var centre = ring.indexOf(vertex), angle = 0;
      for (var offset = -2; offset <= 2; offset += 1) {
        angle = Math.max(angle, cornerTurn(ring, (centre + offset + n) % n, width));
      }
      return Math.max(0, Math.min(1, (angle - .46) / .68));
    });
    return points.reduce(function (sum, value) { return sum + value; }, 0) / vertices.length;
  }

  function edgeLine(points) {
    var centre = points.reduce(function (sum, p) {
      return { x: sum.x + p.x / points.length, y: sum.y + p.y / points.length };
    }, { x: 0, y: 0 });
    var xx = 0, yy = 0, xy = 0;
    points.forEach(function (p) {
      var dx = p.x - centre.x, dy = p.y - centre.y;
      xx += dx * dx; yy += dy * dy; xy += dx * dy;
    });
    var angle = Math.atan2(2 * xy, xx - yy) / 2;
    return { centre: centre, dx: Math.cos(angle), dy: Math.sin(angle) };
  }

  function refineCorners(vertices, ring, size) {
    var indices = vertices.map(function (p) { return ring.indexOf(p); }).sort(function (a, b) { return a - b; });
    if (indices[0] < 0) return vertices;
    var lines = indices.map(function (from, i) {
      var to = indices[i + 1] ?? indices[0] + ring.length;
      var trim = Math.max(1, Math.floor((to - from) * .18));
      var edge = [];
      for (var j = from + trim; j <= to - trim; j += 1) edge.push(ring[j % ring.length]);
      return edge.length >= 3 ? edgeLine(edge) : null;
    });
    return indices.map(function (index, i) {
      var original = ring[index], prior = lines[(i + lines.length - 1) % lines.length], next = lines[i];
      if (!prior || !next) return original;
      var determinant = prior.dx * next.dy - prior.dy * next.dx;
      if (Math.abs(determinant) < .34) return original;
      var dx = next.centre.x - prior.centre.x, dy = next.centre.y - prior.centre.y;
      var t = (dx * next.dy - dy * next.dx) / determinant;
      var corner = { x: prior.centre.x + t * prior.dx, y: prior.centre.y + t * prior.dy };
      return distance(corner, original) <= size * .20 ? corner : original;
    });
  }

  function fitShape(source, segmentDistance, scale, snapRightAngles) {
    scale = scale || 1;
    var line = fitLine(source, segmentDistance, 16 * scale, 2.8 * scale);
    if (line) return line;
    var sampled = resampleStroke(source), points = sampled.points;
    if (points.length < 3) return null;
    var box = shapeBox(points), w = box.end.x - box.start.x, h = box.end.y - box.start.y;
    var size = Math.min(w, h), span = distance(points[0], points.at(-1));
    if (size < 12 * scale || span > Math.min(sampled.length * .22, Math.max(10 * scale, size * .77))) return null;

    var centre = { x: (box.start.x + box.end.x) / 2, y: (box.start.y + box.end.y) / 2 };
    var radial = points.map(function (point) { return { x: (point.x - centre.x) * 2 / w, y: (point.y - centre.y) * 2 / h }; });
    var radialMean = 0, travel = 0, totalTurn = 0;
    radial.forEach(function (point, i) {
      radialMean += Math.abs(Math.hypot(point.x, point.y) - 1) / radial.length;
      var last = radial[(i + radial.length - 1) % radial.length];
      var turn = Math.atan2(last.x * point.y - last.y * point.x, last.x * point.x + last.y * point.y);
      travel += turn;
      totalTurn += Math.abs(turn);
    });
    // Reject shapes that double back or cover multiple loops, before fitting their outline.
    if (Math.abs(travel) < Math.PI * 1.78 || Math.abs(travel) > Math.PI * 2.22 || totalTurn > Math.PI * 2.62) return null;
    var ellipse = radialMean < .18;

    var ring = points.slice(0, span < size * .025 ? -1 : points.length);
    ring = ring.map(function (p, i, all) {
      var before = all[(i + all.length - 1) % all.length], after = all[(i + 1) % all.length];
      return { x: .76 * p.x + .12 * (before.x + after.x), y: .76 * p.y + .12 * (before.y + after.y) };
    });
    var length = ring.reduce(function (sum, p, i) { return sum + distance(p, ring[(i + 1) % ring.length]); }, 0);
    var best = null, hull = convexOutline(ring);
    if (hull.length < 3) return null;
    var inward = outlineError(points, hull, segmentDistance, size);
    if (inward.mean > .055 && inward.worst > .16) return null;
    var candidates = shapeCandidates(ring, size, segmentDistance).concat(cornerCandidates(ring));
    if (hull.length >= 3) candidates = candidates.concat(shapeCandidates(hull, size, segmentDistance));
    candidates.forEach(function (vertices) {
      var n = vertices.length, perimeter = 0, direction = 0;
      for (var i = 0; i < n; i += 1) {
        var a = vertices[i], b = vertices[(i + 1) % n], c = vertices[(i + 2) % n];
        var side = distance(a, b);
        var turn = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
        if (side < size * .18 || !turn || direction && Math.sign(turn) !== direction) return;
        perimeter += side;
        direction = Math.sign(turn);
      }
      if (length > perimeter * 1.36 || length < perimeter * .87) return;
      var strength = sharpCorners(vertices, ring);
      if (strength < (n > 4 ? .27 : .34)) return;
      [vertices, refineCorners(vertices, ring, size)].forEach(function (corners) {
        var fit = n === 3 ? fitTriangle(corners, snapRightAngles !== false) : n === 4 ? fitRectangle(corners) : fitRegularPolygon(corners, size);
        if (!fit) return;
        var error = outlineError(points, fit.vertices, segmentDistance, size);
        if (error.worst > (n > 4 ? .18 : .23) || error.mean > (n > 4 ? .078 : .105)) return;
        var score = error.mean + (n > 4 ? .009 : 0) - .038 * strength;
        if (!best || score < best.score) best = { fit: fit, score: score, strength: strength };
      });
    });
    if (ellipse && (!best || radialMean < .075 && best.strength < .62 || radialMean * .79 + .026 * best.strength < best.score)) {
      if (size / Math.max(w, h) < .84) return Object.assign({}, box, { kind: 'ellipse' });
      var radius = (w + h) / 4;
      return { kind: 'circle', start: { x: centre.x - radius, y: centre.y - radius },
        end: { x: centre.x + radius, y: centre.y + radius } };
    }
    return best ? shapeBox(best.fit.vertices, best.fit.kind, best.fit.vertices) : null;
  }

  function snapShapeOrientation(fit) {
    if (!fit.vertices) return fit;
    var vertices = fit.vertices, n = vertices.length;
    var rotations = vertices.map(function (p, i) {
      // FitTriangle stores the right corner first. Use its legs to align a right triangle.
      if (fit.kind === 'right-triangle' && i === 1) return Infinity;
      var q = vertices[(i + 1) % n];
      var angle = Math.atan2(q.y - p.y, q.x - p.x);
      var rightAngle = Math.round(angle / (Math.PI / 2)) * Math.PI / 2;
      return rightAngle - angle;
    });
    var edge = rotations.reduce(function (closest, angle) {
      return Math.abs(angle) < Math.abs(closest) ? angle : closest;
    }, Infinity);
    var cx = vertices.reduce(function (sum, v) { return sum + v.x / n; }, 0);
    var cy = vertices.reduce(function (sum, v) { return sum + v.y / n; }, 0);
    var points = vertices.map(function (p) {
      return { x: cx + (p.x - cx) * Math.cos(edge) - (p.y - cy) * Math.sin(edge),
        y: cy + (p.x - cx) * Math.sin(edge) + (p.y - cy) * Math.cos(edge) };
    });
    return shapeBox(points, fit.kind, points);
  }

  function evenlySpaced(from, to, step) {
    var count = Math.floor((to - from) / step + 1e-8) + 1;
    if (![from, to, step].every(Number.isFinite) || step <= 0 || to < from || count > 24) {
      throw new Error('Use a positive step and a range with 1 to 24 rows.');
    }
    return Array.from({ length: count }, function (_, index) { return from + index * step; });
  }

  function measurementSheet(source) {
    var rows = source.split(/\r?\n/).map(function (text, index) { return { text: text.trim(), line: index + 1 }; })
      .filter(function (row) { return row.text; });
    function fields(line) {
      return (line.includes('\t') ? line.split('\t') : /[,;]/.test(line) ? line.split(/[,;]/) : line.split(/\s+/)).map(function (part) { return part.trim(); });
    }
    var first = fields(rows[0]?.text || ''), headers = [];
    if (first.length === 2 && first.every(function (part) { return /^[a-zµμ°]/i.test(part) && !/^(?:nan|infinity)$/i.test(part); })) {
      headers = first.map(function (part) { return part.slice(0, 36); });
      rows.shift();
    }
    if (rows.length < 2 || rows.length > 500) throw new Error('Enter 2 to 500 measurement pairs. You can include axis names in the first row.');
    var pairs = rows.map(function (row) {
      var parts = fields(row.text);
      if (parts.length !== 2 || !parts.every(function (part) { return /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(part); })) {
        throw new Error('Line ' + row.line + ' needs two numbers.');
      }
      var pair = parts.map(Number);
      if (!pair.every(function (value) { return Number.isFinite(value) && Math.abs(value) <= 1e100; })) {
        throw new Error('Line ' + row.line + ' contains a number outside the supported range.');
      }
      return pair;
    });
    return { headers: headers, pairs: pairs };
  }

  function parseMeasurements(source) { return measurementSheet(source).pairs; }

  function regression(pairs) {
    var x0 = pairs[0][0], y0 = pairs[0][1], sx = 0, sy = 0;
    pairs.forEach(function ([x, y]) {
      sx = Math.max(sx, Math.abs(x - x0)); sy = Math.max(sy, Math.abs(y - y0));
    });
    if (!sx) return null;
    if (!sy) return { slope: 0, intercept: y0, rSquared: null };
    // Centre at an actual observation, then scale to avoid squaring tiny differences.
    var mx = 0, my = 0;
    pairs.forEach(function ([x, y]) { mx += (x - x0) / sx; my += (y - y0) / sy; });
    mx /= pairs.length; my /= pairs.length;
    var xx = 0, xy = 0, yy = 0;
    pairs.forEach(function ([x, y]) {
      var dx = (x - x0) / sx - mx, dy = (y - y0) / sy - my;
      xx += dx * dx; xy += dx * dy; yy += dy * dy;
    });
    var slope = (xy / xx * sy) / sx;
    var intercept = y0 - slope * x0 + (my - xy / xx * mx) * sy;
    if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return null;
    return { slope: slope, intercept: intercept, rSquared: Math.min(1, (xy / Math.sqrt(xx) / Math.sqrt(yy)) ** 2) };
  }

  var elements = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' '));

  function parseFormula(source) {
    var formula = source.replace(/\s/g, '').replace(/^\d+/, '').replace(/\((?:aq|g|l|s)\)$/, '');
    if (!formula) throw new Error('Enter a chemical formula for each reactant and product.');
    var atoms = new Map();
    function add(target, counts, amount) {
      counts.forEach(function (count, name) { target.set(name, (target.get(name) || 0n) + count * amount); });
    }
    formula.split(/[·.]/).forEach(function (part) {
      var factor = /^(\d+)(?=[A-Z(\[])/.exec(part);
      if (factor) part = part.slice(factor[0].length);
      var tokens = part.match(/[A-Z][a-z]?|\d+|[()[\]]/g) || [];
      if (!tokens.length || tokens.join('') !== part) throw new Error('Check the formula ' + formula + '. Use neutral compounds such as Ca(OH)2.');
      var groups = [{ atoms: new Map(), opening: '' }];
      function amount(index) {
        if (!/^\d+$/.test(tokens[index] || '')) return 1n;
        var n = BigInt(tokens[index]);
        if (n < 1n || n > 10000n) throw new Error('Use subscripts from 1 to 10,000.');
        return n;
      }
      for (var i = 0; i < tokens.length; i += 1) {
        var token = tokens[i], group = groups.at(-1);
        if (token === '(' || token === '[') {
          groups.push({ atoms: new Map(), opening: token });
        } else if (token === ')' || token === ']') {
          if (groups.length < 2 || group.opening !== (token === ')' ? '(' : '[') || !group.atoms.size) {
            throw new Error('Check the brackets in ' + formula + '.');
          }
          groups.pop();
          add(groups.at(-1).atoms, group.atoms, amount(i + 1));
          if (/^\d+$/.test(tokens[i + 1] || '')) i += 1;
        } else {
          if (!elements.has(token)) throw new Error('Check the element symbol ' + token + '.');
          group.atoms.set(token, (group.atoms.get(token) || 0n) + amount(i + 1));
          if (/^\d+$/.test(tokens[i + 1] || '')) i += 1;
        }
      }
      if (groups.length !== 1) throw new Error('Close the brackets in ' + formula + '.');
      add(atoms, groups[0].atoms, factor ? BigInt(factor[0]) : 1n);
    });
    return { formula: formula, atoms: atoms };
  }

  function gcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b) [a, b] = [b, a % b];
    return a;
  }

  function reduceRow(row) {
    var divisor = row.reduce(gcd, 0n);
    return divisor ? row.map(function (value) { return value / divisor; }) : row;
  }

  function balanceEquation(source) {
    var sides = source.trim().split(/(?:->|→|⇌|=)/);
    if (sides.length !== 2 || !sides.every(function (side) { return side.trim(); })) {
      throw new Error('Separate the reactants and products with → or ->.');
    }
    var compounds = sides.map(function (side) { return side.split('+').map(parseFormula); });
    var species = compounds.flat(), n = species.length;
    if (n > 16) throw new Error('Use up to 16 compounds per equation.');
    var atomNames = new Set(species.flatMap(function (item) { return Array.from(item.atoms.keys()); }));
    var matrix = Array.from(atomNames, function (name) {
      return species.map(function (item, i) { return (item.atoms.get(name) || 0n) * (i < compounds[0].length ? 1n : -1n); });
    });
    var pivots = [];
    for (var col = 0; col < n && pivots.length < matrix.length; col += 1) {
      var row = pivots.length;
      var candidate = matrix.findIndex(function (values, i) { return i >= row && values[col] !== 0n; });
      if (candidate < 0) continue;
      [matrix[row], matrix[candidate]] = [matrix[candidate], matrix[row]];
      var pivot = matrix[row];
      matrix = matrix.map(function (values, i) {
        if (i === row || !values[col]) return values;
        return reduceRow(values.map(function (value, j) { return value * pivot[col] - values[col] * pivot[j]; }));
      });
      pivots.push(col);
    }
    if (pivots.length !== n - 1) {
      throw new Error(pivots.length === n ? 'These reactants and products cannot be balanced as entered.' :
        'This equation has multiple balances. Enter one reaction with its products.');
    }
    var free = species.findIndex(function (_, index) { return !pivots.includes(index); });
    var multiple = matrix.slice(0, pivots.length).reduce(function (acc, row, index) { return acc * row[pivots[index]]; }, 1n);
    var coefficients = species.map(function (_, index) {
      var row = pivots.indexOf(index);
      return row < 0 ? multiple : -matrix[row][free] * (multiple / matrix[row][index]);
    });
    if (coefficients[free] < 0n) coefficients = coefficients.map(function (number) { return -number; });
    coefficients = reduceRow(coefficients);
    if (coefficients.some(function (number) { return number <= 0n; })) {
      throw new Error('The equation has no balance with positive coefficients on these sides.');
    }
    var terms = species.map(function (item, i) {
      var coefficient = coefficients[i] === 1n ? '' : String(coefficients[i]);
      return { text: coefficient + item.formula, latex: coefficient + '\\mathrm{' + item.formula.replace(/\d+/g, function (n, i) {
        return item.formula[i - 1] === '·' || item.formula[i - 1] === '.' ? n : '_{' + n + '}';
      }).replace(/[·.]/g, '\\cdot ') + '}' };
    });
    return {
      text: terms.slice(0, compounds[0].length).map(function (item) { return item.text; }).join(' + ') + ' → ' +
        terms.slice(compounds[0].length).map(function (item) { return item.text; }).join(' + '),
      latex: terms.slice(0, compounds[0].length).map(function (item) { return item.latex; }).join('+') + '\\longrightarrow ' +
        terms.slice(compounds[0].length).map(function (item) { return item.latex; }).join('+')
    };
  }

  window.MathpadStudy = { fitShape: fitShape, fitLine: fitLine, snapShapeOrientation: snapShapeOrientation, evenlySpaced: evenlySpaced, parseMeasurements: parseMeasurements, measurementSheet: measurementSheet,
    regression: regression, balanceEquation: balanceEquation };
})();
