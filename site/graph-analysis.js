/* Analyse the real domain independently of the visible plot, preserving holes and periodic families. */
(function () {
  'use strict';

  const { evaluateCompiled } = window.MathpadGraphMaths;
  const { formatEquationNode } = window.NotesMathInput;
  const { rationalPolynomial, polynomialRoots, sameRoot } = window.MathpadMath;
  const { actionTex } = window.MathpadCalculate;
  const SAMPLE_COUNT = 600;
  const MAX_LIST = 10;

  function sameNumber(a, b) {
    return sameRoot(a, b);
  }

  function distinct(values) {
    return values.filter(Number.isFinite).sort((a, b) => a - b)
      .filter((value, i, list) => !i || !sameNumber(value, list[i - 1]));
  }

  function crosses(a, b) {
    return Number.isFinite(a) && Number.isFinite(b) && Math.sign(a) * Math.sign(b) === -1;
  }

  function bisect(fn, a, b, fa, fb) {
    const scale = Math.max(Math.abs(fa), Math.abs(fb));
    // Giving zero its own sample makes exact origin crossings independent of the grid.
    if (a < 0 && b > 0) {
      const zero = fn(0);
      if (zero === 0) return 0;
      if (!Number.isFinite(zero)) return null;
      if (crosses(fa, zero)) { b = 0; fb = zero; }
      else { a = 0; fa = zero; }
    }
    for (let i = 0; i < 64; ++i) {
      const x = a + (b - a) / 2;
      if (x === a || x === b) break;
      const y = fn(x);
      if (!Number.isFinite(y)) return null;
      if (y === 0) return x;
      if (crosses(fa, y)) { b = x; fb = y; }
      else { a = x; fa = y; }
    }
    // Reject jumps and poles whose sign changes without approaching zero.
    const useLeft = Math.abs(fa) < Math.abs(fb);
    return Math.abs(useLeft ? fa : fb) <= scale * 1e-7 ? (useLeft ? a : b) : null;
  }

  function sampledZeros(fn, min, max, count = SAMPLE_COUNT) {
    const span = max - min, step = span / count;
    const xs = Array.from({ length: count + 1 }, (_, i) => i === count ? max : min + i * step);
    if (min < 0 && max > 0) xs.push(0);
    const samples = distinct(xs).map(x => ({ x, y: fn(x) }));
    const found = [];
    for (let i = 0; i < samples.length; ++i) {
      const { x, y } = samples[i], previous = samples[i - 1], next = samples[i + 1];
      if (y === 0 && previous?.y !== 0 && next?.y !== 0 &&
          (Number.isFinite(previous?.y) || Number.isFinite(next?.y))) found.push(x);
      if (previous && crosses(previous.y, y)) found.push(bisect(fn, previous.x, x, previous.y, y));
    }
    return distinct(found);
  }

  function evaluatePolynomial(coefficients, x) {
    return coefficients.reduceRight((sum, coefficient) => sum * x + coefficient, 0);
  }

  function substitute(node, values) {
    return node.transform(part => part.isSymbolNode && Object.hasOwn(values, part.name) ?
      new window.math.ConstantNode(values[part.name]) : part);
  }

  function inverseRoots(source, target = 0, depth = 0) {
    if (depth > 20 || !Number.isFinite(target)) return null;
    let node = source;
    while (node.isParenthesisNode) node = node.content;
    const fraction = rationalPolynomial(node, 'x');
    if (fraction) {
      const length = Math.max(fraction.top.length, fraction.bottom.length);
      const equation = Array.from({ length }, (_, i) => (fraction.top[i] || 0) - target * (fraction.bottom[i] || 0));
      return { points: polynomialRoots(equation), everywhere: !equation.some(Boolean) };
    }
    const args = node.args;
    if (!args?.length) return null;
    const constant = window.MathpadMath.constant;
    const [a, b] = args, ca = constant(a), cb = b && constant(b);
    const from = (part, value) => inverseRoots(part, value, depth + 1);
    const combine = results => results.every(Boolean) ? {
      points: distinct(results.flatMap(result => result.points)),
      everywhere: results.some(result => result.everywhere)
    } : null;
    if (node.isOperatorNode) {
      if (node.op === '+' && ca !== null) return from(b, target - ca);
      if (node.op === '+' && cb !== null) return from(a, target - cb);
      if (node.op === '-' && !b) return from(a, -target);
      if (node.op === '-' && ca !== null) return from(b, ca - target);
      if (node.op === '-' && cb !== null) return from(a, target + cb);
      if (node.op === '*' && ca !== null && ca) return from(b, target / ca);
      if (node.op === '*' && cb !== null && cb) return from(a, target / cb);
      if (node.op === '*' && target === 0) return combine(args.map(part => from(part, 0)));
      if (node.op === '/' && cb !== null && cb) return from(a, target * cb);
      if (node.op === '/' && target === 0) return from(a, 0);
      if (node.op === '/' && ca !== null && target) return from(b, ca / target);
      if (node.op === '^' && ca > 0 && ca !== 1) {
        return target > 0 ? from(b, Math.log(target) / Math.log(ca)) : { points: [], everywhere: false };
      }
      if (node.op === '^' && cb !== null && cb !== 0) {
        if (target === 0) return cb > 0 ? from(a, 0) : { points: [], everywhere: false };
        if (Number.isInteger(cb)) {
          if (target < 0 && cb % 2 === 0) return { points: [], everywhere: false };
          const root = Math.sign(target) * Math.abs(target) ** (1 / cb);
          return cb % 2 === 0 ? combine([from(a, root), from(a, -root)]) : from(a, root);
        }
      }
    }
    if (node.isFunctionNode) {
      const name = node.fn.name;
      if (name === 'abs') return target < 0 ? { points: [], everywhere: false } : combine([from(a, target), from(a, -target)]);
      if (name === 'sqrt') return target < 0 ? { points: [], everywhere: false } : from(a, target * target);
      if (name === 'cbrt') return from(a, target ** 3);
      if (name === 'exp') return target > 0 ? from(a, Math.log(target)) : { points: [], everywhere: false };
      if (['log', 'log2', 'log10'].includes(name)) {
        const base = name === 'log2' ? 2 : name === 'log10' ? 10 : cb ?? Math.E;
        return base > 0 && base !== 1 ? from(a, base ** target) : null;
      }
      const invert = { sinh: Math.asinh, cosh: Math.acosh, tanh: Math.atanh, asinh: Math.sinh, acosh: Math.cosh, atanh: Math.tanh };
      if (name === 'cosh') return target >= 1 ? combine([from(a, Math.acosh(target)), from(a, -Math.acosh(target))]) : { points: [], everywhere: false };
      if (name === 'tanh' && Math.abs(target) >= 1 || name === 'acosh' && target < 0) return { points: [], everywhere: false };
      if (Object.hasOwn(invert, name)) return from(a, invert[name](target));
    }
    return null;
  }

  function searchAnchors(node) {
    const anchors = [0];
    node?.traverse(part => {
      const fraction = rationalPolynomial(part, 'x');
      if (fraction) anchors.push(...polynomialRoots(fraction.top), ...polynomialRoots(fraction.bottom));
    });
    return distinct(anchors);
  }

  function numericRealZeros(node, fn) {
    // Logarithmic samples cover both tails. Local samples around expression boundaries
    // retain detail near a distant shift without squeezing the whole line into one grid.
    const anchors = searchAnchors(node), xs = [0], found = [];
    for (let exponent = -40; exponent <= 48; exponent += .25) {
      const x = 2 ** exponent;
      xs.push(-x, x);
    }
    for (const centre of anchors) {
      const radius = Math.max(1, Math.abs(centre) * 1e-4);
      for (let i = -100; i <= 100; ++i) xs.push(centre + radius * i / 10);
    }
    const samples = distinct(xs).map(x => ({ x, y: fn(x) }));
    samples.forEach(({ x, y }, i) => {
      const before = samples[i - 1], after = samples[i + 1];
      if (y === 0 && crosses(before?.y, after?.y)) found.push(x);
      if (before && crosses(before.y, y)) found.push(bisect(fn, before.x, x, before.y, y));
    });
    return distinct(found);
  }

  function solve(node, fn, min, max) {
    const exact = node && inverseRoots(node);
    if (exact) return { ...exact, points: exact.points.filter(x => x >= min && x <= max) };
    const points = Number.isFinite(min) && Number.isFinite(max) ? sampledZeros(fn, min, max) : numericRealZeros(node, fn);
    return { points: points.filter(x => x >= min && x <= max), everywhere: false };
  }

  function commonPeriod(left, right) {
    if (left === null || right === null) return null;
    if (!left || !right) return left || right;
    for (let denominator = 1; denominator <= 64; ++denominator) {
      const numerator = Math.round(left / right * denominator);
      if (numerator && Math.abs(left * denominator - right * numerator) <= 64 * Number.EPSILON * Math.max(left * denominator, right * numerator)) {
        return left * denominator;
      }
    }
    return null;
  }

  function periodOf(source) {
    let node = source;
    while (node.isParenthesisNode) node = node.content;
    if (!window.MathpadMath.dependsOn(node, 'x')) return 0;
    if (node.isSymbolNode) return null;
    if (node.isFunctionNode && ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'].includes(node.fn.name)) {
      const fraction = rationalPolynomial(node.args[0], 'x');
      if (fraction?.top.length === 2 && fraction.bottom.length === 1) {
        const frequency = fraction.top[1] / fraction.bottom[0];
        return (['tan', 'cot'].includes(node.fn.name) ? Math.PI : 2 * Math.PI) / Math.abs(frequency);
      }
    }
    if (!node.args) return null;
    return node.args.map(periodOf).reduce(commonPeriod, 0);
  }

  function analysisScope(spec, model) {
    if (model.relation) return { min: -Infinity, max: Infinity, period: 0 };
    const node = substitute(model.compiled.node, model.params);
    const period = periodOf(node);
    if (period > 0 && Number.isFinite(period)) return { min: -period, max: 2 * period, period };
    return { min: spec.timeAxis ? 0 : -Infinity, max: Infinity, period: 0 };
  }

  function interior(start, end) {
    if (start === -Infinity && end === Infinity) return 0;
    if (start === -Infinity) return end - Math.max(1, Math.abs(end));
    if (end === Infinity) return start + Math.max(1, Math.abs(start));
    return start + (end - start) / 2;
  }

  function nodeValue(node, x) {
    try {
      const value = node.compile().evaluate({ x });
      return typeof value === 'number' ? value : NaN;
    } catch (error) { return NaN; }
  }

  function inRealDomain(node, x) {
    if (node.isParenthesisNode) return inRealDomain(node.content, x);
    if (!node.args?.length) return !Number.isNaN(nodeValue(node, x));
    if (!node.args.every(part => inRealDomain(part, x))) return false;
    const [a, b] = node.args.map(part => nodeValue(part, x));
    if (node.isOperatorNode) {
      if (node.op === '/') return b !== 0;
      if (node.op === '^') return !(a === 0 && b < 0) && !(a < 0 && !Number.isInteger(b));
    }
    if (node.isFunctionNode) {
      const name = node.fn.name;
      if (['log', 'log2', 'log10'].includes(name)) return a > 0;
      if (name === 'sqrt') return a >= 0;
      if (['asin', 'acos'].includes(name)) return Math.abs(a) <= 1;
      if (['asec', 'acsc'].includes(name)) return Math.abs(a) >= 1;
      if (name === 'acosh') return a >= 1;
      if (name === 'atanh') return Math.abs(a) < 1;
      if (['exp', 'sinh', 'cosh', 'tanh', 'asinh', 'cbrt', 'abs'].includes(name)) return true;
    }
    return !Number.isNaN(nodeValue(node, x));
  }

  function derivativeSign(node, value, x) {
    if (!node) return Math.sign(value);
    if (node.isParenthesisNode) return derivativeSign(node.content, value, x);
    if (node.isFunctionNode && node.fn.name === 'exp') return 1;
    const [a, b] = node.args || [];
    if (node.op === '*' || node.op === '/') {
      return node.args.map(part => derivativeSign(part, nodeValue(part, x), x)).reduce((sign, next) => sign * next, 1);
    }
    if (node.op === '-' && !b) return -derivativeSign(a, nodeValue(a, x), x);
    if (node.op === '^') {
      const base = nodeValue(a, x), exponent = nodeValue(b, x);
      if (base > 0) return 1;
      if (base < 0 && Number.isInteger(exponent)) return exponent % 2 ? -1 : 1;
    }
    return Math.sign(value);
  }

  function stableDerivative(node, fallback) {
    const fraction = node && rationalPolynomial(node, 'x');
    return fraction ? x => evaluatePolynomial(fraction.top, x) / evaluatePolynomial(fraction.bottom, x) : fallback;
  }

  function intervalSigns(fn, first, second, x, span, firstNode, secondNode) {
    let slope = first?.(x), bend = second?.(x);
    if (typeof slope === 'number' && typeof bend === 'number' && !Number.isNaN(slope) && !Number.isNaN(bend)) return [derivativeSign(firstNode, slope, x), derivativeSign(secondNode, bend, x)];
    const h = Math.min(span / 8, (1 + Math.abs(x)) / 1024);
    if (x + h === x || x - h === x) return [Math.sign(slope), Math.sign(bend)];
    const left = fn(x - h), middle = fn(x), right = fn(x + h);
    if (![left, middle, right].every(Number.isFinite)) return [Math.sign(slope), Math.sign(bend)];
    const noise = 32 * Number.EPSILON * Math.max(Math.abs(left), Math.abs(middle), Math.abs(right));
    const difference = right - left, curvature = (right - middle) - (middle - left);
    if (!Number.isFinite(slope)) slope = Math.abs(difference) <= noise ? 0 : difference;
    if (!Number.isFinite(bend)) bend = Math.abs(curvature) <= noise ? 0 : curvature;
    return [Math.sign(slope), Math.sign(bend)];
  }

  function featureBoundaries(node, min, max) {
    if (!node) return [];
    const inputs = new Map();
    const { math } = window;
    function add(argument, excluded = false, pivot = argument, value = 0) {
      const key = argument.toString();
      const original = inputs.get(key);
      inputs.set(key, { argument, excluded: excluded || original?.excluded || false, pivot: pivot.toString(), value });
    }
    function boundaryAt(argument, value, excluded) {
      add(new math.OperatorNode('-', 'subtract', [argument, new math.ConstantNode(value)]), excluded, argument, value);
    }
    node.traverse(part => {
      if (part.isOperatorNode) {
        if (part.op === '/') add(part.args[1], true);
        if (part.op === '^') {
          const exponent = window.MathpadMath.constant(part.args[1]);
          if (exponent !== null && (exponent < 0 || !Number.isInteger(exponent))) add(part.args[0], exponent < 0);
        }
      }
      if (!part.isFunctionNode) return;
      const name = part.fn.name, argument = part.args[0];
      if (['log', 'log2', 'log10'].includes(name)) add(argument, true);
      else if (['abs', 'sqrt', 'cbrt', 'nthRoot', 'sign'].includes(name)) add(argument);
      else if (['asin', 'acos', 'asec', 'acsc', 'atanh'].includes(name)) {
        boundaryAt(argument, -1, name === 'atanh');
        boundaryAt(argument, 1, name === 'atanh');
      } else if (name === 'acosh') boundaryAt(argument, 1);
      else if (['tan', 'sec', 'cot', 'csc'].includes(name)) {
        add(new math.FunctionNode(['tan', 'sec'].includes(name) ? 'cos' : 'sin', [argument]), true);
      } else if (['min', 'max'].includes(name) && part.args.length === 2) {
        add(new math.OperatorNode('-', 'subtract', part.args), false);
      }
    });
    const positions = [];
    for (const { argument, excluded, pivot, value } of inputs.values()) {
      const code = argument.compile();
      const zeros = solve(argument, x => evaluateCompiled(code, x, {}), min, max).points;
      zeros.forEach(x => positions.push({ x, excluded, pivot, value }));
    }
    return positions.sort((a, b) => a.x - b.x);
  }

  function oneSide(fn, x, span, direction) {
    const h = Math.max(Math.abs(x) * Number.EPSILON * 4096, Math.min(span / 12, 1 / 256));
    const xs = [h, h / 8, h / 64, h / 512].map(step => x + direction * step);
    if (!(h > 0) || xs.at(-1) === x) return { value: NaN, error: 0 };
    const [a, b, c, d] = xs.map(fn);
    if (![a, b, c, d].every(Number.isFinite)) return { value: NaN, error: 0 };
    const p = b - a, q = c - b, r = d - c;
    if (Math.sign(p) && Math.sign(p) === Math.sign(q) && Math.sign(q) === Math.sign(r) &&
        Math.abs(r) >= Math.abs(q) * .94 && Math.abs(q) >= Math.abs(p) * .94) {
      return { value: Math.sign(r) * Infinity, error: 0 };
    }
    const ratio = q && r / q;
    return { value: ratio > 0 && ratio < .9 ? d + r * ratio / (1 - ratio) : d, error: Math.abs(r) * .25 };
  }

  function infiniteLimit(node, direction) {
    const fraction = rationalPolynomial(node, 'x');
    if (fraction?.bottom?.at(-1)) {
      const degree = fraction.top.length - fraction.bottom.length;
      if (degree < 0) return 0;
      const lead = fraction.top.at(-1) / fraction.bottom.at(-1);
      return degree ? Math.sign(lead) * direction ** degree * Infinity : lead;
    }
    while (node.isParenthesisNode) node = node.content;
    const args = node.args;
    if (!args?.length) return NaN;
    const a = infiniteLimit(args[0], direction);
    if (node.isOperatorNode) {
      if (args.length === 1) return node.op === '-' ? -a : a;
      const b = infiniteLimit(args[1], direction), op = node.op;
      if (op === '+') return a + b;
      if (op === '-') return a - b;
      if (op === '*') return a * b;
      if (op === '/') return a / b;
      // With a positive finite base, exponentiation at infinity has a real limit.
      if (op === '^' && a > 0 && Number.isFinite(a)) return a ** b;
    }
    if (node.isFunctionNode) {
      if (Number.isFinite(a) && ['sin', 'cos'].includes(node.fn.name)) return Math[node.fn.name](a);
      if (['min', 'max'].includes(node.fn.name)) return Math[node.fn.name](...args.map(part => infiniteLimit(part, direction)));
      if (node.fn.name === 'sign') return Math.sign(a);
      const f = { exp: Math.exp, atan: Math.atan, tanh: Math.tanh, abs: Math.abs, sqrt: Math.sqrt, cbrt: Math.cbrt };
      if (node.fn.name === 'log' && a >= 0) return args.length === 2 ?
        Math.log(a) / Math.log(infiniteLimit(args[1], direction)) : Math.log(a);
      if (Object.hasOwn(f, node.fn.name)) return f[node.fn.name](a);
    }
    return NaN;
  }

  function endAsymptotes(node, fn, timeAxis, format) {
    const fraction = rationalPolynomial(node, 'x');
    if (fraction?.bottom.at(-1) && fraction.top.length === fraction.bottom.length + 1 && fraction.bottom.length > 1) {
      const leading = fraction.bottom.at(-1), slope = fraction.top.at(-1) / leading;
      const intercept = (fraction.top.at(-2) - slope * (fraction.bottom.at(-2) || 0)) / leading;
      const divisor = fraction.bottom;
      const rest = fraction.top.some((value, i) => value !== (divisor[i - 1] || 0) * slope + (divisor[i] || 0) * intercept);
      if (!rest) return [];
      const linear = slope === 1 ? 'x' : slope === -1 ? '−x' : format(slope) + 'x';
      return ['y = ' + linear + (intercept ? (intercept < 0 ? ' − ' : ' + ') + format(Math.abs(intercept)) : '') + ' (oblique)'];
    }
    function limit(direction) {
      const value = infiniteLimit(node, direction);
      // A finite symbolic limit need not be in the real domain on both sides.
      return [32, 1024, 32768].some(x => Number.isFinite(fn(direction * x))) ? value : NaN;
    }
    const left = timeAxis ? NaN : limit(-1), right = limit(1);
    // A constant function coincides with its horizontal line.
    if (!window.MathpadMath.dependsOn(node, 'x')) return [];
    if (fraction?.top.length === fraction?.bottom.length && fraction?.bottom.at(-1)) {
      const gain = fraction.top.at(-1) / fraction.bottom.at(-1);
      if (fraction.top.every((value, i) => value === gain * fraction.bottom[i])) return [];
    }
    if (Number.isFinite(left) && sameNumber(left, right)) return ['y = ' + format(left) + ' (horizontal)'];
    return [[left, '−∞'], [right, '+∞']].filter(([value]) => Number.isFinite(value))
      .map(([value, end]) => 'y = ' + format(value) + ' as x → ' + end);
  }

  function branchDerivatives(node) {
    const math = window.math, pending = [node], derivatives = [];
    for (let count = 0; pending.length; count++) {
      if (count >= 64) return null;
      const current = pending.pop();
      let choice;
      current.traverse(part => {
        if (!choice && part.isFunctionNode && ['min', 'max', 'abs', 'sign'].includes(part.fn.name)) choice = part;
      });
      if (!choice) {
        try { derivatives.push(math.derivative(current, 'x')); }
        catch (error) { return null; }
        continue;
      }
      const key = choice.toString();
      const alternatives = choice.fn.name === 'abs' ? [choice.args[0], new math.OperatorNode('-', 'unaryMinus', [choice.args[0]])] :
        choice.fn.name === 'sign' ? [-1, 0, 1].map(value => new math.ConstantNode(value)) : choice.args;
      alternatives.forEach(alternative => pending.push(current.transform(part =>
        part.isFunctionNode && part.toString() === key ? alternative : part)));
    }
    return derivatives;
  }

  function features(spec, model) {
    const scope = analysisScope(spec, model);
    const { min, max } = scope;
    const unrestricted = spec.timeAxis && scope.period;
    const at = node => {
      const code = node.compile();
      return x => evaluateCompiled(code, x, model.params);
    };
    const fn = unrestricted ? at(model.compiled.node) : model.fn;
    const derivative = unrestricted && model.derivativeNode ? at(model.derivativeNode) : model.derivative;
    const secondDerivative = unrestricted && model.secondDerivativeNode ? at(model.secondDerivativeNode) : model.secondDerivative;
    const analysis = { roots: { points: [], everywhere: false }, turning: [], inflections: [], cuts: [], intervals: [] };
    if (!(min < max)) return analysis;
    const node = substitute(model.compiled.node, model.params);
    const first = model.derivativeNode && substitute(model.derivativeNode, model.params);
    const second = model.secondDerivativeNode && substitute(model.secondDerivativeNode, model.params);
    const slopeAt = stableDerivative(first, derivative), bendAt = stableDerivative(second, secondDerivative);
    const roots = solve(node, fn, min, max);
    const criticalNodes = first ? [] : branchDerivatives(node);
    const branchRoots = (criticalNodes || []).flatMap(derivative => {
      const code = derivative.compile();
      return solve(derivative, x => evaluateCompiled(code, x, {}), min, max).points;
    });
    const stationary = slopeAt ? solve(first, slopeAt, min, max) : { points: branchRoots };
    const curvature = bendAt ? solve(second, bendAt, min, max) : { points: [] };
    const boundaries = featureBoundaries(node, min, max);
    const finiteCuts = distinct([...(Number.isFinite(min) ? [min] : []), ...(Number.isFinite(max) ? [max] : []),
      ...boundaries.map(point => point.x), ...stationary.points, ...branchRoots, ...curvature.points]);
    const xs = [...(min === -Infinity ? [min] : []), ...finiteCuts, ...(max === Infinity ? [max] : [])];
    const cuts = xs.map((x, i) => {
      if (!Number.isFinite(x)) {
        const value = infiniteLimit(node, Math.sign(x));
        return { x, y: NaN, left: x > 0 ? value : NaN, right: x < 0 ? value : NaN, joins: false, excluded: true };
      }
      const here = boundaries.filter(point => sameNumber(point.x, x)), boundary = Boolean(here.length);
      const excluded = here.some(point => point.excluded);
      let y = excluded ? NaN : fn(x);
      if (boundary && !excluded) {
        // Evaluate known boundary operands exactly. For example x²−2 is zero at √2,
        // even when evaluating the floating approximation would make sqrt(x²−2) undefined.
        const replacements = new Map(here.map(point => [point.pivot, point.value]));
        const endpoint = node.transform(part => {
          const value = replacements.get(part.toString());
          return value === undefined ? part : new window.math.ConstantNode(value);
        });
        y = evaluateCompiled(endpoint.compile(), x, {});
      }
      const left = i && boundary ? oneSide(fn, x, x - xs[i - 1], -1) : { value: i ? y : NaN, error: 0 };
      const right = i < xs.length - 1 && boundary ? oneSide(fn, x, xs[i + 1] - x, 1) : { value: i < xs.length - 1 ? y : NaN, error: 0 };
      const limitMatches = ({ value, error }) => Number.isNaN(value) || Number.isFinite(value) &&
        Math.abs(value - y) <= error + 2e-6 * Math.max(Math.abs(y), Math.abs(value), 1e-8);
      const joins = Number.isFinite(y) && limitMatches(left) && limitMatches(right);
      return { x, y, left: left.value, right: right.value, joins, excluded };
    });
    const intervals = cuts.slice(1).map((end, i) => {
      const start = cuts[i], x = interior(start.x, end.x);
      const defined = inRealDomain(node, x);
      const [slope, bend] = defined ? intervalSigns(fn, slopeAt, bendAt, x, end.x - start.x, first, second) : [NaN, NaN];
      return { start, end, defined, slope, bend };
    });
    cuts.forEach((p, i) => {
      const left = intervals[i - 1], right = intervals[i];
      if (!left?.defined || !right?.defined || !p.joins) return;
      if (left.slope * right.slope < 0) analysis.turning.push({ ...p, maximum: left.slope > 0 });
      if (!(left.bend * right.bend < 0)) return;
      const nearby = Math.min(1 + Math.abs(p.x), p.x - left.start.x, right.end.x - p.x) * 1e-4;
      const leverage = Math.max(Math.abs(slopeAt?.(p.x - nearby)), Math.abs(slopeAt?.(p.x + nearby)));
      const slope = derivative?.(p.x);
      const flat = slope === 0 || Number.isFinite(slope) && Math.abs(slope) < Number.EPSILON * 32 * leverage;
      analysis.inflections.push({ ...p, stationary: flat });
    });
    const unknownTangencies = stationary.points.filter(x => {
      const y = fn(x), h = Math.min(1, Math.max(1, Math.abs(x)) * 1e-4);
      if (!Number.isFinite(y) || !Number.isFinite(fn(x - h)) || !Number.isFinite(fn(x + h))) return false;
      // Only approximate tangencies when the residual is rounding-sized for the local curve.
      return y === 0 || Math.abs(y) <= 32 * Number.EPSILON * Math.max(Math.abs(fn(x - h)), Math.abs(fn(x + h)));
    });
    const pointAt = x => cuts.find(point => sameNumber(x, point.x));
    const points = distinct([...roots.points, ...cuts.filter(point => point.y === 0).map(point => point.x),
      ...(!rationalPolynomial(node, 'x') ? unknownTangencies : [])]).filter(x => Number.isFinite(pointAt(x)?.y ?? fn(x)));
    if (roots.everywhere) points.length = 0;
    return { ...analysis, cuts, intervals, roots: { points, everywhere: roots.everywhere }, node, scope, boundaries, criticalNodes, branchUnresolved: !first && criticalNodes === null };
  }

  function intervalText(intervals, accept, ends, format, connects = point => point.joins, period = 0) {
    const spans = [];
    for (const interval of intervals) {
      if (!accept(interval)) continue;
      const { start, end } = interval, last = spans.at(-1);
      if (last?.end === start && connects(start)) last.end = end;
      else spans.push({ start, end });
    }
    if (period && spans.length === 1 && spans[0].start === intervals[0]?.start && spans[0].end === intervals.at(-1)?.end) {
      return '(' + format(-Infinity) + ', ' + format(Infinity) + ')';
    }
    const selected = period ? spans.filter(({ start, end }) => interior(start.x, end.x) >= 0 &&
      interior(start.x, end.x) < period && !sameNumber(interior(start.x, end.x), period)) : spans;
    const endpoint = x => !period || !Number.isFinite(x) ? format(x) : shifted(x, period, format);
    return list(selected, ({ start, end }) => {
      const [left, right] = ends(start, end);
      return (left ? '[' : '(') + endpoint(start.x) + ', ' + endpoint(end.x) + (right ? ']' : ')');
    }, 'None found');
  }

  function list(items, label, empty = 'None found') {
    if (!items.length) return empty;
    const shown = items.slice(0, MAX_LIST).map(label);
    if (items.length > shown.length) shown.push('+' + (items.length - shown.length) + ' more');
    return shown.join('; ');
  }

  function asFormula(node) {
    return node ? { text: node.toString({ parenthesis: 'keep' }).replaceAll(' * ', ' × ').replaceAll(' + -', ' − '),
      latex: actionTex(node, { handler: formatEquationNode, parenthesis: 'auto' }) } : { text: 'Unavailable for this expression' };
  }

  function shifted(x, period, format) {
    const step = 'k·' + format(period);
    return x ? format(x) + ' + ' + step : step;
  }

  function inPeriod(points, period, coordinate = point => point.x) {
    if (!period) return points;
    return points.filter(point => {
      const x = coordinate(point);
      return x >= 0 && x < period && !sameNumber(x, period);
    });
  }

  function interceptFamilies(roots, period, format) {
    const values = inPeriod(roots, period, value => value);
    const spacing = period / values.length;
    const regular = values.length > 1 && values.every((value, i) =>
      Math.abs(value - values[0] - i * spacing) <= 64 * Number.EPSILON * period);
    return regular ? '(' + shifted(values[0], spacing, format) + ', 0)' :
      list(values, x => '(' + shifted(x, period, format) + ', 0)');
  }


  const sections = [
    ['Domain and range', ['Domain', 'Range']],
    ['Intercepts', ['x-intercepts', 'y-intercept', 'y-intercepts']],
    ['Turning points', ['Turning points']],
    ['Inflection points', ['Stationary inflections (SPOI)', 'Other inflections (POI)']],
    ['Derivatives', ['First derivative f′(x)', 'Second derivative f″(x)', 'Implicit slope dy/dx']],
    ['Behaviour', ['Increasing', 'Decreasing', 'Concave up', 'Concave down', 'Asymptotes', 'Holes and jumps', 'Repeating period']]
  ];
  const superDigits = { '-': '⁻', '+': '⁺', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
    '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

  function unicodeFormula(node) {
    const math = window.math;
    if (node.isParenthesisNode) return '(' + unicodeFormula(node.content) + ')';
    if (node.isConstantNode) {
      if (math.isFraction(node.value)) {
        const value = node.value;
        return (value.s < 0n ? '−' : '') + value.n + (value.d === 1n ? '' : '/' + value.d);
      }
      return String(node.value).replace(/e([+-]?\d+)/, (_, power) => '×10' +
        [...power.replace('+', '')].map(c => superDigits[c]).join('')).replaceAll('-', '−');
    }
    if (node.isSymbolNode) return { pi: 'π', tau: 'τ', Infinity: '∞' }[node.name] || node.name;
    const args = node.args?.map(unicodeFormula) || [];
    const atom = (part, text) => part.isOperatorNode && ['+', '-'].includes(part.op) && part.args.length > 1 ? '(' + text + ')' : text;
    if (node.isOperatorNode) {
      if (node.op === '^') {
        const exponent = window.MathpadMath.constant(node.args[1]);
        if (Number.isInteger(exponent)) return atom(node.args[0], args[0]) +
          [...String(exponent)].map(c => superDigits[c]).join('');
        return atom(node.args[0], args[0]) + '^(' + args[1] + ')';
      }
      if (node.op === '*') {
        if (args[0] === '−1') return '−' + atom(node.args[1], args[1]);
        if (args[1] === '−1') return '−' + atom(node.args[0], args[0]);
        if (args[0] === '1') return args[1];
        if (args[1] === '1') return args[0];
        const compact = node.args[0].isConstantNode && !node.args[1].isConstantNode && node.args[1].op !== '/';
        return atom(node.args[0], args[0]) + (compact ? '' : ' × ') + atom(node.args[1], args[1]);
      }
      if (node.op === '/') return atom(node.args[0], args[0]) + '/' + atom(node.args[1], args[1]);
      if (node.op === '-' && args.length === 1) return '−' + atom(node.args[0], args[0]);
      if (node.op === '+') return args.join(' + ').replaceAll(' + −', ' − ');
      if (node.op === '-') return args[0] + ' − ' + atom(node.args[1], args[1]);
      return args.join(' ' + node.op + ' ');
    }
    if (node.isFunctionNode) {
      if (node.fn.name === 'sqrt') return '√' + (/^[\p{L}\p{N}]+$/u.test(args[0]) ? args[0] : '(' + args[0] + ')');
      if (node.fn.name === 'cbrt') return '∛(' + args[0] + ')';
      if (node.fn.name === 'abs') return '|' + args[0] + '|';
      const name = { log: 'ln', asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹' }[node.fn.name] || node.fn.name;
      return name + '(' + args.join(', ') + ')';
    }
    return node.toString();
  }

  function realConstant(node) {
    try {
      const value = node.compile().evaluate();
      if (window.math.isFraction(value) || window.math.isBigNumber(value)) return Number(value.valueOf());
      return typeof value === 'number' ? value : NaN;
    } catch (error) { return NaN; }
  }

  function tidyConstant(node) {
    const math = window.math, utils = window.MathpadMath;
    node = node.transform(part => part.isConstantNode && math.isFraction(part.value) ? math.parse(part.value.toFraction()) : part);
    const fold = node => node.transform(part => {
      if (part.op === '^') {
        let base = part.args[0];
        while (base.isParenthesisNode || base.op === '-' && base.args.length === 1) base = base.content || base.args[0];
        const power = utils.constant(part.args[1]);
        if (base.fn?.name === 'sqrt' && Number.isInteger(power) && power > 0 && power <= 32) {
          const even = new math.OperatorNode('^', 'pow', [base.args[0], new math.ConstantNode(Math.floor(power / 2))]);
          if (power % 2 === 0) return even;
          let result = new math.OperatorNode('*', 'multiply', [even, base]);
          let original = part.args[0];
          while (original.isParenthesisNode) original = original.content;
          if (original.op === '-' && original.args.length === 1) result = new math.OperatorNode('-', 'unaryMinus', [result]);
          return result;
        }
      }
      if (part.isFunctionNode && ['min', 'max', 'sign'].includes(part.fn.name)) {
        const values = part.args.map(arg => utils.rationalValue(arg));
        if (values.every(Boolean)) {
          const value = part.fn.name === 'sign' ? Math.sign(values[0].valueOf()) :
            Math[part.fn.name](...values.map(value => value.valueOf()));
          return math.parse(String(value));
        }
      }
      if (part.isFunctionNode && ['asin', 'acos', 'atan'].includes(part.fn.name)) {
        const value = utils.rationalValue(part.args[0]);
        if (value && [-1, 0, 1].includes(Number(value.valueOf()))) {
          const n = Number(value.valueOf());
          return math.parse(part.fn.name === 'asin' ? n + '*pi/2' : part.fn.name === 'acos' ? (1-n) + '*pi/2' : n + '*pi/4');
        }
      }
      if (part.fn?.name === 'exp' && part.args[0]?.fn?.name === 'log') return part.args[0].args[0];
      if (part.fn?.name === 'log' && part.args[0]?.fn?.name === 'exp') return part.args[0].args[0];
      return part;
    });
    let result = utils.simplifyExact(fold(utils.simplifyExact(fold(node))));
    const fraction = utils.rationalValue(result);
    if (fraction) return math.parse(fraction.toFraction());
    return result.transform(part => {
      if (part.op !== '*') return part;
      const left = utils.rationalValue(part.args[0]), right = utils.rationalValue(part.args[1]);
      const coefficient = left || right, base = left ? part.args[1] : part.args[0];
      if (!coefficient || left && right) return part;
      let result = coefficient.n === 1n ? base : new math.OperatorNode('*', 'multiply', [math.parse(String(coefficient.n)), base]);
      if (coefficient.s < 0n) result = new math.OperatorNode('-', 'unaryMinus', [result]);
      return coefficient.d === 1n ? result : new math.OperatorNode('/', 'divide', [result, math.parse(String(coefficient.d))]);
    });
  }

  function exactRoots(source, target, depth = 0) {
    if (depth > 16) return [];
    const math = window.math, utils = window.MathpadMath;
    target ||= new math.ConstantNode(0);
    let node = source;
    while (node.isParenthesisNode) node = node.content;
    const value = realConstant(target);
    const op = (operator, fn, a, b) => tidyConstant(new math.OperatorNode(operator, fn, b ? [a, b] : [a]));
    const constant = n => new math.ConstantNode(n);
    if (node.isSymbolNode && node.name === 'x') return [tidyConstant(target)];
    const equation = new math.OperatorNode('-', 'subtract', [node, target]);
    const coefficients = utils.exactPolynomial(equation, 'x');
    if (coefficients?.length === 2) return [constant(coefficients[0].neg().div(coefficients[1]))];
    if (coefficients?.length === 3) {
      const [c, b, a] = coefficients, disc = b.mul(b).sub(a.mul(c).mul(4));
      if (disc.s < 0n && disc.n) return [];
      const radical = new math.FunctionNode('sqrt', [constant(disc)]);
      return ['+', '-'].map(sign => op('/', 'divide',
        op(sign, sign === '+' ? 'add' : 'subtract', constant(b.neg()), radical), constant(a.mul(2))));
    }
    if (coefficients?.length > 3 && !coefficients[0].n) {
      return [constant(0), ...exactRoots(utils.polynomialNode(coefficients.slice(1), 'x', false), constant(0), depth + 1)];
    }
    const [a, b] = node.args || [], ca = a && utils.constant(a), cb = b && utils.constant(b);
    const recur = (part, next) => exactRoots(part, next, depth + 1);
    if (node.isOperatorNode) {
      if (node.op === '-' && !b) return recur(a, op('-', 'unaryMinus', target));
      if (node.op === '+' && ca !== null) return recur(b, op('-', 'subtract', target, a));
      if (node.op === '+' && cb !== null) return recur(a, op('-', 'subtract', target, b));
      if (node.op === '-' && ca !== null) return recur(b, op('-', 'subtract', a, target));
      if (node.op === '-' && cb !== null) return recur(a, op('+', 'add', target, b));
      if (node.op === '*' && ca) return recur(b, op('/', 'divide', target, a));
      if (node.op === '*' && cb) return recur(a, op('/', 'divide', target, b));
      if (node.op === '*' && value === 0) return node.args.flatMap(part => recur(part, constant(0)));
      if (node.op === '/' && cb) return recur(a, op('*', 'multiply', target, b));
      if (node.op === '/' && value === 0) return recur(a, constant(0));
      if (node.op === '^' && cb && value === 0 && cb > 0) return recur(a, constant(0));
      if (node.op === '^' && ca > 0 && ca !== 1 && value > 0) {
        return recur(b, op('/', 'divide', new math.FunctionNode('log', [target]), new math.FunctionNode('log', [a])));
      }
    }
    if (node.isFunctionNode) {
      const name = node.fn.name;
      if (name === 'sqrt' && value >= 0) return recur(a, op('^', 'pow', target, constant(2)));
      if (name === 'cbrt') return recur(a, op('^', 'pow', target, constant(3)));
      if (name === 'abs' && value >= 0) return [target, op('-', 'unaryMinus', target)].flatMap(next => recur(a, next));
      if (name === 'exp' && value > 0) return recur(a, new math.FunctionNode('log', [target]));
      if (['log', 'log2', 'log10'].includes(name)) {
        const base = name === 'log2' ? constant(2) : name === 'log10' ? constant(10) : b || new math.SymbolNode('e');
        return recur(a, op('^', 'pow', base, target));
      }
    }
    return [];
  }

  function unicodeMathLatex(value) {
    return (value.includes('≈') ? '\\approx ' : '') + window.NotesMathInput.plainEquationToLatex(value.replaceAll('≈', '')
      .replaceAll('π', 'pi').replaceAll('·', '*').replaceAll('×', '*').replaceAll('−', '-'));
  }

  function mathListLatex(text) {
    return text.split('\n').map(line => {
      if (/^\+\d+ more$/.test(line)) return '\\text{' + line + '}';
      const open = line.indexOf('('), close = line.lastIndexOf(')');
      if (open < 0 || close < open) return null;
      const coordinates = line.slice(open + 1, close).split(', ');
      if (coordinates.length !== 2) return null;
      try {
        const prefix = line.slice(0, open).trim();
        const family = line.slice(close + 1).includes('k ∈ ℤ') ? ',\\quad k\\in\\mathbb{Z}' : '';
        return (prefix ? '\\text{' + prefix + '}\\;' : '') +
          '\\left(' + coordinates.map(unicodeMathLatex).join(',\\,') + '\\right)' + family;
      } catch (error) { return null; }
    });
  }

  function behaviourLatex(text) {
    try {
      const family = text.includes('k ∈ ℤ') ? ',\\quad k\\in\\mathbb{Z}' : '';
      const pieces = text.replace(/, k ∈ ℤ.*$/, '').split(' ∪ ');
      const spans = pieces.map(piece => {
        const match = piece.match(/^([[(])(.*), (.*)([)\]])$/);
        return match && match[1] + unicodeMathLatex(match[2]) + ',\\,' + unicodeMathLatex(match[3]) + match[4];
      });
      return spans.every(Boolean) ? spans.join('\\,\\cup\\,') + family : null;
    } catch (error) { return null; }
  }

  function featureLineLatex(text) {
    try {
      if (/^\+\d+ more$/.test(text)) return '\\text{' + text + '}';
      const asymptote = text.match(/^(.*) \((vertical|horizontal|oblique)\)$/);
      if (asymptote) return unicodeMathLatex(asymptote[1]) + '\\quad\\text{(' + asymptote[2] + ')}';
      const tail = text.match(/^(.*) as x → (.*)$/);
      if (tail) return unicodeMathLatex(tail[1]) + ',\\quad x\\to ' + unicodeMathLatex(tail[2]);
      const jump = text.match(/^(Jump at|Open endpoint at) (x = .*)$/);
      if (jump) return '\\text{' + jump[1] + '}\\;' + unicodeMathLatex(jump[2]);
      return null;
    } catch (error) { return null; }
  }

  function valueRecord(value, node) {
    if (node) {
      try {
        node = tidyConstant(node);
        const computed = realConstant(node);
        if (Number.isFinite(computed)) {
          return { value: computed, node, exact: true, text: unicodeFormula(node),
            latex: actionTex(node, { handler: formatEquationNode, parenthesis: 'auto' }) };
        }
      } catch (error) { /* A numerical result remains explicitly approximate. */ }
    }
    if (!Number.isFinite(value)) return {
      value, exact: Math.abs(value) === Infinity, text: value === Infinity ? '∞' : value === -Infinity ? '−∞' : 'Unavailable',
      latex: value === Infinity ? '\\infty' : value === -Infinity ? '-\\infty' : '\\text{Unavailable}'
    };
    const text = String(Number(value.toPrecision(6))).replace(/e([+-]?\d+)/, (_, power) =>
      '×10' + [...power.replace('+', '')].map(c => superDigits[c]).join('')).replaceAll('-', '−');
    return { value, exact: false, text: '≈' + text, latex: '\\approx ' + String(Number(value.toPrecision(6))).replace(/e\+?(-?\d+)$/, '\\times 10^{$1}') };
  }

  function valueContext(data, model) {
    const math = window.math, utils = window.MathpadMath, known = [];
    const add = node => {
      try {
        node = tidyConstant(node);
        const value = realConstant(node);
        if (Number.isFinite(value)) known.push({ value, node });
      } catch (error) { /* Some symbolic candidates have no real value. */ }
    };
    [data.node, model.derivativeNode && substitute(model.derivativeNode, model.params),
      model.secondDerivativeNode && substitute(model.secondDerivativeNode, model.params), ...(data.criticalNodes || [])].filter(Boolean)
      .forEach(node => exactRoots(node).forEach(add));
    for (const boundary of data.boundaries || []) {
      exactRoots(math.parse(boundary.pivot), new math.ConstantNode(boundary.value)).forEach(add);
    }
    add(new math.ConstantNode(0));
    const at = value => {
      const match = known.find(item => sameRoot(item.value, value));
      if (match) return valueRecord(value, match.node);
      const hint = utils.exactNumber(value);
      if (hint) {
        try {
          const node = math.parse(window.NotesMathInput.graphInputFromLatex(hint.latex));
          const sources = [data.node, model.derivativeNode, model.secondDerivativeNode,
            ...(data.boundaries || []).map(boundary => new math.OperatorNode('-', 'subtract', [
              math.parse(boundary.pivot), new math.ConstantNode(boundary.value)]))];
          const proven = sources.filter(Boolean).some(source => {
            const replaced = substitute(source, model.params).transform(part => part.isSymbolNode && part.name === 'x' ? node : part);
            const zero = utils.rationalValue(replaced);
            return zero && !zero.n;
          });
          if (proven) return valueRecord(value, node);
        } catch (error) { /* No symbolic proof for this numerical coordinate. */ }
      }
      return valueRecord(value);
    };
    const evaluate = x => {
      const input = at(x);
      if (!input.node) return valueRecord(model.fn(x));
      const value = data.node.transform(part => part.isSymbolNode && part.name === 'x' ? input.node : part);
      return valueRecord(model.fn(x), value);
    };
    return { at, evaluate };
  }

  function symbolicLimit(node, x, direction, fallback) {
    if (Math.abs(fallback) === Infinity) return valueRecord(fallback);
    try {
    const math = window.math, utils = window.MathpadMath;
    let part = node;
    while (part.isParenthesisNode) part = part.content;
    if (typeof x === 'number' && !Number.isFinite(x)) {
      if (part.op === '/') {
        const top = utils.exactPolynomial(part.args[0], 'x'), bottom = utils.exactPolynomial(part.args[1], 'x');
        if (top && bottom?.at(-1).n) {
          if (top.length < bottom.length) return valueRecord(0, new math.ConstantNode(0));
          if (top.length === bottom.length) return valueRecord(fallback, new math.ConstantNode(top.at(-1).div(bottom.at(-1))));
        }
      }
      if (Number.isFinite(fallback)) {
        if (fallback === 0) return valueRecord(0, new math.ConstantNode(0));
        const hint = utils.exactNumber(fallback);
        if (hint) {
          try { return valueRecord(fallback, math.parse(window.NotesMathInput.graphInputFromLatex(hint.latex))); } catch (error) {}
        }
      }
      return valueRecord(fallback);
    }
    if (typeof x === 'number') return valueRecord(fallback);
    const direct = source => tidyConstant(source.transform(child =>
      child.isSymbolNode && child.name === 'x' ? x : child));
    if (part.op === '/') {
      let top = part.args[0], bottom = part.args[1];
      for (let attempt = 0; attempt < 13; ++attempt) {
        const a = direct(top), b = direct(bottom), av = realConstant(a), bv = realConstant(b);
        if (bv !== 0 && Number.isFinite(av) && Number.isFinite(bv)) return valueRecord(av / bv,
          new math.OperatorNode('/', 'divide', [a, b]));
        if (av !== 0 || bv !== 0) break;
        top = math.derivative(top, 'x'); bottom = math.derivative(bottom, 'x');
      }
    }
    if (part.fn?.name === 'sign' && realConstant(direct(part.args[0])) === 0) {
      const slope = realConstant(direct(math.derivative(part.args[0], 'x')));
      if (slope) return valueRecord(Math.sign(direction * slope), new math.ConstantNode(Math.sign(direction * slope)));
    }
    const directNode = direct(part), result = realConstant(directNode);
    if (Number.isFinite(result) && Number.isFinite(fallback) && Math.abs(result - fallback) > 1e-5 * Math.max(1, Math.abs(result), Math.abs(fallback))) {
      return valueRecord(fallback);
    }
    return Number.isFinite(result) ? valueRecord(result, directNode) : valueRecord(fallback);
    } catch (error) { return valueRecord(fallback); }
  }

  function unionIntervals(intervals) {
    const simpler = (a, b) => b.exact && (!a.exact || b.text.length < a.text.length) ? b : a;
    const result = [];
    intervals.filter(part => !Number.isNaN(part.lo.value) && !Number.isNaN(part.hi.value) &&
      part.lo.value <= part.hi.value).sort((a, b) => a.lo.value - b.lo.value || Number(b.lc) - Number(a.lc)).forEach(part => {
      part = { ...part, lc: part.lc && Number.isFinite(part.lo.value), hc: part.hc && Number.isFinite(part.hi.value) };
      const last = result.at(-1);
      const touching = last && sameRoot(part.lo.value, last.hi.value);
      if (!last || part.lo.value > last.hi.value && !touching || touching && !part.lc && !last.hc) { result.push(part); return; }
      if (part.hi.value > last.hi.value && !sameRoot(part.hi.value, last.hi.value)) {
        last.hi = part.hi; last.hc = part.hc;
      } else if (sameRoot(part.hi.value, last.hi.value)) { last.hc ||= part.hc; last.hi = simpler(last.hi, part.hi); }
      if (sameRoot(part.lo.value, last.lo.value)) { last.lc ||= part.lc; last.lo = simpler(last.lo, part.lo); }
    });
    return result;
  }

  function intervalRecord(parts) {
    if (!parts.length) return { text: '∅', latex: '\\varnothing', approximate: false };
    const approximate = parts.some(part => !part.lo.exact || !part.hi.exact);
    const render = (part, tex) => {
      const lo = tex ? part.lo.latex : part.lo.text, hi = tex ? part.hi.latex : part.hi.text;
      if (part.lo.value === part.hi.value && part.lc && part.hc) return tex ? '\\{' + lo + '\\}' : '{' + lo + '}';
      return (part.lc ? '[' : '(') + lo + ', ' + hi + (part.hc ? ']' : ')');
    };
    return { text: parts.map(part => render(part, false)).join(' ∪ '),
      latex: parts.map(part => render(part, true)).join('\\,\\cup\\,'), approximate };
  }

  function domainIntervals(data, context) {
    const spans = [];
    for (const interval of data.intervals) {
      if (!interval.defined) continue;
      const start = interval.start, end = interval.end;
      spans.push({ lo: context.at(start.x), hi: context.at(end.x),
        lc: Number.isFinite(start.x) && (Number.isFinite(start.y) || inRealDomain(data.node, start.x)) && !start.excluded,
        hc: Number.isFinite(end.x) && (Number.isFinite(end.y) || inRealDomain(data.node, end.x)) && !end.excluded });
    }
    data.cuts.forEach((point, i) => {
      if (Number.isFinite(point.y) && !data.intervals[i - 1]?.defined && !data.intervals[i]?.defined) {
        const bound = context.at(point.x);
        spans.push({ lo: bound, hi: bound, lc: true, hc: true });
      }
    });
    return unionIntervals(spans);
  }

  function pieceImages(data, model, context) {
    if (data.branchUnresolved) return null;
    const pieces = [];
    for (const interval of data.intervals) {
      if (!interval.defined) continue;
      const last = pieces.at(-1);
      if (last?.end === interval.start && interval.start.joins) last.end = interval.end;
      else pieces.push({ start: interval.start, end: interval.end });
    }
    const images = [];
    for (const piece of pieces) {
      const candidates = [];
      for (const [point, side, direction] of [[piece.start, 'right', 1], [piece.end, 'left', -1]]) {
        const input = Number.isFinite(point.x) ? context.at(point.x) : null;
        const limit = symbolicLimit(data.node, input?.node || point.x, direction, point[side]);
        if (Number.isNaN(limit.value)) return null;
        candidates.push({ ...limit, attained: false });
        if (Number.isFinite(point.y) && !point.excluded && (point.joins || sameRoot(point.y, limit.value))) {
          candidates.push({ ...context.evaluate(point.x), attained: true });
        }
      }
      data.cuts.filter(point => point.x > piece.start.x && point.x < piece.end.x && Number.isFinite(point.y))
        .forEach(point => candidates.push({ ...context.evaluate(point.x), attained: true }));
      // A constant function has no interior critical cut, yet attains its value.
      if (!window.MathpadMath.dependsOn(data.node, 'x')) candidates.push({
        ...valueRecord(model.fn(0), data.node), attained: true
      });
      if (candidates.length && candidates.every(value => sameRoot(value.value, candidates[0].value)) && Number.isFinite(candidates[0].value)) {
        // Confirm attainment of an established bound; this probe cannot introduce a new bound.
        const midpoint = interior(piece.start.x, piece.end.x);
        const expression = data.node.transform(part => part.isSymbolNode && part.name === 'x' ? new window.math.ConstantNode(midpoint) : part);
        const value = valueRecord(model.fn(midpoint), expression);
        if (!sameRoot(value.value, candidates[0].value)) return null;
        candidates.push({ ...value, attained: true });
      }
      const finiteCandidates = candidates.filter(value => !Number.isNaN(value.value));
      if (!finiteCandidates.length) return null;
      const minimum = Math.min(...finiteCandidates.map(value => value.value)), maximum = Math.max(...finiteCandidates.map(value => value.value));
      const low = candidates.filter(value => sameRoot(value.value, minimum));
      const high = candidates.filter(value => sameRoot(value.value, maximum));
      images.push({ lo: low.find(value => value.exact) || low[0], hi: high.find(value => value.exact) || high[0],
        lc: low.some(value => value.attained), hc: high.some(value => value.attained) });
    }
    data.cuts.filter(point => Number.isFinite(point.y) && !point.excluded).forEach(point => {
      const value = context.evaluate(point.x);
      images.push({ lo: value, hi: value, lc: true, hc: true });
    });
    return unionIntervals(images);
  }

  function relationProjection(model, swap, timeAxis = false) {
    const math = window.math, [left, right] = model.compiled.relation;
    let expression = substitute(new math.OperatorNode('-', 'subtract', [left.node, right.node]), model.params);
    if (swap) expression = expression.transform(part => part.isSymbolNode && ['x', 'y'].includes(part.name) ?
      new math.SymbolNode(part.name === 'x' ? 'y' : 'x') : part);
    try {
      const dy = math.derivative(expression, 'y'), ddy = math.derivative(dy, 'y'), third = math.simplify(math.derivative(ddy, 'y'));
      if (third.toString() !== '0') return null;
      const zeroY = node => math.simplify(node.transform(part => part.isSymbolNode && part.name === 'y' ? new math.ConstantNode(0) : part));
      const a = zeroY(new math.OperatorNode('/', 'divide', [ddy, new math.ConstantNode(2)])), b = zeroY(dy), c = zeroY(expression);
      const discriminant = math.simplify(new math.OperatorNode('-', 'subtract', [
        new math.OperatorNode('^', 'pow', [b, new math.ConstantNode(2)]),
        new math.OperatorNode('*', 'multiply', [new math.ConstantNode(4), a, c])
      ]));
      const nodes = [a, b, c, discriminant], known = [new math.ConstantNode(0), ...nodes.flatMap(node => exactRoots(node))];
      const code = nodes.map(node => node.compile());
      const values = x => code.map(item => evaluateCompiled(item, x, {}));
      const zeros = nodes.map((node, i) => solve(node, x => values(x)[i], -Infinity, Infinity).points);
      const original = expression.compile();
      const allowed = x => {
        if (!Number.isFinite(x) || timeAxis && !swap && x < 0) return false;
        let [av, bv, cv, d] = values(x);
        if (![av, bv, cv, d].every(Number.isFinite)) return false;
        if (zeros[3].some(root => sameRoot(root, x))) d = 0;
        if (!av && !bv) return cv === 0;
        if (av && d < 0) return false;
        const candidates = av ? [(-bv + Math.sqrt(d)) / (2 * av), (-bv - Math.sqrt(d)) / (2 * av)] : [-cv / bv];
        return candidates.some(y => {
          if (timeAxis && swap && y < 0) return false;
          try { const result = original.evaluate({ x, y }); return typeof result === 'number' && Number.isFinite(result); }
          catch (error) { return false; }
        });
      };
      const cuts = distinct([...zeros.flat(), ...(timeAxis && !swap ? [0] : [])]);
      const at = x => valueRecord(x, known.find(node => sameRoot(realConstant(node), x)));
      const boundaries = [-Infinity, ...cuts, Infinity], pieces = [];
      for (let i = 1; i < boundaries.length; ++i) {
        const lo = boundaries[i - 1], hi = boundaries[i];
        if (allowed(interior(lo, hi))) pieces.push({ lo: at(lo), hi: at(hi), lc: allowed(lo), hc: allowed(hi) });
      }
      cuts.forEach(x => { if (allowed(x)) pieces.push({ lo: at(x), hi: at(x), lc: true, hc: true }); });
      return intervalRecord(unionIntervals(pieces));
    } catch (error) { return null; }
  }

  function detailReport(spec, model, format, analysis) {
    const rows = [];
    const add = (label, value) => rows.push({ label, ...(typeof value === 'string' ? { text: value } : value) });
    const coordinates = (x, y) => '(' + format(x) + ', ' + format(y) + ')';
    const intercepts = (zeros, label) => zeros.everywhere ? 'Entire axis where defined' : list(zeros.points, label);
    if (model.relation) {
      const { math } = window, [left, right] = model.compiled.relation;
      const difference = new math.OperatorNode('-', 'subtract', [left.node, right.node]);
      const x = substitute(difference, { ...model.params, y: 0 });
      const y = substitute(difference, model.params).transform(part =>
        part.isSymbolNode && ['x', 'y'].includes(part.name) ?
          (part.name === 'y' ? new math.SymbolNode('x') : new math.ConstantNode(0)) : part);
      const onAxis = (node, fn, axis) => {
        const period = periodOf(node), lo = period ? -period : -Infinity, hi = period ? period * 2 : Infinity;
        const roots = solve(node, fn, lo, hi);
        const excluded = featureBoundaries(node, lo, hi).filter(point => point.excluded);
        roots.points = inPeriod(roots.points, period, value => value)
          .filter(value => Number.isFinite(fn(value)) && !excluded.some(point => sameNumber(point.x, value)));
        const label = value => period ?
          '(' + (axis === 'x' ? shifted(value, period, format) + ', 0' : '0, ' + shifted(value, period, format)) + '), k ∈ ℤ' :
          axis === 'x' ? coordinates(value, 0) : coordinates(0, value);
        return intercepts(roots, label);
      };
      add('x-intercepts', onAxis(x, u => model.relation(u, 0), 'x'));
      add('y-intercepts', onAxis(y, v => model.relation(0, v), 'y'));
      try {
        const dx = math.derivative(difference, 'x'), dy = math.derivative(difference, 'y');
        if (dy.toString() !== '0') add('Implicit slope dy/dx', asFormula(math.simplify(
          new math.OperatorNode('/', 'divide', [new math.OperatorNode('-', 'unaryMinus', [dx]), dy])
        )));
        else add('Implicit slope dy/dx', 'Vertical relation');
      } catch (error) { add('Implicit slope dy/dx', 'Unavailable for this relation'); }
      return rows;
    }

    const data = analysis || features(spec, model), { intervals, cuts, scope } = data, period = scope.period;
    const points = (items, label) => list(inPeriod(items, period), label);
    const onXAxis = x => data.roots.everywhere || data.roots.points.some(value => sameNumber(x, value));
    const position = point => '(' + (period ? shifted(point.x, period, format) : format(point.x)) + ', ' +
      format(onXAxis(point.x) ? 0 : point.y) + ')';
    const atOrigin = cuts.find(point => point.x === 0);
    const axisValue = atOrigin?.y ?? model.fn(0);
    const yIntercept = Number.isFinite(axisValue) && onXAxis(0) ? 0 : axisValue;
    const rootList = { ...data.roots, points: inPeriod(data.roots.points, period, value => value) };
    if (period) add('Repeating period', format(period) + ' · k ∈ ℤ' + (spec.timeAxis ? ' · x ≥ 0' : ''));
    add('x-intercepts', period && !rootList.everywhere ? interceptFamilies(data.roots.points, period, format) :
      intercepts(rootList, x => '(' + format(x) + ', 0)'));
    add('y-intercept', Number.isFinite(yIntercept) ? coordinates(0, yIntercept) : 'No intercept');
    add('Turning points', points(data.turning, point => (point.maximum ? 'Max ' : 'Min ') + position(point)));
    add('Stationary inflections (SPOI)', model.secondDerivative || data.inflections.length ?
      points(data.inflections.filter(point => point.stationary), position) : 'Unavailable');
    add('Other inflections (POI)', model.secondDerivative || data.inflections.length ?
      points(data.inflections.filter(point => !point.stationary), position) : 'Unavailable');
    add('First derivative f′(x)', asFormula(model.derivativeNode));
    add('Second derivative f″(x)', asFormula(model.secondDerivativeNode));
    const open = () => [false, false];
    add('Increasing', model.derivative ? intervalText(intervals, part => part.slope > 0, open, format, undefined, period) : 'Unavailable');
    add('Decreasing', model.derivative ? intervalText(intervals, part => part.slope < 0, open, format, undefined, period) : 'Unavailable');
    add('Concave up', model.secondDerivative ? intervalText(intervals, part => part.bend > 0, open, format, undefined, period) : 'Unavailable');
    add('Concave down', model.secondDerivative ? intervalText(intervals, part => part.bend < 0, open, format, undefined, period) : 'Unavailable');
    const vertical = cuts.filter(point => Number.isFinite(point.x) && (Math.abs(point.left) === Infinity || Math.abs(point.right) === Infinity));
    add('Asymptotes', list([...inPeriod(vertical, period).map(point => 'x = ' +
      (period ? shifted(point.x, period, format) : format(point.x)) + ' (vertical)'),
      ...(data.node && !period ? endAsymptotes(data.node, model.fn, spec.timeAxis, format) : [])], value => value));
    const breaks = cuts.filter(point => Number.isFinite(point.x) && !point.joins && !vertical.includes(point) &&
      (Number.isFinite(point.left) && Number.isFinite(point.right) || point.excluded && [point.left, point.right].some(Number.isFinite)));
    add('Holes and jumps', points(breaks, point => {
      const { left, right, x } = point, lo = Number.isFinite(left), hi = Number.isFinite(right);
      if (lo && hi && Math.abs(left - right) <= 2e-6 * Math.max(Math.abs(left), Math.abs(right), 1e-8)) {
        return 'Hole near ' + coordinates(x, (left + right) / 2);
      }
      return lo && hi ? 'Jump at x = ' + format(x) : 'Open endpoint at x = ' + format(x);
    }));
    return rows;
  }


  function periodRecord(period) {
    const exact = window.MathpadMath.exactNumber(period);
    try {
      return exact ? valueRecord(period, window.math.parse(window.NotesMathInput.graphInputFromLatex(exact.latex))) : valueRecord(period);
    } catch (error) { return valueRecord(period); }
  }

  function repeatCoordinate(bound, period) {
    let step = period.text === 'π' ? 'kπ' : period.text.endsWith('π') && /^[0-9]+ × π$/.test(period.text) ?
      period.text.replace(' × ', 'k') : 'k·' + period.text;
    if (period.text === '2 × π') step = '2kπ';
    return { ...bound, exact: bound.exact && period.exact,
      text: bound.value ? bound.text + ' + ' + step : step,
      latex: (bound.value ? bound.latex + '+' : '') + 'k\\left(' + period.latex + '\\right)' };
  }

  function domainRecord(data, context, spec) {
    const spans = domainIntervals(data, context), period = data.scope.period;
    if (!period) return intervalRecord(spans);
    const full = data.intervals.every(part => part.defined) && data.cuts.every(point => !Number.isFinite(point.x) || !point.excluded);
    if (full) return intervalRecord([{ lo: valueRecord(spec.timeAxis ? 0 : -Infinity, spec.timeAxis ? new window.math.ConstantNode(0) : null),
      hi: valueRecord(Infinity), lc: Boolean(spec.timeAxis), hc: false }]);
    const repeating = periodRecord(period);
    const excluded = inPeriod(data.cuts.filter(point => point.excluded), period);
    if (data.intervals.every(part => part.defined) && excluded.length) {
      const values = excluded.map(point => repeatCoordinate(context.at(point.x), repeating));
      return { text: 'x ≠ ' + values.map(bound => bound.text).join(', ') + ', k ∈ ℤ' + (spec.timeAxis ? ', x ≥ 0' : ''),
        latex: 'x\\ne ' + values.map(bound => bound.latex).join(',\\;') + ',\\quad k\\in\\mathbb{Z}' +
          (spec.timeAxis ? ',\\;x\\ge0' : ''), approximate: values.some(bound => !bound.exact) };
    }
    const principal = spans.filter(span => interior(span.lo.value, span.hi.value) >= 0 && interior(span.lo.value, span.hi.value) < period)
      .map(span => ({ ...span, lo: repeatCoordinate(span.lo, repeating), hi: repeatCoordinate(span.hi, repeating) }));
    const record = intervalRecord(principal);
    record.text += ', k ∈ ℤ' + (spec.timeAxis ? ', x ≥ 0' : '');
    record.latex += ',\\quad k\\in\\mathbb{Z}' + (spec.timeAxis ? ',\\;x\\ge0' : '');
    return record;
  }

  function report(spec, model) {
    let data, context, domain, range, detail;
    if (model.relation) {
      domain = relationProjection(model, false, spec.timeAxis) || { text: 'Unable to determine', approximate: true };
      range = relationProjection(model, true, spec.timeAxis) || { text: 'Unable to determine', approximate: true };
      const math = window.math, [left, right] = model.compiled.relation;
      const f = substitute(new math.OperatorNode('-', 'subtract', [left.node, right.node]), model.params);
      const axes = [f.transform(part => part.name === 'y' ? new math.ConstantNode(0) : part),
        f.transform(part => part.isSymbolNode && ['x', 'y'].includes(part.name) ?
          part.name === 'x' ? new math.ConstantNode(0) : new math.SymbolNode('x') : part)];
      const known = [new math.ConstantNode(0), ...axes.flatMap(node => exactRoots(node))];
      detail = detailReport(spec, model, value => valueRecord(value,
        known.find(node => sameRoot(realConstant(node), value))).text);
    } else {
      data = features(spec, model);
      context = valueContext(data, model);
      domain = domainRecord(data, context, spec);
      const images = pieceImages(data, model, context);
      range = images ? intervalRecord(images) : { text: 'Unable to determine', approximate: true };
      const knownValues = [context.at(0), context.evaluate(0), ...data.cuts.map(point => context.at(point.x)),
        ...data.cuts.filter(point => Number.isFinite(point.y)).map(point => context.evaluate(point.x)),
        ...(images || []).flatMap(image => [image.lo, image.hi])].filter(value => value.exact);
      const scalar = value => knownValues.find(bound => sameRoot(bound.value, value)) || context.at(value);
      detail = detailReport(spec, model, value => scalar(value).text, data);
    }
    const rows = [{ label: 'Domain', ...domain }, { label: 'Range', ...range }];
    const nodes = { 'First derivative f′(x)': model.derivativeNode, 'Second derivative f″(x)': model.secondDerivativeNode };
    detail.filter(row => !['Domain', 'y-value bounds (estimated)'].includes(row.label)).forEach(row => {
      let node = nodes[row.label];
      if (!node && row.label === 'Implicit slope dy/dx' && row.latex) {
        try { node = window.math.parse(row.text.replaceAll(' × ', ' * ')); } catch (error) { /* Keep the available relation description. */ }
      }
      if (node) row = { ...row, text: unicodeFormula(node), latex: actionTex(node, { handler: formatEquationNode, parenthesis: 'auto' }) };
      const listRow = ['x-intercepts', 'y-intercept', 'y-intercepts', 'Turning points', 'Stationary inflections (SPOI)', 'Other inflections (POI)', 'Asymptotes', 'Holes and jumps'].includes(row.label);
      const intervalRow = ['Increasing', 'Decreasing', 'Concave up', 'Concave down'].includes(row.label);
      row.text = row.text.replaceAll('; ', listRow ? '\n' : intervalRow ? ' ∪ ' : ', ');
      if (intervalRow && !row.latex) row.latex = behaviourLatex(row.text);
      if (listRow && !row.latex) {
        const lines = mathListLatex(row.text).map((line, i) => line || featureLineLatex(row.text.split('\n')[i]));
        if (lines.every(Boolean)) row.latexLines = lines;
      }
      row.approximate ||= row.text.includes('≈');
      row.empty = row.text === 'None found';
      rows.push(row);
    });
    return sections.flatMap(([section, labels]) => labels.flatMap(label => rows.filter(row => row.label === label)
      .map(row => ({ ...row, section, description: label === 'Stationary inflections (SPOI)' ? 'Inflections with a horizontal tangent' :
        label === 'Other inflections (POI)' ? 'Inflections without a horizontal tangent' : '' }))));
  }

  window.NotesGraphAnalysis = { report, sampledZeros, sameNumber, unicodeFormula, exactRoots };
})();
