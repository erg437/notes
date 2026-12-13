import { pass, fail, openApp, openFirst, canvasBox, current, newNotebook, tool, stroke, circle } from './lib.mjs';
const area = 'Maths upgrade: exact solving, inequalities, systems, multi-curve graphs (8.7)';
const editor = async (page, base) => { await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {}); return canvasBox(page); };
const tex = s => s.replace(/\\left|\\right|\\,|\\;|[{}\s]/g, '');
// Runs several inputs through one open maths dialog and returns the LaTeX answer and feedback of each.
async function answers(page, cases) {
  await page.evaluate(() => document.getElementById('openMathActions').click()); await page.waitForSelector('#studyDialog[open]');
  await page.waitForFunction(() => window.math && window.MathpadSolve, null, { timeout: 15000 });
  const out = [];
  for (const [action, expr] of cases) {
    await page.locator('#studyBody textarea').first().fill(expr);
    await page.locator(`[data-math-action="${action}"]`).click(); await page.waitForTimeout(300);
    out.push(await page.evaluate(() => ({ latex: document.querySelector('.math-action-result')?.dataset.latex || '',
      info: [...document.querySelectorAll('#studyBody .study-feedback')].map(e => e.textContent).join(' ') })));
  }
  await page.keyboard.press('Escape'); return out;
}
export default [
{ id: 'MU1', area, name: 'Equations give exact surd, logarithm and trigonometric-family answers', run: async (page, { base }) => {
  await editor(page, base);
  const [quad, exp, log, trig, deg] = await answers(page, [['solve', 'x^2+2x-1=0'], ['solve', 'e^x=5'], ['solve', 'ln(x)=2'], ['solve', 'sin(2x)=0.5'], ['solve', 'sin(x°)=0.5']]);
  const ok = tex(quad.latex).includes('-1-\\sqrt2') && tex(quad.latex).includes('-1+\\sqrt2') && /\\ln/.test(exp.latex) && /e\}?\^\{?2/.test(log.latex) &&
    tex(trig.latex).includes('\\frac\\pi12') && /k\\in\\mathbb/.test(trig.latex) && !/,.*,.*,.*,.*,/.test(trig.latex.replace(/\\quad.*/, '')) && tex(deg.latex).includes('30^\\circ');
  return ok ? pass('−1 ± √2, ln 5, e², π/12 + kπ families, 30° + 360°k') : fail(JSON.stringify({ quad, exp, log, trig, deg }));
}},
{ id: 'MU2', area, name: 'Inequalities, including chains, fractions and one turn of a periodic one', run: async (page, { base }) => {
  await editor(page, base);
  const [square, chain, fraction, sine, tangent] = await answers(page, [['solve', 'x^2-4>0'], ['solve', '1<2x+1<=5'], ['solve', '(x-1)/(x+2)>=0'], ['solve', 'sin(x)>0.5'], ['solve', 'tan(x)>1']]);
  const ok = tex(square.latex) === 'x<-2,\\textorx>2' && tex(chain.latex) === '0<x\\le2' && tex(fraction.latex) === 'x<-2,\\textorx\\ge1' &&
    tex(sine.latex) === '\\frac\\pi6<x<\\frac5\\pi6' && /repeats/.test(sine.info) && tex(tangent.latex).includes('\\frac\\pi4<x<\\frac\\pi2');
  return ok ? pass('x < −2 or x > 2; 0 < x ≤ 2; x < −2 or x ≥ 1; π/6 < x < 5π/6 per turn; tan breaks at π/2') : fail(JSON.stringify({ square, chain, fraction, sine, tangent }));
}},
{ id: 'MU3', area, name: 'Simultaneous equations: linear, three unknowns, non-linear, none and infinitely many', run: async (page, { base }) => {
  await editor(page, base);
  const [two, three, circleLine, none, many, cases] = await answers(page, [['solve', '2x+y=5, x-y=1'], ['solve', 'x+2y+z=4; 2x-y+z=3; x+y-z=0'],
    ['solve', 'x^2+y^2=25, y=x+1'], ['solve', 'x+y=2, x+y=3'], ['solve', 'x+y=2, 2x+2y=4'], ['solve', '\\begin{cases} x+y=3 \\\\ x-y=1 \\end{cases}']]);
  const ok = tex(two.latex) === 'x=2,y=1' && tex(three.latex) === 'x=1,y=\\frac23,z=\\frac53' && tex(circleLine.latex).includes('x=-4,y=-3') &&
    tex(circleLine.latex).includes('x=3,y=4') && /No solutions/.test(none.latex) && /Infinitely many/.test(many.latex) && tex(cases.latex) === 'x=2,y=1';
  return ok ? pass('elimination, substitution, contradiction, dependence and a LaTeX cases block') : fail(JSON.stringify({ two, three, circleLine, none, many, cases }));
}},
{ id: 'MU4', area, name: 'Simplify cancels common factors and applies identities; Calculate gives decimals and combinations', run: async (page, { base }) => {
  await editor(page, base);
  const [cancel, nested, identity, choose, degrees, root, integer] = await answers(page, [['simplify', '(x^2-1)/(x-1)'], ['simplify', '(2x)/(4x^2)'],
    ['simplify', 'sin(x)^2+cos(x)^2'], ['calculate', 'nCr(5,2)'], ['calculate', 'sin(30°)'], ['calculate', 'sqrt(50)'], ['calculate', '5C2']]);
  const ok = tex(cancel.latex) === 'x+1' && /x ≠ 1/.test(cancel.info) && tex(nested.latex) === '\\frac12x' && tex(identity.latex) === '1' &&
    tex(choose.latex).endsWith('=10') && tex(degrees.latex).endsWith('=\\frac12') && /30\^\{?\\circ/.test(degrees.latex) &&
    /\\approx 7\.07/.test(root.latex) && tex(integer.latex).endsWith('=10');
  return ok ? pass('x + 1 with x ≠ 1; 1/(2x); 1; C(5,2) = 10; sin 30° = 1/2; √50 ≈ 7.07') : fail(JSON.stringify({ cancel, nested, identity, choose, degrees, root, integer }));
}},
{ id: 'MU5', area, name: 'Derivatives and antiderivatives are shown in their tidiest form; trigonometric squares integrate', run: async (page, { base }) => {
  await editor(page, base);
  const [quotient, product, sine, secant, cosine, power] = await answers(page, [['differentiate', '(x+1)/(x-1)'], ['differentiate', 'x^2 sin(x)'],
    ['integrate', 'sin(x)^2'], ['integrate', 'sec(x)^2'], ['integrate', 'cos(3x)^2'], ['integrate', 'sqrt(x)']]);
  const ok = tex(quotient.latex) === '-\\frac2(x-1)^2' && !/~|\\cdot/.test(product.latex) && tex(sine.latex) === '\\fracx2-\\frac\\sin(2x)4+C' &&
    tex(secant.latex) === '\\tan(x)+C' && tex(cosine.latex) === '\\fracx2+\\frac\\sin(6x)12+C' && /\\frac\{3\}\{2\}/.test(power.latex);
  return ok ? pass('−2/(x−1)², x/2 − sin 2x/4, tan x, x/2 + sin 6x/12, fractional powers') : fail(JSON.stringify({ quotient, product, sine, secant, cosine, power }));
}},
{ id: 'MU6', area, name: 'Several curves on one graph, with their intersections marked and framed', run: async (page, { base }) => {
  const c = await editor(page, base);
  await page.evaluate(() => document.getElementById('openGraph').click()); await page.waitForSelector('#graphDialog[open]');
  await page.locator('#graphExpression').fill('x^2; 2x+1'); await page.waitForTimeout(500);
  const preview = await page.evaluate(() => ({ curves: document.querySelectorAll('#graphPreview path[fill="none"]').length,
    markers: document.querySelectorAll('#graphPreview .graph-marker').length, summary: document.getElementById('graphResult').textContent,
    formula: document.getElementById('graphFormulaPreview').textContent }));
  await page.locator('#insertGraph').click(); await page.waitForTimeout(300); await page.mouse.click(c.x + 380, c.y + 400); await page.waitForTimeout(200);
  await page.keyboard.press('Enter').catch(() => {});
  const drawing = await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() =>
    done(document.getAnimations().filter(a => a.effect?.target?.closest?.('[data-object-id] svg')).length)))));
  const saved = await current(page, n => n.objects.some(o => o.type === 'graph'));
  const placed = saved.objects.find(o => o.type === 'graph');
  const ok = preview.curves >= 2 && /Intersections: \(−0\.4142, 0\.1716\), \(2\.414, 5\.828\)/.test(preview.summary) && /g\(x\)/.test(preview.formula) &&
    placed?.spec.expression === 'x^2' && placed?.spec.also?.[0] === '2x+1';
  return ok ? pass(`two curves; both intersections listed; saved as a comparison; ${drawing} draw-in animations on placing`) : fail(JSON.stringify({ preview, spec: placed?.spec, drawing }));
}},
{ id: 'MU7', area, name: 'A pressed maths action reveals its answer with motion; typing does not', run: async (page, { base }) => {
  await editor(page, base);
  await page.evaluate(() => document.getElementById('openMathActions').click()); await page.waitForSelector('#studyDialog[open]');
  await page.waitForFunction(() => window.math, null, { timeout: 15000 });
  const count = () => page.evaluate(() => document.getAnimations().filter(a => a.effect?.target?.classList?.contains('math-action-result')).length);
  await page.locator('#studyBody textarea').first().fill('x^2-5x+6=0'); await page.waitForTimeout(400);
  const typing = await count();
  await page.locator('[data-math-action="solve"]').click(); await page.waitForTimeout(40);
  const pressed = await count();
  return typing === 0 && pressed > 0 ? pass('answer rises in after pressing Solve, not while typing') : fail(JSON.stringify({ typing, pressed }));
}},
{ id: 'MU8', area, name: 'Colour drop: the dock stays open, success shows only the ripple, an open area shows the hint', run: async (page, { base, w }) => {
  await openApp(page, base); await newNotebook(page, 'Colour drop', { layout: 'canvas' }); await page.locator('#dismissPageIntro').click().catch(() => {});
  // The colour swatches sit in the dock of a side toolbar at every screen size.
  await page.locator('#toolbarPosition').evaluate(e => { e.value = 'right'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await tool(page, 'pen'); await page.keyboard.press('Escape');
  const box = await canvasBox(page), cx = box.x + 200, cy = box.y + 300; await stroke(page, circle(cx, cy, 50));
  if (await page.locator('#activeToolDock').isHidden()) await tool(page, 'pen'); await page.waitForTimeout(400);
  const drag = async (to) => {
    const r = await page.locator('#inkMenu .color-swatch:not([data-highlight-color])').nth(2).boundingBox();
    if (!r) return { dock: false, toast: 'swatch hidden: ' + await page.evaluate(() => JSON.stringify({ dock: document.getElementById('activeToolDock').hidden, tool: document.querySelector('#floatingTools [aria-pressed=true]')?.dataset.slot })) };
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x - 20, r.y + 20, { steps: 3 });
    await page.mouse.move(...to, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(350);
    return page.evaluate(() => ({ dock: !document.getElementById('activeToolDock').hidden, toast: document.getElementById('toast').classList.contains('visible') ? document.getElementById('toast').textContent : '' }));
  };
  const inside = await drag([cx, cy]);
  await page.waitForTimeout(2600);
  const open = await drag([box.x + 120, box.y + Math.min(box.h, 760) - 120]);
  const filled = (await current(page, n => n.objects.some(o => o.shape === 'region'))).objects.some(o => o.shape === 'region');
  const ok = filled && inside.dock && !inside.toast && open.dock && /closed outline/.test(open.toast);
  return ok ? pass('filled with the dock still open and no toast; open-area drop explains why') : fail(JSON.stringify({ filled, inside, open }));
}},
];
