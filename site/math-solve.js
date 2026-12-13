/* Stronger solving and simplifying for the maths actions (8.7): exact roots with surds, the general solution of
   a·sin(bx + c) + d = k and its cos and tan forms, inequalities, simultaneous equations, cancelling common factors in a
   fraction and the Pythagorean trig identities. Pure functions of math.js nodes; editor.js calls them. */
(function () {
  'use strict';
  const math = () => window.math, utils = () => window.MathpadMath;
  const unwrap = node => { while (node?.isParenthesisNode) node = node.content; return node; };
  const fraction = value => math().fraction(typeof value === 'bigint' ? String(value) : value);
  const big = value => value < 0n ? -value : value;
  const gcd = (a, b) => { a = big(a); b = big(b); while (b) [a, b] = [b, a % b]; return a; };
  const lcm = (a, b) => a / gcd(a, b) * b;
  const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

  function fractionLatex(value) {
    const sign = value.s < 0n && value.n ? '-' : '';
    return sign + (value.d === 1n ? String(value.n) : '\\frac{' + value.n + '}{' + value.d + '}');
  }
  const signed = value => value.s < 0n ? -value.n : value.n;

  // n = k²·m with m free of the small square factors, so √n = k√m.
  function squarePart(n) {
    let k = 1n, m = n;
    for (let p = 2n; p * p <= m && p < 200000n; p += p === 2n ? 1n : 2n) {
      const square = p * p;
      while (m % square === 0n) { m /= square; k *= p; }
    }
    return [k, m];
  }

  // The real roots of ax² + bx + c with rational coefficients, as numbers, LaTeX and math.js nodes.
  function quadraticRoots(a, b, c) {
    const discriminant = b.mul(b).sub(a.mul(c).mul(4));
    if (discriminant.s < 0n && discriminant.n) return [];
    const centre = b.neg().div(a.mul(2));
    if (!discriminant.n) return [rationalRoot(centre)];
    const [k, m] = squarePart(discriminant.n * discriminant.d);
    const spread = fraction(k).div(fraction(discriminant.d)).div(a.mul(2).abs());
    if (m === 1n) return [rationalRoot(centre.sub(spread)), rationalRoot(centre.add(spread))];
    const d = lcm(centre.d, spread.d), top = signed(centre) * (d / centre.d), scale = spread.n * (d / spread.d);
    const radical = (scale === 1n ? '' : scale) + '\\sqrt{' + m + '}', plain = (scale === 1n ? '' : scale + '*') + 'sqrt(' + m + ')';
    return ['-', '+'].map(sign => {
      const numerator = top ? top + sign + radical : (sign === '-' ? '-' : '') + radical;
      const text = '(' + (top ? top + sign : sign === '-' ? '-' : '') + plain + ')' + (d === 1n ? '' : '/' + d);
      return { value: centre.valueOf() + (sign === '-' ? -1 : 1) * spread.valueOf() * Math.sqrt(Number(m)),
        latex: d === 1n ? numerator : '\\frac{' + numerator + '}{' + d + '}', node: math().parse(text) };
    });
  }

  function rationalRoot(value) {
    return { value: value.valueOf(), latex: fractionLatex(value), node: new (math().ConstantNode)(value) };
  }

  function divisors(value) {
    value = big(value);
    if (value > 100000000n) return [];
    const found = [];
    for (let i = 1n; i * i <= value; i += 1n) if (value % i === 0n) { found.push(i); if (i * i !== value) found.push(value / i); }
    return found;
  }

  // A rational root n/d of an integer polynomial (lowest power first) and the quotient after dividing it out.
  function rationalFactor(poly) {
    let tries = 0;
    for (const d of divisors(poly.at(-1))) for (const magnitude of divisors(poly[0])) {
      if (gcd(magnitude, d) !== 1n || ++tries > 20000) continue;
      for (const n of [-magnitude, magnitude]) {
        const quotient = Array(poly.length - 1);
        let carry = 0n, ok = true;
        for (let i = poly.length - 1; i > 0; i -= 1) {
          const term = poly[i] + carry * n;
          if (term % d) { ok = false; break; }
          carry = quotient[i - 1] = term / d;
        }
        if (ok && poly[0] + n * carry === 0n) return { root: fraction(n).div(fraction(d)), quotient };
      }
    }
    return null;
  }

  // Every real root of a polynomial with rational coefficients. Rational roots and the roots of a remaining quadratic are
  // exact; a remaining factor of degree three or more is solved numerically.
  function polynomialRoots(coefficients) {
    let poly = coefficients.slice();
    while (poly.length > 1 && !poly.at(-1).n) poly.pop();
    const roots = [];
    let approximate = false;
    while (poly.length > 1 && !poly[0].n) { roots.push(rationalRoot(fraction(0))); poly.shift(); }
    const scale = poly.reduce((total, value) => lcm(total, value.d), 1n);
    let ints = poly.map(value => signed(value) * (scale / value.d));
    const content = ints.reduce((total, value) => gcd(total, value), 0n) || 1n;
    ints = ints.map(value => value / content);
    while (ints.length > 3) {
      const found = rationalFactor(ints);
      if (!found) break;
      roots.push(rationalRoot(found.root));
      ints = found.quotient;
    }
    const rest = ints.map(value => fraction(value));
    if (rest.length === 2) roots.push(rationalRoot(rest[0].neg().div(rest[1])));
    else if (rest.length === 3) roots.push(...quadraticRoots(rest[2], rest[1], rest[0]));
    else if (rest.length > 3) {
      approximate = true;
      utils().polynomialRoots(rest.map(value => value.valueOf())).forEach(value => {
        const exact = utils().exactNumber(value);
        roots.push({ value, latex: exact?.latex || window.MathpadCalculate.mathAnswerNumber(value), node: math().parse(String(value)) });
      });
    }
    return { roots: dedupe(roots), approximate };
  }

  function dedupe(roots) {
    return roots.sort((a, b) => a.value - b.value).filter((root, i, all) => !i || !close(root.value, all[i - 1].value));
  }

  function holds(sides, variable, value) {
    const [left, right] = sides.map(side => utils().evaluateReal(side.compile(), variable, value));
    return Number.isFinite(left) && Number.isFinite(right) && Math.abs(left - right) <= 1e-7 * Math.max(1, Math.abs(left), Math.abs(right));
  }

  // Exact solutions of an equation in x: polynomial equations, and equations where x appears once inside functions that
  // can be undone (powers, roots, exp, logs, abs). Returns null when it cannot be sure.
  function exactSolve(sides) {
    const M = math(), U = utils(), tex = node => window.MathpadCalculate.actionTex(node, { parenthesis: 'auto' });
    const difference = new M.OperatorNode('-', 'subtract', sides);
    const coefficients = U.exactPolynomial(difference, 'x');
    if (coefficients && coefficients.length >= 2) return Object.assign(polynomialRoots(coefficients), { complete: true });
    for (let i = 0; i < 2; i += 1) {
      if (U.dependsOn(sides[1 - i], 'x') || !U.dependsOn(sides[i], 'x')) continue;
      const candidates = window.NotesGraphAnalysis.exactRoots(sides[i], sides[1 - i]);
      if (!candidates.length) return null;
      const roots = [];
      for (const candidate of candidates) {
        let node;
        try { node = U.simplifyExact(candidate); } catch (error) { return null; }
        const value = U.evaluateReal(node.compile());
        if (!Number.isFinite(value)) continue;   // a complex or undefined branch, such as a log of a negative number
        if (!holds(sides, 'x', value)) return null;
        roots.push({ value, latex: tex(node), node });
      }
      return { roots: dedupe(roots), approximate: false, complete: false };
    }
    return null;
  }

  // a·f(bx + c) + d = k for f = sin, cos or tan: peel the outer constants, then write every solution as a family.
  function peelTrig(node, target) {
    const constant = utils().constant;
    for (let guard = 0; guard < 16; guard += 1) {
      node = unwrap(node);
      if (node.isFunctionNode && ['sin', 'cos', 'tan'].includes(node.fn.name) && node.args.length === 1) {
        const inside = utils().rationalPolynomial(node.args[0], 'x');
        if (!inside || inside.top.length !== 2 || inside.bottom.length !== 1 || !inside.top[1]) return null;
        return { name: node.fn.name, b: inside.top[1] / inside.bottom[0], c: inside.top[0] / inside.bottom[0], target };
      }
      if (!node.isOperatorNode) return null;
      const [a, b] = node.args, ca = constant(a), cb = b ? constant(b) : null;
      if (node.op === '+' && ca !== null) { node = b; target -= ca; }
      else if (node.op === '+' && cb !== null) { node = a; target -= cb; }
      else if (node.op === '-' && !b) { node = a; target = -target; }
      else if (node.op === '-' && ca !== null) { node = b; target = ca - target; }
      else if (node.op === '-' && cb !== null) { node = a; target += cb; }
      else if (node.op === '*' && ca) { node = b; target /= ca; }
      else if (node.op === '*' && cb) { node = a; target /= cb; }
      else if (node.op === '/' && cb) { node = a; target *= cb; }
      else return null;
    }
    return null;
  }

  function trigFamilies(sides, fields) {
    const U = utils();
    for (let i = 0; i < 2; i += 1) {
      if (U.variables(sides[1 - i]).length || !U.dependsOn(sides[i], 'x')) continue;
      const value = U.evaluateReal(sides[1 - i].compile());
      if (!Number.isFinite(value)) return null;
      const peeled = peelTrig(sides[i], value);
      if (!peeled) return null;
      const { name, b, c, target } = peeled;
      if (name !== 'tan' && Math.abs(target) > 1 + 1e-12) return { latex: '\\text{No real solutions}' };
      const t = Math.max(-1, Math.min(1, target));
      const angle = name === 'sin' ? Math.asin(t) : name === 'cos' ? Math.acos(t) : Math.atan(target);
      const turns = name === 'sin' ? [angle, Math.PI - angle] : name === 'cos' ? [angle, -angle] : [angle];
      const period = (name === 'tan' ? Math.PI : 2 * Math.PI) / Math.abs(b);
      const bases = turns.map(turn => ((turn - c) / b % period + period) % period)
        .map(base => close(base, period) ? 0 : base).sort((x, y) => x - y)
        .filter((base, j, all) => !j || !close(base, all[j - 1]));
      const degrees = fields.angle?.value === 'deg' || /pi\s*\/\s*180/.test(sides[i].toString()), decimal = fields.format?.value === 'decimal';
      const show = number => {
        if (degrees) {
          const whole = Math.abs(number - Math.round(number)) < 1e-9 ? Math.round(number) : null;
          return (whole !== null ? String(whole) : window.MathpadCalculate.mathAnswerNumber(number, 8)) + '^{\\circ}';
        }
        return (!decimal && U.exactNumber(number)?.latex) || window.MathpadCalculate.mathAnswerNumber(number, 8);
      };
      const step = (() => {
        const shown = show(period);
        if (degrees) return shown.replace('^{\\circ}', '^{\\circ}') + 'k';
        let match = /^(\d*)\\pi$/.exec(shown);
        if (match) return (match[1] || '') + 'k\\pi';
        match = /^\\frac\{(\d*)\\pi\}\{(\d+)\}$/.exec(shown);
        if (match) return '\\frac{' + (match[1] || '') + 'k\\pi}{' + match[2] + '}';
        return shown + 'k';
      })();
      const families = bases.map(base => 'x=' + (Math.abs(base) < 1e-12 ? step : show(base) + '+' + step));
      const samples = [], count = Number(fields.samples?.value || 4);
      for (let k = 0; samples.length < count && k < 200; k += 1) bases.forEach(base => { if (samples.length < count) samples.push(base + k * period); });
      return { latex: families.join(',\\;') + ',\\quad k\\in\\mathbb{Z}', samples: samples.sort((x, y) => x - y).map(show),
        info: 'First nonnegative solutions' };
    }
    return null;
  }

  // Inequalities: the sign of left − right only changes at its zeros, at breaks and at the edges of its domain.
  function solveInequality(constraints, variable) {
    const U = utils(), findRoots = window.MathpadGraphMaths.findRoots;
    const checks = constraints.map(({ op, sides }) => {
      const code = new (math().OperatorNode)('-', 'subtract', sides).compile();
      return { op, sides, at: x => U.evaluateReal(code, 'x', x) };
    });
    // A periodic inequality such as sin x > 1/2 is solved over one turn, since every turn repeats it (8.7).
    const text = constraints.map(part => part.sides.map(String).join(' ')).join(' ');
    let domain = null;
    if (/\b(?:sin|cos|tan|sec|csc|cot)\s*\(/.test(text)) {
      const turn = /pi\s*\/\s*180/.test(text) ? 360 : 2 * Math.PI;
      const repeats = checks.every(check => [0.3, 1.1, 2.7, -4.2, 5.9, 13.4].every(x => {
        const one = check.at(x), two = check.at(x + turn);
        return !Number.isFinite(one) && !Number.isFinite(two) || Math.abs(one - two) < 1e-7 * Math.max(1, Math.abs(one));
      }));
      if (repeats) domain = { from: 0, to: turn, degrees: turn === 360 };
    }
    const exact = new Map(), points = [], poles = [];
    const add = (value, latex) => {
      if (!Number.isFinite(value) || Math.abs(value) > 1e6) return;
      if (domain && (value <= domain.from + 1e-12 || value >= domain.to - 1e-12)) return;
      if (!points.some(point => close(point, value))) points.push(value);
      if (latex && ![...exact.keys()].some(key => close(key, value))) exact.set(value, latex);
    };
    checks.forEach(check => {
      const solved = exactSolve(check.sides);
      solved?.roots.forEach(root => add(root.value, root.latex));
      if (!solved?.complete) (domain ? [[domain.from, domain.to]] : [[-1000, -10], [-10, 10], [10, 1000]]).forEach(([a, b]) => findRoots(check.at, a, b).forEach(value => add(value)));
      const fraction = U.rationalPolynomial(new (math().OperatorNode)('-', 'subtract', check.sides), 'x');
      if (fraction && fraction.bottom.length > 1) U.polynomialRoots(fraction.bottom).forEach(value => add(value));
      // Where the expression starts or stops being defined (a square root, a logarithm).
      (domain ? [[domain.from, domain.to, 4000]] : [[-1000, 1000, 4000], [-20, 20, 4000]]).forEach(([from, to, steps]) => {
        let previous = from, defined = Number.isFinite(check.at(from)), before = check.at(from);
        for (let s = 1; s <= steps; s += 1) {
          const x = from + (to - from) * s / steps, value = check.at(x), now = Number.isFinite(value);
          // A sign change across a vertical asymptote (tan x at π/2) is a break, never a solution (8.7).
          if (now && defined && Number.isFinite(before) && Math.sign(value) !== Math.sign(before) && value && before) {
            let a = previous, b = x;
            for (let k = 0; k < 70; k += 1) { const mid = (a + b) / 2; if (Math.sign(check.at(mid)) === Math.sign(before)) a = mid; else b = mid; }
            const middle = (a + b) / 2;
            if (Math.abs(check.at(a)) > 1e6 || Math.abs(check.at(b)) > 1e6) { add(middle); poles.push(middle); }
          }
          before = value;
          if (now !== defined) {
            let a = previous, b = x;
            for (let k = 0; k < 70; k += 1) { const mid = (a + b) / 2; if (Number.isFinite(check.at(mid)) === defined) a = mid; else b = mid; }
            const edge = Math.abs(a - Math.round(a)) < 1e-9 ? Math.round(a) : Number.isFinite(check.at(a)) ? a : b;
            add(edge);
          }
          previous = x; defined = now;
        }
      });
    });
    points.sort((a, b) => a - b);
    const satisfied = x => checks.every(({ op, at }) => {
      const value = at(x);
      if (!Number.isFinite(value)) return false;
      const zero = Math.abs(value) <= 1e-9 * Math.max(1, Math.abs(at(x + 1e-6)) + Math.abs(at(x - 1e-6)));
      return op === '<' ? value < 0 && !zero : op === '>' ? value > 0 && !zero : op === '<=' ? value < 0 || zero : value > 0 || zero;
    });
    // Alternate open intervals and the points between them, left to right.
    const pieces = [];
    const edges = domain ? [domain.from, ...points, domain.to] : [-Infinity, ...points, Infinity];
    if (domain) pieces.push({ from: domain.from, to: domain.from, ok: satisfied(domain.from), point: true });
    for (let i = 0; i < edges.length - 1; i += 1) {
      const a = edges[i], b = edges[i + 1];
      const probe = a === -Infinity ? (b === Infinity ? 0 : b - Math.max(1, Math.abs(b))) : b === Infinity ? a + Math.max(1, Math.abs(a)) : (a + b) / 2;
      pieces.push({ from: a, to: b, ok: satisfied(probe) });
      if (b !== Infinity && !(domain && b === domain.to)) pieces.push({ from: b, to: b, ok: !poles.some(pole => close(pole, b)) && satisfied(b), point: true });
    }
    // Join neighbouring satisfied pieces. A run is closed at an end exactly when it starts or ends on a satisfied point.
    const runs = [];
    let current = null;
    pieces.forEach(piece => {
      if (!piece.ok) { current = null; return; }
      if (current) { current.to = piece.to; current.closedRight = !!piece.point; }
      else runs.push(current = { from: piece.from, to: piece.to, closedLeft: !!piece.point, closedRight: !!piece.point });
    });
    let approximate = false;
    const show = value => domain?.degrees ? degreeText(value) : radianText(value);
    const degreeText = value => (Math.abs(value - Math.round(value)) < 1e-9 ? String(Math.round(value)) : window.MathpadCalculate.mathAnswerNumber(value, 6)) + '^{\\circ}';
    const radianText = value => {
      const key = [...exact.keys()].find(k => close(k, value));
      if (key !== undefined) return exact.get(key);
      const known = U.exactNumber(value);
      if (known) return known.latex;
      approximate = true;
      return window.MathpadCalculate.mathAnswerNumber(value, 6);
    };
    const name = variable, sign = (closed, strict, loose) => closed ? loose : strict;
    const latex = runs.map(run => {
      if (run.from === -Infinity && run.to === Infinity) return name + '\\in\\mathbb{R}';
      if (run.from === run.to) return name + '=' + show(run.from);
      if (run.from === -Infinity) return name + sign(run.closedRight, '<', '\\le ') + show(run.to);
      if (run.to === Infinity) return name + sign(run.closedLeft, '>', '\\ge ') + show(run.from);
      return show(run.from) + sign(run.closedLeft, '<', '\\le ') + name + sign(run.closedRight, '<', '\\le ') + show(run.to);
    });
    const interval = runs.map(run => run.from === run.to ? '{' + plain(show(run.from)) + '}' :
      (run.closedLeft ? '[' : '(') + (run.from === -Infinity ? '−∞' : plain(show(run.from))) + ', ' +
      (run.to === Infinity ? '∞' : plain(show(run.to))) + (run.closedRight ? ']' : ')')).join(' ∪ ');
    return {
      latex: latex.length ? latex.join(',\\;\\text{or}\\;') : '\\text{No real solutions}',
      info: (domain ? 'Within one turn, ' + (domain.degrees ? '0° ≤ x < 360°' : '0 ≤ x < 2π') + '; the pattern repeats every ' + (domain.degrees ? '360°' : '2π') + '. ' : '') +
        (runs.length ? 'Interval notation: ' + interval : '') + (approximate ? (runs.length ? '. ' : '') + 'Some endpoints are rounded.' : '')
    };
  }

  function plain(latex) {
    return latex.replace(/\^\{\\circ\}/g, '°').replace(/\\cdot\s*/g, '·').replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2').replace(/\\sqrt\{([^{}]*)\}/g, '√$1')
      .replace(/\\pi/g, 'π').replace(/\\ln\s*/g, 'ln ').replace(/\\left|\\right|[{}\\]/g, '').replace(/-/g, '−');
  }

  // Simultaneous equations. Linear systems are solved exactly by elimination; otherwise an equation that is linear in one
  // letter is rearranged for it and substituted into the others, until one equation in one letter remains.
  function solveSystem(system, solveOne) {
    const M = math(), U = utils(), tex = node => window.MathpadCalculate.actionTex(node, { parenthesis: 'auto' });
    const equations = system.map(parsed => new M.OperatorNode('-', 'subtract', parsed.sides));
    const names = Array.from(new Set(equations.flatMap(U.variables))).sort((a, b) => order(a) - order(b));
    if (!names.length) throw new Error('Use at least one letter in the equations.');
    if (names.length > 4) throw new Error('Solve up to four unknowns at a time.');
    if (equations.length < names.length) throw new Error('Give as many equations as unknowns (' + names.join(', ') + ').');
    const derivative = (node, name) => U.simplifyExact(M.derivative(node, name, { simplify: false }));
    const linear = equations.every(eq => names.every(name => !U.variables(derivative(eq, name)).length));
    if (linear) return linearSystem(equations, names);
    const steps = [];
    let remaining = equations.slice(), unknowns = names.slice();
    while (remaining.length > 1 && unknowns.length > 1) {
      let picked = null;
      for (const eq of remaining) {
        for (const name of unknowns) {
          const slope = derivative(eq, name);
          if (U.variables(slope).length || !U.evaluateReal(slope.compile())) continue;
          const isolated = U.simplifyExact(M.parse(name + ' - (' + eq.toString() + ') / (' + slope.toString() + ')'));
          if (!U.dependsOn(isolated, name)) { picked = { eq, name, isolated }; break; }
        }
        if (picked) break;
      }
      if (!picked) throw new Error('One equation needs to be rearrangeable for a letter, such as y = 2x + 1.');
      steps.push(picked);
      remaining = remaining.filter(eq => eq !== picked.eq).map(eq => U.simplifyExact(substitute(eq, picked.name, picked.isolated)));
      unknowns = unknowns.filter(name => name !== picked.name);
    }
    const last = remaining.find(eq => U.dependsOn(eq, unknowns[0])) || remaining[0];
    const single = solveOne(last, unknowns[0]);
    if (single.message) return { latex: '\\text{' + single.message + '}', info: single.info };
    const solutions = single.roots.slice(0, 8).map(root => {
      const known = { [unknowns[0]]: { value: root.value, node: root.node, latex: root.latex } };
      for (const step of steps.slice().reverse()) {
        let node = step.isolated;
        Object.entries(known).forEach(([name, entry]) => { node = substitute(node, name, entry.node || M.parse(String(entry.value))); });
        let value = U.evaluateReal(node.compile()), latex;
        try { const simple = U.simplifyExact(node); latex = U.variables(simple).length ? null : tex(simple); node = simple; } catch (error) { latex = null; }
        if (single.approximate || !latex || latex.length > 60) latex = window.MathpadCalculate.mathAnswerNumber(value, 8);
        known[step.name] = { value, node, latex };
      }
      return names.filter(name => known[name]).map(name => texName(name) + '=' + known[name].latex).join(',\\;');
    }).filter(Boolean);
    if (!solutions.length) return { latex: '\\text{No real solutions}' };
    return { latex: solutions.join('\\quad\\text{or}\\quad'), info: single.approximate ? 'Numerical solutions.' : '' };
  }

  function order(name) { return 'xyzwtabcdefghijklmnopqrsuv'.indexOf(name) + 1 || 99; }
  function texName(name) { return new (math().SymbolNode)(name).toTex(); }

  function substitute(node, name, value) {
    const M = math();
    return node.transform((part, path, parent) => part.isSymbolNode && part.name === name && !(parent?.isFunctionNode && path === 'fn') ?
      new M.ParenthesisNode(value.cloneDeep ? value.cloneDeep() : value) : part);
  }

  function linearSystem(equations, names) {
    const M = math(), U = utils();
    const zero = Object.fromEntries(names.map(name => [name, 0]));
    const exactOf = node => { const value = U.rationalValue(node); if (value) return value; const number = node.compile().evaluate(zero); return M.fraction(number); };
    const rows = equations.map(eq => {
      const coefficients = names.map(name => exactOf(U.simplifyExact(M.derivative(eq, name, { simplify: false }))));
      return coefficients.concat([exactOf(eq).neg()]);
    });
    const n = names.length;
    let rank = 0;
    const pivots = [];
    for (let column = 0; column < n && rank < rows.length; column += 1) {
      const pivot = rows.findIndex((row, i) => i >= rank && row[column].n);
      if (pivot < 0) continue;
      [rows[rank], rows[pivot]] = [rows[pivot], rows[rank]];
      const lead = rows[rank][column];
      rows[rank] = rows[rank].map(value => value.div(lead));
      rows.forEach((row, i) => {
        if (i === rank || !row[column].n) return;
        const factor = row[column];
        rows[i] = row.map((value, j) => value.sub(factor.mul(rows[rank][j])));
      });
      pivots.push(column); rank += 1;
    }
    if (rows.some(row => row.slice(0, n).every(value => !value.n) && row[n].n)) return { latex: '\\text{No solutions: the equations contradict each other}' };
    if (rank < n) return { latex: '\\text{Infinitely many solutions}', info: 'The equations are not independent, so they do not fix every unknown.' };
    return { latex: names.map((name, i) => texName(name) + '=' + fractionLatex(rows[i][n])).join(',\\;') };
  }

  // Fractions of polynomials in one letter: divide out the greatest common factor.
  function polyDivide(top, bottom) {
    top = top.slice();
    const quotient = Array(Math.max(1, top.length - bottom.length + 1)).fill(fraction(0));
    for (let i = top.length - bottom.length; i >= 0; i -= 1) {
      const factor = top[i + bottom.length - 1].div(bottom.at(-1));
      quotient[i] = factor;
      bottom.forEach((value, j) => { top[i + j] = top[i + j].sub(factor.mul(value)); });
    }
    const remainder = top.slice(0, bottom.length - 1);
    while (remainder.length > 1 && !remainder.at(-1).n) remainder.pop();
    return { quotient, remainder: remainder.length ? remainder : [fraction(0)] };
  }
  function polyGcd(a, b) {
    while (b.some(value => value.n)) {
      const { remainder } = polyDivide(a, b);
      a = b; b = remainder;
      while (b.length > 1 && !b.at(-1).n) b.pop();
    }
    const lead = a.at(-1);
    return a.map(value => value.div(lead));
  }

  function cancelFraction(node) {
    const U = utils(), M = math(), plainNode = unwrap(node);
    if (!plainNode?.isOperatorNode || plainNode.op !== '/') return null;
    const names = U.variables(plainNode);
    if (names.length !== 1) return null;
    const variable = names[0];
    const top = U.exactPolynomial(plainNode.args[0], variable), bottom = U.exactPolynomial(plainNode.args[1], variable);
    if (!top || !bottom || bottom.length < 2 || top.length < 2) return null;
    const common = polyGcd(top.slice(), bottom.slice());
    if (common.length < 2) return null;
    const numerator = polyDivide(top, common).quotient, denominator = polyDivide(bottom, common).quotient;
    const restrictions = polynomialRoots(common).roots.map(root => root.latex);
    let result;
    if (denominator.length === 1) result = U.polynomialNode(numerator.map(value => value.div(denominator[0])), variable, false);
    else result = new M.OperatorNode('/', 'divide', [U.polynomialNode(numerator, variable, false), U.polynomialNode(denominator, variable, false)]);
    return { node: result, restrictions: restrictions.slice(0, 4), variable, factor: U.polynomialNode(common, variable, false) };
  }

  const TRIG_RULES = ['sin(n)^2 + cos(n)^2 -> 1', 'n1*sin(n)^2 + n1*cos(n)^2 -> n1', '1 - sin(n)^2 -> cos(n)^2',
    '1 - cos(n)^2 -> sin(n)^2', 'sin(n) / cos(n) -> tan(n)', 'cos(n) / sin(n) -> cot(n)', '1 + tan(n)^2 -> sec(n)^2',
    'sec(n)^2 - tan(n)^2 -> 1', 'sec(n)^2 - 1 -> tan(n)^2', '2 * sin(n) * cos(n) -> sin(2 * n)', 'cos(n)^2 - sin(n)^2 -> cos(2 * n)',
    'tan(n) * cos(n) -> sin(n)', '1 / cos(n) -> sec(n)', '1 / sin(n) -> csc(n)'];

  // The Pythagorean and double-angle identities, which math.js's simplify does not apply by itself.
  function trigIdentities(node) {
    if (!/\b(?:sin|cos|tan|sec|csc|cot)\(/.test(node.toString())) return node;
    let current = node;
    for (let pass = 0; pass < 3; pass += 1) {
      let next;
      try { next = math().simplify(current, TRIG_RULES.concat(math().simplify.rules)); } catch (error) { return current; }
      if (next.toString() === current.toString()) break;
      current = next;
    }
    return current.toString().length < node.toString().length ? current : node;
  }

  window.MathpadSolve = { exactSolve, polynomialRoots, quadraticRoots, trigFamilies, solveInequality, solveSystem, cancelFraction, trigIdentities, plain };
})();
