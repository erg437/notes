// 5.10: toolbar, layout and maths UI for a touch-screen laptop used in both orientations.
import { pass, fail, openApp, openFirst, canvasBox, tool, current } from './lib.mjs';
const TOOLBAR = 'Toolbar', PEN = 'Pen, text, colour, laser and shapes', MATHS = 'Maths, graphs, handwriting and PDF';
const withPrefs = (page, prefs) => page.context().addInitScript(p => { if (!sessionStorage.getItem('prefs')) { sessionStorage.setItem('prefs', 1); localStorage.setItem('mathpad-preferences-v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('mathpad-preferences-v1') || '{}'), p))); } }, prefs);

export default [
{ id: 'T14', area: TOOLBAR, name: 'Automatic toolbar: side in landscape, bottom in portrait; options open beside a side toolbar', matrix: 'once', run: async (page, { base }) => {
  const out = {};
  for (const [w, h] of [[1280, 800], [800, 1280]]) {
    await page.setViewportSize({ width: w, height: h }); await openApp(page, base); await openFirst(page); await tool(page, 'pen'); await page.waitForTimeout(400);
    out[w + 'x' + h] = await page.evaluate(() => { const l = document.getElementById('floatingTools'), bar = l.querySelector('.toolbar').getBoundingClientRect(), d = document.getElementById('activeToolDock').getBoundingClientRect();
      return { position: l.dataset.position, besideBar: d.left >= bar.right - 1, aboveBar: d.bottom <= bar.top + 1 }; });
  }
  const l = out['1280x800'], p = out['800x1280'];
  return l.position === 'left' && l.besideBar && p.position === 'bottom' && p.aboveBar ? pass('landscape: toolbar on the left, pen options beside it; portrait: toolbar at the bottom, options above it') : fail(JSON.stringify(out));
}},
{ id: 'T15', area: TOOLBAR, name: 'Icons only by default; "Show tool names under icons" names every tool', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.waitForTimeout(300);
  const shown = () => page.evaluate(() => [...document.querySelectorAll('#floatingTools .nt-tools .nt-tool > span:not(.ink-dot)')].filter(s => getComputedStyle(s).opacity !== '0' && getComputedStyle(s).display !== 'none' && s.getBoundingClientRect().width).length);
  const before = await shown();
  await page.evaluate(() => document.getElementById('dockLabels').click()); await page.waitForTimeout(400);
  const after = await shown(), tools = await page.evaluate(() => document.querySelectorAll('#floatingTools .nt-tools .nt-tool').length);
  await page.evaluate(() => document.getElementById('dockLabels').click());
  return before === 0 && after >= tools - 1 ? pass(`no names by default; with the setting on, ${after} of ${tools} tools show their name`) : fail(JSON.stringify({ before, after, tools }));
}},
{ id: 'P23', area: PEN, name: 'Snap to grid also snaps resizing from a side or corner', run: async (page, { base }) => {
  await withPrefs(page, { gridSnap: true, toolbarPlacement: 'bottom' });
  await openApp(page, base); await openFirst(page); await page.keyboard.press('Escape');
  const c = await canvasBox(page); const x0 = c.x + 220, y0 = c.y + 260;
  await tool(page, 'pen'); await page.keyboard.press('Escape');
  await page.mouse.move(x0, y0); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(x0 + i * 14, y0 + (i % 2) * 18); await page.mouse.up(); await page.waitForTimeout(300);
  await tool(page, 'select'); await page.keyboard.press('Escape');
  const inSelect = await page.evaluate(() => !!document.getElementById('selectGridSnap'));
  const edges = [];
  for (const extra of [40, 44]) {
    await page.mouse.move(x0 - 30, y0 - 30); await page.mouse.down(); await page.mouse.move(x0 + 180, y0 + 60, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(250);
    const h = await page.evaluate(() => { const e = document.querySelector('.selection-frame [data-handle="e"]'); const r = e?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
    if (!h) return fail('no side handle on the selection');
    await page.mouse.move(...h); await page.mouse.down(); await page.mouse.move(h[0] + extra, h[1], { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(350);
    const n = await current(page, n => n.strokes.length > 0); edges.push(Math.max(...n.strokes[0].points.map(p => p.x)));
    await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
  }
  return inSelect && Math.abs(edges[0] - edges[1]) < .5 ? pass(`resizing by 40px and by 44px both land on the grid line at ${edges[0].toFixed(1)}; Snap to grid is in Select's options`) : fail(JSON.stringify({ inSelect, edges }));
}},
{ id: 'M16', area: MATHS, name: 'Graphs resize in proportion from a side, so the plot fills the card', run: async (page, { base }) => {
  await withPrefs(page, { toolbarPlacement: 'bottom' });
  await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {});
  await page.evaluate(() => document.getElementById('openGraph').click()); await page.waitForSelector('#graphDialog[open]');
  await page.locator('#graphExpression').fill('y = x^2 - 2'); await page.waitForTimeout(400); await page.locator('#insertGraph').click(); await page.waitForTimeout(300);
  const c = await canvasBox(page); await page.mouse.click(c.x + 380, c.y + 300); await page.locator('.placement-controls button', { hasText: /^Place/ }).click().catch(() => {}); await page.waitForTimeout(700);
  const g0 = (await current(page, n => n.objects.some(o => o.type === 'graph'))).objects.find(o => o.type === 'graph');
  await tool(page, 'select'); await page.keyboard.press('Escape');
  const box = await page.locator('.graph-object').first().boundingBox(); await page.mouse.click(box.x + 15, box.y + 15); await page.waitForTimeout(300);
  const h = await page.evaluate(() => { const e = document.querySelector('.selection-frame [data-handle="w"]'); const r = e?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
  if (!h) return fail('no side handle');
  await page.mouse.move(...h); await page.mouse.down(); await page.mouse.move(h[0] - 90, h[1], { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(500);
  const g1 = (await current(page, n => n.objects.some(o => o.type === 'graph' && o.w !== g0.w))).objects.find(o => o.type === 'graph');
  const r0 = g0.w / g0.h, r1 = g1.w / g1.h;
  return g1.w > g0.w && Math.abs(r0 - r1) < .02 ? pass(`widened from ${Math.round(g0.w)} to ${Math.round(g1.w)}; height followed (ratio ${r0.toFixed(2)} → ${r1.toFixed(2)})`) : fail(JSON.stringify({ g0: [g0.w, g0.h], g1: [g1.w, g1.h] }));
}},
{ id: 'M17', area: MATHS, name: 'Maths actions shows the typed expression as maths, with a calm result panel', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  await page.evaluate(() => document.getElementById('openMathActions').click()); await page.waitForSelector('#studyDialog[open]');
  await page.locator('#studyBody textarea').first().fill('x^2 - 5x + 6 = 0'); await page.waitForTimeout(700);
  const r = await page.evaluate(() => { const p = document.querySelector('.math-input-preview'), card = document.querySelector('.math-action-card'); return { latex: p?.dataset.latex || '', gradient: card ? getComputedStyle(card).backgroundImage : 'none' }; });
  return /\{?x\}?\^\{?2/.test(r.latex) && r.gradient === 'none' ? pass(`preview of the input: ${r.latex}; result panel is flat`) : fail(JSON.stringify(r));
}},
];
