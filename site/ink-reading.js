/* Reading handwriting: tidies what the recogniser returns (logs, integrals, proof symbols, a trailing ! or ×) and orders the choices offered in Convert. Pure functions; editor.js imports them. */
(function () {
  'use strict';
  var { pointSegmentDistance, strokeBounds, boxesIntersect } = window.MathpadStrokeGeometry;

  function inkEndsWithCross(strokes) {
    if (strokes.length < 2) return false;
    var lines = strokes.slice().sort(function (a, b) { return a.inkOrder - b.inkOrder; }).slice(-2).map(function (stroke) {
      return window.MathpadStudy.fitLine(stroke.points, pointSegmentDistance, 7, 1.6);
    });
    if (lines.some(function (line) { return !line; })) return false;
    var [a, b] = lines;
    var dx = a.end.x - a.start.x, dy = a.end.y - a.start.y;
    var ex = b.end.x - b.start.x, ey = b.end.y - b.start.y;
    if (Math.abs(dx) < 3 || Math.abs(ex) < 3 || Math.hypot(dx, dy) / Math.hypot(ex, ey) > 1.8 ||
        Math.hypot(ex, ey) / Math.hypot(dx, dy) > 1.8) return false;
    var m = dy / dx, n = ey / ex;
    if (m * n >= 0 || [m, n].some(function (slope) { return Math.abs(slope) < .37 || Math.abs(slope) > 2.9; })) return false;
    var determinant = dx * ey - dy * ex;
    var ox = b.start.x - a.start.x, oy = b.start.y - a.start.y;
    var t = (ox * ey - oy * ex) / determinant, u = (ox * dy - oy * dx) / determinant;
    return t > .19 && t < .81 && u > .19 && u < .81;
  }

  function inkEndsWithUpright(strokes) {
    var ordered = strokes.slice().sort(function (a, b) { return a.inkOrder - b.inkOrder; });
    var latest = ordered.at(-1), box = strokeBounds(latest);
    if (!box || box.h < 13 || box.w > box.h * .45) return false;
    var line = window.MathpadStudy.fitLine(latest.points, pointSegmentDistance, 10, 1.8);
    if (!line || Math.abs(line.end.x - line.start.x) > box.h * .21) return false;
    // A connected crossbar, as on a seven, makes the upright ambiguous.
    return ordered.slice(0, -1).every(function (stroke) {
      return !boxesIntersect(strokeBounds(stroke), box);
    });
  }

  function integralSideLimits(latex) {
    return latex.replace(/\\(int|iint|iiint|oint)(?![A-Za-z])\s*(?:\\(?:displaylimits|limits|nolimits)\s*)?(?=[_^])/g,
      '\\$1\\nolimits');
  }

  function inkHasTheta(strokes) {
    if (strokes.length < 2 || strokes.length > 12) return false;
    return strokes.some(function (outer) {
      var box = strokeBounds(outer), endpoints = outer.points;
      if (box.h < 12 || box.w < 9 || endpoints.length < 8 ||
          Math.hypot(endpoints[0].x - endpoints.at(-1).x, endpoints[0].y - endpoints.at(-1).y) > Math.min(box.h, box.w) * .35) return false;
      return strokes.some(function (inner) {
        if (outer === inner) return false;
        var bar = strokeBounds(inner);
        if (bar.w < box.w * .50 || bar.w > box.w * 1.25 || bar.h > box.h * .28) return false;
        return Math.abs(bar.x + bar.w / 2 - box.x - box.w / 2) < box.w * .21 &&
          Math.abs(bar.y + bar.h / 2 - box.y - box.h / 2) < box.h * .19;
      });
    });
  }

  function inkEndsWithBang(strokes) {
    if (strokes.length < 2) return false;
    var sorted = strokes.slice().sort(function (a, b) { return a.inkOrder - b.inkOrder; });
    var [stemStroke, dotStroke] = sorted.slice(-2), stem = strokeBounds(stemStroke), dot = strokeBounds(dotStroke);
    if (!stem || !dot || stem.h < 9 || stem.w > stem.h * .62 || Math.max(dot.w, dot.h) > stem.h * .38) return false;
    var gap = dot.y + dot.h / 2 - (stem.y + stem.h);
    return gap > -dot.h / 4 && gap < stem.h * .55 &&
      Math.abs(dot.x + dot.w / 2 - stem.x - stem.w / 2) < stem.h * .31;
  }

  function inkProofSymbol(strokes) {
    if (strokes.length !== 3) return null;
    var dots = strokes.map(strokeBounds).map(function (box) {
      return { x: box.x + box.w / 2, y: box.y + box.h / 2, width: Math.max(box.w, box.h) };
    }).sort(function (a, b) { return a.y - b.y; });
    var size = Math.max(...dots.map(function (dot) { return dot.width; }));
    function matches(tip, a, b) {
      var gap = Math.abs(a.x - b.x), height = Math.abs(tip.y - (a.y + b.y) / 2);
      return gap > size * 1.55 && height > Math.max(size * 1.35, gap * .48) && height < gap * 1.6 &&
        Math.abs(a.y - b.y) < height * .3 && Math.abs(tip.x - (a.x + b.x) / 2) < gap * .3;
    }
    if (matches(dots[0], dots[1], dots[2])) return ['\\therefore', '∴', 'Therefore'];
    if (matches(dots[2], dots[0], dots[1])) return ['\\because', '∵', 'Because'];
    return null;
  }

  function cleanHandwrittenLog(text) {
    // OCR may split the letters, attach them to x, or mistake the l for 1 or (.
    var log = /(^|[^A-Za-z\\]|[xyabce])(?:\\operatorname\s*\{\s*l\s*n\s*\}|\\mathrm\s*\{\s*l\s*n\s*\}|\\ln|\\ell\s*n|[lI1|]\s*n)\s*(?=\\left\s*\(|[({]|\\theta\b|[xyabcteθ](?![A-Za-z])|\d)/g;
    var bare = /\\ln\s*(\\theta\b|[xyabcteθ]|\d+(?:\.\d+)?)(\s*\^(?:\s*\{[^{}]+\}|\s*\d))?(?![A-Za-z\d.^])/g;
    return text.replace(log, '$1\\ln ').replace(bare, function (_, argument, power) {
      return '\\ln(' + argument + (power || '') + ')';
    });
  }

  function cleanRecognisedMath(text) {
    return cleanHandwrittenLog(integralSideLimits(text)
      .replace(/[−–]/g, '-')
      .replace(/[×·]/g, '\\cdot ')
      .replace(/÷/g, '\\div ')
      .replace(/π/g, '\\pi ')
      .replace(/∞/g, '\\infty ')
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, function (power) { return '^{' + power.normalize('NFKC').replace(/−/g, '-') + '}'; })
      .replace(/\b([cC])\s*[0O]\s*[sS](?=\s*[({xyθ])/g, 'cos')
      .replace(/(?<![a-zA-Z\\])(?:t[a4]n|taη)(?=\s*[({xyθ])/gi, 'tan')
      .replace(/[θϑ]|\\vartheta\b/g, '\\theta ')
      .replace(/(?<![\w\\])theta(?![a-z])/gi, '\\theta ')
      // Function names written as letters ("sinx", "sin^2 x", "x sin x", "secθ") become operators, so they
      // read as sin of x rather than s·i·n·x. Longest names first; an optional power stays attached.
      .replace(/(?<!\\[A-Za-z]*)(arcsin|arccos|arctan|sinh|cosh|tanh|cosec|s\s*[i1l]\s*n|c\s*o\s*s|t\s*a\s*n|sec|csc|cot|exp)(\s*\^\s*(?:\{[^}]*\}|-?\d))?(?=\s*(?:[({A-Za-zθ0-9]|\\[a-z]))/gi, function (match, name, power) {
        name = name.toLowerCase().replace(/\s/g, '').replace(/[1l]/, 'i').replace('cosec', 'csc');
        return '\\' + name + (power ? power.replace(/\s/g, '') : '') + ' ';
      })
      .trim());
  }

  function writingChoices(candidates) {
    var revised = candidates.map(function (result) {
      return result.replace(/\b(?:there\s*fore|therofore|therefor|there\s*4)\b/gi, function (word) {
        return /^[A-Z]/.test(word) ? 'Therefore' : 'therefore';
      }).replace(/\b(?:beacuse|becuase|becaus|becouse)\b/gi, function (word) {
        return /^[A-Z]/.test(word) ? 'Because' : 'because';
      }).replace(/\b[1Il][Oo]\b(?=\s*(?:dollars?|cents?|units?|metres?|seconds?|days?|marks?)\b)/g, '10');
    });
    return revised.concat(candidates);
  }

  // Give the writer control of ambiguous characters. Each alternative edits
  // one occurrence, never a whole equation or the name of a LaTeX command.
  function corrections(text) {
    var swaps = { '1': '7', '7': '1', '9': 'q', q: '9', '0': '\\theta ', '\\theta': '0',
      '(': '!', '!': '(', '\\ln': '1n', '1n': '\\ln ', 'O': '0', 'l': '1', 'z': '2', '2': 'z' };
    var results = [];
    for (var match of text.matchAll(/\\[a-zA-Z]+|1n(?=\s*[(xy])|[179q0(!Olz2]/g)) {
      var token = match[0], start = match.index;
      var to = swaps[token];
      if (!to || (token === '(' && start !== text.length - 1)) continue;
      if (/\d/.test(token) && token.length === 1 && (/\d|\./.test(text[start-1] || '') || /\d|\./.test(text[start+1] || ''))) continue;
      var end = start + token.length;
      var value = text.slice(0, start) + to + text.slice(end);
      var context = text.slice(Math.max(0,start-3),end+3);
      results.push({ token, to, start, end, value, context });
    }
    return results;
  }

  window.MathpadInkReading = { corrections, inkEndsWithCross: inkEndsWithCross, inkEndsWithUpright: inkEndsWithUpright, integralSideLimits: integralSideLimits, inkHasTheta: inkHasTheta, inkEndsWithBang: inkEndsWithBang, inkProofSymbol: inkProofSymbol, cleanHandwrittenLog: cleanHandwrittenLog, cleanRecognisedMath: cleanRecognisedMath, writingChoices: writingChoices };
})();
