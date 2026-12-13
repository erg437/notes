/* Maths actions: works out solve, differentiate, integrate (with bounds or +C), simplify and trigonometric solutions, and formats the answer as LaTeX. Uses math.js and math-actions.js; editor.js imports it. */
(function () {
  'use strict';
  var { unwrappedGraphNode, graphWave, estimateGraphArea, findRoots, estimateIntegral } = window.MathpadGraphMaths;

  function readLatexBound(source, start) {
    while (/\s/.test(source[start] || '')) start += 1;
    if (source[start] !== '{') {
      var token = /^(?:\\[a-zA-Z]+|[A-Za-z0-9])/.exec(source.slice(start));
      if (!token) throw new Error('Check the integral bounds.');
      return { value: token[0], next: start + token[0].length };
    }
    var depth = 1;
    for (var i = start + 1; i < source.length; i += 1) {
      if (source[i] === '{') depth += 1;
      if (source[i] === '}' && --depth === 0) return { value: source.slice(start + 1, i), next: i + 1 };
    }
    throw new Error('Check the brackets around the integral bounds.');
  }

  function declaredFunction(parsed) {
    if (!parsed.sides) return null;
    var left = unwrappedGraphNode(parsed.sides[0]);
    var body = unwrappedGraphNode(parsed.sides[1]);
    var names = window.MathpadMath.variables(body);
    if (left.isFunctionNode && left.args.length === 1 && /^[A-Za-z]$/.test(left.fn.name) && left.args[0].isSymbolNode) {
      if (body.filter(function (part) { return part.isFunctionNode && part.fn.name === left.fn.name; }).length) return null;
      return { body: body, variable: left.args[0].name };
    }
    if (!left.isSymbolNode || !/^[A-Za-z]$/.test(left.name) || ['x','e','i'].includes(left.name) ||
        names.includes(left.name) || !names.length && !['y'].includes(left.name)) return null;
    return { body: body, variable: names.includes('x') ? 'x' : names[0] };
  }

  function inferMathAction(parsed) {
    if (parsed.inequality || parsed.system) return 'solve';
    if (parsed.wrapper) return parsed.wrapper.fn.name === 'integral' ? 'integrate' : 'differentiate';
    var declaration = declaredFunction(parsed);
    if (declaration) return 'differentiate';
    if (parsed.sides) return parsed.sides.some(function (side) { return window.MathpadMath.variables(side).length; }) ? 'solve' : 'calculate';
    return window.MathpadMath.variables(parsed.node).length ? 'simplify' : 'calculate';
  }

  function mathAnswerNumber(value, precision) {
    return window.math.parse(window.math.format(value, { precision: precision || 12 })).toTex();
  }

  function fractionLatex(value) {
    var sign = value.s < 0n ? '-' : '';
    return sign + (value.d === 1n ? String(value.n) : '\\frac{' + value.n + '}{' + value.d + '}');
  }

  function calculateMath(parsed, opts, fields) {
    var utils = window.MathpadMath;
    if (parsed.wrapper) throw new Error('Choose the calculus operation written in the expression.');
    var nodes = parsed.sides || [parsed.node];
    var values = nodes.map(function (node) {
      if (utils.variables(node).length) throw new Error('Calculate needs numbers or constants. Use Solve for x for an equation.');
      var value = utils.evaluateReal(angleInput(node, fields).compile());
      if (!Number.isFinite(value)) throw new Error('The expression has no finite real value.');
      return value;
    });
    var exact = nodes.map(function (node) {
      try { return utils.rationalValue(angleInput(node, fields)); } catch (error) { return null; }
    });
    if (parsed.sides) {
      var equal = exact.every(Boolean) ? exact[0].equals(exact[1]) : Math.abs(values[0] - values[1]) <= 1e-12 * Math.max(1, ...values.map(Math.abs));
      return { latex: nodes[0].toTex(opts) + (equal ? '=' : '\\ne ') + nodes[1].toTex(opts),
        info: equal ? 'Both sides have the same value.' : 'The two sides have different values.' };
    }
    var input = actionTex(nodes[0], opts);
    if (fields.format?.value !== 'decimal') {
      var answer = exact[0] ? fractionLatex(exact[0]) : actionTex(utils.simplifyExact(angleInput(nodes[0], fields)), opts);
      // Irrational answers such as \sqrt{2}, \ln 5 or e^2 also show their decimal value (8.7).
      var decimal = mathAnswerNumber(values[0], 10);
      if (!exact[0] && Number.isInteger(values[0]) && Math.abs(values[0]) < 1e15) answer = decimal;
      var approx = !exact[0] && answer !== decimal && !/^-?\d+(?:\.\d+)?$/.test(answer) ? '\\approx ' + decimal : '';
      return { latex: (input === answer ? answer : input + '=' + answer) + approx };
    }
    return { latex: input + '\\approx ' + mathAnswerNumber(values[0]), info: 'Decimal result' };
  }

  function definiteMathIntegral(node, variable, bounds, integral) {
    var utils = window.MathpadMath, math = window.math;
    if (bounds[0].value === bounds[1].value && !Number.isFinite(bounds[0].value)) throw new Error('Use two distinct bounds at infinity.');
    var reverse = bounds[0].value > bounds[1].value;
    var [lower, upper] = reverse ? bounds.slice().reverse() : bounds;
    var from = lower.value, to = upper.value, sign = reverse ? -1 : 1;
    var code = node.compile();
    var xForm = variable === 'x' ? node : node.transform(function (part) {
      return part.isSymbolNode && part.name === variable ? new math.SymbolNode('x') : part;
    });
    var wave = graphWave(xForm, {});
    var fn = function (value) {
      if (value === 0 && wave?.kind === 'sinc') return wave.amplitude * wave.frequency;
      return utils.evaluateReal(code, variable, value);
    };
    var quadratic = utils.reciprocalQuadratic(node, variable);
    if (quadratic) {
      var { gain, offset, spread } = quadratic;
      var value = sign * gain * (Math.atan((to + offset) / spread) - Math.atan((from + offset) / spread));
      var simpleAngles = [from, to].every(function (n) { return !Number.isFinite(n) || [0, 1, -1].includes((n + offset) / spread); });
      return { value: value, known: simpleAngles };
    }
    if (!Number.isFinite(from) || !Number.isFinite(to)) {
      var area = estimateGraphArea(fn, [from, to], wave);
      if (area.divergent) throw new Error('The improper integral diverges.');
      if (!Number.isFinite(area.signed)) throw new Error('Could not confirm convergence at infinity.');
      return { value: sign * area.signed, known: area.exactSigned };
    }
    if (from === to) return { value: 0, rational: math.fraction(0) };
    var cuts = [from, ...utils.integrationBreaks(node, variable, from, to, findRoots), to];
    if (cuts.length > 48) throw new Error('Try a smaller interval with fewer discontinuities.');
    var total = 0;
    for (var i = 1; i < cuts.length; i += 1) {
      var piece = estimateIntegral(fn, cuts[i - 1], cuts[i]);
      if (!Number.isFinite(piece)) throw new Error('Could not compute a finite real integral. Check for a break or asymptote inside the bounds.');
      total += piece;
    }

    if (integral) {
      function endpoint(entry) {
        return integral.transform(function (part, path, parent) {
          return part.isSymbolNode && part.name === variable && !(parent?.isFunctionNode && path === 'fn') ?
            new math.ParenthesisNode(entry.node.clone()) : part;
        });
      }
      try {
        var a = endpoint(bounds[0]), b = endpoint(bounds[1]);
        var difference = new math.OperatorNode('-', 'subtract', [b, a]);
        var rational = utils.rationalValue(difference);
        var exact = rational ? rational.valueOf() : utils.evaluateReal(difference.compile());
        if (Number.isFinite(exact) && Math.abs(exact - sign * total) <= 2e-7 * Math.max(1, Math.abs(total))) {
          return { value: exact, rational: rational, exact: utils.simplifyExact(difference) };
        }
      } catch (error) { /* No exact value; the decimal result is used. */ }
    }
    return { value: sign * total };
  }

  function actionTex(node, options) {
    var math = window.math;
    function positive(part) {
      if (part.isParenthesisNode) {
        const result = positive(part.content);
        return result.negative ? result : { node: part, negative: false };
      }
      if (part.isOperatorNode && part.op === '-' && part.args.length === 1) return { node: part.args[0], negative: true };
      if (part.isConstantNode && (typeof part.value === 'number' && part.value < 0 || math.isFraction(part.value) && part.value.s < 0n)) {
        return { node: new math.ConstantNode(math.isFraction(part.value) ? part.value.abs() : -part.value), negative: true };
      }
      return { node: part, negative: false };
    }
    function signs(part) {
      part = part.map(signs);
      if (!part.isOperatorNode) return part;
      const terms = part.args.map(positive);
      if (part.op === '+' || part.op === '-' && terms.length > 1) {
        return terms.slice(1).reduce(function (left, term, i) {
          const subtract = term.negative !== (part.op === '-' && i === 0);
          return new math.OperatorNode(subtract ? '-' : '+', subtract ? 'subtract' : 'add', [left, term.node]);
        }, terms[0].negative ? new math.OperatorNode('-', 'unaryMinus', [terms[0].node]) : terms[0].node);
      }
      if (part.op === '-' && terms.length === 1) return terms[0].negative ? terms[0].node : part;
      if (part.op !== '*' && part.op !== '/') return part;
      const negative = terms.filter(term => term.negative).length % 2;
      const args = terms.map(term => term.node).filter(function (arg) {
        return part.op !== '*' || !arg.isConstantNode || !(arg.value === 1 || math.isFraction(arg.value) && arg.value.equals(1));
      });
      const absolute = args.length === 1 ? args[0] : args.length ? new math.OperatorNode(part.op, part.fn, args, part.implicit) : new math.ConstantNode(1);
      return negative ? new math.OperatorNode('-', 'unaryMinus', [absolute]) : absolute;
    }
    // Tidy the tree first: flatten nested products, write constant fractions over the whole denominator and show
    // decimal powers such as 1.5 as fractions (8.7).
    function tidy(part) {
      part = part.map(tidy);
      if (part.isOperatorNode && part.op === '*' && part.args.length > 1) {
        var flat = [];
        part.args.forEach(function (factor) {
          var inner = factor.isParenthesisNode ? factor.content : factor;
          if (inner.isOperatorNode && inner.op === '*' && inner.args.length > 1) flat.push.apply(flat, inner.args); else flat.push(factor);
        });
        if (flat.length !== part.args.length) return new math.OperatorNode('*', 'multiply', flat, part.implicit);
      }
      if (part.isOperatorNode && part.op === '/' && part.args.length === 2) {
        var top = part.args[0];
        while (top.isParenthesisNode) top = top.content;
        if (top.isOperatorNode && top.op === '/' && top.args.every(function (arg) { return arg.isConstantNode; })) {
          return new math.OperatorNode('/', 'divide', [top.args[0],
            new math.OperatorNode('*', 'multiply', [top.args[1], part.args[1]], true)]);
        }
        if (top.isConstantNode && math.isFraction(top.value) && top.value.d !== 1n) {
          var below = new math.OperatorNode('*', 'multiply', [new math.ConstantNode(math.fraction(top.value.d)), part.args[1]], true);
          var above = new math.ConstantNode(math.fraction(top.value.s * top.value.n));
          return new math.OperatorNode('/', 'divide', [above, below]);
        }
      }
      if (part.isOperatorNode && part.op === '^') {
        var base = part.args[0];
        while (base.isParenthesisNode) base = base.content;
        if (base.isOperatorNode && base.op === '/' && base.args[0].isConstantNode && Number(base.args[0].value) === 1) {
          return new math.OperatorNode('/', 'divide', [base.args[0], new math.OperatorNode('^', 'pow', [base.args[1], part.args[1]])]);
        }
      }
      if (part.isOperatorNode && part.op === '^' && part.args[1].isConstantNode && typeof part.args[1].value === 'number' &&
          !Number.isInteger(part.args[1].value)) {
        try {
          var power = math.fraction(part.args[1].value);
          if (power.d <= 12n && Math.abs(Number(power) - part.args[1].value) < 1e-12) {
            return new math.OperatorNode('^', 'pow', [part.args[0], new math.ConstantNode(power)]);
          }
        } catch (error) { /* Leave the decimal power. */ }
      }
      return part;
    }
    var implicit = signs(tidy(node)).transform(function (part) {
      if (!part.isOperatorNode || part.op !== '*') return part;
      var numeric = [], symbolic = [];
      part.args.forEach(function (factor) {
        (window.MathpadMath.variables(factor).length ? symbolic : numeric).push(factor);
      });
      if (!symbolic.length) {
        return part.implicit ? new math.OperatorNode(part.op, part.fn, part.args, false, part.isPercentage) : part;
      }
      return new math.OperatorNode(part.op, part.fn, numeric.concat(symbolic), true, part.isPercentage);
    });
    return implicit.toTex(Object.assign({}, options, { implicit: 'hide' })).replace(/\\cdot(?=[A-Za-z])/g, '\\cdot ')
      .replace(/(\d+(?:\.\d+)?)\\cdot\s*\\frac\{\\pi\}\{180\}|\\left\((\d+(?:\.\d+)?)\\cdot\s*\\frac\{\\pi\}\{180\}\\right\)/g,
        function (_, a, b) { return (a || b) + '^{\\circ}'; })
      .replace(/(?<![A-Za-z}_^])\{\s*e\s*\}(?=\^)/g, 'e').replace(/~(?!\d)/g, '');
  }

  function trigSolutions(sides, fields, options) {
    var math = window.math, utils = window.MathpadMath;
    for (var i = 0; i < 2; i += 1) {
      var trig = sides[i], target = sides[1 - i];
      while (trig.isParenthesisNode) trig = trig.content;
      var name = trig.fn?.name;
      if (!['sin', 'cos', 'tan'].includes(name) || trig.args.length !== 1 ||
          trig.args[0].name !== 'x' || utils.variables(target).includes('x')) continue;
      var symbolic = utils.variables(target).length > 0;
      var value = symbolic ? NaN : target.evaluate();
      if (!symbolic && (typeof value !== 'number' || !Number.isFinite(value) ||
          name !== 'tan' && Math.abs(value) > 1)) return { latex: '\\text{No real solutions}' };
      var degrees = fields.angle?.value === 'deg';
      var period = degrees ? '180^{\\circ}' : '\\pi';
      var factor = degrees ? 180 / Math.PI : 1;
      var inverse = { sin: 'asin', cos: 'acos', tan: 'atan' }[name];
      var principal = Math[inverse](value) * factor;
      function angleTex(angle) {
        var exact = !degrees && fields.format?.value !== 'decimal' && utils.exactNumber(angle);
        return (exact?.latex || mathAnswerNumber(angle)) + (degrees ? '^{\\circ}' : '');
      }
      var base = '\\arc' + name + '\\left(' + actionTex(target, options) + '\\right)';
      if (degrees) base = '\\frac{180^{\\circ}}{\\pi}' + base;
      if (!symbolic && fields.format?.value !== 'decimal' && (principal === 0 ||
          (degrees ? Math.abs(principal - Math.round(principal)) < 1e-10 : utils.exactNumber(principal)))) base = angleTex(principal);
      var family = name === 'sin' ? '(-1)^k\\left(' + base + '\\right)+k' + period :
        name === 'cos' ? '2k' + period + '\\pm ' + base : base + '+k' + period;
      var examples = [], count = Number(fields.samples?.value || 4);
      if (!symbolic) {
        var halfTurn = Math.PI * factor;
        var offsets = name === 'sin' ? [principal, halfTurn - principal] :
          name === 'cos' ? [principal, -principal] : [principal];
        var cycle = (name === 'tan' ? 1 : 2) * halfTurn;
        var starts = offsets.map(function (offset) { return ((offset % cycle) + cycle) % cycle; });
        for (var k = 0; examples.length < count; k += 1) {
          starts.slice().sort(function (a, b) { return a - b; }).forEach(function (offset) {
            var sample = offset + k * cycle;
            if (examples.length < count && Math.abs(sample - (examples.at(-1) ?? -1)) > 1e-8) examples.push(sample);
          });
        }
      }
      return { latex: 'x=' + family + ',\\quad k\\in\\mathbb{Z}' +
        (symbolic && name !== 'tan' ? ',\\quad \\left|' + actionTex(target, options) + '\\right|\\le 1' : ''),
        samples: examples.map(angleTex), info: examples.length ? 'First nonnegative solutions' : '' };
    }
  }

  function angleInput(node, fields) {
    if (fields.angle?.value !== 'deg') return node;
    var math = window.math;
    return node.transform(function (part) {
      if (!['sin', 'cos', 'tan', 'sec', 'csc', 'cot'].includes(part.fn?.name)) return part;
      var argument = angleInput(part.args[0], fields);
      // An angle written with a degree sign is already converted.
      if (/pi\s*\/\s*180/.test(argument.toString())) return new math.FunctionNode(part.fn, [argument]);
      return new math.FunctionNode(part.fn, [math.parse('(' + argument.toString() + ')*pi/180')]);
    });
  }

  function simplifyMath(parsed, opts, fields) {
    if (parsed.wrapper) throw new Error('Choose Differentiate or Integrate for that input.');
    var utils = window.MathpadMath;
    var decimal = fields.format?.value === 'decimal';
    var factorise = fields.factorise?.checked;
    var polynomial = false, factored = false;
    function format(node) {
      if (!utils.variables(node).length && !Number.isFinite(utils.evaluateReal(node.compile()))) {
        throw new Error('This expression has no finite real value.');
      }
      var form = utils.polynomialForm(node, decimal, factorise);
      polynomial ||= Boolean(form && utils.variables(node).length && !(node.isSymbolNode));
      factored ||= Boolean(form?.factored);
      return actionTex(form?.node || simplifyMathNode(node, decimal), opts);
    }
    var sides = parsed.sides || [parsed.node];
    var notes = [], solver = window.MathpadSolve;
    // Cancel a common polynomial factor first, noting the values it excluded (8.7).
    if (solver && !decimal) sides = sides.map(function (side) {
      try {
        var cancelled = solver.cancelFraction(side);
        if (cancelled) {
          notes.push('Cancelled the common factor ' + solver.plain(cancelled.factor.toTex()) + (cancelled.restrictions.length ? ', so ' + cancelled.restrictions.map(function (root) {
            return cancelled.variable + ' \u2260 ' + solver.plain(root); }).join(', ') : '') + '.');
          return cancelled.node;
        }
        var identity = solver.trigIdentities(side);
        if (identity && identity !== side) { notes.push('Used a trigonometric identity.'); return identity; }
      } catch (error) { /* Fall back to the general simplifier. */ }
      return side;
    });
    var latex = sides.map(format).join('=');
    var info = factorise && !factored ? (polynomial ? 'No rational factors found by this tool.' :
      'Factorise works with polynomials in one variable with rational coefficients.') : '';
    return { latex: latex, info: [notes.join(' '), info].filter(Boolean).join(' ') };
  }

  function simplifyMathNode(node, decimal) {
    return decimal ? window.math.simplify(node, {}, { exactFractions: false }) : window.MathpadMath.simplifyExact(node);
  }

  function isolatedExactRoots(sides, fields, options) {
    if (fields.format?.value === 'decimal') return null;
    var math = window.math, utils = window.MathpadMath;
    for (var i = 0; i < 2; i += 1) {
      var unknown = unwrappedGraphNode(sides[i]), target = angleInput(sides[1 - i], fields);
      if (utils.variables(target).length) continue;
      var linear = unknown.isSymbolNode && unknown.name === 'x';
      var squared = unknown.op === '^' && unwrappedGraphNode(unknown.args[0]).name === 'x' &&
        unwrappedGraphNode(unknown.args[1]).value === 2;
      if (!linear && !squared) continue;
      var value = utils.evaluateReal(target.compile());
      if (!Number.isFinite(value) || squared && value < 0) return { latex: '\\text{No real solutions}' };
      if (linear) return { latex: 'x=' + actionTex(utils.simplifyExact(target), options) };
      if (!value) return { latex: 'x=0' };
      var root = utils.simplifyExact(new math.FunctionNode(new math.SymbolNode('sqrt'), [target]));
      var tex = actionTex(root, options);
      return { latex: 'x=-' + tex + ',\\;x=' + tex };
    }
    return null;
  }

  window.MathpadCalculate = { readLatexBound: readLatexBound, declaredFunction: declaredFunction, inferMathAction: inferMathAction, mathAnswerNumber: mathAnswerNumber, fractionLatex: fractionLatex, calculateMath: calculateMath, definiteMathIntegral: definiteMathIntegral, actionTex: actionTex, trigSolutions: trigSolutions, angleInput: angleInput, simplifyMath: simplifyMath, simplifyMathNode: simplifyMathNode, isolatedExactRoots: isolatedExactRoots };
})();
