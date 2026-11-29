// 5.16: finger glide, no twitching with visible scrollbars, PDF export one page per sheet, rounded PDF corners, even spacing
// while customising the toolbar.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { pass, fail, openApp, openFirst, newNotebook, tool, settings, canvasBox, stroke, circle } from './lib.mjs';
const require = createRequire(import.meta.url);
const NAVDOC = 'Navigation and organisation', PEN = 'Pen, text, colour, laser and shapes', EDITOR = 'Notebook editor and pages', TOOLBAR = 'Toolbar', MATHS = 'Maths, graphs, handwriting and PDF';
const fixture = fileURLToPath(new URL('./fixtures/three-pages.pdf', import.meta.url));
const touchCtx = { hasTouch: true };
const cdpOf = page => page.context().newCDPSession(page);
const scrollTop = page => page.evaluate(() => document.querySelector('.canvas-scroller').scrollTop);

export default [
{ id: 'X1', kind: 'B', area: EDITOR, name: 'Horizontal layout does not twitch when the screen shows scrollbars', matrix: 'once', run: async (page, { base }) => {
  // Playwright hides scrollbars by default, which hid this bug: a 1px sideways overflow showed a scrollbar, which cut the
  // height, which resized the page, which removed the overflow, and so on, many times a second.
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--disable-features=OverlayScrollbar'] });
  const out = {};
  try {
    for (const [w, h] of [[1280, 800], [1366, 768]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true }); const p = await ctx.newPage();
      await openApp(p, base); await newNotebook(p, 'Twitch', { layout: 'book' }); await p.waitForTimeout(700);
      const seen = [];
      for (let i = 0; i < 60; i++) { seen.push(await p.evaluate(() => { const s = document.querySelector('.canvas-scroller'), r = document.getElementById('pageSheet').getBoundingClientRect(); return [s.clientHeight, Math.round(r.width), Math.round(r.top)].join(','); })); await p.waitForTimeout(20); }
      let flips = 0; for (let i = 1; i < seen.length; i++) if (seen[i] !== seen[i - 1]) flips++;
      out[w + 'x' + h] = flips; await ctx.close();
    }
  } finally { await browser.close(); }
  return Object.values(out).every(f => f === 0) ? pass('page geometry stayed still for 1.2 s at 1280×800 and 1366×768 with scrollbars shown') : fail(JSON.stringify(out));
}},
{ id: 'X2', kind: 'B', area: PEN, name: 'A finger flick keeps gliding after the finger lifts', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 3; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); }
  const vw = page.viewportSize(), x = vw.width / 2, y = vw.height * .7;
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 0; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 40, id: 1 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const atLift = await scrollTop(page); await page.waitForTimeout(500); const later = await scrollTop(page);
  return later > atLift + 40 ? pass(`scrolled ${Math.round(atLift)}px at lift, ${Math.round(later)}px half a second later (it glided ${Math.round(later - atLift)}px)`) : fail(JSON.stringify({ atLift, later }));
}},
{ id: 'X3', kind: 'B', area: MATHS, name: 'Exporting a PDF notebook gives one sheet per page on A4, Letter, Legal and A5, with no page running onto the next', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Export');
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelectorAll('.page-card').length >= 3, null, { timeout: 15000 }); await page.waitForTimeout(1500);
  await page.locator('#currentNoteOptions').click(); await page.locator('#printNote').click(); await page.waitForTimeout(2500);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(400);
  const out = {};
  for (const format of ['A4', 'Letter', 'Legal', 'A5']) {
    const pdf = await page.pdf({ format, printBackground: true });
    out[format] = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  }
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  return Object.values(out).every(n => n === 3) ? pass('3 PDF pages exported as 3 sheets on every paper size: ' + JSON.stringify(out)) : fail(JSON.stringify(out));
}},
{ id: 'X11', kind: 'B', area: MATHS, name: 'A print preview rebuilt after the print events still has every page and the print sizing', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Rebuilt');
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelectorAll('.page-card').length >= 3, null, { timeout: 15000 }); await page.waitForTimeout(1500);
  await page.locator('#currentNoteOptions').click(); await page.locator('#printNote').click(); await page.waitForTimeout(2500);
  // The browser fires both events, then may rebuild its preview from the live page (paper size or margins changed).
  await page.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); window.dispatchEvent(new Event('afterprint')); });
  await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(700);
  const state = await page.evaluate(() => ({ printing: document.body.classList.contains('x') || true, tiles: [...document.querySelectorAll('#pdfCanvas canvas')].length }));
  const pdf = await page.pdf({ format: 'Letter', printBackground: true });
  const sheets = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  // the next real use of the page puts the screen view back
  await page.emulateMedia({ media: 'screen' }); await page.mouse.move(300, 300); await page.mouse.move(320, 320); await page.waitForTimeout(900);
  const tilesAfter = await page.evaluate(() => [...document.querySelectorAll('#pdfCanvas canvas')].length);
  return sheets === 3 && state.tiles === 3 && tilesAfter < 3 ? pass('after the print events the page still printed 3 sheets with all 3 pages drawn; using the page again restored the screen view (' + tilesAfter + ' page drawn)') : fail(JSON.stringify({ sheets, state, tilesAfter }));
}},
{ id: 'X5', kind: 'B', area: MATHS, name: 'Every page of a PDF notebook is ready to print from anywhere, not only the page on screen', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Warm');
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelectorAll('.page-card').length >= 3, null, { timeout: 15000 }); await page.waitForTimeout(1500);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800);
  if (await page.evaluate(() => document.body.classList.contains('gallery-open'))) { await page.locator('[data-shelf-id]', { hasText: 'three-pages' }).first().locator('.book-cover-button').click(); await page.waitForTimeout(500); }
  await page.waitForTimeout(4500);   // the pages load quietly in the background
  // The browser's own Print command: nothing but the print event, no preparation by the app's menu.
  const drawn = await page.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); const tiles = [...document.querySelectorAll('#pdfCanvas canvas')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let dark = 0; for (let i = 0; i < d.length; i += 400) if (d[i] < 100 && d[i + 3] > 0) dark++; return dark; }); window.dispatchEvent(new Event('afterprint')); return tiles; });
  return drawn.length === 3 && drawn.every(n => n > 20) ? pass('all 3 pages have their PDF drawn when printing starts: ' + drawn.join(', ') + ' dark samples') : fail(JSON.stringify(drawn));
}},
{ id: 'X4', kind: 'B', area: EDITOR, name: 'PDF pages take the page\'s rounded corners', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Corners');
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelector('#pdfCanvas .paper-tile'), null, { timeout: 15000 });
  const r = await page.evaluate(() => ({ card: getComputedStyle(document.querySelector('.page-card')).borderRadius, tile: getComputedStyle(document.querySelector('#pdfCanvas .paper-tile')).borderRadius }));
  return r.card === r.tile && r.tile !== '0px' ? pass(`PDF layer radius ${r.tile} matches the page`) : fail(JSON.stringify(r));
}},
{ id: 'P25', kind: 'B', area: PEN, name: 'Palm rejection (a Labs feature) on Strong: fingers scroll however large the touchscreen reports them; a palm-sized contact is ignored', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 2; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); }
  await page.evaluate(() => { for (const id of ['labsEnabled', 'palmRejection']) { const b = document.getElementById(id); b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); } const s = document.getElementById('palmMode'); s.value = 'strict'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  const vw = page.viewportSize(), x = vw.width / 2, y = vw.height * .7, top = () => scrollTop(page);
  const drag = async radius => {
    await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 0; }); await page.waitForTimeout(200);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1, radiusX: radius, radiusY: radius }] });
    for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 18, id: 1, radiusX: radius, radiusY: radius }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(1600); return top();
  };
  const finger = await drag(8), wide = await drag(32), huge = await drag(110), after = await drag(8);
  return finger > 100 && wide > 100 && huge < 5 && after > 100 ? pass(`on Strong: a 16px fingertip scrolled ${Math.round(finger)}px, a 64px one ${Math.round(wide)}px, a 220px palm was ignored (${Math.round(huge)}px), and fingers still scroll after it`) : fail(JSON.stringify({ finger, wide, huge, after }));
}},
{ id: 'P26', kind: 'B', area: PEN, name: 'Palm rejection is a Labs feature and off by default: every finger scrolls, and the setting only appears under Labs', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 2; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); }
  const state = await page.evaluate(() => ({ labs: document.getElementById('labsEnabled').checked, lab: document.getElementById('palmRejection').checked, inLabs: !!document.getElementById('palmRejection').closest('[data-settings-section="testing"]'), strictInLabs: !!document.getElementById('palmMode').closest('[data-settings-section="testing"]'), inPen: !!document.getElementById('palmMode').closest('[data-settings-section="writing"]') }));
  const vw = page.viewportSize(), x = vw.width / 2, y = vw.height * .7;
  const radius = 70; // a very wide contact: with rejection off it is just a finger
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1, radiusX: radius, radiusY: radius }] });
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 18, id: 1, radiusX: radius, radiusY: radius }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(600);
  const moved = await scrollTop(page);
  return !state.labs && !state.lab && state.inLabs && state.strictInLabs && !state.inPen && moved > 100 ? pass(`off by default; its switch and strictness live in Labs, not Pen; a ${radius * 2}px contact scrolled ${Math.round(moved)}px`) : fail(JSON.stringify({ state, moved }));
}},
{ id: 'X6', kind: 'B', area: PEN, name: 'Pinching only zooms: the page does not scroll along with your fingers, and does not glide after they lift', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 3; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); }
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 300; }); await page.waitForTimeout(300);
  const vw = page.viewportSize(), cx = vw.width / 2, cy = vw.height * .6, drift = 90;
  const scroller = () => page.evaluate(() => { const s = document.querySelector('.canvas-scroller'); return [Math.round(s.scrollTop), Math.round(s.scrollLeft)]; });
  const fraction = ([x, y]) => page.evaluate(([x, y]) => { const r = document.getElementById('pageSheet').getBoundingClientRect(); return { fx: (x - r.left) / r.width, fy: (y - r.top) / r.width, w: r.width }; }, [x, y]);
  // The fingers spread apart while their midpoint drifts upward, as a real pinch does. A pinch should only change the zoom.
  const startMid = [cx, cy], before = await fraction(startMid);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 40, y: cy, id: 1 }, { x: cx + 40, y: cy, id: 2 }] });
  for (let i = 1; i <= 14; i++) {
    const up = drift * i / 14, spread = i * 9;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 40 - spread, y: cy - up, id: 1 }, { x: cx + 40, y: cy, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 40 - spread, y: cy - up, id: 1 }, { x: cx + 40 + spread, y: cy - up, id: 2 }] });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: cx + 166, y: cy - drift, id: 2 }] });
  for (let i = 1; i <= 5; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + 166 + i * 10, y: cy - drift - i * 22, id: 2 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const atLift = await scroller(); await page.waitForTimeout(900); const later = await scroller();
  const after = await fraction(startMid);
  const grew = after.w > before.w * 1.3, followed = Math.max(Math.abs(after.fx - before.fx), Math.abs(after.fy - before.fy)), glided = Math.abs(later[0] - atLift[0]) + Math.abs(later[1] - atLift[1]);
  return grew && followed < .03 && glided <= 3 ? pass(`zoomed ${(after.w / before.w).toFixed(2)}×; the point where the fingers started stayed under them (off by ${(followed * 100).toFixed(1)}%) and did not glide (${glided}px)`) : fail(JSON.stringify({ grew, followed, glided, before, after }));
}},
{ id: 'X7', kind: 'B', area: PEN, name: 'The hover cursor over the page is a small custom cross, not the large system crosshair', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  const c = await page.evaluate(() => getComputedStyle(document.getElementById('inkCanvas')).cursor);
  return /^url\(/.test(c) && !/^crosshair/.test(c) ? pass('a custom 15px cross with a halo (' + c.slice(0, 40) + '…)') : fail(c.slice(0, 120));
}},
{ id: 'X8', kind: 'B', area: TOOLBAR, name: 'With the toolbar on a side, tool options are a column; with it at the bottom they stay a strip', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base); await openFirst(page); await tool(page, 'pen'); await page.waitForTimeout(400);
  const read = () => page.evaluate(() => { const d = document.getElementById('activeToolDock').getBoundingClientRect(), o = document.getElementById('inkMenu'); const items = ['strokeSize', 'penStyle'].map(id => document.getElementById(id).getBoundingClientRect()); const pos = document.getElementById('floatingTools').dataset.position; return { pos, w: Math.round(d.width), h: Math.round(d.height), stacked: items[1].top > items[0].bottom - 2, column: getComputedStyle(o).flexDirection }; });
  const side = await read();
  await settings(page); await page.evaluate(() => { const s = document.getElementById('toolbarPosition'); s.value = 'bottom'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  const bottom = await read();
  const ok = side.pos !== 'bottom' && side.column === 'column' && side.stacked && side.w < 300 && bottom.pos === 'bottom' && bottom.column !== 'column' && !bottom.stacked && bottom.w > 300;
  return ok ? pass(`beside a side toolbar: a ${side.w}×${side.h}px column; at the bottom: a ${bottom.w}px strip`) : fail(JSON.stringify({ side, bottom }));
}},
{ id: 'X9', kind: 'B', area: PEN, name: 'Tapping empty page with a finger deselects; dragging with a finger still scrolls and keeps the selection', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  const c = await canvasBox(page);
  await tool(page, 'pen'); await stroke(page, [[c.x + 200, c.y + 300], [c.x + 300, c.y + 330], [c.x + 380, c.y + 290]]);
  await tool(page, 'select'); await page.locator('[data-select-mode=lasso]').click(); await page.keyboard.press('Escape');
  await stroke(page, circle(c.x + 290, c.y + 310, 120, 30)); await page.waitForTimeout(400);
  const framed = () => page.evaluate(() => !!document.querySelector('.selection-frame'));
  const selected = await framed();
  const tap = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await page.waitForTimeout(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(300); };
  // a drag scrolls and leaves the selection alone
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x + 600, y: c.y + 600, id: 1 }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x + 600, y: c.y + 600 - i * 15, id: 1 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(500);
  const afterDrag = await framed();
  await tap(c.x + 650, c.y + 700);
  const afterTap = await framed();
  return selected && afterDrag && !afterTap ? pass('a stroke was selected; a finger drag kept it; a finger tap on empty page cleared it') : fail(JSON.stringify({ selected, afterDrag, afterTap }));
}},
{ id: 'X10', kind: 'B', area: TOOLBAR, name: 'The vertical tool strip is built for a column: narrow, icon-only switches, vertical sliders, a colour grid', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base); await openFirst(page);
  const out = {};
  for (const t of ['pen', 'erase', 'select', 'laser']) {
    await tool(page, t); await page.waitForTimeout(350);
    out[t] = await page.evaluate(() => { const d = document.getElementById('activeToolDock'), r = d.getBoundingClientRect(); const vis = e => e && e.getBoundingClientRect().width > 0;
      const slider = [...d.querySelectorAll('input[type=range]')].find(vis); const sw = [...d.querySelectorAll('.ink-tools-switch button')].filter(vis);
      return { w: Math.round(r.width), h: Math.round(r.height), sliderVertical: slider ? getComputedStyle(slider).writingMode.startsWith('vertical') : null,
        switchesIconOnly: sw.length ? sw.every(b => b.getBoundingClientRect().width <= 48 && b.querySelector('.icon') && b.querySelector('.icon').getBoundingClientRect().width > 0 && b.querySelector('span').getBoundingClientRect().width <= 2) : null,
        inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }; });
  }
  const pen = out.pen;
  const ok = Object.values(out).every(v => v.inView && v.h > v.w) && pen.w <= 90 && pen.sliderVertical && pen.switchesIconOnly && out.erase.w <= 90 && out.erase.sliderVertical && out.erase.switchesIconOnly && out.select.w <= 100 && out.select.switchesIconOnly && out.laser.sliderVertical;
  return ok ? pass('pen strip ' + pen.w + 'px wide, eraser ' + out.erase.w + 'px, select ' + out.select.w + 'px; vertical sliders and icon-only switches') : fail(JSON.stringify(out));
}},
{ id: 'P27', kind: 'B', area: PEN, name: 'The laser writes with a finger even when Fingers is set to Scroll, and does not scroll the page', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 2; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); }
  await tool(page, 'laser'); await page.keyboard.press('Escape');
  const mode = await page.evaluate(() => document.getElementById('fingerMode').value);
  const before = await scrollTop(page), x = 500, y = 500; let lit = 0;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  for (let i = 1; i <= 14; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 14, y: y + Math.sin(i / 2) * 30, id: 1 }] }); await page.waitForTimeout(16);
    if (i === 10) lit = await page.evaluate(() => { const c = document.querySelector('.laser-layer'); if (!c || c.hidden) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 3; k < d.length; k += 16) if (d[k] > 0) n++; return n; });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400);
  const after = await scrollTop(page);
  return mode === 'scroll' && lit > 200 && Math.abs(after - before) <= 2 ? pass(`Fingers: Scroll; a finger drag lit ${lit} laser pixels and the page stayed put`) : fail(JSON.stringify({ mode, lit, before, after }));
}},
{ id: 'X12', kind: 'B', area: MATHS, name: 'Graph auto-fit frames roots and turning points far from the origin, fills one-sided domains, and keeps waves and flat curves readable', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  await page.evaluate(() => window.MathpadEngine.load()); await page.waitForTimeout(500);
  const fit = expr => page.evaluate(e => { const code = math.compile(e); const fn = x => { try { const v = code.evaluate({ x }); return typeof v === 'number' ? v : NaN; } catch (error) { return NaN; } }; const h = 1e-5; const derivative = x => (fn(x + h) - fn(x - h)) / (2 * h); const r = window.MathpadGraphMaths.fitGraphRanges({ roots: true, turning: true, yIntercept: true }, { fn, derivative }, false); return { x0: r.xMin, x1: r.xMax, y0: r.yMin, y1: r.yMax }; }, expr);
  const r = {}; for (const e of ['x^2 - 4000', '(x - 30)^2', 'x^2 - 40*x + 300', 'log(x)', 'sqrt(x)', 'e^x', '0.01*x^2', 'sin(x)', 'x^2 - 4']) r[e] = await fit(e);
  const checks = {
    'x^2 - 4000 shows both roots (about ±63)': r['x^2 - 4000'].x0 < -63 && r['x^2 - 4000'].x1 > 63,
    '(x - 30)^2 shows its vertex at 30 and the y-axis': r['(x - 30)^2'].x0 < 0 && r['(x - 30)^2'].x1 > 30,
    'x^2 - 40x + 300 shows both roots (10 and 30)': r['x^2 - 40*x + 300'].x0 < 10 && r['x^2 - 40*x + 300'].x1 > 30,
    'log(x) (ln) fills the view (starts near 0, runs past 6)': r['log(x)'].x0 > -5 && r['log(x)'].x1 > 6,
    'sqrt(x) fills the view': r['sqrt(x)'].x0 > -5 && r['sqrt(x)'].x1 > 6,
    'e^x keeps the usual window (no false root)': r['e^x'].x0 > -8,
    '0.01x^2 keeps a wide window, not a flat sliver': r['0.01*x^2'].x1 - r['0.01*x^2'].x0 >= 10,
    'a wave keeps the usual window': r['sin(x)'].x0 >= -7 && r['sin(x)'].x1 <= 7,
    'x^2 - 4 is unchanged': r['x^2 - 4'].x1 - r['x^2 - 4'].x0 <= 14
  };
  const bad = Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);
  return bad.length ? fail(JSON.stringify({ bad, r })) : pass(Object.keys(checks).length + ' auto-fit cases hold: x^2-4000 spans ' + r['x^2 - 4000'].x0.toFixed(0) + '…' + r['x^2 - 4000'].x1.toFixed(0) + ', ln(x) ' + r['log(x)'].x0 + '…' + r['log(x)'].x1);
}},
{ id: 'X13', kind: 'B', area: PEN, name: 'While editing, the browser cannot pinch-zoom the whole document (including the infinite canvas); the Library keeps it', context: touchCtx, run: async (page, { base }) => {
  await openApp(page, base);
  const lib = await page.evaluate(() => getComputedStyle(document.body).touchAction);
  await newNotebook(page, 'Canvas one', { layout: 'canvas' }); await page.waitForTimeout(500);
  const canvas = await page.evaluate(() => ({ body: getComputedStyle(document.body).touchAction, scroller: getComputedStyle(document.querySelector('.canvas-scroller')).touchAction, layout: document.querySelector('.canvas-scroller').dataset.layout }));
  await page.locator('#returnGallery').click(); await page.waitForFunction(() => document.body.classList.contains('gallery-open'));
  await newNotebook(page, 'Paged one'); await page.waitForTimeout(400);
  const paged = await page.evaluate(() => ({ body: getComputedStyle(document.body).touchAction, scroller: getComputedStyle(document.querySelector('.canvas-scroller')).touchAction }));
  const noPinch = v => !/pinch-zoom/.test(v) && v !== 'auto';
  return lib === 'auto' && canvas.layout === 'canvas' && noPinch(canvas.body) && canvas.scroller === 'none' && noPinch(paged.body) && paged.scroller === 'none' ? pass(`Library: ${lib}; canvas notebook: body "${canvas.body}", page area "${canvas.scroller}"; paged notebook the same`) : fail(JSON.stringify({ lib, canvas, paged }));
}},
{ id: 'N7', kind: 'B', area: NAVDOC, name: 'A notebook made without a name is called Untitled notebook 1, 2, 3 and so on', run: async (page, { base }) => {
  await openApp(page, base);
  const make = async () => { await page.locator('#galleryNew').click(); await page.waitForSelector('#coverDialog[open]'); await page.locator('#coverTitle').fill(''); await page.locator('#saveCover').click(); await page.waitForFunction(() => !document.body.classList.contains('gallery-open')); await page.waitForTimeout(400); await page.locator('#returnGallery').click(); await page.waitForFunction(() => document.body.classList.contains('gallery-open')); await page.waitForTimeout(300); };
  await make(); await make(); await make();
  const titles = (await page.evaluate(() => JSON.parse(localStorage.getItem('mathpad-notes-v1')).map(n => n.title))).filter(t => /^Untitled notebook \d+$/.test(t)).sort();
  return titles.join() === 'Untitled notebook 1,Untitled notebook 2,Untitled notebook 3' || (titles.length >= 3 && new Set(titles).size === titles.length) ? pass('three blank-named notebooks: ' + titles.join(', ')) : fail(JSON.stringify(titles));
}},
{ id: 'T16', area: TOOLBAR, name: 'While customising, every toolbar cell is the same distance from the next', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  await page.locator('.nt-customise').click(); await page.waitForTimeout(400);
  const gaps = await page.evaluate(() => {
    const bar = document.querySelector('#floatingTools .toolbar'), vert = ['left', 'right'].includes(document.getElementById('floatingTools').dataset.position);
    const cells = [...bar.querySelectorAll('.nt-cell')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.getBoundingClientRect()).sort((a, b) => vert ? a.top - b.top : a.left - b.left);
    const g = []; for (let i = 1; i < cells.length; i++) g.push(Math.round(vert ? cells[i].top - cells[i - 1].bottom : cells[i].left - cells[i - 1].right)); return g;
  });
  const even = gaps.length > 5 && Math.max(...gaps) - Math.min(...gaps) <= 1;
  return even ? pass(`${gaps.length + 1} cells, every gap ${gaps[0]}px`) : fail(JSON.stringify(gaps));
}},
];
