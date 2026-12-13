'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
global.window = { MathpadStrokeGeometry: {} };
require('../../site/graph-inspect.js');
require('../../site/ink-reading.js');
require('../../site/notebook.js');
const { samples, rowsFor, describe } = require('../../site/sign-test.js');
const { tangentAt } = window.MathpadGraphInspection;
const { cleanRecognisedMath, corrections } = window.MathpadInkReading;
const { pageMatches, invalidate, searchTerms, matchesSearch } = globalThis.MathpadNotebook;
const axes = { xMin:-5, xMax:5, yMin:-8, yMax:8 };
const cubic = { fn:x=>x**3, derivative:x=>3*x*x, secondDerivative:x=>6*x };

test('Stationary inflection has a change in concavity and the same slope sign on either side', () => {
  const data = samples(cubic, axes, 0, .1, tangentAt);
  assert.deepEqual(rowsFor(data)[2], ['f′(x)', '0.03', '0', '0.03']);
  assert.deepEqual(rowsFor(data)[3], ['f″(x)', '−0.6', '0', '0.6']);
  assert.match(describe(data), /\+ → \+.*− → \+/);
});

test('A stationary point with no change of concavity does not look like an inflection', () => {
  const data = samples({fn:x=>x**4, derivative:x=>4*x**3, secondDerivative:x=>12*x*x}, axes, 0, .1, tangentAt);
  assert.match(describe(data), /− → \+.*\+ → \+/);
});

test('Unavailable derivatives at corners, holes and domain edges stay blank', () => {
  for (const fn of [Math.abs, Math.sqrt, x=>1/x]) {
    const centre = samples({fn}, axes, 0, .01, tangentAt)[1];
    assert.equal(centre.first, null);
    assert.equal(centre.second, null);
  }
  assert.equal(samples({fn:Math.sqrt}, axes, 0, .01, tangentAt)[0].y, null);
});

test('Sign tests reject invalid or indistinguishable coordinates', () => {
  for (const h of [0,-1,Infinity,NaN,1e-18]) assert.equal(samples(cubic, axes, 1, h, tangentAt), null);
});

test('Recogniser normalises common handwritten notation, preserving existing LaTeX', () => {
  assert.equal(cleanRecognisedMath('\\arcsin(x)+\\sinh(x)'), '\\arcsin(x)+\\sinh(x)');
  assert.equal(cleanRecognisedMath('x⁻¹−π×y²'), 'x^{-1}-\\pi \\cdot y^{2}');
  assert.equal(cleanRecognisedMath('c0s(x)+t4n(x)'), '\\cos (x)+\\tan (x)');
  assert.equal(cleanRecognisedMath('\\cos(x)+\\tan(y)'), '\\cos(x)+\\tan(y)');
});

test('Quick corrections target one symbol without corrupting command names or multi-digit numbers', () => {
  const opts = corrections('1+1+19+2.7+\\left(\\theta\\right)');
  assert.deepEqual(opts.map(o=>o.token), ['1','1','\\theta']);
  assert.equal(opts[1].value, '1+7+19+2.7+\\left(\\theta\\right)');
  assert.equal(corrections('1n(x)')[0].value, '\\ln (x)');
});

test('Search keeps all words on one page and supports bookmarks, PDF text, tables and graphs', () => {
  const n = {pageHeight:3300, pdfText:['Algebra', 'The PRODUCT rule', ''], pageOptions:{1:{title:'Calculus',bookmarked:true}},
    objects:[{type:'table',y:2220,rows:[['Voltage','current']]},{type:'graph',y:2200,spec:{expression:'3x^2'}}]};
  assert.deepEqual(pageMatches(n, 'Rule calculus').map(r=>r.index), [1]);
  assert.deepEqual(pageMatches(n, 'Algebra calculus'), []);
  assert.deepEqual(pageMatches(n, 'voltage 3x').map(r=>r.index), [2]);
  assert.deepEqual(pageMatches(n,'#3').map(r=>r.index),[2]);
  assert.deepEqual(pageMatches(n,'#4'),[]);
  assert.equal(matchesSearch(n,searchTerms('Calculus')),true);
  n.pageOptions[1].title='Differentiation';
  invalidate(n);
  assert.deepEqual(pageMatches(n,'calculus'),[]);
  assert.deepEqual(pageMatches(n,'differentiation').map(r=>r.index),[1]);
});
