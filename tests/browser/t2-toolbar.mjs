import { pass, fail, missing, openApp, openFirst, newNotebook, visible } from './lib.mjs';
const A = 'Toolbar';
const slots = page => page.evaluate(() => [...document.querySelectorAll('#floatingTools .toolbar [data-slot]')].filter(b => b.getBoundingClientRect().width).map(b => b.dataset.slot));
const optionsOpen = page => page.evaluate(() => !document.getElementById('activeToolDock').hidden);
const start = async (page, base, prefs) => {
  if (prefs) await page.context().addInitScript(p => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); const cur = JSON.parse(localStorage.getItem('_notes-studio-v5') || '{}'); localStorage.setItem('_notes-studio-v5', JSON.stringify(Object.assign(cur, p))); } }, prefs);
  await openApp(page, base); await openFirst(page);
};
// Drags `sel` with synthetic pointer events of the given type onto the first tool slot.
const synth = (page, type, sel) => page.evaluate(([type, sel]) => {
  const el = document.querySelector(sel), r = el.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
  const first = document.querySelector('#floatingTools .nt-cell').getBoundingClientRect(); const dx = first.x + 4 - x, dy = 0;
  const ev = (t, X, Y, target) => target.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, pointerType: type, isPrimary: true, button: 0, buttons: t === 'pointerup' ? 0 : 1, clientX: X, clientY: Y }));
  ev('pointerdown', x, y, el); for (let i = 1; i <= 10; i++) ev('pointermove', x + dx * i / 10, y + dy * i / 10, document); ev('pointerup', x + dx, y + dy, document);
}, [type, sel]);
export default [
{ id: 'T1', area: A, name: 'Edit in place: Customise, remove badges, drag between toolbar and tray, Done', run: async (page, { base }) => {
  await start(page, base); const has = await page.locator('.nt-customise').count(); if (!has) return missing('no Customise button');
  await page.locator('.nt-customise').click(); await page.waitForTimeout(300);
  const badges = await page.locator('.nt-cell .nt-remove').count(); const tray = await visible(page, '.nt-tray');
  await page.locator('.nt-cell[data-id=laser] .nt-remove').click({ force: true }); const afterRemove = await slots(page);
  const chip = await page.locator('.nt-chip[data-id=graph]').boundingBox(); const sel = await page.locator('.nt-cell[data-id=select]').boundingBox();
  await page.mouse.move(chip.x + 20, chip.y + 20); await page.mouse.down(); await page.mouse.move(chip.x + 30, chip.y + 30, { steps: 3 }); await page.mouse.move(sel.x + 4, sel.y + 22, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(250);
  const afterDrag = await slots(page);
  await page.locator('.nt-customise').click(); await page.waitForTimeout(300);
  const done = !(await page.evaluate(() => document.querySelector('.nt-bar').classList.contains('is-editing'))) && !(await visible(page, '.nt-tray'));
  const ok = badges >= 7 && tray && !afterRemove.includes('laser') && afterDrag.indexOf('graph') <= 1 && afterDrag.includes('graph') && done;
  return ok ? pass(`${badges} remove badges, tray open, × removed Laser, chip dragged to front, Done exits`) : fail(JSON.stringify({ badges, tray, afterRemove, afterDrag, done }));
}},
{ id: 'T2', area: A, name: 'Mouse, touch and pen drag; Shift+Arrow moves, Delete removes', run: async (page, { base }) => {
  // The drag maths here is horizontal, so the toolbar is pinned to the bottom (Automatic puts it at the side in landscape).
  await page.context().addInitScript(() => { const p = JSON.parse(localStorage.getItem('mathpad-preferences-v1') || '{}'); if (!p.toolbarPlacement) localStorage.setItem('mathpad-preferences-v1', JSON.stringify(Object.assign(p, { toolbarPlacement: 'bottom' }))); });
  await start(page, base); await page.locator('.nt-customise').click(); await page.waitForTimeout(300);
  const before = await slots(page);
  await synth(page, 'pen', '.nt-cell[data-id=text] .nt-tool'); await page.waitForTimeout(250); const penDrag = (await slots(page))[0] === 'text';
  await synth(page, 'touch', '.nt-cell[data-id=math] .nt-tool'); await page.waitForTimeout(250); const touchDrag = (await slots(page))[0] === 'math';
  await page.locator('.nt-cell[data-id=pen] .nt-tool').focus(); const at = (await slots(page)).indexOf('pen');
  await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(150); const moved = (await slots(page)).indexOf('pen') === at + 1;
  await page.keyboard.press('Delete'); await page.waitForTimeout(150); const deleted = !(await slots(page)).includes('pen');
  const ok = penDrag && touchDrag && moved && deleted;
  return ok ? pass('pen and touch pointer drags reorder; Shift+→ moves; Delete removes') : fail(JSON.stringify({ before, penDrag, touchDrag, moved, deleted }));
}},
{ id: 'T3', area: A, name: 'Undo and Redo pinned at the right', run: async (page, { base }) => {
  await start(page, base);
  const r = await page.evaluate(() => { const b = [...document.querySelectorAll('#floatingTools .toolbar [data-slot]')].filter(x => x.getBoundingClientRect().width); const xs = b.map(x => [x.dataset.slot, x.getBoundingClientRect().x]); xs.sort((a, b) => a[1] - b[1]); return xs.slice(-2).map(x => x[0]); });
  return r.join() === 'undo,redo' ? pass('rightmost tools are Undo, Redo') : fail('rightmost: ' + r.join());
}},
{ id: 'T4', area: A, name: 'Overflow into More, no clipping at 820px', run: async (page, { base, w }) => {
  await start(page, base, { dock: ['select','pen','highlight','erase','pan','text','sticky','shape','math','graph','equation','table','actions','image','convert','double','laser','zoom','undo','redo'], more: [], dockCustomized: true });
  const s = await slots(page); const more = s.includes('more');
  const clip = await page.evaluate(() => { const r = document.querySelector('#floatingTools .toolbar').getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; });
  let menu = 0; if (more) { await page.locator('[data-slot=more]').click(); await page.waitForTimeout(250); menu = await page.locator('#customMore [data-more-tool]').count(); }
  const ok = !clip && (more ? menu > 0 : true) && s.includes('redo');
  return ok ? pass(`${s.length} visible incl. ${more ? 'More with ' + menu + ' tools' : 'no More (all fit)'}; inside viewport`) : fail(JSON.stringify({ s, more, menu, clip }));
}},
{ id: 'T5', area: A, name: 'Holding a tool opens its options (no caret marks since 5.10)', run: async (page, { base }) => {
  await start(page, base); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  const b = await page.locator('.nt-tool[data-slot=erase]').boundingBox();
  await page.mouse.move(b.x + 22, b.y + 22); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up(); await page.waitForTimeout(300);
  const held = await optionsOpen(page); const caret = await page.evaluate(() => getComputedStyle(document.querySelector('.nt-tool[data-slot=erase]'), '::after').content !== 'none');
  // The owner asked for the small carets to go (5.10): picking or holding a tool opens its options.
  return held && !caret ? pass('holding Eraser opens its options; no caret marks on the tools') : fail(JSON.stringify({ held, caret }));
}},
{ id: 'T6', area: A, name: 'Placement top, bottom, left, right; options are a strip on top and bottom, a vertical strip on the sides', run: async (page, { base }) => {
  await start(page, base); const out = {};
  for (const pos of ['top', 'left', 'right', 'bottom']) {
    await page.evaluate(p => { const s = document.getElementById('toolbarPosition'); s.value = p; s.dispatchEvent(new Event('change', { bubbles: true })); }, pos); await page.waitForTimeout(350);
    await page.locator('.nt-tool[data-slot=pen]').click(); await page.locator('.nt-tool[data-slot=pen]').click().catch(() => {}); await page.waitForTimeout(250);
    if (!(await optionsOpen(page))) { await page.locator('.nt-tool[data-slot=pen]').click(); await page.waitForTimeout(250); }
    out[pos] = await page.evaluate(() => { const t = document.querySelector('#floatingTools .toolbar').getBoundingClientRect(), d = document.getElementById('activeToolDock').getBoundingClientRect(); return { inView: t.left >= 0 && t.right <= innerWidth && t.top >= 0 && t.bottom <= innerHeight, vertical: t.height > t.width, dockHorizontal: d.width >= d.height, overlap: !(d.right <= t.left || d.left >= t.right || d.bottom <= t.top || d.top >= t.bottom) }; });
  }
  // Since 5.21 the options beside a side toolbar are a slim vertical strip (taller than wide); above or below a bar they are a horizontal strip.
  const ok = Object.entries(out).every(([p, v]) => v.inView && !v.overlap && v.vertical === (p === 'left' || p === 'right') && v.dockHorizontal === !(p === 'left' || p === 'right'));
  return ok ? pass('all four placements in view; options horizontal above and below, vertical beside a side bar, never overlapping') : fail(JSON.stringify(out));
}},
{ id: 'T7', area: A, name: 'Default order, no More button when nothing overflows', run: async (page, { base }) => {
  await start(page, base); const s = await slots(page);
  const want = 'select,pen,erase,pan,text,shape,math,laser,undo,redo';
  return s.join() === want ? pass(want) : fail('got ' + s.join());
}},
{ id: 'T8', area: A, name: 'Old defaults migrate; explicit customisations survive', matrix: 'once', run: async (page, { base }) => {
  await start(page, base, { dock: ['pen','erase','select','pan','more'], more: ['shape','math','text','highlight','sticky','laser','undo','redo'], dockCustomized: false });
  const migrated = (await slots(page)).join(); await page.context().clearCookies();
  const p2 = await page.context().newPage();
  await p2.addInitScript(() => { localStorage.setItem('_notes-studio-v5', JSON.stringify({ palette: 'paper', paletteEdition: 2, dock: ['pen','text','undo','redo'], more: [], dockCustomized: true })); });
  await openApp(p2, base); await openFirst(p2); const custom = (await slots(p2)).join();
  const ok = migrated === 'select,pen,erase,pan,text,shape,math,laser,undo,redo' && custom === 'pen,text,undo,redo';
  return ok ? pass('old built-in default → new default; custom pen,text kept') : fail(JSON.stringify({ migrated, custom }));
}},
{ id: 'T9', area: A, name: 'Reset toolbar', run: async (page, { base }) => {
  await start(page, base); await page.locator('.nt-customise').click(); await page.locator('.nt-cell[data-id=laser] .nt-remove').click({ force: true });
  await page.locator('.nt-reset').click(); await page.waitForTimeout(200); const s = (await slots(page)).join();
  return s === 'select,pen,erase,pan,text,shape,math,laser,undo,redo' ? pass('reset restores the default') : fail(s);
}},
{ id: 'T10', area: A, name: 'Tapping the active tool again opens its subdock', run: async (page, { base }) => {
  await start(page, base); await page.locator('.nt-tool[data-slot=pen]').click(); await page.waitForTimeout(250);
  if (await optionsOpen(page)) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  const closed = !(await optionsOpen(page)); await page.locator('.nt-tool[data-slot=pen]').click(); await page.waitForTimeout(250);
  return closed && await optionsOpen(page) ? pass('closed → tap active Pen → options open') : fail('options did not open');
}},
{ id: 'T11', area: A, name: 'Focus on writing: Escape restores controls and keeps the pen', run: async (page, { base }) => {
  await start(page, base); await page.locator('.nt-tool[data-slot=pen]').click();
  await page.locator('#currentNoteOptions').click(); await page.locator('#writingFocusMode').click(); await page.waitForTimeout(350);
  const hidden = !(await visible(page, '#floatingTools .toolbar')) && !(await visible(page, '.notebook-mast'));
  await page.keyboard.press('Escape'); await page.waitForTimeout(350);
  const back = await visible(page, '#floatingTools .toolbar') && await visible(page, '.notebook-mast');
  const pen = await page.evaluate(() => document.querySelector('.nt-tool[data-slot=pen]').getAttribute('aria-pressed') === 'true');
  return hidden && back && pen ? pass('controls hide, Escape restores, Pen still active') : fail(JSON.stringify({ hidden, back, pen }));
}},
{ id: 'T12', kind: 'B', area: A, name: 'Writing / Insert / View groups: named, evenly spaced, no lines', run: async (page, { base }) => {
  await start(page, base);
  // 5.10 replaced the | dividers with space; 5.14 made every icon the same distance apart (the owner asked for even spacing).
  const r = await page.evaluate(() => {
    const bar = document.querySelector('#floatingTools .toolbar'); const vert = ['left', 'right'].includes(document.getElementById('floatingTools').dataset.position);
    const items = [...bar.querySelectorAll('.nt-tool, .nt-customise')].filter((e, i, a) => a.indexOf(e) === i && e.getBoundingClientRect().width > 0).map(e => e.getBoundingClientRect()).sort((a, b) => vert ? a.top - b.top : a.left - b.left);
    const gaps = []; for (let i = 1; i < items.length; i++) gaps.push(Math.round(vert ? items[i].top - items[i - 1].bottom : items[i].left - items[i - 1].right));
    const lines = [...bar.querySelectorAll('.nt-sep')].filter(s => { const c = getComputedStyle(s); return s.getBoundingClientRect().width > 0 && (c.backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor)); }).length;
    return { gaps, lines, labelled: [...bar.querySelectorAll('[role=group][aria-label]')].map(g => g.getAttribute('aria-label')) };
  });
  const even = r.gaps.length > 3 && Math.max(...r.gaps) - Math.min(...r.gaps) <= 1;
  return even && !r.lines && r.labelled.length >= 2 ? pass(`${r.gaps.length + 1} controls, every gap ${r.gaps[0]}px, no divider lines; groups named for screen readers: ${r.labelled.join(', ')}`) : fail(JSON.stringify(r));
}},
{ id: 'T13', area: A, name: 'Hide toolbar from the notebook menu and with F8', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  const shown = () => page.evaluate(() => { const b = document.querySelector('#floatingTools .toolbar'); return !!b && b.getBoundingClientRect().width > 0 && getComputedStyle(b).display !== 'none'; });
  const before = await shown();
  await page.locator('#currentNoteOptions').click(); await page.locator('#foldTools').click(); await page.waitForTimeout(250);
  const hidden = !(await shown()); const label = await page.locator('#foldTools span').textContent();
  await page.keyboard.press('F8'); await page.waitForTimeout(250); const back = await shown();
  await page.keyboard.press('F8'); await page.waitForTimeout(250); const f8hide = !(await shown()); await page.keyboard.press('F8');
  return before && hidden && back && f8hide ? pass(`menu hides the toolbar (item now reads "${label.trim()}"); F8 shows and hides it`) : fail(JSON.stringify({ before, hidden, label, back, f8hide }));
}},
];
