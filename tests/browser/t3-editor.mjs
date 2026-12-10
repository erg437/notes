import { pass, fail, missing, openApp, openFirst, toLibrary, newNotebook, visible, stroke, canvasBox, note, current } from './lib.mjs';
const A = 'Notebook editor and pages';
const label = page => page.locator('#pagePositionLabel').textContent();
const pageMenu = async page => { await page.locator('#pagePosition').click(); await page.waitForSelector('#pageMenu:not([hidden])'); };
const addPages = async (page, n) => { for (let i = 0; i < n; i++) { await pageMenu(page); await page.locator('#addPage').click(); await page.waitForTimeout(150); await page.keyboard.press('Escape').catch(() => {}); } };
const pageCount = page => page.evaluate(() => { const t = document.getElementById('pagePositionLabel').textContent; const m = t.match(/of (\d+)/); return m ? +m[1] : 0; });
export default [
{ id: 'E1', area: A, name: 'Book layout: facing pages, corner drag, early release, arrows and keys, endpaper, add page', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Book', { layout: 'spread' }); await addPages(page, 1);
  const endpaper = await page.evaluate(() => !!document.querySelector('.page-card.endpaper'));
  for (let i = 0; i < 4 && !(await page.locator('#previousLeaf').isDisabled()); i++) { await page.locator('#previousLeaf').click(); await page.waitForTimeout(700); }
  const l0 = await label(page);
  const cards = await page.evaluate(() => [...document.querySelectorAll('.page-card')].filter(c => { const r = c.getBoundingClientRect(); return r.width && r.right > 0 && r.left < innerWidth; }).length);
  const cb = await page.locator('[data-book-turn="1"]').boundingBox(); let early = null, full = null;
  if (cb) { await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await page.mouse.down(); for (let k = 1; k <= 8; k++) { await page.mouse.move(cb.x + cb.width / 2 - k * 5, cb.y + cb.height / 2 + k); await page.waitForTimeout(60); } await page.mouse.up(); await page.waitForTimeout(800); early = (await label(page)) === l0;
    await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await page.mouse.down(); await page.mouse.move(cb.x - 500, cb.y + 10, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(900); full = (await label(page)) !== l0; }
  await page.locator('.canvas-scroller').focus(); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(800); const keyBack = (await label(page)) === l0;
  await page.locator('#nextLeaf').click(); await page.waitForTimeout(800); const arrow = (await label(page)) !== l0;
  const n0 = await pageCount(page); const offer = await page.evaluate(() => { const c = document.querySelector('[data-book-turn="1"]'); return !c.hidden && c.hasAttribute('data-add-page'); });
  let added = null; if (offer) { await page.locator('[data-book-turn="1"]').click(); await page.waitForTimeout(600); added = (await pageCount(page)) > n0; }
  const ok = cards >= 2 && early && full && keyBack && arrow && endpaper && added;
  return ok ? pass('two facing pages; a short drag springs back; a full drag turns; ← and the arrow button turn; endpaper on the odd final page; the final spread adds a page') : fail(JSON.stringify({ cards, early, full, keyBack, arrow, endpaper, offer, added, l0 }));
}},
{ id: 'E2', area: A, name: 'Horizontal scrolling stays separate from Book layout', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Horiz', { layout: 'book' }); await addPages(page, 2);
  const s0 = await page.evaluate(() => document.querySelector('.canvas-scroller').scrollLeft);
  await page.locator('.canvas-scroller').focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(600);
  const s1 = await page.evaluate(() => document.querySelector('.canvas-scroller').scrollLeft);
  const spread = await page.evaluate(() => !!document.querySelector('.turning-spread, .page-card.endpaper') || !document.getElementById('bookCorners').hidden);
  return s1 > s0 && !spread ? pass('ArrowRight scrolls horizontally; no book corners or endpaper') : fail(JSON.stringify({ s0, s1, spread }));
}},
{ id: 'E3', area: A, name: 'Pages panel: toggle, centred thumbnails, bookmarks, navigation', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await addPages(page, 2);
  await page.locator('#showPages').click(); await page.waitForTimeout(400);
  const thumbs = await page.locator('#railThumbs .thumb-row').count();
  const centred = await page.evaluate(() => { const p = document.querySelector('#railThumbs .thumb-paper').getBoundingClientRect(), w = document.getElementById('railThumbs').getBoundingClientRect(); return Math.abs((p.left + p.right) / 2 - (w.left + w.right) / 2) < 8; });
  await page.locator('#railThumbs .thumb-row').nth(1).locator('.thumb-flag').click(); await page.waitForTimeout(250);
  const marked = await page.locator('#railThumbs .thumb-row').nth(1).locator('.thumb-flag').getAttribute('aria-pressed');
  await page.locator('#railThumbs .thumb-row').nth(2).locator('.thumb-jump').click(); await page.waitForTimeout(400);
  const at3 = (await label(page)).includes('3');
  await page.locator('#hidePages').click(); await page.waitForTimeout(250); const closed = !(await visible(page, '#pageRail'));
  const ok = thumbs === 3 && centred && marked === 'true' && at3 && closed;
  return ok ? pass('3 thumbs centred; bookmark toggles; thumbnail jumps to page 3; closes') : fail(JSON.stringify({ thumbs, centred, marked, at3, closed }));
}},
{ id: 'E4', kind: 'B', area: A, name: 'Drag thumbnails to reorder pages', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); const c = await canvasBox(page);
  await stroke(page, [[c.x + 200, c.y + 200], [c.x + 260, c.y + 240], [c.x + 320, c.y + 200]]); await page.waitForTimeout(450);
  await addPages(page, 2); await page.locator('#showPages').click(); await page.waitForTimeout(400);
  if (!(await page.locator('#railThumbs .thumb-grip').count())) return missing('no drag-to-reorder on thumbnails');
  const pageOfInk = async () => { const n = await current(page, n => n.strokes.length > 0); const s = n?.strokes[0]; return s ? Math.floor(s.points.reduce((t, p) => t + p.y, 0) / s.points.length / 1100) : -1; };
  const before = await pageOfInk();
  const rows = page.locator('#railThumbs .thumb-row'); if (await rows.count() < 3) return fail('expected three thumbnails');
  const a = await rows.nth(0).boundingBox(), z = await rows.nth(2).boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + (z.y + z.height * .8 - a.y - a.height / 2) * i / 12);
  await page.mouse.up(); await page.waitForTimeout(700);
  const dragged = await pageOfInk();
  await page.locator('#railThumbs .thumb-row').nth(dragged).locator('.thumb-jump').focus(); await page.keyboard.press('Alt+ArrowUp'); await page.waitForTimeout(700);
  const keyed = await pageOfInk();
  const live = await page.evaluate(() => document.getElementById('railLive')?.textContent || '');
  return before === 0 && dragged === 2 && keyed === 1 ? pass(`dragging page 1's thumbnail to the end moved its ink to page 3; Alt+↑ moved it to page 2 ("${live}")`) : fail(JSON.stringify({ before, dragged, keyed, live }));
}},
{ id: 'E5', kind: 'B', area: A, name: 'Page menu split into navigation and actions; delete last and confirmed', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await pageMenu(page);
  const labels = await page.locator('#pageMenu .panel-label').allInnerTexts();
  const order = await page.evaluate(() => [...document.querySelectorAll('#pageMenu button')].filter(b => b.getBoundingClientRect().width).map(b => b.id || b.textContent.trim()));
  const deleteLast = order[order.length - 1] === 'deletePage';
  const split = labels.length >= 2;
  return split && deleteLast ? pass('sections: ' + labels.join(' / ') + '; Delete page last') : fail(JSON.stringify({ labels, last: order[order.length - 1] }));
}},
{ id: 'E6', kind: 'B', area: A, name: 'Second-notebook picker defaults to the most recent notebook', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Older'); await newNotebook(page, 'Newest'); await toLibrary(page);
  await page.locator('#shelfItems [data-shelf-id]').filter({ hasText: 'Untitled' }).first().locator('.book-cover-button').click(); await page.waitForTimeout(400);
  await page.locator('#currentNoteOptions').click(); await page.locator('#openDoubleNote').click(); await page.waitForTimeout(500);
  const chosen = await page.evaluate(() => { const s = document.getElementById('doubleNotePicker'); return s.options[s.selectedIndex]?.text || ''; });
  return chosen.startsWith('Newest') ? pass('defaults to "Newest"') : fail('picker shows "' + chosen + '"');
}},
{ id: 'E7', area: A, name: 'Second notebook keeps its choice per notebook', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Partner'); await newNotebook(page, 'Main');
  await page.locator('#currentNoteOptions').click(); await page.locator('#openDoubleNote').click(); await page.waitForTimeout(400);
  const id = await page.evaluate(() => { const s = document.getElementById('doubleNotePicker'); const o = [...s.options].find(o => o.text.startsWith('Partner')); s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return o.value; });
  await page.waitForTimeout(300); await toLibrary(page);
  await page.locator('#shelfItems [data-shelf-id]').filter({ hasText: 'Main' }).first().locator('.book-cover-button').click(); await page.waitForTimeout(500);
  if (!(await visible(page, '#doubleNotePane'))) { await page.locator('#currentNoteOptions').click(); await page.locator('#openDoubleNote').click(); await page.waitForTimeout(400); }
  const kept = await page.evaluate(() => document.getElementById('doubleNotePicker').value);
  return kept === id ? pass('reopening Main restores Partner beside it') : fail('picker value ' + kept);
}},
{ id: 'E8', area: A, name: 'Zoom strip overlays the page', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  await page.evaluate(() => document.getElementById('studyWriting').click()); await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const s = document.getElementById('writingStrip'), p = document.querySelector('.page-sheet'); if (s.hidden) return null; const a = s.getBoundingClientRect(), b = p.getBoundingClientRect(); return { overlap: !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom), inView: a.top >= 0 && a.bottom <= innerHeight }; });
  return r && r.overlap && r.inView ? pass('strip opens over the page, inside the viewport') : fail(JSON.stringify(r));
}},
{ id: 'E9', area: A, name: 'Read only mode with a clear Reading pill and one-tap Edit', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.locator('#readingMode').click(); await page.waitForTimeout(300);
  const ro = await page.evaluate(() => document.body.classList.contains('reading-only') || document.documentElement.classList.contains('reading-only') || !!document.querySelector('.reading-only'));
  const pill = await page.evaluate(() => [...document.querySelectorAll('button, [role=status]')].some(e => /^\s*(Reading|Edit)\b/.test(e.textContent) && e.getBoundingClientRect().width && e.id !== 'readingMode'));
  if (!ro) return fail('read only did not engage');
  return pill ? pass('read only on; Reading pill with Edit visible') : fail('read only works, but there is no Reading pill with a one-tap Edit (only the toolbar toggle)');
}},
{ id: 'E10', area: A, name: 'Header shows cover, title, page range and save state', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  const h = await page.evaluate(() => ({ cover: !!document.querySelector('#mastCover .book-art, #mastCover img'), title: document.getElementById('displayTitle').textContent.trim(), range: document.getElementById('pagePositionLabel').textContent.trim(), save: document.getElementById('saveStatus').textContent.trim() }));
  return h.cover && h.title && /\d/.test(h.range) && h.save ? pass(`cover, "${h.title}", "${h.range}", "${h.save}"`) : fail(JSON.stringify(h));
}},
{ id: 'E11', area: A, name: 'Notebook options keep layout, focus, toolbar and details; zoom is reachable at every width', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await page.locator('#currentNoteOptions').click(); await page.waitForTimeout(250);
  const r = await page.evaluate(() => {
    const menu = document.getElementById('noteMenu');
    const zoom = document.querySelector('#canvasZoom');
    const names = ['layout', 'focus', 'toolbar', 'details'];
    return { missing: names.filter(name => !menu.innerText.toLowerCase().includes(name)),
      zoomVisible: !!zoom.getClientRects().length, wide: matchMedia('(min-width: 1240px) and (min-height: 560px)').matches,
      inHeader: Boolean(zoom.closest('#quickZoom')), zoomCount: document.querySelectorAll('#canvasZoom').length };
  });
  return !r.missing.length && r.zoomVisible && r.inHeader === r.wide && r.zoomCount === 1
    ? pass(`zoom in the ${r.inHeader ? 'header' : 'menu'}; notebook options present`) : fail(JSON.stringify(r));
}},
{ id: 'E12', area: A, name: 'Page sizes: A4, Letter, landscape, square, phone', run: async (page, { base }) => {
  await openApp(page, base); await page.locator('#galleryNew').click(); await page.waitForSelector('#coverDialog[open]');
  const opts = await page.evaluate(() => [...document.getElementById('coverPaper').options].map(o => o.value));
  const want = ['a4', 'letter', 'landscape', 'square', 'phone']; const all = want.every(v => opts.includes(v));
  await page.selectOption('#coverPaper', 'landscape'); await page.locator('#coverTitle').fill('Wide'); await page.locator('#saveCover').click(); await page.waitForTimeout(600);
  const wide = await page.evaluate(() => { const r = document.querySelector('.page-card, .page-sheet').getBoundingClientRect(); return r.width > r.height; });
  return all && wide ? pass('all five sizes offered; landscape page is wider than tall') : fail(JSON.stringify({ opts, wide }));
}},
{ id: 'E13', area: A, name: 'Blank-page limit: five pages after the last used one', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await addPages(page, 9);
  const n = await pageCount(page); const msg = await page.evaluate(() => document.getElementById('toast').textContent);
  return n <= 6 ? pass(`stops at ${n} pages; toast "${msg.slice(0, 60)}"`) : fail(`grew to ${n} blank pages`);
}},
{ id: 'E14', area: A, name: 'Delete pages and notebooks, with confirmation', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page); await addPages(page, 2); const n0 = await pageCount(page);
  await pageMenu(page); await page.locator('#deletePage').click(); const asked = await page.locator('#confirmDialog[open]').count();
  if (asked) await page.locator('#confirmAction').click(); await page.waitForTimeout(400); const n1 = await pageCount(page);
  return asked && n1 === n0 - 1 ? pass(`confirm shown; ${n0} → ${n1} pages (notebook delete covered by N5)`) : fail(JSON.stringify({ asked, n0, n1 }));
}},
{ id: 'E15', kind: 'B', area: A, name: 'Equation, Graph and Table share a compact blank-page prompt', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  const r = await page.evaluate(() => {
    const prompt = document.getElementById('pageIntro');
    return { border: parseFloat(getComputedStyle(prompt).borderTopWidth), hidden: prompt.hidden,
      shortcuts: [...prompt.querySelectorAll('[data-insert-shortcut]')].map(b => ({
        title: b.textContent.trim(), height: b.getBoundingClientRect().height, border: parseFloat(getComputedStyle(b).borderTopWidth)
      })) };
  });
  return !r.hidden && r.border === 1 && r.shortcuts.map(b => b.title).join(',') === 'Equation,Graph,Table' &&
    r.shortcuts.every(b => b.height >= 32 && b.border === 0)
    ? pass('one outline around three reachable actions') : fail(JSON.stringify(r));
}},

];
