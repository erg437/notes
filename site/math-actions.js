(function () {
  'use strict';

  var bases = [
    [Math.PI, 'π', '\\pi'], [Math.PI ** 2, 'π²', '\\pi^2'],
    [Math.E, 'e', 'e'], [Math.E ** 2, 'e²', 'e^2'],
    [Math.E - 1, 'e−1', 'e-1'], [1 / Math.E, '1/e', 'e^{-1}'],
    [Math.sqrt(Math.PI), '√π', '\\sqrt{\\pi}'],
    [Math.sqrt(2), '√2', '\\sqrt{2}'], [Math.sqrt(3), '√3', '\\sqrt{3}'],
    [Math.sqrt(5), '√5', '\\sqrt{5}'], [Math.sqrt(6), '√6', '\\sqrt{6}'],
    [Math.sqrt(7), '√7', '\\sqrt{7}'], [Math.log(2), 'ln 2', '\\ln 2'], [1, '', '']
  ];

  function gcd(a, b) {
    while (b) { var remainder = a % b; a = b; b = remainder; }
    return a;
  }

  function exactNumber(value, symbolicOnly) {
    if (!Number.isFinite(value)) return null;
    if (!value) return { text: '0', latex: '0' };
    if (Number.isSafeInteger(value)) return symbolicOnly ? null : { text: String(value).replace('-', '−'), latex: String(value) };
    if (Math.abs(value) > 1e5) return null;
    var magnitude = Math.abs(value), negative = value < 0;
    var textSign = negative ? '−' : '', texSign = negative ? '-' : '';
    for (var [base, text, tex] of bases) {
      if (symbolicOnly && base === 1) continue;
      for (var d = 1; d <= (base === 1 ? 20 : 12); d += 1) {
        var n = Math.round(magnitude * d / base);
        if (!n || n > (base === 1 ? 500 : 24) || gcd(n, d) !== 1) continue;
        if (['e−1', '1/e'].includes(text) && (n !== 1 || d !== 1)) continue;
        if (Math.abs(magnitude - n * base / d) > 8e-9 * Math.max(1, magnitude)) continue;
        var textTop = (n === 1 && text ? '' : n) + text;
        var texTop = (n === 1 && tex ? '' : n) + tex;
        if (negative && text === 'e−1') return { text: '1−e', latex: '1-e' };
        return { text: textSign + textTop + (d === 1 ? '' : '/' + d),
          latex: texSign + (d === 1 ? texTop : '\\frac{' + texTop + '}{' + d + '}') };
      }
    }
    return null;
  }

  function unwrap(node) {
    while (node?.isParenthesisNode) node = node.content;
    return node;
  }

  function dependsOn(node, variable) {
    return variables(node).includes(variable);
  }

  var greekLetters = {α:'alpha',β:'beta',γ:'gamma',δ:'delta',ε:'epsilon',ζ:'zeta',η:'eta',θ:'theta',ϑ:'theta',
    ι:'iota',κ:'kappa',λ:'lambda',μ:'mu',ν:'nu',ξ:'xi',ρ:'rho',σ:'sigma',φ:'phi',ϕ:'phi',χ:'chi',ψ:'psi',ω:'omega'};
  var greekNames = new Set(Object.values(greekLetters));
  function variableName(text) {
    var name=String(text||'').trim().replace(/^\\/,'');
    return greekLetters[name] || (/^[A-Za-z]$/.test(name)||greekNames.has(name) ? name : '');
  }

  function variables(node) {
    var names = new Set();
    node.traverse(function (child, path, parent) {
      if (child.isSymbolNode && !(parent?.isFunctionNode && path === 'fn') &&
          !['pi', 'tau', 'e', 'Infinity'].includes(child.name)) names.add(child.name);
    });
    return Array.from(names);
  }

  function rationalValue(source) {
    var node = unwrap(source), math = window.math;
    if (node.isConstantNode && math.isFraction(node.value)) return node.value;
    if (node.isConstantNode && Number.isFinite(node.value)) {
      var [digits, exponent] = String(node.value).split('e');
      var fraction = math.fraction(digits);
      return exponent ? fraction.mul(math.fraction(10).pow(Number(exponent))) : fraction;
    }
    if (node.isFunctionNode && ['sin', 'cos', 'tan'].includes(node.fn.name)) {
      var angle = piMultiple(node.args[0]);
      if (angle) {
        var turns = angle.mul(node.fn.name === 'tan' ? 4 : 6);
        if (turns.d === 1n) {
          var scale = node.fn.name === 'tan' ? 4 : 12;
          var index = Number(turns.s * turns.n % BigInt(scale)) + scale;
          if (node.fn.name === 'cos') index += 3;
          var table = node.fn.name === 'tan' ? [0, 1, null, -1] : [0, .5, null, 1, null, .5, 0, -.5, null, -1, null, -.5];
          if (table[index % scale] !== null) return math.fraction(table[index % scale]);
        }
      }
    }
    var args = node.args?.map(rationalValue);
    if (!args?.length || args.some(function (arg) { return !arg; })) return null;
    var [a, b] = args;
    if (node.isOperatorNode) {
      switch (node.op) {
        case '+': return args.reduce(function (total, value) { return total.add(value); });
        case '-': return b ? a.sub(b) : a.neg();
        case '*': return args.reduce(function (total, value) { return total.mul(value); });
        case '/': return b.n ? a.div(b) : null;
        case '^':
          if (a.equals(1) || a.n === 0n && b.s > 0n && b.n > 0n) return a;
          if (b.d === 1n && b.n <= 128n &&
              Number(b.n) * Math.max(a.n.toString(2).length, a.d.toString(2).length) <= 2048) return a.pow(Number(b.valueOf()));
          break;
        case '!': return exactFactorial(a);
      }
    }
    if (node.isFunctionNode) {
      if (node.fn.name === 'factorial') return exactFactorial(a);
      if (a.n === 0n && ['sin', 'tan', 'atan', 'sinh', 'tanh', 'abs'].includes(node.fn.name)) return a;
      if (a.n === 0n && ['cos', 'exp', 'cosh'].includes(node.fn.name)) return math.fraction(1);
      if (a.equals(1) && ['log', 'log10', 'log2'].includes(node.fn.name)) return math.fraction(0);
      if (['log', 'log10', 'log2'].includes(node.fn.name)) {
        var base = b || ({ log10: math.fraction(10), log2: math.fraction(2) })[node.fn.name];
        var log = Math.round(realValue(node));
        if (base && Math.abs(log) <= 60 && base.pow(log).equals(a)) return math.fraction(log);
      }
      if (node.fn.name === 'abs') return a.abs();
      if (['sqrt', 'cbrt', 'floor', 'ceil', 'round'].includes(node.fn.name)) {
        var value = realValue(node);
        if (!Number.isSafeInteger(value)) return null;
        if (node.fn.name === 'sqrt' && (value < 0 || !a.equals(math.fraction(value).pow(2)))) return null;
        if (node.fn.name === 'cbrt' && !a.equals(math.fraction(value).pow(3))) return null;
        return math.fraction(value);
      }
    }
    return null;
  }

  function piMultiple(source) {
    var node = unwrap(source), math = window.math;
    if (node.isSymbolNode && ['pi', 'tau'].includes(node.name)) return math.fraction(node.name === 'pi' ? 1 : 2);
    if (!node.isOperatorNode) return null;
    var [a, b] = node.args, left = piMultiple(a), right = b && piMultiple(b);
    if (node.op === '+' || node.op === '-') {
      if (!b && left) return node.op === '-' ? left.neg() : left;
      if (left && right) return node.op === '-' ? left.sub(right) : left.add(right);
    }
    if (node.op === '*' && (left || right) && !(left && right)) {
      var factor = rationalValue(left ? b : a);
      if (factor) return (left || right).mul(factor);
    }
    if (node.op === '/' && left && !right) {
      var denominator = rationalValue(b);
      if (denominator?.n) return left.div(denominator);
    }
    return null;
  }

  function exactFactorial(value) {
    if (value.s < 0n || value.d !== 1n || value.n > 60n) return null;
    var answer = 1n;
    for (var k = 2n; k <= value.n; k += 1n) answer *= k;
    return window.math.fraction(answer);
  }

  // Fold rational values without turning roots, logarithms or other symbolic
  // constants into approximations. Keep the normal algebraic rewrite rules.
  function simplifyExact(source) {
    var math = window.math;
    var rules = math.simplify.rules.map(function (rule) {
      return rule === math.simplifyConstant ? fold : rule;
    });
    function fold(part) {
      var node = unwrap(part.map(fold));
      if (node.isConstantNode || node.isSymbolNode) return node;
      var rational = rationalValue(node);
      if (rational && canFold(rational)) return fractionExpression(rational);
      if (node.isOperatorNode && ['+', '*'].includes(node.op) && node.args.length > 1) {
        var terms = [];
        function flatten(term) {
          term = unwrap(term);
          if (term.op === node.op && term.args.length > 1) term.args.forEach(flatten);
          else terms.push(term);
        }
        flatten(node);
        var constants = terms.map(rationalValue);
        if (constants.filter(Boolean).length > 1) {
          var total = constants.filter(Boolean).reduce(function (a, b) { return node.op === '+' ? a.add(b) : a.mul(b); });
          if (canFold(total)) {
            terms = terms.filter(function (_, index) { return !constants[index]; });
            if (!terms.length || node.op === '*' && !total.n) return fractionExpression(total);
            if (node.op === '+' && total.n) terms.push(fractionExpression(total));
            if (node.op === '*' && !total.equals(1)) terms.unshift(fractionExpression(total));
            return terms.reduce(function (left, right) {
              return new math.OperatorNode(node.op, node.fn, [left, right], node.implicit);
            });
          }
        }
      }
      var root = node.isFunctionNode && node.fn.name === 'sqrt' && rationalValue(node.args[0]);
      if (root && root.s > 0n && root.d === 1n && root.n <= 100000000n) {
        var remaining = Number(root.n), outside = 1;
        for (var factor = 2; factor * factor <= remaining; factor += 1) {
          while (remaining % (factor * factor) === 0) {
            outside *= factor;
            remaining /= factor * factor;
          }
        }
        if (outside > 1) return math.parse(outside + '*sqrt(' + remaining + ')');
      }
      // Combining like radicals can produce a square, e.g. sqrt(7) * sqrt(7).
      if (node.op === '^' && node.args[1].isConstantNode && node.args[1].value === 2) {
        var base = unwrap(node.args[0]);
        if (base.isFunctionNode && base.fn.name === 'sqrt' && rationalValue(base.args[0])?.s === 1n) return base.args[0];
      }
      return node;
    }
    function canFold(value) {
      return value.n <= BigInt(Number.MAX_SAFE_INTEGER) && value.d <= BigInt(Number.MAX_SAFE_INTEGER);
    }
    function fractionExpression(value) {
      return math.parse(value.toFraction());
    }
    return math.simplify(source, rules);
  }

  // A polynomial has exact rational coefficients and no variable in its denominator.
  // Keep this separate from the numeric polynomial approximation used by calculus and Solve.
  function exactPolynomial(source, variable) {
    var math = window.math, zero = math.fraction(0), one = math.fraction(1);
    var maxTerms = 13;
    function trim(poly) {
      while (poly.length > 1 && !poly.at(-1).n) poly.pop();
      return poly;
    }
    function multiply(left, right) {
      var length = left.length + right.length - 1;
      if (length > maxTerms) return null;
      var result = Array(length).fill(zero);
      left.forEach(function (a, i) {
        if (a.n) right.forEach(function (b, j) { if (b.n) result[i + j] = result[i + j].add(a.mul(b)); });
      });
      return trim(result);
    }
    function read(node) {
      node = unwrap(node);
      if (node.isSymbolNode && node.name === variable) return [zero, one];
      if (!dependsOn(node, variable)) {
        var value = rationalValue(node);
        return value ? [value] : null;
      }
      if (!node.isOperatorNode) return null;
      var [a, b] = node.args, left = read(a);
      if (!left) return null;
      if (!b) return node.op === '+' ? left : node.op === '-' ? left.map(function (value) { return value.neg(); }) : null;
      if (node.op === '^') {
        var exponent = rationalValue(b);
        if (!exponent || exponent.s < 0n || exponent.d !== 1n || exponent.n >= BigInt(maxTerms) ||
            (left.length - 1) * Number(exponent.n) >= maxTerms) return null;
        var power = [one];
        for (var i = 0; i < Number(exponent.n); i += 1) power = multiply(power, left);
        return power;
      }
      if (node.op === '/') {
        var divisor = rationalValue(b);
        return divisor?.n ? left.map(function (value) { return value.div(divisor); }) : null;
      }
      var right = read(b);
      if (!right) return null;
      if (node.op === '*') return multiply(left, right);
      if (node.op !== '+' && node.op !== '-') return null;
      return trim(Array.from({ length: Math.max(left.length, right.length) }, function (_, i) {
        var a = left[i] || zero, b = right[i] || zero;
        return node.op === '+' ? a.add(b) : a.sub(b);
      }));
    }
    return read(source);
  }

  function polynomialNode(coefficients, variable, decimal) {
    var math = window.math, expression;
    var symbol = new math.SymbolNode(variable);
    for (var degree = coefficients.length - 1; degree >= 0; degree -= 1) {
      var coefficient = coefficients[degree];
      if (!coefficient.n) continue;
      var magnitude = coefficient.abs();
      var term = degree > 1 ? new math.OperatorNode('^', 'pow', [symbol, new math.ConstantNode(degree)]) : symbol;
      if (!degree || !magnitude.equals(1)) {
        var number = new math.ConstantNode(decimal ? magnitude.valueOf() : magnitude);
        term = degree ? new math.OperatorNode('*', 'multiply', [number, term], true) : number;
      }
      if (expression) expression = coefficient.s < 0n ? new math.OperatorNode('-', 'subtract', [expression, term]) :
        new math.OperatorNode('+', 'add', [expression, term]);
      else expression = coefficient.s < 0n ? new math.OperatorNode('-', 'unaryMinus', [term]) : term;
    }
    return expression || new math.ConstantNode(0);
  }

  function divisorCandidates(value) {
    var magnitude = value < 0n ? -value : value;
    if (magnitude > 100000000n) return [];
    var values = [];
    for (var i = 1n; i * i <= magnitude; i += 1n) {
      if (magnitude % i) continue;
      values.push(i);
      if (i * i !== magnitude) values.push(magnitude / i);
    }
    return values;
  }

  function extractLinearFactor(poly) {
    var numerators = divisorCandidates(poly[0]), denominators = divisorCandidates(poly.at(-1)), attempts = 0;
    for (var d of denominators) {
      for (var magnitude of numerators) {
        if (gcd(magnitude, d) !== 1n) continue;
        if (++attempts > 12000) return null;
        for (var n of [-magnitude, magnitude]) {
          // Divide by dx − n. Each quotient coefficient must be an integer.
          var quotient = Array(poly.length - 1);
          var carry = 0n;
          for (var i = poly.length - 1; i > 0; i -= 1) {
            var term = poly[i] + carry * n;
            if (term % d) break;
            carry = quotient[i - 1] = term / d;
          }
          if (quotient[0] !== undefined && poly[0] + n * carry === 0n) {
            return { factor: [-n, d], quotient: quotient };
          }
        }
      }
    }
    return null;
  }

  function polynomialForm(node, decimal, factorise) {
    var names = variables(node);
    if (names.length !== 1) return null;
    var variable = names[0], coefficients = exactPolynomial(node, variable);
    if (!coefficients) return null;
    var expanded = polynomialNode(coefficients, variable, decimal);
    if (!factorise || coefficients.length < 2) return { node: expanded, factored: false };
    var math = window.math;
    var denominator = coefficients.reduce(function (lcm, value) { return lcm / gcd(lcm, value.d) * value.d; }, 1n);
    var poly = coefficients.map(function (value) { return value.s * value.n * (denominator / value.d); });
    var common = poly.reduce(function (content, value) { return gcd(content, value < 0n ? -value : value); }, 0n);
    if (poly.at(-1) < 0n) common = -common;
    var scalar = math.fraction(common, denominator), factors = [];
    poly = poly.map(function (value) { return value / common; });
    while (poly.length > 2) {
      if (!poly[0]) {
        factors.push([0n, 1n]);
        poly = poly.slice(1);
      } else {
        var split = extractLinearFactor(poly);
        if (!split) break;
        factors.push(split.factor);
        poly = split.quotient;
      }
    }
    var factored = factors.length > 0 || !scalar.abs().equals(1);
    if (!factored) return { node: expanded, factored: false };
    factors.push(poly);
    var counted = new Map();
    factors.forEach(function (factor) {
      var key = factor.join(',');
      var item = counted.get(key);
      if (item) item.count += 1;
      else counted.set(key, { factor: factor, count: 1 });
    });
    var parts = [];
    if (!scalar.abs().equals(1)) parts.push(new math.ConstantNode(decimal ? scalar.abs().valueOf() : scalar.abs()));
    counted.forEach(function ({ factor, count }) {
      var base = polynomialNode(factor.map(function (value) { return math.fraction(value); }), variable, decimal);
      if (factor.filter(function (value) { return value !== 0n; }).length > 1) base = new math.ParenthesisNode(base);
      parts.push(count > 1 ? new math.OperatorNode('^', 'pow', [base, new math.ConstantNode(count)]) : base);
    });
    var grouped = parts.reduce(function (a, b) { return new math.OperatorNode('*', 'multiply', [a, b], true); });
    return { node: scalar.s < 0n ? new math.OperatorNode('-', 'unaryMinus', [grouped]) : grouped, factored: true };
  }

  function constant(node) {
    return variables(node).length ? null : realValue(node);
  }

  function realValue(node) {
    try {
      var result = node.compile().evaluate();
      return typeof result === 'number' && Number.isFinite(result) ? result : null;
    } catch (error) { return null; }
  }

  function trim(coefficients) {
    while (coefficients.length > 1 && coefficients.at(-1) === 0) coefficients.pop();
    return coefficients.every(Number.isFinite) ? coefficients : null;
  }

  function sum(a, b, sign) {
    return trim(Array.from({ length: Math.max(a.length, b.length) }, function (_, i) {
      return (a[i] || 0) + sign * (b[i] || 0);
    }));
  }

  function product(a, b) {
    var coefficients = Array(a.length + b.length - 1).fill(0);
    a.forEach(function (v, i) { b.forEach(function (w, j) { coefficients[i + j] += v * w; }); });
    return trim(coefficients);
  }

  function rationalPolynomial(node, variable) {
    node = unwrap(node);
    if (node.isSymbolNode && node.name === variable) return { top: [0, 1], bottom: [1] };
    var value = constant(node);
    if (value !== null) return { top: [value], bottom: [1] };
    if (!node.isOperatorNode) return null;
    var left = rationalPolynomial(node.args[0], variable), op = node.op;
    if (!left) return null;
    if (node.args.length === 1) {
      return op === '-' ? { top: left.top.map(function (n) { return -n; }), bottom: left.bottom } : op === '+' ? left : null;
    }
    if (op === '^') {
      var exponent = constant(node.args[1]);
      if (!Number.isInteger(exponent) || Math.abs(exponent) > 12) return null;
      var top = [1], bottom = [1];
      for (var i = 0; i < Math.abs(exponent); i += 1) {
        top = product(top, exponent > 0 ? left.top : left.bottom);
        bottom = product(bottom, exponent > 0 ? left.bottom : left.top);
        if (!top || !bottom || top.length > 14 || bottom.length > 14) return null;
      }
      return { top: top, bottom: bottom };
    }
    var right = rationalPolynomial(node.args[1], variable);
    if (!right) return null;
    if (op === '+' || op === '-') {
      var a = product(left.top, right.bottom), b = product(right.top, left.bottom);
      top = a && b && sum(a, b, op === '+' ? 1 : -1);
      bottom = product(left.bottom, right.bottom);
    } else if (op === '*' || op === '/') {
      var division = op === '/';
      top = product(left.top, division ? right.bottom : right.top);
      bottom = product(left.bottom, division ? right.top : right.bottom);
    }
    return top && bottom && top.length <= 14 && bottom.length <= 14 ? { top: top, bottom: bottom } : null;
  }

  function near(a, b) { return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b)); }

  function sameRoot(a, b) {
    return a === b || Number.isFinite(a) && Number.isFinite(b) &&
      Math.abs(a - b) <= 32 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b));
  }

  function polynomialValue(coefficients, x) {
    return coefficients.reduceRight(function (sum, coefficient) { return sum * x + coefficient; }, 0);
  }

  function polynomialRootBound(coefficients) {
    const degree = coefficients.length - 1, lead = Math.abs(coefficients[degree]);
    if (!degree || !lead) return 1;
    // Every root is inside this coefficient bound, including roots beyond the graph viewport.
    const logLead = Math.log(lead);
    const sizes = coefficients.slice(0, degree).filter(Number.isFinite).map(function (value, index) {
      return value ? Math.exp((Math.log(Math.abs(value)) - logLead) / (degree - index)) : 0;
    });
    return Math.max(1, 2 * Math.max(...sizes));
  }

  function polynomialRoots(coefficients, min = -Infinity, max = Infinity) {
    coefficients = coefficients.slice();
    while (coefficients.length > 1 && !coefficients.at(-1)) coefficients.pop();
    if (coefficients.length < 2 || !coefficients.every(Number.isFinite)) return [];
    if (!coefficients[0]) {
      return [...(min <= 0 && max >= 0 ? [0] : []), ...polynomialRoots(coefficients.slice(1), min, max)]
        .sort(function (a, b) { return a - b; }).filter(function (x, i, values) { return !i || !sameRoot(x, values[i - 1]); });
    }
    if (coefficients.length === 2) {
      const x = -coefficients[0] / coefficients[1];
      return Number.isFinite(x) && x >= min && x <= max ? [x] : [];
    }
    const bound = polynomialRootBound(coefficients);
    if (!Number.isFinite(bound)) return [];
    min = Math.max(min, -bound); max = Math.min(max, bound);
    if (min > max) return [];
    const derivative = coefficients.slice(1).map(function (value, i) { return value * (i + 1); });
    const cuts = [min, ...polynomialRoots(derivative, min, max), max].sort(function (a, b) { return a - b; })
      .filter(function (x, i, values) { return !i || !sameRoot(x, values[i - 1]); });
    const magnitude = Math.max(...coefficients.map(Math.abs));
    const scaled = coefficients.map(function (value) { return value / magnitude; });
    const absolute = scaled.map(Math.abs), at = x => polynomialValue(scaled, x);
    const values = cuts.map(function (x) {
      const value = at(x), error = 8 * Number.EPSILON * polynomialValue(absolute, Math.abs(x));
      return Number.isFinite(error) && Math.abs(value) <= error ? 0 : value;
    });
    const roots = [];
    cuts.forEach(function (x, index) {
      if (values[index] === 0) { roots.push(x); return; }
      if (!index || !values[index - 1] || Math.sign(values[index - 1]) === Math.sign(values[index])) return;
      let left = cuts[index - 1], right = x, fl = values[index - 1];
      for (let step = 0; step < 1100; ++step) {
        const middle = left / 2 + right / 2, value = at(middle);
        if (middle === left || middle === right) break;
        if (value === 0) { left = right = middle; break; }
        if (Math.sign(value) === Math.sign(fl)) { left = middle; fl = value; }
        else right = middle;
      }
      roots.push(left + (right - left) / 2);
    });
    return roots.filter(function (x, i) { return !i || !sameRoot(x, roots[i - 1]); });
  }

  function realRoots(left, right, variable, approximate, bounds) {
    var math = window.math;
    var lhs = left.compile(), rhs = right.compile();
    function value(code, x) {
      try {
        var result = code.evaluate({ [variable]: x });
        return typeof result === 'number' && Number.isFinite(result) ? result : NaN;
      } catch (error) { return NaN; }
    }
    function equal(x) { return near(value(lhs, x), value(rhs, x)); }
    var l = rationalPolynomial(left, variable), r = rationalPolynomial(right, variable);
    var a = l && r && product(l.top, r.bottom), b = l && r && product(r.top, l.bottom);
    var p = a && b && sum(a, b, -1), solutions;
    if (p?.length === 1) {
      var unrestricted = l.bottom.length === 1 && r.bottom.length === 1 && l.bottom[0] && r.bottom[0];
      return { message: p[0] ? 'No real solutions' : unrestricted ? 'All real values of ' + variable : 'True wherever both sides are defined' };
    }
    if (p) solutions = polynomialRoots(p);
    var numerically = !solutions;
    if (!solutions) solutions = approximate(function (x) { return value(lhs, x) - value(rhs, x); }, bounds[0], bounds[1]);
    var values = solutions.map(function (root) { return typeof root === 'number' ? root : Math.abs(root.im) < 1e-9 ? root.re : NaN; })
      .filter(function (root) { return Number.isFinite(root) && equal(root); }).sort(function (x, y) { return x - y; });
    values = values.filter(function (root, i) { return !i || !sameRoot(root, values[i - 1]); });
    if (!values.length) return { message: numerically ? 'No roots found in the search interval' : 'No real solutions', approximate: numerically };
    return { values: values, approximate: numerically };
  }

  function reciprocalQuadratic(source, variable) {
    var node = unwrap(source);
    if (!node.isOperatorNode || node.op !== '/') return null;
    var numerator = constant(node.args[0]), fraction = rationalPolynomial(node.args[1], variable);
    if (numerator === null || !fraction || fraction.top.length !== 3 || fraction.bottom.length !== 1 || !fraction.bottom[0]) return null;
    var [c, b, a] = fraction.top.map(function (coefficient) { return coefficient / fraction.bottom[0]; });
    if (!a) return null;
    var offset = b / (2 * a), squared = c / a - offset * offset;
    if (!(squared > 0)) return null;
    var spread = Math.sqrt(squared);
    return { offset: offset, spread: spread, gain: numerator / (a * spread) };
  }

  // Separate the outside function from its argument for linear rules and substitution.
  function primitiveRule(source, direction) {
    var node = unwrap(source), args = node.args || [];
    var [a, b] = args;
    function text(arg) { return '(' + arg.toString() + ')'; }
    function power(inner, exponent) {
      if (!Number.isFinite(exponent)) return null;
      var n = exponent + 1;
      return { inner: inner, formula: n === 0 ? 'log(abs' + text(inner) + ')' :
        text(inner) + '^(' + n + ')/(' + n + ')' };
    }
    if (node.isSymbolNode && !['pi', 'tau', 'e'].includes(node.name)) return power(node, direction);
    if (node.isOperatorNode && node.op === '^') {
      var exponent = constant(b);
      // Squares of trigonometric functions and their reciprocals (8.7).
      var trig = unwrap(a);
      if (exponent !== null && trig.isFunctionNode && trig.args?.length === 1 && Math.abs(exponent) === 2) {
        var v = text(trig.args[0]), squares = direction * exponent === 2 ? {
          sin: v + '/2-sin(2*' + v + ')/4', cos: v + '/2+sin(2*' + v + ')/4', tan: 'tan' + v + '-' + v,
          sec: 'tan' + v, csc: '-cot' + v, cot: '-cot' + v + '-' + v
        } : { cos: 'tan' + v, sin: '-cot' + v, tan: '-cot' + v + '-' + v };
        if (Object.hasOwn(squares, trig.fn.name)) return { inner: trig.args[0], formula: squares[trig.fn.name] };
      }
      if (exponent !== null) return power(a, direction * exponent);
      var base = constant(a);
      if (base !== null && base > 0 && base !== 1) {
        return { inner: b, formula: text(node) + '^(' + direction + ')/(' + direction + '*log' + text(a) + ')' };
      }
      return null;
    }
    if (node.isFunctionNode && args.length === 1) {
      var u = text(a), name = node.fn.name;
      if (name === 'sqrt') return power(a, direction / 2);
      if (name === 'cbrt') return power(a, direction / 3);
      var forms = direction === 1 ? {
        sin: '-cos' + u, cos: 'sin' + u, tan: '-log(abs(cos' + u + '))',
        exp: 'exp' + u, log: u + '*log' + u + '-' + u,
        sinh: 'cosh' + u, cosh: 'sinh' + u, sec: 'log(abs(sec' + u + '+tan' + u + '))',
        csc: '-log(abs(csc' + u + '+cot' + u + '))', cot: 'log(abs(sin' + u + '))'
      } : { exp: '-exp(-' + u + ')', cos: 'log(abs(sec' + u + '+tan' + u + '))', sin: '-log(abs(csc' + u + '+cot' + u + '))' };
      if (Object.hasOwn(forms, name)) return { inner: a, formula: forms[name] };
    }
    return direction === -1 ? power(node, -1) : null;
  }

  function productFactors(source, direction, factors) {
    var node = unwrap(source);
    if (node.isOperatorNode && ['*', '/'].includes(node.op)) {
      productFactors(node.args[0], direction, factors);
      productFactors(node.args[1], node.op === '/' ? -direction : direction, factors);
    } else factors.push({ node: node, direction: direction });
    return factors;
  }

  function rationalPrimitive(source, variable) {
    var fraction = rationalPolynomial(source, variable);
    if (!fraction || fraction.bottom.length > 3 || !fraction.bottom.at(-1)) return null;
    var polynomial = fraction.top.slice(), divisor = fraction.bottom, degree = divisor.length - 1;
    var leading = divisor.at(-1), terms = [];
    // Polynomial division leaves at most a linear numerator.
    for (var i = polynomial.length - 1; i >= degree; i -= 1) {
      var quotient = polynomial[i] / leading;
      if (quotient) terms.push('(' + quotient + ')*' + variable + '^' + (i - degree + 1) + '/' + (i - degree + 1));
      for (var j = 0; j < degree; j += 1) polynomial[i - degree + j] -= quotient * divisor[j];
    }
    var [c, b, a] = divisor;
    if (degree === 1 && polynomial[0]) terms.push('(' + polynomial[0] + ')/(' + b + ')*log(abs(' + b + '*' + variable + '+(' + c + ')))');
    if (degree === 2) {
      var factor = (polynomial[1] || 0) / (2 * a);
      if (factor) terms.push('(' + factor + ')*log(abs(' + a + '*' + variable + '^2+(' + b + ')*' + variable + '+(' + c + ')))');
      var remainder = polynomial[0] - b * factor;
      if (remainder) {
        var shift = b / (2 * a), squared = c / a - shift * shift;
        var inner = '(' + variable + '+(' + shift + '))';
        if (squared > 0) terms.push('(' + remainder + ')/(' + a + '*sqrt(' + squared + '))*atan(' + inner + '/sqrt(' + squared + '))');
        else if (squared === 0) terms.push('(' + -remainder + ')/(' + a + '*' + inner + ')');
        else {
          var distance = 'sqrt(' + -squared + ')';
          terms.push('(' + remainder + ')/(2*' + a + '*' + distance + ')*log(abs((' +
            inner + '-' + distance + ')/(' + inner + '+' + distance + ')))');
        }
      }
    }
    return window.math.parse(terms.join('+') || '0');
  }

  function primitive(source, variable) {
    var math = window.math;
    function text(arg) { return '(' + arg.toString() + ')'; }
    function parse(input) { return math.parse(input); }
    function simplify(source) { return simplifyExact(typeof source === 'string' ? parse(source) : source); }

    function integrate(source, depth) {
      if (depth > 16) return null;
      var node = unwrap(source), [a, b] = node.args || [];
      if (!dependsOn(node, variable)) return parse(text(node) + '*' + variable);
      if (node.isOperatorNode && ['+', '-'].includes(node.op)) {
        var left = integrate(a, depth + 1), right = b && integrate(b, depth + 1);
        if (!left || b && !right) return null;
        return parse(right ? text(left) + node.op + text(right) : node.op + text(left));
      }

      // Preserve symbolic coefficients and find u-substitution by comparing derivatives.
      var factors = productFactors(node, 1, []);
      var constants = factors.filter(function (part) { return !dependsOn(part.node, variable); });
      if (constants.length && constants.length < factors.length) {
        var body = factors.filter(function (part) { return !constants.includes(part); });
        function productText(parts) {
          return parts.map(function (part) { return part.direction === -1 ? '1/' + text(part.node) : text(part.node); }).join('*');
        }
        var integratedBody = integrate(parse(productText(body)), depth + 1);
        if (integratedBody) return parse(productText(constants) + '*' + text(integratedBody));
      }
      for (var i = 0; i < factors.length; i += 1) {
        var factor = factors[i], rule = primitiveRule(factor.node, factor.direction);
        var remaining = factors.filter(function (_, j) { return i !== j; }).map(function (part) {
          return part.direction === -1 ? '1/' + text(part.node) : text(part.node);
        }).join('*') || '1';
        var rules = [rule];
        if (factors.length > 1 && factor.direction === 1 && unwrap(factor.node).isFunctionNode) {
          rules.push({ inner: factor.node, formula: text(factor.node) + '^2/2' });
        }
        for (var candidate of rules) {
          if (!candidate || !dependsOn(candidate.inner, variable)) continue;
          try {
            var slope = simplify(math.derivative(candidate.inner, variable, { simplify: false }));
            if (constant(slope) === 0) continue;
            var ratio = simplify('(' + remaining + ')/' + text(slope));
            if (!dependsOn(ratio, variable)) return parse(text(ratio) + '*(' + candidate.formula + ')');
          } catch (error) { /* This substitution does not fit; the next rule is tried. */ }
        }
      }

      var rational = rationalPrimitive(node, variable);
      if (rational) return rational;

      // Integration by parts for a short polynomial times an exponential, trig function or log.
      if (factors.length < 2) return null;
      for (var k = 0; k < factors.length; k += 1) {
        var special = factors[k], fn = unwrap(special.node);
        if (special.direction < 0) continue;
        var name = fn.isFunctionNode ? fn.fn.name : fn.op === '^' && constant(fn.args[0]) > 0 ? 'exp' : '';
        if (!['exp', 'sin', 'cos', 'log', 'sinh', 'cosh'].includes(name)) continue;
        var inner = fn.isFunctionNode && fn.args.length === 1 ? fn.args[0] : fn.op === '^' ? fn.args[1] : null;
        if (!inner) continue;
        var derivative = math.derivative(inner, variable);
        if (dependsOn(derivative, variable) || constant(derivative) === 0) continue;
        var rest = parse(factors.filter(function (_, j) { return k !== j; }).map(function (part) {
          return part.direction === -1 ? '1/' + text(part.node) : text(part.node);
        }).join('*'));
        var polynomial = rationalPolynomial(rest, variable);
        if (!polynomial || polynomial.bottom.length !== 1 || polynomial.top.length > 7) continue;
        if (name === 'log') {
          var v = rationalPrimitive(rest, variable);
          var correction = rationalPrimitive(parse(text(v) + '*' + text(derivative) + '/' + text(inner)), variable);
          if (correction) return parse(text(v) + '*' + text(fn) + '-' + text(correction));
        } else {
          var integrated = integrate(fn, depth + 1);
          var differentiated = simplify(math.derivative(rest, variable, { simplify: false }));
          if (!integrated) continue;
          if (constant(differentiated) === 0) return parse(text(rest) + '*' + text(integrated));
          var leftover = integrate(simplify(text(differentiated) + '*' + text(integrated)), depth + 1);
          if (leftover) return parse(text(rest) + '*' + text(integrated) + '-' + text(leftover));
        }
      }
      return null;
    }
    return integrate(source, 0);
  }

  function evaluateReal(code, variable, value) {
    try {
      var result = code.evaluate(variable ? { [variable]: value } : {});
      return typeof result === 'number' ? result : NaN;
    } catch (error) {
      return NaN;
    }
  }

  function integrationBreaks(node, variable, from, to, findRoots) {
    var math = window.math, critical = new Map();
    function add(part) { critical.set(part.toString(), part); }
    node.traverse(function (part) {
      if (part.isOperatorNode && part.op === '/') add(part.args[1]);
      if (part.isOperatorNode && part.op === '^' && constant(part.args[1]) < 0) add(part.args[0]);
      if (!part.isFunctionNode) return;
      var name = part.fn.name;
      if (['log', 'ln', 'sqrt', 'log2', 'log10', 'abs'].includes(name)) add(part.args[0]);
      if (['tan', 'sec', 'cot', 'csc'].includes(name)) {
        add(math.parse((['tan', 'sec'].includes(name) ? 'cos' : 'sin') + '(' + part.args[0].toString() + ')'));
      }
    });
    var roots = [];
    critical.forEach(function (part) {
      if (!dependsOn(part, variable)) return;
      var code = part.compile();
      var at = function (value) { return evaluateReal(code, variable, value); };
      var polynomial = rationalPolynomial(part, variable);
      if (polynomial && polynomial.top.length >= 2 && polynomial.top.length <= 4) {
        try { roots.push(...math.polynomialRoot(...polynomial.top).filter(Number.isFinite)); }
        catch (error) { roots.push(...findRoots(at, from, to)); }
      } else roots.push(...findRoots(at, from, to));
    });
    var epsilon = 2e-9 * Math.max(1, Math.abs(from), Math.abs(to));
    roots = roots.filter(function (x) { return x > from + epsilon && x < to - epsilon; }).sort(function (a, b) { return a - b; });
    return roots.filter(function (x, i) { return !i || x - roots[i - 1] > epsilon; });
  }

  window.MathpadMath = { exactNumber: exactNumber, realRoots: realRoots, variableName: variableName, greekLetters: greekLetters, primitive: primitive, reciprocalQuadratic: reciprocalQuadratic,
    constant: constant, dependsOn: dependsOn, variables: variables, rationalValue: rationalValue, simplifyExact: simplifyExact,
    polynomialForm: polynomialForm, rationalPolynomial: rationalPolynomial,
    exactPolynomial: exactPolynomial, polynomialNode: polynomialNode,
    polynomialRoots: polynomialRoots, polynomialRootBound: polynomialRootBound, sameRoot: sameRoot,
    evaluateReal: evaluateReal, integrationBreaks: integrationBreaks };
})();
