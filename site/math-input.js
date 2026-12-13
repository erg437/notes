/* Parse typed maths, LaTeX and graph expressions without depending on editor state. */
(function () {
  'use strict';
  const { readLatexBound, declaredFunction } = window.MathpadCalculate;
  const { graphConstant, unwrappedGraphNode } = window.MathpadGraphMaths;

  var graphFunctions = ['sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'asin', 'acos', 'atan', 'asec', 'acsc', 'acot',
    'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh', 'abs', 'sqrt', 'cbrt', 'exp', 'log', 'log2', 'log10',
    'floor', 'ceil', 'round', 'sign', 'min', 'max', 'factorial', 'nthRoot'];
  var graphSymbols = ['x', 'a', 'b', 'c', 'pi', 'e', 'tau'];
  var functionNames = graphFunctions.concat('ln').sort(function (a, b) { return b.length - a.length; }).join('|');
  var bareArgument = '(?:(?:\\d+(?:\\.\\d*)?|\\.\\d+)\\s*)?(?:pi|tau|[xyabce])|\\d+(?:\\.\\d+)?';
  var shorthandFunction = new RegExp(
    '(?<![A-Za-z_])([abcxy]*?)(' + functionNames + ')' +
    '(?:\\s*(' + bareArgument + ')(?![\\w.])|(?=\\s*\\())', 'gi'
  );

  function expandMathShorthand(source, graph) {
    return source.replace(shorthandFunction, function (whole, prefix, name, argument) {
      var actualName = name.toLowerCase() === 'nthroot' ? 'nthRoot' : name.toLowerCase();
      if (argument && ['min', 'max', 'nthRoot'].includes(actualName)) return whole;
      return (prefix ? prefix.split('').join('*') + '*' : '') + actualName + (argument ? '(' + argument.trim() + ')' : '');
    }).replace(/(?<![A-Za-z_])([abcxy]{2,})(?![\w])/g, function (product) {
      return product.split('').join('*');
    }).replace(graph ? /\b(x|y|a|b|c|pi|tau|e)(?=\s*\()/g : /\b(x|y)(?=\s*\()/g, '$1*');
  }

  function validateGraphNode(node, allowY) {
    if (!node) return false;
    function valid(child) { return validateGraphNode(child, allowY); }
    if (node.isConstantNode) return typeof node.value === 'number' && Number.isFinite(node.value);
    if (node.isSymbolNode) return graphSymbols.includes(node.name) || allowY && node.name === 'y';
    if (node.isParenthesisNode) return valid(node.content);
    if (node.isOperatorNode) return ['+', '-', '*', '/', '^', '%', '!'].includes(node.op) && node.args.every(valid);
    return node.isFunctionNode && node.fn?.isSymbolNode && graphFunctions.includes(node.fn.name) && node.args.every(valid);
  }

  function compileGraphExpression(expression, allowRelation) {
    if (!window.math) throw new Error('Graph tools could not load. Check your connection and try again.');
    var source = String(expression || '').trim();
    if (!source || source.length > 320 || /[\r\n]/.test(source)) throw new Error('Enter one expression up to 320 characters.');
    var sides = source.split(/(?<![<>=!])={1,2}(?!=)/);
    if (sides.length > 2) throw new Error('Use one equals sign per graph.');

    function compile(source, allowY) {
      var clean = expandMathShorthand(normaliseEquation(source.trim()), true).replace(/\bln\s*\(/g, 'log(');
      if (!clean) throw new Error('Fill in both sides of the equation.');
      var node;
      try { node = window.math.parse(clean); }
      catch (error) { throw new Error('Check the brackets and operators in the expression.'); }
      if (!validateGraphNode(node, allowY)) {
        throw new Error(allowY ? 'Use x, y, a, b, c, numbers and standard maths functions.' :
          'Use x, a, b, c, numbers and standard maths functions.');
      }
      return { expression: clean, node: node, code: node.compile() };
    }

    if (sides.length === 1) return compile(sides[0], false);
    var left = sides[0].trim(), right = sides[1].trim();
    if (/^(?:[A-Z]|[dfghsuvzw]|[A-Za-z]\s*\(\s*(?:[A-Za-z]|theta)\s*\))$/.test(left)) {
      try {
        var declaration=declaredFunction(parseMathAction(source));
        if (declaration) {
          var variable=declaration.variable || 'x';
          var body=declaration.body.transform(function(part) {
            return part.isSymbolNode && part.name===variable ? new window.math.SymbolNode('x') : part;
          });
          return compile(body.toString(),false);
        }
      }catch (error) { /* Not a function definition; compiled as a plain expression below. */ }
    }
    if (/^[a-z]\s*\(\s*x\s*\)$/i.test(left) && !/^[xyabce]\b/i.test(left)) return compile(right, false);
    if (left === 'y' || right === 'y') {
      try { return compile(left === 'y' ? right : left, false); }
      catch (error) { if (!allowRelation) throw error; }
    }
    if (!allowRelation) throw new Error('Enter a function of x.');
    var lhs = compile(left, true), rhs = compile(right, true);
    var hasCoordinate = false;
    [lhs, rhs].forEach(function (side) {
      side.node.traverse(function (node) { if (node.isSymbolNode && ['x', 'y'].includes(node.name)) hasCoordinate = true; });
    });
    if (!hasCoordinate) throw new Error('Include x or y in the relation.');
    return { expression: lhs.expression + ' = ' + rhs.expression, relation: [lhs, rhs] };
  }

  var plainSymbols = { pi: '\\pi', tau: '\\tau', theta: '\\theta', Infinity: '\\infty' };
  var superscripts = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };
  var equationOperators = new Set(['+', '-', '*', '/', '^', '!', '%', '==', '!=', '<', '>', '<=', '>=', '|', '&']);
  var customEquationFunctions = new Set([
    'ln', 'log2', 'log10', 'asin', 'acos', 'atan', 'cbrt', 'floor', 'ceil',
    'integral', 'derivative', 'lim', 'limit', 'sum'
  ]);

  function normaliseEquation(line) {
    var symbols = { 'π': ' pi ', 'τ': ' tau ', 'θ': ' theta ', '∞': ' Infinity ' };
    return line
      .replace(/[\u{1D400}-\u{1D7FF}\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A]/gu, function (glyph) { return glyph.normalize('NFKC'); })
      .replace(/\u2062/g, '*').replace(/\u2061/g, '')
      .replace(/[−–﹣－]/g, '-')
      .replace(/[×·⋅]/g, '*')
      .replace(/÷/g, '/')
      .replace(/[α-ωϑϕ∞]/g, function (symbol) { return symbols[symbol] || (window.MathpadMath.greekLetters[symbol] ? ' ' + window.MathpadMath.greekLetters[symbol] + ' ' : symbol); })
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, function (power) {
        return '^(' + Array.from(power, function (character) { return superscripts[character]; }).join('') + ')';
      })
      .replace(/√(?=\s*\()/g, 'sqrt')
      .replace(/√\s*([\d.]+|[A-Za-z])/g, 'sqrt($1)')
      .replace(/\|([^|]+)\|/g, 'abs($1)')
      .replace(/([A-Za-z][A-Za-z0-9]*)(['′’]{1,2}|″)(?=\s*\()/g, function (_, name, primes) {
        return 'mathpad_prime' + (primes === '″' ? 2 : primes.length) + '_' + name;
      })
      .replace(/(^|[,=(])\s*±/g, '$1 0±')
      .replace(/(?<![<>=!])=(?!=)/g, '==')
      .replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=')
      .replace(/±/g, '|').replace(/≈/g, '&');
  }

  function validEquationNode(node) {
    if (node.isConstantNode) return typeof node.value === 'number' && !Number.isNaN(node.value);
    if (node.isSymbolNode) return /^[\p{L}][\p{L}\p{N}_]*$/u.test(node.name);
    if (node.isParenthesisNode) return validEquationNode(node.content);
    if (node.isOperatorNode) return equationOperators.has(node.op) && node.args.every(validEquationNode);
    if (node.isRelationalNode) return node.params.every(validEquationNode);
    if (node.isFunctionNode) return node.fn.isSymbolNode && validEquationNode(node.fn) &&
      node.args.length > 0 && node.args.every(validEquationNode);
    return false;
  }

  function formatEquationNode(node, options) {
    if (node.isConstantNode && node.value === Infinity) return '\\infty';
    if (node.isSymbolNode) {
      if (Object.hasOwn(plainSymbols, node.name)) return plainSymbols[node.name];
      if (/^[A-Za-z]$/.test(node.name)) return node.name;
      var subscript = /^([A-Za-z])_([A-Za-z0-9]+)$/.exec(node.name);
      if (subscript) return subscript[1] + '_{' + subscript[2] + '}';
      return;
    }
    if (node.isOperatorNode && (node.op === '|' || node.op === '&')) {
      var left = node.args[0], right = node.args[1];
      var isUnarySign = node.op === '|' && left.isConstantNode && left.value === 0;
      return (isUnarySign ? '' : left.toTex(options)) + (node.op === '|' ? ' \\pm ' : ' \\approx ') + right.toTex(options);
    }
    if (!node.isFunctionNode) return;
    var name = node.fn.name;
    var prime = /^mathpad_prime([12])_([A-Za-z][A-Za-z0-9]*)$/.exec(name);
    var singleLetter = /^[A-Za-z]_?$/.test(name);
    if (!prime && !singleLetter && !customEquationFunctions.has(name) && name !== 'log') return;
    var args = node.args.map(function (argument) { return argument.toTex(options); });
    var call = '\\left(' + args.join(', ') + '\\right)';
    if (prime) return prime[2] + "'".repeat(Number(prime[1])) + call;
    if (name === 'ln' || name === 'log' && args.length === 1) return '\\ln' + call;
    if (name === 'log2' || name === 'log10') return '\\log_{' + name.slice(3) + '}' + call;
    if (Object.hasOwn({ asin: 1, acos: 1, atan: 1 }, name)) return '\\' + name.slice(1) + '^{-1}' + call;
    if (name === 'cbrt' && args.length === 1) return '\\sqrt[3]{' + args[0] + '}';
    if (name === 'floor' && args.length === 1) return '\\left\\lfloor ' + args[0] + ' \\right\\rfloor';
    if (name === 'ceil' && args.length === 1) return '\\left\\lceil ' + args[0] + ' \\right\\rceil';
    if (name === 'integral') {
      if (args.length !== 2 && args.length !== 4) throw new Error('Use integral(expression, variable) or add lower and upper bounds.');
      var bounds = args.length === 4 ? '\\nolimits_{' + args[2] + '}^{' + args[3] + '}' : '';
      return '\\int' + bounds + ' \\left(' + args[0] + '\\right)\\,\\mathrm{d}' + args[1];
    }
    if (name === 'derivative') {
      if (args.length !== 2) throw new Error('Use derivative(expression, variable).');
      return '\\frac{\\mathrm{d}}{\\mathrm{d}' + args[1] + '}\\left(' + args[0] + '\\right)';
    }
    if (name === 'lim' || name === 'limit') {
      if (args.length !== 3) throw new Error('Use lim(expression, variable, value).');
      return '\\lim_{' + args[1] + '\\to ' + args[2] + '} \\left(' + args[0] + '\\right)';
    }
    if (name === 'sum' && args.length === 4) {
      return '\\sum_{' + args[1] + '=' + args[2] + '}^{' + args[3] + '} \\left(' + args[0] + '\\right)';
    }
    if (/^[A-Za-z]_$/.test(name) && args.length === 1) return name[0] + '_{' + args[0] + '}';
    if (/^[A-Za-z]$/.test(name)) return name + call;
  }

  function plainEquationToLatex(source) {
    if (!window.math) throw new Error('Maths input could not load. Refresh and try again.');
    var equations = source.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean).map(function (line) {
      var node;
      try { node = window.math.parse(expandMathShorthand(normaliseEquation(line), false)); }
      catch (error) { throw new Error(/\\[a-zA-Z]+/.test(line) ? 'This looks like LaTeX. Change the format from Maths input to LaTeX.' : 'Check the brackets or operators. For example, try y = sin(x).'); }
      if (!validEquationNode(node)) throw new Error('Use maths notation such as x^2, sqrt(x) or y = 2x + 1.');
      return node.toTex({ handler: formatEquationNode, parenthesis: 'auto' });
    });
    return equations.length > 1 ? '\\begin{gathered}' + equations.join(' \\\\ ') + '\\end{gathered}' : (equations[0] || '');
  }

  function graphInputFromLatex(latex) {
    var expression = latex
      .replace(/\\(?:left|right)\b/g, '')
      .replace(/\\(?:operatorname|mathrm|mathit|mathbf|mathsf)\s*\{([a-z]+)\}/gi, '$1')
      .replace(/\\(?:[,;! ]|qquad\b|quad\b)/g, ' ')
      .replace(/~/g, ' ')
      .replace(/\\(?:cdot|times)\b/g, '*')
      .replace(/\\div\b/g, '/')
      .replace(/\\(?:leq?|leqslant)\b/g, '<=').replace(/\\(?:geq?|geqslant)\b/g, '>=').replace(/\\lt\b/g, '<').replace(/\\gt\b/g, '>')
      .replace(/\\(pi|tau|theta)\b/g, ' $1 ')
      .replace(/\\([a-z]+)\b/g,function(command,name){
        return name.length>1 && window.MathpadMath.variableName(name) ? ' '+name+' ' : command;
      })
      .replace(/\\infty\b/g, '∞')
      .replace(/\\(sin|cos|tan)\s*\^\{\s*-1\s*\}(?=\s*\()/g, 'a$1')
      .replace(/\\log\s*_\{(2|10)\}(?=\s*\()/g, 'log$1')
      .replace(/\\(sin|cos|tan|sec|csc|cot|sinh|cosh|tanh|arcsin|arccos|arctan|exp|ln|log|min|max)\b/g, '$1 ')
      .replace(/\barc(sin|cos|tan)\b/g, 'a$1');
    // Convert the innermost fraction, radical, or power first so nesting keeps its meaning.
    while (expression.includes('{')) {
      var converted = expression
        .replace(/\\(?:frac|dfrac|tfrac)\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))')
        .replace(/\\(?:binom|dbinom|tbinom)\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, 'combinations($1,$2)')
        .replace(/\\sqrt\[(\d+)\]\s*\{([^{}]*)\}/g, 'nthRoot($2,$1)')
        .replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)')
        .replace(/\^\s*\{([^{}]*)\}/g, '^($1)')
        .replace(new RegExp('(' + functionNames + ')\\s*\\{([^{}]*)\\}', 'gi'), '$1($2)')
        .replace(/\{([^{}]*)\}(?=\s*\^)/g, '($1)');
      if (converted === expression) break;
      expression = converted;
    }
    return expression;
  }

  function integralGraphOptions(expression, lower, upper) {
    function boundValue(bound) {
      var node = window.math.parse(expandMathShorthand(normaliseEquation(bound), true));
      var simple = unwrappedGraphNode(node);
      function isInfinity(part) {
        part = unwrappedGraphNode(part);
        return part.isConstantNode && part.value === Infinity || part.isSymbolNode && part.name === 'Infinity';
      }
      if (isInfinity(simple)) return Infinity;
      if (simple.isOperatorNode && simple.args.length === 1 && ['+', '-'].includes(simple.op) && isInfinity(simple.args[0])) {
        return simple.op === '-' ? -Infinity : Infinity;
      }
      if (!validateGraphNode(node)) throw new Error('Use numbers or constants for the bounds.');
      var result = graphConstant(node, {});
      if (!Number.isFinite(result)) throw new Error('Use fixed values for the bounds.');
      return result;
    }
    var from = boundValue(lower), to = boundValue(upper);
    if (from === Infinity || to === -Infinity) throw new Error('Use −∞ for the lower bound and +∞ for the upper bound.');
    return {
      expression: compileGraphExpression(expression, false).expression,
      area: true, areaFrom: Number.isFinite(from) ? from : -2, areaTo: Number.isFinite(to) ? to : 2,
      areaLeftInfinite: from === -Infinity, areaRightInfinite: to === Infinity
    };
  }

  function equationGraphOptions(equation) {
    if (!window.math) throw new Error('Graph tools could not load.');
    var source = equation.expression?.trim();
    if (source && /^integral\s*\(/i.test(source)) {
      var integral = unwrappedGraphNode(window.math.parse(expandMathShorthand(normaliseEquation(source), false)));
      if (integral.isFunctionNode && integral.fn.name === 'integral' && integral.args.length === 4 &&
          integral.args[1].isSymbolNode && integral.args[1].name === 'x') {
        return integralGraphOptions(integral.args[0].toString(), integral.args[2].toString(), integral.args[3].toString());
      }
      throw new Error('Use a definite integral with respect to x.');
    }
    var latex = equation.latex || '';
    var integralHead = /^\s*\\int(?![A-Za-z])\s*(?:\\(?:nolimits|displaylimits|limits)\s*)?/.exec(latex);
    if (!source && integralHead) {
      var next = integralHead[0].length, bounds = {};
      for (var i = 0; i < 2; i += 1) {
        while (/\s/.test(latex[next] || '')) next += 1;
        var position = latex[next];
        if (!['_', '^'].includes(position) || Object.hasOwn(bounds, position)) throw new Error('Include both integral bounds.');
        var bound = readLatexBound(latex, next + 1);
        bounds[position] = graphInputFromLatex(bound.value.replace(/\\infty\b/g, '∞'));
        next = bound.next;
      }
      var body = latex.slice(next).replace(/\\(?:[,;! ]|qquad\b|quad\b)/g, ' ').trim();
      var differential = /(?:\\(?:mathrm|text)\s*\{\s*d\s*\}|d)\s*x\s*$/.exec(body);
      if (!differential) throw new Error('End the integral with dx.');
      return integralGraphOptions(graphInputFromLatex(body.slice(0, differential.index)), bounds._, bounds['^']);
    }
    return { expression: compileGraphExpression(source || graphInputFromLatex(latex), true).expression };
  }

  function mathsActionSource(source) {
    var latex = source.trim().replace(/^\$\$?\s*|\s*\$\$?$/g, '').replace(/^\\[[(]|\\[)\]]$/g, '')
      .replace(/\\(?:mathrm|text)\s*\{\s*d\s*\}/g, 'd').replace(/^∫/, '\\int ');
    var derivative = /^(?:\\(?:d|t)?frac\s*\{\s*d\s*\}\s*\{\s*d\s*(\\?[A-Za-z]+|[α-ωϑϕ])\s*\}|d\s*\/\s*d\s*(\\[A-Za-z]+|[α-ωϑϕ]|[A-Za-z]))\s*(?=\S)/.exec(latex);
    if (derivative && window.MathpadMath.variableName(derivative[1] || derivative[2])) {
      return 'derivative(' + graphInputFromLatex(latex.slice(derivative[0].length)) + ',' + window.MathpadMath.variableName(derivative[1] || derivative[2]) + ')';
    }
    var head = /^\\int(?![A-Za-z])\s*(?:\\(?:nolimits|displaylimits|limits)\s*)?/.exec(latex);
    if (!head) return graphInputFromLatex(latex);
    var i = head[0].length, bounds = {};
    while (/\s/.test(latex[i] || '')) i += 1;
    while (['_', '^'].includes(latex[i])) {
      var sign = latex[i], bound = readLatexBound(latex, i + 1);
      if (Object.hasOwn(bounds, sign)) throw new Error('Use one lower and one upper bound.');
      bounds[sign] = graphInputFromLatex(bound.value);
      i = bound.next;
      while (/\s/.test(latex[i] || '')) i += 1;
    }
    var body = latex.slice(i).replace(/\\(?:[,;! ]|\qquad\b|quad\b)/g, ' ').trim();
    var differential = /d\s*(\\?[A-Za-z]+|[α-ωϑϕ])\s*$/.exec(body);
    if(differential) differential[1]=window.MathpadMath.variableName(differential[1]);
    if (!differential || !differential[1]) throw new Error('End the integral with a differential, such as dx.');
    if (Object.keys(bounds).length === 1) throw new Error('Include both integral bounds.');
    var args = [graphInputFromLatex(body.slice(0, differential.index)), differential[1]];
    if (bounds._ !== undefined) args.push(bounds._, bounds['^']);
    return 'integral(' + args.join(', ') + ')';
  }

  var actionShorthand = new RegExp(
    '(?<![\\w])([abcxy]*)(' + functionNames + ')\\s*(\\^\\s*(?:\\([+\\-]?\\d+\\)|[+\\-]?\\d+))?\\s*' +
    '((?:\\d+(?:\\.\\d*)?\\s*)?(?:theta|pi|tau|[a-z])|\\d+(?:\\.\\d+)?)(?![\\w.]|\\s*\\()', 'g'
  );

  // Several equations separated by commas, semicolons, new lines, "and" or a LaTeX cases block (8.7).
  function splitSystem(source) {
    var text = source.replace(/\\begin\{(?:cases|aligned|gathered|array)\}(?:\{[^}]*\})?|\\end\{(?:cases|aligned|gathered|array)\}/g, function (block) {
      return block.startsWith('\\begin') ? ';' : '';
    });
    if (/\\begin|\\end/.test(source)) text = text.replace(/&/g, '');
    var parts = [], depth = 0, current = '';
    for (var i = 0; i < text.length; i += 1) {
      var character = text[i];
      if ('([{'.includes(character)) depth += 1;
      if (')]}'.includes(character)) depth -= 1;
      var escaped = text[i - 1] === '\\';
      var lineBreak = character === '\\' && text[i + 1] === '\\' && !escaped;
      if (!depth && (lineBreak || !escaped && (character === ',' || character === ';' || character === '\n'))) {
        parts.push(current); current = '';
        if (lineBreak) i += 1;
        continue;
      }
      current += character;
    }
    parts.push(current);
    return parts.flatMap(function (part) { return part.split(/\s+and\s+/i); }).map(function (part) { return part.trim(); }).filter(Boolean);
  }

  var actionFunctions = ['combinations', 'permutations', 'gcd', 'lcm', 'mod'];
  var inequalityOps = { '<': '<', '>': '>', '<=': '<=', '>=': '>=', smaller: '<', larger: '>', smallerEq: '<=', largerEq: '>=' };

  function parseMathAction(source) {
    if (!window.math) throw new Error('Maths tools could not load. Refresh and try again.');
    if (!source.trim() || source.length > 1200) throw new Error('Enter one equation or expression.');
    var parts = splitSystem(source.trim());
    if (parts.length > 1 && parts.every(function (part) { return /(?<![<>!=])=(?!=)/.test(part); })) {
      if (parts.length > 4) throw new Error('Solve up to four equations at a time.');
      var system = parts.map(function (part) {
        var parsed = parseMathAction(part);
        if (!parsed.sides) throw new Error('Write each part as an equation, such as 2x + y = 5.');
        return parsed;
      });
      return { node: system[0].node, wrapper: null, sides: null, system: system };
    }
    // Degrees written as 30°, 30^\circ or 30 deg (8.7).
    source = source.replace(/\^\s*\{\s*\\circ\s*\}|\^\s*\\circ|\\degree\b/g, '°');
    var clean = normaliseEquation(mathsActionSource(source.trim().replace(/(?<![<>=!])=\s*$/, '')))
      .replace(/\s*(?:°|\bdeg\b)/g, '*(pi/180)')
      .replace(/\bn\s*C\s*r\s*\(/g, 'combinations(').replace(/\bn\s*P\s*r\s*\(/g, 'permutations(')
      .replace(/(\d+)\s*([CP])\s*(\d+)/g, function (_, n, kind, k) { return (kind === 'C' ? 'combinations(' : 'permutations(') + n + ',' + k + ')'; })
      .replace(/\b(?:inf|infinity)\b/gi, 'Infinity')
      .replace(actionShorthand, function (_, prefix, name, exponent, argument) {
        return (prefix ? prefix.split('').join('*') + '*' : '') + name + '(' + argument + ')' + (exponent || '');
      });
    clean = expandMathShorthand(clean, false).replace(/\bln\s*\(/g, 'log(')
      .replace(/\b(?:ln|log)\s+(abs\([^()]+\))/g, 'log($1)');
    var node;
    try { node = unwrappedGraphNode(window.math.parse(clean)); }
    catch (error) { throw new Error('Check the brackets and operators. For example, try (3+5)/2 or sin(x).'); }
    var wrapper = node.isFunctionNode && ['integral', 'derivative'].includes(node.fn.name) ? node : null;
    var relation = node.isOperatorNode && node.op === '==' || node.isRelationalNode && node.conditionals?.length === 1 &&
      node.conditionals[0] === 'equal';
    var sides = relation ? (node.args || node.params) : null;
    // x² − 4 > 0, 2x + 1 ≤ 7 and chains such as 1 < 2x + 1 < 5 (8.7).
    var inequality = null;
    if (node.isOperatorNode && inequalityOps[node.op] && node.args.length === 2) inequality = [{ op: inequalityOps[node.op], sides: node.args }];
    if (node.isRelationalNode && node.conditionals.every(function (name) { return inequalityOps[name]; })) {
      inequality = node.conditionals.map(function (name, i) { return { op: inequalityOps[name], sides: [node.params[i], node.params[i + 1]] }; });
    }
    var remaining = 260;
    function valid(part) {
      if (--remaining < 0) return false;
      if (part.isConstantNode) return typeof part.value === 'number' && !Number.isNaN(part.value);
      if (part.isSymbolNode) return !!window.MathpadMath.variableName(part.name) || ['pi','e','tau','Infinity'].includes(part.name);
      if (part.isParenthesisNode) return valid(part.content);
      if (part.isOperatorNode) return ['+', '-', '*', '/', '^', '!'].includes(part.op) && part.args.every(valid);
      if (!part.isFunctionNode || !part.fn?.isSymbolNode) return false;
      var name = part.fn.name, count = part.args.length;
      var multi = ['min', 'max', 'log', 'nthRoot', 'round'].concat(actionFunctions).includes(name);
      return (graphFunctions.includes(name) || actionFunctions.includes(name) || /^[A-Za-z]$/.test(name)) &&
        count >= 1 && count <= (multi ? (name === 'min' || name === 'max' ? 12 : 2) : 1) && part.args.every(valid);
    }
    if (wrapper) {
      var expected = wrapper.fn.name === 'integral' ? [2, 4] : [2];
      if (!expected.includes(wrapper.args.length) || !wrapper.args[1].isSymbolNode || !window.MathpadMath.variableName(wrapper.args[1].name)) {
        throw new Error('Use ' + wrapper.fn.name + '(expression, variable), with two optional bounds for integrals.');
      }
    }
    var checked = wrapper?.args || sides || (inequality ? inequality.flatMap(function (part) { return part.sides; }) : [node]);
    if (!checked.every(valid)) throw new Error('Use a single expression with numbers, variables and standard maths functions.');
    return { node: node, wrapper: wrapper, sides: sides, inequality: inequality };
  }

  function mathsActionBound(text) {
    var parsed = parseMathAction(text);
    if (parsed.wrapper || parsed.sides || window.MathpadMath.variables(parsed.node).length) throw new Error('Use a number, constant or infinity for each bound.');
    var value = window.MathpadMath.evaluateReal(parsed.node.compile());
    if (Number.isNaN(value)) throw new Error('Use a real value for each bound.');
    return { node: parsed.node, value: value };
  }

  window.NotesMathInput = { compileGraphExpression, equationGraphOptions, graphInputFromLatex, parseMathAction, mathsActionBound, formatEquationNode, plainEquationToLatex, validateGraphNode };
})();
