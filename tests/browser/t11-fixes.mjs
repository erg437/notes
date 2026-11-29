// 5.16: finger glide, no twitching with visible scrollbars, PDF export one page per sheet, rounded PDF corners, even spacing
// while customising the toolbar.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { pass, fail, openApp, openFirst, newNotebook, tool } from './lib.mjs';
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
