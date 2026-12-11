// Pen and touch checks, driven by real input through the Chrome DevTools protocol (touch events and a pen
// pointer), for a touch-screen laptop with a stylus. Added in 5.9 from testing on a Lenovo Yoga 7 2-in-1.
import { pass, fail, openApp, openFirst, newNotebook, canvasBox, tool, current, settings } from './lib.mjs';
const PEN = 'Pen, text, colour, laser and shapes', MATHS = 'Maths, graphs, handwriting and PDF',
  EDITOR = 'Notebook editor and pages', SETTINGS = 'Settings, themes and prompts';
const touchCtx = { hasTouch: true };
const cdpOf = page => page.context().newCDPSession(page);
async function penPath(page, cdp, pts, hold = 0) {
  const ev = (type, [x, y], buttons) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: .5 });
  await ev('mouseMoved', pts[0], 0); await ev('mousePressed', pts[0], 1);
  for (const p of pts.slice(1)) { await ev('mouseMoved', p, 1); await page.waitForTimeout(10); }
  for (let i = 0; i < hold; i++) { const [x, y] = pts.at(-1); await ev('mouseMoved', [x + (i % 2 ? 5 : -4), y + (i % 3 ? 4 : -5)], 1); await page.waitForTimeout(25); }
  await ev('mouseReleased', pts.at(-1), 0); await page.waitForTimeout(350);
}
async function fingerDrag(page, cdp, [x, y], [dx, dy]) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 12, y: y + dy * i / 12, id: 1 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400);
}
const scrollTop = page => page.evaluate(() => document.querySelector('.canvas-scroller').scrollTop);
const inkCount = async page => (await current(page, () => true, 1200))?.strokes.length || 0;

export default [
{ id: 'P18', area: PEN, name: 'Fingers scroll and zoom by default, with no pen needed; only the pen writes', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 2; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); }
  const vw = page.viewportSize(); const mid = [vw.width / 2, vw.height * .55];
  await tool(page, 'pen'); await page.keyboard.press('Escape');
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 200; });
  const before = await inkCount(page), s0 = await scrollTop(page);
  await fingerDrag(page, cdp, mid, [0, -220]);
  const after = await inkCount(page), s1 = await scrollTop(page);
  const mode = await page.evaluate(() => document.getElementById('fingerMode').value);
  // The glide can end between pages on a tall screen. Put the pen on visible paper.
  const y = await page.evaluate(() => {
    const view = document.querySelector('.canvas-scroller').getBoundingClientRect();
    const sections = [...document.querySelectorAll('.page-card')].map(card => {
      const rect = card.getBoundingClientRect();
      return { top: Math.max(rect.top + 24, view.top + 80), bottom: Math.min(rect.bottom - 24, view.bottom - 100) };
    });
    const best = sections.sort((a, b) => (b.bottom - b.top) - (a.bottom - a.top))[0];
    return (best.top + best.bottom) / 2;
  });
  await penPath(page, cdp, [[mid[0] - 80, y], [mid[0], y + 20], [mid[0] + 80, y]]);
  const written = (await current(page, n => n.strokes.length >= before + 1, 1800))?.strokes.length || 0;
  return after === before && s1 > s0 + 50 && written === before + 1 && mode === 'scroll' ? pass(`a finger drag scrolled ${Math.round(s1 - s0)}px and wrote nothing (Fingers: ${mode}); then the pen wrote a stroke`) : fail(JSON.stringify({ before, after, written, scrolled: s1 - s0, mode }));
}},
{ id: 'P19', area: PEN, name: 'Sliders drag with a pen and a finger', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  const drag = async (sel, kind) => {
    await page.evaluate(sel => { const s = document.querySelector(sel); s.value = s.min; s.dispatchEvent(new Event('input', { bubbles: true })); }, sel);
    await page.locator(sel).scrollIntoViewIfNeeded();
    const r = await page.locator(sel).boundingBox(); if (!r) return 'hidden';
    // Sliders beside a side toolbar are vertical (since 5.21): drag along the slider, from its minimum end to its maximum end.
    const vertical = await page.evaluate(sel => getComputedStyle(document.querySelector(sel)).writingMode.startsWith('vertical'), sel);
    const rtl = await page.evaluate(sel => getComputedStyle(document.querySelector(sel)).direction === 'rtl', sel);
    const from = vertical ? [r.x + r.width / 2, rtl ? r.y + r.height - 3 : r.y + 3] : [r.x + 3, r.y + r.height / 2], to = vertical ? [r.x + r.width / 2, rtl ? r.y + 3 : r.y + r.height - 3] : [r.x + r.width - 3, r.y + r.height / 2];
    if (kind === 'touch') await fingerDrag(page, cdp, from, [to[0] - from[0], to[1] - from[1]]);
    else await penPath(page, cdp, Array.from({ length: 11 }, (_, i) => [from[0] + (to[0] - from[0]) * i / 10, from[1] + (to[1] - from[1]) * i / 10]));
    const v = await page.locator(sel).inputValue(), max = await page.locator(sel).getAttribute('max');
    return +v >= +max * .8 ? 'ok' : `stuck at ${v}`;
  };
  const r = {};
  for (const kind of ['pen', 'touch']) {
    await tool(page, 'erase'); await page.waitForTimeout(250); r[kind + ' eraser'] = await drag('#eraserSize', kind); await page.keyboard.press('Escape');
    await page.evaluate(() => document.getElementById('openGraph').click()); await page.waitForSelector('#graphDialog[open]');
    await page.locator('#graphExpression').fill('y = a x^2 + b'); await page.waitForTimeout(400);
    await page.evaluate(() => { const s = document.querySelector('#graphDialog [data-parameter=a]'); s.closest('details').open = true; s.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(250);
    r[kind + ' graph'] = await drag('#graphDialog [data-parameter=a]', kind); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  }
  return Object.values(r).every(v => v === 'ok') ? pass('eraser size and graph parameter sliders follow a pen and a finger') : fail(JSON.stringify(r));
}},
{ id: 'P20', area: PEN, name: 'Opening a dialog by pen or finger keeps the on-screen keyboard down', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  // Under load the blank-page prompt can appear a moment after the notebook; wait for it before measuring.
  await page.waitForSelector('[data-insert-shortcut="insertEquation"]', { state: 'visible', timeout: 10000 });
  const r = await page.locator('[data-insert-shortcut="insertEquation"]').boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(400);
  const opened = await page.evaluate(() => ({ open: document.getElementById('equationDialog').open, focus: document.activeElement.id || document.activeElement.tagName }));
  await page.waitForSelector('#equationInput', { state: 'visible', timeout: 10000 });
  const f = await page.locator('#equationInput').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: f.x + 20, y: f.y + 10, id: 1 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(300); const tapped = await page.evaluate(() => document.activeElement.id);
  return opened.open && opened.focus !== 'equationInput' && tapped === 'equationInput' ? pass(`opened by touch with focus on the ${opened.focus.toLowerCase()}, not the field; tapping the field focuses it`) : fail(JSON.stringify({ ...opened, tapped }));
}},
{ id: 'P21', area: PEN, name: 'Hold to snap a shape still works when the pen drifts on glass', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page); await tool(page, 'pen'); await page.keyboard.press('Escape');
  const vw = page.viewportSize(), cx = vw.width / 2, cy = vw.height * .5, r = 80;
  const pts = Array.from({ length: 41 }, (_, i) => [cx + r * Math.cos(i / 40 * Math.PI * 2) + (i % 3), cy + r * Math.sin(i / 40 * Math.PI * 2)]);
  await penPath(page, cdp, pts, 40);
  const n = await current(page, n => n.objects.some(o => o.type === 'shape') || n.strokes.length > 0);
  const shape = n?.objects.find(o => o.type === 'shape');
  return shape ? pass(`a circle drawn then held with ±5px pen drift snapped to a ${shape.shape}`) : fail('the hold did not snap: ' + JSON.stringify({ strokes: n?.strokes.length }));
}},
{ id: 'P22', area: PEN, name: 'Laser: smooth glowing beam, adjustable width', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page); await tool(page, 'laser'); await page.waitForTimeout(250);
  const width = await page.locator('#laserWidth').isVisible();
  const source = await (await page.request.get(base + 'ink-studio.js')).text();
  const blur = /shadowBlur\s*=\s*[1-9]/.test(source), curves = /quadraticCurveTo/.test(source), layers = /white-hot/.test(source) && /Path2D/.test(source);
  return width && !blur && curves && layers ? pass('width slider in the laser options; the trail is a curve through smoothed pen samples, drawn as a glowing beam from layered strokes (no blur filter)') : fail(JSON.stringify({ width, blur, curves, layers }));
}},
{ id: 'M14', area: MATHS, name: 'Print or save PDF includes every PDF page; imported pages are sharp', matrix: 'once', run: async (page, { base }) => {
  const g = await page.context().newPage();
  await g.setContent('<style>body{margin:0}section{height:990px;padding:50px;font:44px serif;page-break-after:always}</style>' + [1, 2, 3].map(i => `<section>Page ${i}: the derivative of x squared is 2x.</section>`).join(''));
  const file = await g.pdf({ format: 'A4' }); await g.close();
  await openApp(page, base); await openFirst(page);
  if (!(await page.waitForFunction(() => !!window.pdfjsLib, null, { timeout: 15000 }).catch(() => false))) return fail('pdf.js did not load');
  await page.setInputFiles('#pdfFileInput', { name: 'sample.pdf', mimeType: 'application/pdf', buffer: file });
  await page.waitForFunction(() => /of [3-9]/.test(document.getElementById('pagePositionLabel').textContent), null, { timeout: 30000 }).catch(() => {});
  const width = await page.evaluate(() => new Promise(res => { const r = indexedDB.open('mathpad-pdf-pages'); r.onsuccess = () => { const all = r.result.transaction('pages').objectStore('pages').getAll(); all.onsuccess = async () => { const img = new Image(); img.src = all.result[0].dataUrl; await img.decode(); res(img.width); }; }; }));
  await page.reload(); await page.waitForTimeout(1200);
  await page.evaluate(() => { window.print = () => { window.dispatchEvent(new Event('beforeprint'));
    window.__tiles = [...document.querySelectorAll('#pdfCanvas canvas')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let dark = 0; for (let i = 0; i < d.length; i += 400) if (d[i] < 100 && d[i + 3] > 0) dark++; return dark; }); window.__printed = true; }; });
  await page.locator('#currentNoteOptions').click(); await page.locator('#printNote').click();
  await page.waitForFunction(() => window.__printed, null, { timeout: 20000 }).catch(() => {});
  const tiles = await page.evaluate(() => window.__tiles || []); const drawn = tiles.filter(d => d > 20).length;
  return drawn >= 3 && width >= 1100 ? pass(`all ${drawn} PDF pages drawn at the moment of printing (5.8 drew only the visible one); page image ${width}px wide (was 778)`) : fail(JSON.stringify({ tiles, width }));
}},
{ id: 'M15', area: MATHS, name: 'Handwritten function names read as functions (sinx, sin²x, x sin x, sec x)', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base);
  const r = await page.evaluate(() => Object.fromEntries(['sinx', 'sin^2x', 'xsinx', '2sinxcosx', 'secx', 'arcsinx', 'sint'].map(t => [t, window.MathpadInkReading.cleanRecognisedMath(t)])));
  const want = { sinx: '\\sin x', 'sin^2x': '\\sin^2 x', xsinx: 'x\\sin x', '2sinxcosx': '2\\sin x\\cos x', secx: '\\sec x', arcsinx: '\\arcsin x', sint: '\\sin t' };
  const bad = Object.keys(want).filter(k => r[k] !== want[k]);
  return bad.length ? fail(JSON.stringify(Object.fromEntries(bad.map(k => [k, r[k]])))) : pass(Object.entries(r).map(([k, v]) => `${k} → ${v}`).join('; '));
}},
{ id: 'E16', area: EDITOR, name: 'Infinite canvas is paper with a grid everywhere, at any zoom', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Board', { layout: 'canvas' }); await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const s = document.querySelector('.canvas-scroller'), c = getComputedStyle(s), sheet = getComputedStyle(document.getElementById('pageSheet'));
    return { bg: c.backgroundColor, paper: getComputedStyle(document.body).getPropertyValue('--paper').trim(), grid: c.backgroundImage !== 'none', shadow: sheet.boxShadow }; });
  const toRgb = async v => page.evaluate(v => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = v; return x.fillStyle; }, v);
  const same = (await toRgb(r.bg)) === (await toRgb(r.paper));
  return same && r.grid && r.shadow === 'none' ? pass('the whole view is paper with the grid; no page edge or shadow') : fail(JSON.stringify(r));
}},
{ id: 'S7', area: SETTINGS, name: 'Labs: one switch pauses the chosen features and remembers them', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await settings(page);
  const click = async id => { await page.evaluate(id => document.getElementById(id).click(), id); await page.waitForTimeout(300); };
  const st = () => page.evaluate(() => ({ labs: document.getElementById('labsEnabled').checked, tools: document.getElementById('showBetaTools').checked, active: !document.getElementById('algebraTool').hidden }));
  if ((await st()).labs) await click('labsEnabled');
  await click('labsEnabled'); await click('showBetaTools'); const on = await st();
  await click('labsEnabled'); const off = await st();
  await click('labsEnabled'); const back = await st();
  const ok = on.active && !off.labs && off.tools && !off.active && back.active;
  return ok ? pass('one click turns Labs off: experimental tools stay chosen but inactive; on again restores them') : fail(JSON.stringify({ on, off, back }));
}},
];
