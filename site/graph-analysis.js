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
      if (node.op === '^') return !(a === 0 && b <= 0) && !(a < 0 && !Number.isInteger(b));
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
    if (!Number.isNaN(slope) && !Number.isNaN(bend)) return [derivativeSign(firstNode, slope, x), derivativeSign(secondNode, bend, x)];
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
    const stationary = slopeAt ? solve(first, slopeAt, min, max) : { points: [] };
    const curvature = bendAt ? solve(second, bendAt, min, max) : { points: [] };
    const boundaries = featureBoundaries(node, min, max);
    const finiteCuts = distinct([...(Number.isFinite(min) ? [min] : []), ...(Number.isFinite(max) ? [max] : []),
      ...boundaries.map(point => point.x), ...stationary.points, ...curvature.points]);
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
    return { ...analysis, cuts, intervals, roots: { points, everywhere: roots.everywhere }, node, scope };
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

  function report(spec, model, format) {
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
        else add('Implicit slope dy/dx', 'Undefined for a vertical relation');
      } catch (error) { add('Implicit slope dy/dx', 'Unavailable for this relation'); }
      return rows;
    }

    const data = features(spec, model), { intervals, cuts, scope } = data, period = scope.period;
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
    add('y-intercept', Number.isFinite(yIntercept) ? coordinates(0, yIntercept) : 'Undefined at x = 0');
    add('Turning points', points(data.turning, point => (point.maximum ? 'Max ' : 'Min ') + position(point)));
    add('Stationary inflections (SPOI)', model.secondDerivative || data.inflections.length ?
      points(data.inflections.filter(point => point.stationary), position) : 'Unavailable');
    add('Other inflections (POI)', model.secondDerivative || data.inflections.length ?
      points(data.inflections.filter(point => !point.stationary), position) : 'Unavailable');
    add('First derivative f′(x)', asFormula(model.derivativeNode));
    add('Second derivative f″(x)', asFormula(model.secondDerivativeNode));
    const real = point => Number.isFinite(point.y);
    const domain = intervalText(intervals, interval => interval.defined,
      (start, end) => [real(start), real(end)], format, real, period);
    const isolated = cuts.filter((point, i) => real(point) && !intervals[i - 1]?.defined && !intervals[i]?.defined);
    const isolatedDomain = points(isolated, point => '{' + format(point.x) + '}');
    let realDomain = [domain === 'None found' ? '' : domain, isolatedDomain === 'None found' ? '' : isolatedDomain]
      .filter(Boolean).join(' ∪ ') || 'None found';
    if (period && spec.timeAxis) realDomain = realDomain === '(' + format(-Infinity) + ', ' + format(Infinity) + ')' ?
      '[0, ' + format(Infinity) + ')' : '(' + realDomain + ') ∩ [0, ' + format(Infinity) + ')';
    add('Domain', realDomain);
    const reachable = cuts.flatMap(point => [point.y, point.left, point.right]).filter(value => !Number.isNaN(value));
    if (reachable.length) add('y-value bounds (estimated)', format(Math.min(...reachable)) + ' to ' + format(Math.max(...reachable)));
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

  window.NotesGraphAnalysis = { report, sampledZeros, sameNumber };
})();
