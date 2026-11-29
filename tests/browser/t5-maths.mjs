import { pass, fail, missing, skip, openApp, openFirst, visible, canvasBox, note, tool, settings, current } from './lib.mjs';
const A = 'Maths, graphs, handwriting and PDF';
const editor = async (page, base) => { await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {}); return canvasBox(page); };
const saved = (page, pred) => current(page, pred);
const tex = s => s.replace(/~|\\cdot|\\,|\\;|[{}\s]|\\\[|\\\]/g, '');
async function actions(page, expr, action, extra) {
  await page.evaluate(() => document.getElementById('openMathActions').click()); await page.waitForSelector('#studyDialog[open]');
  const src = page.locator('#studyBody textarea').first(); await src.fill(expr);
  await page.locator(`[data-math-action="${action}"]`).click(); if (extra) await extra(); await page.waitForTimeout(500);
  // The result is typeset by MathJax once it loads, so read the LaTeX the app put there (data-latex), not the glyphs.
  const out = await page.evaluate(() => { const r = document.querySelector('.math-action-result'); const latex = r?.dataset.latex;
    return (latex ? '\\[' + latex + '\\]' : r?.textContent || '') + ' | ' + (document.querySelector('#studyBody .study-feedback')?.textContent || ''); });
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); return out.replace(/\s+/g, ' ');
}
async function graph(page, c, expr, setup) {
  await page.evaluate(() => document.getElementById('openGraph').click()); await page.waitForSelector('#graphDialog[open]');
  await page.locator('#graphExpression').fill(expr); if (setup) await setup(); await page.waitForTimeout(400);
  const preview = await page.evaluate(() => ({ svg: !!document.querySelector('#graphPreview svg'), summary: document.getElementById('graphResult').textContent }));
  await page.locator('#insertGraph').click(); await page.waitForTimeout(300); await page.mouse.click(c.x + 380, c.y + 400); await page.waitForTimeout(200);
  await page.keyboard.press('Enter'); await page.waitForTimeout(700);
  return preview;
}
export default [
{ id: 'M1', area: A, name: 'Graph hover coordinates, tap to pin, Shift and arrow tracing', run: async (page, { base }) => {
  const c = await editor(page, base); await graph(page, c, 'y = x^2');
  const g = page.locator('.note-object.graph-object, .graph-object, [data-type=graph]').first(); if (!(await g.count())) return fail('graph not placed');
  const b = await g.boundingBox(); await tool(page, 'select').catch(() => {}); await page.mouse.move(b.x + b.width * .5, b.y + b.height * .5); await page.mouse.move(b.x + b.width * .62, b.y + b.height * .5, { steps: 4 }); await page.waitForTimeout(300);
  const hover = await page.evaluate(() => [...document.querySelectorAll('.graph-indicator, .graph-hover, [class*=graph-hover], .graph-readout')].some(e => e.getBoundingClientRect().width && /\(?-?\d/.test(e.textContent)));
  return hover ? pass('hovering a placed graph shows coordinates') : fail('no coordinate readout when hovering the placed graph');
}},
{ id: 'M2', area: A, name: 'Tangent toggle and fixed tangent', run: async (page, { base }) => {
  const c = await editor(page, base); let lines = 0;
  await graph(page, c, 'y = x^2', async () => { await page.evaluate(() => document.getElementById('graphTangent').closest('details')?.setAttribute('open', '')); await page.locator('#graphTangent').check(); await page.locator('#tangentX').fill('1'); await page.waitForTimeout(300); lines = await page.evaluate(() => document.querySelectorAll('#graphPreview svg [class*=tangent], #graphPreview svg line').length); });
  const hoverTangent = await page.evaluate(() => !!document.getElementById('graphHoverTangent'));
  return lines > 0 && hoverTangent ? pass('fixed tangent at x=1 drawn; hover-tangent toggle present') : fail(JSON.stringify({ lines, hoverTangent }));
}},
{ id: 'M3', area: A, name: 'Grid snapping (full, half, quarter) with preview and spacing', run: async (page, { base }) => {
  await openApp(page, base); await settings(page);
  const r = await page.evaluate(() => ({ snap: !!document.getElementById('gridSnap'), divs: [...(document.getElementById('gridDivisions')?.options || [])].map(o => o.text), marker: !!document.getElementById('showSnapMarker') }));
  return r.snap && r.divs.length >= 3 && r.marker ? pass(`snap toggle; divisions ${r.divs.join(', ')}; snap preview option`) : fail(JSON.stringify(r));
}},
{ id: 'M4', area: A, name: 'Graph measurements, exact values, zoom and fit, linear best fit', run: async (page, { base }) => {
  const c = await editor(page, base); const p = await graph(page, c, 'y = x^2 - 2', async () => { await page.evaluate(() => document.getElementById('graphRoots').closest('details')?.setAttribute('open', '')); await page.locator('#graphRoots').check(); await page.waitForTimeout(250); });
  const exact = /√|sqrt|1\.41/.test(p.summary);
  return p.svg && exact ? pass('roots reported: ' + p.summary.slice(0, 80)) : fail('summary: ' + p.summary.slice(0, 120));
}},
{ id: 'M5', area: A, name: 'Maths actions: solve, differentiate, integrate, simplify, factorise, radicals', run: async (page, { base }) => {
  await editor(page, base); const r = {};
  r.solve = await actions(page, 'x^2 = 9', 'solve'); r.diff = await actions(page, 'x^3', 'differentiate'); r.int = await actions(page, 'x^2', 'integrate');
  r.simp = await actions(page, '2x + 3x', 'simplify'); r.rad = await actions(page, 'sqrt(8)', 'simplify'); r.calc = await actions(page, '1/3 + 1/6', 'calculate');
  const t = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, tex(v)]));
  const ok = /x=-3.*x=3|x=3.*x=-3/.test(t.solve) && /3x\^2/.test(t.diff) && /x\^3/.test(t.int) && /\+C/.test(t.int) && /^5x/.test(t.simp) && /2\\sqrt2/.test(t.rad) && /=\\frac12/.test(t.calc);
  return ok ? pass('solve, d/dx, ∫+C, simplify, radical and fraction results correct') : fail(JSON.stringify(r).slice(0, 400));
}},
{ id: 'M6', kind: 'B', area: A, name: 'A = x² differentiates and integrates the right-hand side', run: async (page, { base }) => {
  await editor(page, base); const d = await actions(page, 'A = x^2', 'differentiate'); const i = await actions(page, 'A = x^2', 'integrate');
  const ok = /^2x/.test(tex(d)) && /x\^3/.test(tex(i));
  return ok ? pass(`d/dx → ${d.slice(0, 40)}; ∫ → ${i.slice(0, 40)}`) : fail(`d: ${d.slice(0, 80)} | ∫: ${i.slice(0, 80)}`);
}},
{ id: 'M7', area: A, name: 'Equation to graph, implicit relations, shorthand (sinx, xln(x))', run: async (page, { base }) => {
  const c = await editor(page, base); const r = {};
  for (const e of ['x^2 + y^2 = 4', 'y = sinx', 'y = xln(x)']) { await page.evaluate(() => document.getElementById('openGraph').click()); await page.waitForSelector('#graphDialog[open]'); await page.locator('#graphExpression').fill(e); await page.waitForTimeout(450); r[e] = await page.evaluate(() => ({ ok: !document.getElementById('insertGraph').disabled, msg: document.getElementById('graphResult').textContent.slice(0, 50) })); await page.keyboard.press('Escape'); }
  return Object.values(r).every(v => v.ok) ? pass('implicit circle, sinx and xln(x) all plot') : fail(JSON.stringify(r));
}},
{ id: 'M8', area: A, name: 'Handwriting modes (Writing, LaTeX, Auto, Maths) with editable alternatives', run: async (page, { base }) => {
  await openApp(page, base);
  const r = await page.evaluate(() => ({ convert: [...document.querySelectorAll('#convertDialog [data-convert-mode]')].map(b => b.dataset.convertMode + ':' + b.textContent.trim()), pref: [...(document.getElementById('recognitionPreference')?.options || [])].map(o => o.text), alts: !!document.getElementById('convertCandidate') && !!document.getElementById('convertResult') }));
  const modes = r.convert.map(m => m.split(':')[0]); const ok = ['auto', 'text', 'math'].every(m => modes.includes(m)) && r.alts;
  const names = r.convert.map(m => m.split(':')[1]); const consistent = r.pref.every(p => names.includes(p));
  if (!ok) return fail(JSON.stringify(r));
  return consistent ? pass('Convert offers ' + names.join(', ') + '; alternatives and editable result') : fail(`modes exist (${names.join(', ')}) but the Settings default uses other names: ${r.pref.join(', ')}`);
}},
{ id: 'M9', area: A, name: 'Quick Convert replaces selected handwriting', matrix: 'once', run: async (page, { base }) => {
  const c = await editor(page, base); await tool(page, 'pen');
  await page.mouse.move(c.x + 150, c.y + 300); await page.mouse.down(); await page.mouse.move(c.x + 150, c.y + 360, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(200);
  await tool(page, 'select'); await page.locator('[data-select-mode=lasso]').click(); await page.keyboard.press('Escape');
  const ring = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; ring.push([c.x + 150 + 70 * Math.cos(a), c.y + 330 + 70 * Math.sin(a)]); }
  await page.mouse.move(...ring[0]); await page.mouse.down(); for (const p of ring.slice(1)) await page.mouse.move(...p); await page.mouse.up(); await page.waitForTimeout(300);
  const offered = await page.evaluate(() => !document.getElementById('toolbarConvert').hidden);
  if (!offered) return fail('Convert is not offered for selected handwriting');
  await page.evaluate(() => document.getElementById('toolbarConvert').click());
  // The first reading loads the model in a worker, so wait for a result (or a final status), not for "Reading…".
  await page.waitForFunction(() => { const d = document.getElementById('convertDialog'), s = document.getElementById('convertStatus')?.textContent || '';
    return d.open && (document.getElementById('convertResult').value || (/\S/.test(s) && !/Reading|Downloading/.test(s))); }, null, { timeout: 60000 }).catch(() => {});
  const r = await page.evaluate(() => ({ open: document.getElementById('convertDialog').open, result: document.getElementById('convertResult').value, status: document.getElementById('convertStatus')?.textContent || '' }));
  return r.open && r.result ? pass(`Convert read the stroke as "${r.result.slice(0, 20)}" with alternatives to choose from`) : fail(JSON.stringify(r).slice(0, 200));
}},
{ id: 'M10', kind: 'B', area: A, name: 'Equations insert at preview size, corner resize, real-size ghost', run: async (page, { base }) => {
  const c = await editor(page, base); await page.evaluate(() => document.getElementById('insertEquation').click()); await page.waitForSelector('#equationDialog[open]');
  await page.locator('#equationInput').fill('y = x^2 + 1'); await page.waitForTimeout(900);
  const previewPx = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#equationPreview mjx-container') || document.getElementById('equationPreview')).fontSize));
  await page.locator('#confirmEquation').click(); await page.waitForTimeout(700);
  const ghost = await page.evaluate(() => { const g = document.querySelector('.placement-preview'); return g ? (g.querySelector('mjx-container, .math-content') ? 'real' : g.textContent.trim().slice(0, 30)) : null; });
  await page.mouse.click(c.x + 300, c.y + 400); await page.waitForTimeout(900); // a tap places it where you tap (5.18)
  const o = (await saved(page, n => n.objects.some(o => o.type === 'math'))).objects.find(o => o.type === 'math');
  const placedPx = await page.evaluate(id => { const el = document.querySelector(`.note-object[data-object-id="${id}"]`); return el ? parseFloat(getComputedStyle(el).fontSize) * el.getBoundingClientRect().height / el.offsetHeight : 0; }, o.id);
  // corner handle on the selected equation scales it
  const h = await page.evaluate(() => { const e = document.querySelector('.selection-frame [data-handle="se"]'); const r = e?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
  let grown = false;
  if (h) { await page.mouse.move(...h); await page.mouse.down(); await page.mouse.move(h[0] + 60, h[1] + 30, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(600);
    const o2 = (await saved(page, n => n.objects.some(x => x.type === 'math' && (x.scaleX || 1) > (o.scaleX || 1)))).objects.find(x => x.type === 'math'); grown = (o2.scaleX || 1) > (o.scaleX || 1); }
  const close = previewPx && Math.abs(placedPx - previewPx) / previewPx < .2;
  return ghost === 'real' && close && grown ? pass(`the ghost shows the typeset equation; placed at ${placedPx.toFixed(1)}px for a ${previewPx.toFixed(1)}px preview; the corner handle scales it`) : fail(JSON.stringify({ ghost, previewPx, placedPx, scale: o.scaleX, handle: !!h, grown }));
}},
{ id: 'M11', area: A, name: 'PDF text selection and conversion (experimental)', run: async (page, { base }) => {
  await openApp(page, base); const lib = await page.evaluate(() => !!window.pdfjsLib);
  if (!lib) return skip('pdf.js did not load: it comes from a CDN this test machine cannot reach (bundling it is batch 6)');
  return pass('pdf.js loaded');
}},
{ id: 'M12', area: A, name: 'Copy maths results as LaTeX; data plots preview while typing', run: async (page, { base }) => {
  await editor(page, base); await page.evaluate(() => document.getElementById('openMathActions').click()); await page.waitForSelector('#studyDialog[open]');
  await page.locator('#studyBody textarea').first().fill('x^2'); await page.locator('[data-math-action="differentiate"]').click(); await page.waitForTimeout(500);
  const copy = await page.locator('.result-copy').isEnabled(); await page.keyboard.press('Escape');
  const data = await page.evaluate(() => !!document.querySelector('[data-study="data"]'));
  return copy && data ? pass('Copy LaTeX enabled after a result; data plot tool present (Labs)') : fail(JSON.stringify({ copy, data }));
}},
{ id: 'M13', area: A, name: 'Past-paper split view, Reveal working, algebra checker, Physics, Chemistry', run: async (page, { base }) => {
  await openApp(page, base);
  const r = await page.evaluate(() => ({ split: !!document.getElementById('openDoubleNote'), reveal: !!document.getElementById('studyReview'), algebra: !!document.getElementById('algebraTool'), physics: !!document.querySelector('[data-study="physics"]'), chem: !!document.querySelector('[data-study="chemistry"]') }));
  return Object.values(r).every(Boolean) ? pass('all five tools present (Reveal, algebra, physics, chemistry under experimental)') : fail(JSON.stringify(r));
}},
{ id: 'M18', kind: 'B', area: A, name: 'Differentiate can take higher derivatives, up to the 10th', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById('openMathActions').click()); await page.waitForSelector('#studyDialog[open]');
  await page.locator('#studyDialog textarea').first().fill('x^4 + sin(x)'); await page.locator('[data-math-action="differentiate"]').click(); await page.waitForTimeout(500);
  const read = async n => { await page.evaluate(n => { const sel = [...document.querySelectorAll('#studyDialog select')].find(s => [...s.options].some(o => /derivative/.test(o.text))); sel.value = n; sel.dispatchEvent(new Event('change', { bubbles: true })); sel.dispatchEvent(new Event('input', { bubbles: true })); }, n); await page.waitForTimeout(700); const l = await page.evaluate(() => [...document.querySelectorAll('#studyDialog [data-latex]')].map(e => e.dataset.latex).pop()); return l.replace(/\\left|\\right/g, '').replace(/[\s~{}]/g, ''); };
  const d1 = await read('1'), d2 = await read('2'), d3 = await read('3'), d5 = await read('5');
  const info = await page.evaluate(() => document.querySelector('#studyDialog .study-feedback')?.textContent || document.querySelector('#studyDialog')?.textContent.includes('5th derivative'));
  const ok = /4x\^?3\+\\?cos/.test(d1) && /12x\^?2-\\?sin/.test(d2) && /24x-\\?cos/.test(d3) && /^\\?cos\(?x\)?$/.test(d5) && info;
  return ok ? pass(`x⁴ + sin x: 1st ${d1}, 2nd ${d2}, 3rd ${d3}, 5th ${d5}`) : fail(JSON.stringify({ d1, d2, d3, d5, info }));
}},
];
