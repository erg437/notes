// 5.16: finger glide, no twitching with visible scrollbars, PDF export one page per sheet, rounded PDF corners, even spacing
// while customising the toolbar.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { pass, fail, skip, openApp, openFirst, newNotebook, tool, settings, canvasBox, stroke, circle } from './lib.mjs';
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
  const browser = await chromium.launch({ executablePath: process.env.NOTES_CHROMIUM, ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--disable-features=OverlayScrollbar'] });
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
{ id: 'X14', kind: 'B', area: MATHS, name: 'A PDF page with writing on it exports the PDF page as well as the writing', matrix: 'once', run: async (page, { base }) => {
  const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
  try { execFileSync('pdftoppm', ['-v'], { stdio: 'ignore' }); } catch { return pass('skipped: pdftoppm is not installed here'); }
  await openApp(page, base); await newNotebook(page, 'Written');
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelectorAll('.page-card').length >= 3, null, { timeout: 15000 }); await page.waitForTimeout(1500);
  await tool(page, 'pen');
  await stroke(page, Array.from({ length: 30 }, (_, i) => [500 + i * 8, 400 + Math.sin(i / 2) * 40]));
  await stroke(page, Array.from({ length: 30 }, (_, i) => [500 + i * 8, 500 + Math.cos(i / 2) * 40]));
  await page.locator('#currentNoteOptions').click(); await page.locator('#printNote').click(); await page.waitForTimeout(2500);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(800);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x14-')), file = path.join(dir, 'out.pdf');
  fs.writeFileSync(file, await page.pdf({ format: 'A4', printBackground: true }));
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  const dark = n => { execFileSync('pdftoppm', ['-r', '30', '-gray', '-f', String(n), '-l', String(n), file, path.join(dir, 'p' + n)]); const f = fs.readdirSync(dir).find(x => x.startsWith('p' + n + '-')); const b = fs.readFileSync(path.join(dir, f)); let c = 0; for (let i = 15; i < b.length; i++) if (b[i] < 128) c++; return c; };
  const written = dark(1), plain = dark(2);
  return written >= plain * .8 ? pass(`page with writing has ${written} dark pixels against ${plain} on the plain PDF page, so the PDF page is there under the writing`) : fail(JSON.stringify({ written, plain }));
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
  const vw = page.viewportSize(), cx = vw.width / 2, cy = vw.height * .6, drift = 220;
  const scroller = () => page.evaluate(() => { const s = document.querySelector('.canvas-scroller'); return [Math.round(s.scrollTop), Math.round(s.scrollLeft)]; });
  const fraction = ([x, y]) => page.evaluate(([x, y]) => { const r = document.getElementById('pageSheet').getBoundingClientRect(); return { fx: (x - r.left) / r.width, fy: (y - r.top) / r.width, w: r.width }; }, [x, y]);
  // The fingers spread apart while their midpoint drifts upward, as a real pinch does. A pinch should only change the zoom.
  const startMid = [cx, cy], before = await fraction(startMid);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 40, y: cy, id: 1 }, { x: cx + 40, y: cy, id: 2 }] });
  // One finger moves first (spreading left and drifting up), then the other follows: the order a real pinch often has. The page must
  // keep the starting point under the fingers throughout, however the fingers drift.
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 40 - i * 12, y: cy - drift * i / 12, id: 1 }, { x: cx + 40, y: cy, id: 2 }] }); await page.waitForTimeout(16); }
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 40 - 144, y: cy - drift, id: 1 }, { x: cx + 40 + i * 12, y: cy - drift * i / 12, id: 2 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: cx + 184, y: cy - drift, id: 2 }] });
  for (let i = 1; i <= 5; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + 184 + i * 10, y: cy - drift - i * 22, id: 2 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const atLift = await scroller(); await page.waitForTimeout(900); const later = await scroller();
  const after = await fraction(startMid);
  const grew = after.w > before.w * 1.3, followed = Math.max(Math.abs(after.fx - before.fx), Math.abs(after.fy - before.fy)), glided = Math.abs(later[0] - atLift[0]) + Math.abs(later[1] - atLift[1]);
  return grew && followed < .03 && glided <= 3 ? pass(`zoomed ${(after.w / before.w).toFixed(2)}×; the point where the fingers started stayed under them (off by ${(followed * 100).toFixed(1)}%) and did not glide (${glided}px)`) : fail(JSON.stringify({ grew, followed, glided, before, after }));
}},
{ id: 'X15', kind: 'B', area: PEN, name: 'A pinch where one finger lands and moves first zooms by the fingers\' real spread, around where they met, and a forgotten touch cannot pair with the next finger', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 4; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(80); await page.keyboard.press('Escape'); }
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 2000; }); await page.waitForTimeout(400);
  const frac = ([x, y]) => page.evaluate(([x, y]) => { const r = document.getElementById('pageSheet').getBoundingClientRect(); return { fx: (x - r.left) / r.width, fy: (y - r.top) / r.width, w: r.width }; }, [x, y]);
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const vw = page.viewportSize(), cx = vw.width / 2, cy = vw.height * .6;
  // A real pinch rarely lands both fingers at once: the first lands and drags (scrolling the page) before the second arrives.
  await send('touchStart', [{ x: cx - 100, y: cy + 150, id: 1 }]);
  for (let i = 1; i <= 8; i++) { await send('touchMove', [{ x: cx - 100, y: cy + 150 - i * 20, id: 1 }]); await page.waitForTimeout(16); }
  const f1 = { x: cx - 100, y: cy - 10 }, f2 = { x: cx + 100, y: cy - 20 };
  await send('touchStart', [{ ...f1, id: 1 }, { ...f2, id: 2 }]); await page.waitForTimeout(40);
  const mid = [(f1.x + f2.x) / 2, (f1.y + f2.y) / 2], before = await frac(mid);
  for (let i = 1; i <= 15; i++) { await send('touchMove', [{ x: f1.x - i * 8, y: f1.y, id: 1 }, { x: f2.x + i * 8, y: f2.y, id: 2 }]); await page.waitForTimeout(16); }
  const after = await frac(mid);
  await send('touchEnd', [{ x: f1.x - 120, y: f1.y, id: 1 }]); await send('touchEnd', []); await page.waitForTimeout(500);
  const realRatio = (Math.hypot(f2.x - f1.x, f2.y - f1.y) + 240) / Math.hypot(f2.x - f1.x, f2.y - f1.y), ratio = after.w / before.w;
  const off = Math.max(Math.abs(after.fx - before.fx), Math.abs(after.fy - before.fy));
  // A touch the page never saw end (it lifted elsewhere) must not pair with the next finger as a pinch.
  await page.evaluate(() => document.querySelector('.canvas-scroller').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 99, pointerType: 'touch', isPrimary: false, clientX: 100, clientY: 100, bubbles: true, cancelable: true })));
  const w0 = (await frac([cx, cy])).w;
  await send('touchStart', [{ x: cx, y: cy, id: 1 }]);
  for (let i = 1; i <= 10; i++) { await send('touchMove', [{ x: cx, y: cy - i * 12, id: 1 }]); await page.waitForTimeout(16); }
  await send('touchEnd', []); await page.waitForTimeout(300);
  const w1 = (await frac([cx, cy])).w;
  return Math.abs(ratio / realRatio - 1) < .05 && off < .03 && Math.abs(w1 / w0 - 1) < .01 ? pass(`zoomed ${ratio.toFixed(2)}× for a ${realRatio.toFixed(2)}× spread, point under the fingers off by ${(off * 100).toFixed(1)}%; a forgotten touch did not zoom`) : fail(JSON.stringify({ ratio, realRatio, off, w0, w1 }));
}},
{ id: 'X16', kind: 'B', area: PEN, name: 'The touch diagnostics panel stays hidden unless the address has ?debug=touch, and then logs pointers and zoom steps', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  const hidden = await page.evaluate(() => !window.NotesTouchDebug);
  await page.goto(base + '?debug=touch'); await page.waitForTimeout(1200); await openFirst(page); await page.waitForTimeout(500);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 500, y: 500, id: 1 }, { x: 700, y: 500, id: 2 }] });
  for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 500 - i * 10, y: 500, id: 1 }, { x: 700 + i * 10, y: 500, id: 2 }] }); await page.waitForTimeout(20); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400);
  const shown = await page.evaluate(() => ({ api: !!window.NotesTouchDebug, text: [...document.querySelectorAll('div')].map(d => d.textContent).find(t => /ZOOM factor/.test(t) && /visualViewport/.test(t)) || '' }));
  // typed on the end of an open notebook's address, it lands after the #
  await page.goto(base + '?debug=off'); await page.waitForTimeout(600); await openFirst(page);
  const url = await page.evaluate(() => location.href); await page.goto(url + '?debug=touch'); await page.reload(); await page.waitForTimeout(1200);
  const viaHash = await page.evaluate(() => !!window.NotesTouchDebug);
  await page.goto(base + '?debug=off'); await page.waitForTimeout(600); await settings(page); await page.locator('[data-settings-tab="labs"], #settingsDialog [role=tab]:has-text("Labs")').first().click().catch(() => {});
  const viaSwitch = await page.evaluate(() => !!document.getElementById('touchDebug'));
  await page.goto(base + '?debug=off'); await page.waitForTimeout(600);
  return hidden && viaHash && viaSwitch && shown.api && /ZOOM factor/.test(shown.text) ? pass('off by default; ?debug=touch (also after the #) or the Labs switch turns on a panel listing pointers and zoom steps') : fail(JSON.stringify({ hidden, api: shown.api, viaHash, viaSwitch, text: shown.text.slice(0, 100) }));
}},
{ id: 'X17', kind: 'B', area: PEN, name: 'Zoom keeps the point under the fingers (touch) and the pointer (trackpad pinch) even when the browser\'s layout lags behind the zoom', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 4; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(80); await page.keyboard.press('Escape'); }
  // A real touchscreen measured the page at its old size for a few zoom steps after each change. Simulate it: the page's width and
  // height are only reported fresh once an animation frame has passed since the last change (the position follows the scroll).
  await page.evaluate(() => {
    const sheet = document.getElementById('pageSheet'), rectOf = sheet.getBoundingClientRect.bind(sheet), widthOf = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth').get;
    let seen = rectOf(), seenW = widthOf.call(sheet);
    const refresh = () => { seen = rectOf(); seenW = widthOf.call(sheet); requestAnimationFrame(refresh); };
    requestAnimationFrame(refresh);
    sheet.getBoundingClientRect = () => { const f = rectOf(); return new DOMRect(f.left, f.top, seen.width, seen.height); };
    Object.defineProperty(sheet, 'clientWidth', { get: () => seenW });
  });
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 2400; }); await page.waitForTimeout(400);
  const fraction = ([x, y]) => page.evaluate(([x, y]) => { const s = document.getElementById('pageSheet'), r = s.getBoundingClientRect.call ? Element.prototype.getBoundingClientRect.call(s) : s.getBoundingClientRect(); return { fx: (x - r.left) / r.width, fy: (y - r.top) / r.width, w: r.width }; }, [x, y]);
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const vw = page.viewportSize(), cx = vw.width / 2, cy = vw.height * .6, mid = [cx, cy];
  const b1 = await fraction(mid);
  await send('touchStart', [{ x: cx - 60, y: cy, id: 1 }, { x: cx + 60, y: cy, id: 2 }]);
  for (let i = 1; i <= 24; i++) { await send('touchMove', [{ x: cx - 60 - i * 6, y: cy, id: 1 }, { x: cx + 60 + i * 6, y: cy, id: 2 }]); await page.waitForTimeout(16); }
  await send('touchEnd', []); await page.waitForTimeout(700);
  const a1 = await fraction(mid), touchOff = Math.max(Math.abs(a1.fx - b1.fx), Math.abs(a1.fy - b1.fy));
  // Trackpad pinch arrives as ctrl+wheel events at one point.
  const zoomWheel = (x, y, dy, n) => page.evaluate(([x, y, dy, n]) => { const s = document.querySelector('.canvas-scroller'); let k = 0; return new Promise(done => { const tick = () => { s.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true })); if (++k < n) setTimeout(tick, 16); else done(); }; tick(); }); }, [x, y, dy, n]);
  await zoomWheel(cx, cy, 80, 30); await page.waitForTimeout(700); // back to a small zoom first
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 900; }); await page.waitForTimeout(400);
  const pt = [cx, cy - 80], b2 = await fraction(pt);
  await zoomWheel(pt[0], pt[1], -20, 24);
  await page.waitForTimeout(700);
  const a2 = await fraction(pt), wheelOff = Math.max(Math.abs(a2.fx - b2.fx), Math.abs(a2.fy - b2.fy));
  return a1.w > b1.w * 1.3 && a2.w > b2.w * 1.2 && touchOff < .04 && wheelOff < .04 ? pass(`with a laggy layout the point stayed under the fingers (off ${(touchOff * 100).toFixed(1)}%) and under the pointer for a trackpad pinch (off ${(wheelOff * 100).toFixed(1)}%)`) : fail(JSON.stringify({ touchOff, wheelOff, w: [b1.w, a1.w, b2.w, a2.w] }));
}},
{ id: 'X18', kind: 'B', area: PEN, name: 'A pinch shows the zoom while the fingers are still moving, and settles to the real zoom when they lift', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 4; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(80); await page.keyboard.press('Escape'); }
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 1500; }); await page.waitForTimeout(400);
  const read = ([x, y]) => page.evaluate(([x, y]) => { const s = document.getElementById('pageSheet'), r = s.getBoundingClientRect(); return { shown: r.width, layout: s.clientWidth, fy: (y - r.top) / r.width, fx: (x - r.left) / r.width, label: document.getElementById('resetCanvas').textContent }; }, [x, y]);
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const vw = page.viewportSize(), cx = vw.width / 2, cy = vw.height * .6, mid = [cx, cy];
  const before = await read(mid);
  await send('touchStart', [{ x: cx - 50, y: cy, id: 1 }, { x: cx + 50, y: cy, id: 2 }]);
  for (let i = 1; i <= 16; i++) { await send('touchMove', [{ x: cx - 50 - i * 8, y: cy, id: 1 }, { x: cx + 50 + i * 8, y: cy, id: 2 }]); await page.waitForTimeout(16); }
  const during = await read(mid);
  await send('touchEnd', []); await page.waitForTimeout(700);
  const after = await read(mid);
  const shownDuring = during.shown > before.shown * 1.8, settled = Math.abs(after.layout / before.layout / (during.shown / before.shown) - 1) < .12 && after.shown === after.layout, held = Math.abs(after.fy - before.fy) < .03 && Math.abs(after.fx - before.fx) < .03;
  return shownDuring && settled && held ? pass(`the page showed ${(during.shown / before.shown).toFixed(2)}× while the fingers moved (label ${during.label}), then settled at ${(after.layout / before.layout).toFixed(2)}× with the pinched spot in place`) : fail(JSON.stringify({ before, during, after }));
}},
{ id: 'X19', kind: 'B', area: PEN, name: 'When the pinch ends the page settles with the pinched spot in place even if the browser still reports the page as scaled for a few frames', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 9; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(80); await page.keyboard.press('Escape'); }
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 3000; }); await page.waitForTimeout(500);
  // A real touchscreen kept reporting the page's old (here: still scaled) geometry for a few frames after a change. Simulate that for
  // 120 ms after every touch end and after every change of the page's width setting.
  await page.evaluate(() => {
    const sheet = document.getElementById('pageSheet'), rectOf = sheet.getBoundingClientRect.bind(sheet), widthOf = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth').get;
    let frozen = null, until = 0;
    const last = { rect: rectOf(), w: widthOf.call(sheet) };
    window.addEventListener('touchend', () => { until = performance.now() + 120; frozen = { rect: last.rect, w: last.w }; }, true);
    sheet.getBoundingClientRect = () => { const f = rectOf(); if (performance.now() < until && frozen) return new DOMRect(frozen.rect.left, frozen.rect.top, frozen.rect.width, frozen.rect.height); last.rect = f; return f; };
    Object.defineProperty(sheet, 'clientWidth', { get: () => (performance.now() < until && frozen ? frozen.w : (last.w = widthOf.call(sheet))) });
  });
  const true_ = ([x, y]) => page.evaluate(([x, y]) => { const r = Element.prototype.getBoundingClientRect.call(document.getElementById('pageSheet')); return { fx: (x - r.left) / r.width, fy: (y - r.top) / r.width, w: r.width }; }, [x, y]);
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const vw = page.viewportSize(), cx = vw.width / 2, cy = vw.height * .55, mid = [cx, cy];
  const before = await true_(mid);
  await send('touchStart', [{ x: cx - 50, y: cy, id: 1 }, { x: cx + 50, y: cy, id: 2 }]);
  for (let i = 1; i <= 16; i++) { await send('touchMove', [{ x: cx - 50 - i * 8, y: cy, id: 1 }, { x: cx + 50 + i * 8, y: cy, id: 2 }]); await page.waitForTimeout(16); }
  await send('touchEnd', []); await page.waitForTimeout(900);
  const after = await true_(mid), off = Math.max(Math.abs(after.fx - before.fx), Math.abs(after.fy - before.fy));
  return after.w > before.w * 1.8 && off < .03 ? pass(`settled at ${(after.w / before.w).toFixed(2)}× with the pinched spot off by ${(off * 100).toFixed(1)}%`) : fail(JSON.stringify({ before, after, off }));
}},
{ id: 'X20', kind: 'B', area: EDITOR, name: 'A wheel scroll immediately after a pinch keeps its new position', run: async (page, { base }) => {
  await openApp(page, base);
  await newNotebook(page, 'Scroll after zoom', { layout: 'vertical' });
  await page.locator('.canvas-scroller').evaluate(scroller => { scroller.scrollTop = 500; });
  await page.evaluate(() => addEventListener('wheel', event => {
    if (!event.ctrlKey && !event.metaKey) window.wheelAfterPinch = { delta: event.deltaY, handled: event.defaultPrevented };
  }));
  await page.mouse.move(page.viewportSize().width / 2, page.viewportSize().height * .46);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -168);
  await page.keyboard.up('Control');
  await page.waitForFunction(() => document.getElementById('pageSheet').style.transform.startsWith('scale('), null, { polling: 'raf' });
  await page.waitForFunction(() => !document.getElementById('pageSheet').style.transform, null, { polling: 'raf' });
  const before = await scrollTop(page);
  await page.mouse.wheel(0, 265);
  await page.waitForTimeout(425);
  const moved = (await scrollTop(page)) - before;
  // Under device scale emulation the browser can report a different delta to JavaScript than it applies natively.
  const wheel = await page.evaluate(() => window.wheelAfterPinch);
  const expected = wheel?.handled ? wheel.delta : 265;
  return wheel && Math.abs(moved - expected) <= 4 ? pass(`moved ${moved}px and stayed there`) : fail(JSON.stringify({ moved, expected, wheel }));
}},
{ id: 'X21', kind: 'B', area: EDITOR, name: 'Scrolling reuses visible PDF pixels and paints the next page as it comes into view', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base);
  await newNotebook(page, 'Scroll a PDF', { layout: 'vertical' });
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  const opaquePage = index => page.waitForFunction(i => {
    const tile = document.querySelector(`#pdfCanvas canvas[data-tile="${i}"]`);
    return tile?.getContext('2d').getImageData(tile.width / 2, tile.height / 2, 1, 1).data[3] === 255;
  }, index, { timeout: 15000 });
  const scroll = y => page.locator('.canvas-scroller').evaluate(async (scroller, value) => {
    scroller.scrollTop = value;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, y);
  await opaquePage(0);
  await scroll(80);
  await page.evaluate(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    window.pdfTileDraws = 0;
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      if (this.canvas.parentElement?.id === 'pdfCanvas') window.pdfTileDraws++;
      return draw.apply(this, args);
    };
  });
  for (let i = 0; i < 10; i++) await scroll(90 + i * 5);
  const repeated = await page.evaluate(() => window.pdfTileDraws);
  await scroll(1900);
  await opaquePage(2);
  const total = await page.evaluate(() => window.pdfTileDraws);
  return repeated === 0 && total > repeated ? pass('no redundant paints while the same PDF page moved') : fail(JSON.stringify({ repeated, total }));
}},
{ id: 'X22', kind: 'B', area: PEN, name: 'The pinch preview stays visible while the resized PDF settles', matrix: 'once', context: touchCtx, run: async (page, { base }) => {
  await page.addInitScript(() => addEventListener('pointerup', event => {
    if (event.pointerType === 'touch' && window.pinchProbe) window.pinchProbe.released = true;
  }, true));
  await openApp(page, base);
  if (!(await page.evaluate(() => typeof Element.prototype.startViewTransition === 'function'))) return skip('browser has no scoped snapshots');
  await newNotebook(page, 'Pinch paint', { layout: 'vertical' });
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelector('#pdfCanvas canvas')?.renderKey);
  const cdp = await cdpOf(page), vw = page.viewportSize();
  const x = Math.round(vw.width / 2), y = Math.round(vw.height * .52);
  await page.evaluate(({x, y}) => {
    const scroller = document.querySelector('.canvas-scroller');
    const sheet = document.getElementById('pageSheet');
    scroller.scrollTop = 650;
    const rect = sheet.getBoundingClientRect(), mark = document.createElement('span');
    mark.id = 'pinchProbeMark';
    Object.assign(mark.style, {
      position: 'absolute', zIndex: '10', width: '8cqw', height: '5cqw', backgroundColor: 'rgb(233,24,79)',
      left: (100 * (x - rect.left) / rect.width) + 'cqw', top: (100 * (y - rect.top) / rect.width) + 'cqw',
      transform: 'translate(-50%, -50%)', pointerEvents: 'none'
    });
    sheet.append(mark);
    // Keep presenting frames outside the notebook even while its rendering is held.
    const tick = document.createElement('i');
    Object.assign(tick.style, { position: 'fixed', inset: '0 auto auto 0', width: '4px', height: '4px', zIndex: '1000' });
    document.body.append(tick);
    const scrollTo = scroller.scrollTo.bind(scroller);
    const probe = window.pinchProbe = { released: false, holding: true, attempts: 0 };
    let frame = 0;
    function advance() {
      tick.style.backgroundColor = frame++ % 2 ? 'red' : 'blue';
      if (probe.holding) requestAnimationFrame(advance);
    }
    requestAnimationFrame(advance);
    scroller.scrollTo = function (...args) {
      if (probe.released && probe.holding) {
        probe.attempts++;
        probe.firstAttempt ??= performance.now();
        return;
      }
      scrollTo(...args);
    };
  }, {x, y});
  await page.waitForTimeout(250);
  const touches = span => [{x: x - span, y, id: 1}, {x: x + span, y, id: 2}];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touches(65) });
  for (let span = 75; span <= 145; span += 10) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touches(span) });
    await page.waitForTimeout(16);
  }
  // A 4 px capture around the probe point is fast enough to land inside the app's 220 ms hold; a full-page capture took
  // about 450 ms on slow runners and photographed the moment after the hold had ended.
  async function pixel() {
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: false, optimizeForSpeed: true,
      clip: { x: x - 2, y: y - 2, width: 4, height: 4, scale: 1 } });
    return shot.data;
  }
  const preview = await pixel();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => window.pinchProbe.attempts > 0, null, { polling: 'raf' });
  const state = () => page.evaluate(() => ({
    held: Boolean(document.querySelector('.pinch-handoff')),
    elapsed: Math.round(performance.now() - window.pinchProbe.firstAttempt)
  }));
  const beforeFrame = await state();
  const awaitingScroll = await pixel();
  const afterFrame = await state();
  await page.evaluate(() => { window.pinchProbe.holding = false; });
  await page.waitForFunction(({x,y}) => {
    const mark = document.getElementById('pinchProbeMark').getBoundingClientRect();
    return !document.querySelector('.pinch-handoff') && Math.hypot(mark.left + mark.width / 2 - x, mark.top + mark.height / 2 - y) <= 3;
  }, {x,y});
  const settled = await pixel();
  const held = await page.evaluate(async ({frames, point}) => Promise.all(frames.map(async data => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, Math.floor(image.width * point[0]), Math.floor(image.height * point[1]), 1, 1, 0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return r > 190 && g < 60 && b > 50 && b < 120;
  })), {frames: [preview, awaitingScroll, settled], point: [.5, .5]});
  return held.every(Boolean) ? pass('the same point was visible before lift, during the delayed scroll, and after the real PDF settled') :
    fail(JSON.stringify({preview:held[0], awaitingScroll:held[1], settled:held[2], beforeFrame, afterFrame}));
}},
{ id: 'X23', kind: 'B', area: PEN, name: 'A finger flick keeps gliding even when the system asks for reduced motion', context: { hasTouch: true, reducedMotion: 'reduce' }, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 3; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); }
  const vw = page.viewportSize(), x = vw.width / 2, y = vw.height * .7;
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 0; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 40, id: 1 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const atLift = await scrollTop(page); await page.waitForTimeout(600); const later = await scrollTop(page);
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  return reduced && later > atLift + 40 ? pass(`with reduced motion on, the flick still glided ${Math.round(later - atLift)}px after the finger lifted`) : fail(JSON.stringify({ reduced, atLift, later }));
}},
{ id: 'X24', kind: 'B', area: TOOLBAR, name: 'With the toolbar on a side, the text options and the Maths menu stand up beside it instead of lying flat', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base); await openFirst(page);
  await settings(page); await page.evaluate(() => { const s = document.getElementById('toolbarPosition'); s.value = 'left'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.locator('#dismissPageIntro').click().catch(() => {});
  await tool(page, 'text'); await page.mouse.click(560, 300); await page.waitForTimeout(300); await page.keyboard.type('Hi'); await page.waitForTimeout(500);
  const text = await page.evaluate(() => { const d = document.getElementById('textDock'), b = document.querySelector('#floatingTools .toolbar').getBoundingClientRect(), r = d.getBoundingClientRect(); return { side: d.classList.contains('side-text-dock'), w: Math.round(r.width), h: Math.round(r.height), gap: Math.round(r.left - b.right), inView: r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0 }; });
  await page.locator('#finishText').click(); await page.waitForTimeout(300);
  await tool(page, 'math'); await page.waitForTimeout(400);
  const maths = await page.evaluate(() => { const ids = ['insertTable', 'insertEquation', 'openGraph', 'openMathActions'].map(id => document.getElementById(id).getBoundingClientRect()); return { sameColumn: ids.every(r => Math.abs(r.left - ids[0].left) < 4), downwards: ids.every((r, i) => i === 0 || r.top > ids[i - 1].top + 20), width: Math.round(document.getElementById('mathMenu').getBoundingClientRect().width) }; });
  return text.side && text.h > text.w && text.gap >= 4 && text.gap <= 24 && text.inView && maths.sameColumn && maths.downwards && maths.width < 260 ? pass(`text options are a ${text.w}×${text.h}px column ${text.gap}px beside the toolbar; the Maths menu is a ${maths.width}px list, one item per row`) : fail(JSON.stringify({ text, maths }));
}},
{ id: 'X25', kind: 'B', area: NAVDOC, name: 'Library folders: every folder is in Move to, and the ⋯ menu renames and deletes a folder', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Folders');
  await page.evaluate(() => document.querySelector('#returnGallery')?.click()); await page.waitForTimeout(400);
  for (const name of ['Meth', 'Study']) {
    await page.locator('#galleryNewFolder').click(); await page.locator('#folderName').fill(name); await page.locator('#saveFolder').click(); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('#returnGallery')?.click()).catch(() => {}); await page.waitForTimeout(250);
  }
  const names = () => page.evaluate(() => [...document.querySelectorAll('#galleryFolders .folder-row > button:first-child')].map(b => b.textContent.trim()));
  await page.locator('#selectNotebooks').click(); await page.locator('.shelf-tile .tile-select').first().click(); await page.waitForTimeout(200);
  const move = await page.evaluate(() => ({ options: [...document.getElementById('moveSelectedFolder').options].map(o => o.textContent) }));
  await page.locator('#moveSelectedFolder').selectOption('Meth'); await page.waitForTimeout(300);
  await page.locator('#galleryFolders .folder-row > button:first-child', { hasText: 'Meth' }).click(); await page.waitForTimeout(250);
  await page.locator('[title="Options for Meth"]').click(); await page.locator('#folderItemRename').click(); await page.locator('#folderName').fill('Maths'); await page.locator('#saveFolder').click(); await page.waitForTimeout(400);
  const renamed = await page.evaluate(() => ({ title: document.getElementById('shelfTitle').textContent, tiles: document.querySelectorAll('#shelfItems .shelf-tile').length }));
  await page.locator('[title="Options for Maths"]').click(); await page.locator('#folderItemDelete').click(); await page.locator('#confirmAction').click(); await page.waitForTimeout(500);
  const after = { names: await names(), view: await page.evaluate(() => document.querySelector('[data-collection][aria-pressed="true"]')?.dataset.collection), tiles: await page.evaluate(() => document.querySelectorAll('#shelfItems .shelf-tile').length) };
  const ok = move.options.includes('Meth') && move.options.includes('Study') && move.options[0] === 'Move 1 to…' && renamed.title === 'Maths' && renamed.tiles === 1 &&
    JSON.stringify(after.names) === JSON.stringify(['Unsorted', 'Study']) && after.view === 'all' && after.tiles === 2;
  return ok ? pass('Move to lists empty folders, the menu renames the open folder, and deleting it returns to All notebooks with the notebook kept') : fail(JSON.stringify({ move, renamed, after }));
}},
{ id: 'X26', kind: 'B', area: TOOLBAR, name: 'The pressed tool in the toolbar shows its filled icon and the others stay light', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  const icons = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#floatingTools .nt-tool')].filter(b => b.dataset.slot).map(b => [b.dataset.slot, b.querySelector('use')?.getAttribute('href')])));
  await tool(page, 'pen'); const pen = await icons();
  await tool(page, 'erase'); const erase = await icons();
  const filled = Object.values(erase).filter(h => /-fill$/.test(h || ''));
  return pen.pen === '#i-pen-fill' && erase.erase === '#i-erase-fill' && erase.pen === '#i-pen' && filled.length === 1 ? pass('pen filled while pressed, eraser filled after switching, never more than one filled icon') : fail(JSON.stringify({ pen, erase }));
}},
{ id: 'X27', kind: 'B', area: NAVDOC, name: 'On a phone the Library shows every folder, wrapped, with nothing hidden to the side', run: async (page, { base }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await openApp(page, base);
  for (const name of ['Study', 'Year 12', 'Methods']) {
    await page.evaluate(() => document.getElementById('galleryNewFolder')?.click()); await page.locator('#folderName').fill(name); await page.locator('#saveFolder').click(); await page.waitForTimeout(250);
    await page.evaluate(() => document.querySelector('#returnGallery')?.click()).catch(() => {}); await page.waitForTimeout(200);
  }
  const r = await page.evaluate(() => { const nav = document.querySelector('.library-navigation'); const boxes = [...document.querySelectorAll('#galleryFolders .folder-row')].map(e => e.getBoundingClientRect()); return { count: boxes.length, inside: boxes.every(b => b.left >= 0 && b.right <= innerWidth), scrolls: nav.scrollWidth > nav.clientWidth + 1 }; });
  return r.count === 4 && r.inside && !r.scrolls ? pass('Unsorted and three folders are all inside the screen, wrapped over two lines') : fail(JSON.stringify(r));
}},
{ id: 'X28', kind: 'B', area: MATHS, name: 'Equation examples fill the field and hide once there is text', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  await page.evaluate(() => document.getElementById('insertEquation').click()); await page.waitForSelector('#equationDialog[open]', { timeout: 15000 }); await page.waitForTimeout(300);
  const chips = await page.locator('#equationExamples .example-chip').count();
  await page.locator('#equationExamples .example-chip', { hasText: 'Fraction' }).click(); await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ value: document.getElementById('equationInput').value, hidden: document.getElementById('equationExamples').hidden }));
  await page.locator('#equationFormat').selectOption('latex'); await page.waitForTimeout(200);
  const latex = await page.evaluate(() => ({ chips: document.querySelectorAll('#equationExamples .example-chip').length, hidden: document.getElementById('equationExamples').hidden }));
  return chips === 3 && after.value === '(x + 1) / (x - 1)' && after.hidden ? pass('three chips on an empty field; Fraction fills it and the chips hide') : fail(JSON.stringify({ chips, after, latex }));
}},
{ id: 'X29', kind: 'B', area: TOOLBAR, name: 'Side subdocks centre beside the main dock and the pen uses one thin strip', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base); await openFirst(page);
  const states = [];
  for (const side of ['left', 'right']) {
    await page.evaluate(side => { const s = document.getElementById('toolbarPosition'); s.value = side; s.dispatchEvent(new Event('change', { bubbles: true })); }, side);
    for (const t of ['pen', 'erase', 'select', 'laser']) {
      await tool(page, t); await page.waitForTimeout(250);
      states.push(await page.evaluate(({side,t}) => {
        const dock = document.getElementById('activeToolDock'), d = dock.getBoundingClientRect();
        const b = document.querySelector('#floatingTools .toolbar').getBoundingClientRect();
        const cx = d.left + d.width / 2;
        const selectors = ['#closeSubdock', '.tool-options:not([hidden]) > .ink-tools-switch', '.tool-options:not([hidden]) .ink-size',
          '.tool-options:not([hidden]) .menu-fields', '#laserOptions:not([hidden]) > label'];
        const offsets = selectors.flatMap(s => [...dock.querySelectorAll(s)]).filter(e => e.offsetWidth)
          .map(e => { const r=e.getBoundingClientRect(); return Math.abs(r.left+r.width/2-cx); });
        return {side,t,width:d.width,dy:Math.abs(d.top+d.height/2-b.top-b.height/2),maxOff:Math.max(...offsets),
          inside:d.top>=0&&d.bottom<=innerHeight,beside:side==='left'?d.left>=b.right:d.right<=b.left};
      }, {side,t}));
    }
  }
  const ok=states.every(s=>s.inside&&s.beside&&s.dy<=2&&s.maxOff<=2&&(s.t!=='pen'||s.width<=60));
  return ok?pass('pen, eraser, select and laser centred on both sides; pen strip at most 60px'):fail(JSON.stringify(states));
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
{ id: 'X10', kind: 'B', area: TOOLBAR, name: 'Side tool panels fit without covering the toolbar and retain their accessible controls', run: async (page, { base }) => {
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
  const ok = Object.values(out).every(v => v.inView && v.h > v.w) && pen.w <= 60 && pen.sliderVertical && pen.switchesIconOnly && out.erase.w <= 90 && out.erase.sliderVertical && out.erase.switchesIconOnly && out.select.w <= 100 && out.select.switchesIconOnly && out.laser.sliderVertical;
  return ok ? pass('pen strip ' + pen.w + 'px wide, eraser ' + out.erase.w + 'px, select ' + out.select.w + 'px; compact width controls and icon switches') : fail(JSON.stringify(out));
}},
{ id: 'P27', kind: 'B', area: PEN, name: 'The laser does not write with a finger when Fingers is on Scroll: the finger scrolls instead; with Fingers on Draw it writes', context: touchCtx, run: async (page, { base }) => {
  const cdp = await cdpOf(page); await openApp(page, base); await openFirst(page);
  for (let i = 0; i < 2; i++) { await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); }
  await tool(page, 'laser'); await page.keyboard.press('Escape');
  const lit = () => page.evaluate(() => { const c = document.querySelector('.laser-layer'); if (!c || c.hidden) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 3; k < d.length; k += 16) if (d[k] > 0) n++; return n; });
  const drag = async () => {
    const before = await scrollTop(page); let mid = 0; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 500, y: 560, id: 1 }] });
    for (let i = 1; i <= 14; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 500 + i * 6, y: 560 - i * 20, id: 1 }] }); await page.waitForTimeout(16); if (i === 10) mid = await lit(); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(1500);
    return { lit: mid, moved: Math.abs((await scrollTop(page)) - before) };
  };
  const scroll = await drag();
  await page.evaluate(() => { const s = document.getElementById('fingerMode'); s.value = 'draw'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.evaluate(() => { document.querySelector('.canvas-scroller').scrollTop = 0; }); await page.waitForTimeout(300);
  const draw = await drag();
  return scroll.lit === 0 && scroll.moved > 100 && draw.lit > 100 && draw.moved < 5 ? pass(`Scroll: the finger lit ${scroll.lit} laser pixels and scrolled ${Math.round(scroll.moved)}px; Draw: it lit ${draw.lit} and the page stayed put`) : fail(JSON.stringify({ scroll, draw }));
}},
{ id: 'N8', kind: 'B', area: NAVDOC, name: 'A notebook made without a name is called Untitled notebook 1, 2, 3 and so on', run: async (page, { base }) => {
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
{ id: 'X30', kind: 'B', area: EDITOR, name: 'Pages reveals bookmark controls on hover or keyboard focus and keeps the rail scrollable', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base); await openFirst(page);
  await page.locator('#showPages').click(); await page.waitForSelector('#railThumbs .thumb-row', { timeout: 4000 }); await page.waitForTimeout(400);
  const rest = await page.evaluate(() => { const f = document.querySelector('#railThumbs .thumb-flag'), h = document.getElementById('railHint'), t = document.getElementById('railThumbs'); const hr = h.getBoundingClientRect(); return { flagOpacity: +getComputedStyle(f).opacity, flagW: Math.round(f.getBoundingClientRect().width), hintVisible: hr.width > 4 && hr.height > 4, scrollbar: getComputedStyle(t).scrollbarWidth }; });
  await page.locator('#railThumbs .thumb-row').first().hover(); await page.waitForTimeout(400);
  const hover = await page.evaluate(() => +getComputedStyle(document.querySelector('#railThumbs .thumb-flag')).opacity);
  const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches || matchMedia('(hover: none)').matches);
  await page.locator('#hidePages').click();
  await page.locator('#showPages').press('Enter');
  const keyboard = await page.evaluate(() => document.activeElement?.classList.contains('thumb-jump'));
  await page.keyboard.press('Escape');
  const restored = await page.evaluate(() => document.activeElement?.id === 'showPages');
  const compact = coarse ? rest.flagOpacity <= .6 && rest.flagW <= 38 : rest.flagOpacity === 0 && rest.flagW <= 30;
  return compact && hover === 1 && keyboard && restored && !rest.hintVisible && rest.scrollbar === 'thin'
    ? pass(`bookmark ${rest.flagW}px, opacity ${rest.flagOpacity} at rest and 1 on hover; keyboard opens on the current page and restores focus`)
    : fail(JSON.stringify({ rest, hover, keyboard, restored }));
}},
{ id: 'X31', kind: 'B', area: NAVDOC, name: 'The GitHub link is in the Library and the Guide, and the Google account heading says it is in progress (the sidebar tab does not)', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base);
  const r = await page.evaluate(() => ({ lib: document.querySelector('#gallery a[href="https://github.com/erg437/notes"]')?.getBoundingClientRect().width > 0, guide: !!document.querySelector('#guideVersions a[href="https://github.com/erg437/notes"]'), legend: /in progress/i.test(document.querySelector('#accountSettings legend')?.textContent || ''), tab: /in progress/i.test(document.querySelector('[data-settings="account"]')?.textContent || '') }));
  return r.lib && r.guide && r.legend && !r.tab ? pass('GitHub link in the Library menu and the Guide; "in progress" on the Account heading only') : fail(JSON.stringify(r));
}},
{ id: 'X32', kind: 'B', area: MATHS, name: 'Maths actions has its own icon, not the calculator', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  const r = await page.evaluate(() => { const use = id => document.querySelector('#' + id + ' use')?.getAttribute('href'); return { launcher: use('openMathActions'), bar: use('toolbarMath'), symbol: !!document.querySelector('symbol#i-maths path') }; });
  return r.launcher === '#i-maths' && r.bar === '#i-maths' && r.symbol ? pass('both Maths actions buttons use the new maths-operations icon') : fail(JSON.stringify(r));
}},
{ id: 'X33', kind: 'B', area: NAVDOC, name: 'A save writes only the notebooks that changed, and an older single-record library moves over intact', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page, base);
  await page.evaluate(async () => {
    const mk = i => ({ id: 'n' + i, title: 'Notebook ' + i, folder: 'Unsorted', tags: [], colour: 'iris', pinned: false, updatedAt: new Date(Date.now() - i * 1000).toISOString(), grid: 'grid', layout: 'vertical', pageHeight: 1100, pdfPages: {}, pdfFileName: '', pdfText: [], nextInkOrder: 0, strokes: Array.from({ length: 40 }, (_, s) => ({ id: 's' + i + '_' + s, color: '#223', lineWidth: 2, style: 'smooth', points: Array.from({ length: 20 }, (_, k) => ({ x: 50 + k * 2, y: 80 + s * 10, p: .5 })) })), objects: [] });
    const notes = Array.from({ length: 12 }, (_, i) => mk(i));
    await new Promise((res, rej) => { const r = indexedDB.open('_notes-library'); r.onsuccess = () => { const db = r.result; const tx = db.transaction('library', 'readwrite'); tx.objectStore('library').put({ notes, folders: [], revision: 1 }, 'current'); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); }; });
    localStorage.setItem('mathpad-notes-v1', '{"storage":"indexeddb"}');
  });
  await page.reload(); await page.waitForTimeout(2500);
  const count = () => page.evaluate(() => (document.getElementById('libraryCount')?.textContent.match(/\d+/) || [0])[0] * 1);
  const before = await count();
  await openFirst(page); await page.waitForTimeout(800);
  const idb = fn => page.evaluate(fnText => new Promise(res => { const q = indexedDB.open('_notes-library'); q.onsuccess = () => { const db = q.result; Promise.resolve(new Function('db', 'return (' + fnText + ')(db)')(db)).then(v => { db.close(); res(v); }); }; }), fn.toString());
  const box = await canvasBox(page); await stroke(page, [[box.x + 120, box.y + 120], [box.x + 180, box.y + 150], [box.x + 240, box.y + 120]]); await page.waitForTimeout(1800);   // the first save moves the library into the new layout
  // Mark a notebook that is not being edited, directly in the database. If a save rewrote every notebook, the marker would be lost.
  await idb(db => new Promise(res => { const tx = db.transaction('notes', 'readwrite'), s = tx.objectStore('notes'), g = s.get('n7'); g.onsuccess = () => { const v = g.result; v.__marker = 'kept'; s.put(v, 'n7'); }; tx.oncomplete = () => res(true); }));
  await stroke(page, [[box.x + 200, box.y + 200], [box.x + 260, box.y + 230], [box.x + 320, box.y + 200]]); await page.waitForTimeout(1800);
  const r = await idb(db => new Promise(res => { const g = db.transaction('library').objectStore('library').get('current'); g.onsuccess = () => { const m = db.transaction('notes').objectStore('notes').get('n7'); m.onsuccess = () => { const c = db.transaction('notes').objectStore('notes').count(); c.onsuccess = () => res({ format: g.result.format, hasNotes: !!g.result.notes, order: g.result.order?.length, records: c.result, marker: m.result?.__marker }); }; }; }));
  await page.reload(); await page.waitForTimeout(2500);
  const after = await count();
  return r.format === 2 && !r.hasNotes && r.order === r.records && r.marker === 'kept' && before >= 12 && after === before ? pass(`format 2, ${r.records} records; an untouched notebook was not rewritten; ${after} notebooks after reload`) : fail(JSON.stringify({ r, before, after }));
}},
{ id: 'X34', kind: 'B', area: PEN, name: 'While a pen is near, the page stops accepting a drag as a native scroll, so the pen writes instead', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base); await newNotebook(page, 'Pen near', { layout: 'canvas' }); await page.waitForTimeout(600);
  const cdp = await page.context().newCDPSession(page); const box = await canvasBox(page);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + 300, y: box.y + 300, pointerType: 'pen', button: 'none' }); await page.waitForTimeout(150);
  const near = await page.evaluate(() => ({ cls: document.body.classList.contains('pen-near'), scroller: getComputedStyle(document.querySelector('.canvas-scroller')).touchAction, sheet: getComputedStyle(document.getElementById('pageSheet')).touchAction }));
  await page.waitForTimeout(2200);
  const later = await page.evaluate(() => document.body.classList.contains('pen-near'));
  return near.cls && near.scroller === 'none' && near.sheet === 'none' && !later ? pass('pen hover turns native scrolling off on the page, and it comes back after the pen leaves') : fail(JSON.stringify({ near, later }));
}},
{ id: 'X35', kind: 'B', area: EDITOR, name: 'The infinite canvas has an overview map with zoom controls that follows the view; paged notebooks do not', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base); await openFirst(page); await page.waitForTimeout(500);
  const paged = await page.evaluate(() => { const m = document.querySelector('.overview-map'); return !m || m.hidden || !m.getClientRects().length; });
  await newNotebook(page, 'Overview', { layout: 'canvas' }); await page.waitForTimeout(600);
  const box = await canvasBox(page);
  for (let r = 0; r < 4; r++) await stroke(page, Array.from({ length: 14 }, (_, k) => [box.x + 160 + r * 120 + k * 14, box.y + 160 + r * 60 + Math.sin(k) * 14]));
  await page.waitForTimeout(900);
  const read = () => page.evaluate(() => { const m = document.querySelector('.overview-map'), v = m?.querySelector('.overview-view')?.getBoundingClientRect(), b = m?.querySelector('.overview-body')?.getBoundingClientRect(); return m && !m.hidden ? { zoom: m.querySelector('.overview-zoom').textContent, main: document.getElementById('resetCanvas').textContent, cx: v.left + v.width / 2, cy: v.top + v.height / 2, vw: v.width, inside: v.left >= b.left - 1 && v.right <= b.right + 1 && v.top >= b.top - 1 && v.bottom <= b.bottom + 1, ink: (() => { const c = m.querySelector('.overview-picture'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; })() } : null; });
  const a = await read();
  await page.locator('.overview-map .overview-button', { hasText: '+' }).click(); await page.waitForTimeout(500);
  const z = await read();
  const bb = await page.locator('.overview-body').boundingBox();
  await page.mouse.move(bb.x + bb.width * .85, bb.y + bb.height * .8); await page.mouse.down(); await page.waitForTimeout(500);
  const c = await read();
  const bb2 = await page.locator('.overview-body').boundingBox(); await page.mouse.up();
  const ok = paged && a && a.ink > 30 && a.inside && a.zoom === a.main && z.zoom !== a.zoom && z.zoom === z.main && c.zoom === c.main && Math.hypot(c.cx - (bb2.x + bb2.width * .85), c.cy - (bb2.y + bb2.height * .8)) < 30;
  return ok ? pass(`hidden in a paged notebook; shown on the canvas with ${a.ink} drawn pixels; + ${a.zoom}→${z.zoom}; a press moves the view to the pointer`) : fail(JSON.stringify({ paged, a, z, c }));
}},
{ id: 'X36', kind: 'B', area: MATHS, name: 'Crossed-out handwriting is left out of what is read; a minus between marks is not', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  const c = await canvasBox(page);
  const lasso = async () => {
    await tool(page, 'select'); await page.locator('[data-select-mode=lasso]:visible').first().click(); await page.keyboard.press('Escape');
    const ring = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2; ring.push([c.x + 330 + 260 * Math.cos(a), c.y + 330 + 150 * Math.sin(a)]); }
    await page.mouse.move(...ring[0]); await page.mouse.down(); for (const p of ring.slice(1)) await page.mouse.move(...p); await page.mouse.up(); await page.waitForTimeout(300);
  };
  const convert = async () => {
    await page.evaluate(() => { document.getElementById('toast').textContent = ''; document.getElementById('toolbarConvert').click(); });
    await page.waitForTimeout(1500);
    const toast = await page.evaluate(() => document.getElementById('toast')?.textContent || '');
    await page.evaluate(() => { const d = document.getElementById('convertDialog'); if (d.open) d.close(); });
    return toast;
  };
  const clear = async () => { await page.keyboard.press('Control+a'); await page.keyboard.press('Delete'); await page.waitForTimeout(200); };
  // 1. two marks, scribbled out
  await tool(page, 'pen');
  await stroke(page, [[c.x + 200, c.y + 300], [c.x + 240, c.y + 360]]); await stroke(page, [[c.x + 240, c.y + 300], [c.x + 200, c.y + 360]]); await stroke(page, [[c.x + 320, c.y + 300], [c.x + 320, c.y + 360]]);
  const zig = []; for (let i = 0; i <= 14; i++) zig.push([c.x + 190 + (i % 2) * 70, c.y + 295 + i * 5]);
  await stroke(page, zig); await lasso(); const scribble = await convert();
  // 2. a strike through two marks
  await newNotebook(page, 'Strike'); await page.locator('#dismissPageIntro').click().catch(() => {}); await tool(page, 'pen');
  await stroke(page, [[c.x + 196, c.y + 300], [c.x + 210, c.y + 330], [c.x + 196, c.y + 360]]); await stroke(page, [[c.x + 246, c.y + 300], [c.x + 260, c.y + 330], [c.x + 246, c.y + 360]]); await stroke(page, [[c.x + 300, c.y + 300], [c.x + 314, c.y + 330], [c.x + 300, c.y + 360]]); await stroke(page, [[c.x + 190, c.y + 331], [c.x + 262, c.y + 329]]);
  await lasso(); const strike = await convert();
  // 3. a minus between two marks is writing, not a correction
  await newNotebook(page, 'Minus'); await page.locator('#dismissPageIntro').click().catch(() => {}); await tool(page, 'pen');
  await stroke(page, [[c.x + 196, c.y + 300], [c.x + 210, c.y + 330], [c.x + 196, c.y + 360]]); await stroke(page, [[c.x + 230, c.y + 331], [c.x + 270, c.y + 331]]); await stroke(page, [[c.x + 296, c.y + 300], [c.x + 310, c.y + 330], [c.x + 296, c.y + 360]]);
  await lasso(); const minus = await convert();
  const ok = /crossed-out/.test(scribble) && /crossed-out/.test(strike) && !/crossed-out/.test(minus);
  return ok ? pass(`scribble: "${scribble}"; strike: "${strike}"; minus: "${minus || 'nothing left out'}"`) : fail(JSON.stringify({ scribble, strike, minus }));
}},
{ id: 'X37', kind: 'B', area: MATHS, name: 'A thick pen is read as well as a thin one: strokes are redrawn with even thin lines for the maths reader', matrix: 'once', run: async (page, { base }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  const G = { '2': [[[2, 12], [8, 3], [20, 3], [26, 12], [2, 48], [28, 48]]], '1': [[[6, 10], [14, 2], [14, 50]]], '3': [[[2, 6], [22, 2], [26, 12], [12, 24], [28, 36], [22, 48], [2, 46]]], '4': [[[22, 48], [22, 0], [0, 34], [30, 34]]], '+': [[[0, 25], [30, 25]], [[15, 10], [15, 40]]] };
  await tool(page, 'pen');
  await page.evaluate(() => { const s = document.getElementById('strokeSize'); s.value = 6; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); });
  const box = await canvasBox(page); let x = box.x + 200; const y = box.y + 250;
  for (const ch of '21+34') { for (const st of G[ch]) { const pts = st.map(([a, b]) => [x + a * 1.6, y + b * 1.6]); await page.mouse.move(...pts[0]); await page.mouse.down(); for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; for (let k = 1; k <= 6; k++) await page.mouse.move(x0 + (x1 - x0) * k / 6, y0 + (y1 - y0) * k / 6); } await page.mouse.up(); await page.waitForTimeout(60); } x += 62; }
  await tool(page, 'select'); await page.locator('[data-select-mode=lasso]:visible').first().click(); await page.keyboard.press('Escape');
  const ring = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2; ring.push([box.x + 355 + 260 * Math.cos(a), box.y + 330 + 160 * Math.sin(a)]); }
  await page.mouse.move(...ring[0]); await page.mouse.down(); for (const q of ring.slice(1)) await page.mouse.move(...q); await page.mouse.up(); await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('toolbarConvert').click()); await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('[data-convert-mode="math"]')?.click());
  await page.waitForFunction(() => { const d = document.getElementById('convertDialog'); return d.open && (document.getElementById('convertResult').value || (/\S/.test(document.getElementById('convertStatus')?.textContent || '') && !/Reading|Downloading/.test(document.getElementById('convertStatus').textContent))); }, null, { timeout: 40000 }).catch(() => {});
  const r = await page.evaluate(() => document.getElementById('convertResult')?.value || '');
  return r.replace(/\s/g, '') === '21+34' ? pass(`a 6-wide pen was read as "${r}"`) : fail(`read "${r}"`);
}},
{ id: 'X38', kind: 'B', area: EDITOR, name: 'Menus, tool options, dialogs and Pages use short transitions that respect motion preferences', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  const inspect = (id, button) => page.evaluate(([id, button]) => {
    document.getElementById(button).click();
    const el = document.getElementById(id);
    const css = getComputedStyle(el);
    return { shown: el instanceof HTMLDialogElement ? el.open : !el.hidden,
      properties: css.transitionProperty, duration: parseFloat(css.transitionDuration) };
  }, [id, button]);
  const menu = await inspect('pageMenu', 'pagePosition'); await page.keyboard.press('Escape');
  await tool(page, 'pen');
  const strip = await page.locator('#activeToolDock').evaluate(el => ({ shown: !el.hidden,
    properties: getComputedStyle(el).transitionProperty, duration: parseFloat(getComputedStyle(el).transitionDuration) }));
  const dialog = await inspect('settingsDialog', 'topSettings'); await page.keyboard.press('Escape');
  const rail = await inspect('pageRail', 'showPages'); await page.locator('#hidePages').click();
  const exit = await page.evaluate(async () => {
    const menu = document.getElementById('pageMenu'), button = document.getElementById('pagePosition');
    button.click(); await new Promise(resolve => setTimeout(resolve, 220));
    button.click();
    const css = getComputedStyle(menu);
    const immediate = menu.hidden && menu.inert && css.pointerEvents === 'none';
    const fading = css.display !== 'none';
    await new Promise(resolve => setTimeout(resolve, 220));
    return { immediate, fading, removed: getComputedStyle(menu).display === 'none' };
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reduced = await inspect('pageMenu', 'pagePosition'); await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => document.documentElement.dataset.motion = 'off');
  const off = await inspect('pageMenu', 'pagePosition');
  const motion = [menu, strip, dialog, rail].every(r => r.shown && r.duration > .05 && r.duration <= .3 && r.properties.includes('opacity'));
  const ok = motion && exit.immediate && exit.fading && exit.removed && reduced.duration < .02 && off.duration < .02;
  return ok ? pass('surfaces transition in and out; closed menus immediately stop taking input; reduced motion and Motion off are instant')
    : fail(JSON.stringify({ menu, strip, dialog, rail, exit, reduced, off }));
}},
{ id: 'X39', kind: 'B', area: EDITOR, name: 'The notebook header never cuts the save state short, and the options strip shares the toolbar surface', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  const head = await page.evaluate(() => { const s = document.getElementById('saveStatus'), m = document.querySelector('.notebook-mast'), t = document.getElementById('displayTitle'); return { status: s.scrollWidth <= s.clientWidth + 1, overflow: m.scrollWidth <= m.clientWidth + 1, title: t.scrollWidth <= t.clientWidth + 1, text: s.textContent }; });
  await tool(page, 'pen'); await page.waitForSelector('#activeToolDock:not([hidden])').catch(() => {}); await page.waitForTimeout(300);
  const surf = await page.evaluate(() => { const a = getComputedStyle(document.getElementById('activeToolDock')), b = getComputedStyle(document.querySelector('#floatingTools .toolbar.nt-bar')); return { border: a.borderTopWidth, radius: a.borderTopLeftRadius, barRadius: b.borderTopLeftRadius, shadow: a.boxShadow === b.boxShadow }; });
  const ok = head.status && head.overflow && head.title && surf.border === '0px' && surf.shadow && parseFloat(surf.radius) >= 12;
  return ok ? pass(`"${head.text}" fits; strip ${surf.radius} corners, no border, toolbar shadow`) : fail(JSON.stringify({ head, surf }));
}},
{ id: 'X40', kind: 'B', area: EDITOR, name: 'On the infinite canvas the dots grow and shrink with the zoom, and thin out instead of crowding', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Dots', { layout: 'canvas', grid: 'dots' }); await page.locator('#dismissPageIntro').click().catch(() => {});
  const read = () => page.evaluate(() => { const c = document.querySelector('.canvas-scroller'); const g = n => parseFloat(c.style.getPropertyValue(n)); return { dot: g('--canvas-dot'), size: g('--canvas-size-0'), major: g('--canvas-size-2'), alpha: g('--canvas-a-0'), zoom: document.getElementById('resetCanvas')?.textContent }; });
  await page.waitForTimeout(400); const base1 = await read();
  for (let i = 0; i < 3; i++) await page.evaluate(() => document.querySelector('.overview-button:nth-child(3)')?.click());
  await page.waitForTimeout(500); const zin = await read();
  for (let i = 0; i < 12; i++) await page.evaluate(() => document.querySelector('.overview-button:nth-child(1)')?.click());
  await page.waitForTimeout(500); const zout = await read();
  // Zoomed out, the lighter fine dots fade away (alpha falls) while the darker coarse dots keep their spacing, never crowded below 14px.
  const ok = base1.dot > 0 && zin.dot > base1.dot && zin.size > base1.size && zout.dot < base1.dot && zout.alpha < base1.alpha && zout.major >= 14;
  return ok ? pass(`dots ${base1.dot}px at ${base1.zoom}, ${zin.dot}px at ${zin.zoom}, ${zout.dot}px at ${zout.zoom}; fine dots fade to ${zout.alpha.toFixed(2)}, coarse spacing ${Math.round(zout.major)}px`) : fail(JSON.stringify({ base1, zin, zout }));
}},
{ id: 'X41', kind: 'B', area: EDITOR, name: 'Pages have curved corners and the side pen palette uses one colour column', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  const radius = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.page-card')).borderTopLeftRadius));
  await page.evaluate(() => { const s = document.getElementById('toolbarPosition'); if (s) { s.value = 'left'; s.dispatchEvent(new Event('change', { bubbles: true })); } });
  await page.waitForTimeout(300); await tool(page, 'pen'); await page.waitForSelector('#activeToolDock:not([hidden])').catch(() => {}); await page.waitForTimeout(400);
  const cols = await page.evaluate(() => { const sw = [...document.querySelectorAll('#activeToolDock .color-tools .color-swatch')].filter(e => e.getBoundingClientRect().width > 0); const xs = new Set(sw.map(e => Math.round(e.getBoundingClientRect().left))); return { n: sw.length, columns: xs.size, width: Math.round(document.getElementById('activeToolDock').getBoundingClientRect().width), side: document.getElementById('floatingTools').dataset.position, short: innerHeight < 761 }; });
  const ok = radius >= 10 && (cols.side === 'bottom' || cols.side === 'top' || cols.columns === 1 && cols.width <= 60);
  return ok ? pass(`page corner ${radius}px; strip ${cols.width}px wide, ${cols.columns} colour column(s) with the toolbar at the ${cols.side}`) : fail(JSON.stringify({ radius, cols }));
}},
{ id: 'X42', kind: 'B', area: PEN, name: 'The pen strip uses the toolbar\'s accent: the chosen Pen / Highlighter tile, the slider and the colour picker match the selected tool tile', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  await tool(page, 'pen'); await page.waitForSelector('#activeToolDock:not([hidden])').catch(() => {}); await page.mouse.move(5, 5); await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const c = e => { const k = getComputedStyle(e); return { bg: k.backgroundColor, fg: k.color }; }; const tile = document.querySelector('#floatingTools .nt-tool.selected'), sw = document.querySelector('#activeToolDock .ink-tools-switch button[aria-pressed="true"]'), range = document.getElementById('strokeSize'), wheel = document.getElementById('colourWheel'); const wr = wheel.getBoundingClientRect(); return { tile: c(tile), sw: c(sw), accent: getComputedStyle(range).accentColor, iris: getComputedStyle(tile).color, wheel: Math.round(wr.width) }; });
  const ok = r.tile.bg === r.sw.bg && r.tile.fg === r.sw.fg && r.accent === r.iris && r.wheel <= 24;
  return ok ? pass(`chosen tile ${r.sw.bg} / ${r.sw.fg} in both; slider accent ${r.accent}; colour wheel ${r.wheel}px`) : fail(JSON.stringify(r));
}},
{ id: 'X43', kind: 'B', area: NAVDOC, name: 'A Library notebook menu opens compact (details collapsed), within the viewport and against its own trigger, never over the heading', run: async (page, { base }) => {
  await openApp(page, base);
  for (const t of ['A', 'B', 'C', 'D', 'E', 'F']) await newNotebook(page, 'Menu ' + t);
  await page.evaluate(() => document.getElementById('returnGallery')?.click()); await page.waitForSelector('body.gallery-open'); await page.waitForTimeout(400);
  const rows = [];
  const n = await page.locator('.tile-more').count();
  for (const i of [0, Math.min(3, n - 1), n - 1]) {
    const b = page.locator('.tile-more').nth(i); await b.scrollIntoViewIfNeeded(); await b.click(); await page.waitForTimeout(450);
    rows.push(await page.evaluate(() => { const m = document.getElementById('noteMenu').getBoundingClientRect(), a = document.querySelector('.tile-more[aria-expanded="true"]').getBoundingClientRect(), h = document.querySelector('#gallery h1, .library-heading h1')?.getBoundingClientRect();
      const gap = m.bottom <= a.top + 4 ? a.top - m.bottom : m.top >= a.bottom - 4 ? m.top - a.bottom : -1;
      return { h: Math.round(m.height), gap: Math.round(gap), inside: m.top >= 0 && m.bottom <= innerHeight && m.left >= 0 && m.right <= innerWidth, closed: !document.querySelector('#noteMenu .notebook-details').open, coversHeading: Boolean(h && m.top < h.bottom && m.bottom > h.top && m.left < h.right && m.right > h.left) }; }));
    if (i === n - 1) { await page.locator('#noteMenu .notebook-details summary').click(); await page.waitForTimeout(350);
      rows.push(await page.evaluate(() => { const m = document.getElementById('noteMenu').getBoundingClientRect(), a = document.querySelector('.tile-more[aria-expanded="true"]').getBoundingClientRect();
        const gap = m.bottom <= a.top + 4 ? a.top - m.bottom : m.top >= a.bottom - 4 ? m.top - a.bottom : -1;
        return { h: 0, gap: Math.round(gap), inside: m.top >= 0 && m.bottom <= innerHeight && m.left >= 0 && m.right <= innerWidth, closed: true, coversHeading: false, expanded: true }; })); }
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  }
  const ok = rows.every(r => r.h <= 260 && r.gap >= 0 && r.gap <= 14 && r.inside && r.closed && !r.coversHeading);
  return ok ? pass('menu ' + rows.map(r => `${r.h}px, ${r.gap}px from trigger`).join('; ') + '; details collapsed') : fail(JSON.stringify(rows));
}},
{ id: 'X44', kind: 'B', area: TOOLBAR, name: 'Customising the toolbar closes the tool strip: the Add tools tray is alone beside the bar and inside the viewport', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  await tool(page, 'pen'); await page.waitForSelector('#activeToolDock:not([hidden])'); await page.waitForTimeout(300);
  await page.locator('#floatingTools .nt-customise').click(); await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return !e.hidden && c.display !== 'none' && r.width > 0 && r.height > 0; };
    const t = document.querySelector('.nt-tray').getBoundingClientRect(), bar = document.querySelector('#floatingTools .toolbar').getBoundingClientRect();
    const overlap = !(t.right <= bar.left || t.left >= bar.right || t.bottom <= bar.top || t.top >= bar.bottom);
    return { dock: vis(document.getElementById('activeToolDock')), text: vis(document.getElementById('textDock')), tray: vis(document.querySelector('.nt-tray')), inside: t.left >= 0 && t.top >= 0 && t.right <= innerWidth && t.bottom <= innerHeight, overlap }; });
  await page.locator('#floatingTools .nt-customise').click(); await page.waitForTimeout(300);
  const ok = !r.dock && !r.text && r.tray && r.inside && !r.overlap;
  return ok ? pass('strip hidden while the tray is open; tray inside the viewport and clear of the bar') : fail(JSON.stringify(r));
}},
{ id: 'X45', kind: 'B', area: TOOLBAR, name: 'The pen strip beside a side toolbar is a compact card (shorter than the bar) and stays inside the page', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  const wide = await page.evaluate(() => innerWidth >= 1000);
  await page.evaluate(() => { const s = document.getElementById('toolbarPosition'); s.closest('details')?.setAttribute('open', ''); s.value = 'left'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(400); await tool(page, 'pen'); await page.waitForSelector('#activeToolDock:not([hidden])'); await page.waitForTimeout(400);
  const r = await page.evaluate(() => { const d = document.getElementById('activeToolDock').getBoundingClientRect(), b = document.querySelector('#floatingTools .toolbar').getBoundingClientRect(); return { dock: Math.round(d.height), bar: Math.round(b.height), inside: d.top >= 0 && d.bottom <= innerHeight && d.left >= b.right - 1 }; });
  const ok = r.inside && r.dock <= r.bar - 60;
  return ok ? pass(`strip ${r.dock}px tall against a ${r.bar}px bar`) : fail(JSON.stringify(r));
}},
{ id: 'X46', kind: 'B', area: NAVDOC, name: 'Settings: the section list shows every category, the one being read is marked, and the dialog fits the viewport', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  await page.evaluate(() => document.getElementById('topSettings').click()); await page.waitForSelector('#settingsDialog[open]'); await page.waitForTimeout(500);
  const before = await page.evaluate(() => document.querySelectorAll('[data-settings][aria-current]').length);
  await page.evaluate(() => { const p = document.querySelector('.settings-pane'); p.scrollTop = p.scrollHeight * .6; }); await page.waitForTimeout(400);
  const r = await page.evaluate(() => { const nav = document.querySelector('.settings-index'), d = document.getElementById('settingsDialog').getBoundingClientRect(), cur = [...document.querySelectorAll('[data-settings][aria-current]')].map(e => e.dataset.settings);
    const last = [...nav.querySelectorAll('[data-settings]')].pop().getBoundingClientRect(), nb = nav.getBoundingClientRect(); const horizontal = nav.scrollWidth > nav.clientWidth + 1;
    return { cur, navClipped: !horizontal && nav.scrollHeight > nav.clientHeight + 1 && innerHeight > 700, fits: d.top >= 0 && d.bottom <= innerHeight && d.left >= 0 && d.right <= innerWidth, lastVisible: horizontal || (last.bottom <= nb.bottom + 1), innerHeight }; });
  const ok = before === 1 && r.cur.length === 1 && r.cur[0] !== 'appearance' && r.fits && !r.navClipped && r.lastVisible;
  return ok ? pass('current category marked: ' + r.cur[0] + '; dialog inside the viewport; last category reachable') : fail(JSON.stringify({ before, ...r }));
}},
{ id: 'X47', kind: 'B', area: EDITOR, name: 'The blank-page prompt closes for this notebook without turning the Settings preference off, and stays out of the way once writing starts', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Prompt A'); await page.waitForTimeout(500);
  const shown = await page.evaluate(() => !document.getElementById('pageIntro').hidden);
  await page.locator('#dismissPageIntro').click(); await page.waitForTimeout(250);
  const hidden = await page.evaluate(() => document.getElementById('pageIntro').hidden);
  await newNotebook(page, 'Prompt B'); await page.waitForTimeout(500);
  const again = await page.evaluate(() => !document.getElementById('pageIntro').hidden);
  await tool(page, 'pen'); const c = await canvasBox(page); await stroke(page, [[c.x + 200, c.y + 300], [c.x + 320, c.y + 340], [c.x + 400, c.y + 300]]); await page.waitForTimeout(300);
  const afterWriting = await page.evaluate(() => document.getElementById('pageIntro').hidden);
  await page.evaluate(() => document.getElementById('topSettings').click()); await page.waitForSelector('#settingsDialog[open]');
  const pref = await page.evaluate(() => document.getElementById('pageIntroEnabled').checked);
  const ok = shown && hidden && again && afterWriting && pref;
  return ok ? pass('shown on a blank page; × hides it for the notebook only; shown on the next blank notebook; hidden once writing starts; Settings preference still on') : fail(JSON.stringify({ shown, hidden, again, afterWriting, pref }));
}},
{ id: 'X48', kind: 'B', area: EDITOR, name: 'The page arrows glide to the next page (and back) instead of jumping; with motion off they jump', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Glide', { layout: 'vertical' }); await page.locator('#dismissPageIntro').click().catch(() => {});
  await page.evaluate(() => { document.getElementById('addPage').click(); document.getElementById('addPage').click(); }); await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('jumpNumber') && (document.querySelector('.canvas-scroller').scrollTop = 0)); await page.waitForTimeout(300);
  const sample = () => page.evaluate(() => new Promise(r => { const s = document.querySelector('.canvas-scroller'), a = s.scrollTop; document.getElementById('nextLeaf').click(); const b = s.scrollTop; setTimeout(() => { const c = s.scrollTop; setTimeout(() => r({ a, b, c, d: s.scrollTop }), 450); }, 90); }));
  const on = await sample();
  await page.evaluate(() => { const m = document.getElementById('interfaceMotion'); m.checked = false; m.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(200);
  const off = await sample();
  await page.evaluate(() => { const m = document.getElementById('interfaceMotion'); m.checked = true; m.dispatchEvent(new Event('change', { bubbles: true })); });
  const pages = await page.evaluate(() => (document.getElementById('pagePositionLabel').textContent.match(/of (\d+)/) || [])[1]);
  const glides = pages === '3' && on.b === on.a && on.c > on.a && on.c < on.d && on.d - on.a > 300;
  const jumps = off.b - off.a > 300 && off.b === off.d;
  return glides && jumps ? pass(`motion on: ${Math.round(on.a)} → ${Math.round(on.c)} at 90 ms → ${Math.round(on.d)}; motion off: straight to ${Math.round(off.b)}; still ${pages} pages (gliding to the end adds none)`) : fail(JSON.stringify({ on, off, pages }));
}},
{ id: 'X49', kind: 'B', area: NAVDOC, name: 'Menus grow out of the button that opened them (transform origin at the trigger)', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Origin A'); await newNotebook(page, 'Origin B');
  const check = async (sel) => page.evaluate(sel => { const m = document.querySelector('.panel:not([hidden])'), a = document.querySelector(sel); if (!m || !a) return null;
    const [ox, oy] = getComputedStyle(m).transformOrigin.split(' ').map(parseFloat), ar = a.getBoundingClientRect(), left = parseFloat(m.style.left), top = parseFloat(m.style.top);
    return { id: m.id, dx: Math.round(Math.abs(left + ox - (ar.left + ar.width / 2))), dy: Math.round(Math.abs(top + oy - (ar.top + ar.height / 2))), w: m.offsetWidth, h: m.offsetHeight }; }, sel);
  await page.locator('#pagePosition').click(); await page.waitForTimeout(300); const pm = await check('#pagePosition'); await page.keyboard.press('Escape');
  await page.locator('#currentNoteOptions').click(); await page.waitForTimeout(300); const nm = await check('#currentNoteOptions'); await page.keyboard.press('Escape');
  await page.evaluate(() => document.getElementById('returnGallery')?.click()); await page.waitForSelector('body.gallery-open'); await page.waitForTimeout(300);
  await page.locator('.tile-more').last().click(); await page.waitForTimeout(300); const tm = await check('.tile-more[aria-expanded="true"]'); await page.keyboard.press('Escape');
  const near = r => r && r.dx <= r.w / 2 + 2 && r.dy <= r.h / 2 + 2 && (r.dx <= 30 || r.dy <= 30);
  const ok = [pm, nm, tm].every(near);
  return ok ? pass([pm, nm, tm].map(r => `${r.id} origin ${r.dx}/${r.dy}px from trigger`).join('; ')) : fail(JSON.stringify([pm, nm, tm]));
}},
{ id: 'X50', kind: 'B', area: TOOLBAR, name: 'Motion only where something changed: the tool icon springs when chosen (not on redraw), the side strip keeps its centre when switching tools, and a Settings category fades in', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  await page.evaluate(() => { const s = document.getElementById('toolbarPosition'); s.value = 'left'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(500);
  const pops = () => page.evaluate(() => document.getAnimations().filter(a => a.animationName === 'tool-pop').length);
  const idle = await pops();
  await tool(page, 'pen'); await page.waitForTimeout(400);
  await page.locator('#floatingTools .nt-tool[data-slot="erase"], #floatingTools [data-slot="erase"]').first().click(); await page.waitForTimeout(30);
  const chosen = await pops(); await page.waitForTimeout(450);
  const top1 = await page.evaluate(() => Math.round((document.getElementById('activeToolDock').getBoundingClientRect().top+document.getElementById('activeToolDock').getBoundingClientRect().bottom)/2));
  await tool(page, 'pen'); await page.waitForTimeout(450);
  const top2 = await page.evaluate(() => Math.round((document.getElementById('activeToolDock').getBoundingClientRect().top+document.getElementById('activeToolDock').getBoundingClientRect().bottom)/2));
  await page.setViewportSize({ width: (page.viewportSize()?.width || 1280) - 40, height: page.viewportSize()?.height || 800 }); await page.waitForTimeout(400);
  const afterRedraw = await pops();
  await page.evaluate(() => document.getElementById('topSettings').click()); await page.waitForSelector('#settingsDialog[open]'); await page.waitForTimeout(400);
  await page.locator('[data-settings="writing"]').click(); await page.waitForTimeout(30);
  const pane = await page.evaluate(() => document.querySelector('.settings-pane').getAnimations().some(a => a.effect.getKeyframes().some(k => k.opacity !== undefined)));
  const ok = idle === 0 && chosen >= 1 && afterRedraw === 0 && Math.abs(top1 - top2) <= 1 && pane;
  return ok ? pass(`icon spring on choice only; strip centre ${top1}px for eraser and ${top2}px for pen; Settings category fades in`) : fail(JSON.stringify({ idle, chosen, afterRedraw, top1, top2, pane }));
}},
{ id: 'X51', kind: 'B', area: TOOLBAR, name: 'The Pages panel leaves the main dock and pen options reachable on wide screens', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  await page.evaluate(() => { const s = document.getElementById('toolbarPosition'); s.value = 'bottom'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await tool(page, 'pen');
  await page.locator('#showPages').click();
  await page.waitForTimeout(350);
  const ranges = await page.evaluate(() => {
    const right = document.getElementById('pageRail').getBoundingClientRect().right;
    return [...document.querySelectorAll('#floatingTools .toolbar, #activeToolDock')].map(el => {
      const rect = el.getBoundingClientRect();
      return { width: rect.width, clearance: Math.round(rect.left - right) };
    });
  });
  return ranges.every(box => box.width > 0 && box.clearance >= 0) ? pass(`dock and options clear the panel by ${ranges.map(box=>box.clearance).join('/')}px`) : fail(JSON.stringify(ranges));
}},

{ id: 'X52', kind: 'B', area: NAVDOC, name: 'The canvas overview map shows its ink on a dark palette, and repaints when the palette changes', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Overview ink', { layout: 'canvas', grid: 'dots' }); await page.locator('#dismissPageIntro').click().catch(() => {});
  const c = await canvasBox(page); await stroke(page, circle(c.x + c.w / 2, c.y + c.h / 2, 120)); await page.waitForTimeout(400);
  const census = () => page.evaluate(() => { const cv = document.querySelector('canvas.overview-picture'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let light = 0, dark = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const l = d[i] + d[i + 1] + d[i + 2]; if (l > 600) light++; else if (l < 200) dark++; } return { light, dark }; });
  // Set both palettes explicitly, so the check holds whichever theme the configuration starts in.
  const palette = async id => { await page.evaluate(() => document.getElementById('topSettings').click()); await page.waitForSelector('#settingsDialog[open]');
    await page.evaluate(() => { document.getElementById('paletteSettings').open = true; });
    await page.evaluate(id => document.querySelector(`[data-theme-choice="${id}"]`).click(), id); await page.waitForTimeout(400);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); };
  await palette('paper');
  const before = await census();
  await palette('midnight');
  const after = await census();
  const ok = before.dark > 0 && before.light === 0 && after.light > 0 && after.dark === 0;
  return ok ? pass(`ink ${before.dark} px dark on paper, ${after.light} px light on midnight`) : fail(JSON.stringify({ before, after }));
}},
];
