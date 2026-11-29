// 5.16: finger glide, no twitching with visible scrollbars, PDF export one page per sheet, rounded PDF corners, even spacing
// while customising the toolbar.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { pass, fail, openApp, openFirst, newNotebook, tool } from './lib.mjs';
const require = createRequire(import.meta.url);
const PEN = 'Pen, text, colour, laser and shapes', EDITOR = 'Notebook editor and pages', TOOLBAR = 'Toolbar', MATHS = 'Maths, graphs, handwriting and PDF';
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
{ id: 'X3', kind: 'B', area: MATHS, name: 'Exporting a PDF notebook gives one A4 sheet per page, with no page running onto the next', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Export');
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelectorAll('.page-card').length >= 3, null, { timeout: 15000 }); await page.waitForTimeout(1500);
  await page.locator('#currentNoteOptions').click(); await page.locator('#printNote').click(); await page.waitForTimeout(2500);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(400);
  const pdf = await page.pdf({ printBackground: true, preferCSSPageSize: true });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  const text = pdf.toString('latin1'), sheets = (text.match(/\/Type\s*\/Page[^s]/g) || []).length;
  const box = text.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/), w = box && +box[1], h = box && +box[2];
  const a4 = w && Math.abs(w - 595) < 4 && Math.abs(h - 842) < 4;
  return sheets === 3 && a4 ? pass(`3 PDF pages exported as ${sheets} sheets of ${w.toFixed(0)}×${h.toFixed(0)} pt (A4)`) : fail(JSON.stringify({ sheets, w, h }));
}},
{ id: 'X4', kind: 'B', area: EDITOR, name: 'PDF pages take the page\'s rounded corners', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Corners');
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelector('#pdfCanvas .paper-tile'), null, { timeout: 15000 });
  const r = await page.evaluate(() => ({ card: getComputedStyle(document.querySelector('.page-card')).borderRadius, tile: getComputedStyle(document.querySelector('#pdfCanvas .paper-tile')).borderRadius }));
  return r.card === r.tile && r.tile !== '0px' ? pass(`PDF layer radius ${r.tile} matches the page`) : fail(JSON.stringify(r));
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
