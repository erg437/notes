// 5.18: Read behaves like Focus on writing, inserts are placed by pressing, dragging and letting go, version history top left.
import { pass, fail, openApp, openFirst, newNotebook, toLibrary, canvasBox, visible } from './lib.mjs';
const EDITOR = 'Notebook editor and pages', NAV = 'Navigation and organisation';

export default [
{ id: 'U1', kind: 'B', area: EDITOR, name: 'Read hides the header and toolbar like Focus on writing; the pill has the page, Library and Edit; Escape returns to writing', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  const before = { header: await visible(page, '.notebook-mast'), bar: await visible(page, '#floatingTools .toolbar') };
  await page.locator('#readingMode').click(); await page.waitForTimeout(400);
  const reading = { header: await visible(page, '.notebook-mast'), bar: await visible(page, '#floatingTools .toolbar'), pill: await visible(page, '#readingPill'), page: (await page.locator('#readingPage').textContent()).trim(), library: await visible(page, '#readingLibrary'), edit: await visible(page, '#readingEdit') };
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  const back = { header: await visible(page, '.notebook-mast'), bar: await visible(page, '#floatingTools .toolbar'), pill: await visible(page, '#readingPill') };
  await page.locator('#readingMode').click(); await page.waitForTimeout(300);
  await page.locator('#readingEdit').click(); await page.waitForTimeout(300);
  const viaEdit = await visible(page, '.notebook-mast');
  await page.locator('#readingMode').click(); await page.waitForTimeout(300);
  await page.locator('#readingLibrary').click(); await page.waitForTimeout(400);
  const library = await page.evaluate(() => document.body.classList.contains('gallery-open'));
  const ok = before.header && before.bar && !reading.header && !reading.bar && reading.pill && /\d/.test(reading.page) && reading.library && reading.edit && back.header && back.bar && !back.pill && viaEdit && library;
  return ok ? pass(`Read: header and toolbar hidden, pill shows page "${reading.page}", Library and Edit; Escape and Edit return to writing; Library leads home`) : fail(JSON.stringify({ before, reading, back, viaEdit, library }));
}},
{ id: 'U2', kind: 'B', area: EDITOR, name: 'Manual placement: the next press picks the insert up, dragging moves it and letting go places it, with no Place button; a tap places it too', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  const c = await canvasBox(page);
  const objects = () => page.evaluate(() => JSON.parse(localStorage.getItem('mathpad-notes-v1')).flatMap(n => n.objects || []).filter(o => o.type === 'table').map(o => ({ x: Math.round(o.x), y: Math.round(o.y) })));
  const insertTable = async () => {
    await page.locator('#findAction').click(); await page.locator('#actionQuery').fill('Table'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    await page.locator('#insertTableConfirm, #tableDialog .insert-button, #tableDialog [type=submit]').first().click().catch(() => {}); await page.waitForTimeout(500);
  };
  await insertTable();
  const preview = await page.evaluate(() => ({ ghost: !!document.querySelector('.placement-preview'), place: [...document.querySelectorAll('.placement-controls button')].map(b => b.textContent.trim()), hint: document.querySelector('.placement-hint')?.textContent }));
  await page.mouse.move(c.x + 200, c.y + 250); await page.mouse.down(); await page.mouse.move(c.x + 300, c.y + 350, { steps: 8 }); await page.mouse.move(c.x + 420, c.y + 500, { steps: 8 });
  const midDrag = await page.evaluate(() => !!document.querySelector('.placement-preview')); // still a preview until you let go
  await page.mouse.up(); await page.waitForTimeout(600);
  const dragged = await objects(), gone = await page.evaluate(() => !document.querySelector('.placement-preview'));
  await insertTable(); await page.mouse.click(c.x + 250, c.y + 700); await page.waitForTimeout(600);
  const both = await objects();
  const ok = preview.ghost && preview.place.join() === 'Cancel' && midDrag && dragged.length === 1 && gone && both.length === 2 && both[1].y > both[0].y + 40;
  return ok ? pass(`preview with only "Cancel"; dragged and released placed it at ${JSON.stringify(dragged[0])}; a tap placed the second at ${JSON.stringify(both[1])}`) : fail(JSON.stringify({ preview, midDrag, dragged, gone, both }));
}},
{ id: 'U4', kind: 'B', area: NAV, name: 'Notebook sorting settles after interruptions and cancels movement for both motion preferences', run: async (page, { base }) => {
  await openApp(page, base);
  for (const name of ['Zebra', 'Alpha', 'Middle']) await newNotebook(page, name);
  await toLibrary(page);
  await page.locator('#shelfItems [data-shelf-id]').first().scrollIntoViewIfNeeded();
  const sorting = page.locator('#shelfSort');
  const moving = () => page.evaluate(() => [...document.querySelectorAll('#shelfItems [data-shelf-id]')].some(e => e.getAnimations().some(a => a.playState === 'running')));
  // Inspect in the change event's task: a busy test worker can otherwise miss a completed glide.
  const animated = await sorting.evaluate(e => {
    e.value = 'title'; e.dispatchEvent(new Event('change', { bubbles: true }));
    return [...document.querySelectorAll('#shelfItems [data-shelf-id]')].some(card => card.getAnimations().some(a => a.playState === 'running'));
  });
  await sorting.selectOption('recent'); await sorting.selectOption('title');
  await page.waitForTimeout(350);
  const order = await page.locator('#shelfItems .note-open-title').allTextContents();
  const settled = !(await moving()) && order.indexOf('Alpha') < order.indexOf('Middle') && order.indexOf('Middle') < order.indexOf('Zebra');
  await sorting.selectOption('recent');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(50);
  const reduced = !(await moving());
  await sorting.selectOption('title'); const calm = !(await moving());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await sorting.selectOption('recent');
  await page.evaluate(() => { document.documentElement.dataset.motion = 'off'; });
  const cancelled = !(await moving());
  await sorting.selectOption('title'); const off = !(await moving());
  return animated && settled && reduced && calm && cancelled && off ? pass('cards glide into order, settle after rapid sorting, and stop for reduced motion or animations off') : fail(JSON.stringify({ animated, settled, reduced, calm, cancelled, off, order }));
}},
{ id: 'U5', kind: 'B', area: EDITOR, name: 'Settings disclosures reverse cleanly and expand instantly with either motion preference off', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  await page.locator('#topSettings').click(); await page.waitForSelector('#settingsDialog[open]');
  const summary = page.locator('#paletteSettings > summary');
  await summary.click(); await page.waitForTimeout(50);
  await summary.click(); await summary.click(); await page.waitForTimeout(350);
  const expanded = await page.locator('#themePresets').isVisible();
  await summary.click(); await page.waitForTimeout(350);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await summary.click();
  const disclosureCalm = () => page.locator('#paletteSettings').evaluate(e => {
    const style = getComputedStyle(e, '::details-content');
    return !CSS.supports('interpolate-size', 'allow-keywords') || style.transitionDuration.split(',').every(n => parseFloat(n) <= .01);
  });
  const reduced = await disclosureCalm();
  await summary.click(); await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => { document.documentElement.dataset.motion = 'off'; });
  await summary.click(); const off = await disclosureCalm();
  return expanded && reduced && off ? pass('rapid reversals leave options open; reduced motion and animations off remove disclosure movement') : fail(JSON.stringify({ expanded, reduced, off }));
}},
{ id: 'U3', kind: 'B', area: NAV, name: 'Version history is a chip beside the wordmark (Library and notebook) and not in the notebook menu', run: async (page, { base }) => {
  await openApp(page, base);
  const library = await page.evaluate(() => { const b = document.getElementById('versionChipLibrary'); const r = b.getBoundingClientRect(), w = document.getElementById('homeWordmark').getBoundingClientRect(); return { text: b.textContent.trim(), visible: r.width > 0, rightOfWordmark: r.left >= w.right - 1, top: r.top < 80 }; });
  await page.locator('#versionChipLibrary').click(); await page.waitForSelector('#guideDialog[open]');
  const tab = await page.evaluate(() => document.querySelector('[data-guide="guideVersions"]').getAttribute('aria-selected')); await page.keyboard.press('Escape');
  await openFirst(page);
  const editor = await page.evaluate(() => { const b = document.getElementById('versionChipEditor'); const r = b.getBoundingClientRect(), w = document.getElementById('returnGallery').getBoundingClientRect(); return { text: b.textContent.trim(), visible: r.width > 0, rightOfWordmark: r.left >= w.right - 1 }; });
  await page.locator('#currentNoteOptions').click(); await page.waitForSelector('#noteMenu:not([hidden])');
  const menu = await page.evaluate(() => ({ guide: document.querySelector('#openGuide span')?.textContent.trim(), mentionsVersion: /version/i.test(document.getElementById('noteMenu').textContent) }));
  const newest = await page.evaluate(() => document.querySelector('.version-entry strong').textContent.trim());
  const ok = library.visible && library.rightOfWordmark && library.text === newest && tab === 'true' && editor.visible && editor.rightOfWordmark && editor.text === newest && menu.guide === 'Guide' && !menu.mentionsVersion;
  return ok ? pass(`chip "${newest}" beside the wordmark in the Library and the notebook; it opens the Version log; the notebook menu only says "Guide"`) : fail(JSON.stringify({ library, tab, editor, menu, newest }));
}},
];
