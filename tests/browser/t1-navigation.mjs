import { pass, fail, missing, openApp, openFirst, toLibrary, newNotebook, inLibrary, note } from './lib.mjs';
const A = 'Navigation and organisation';
const four = async page => { for (const n of ['Calculus', 'Linear algebra', 'Mechanics']) await newNotebook(page, n); await toLibrary(page); };
export default [
{ id: 'N1', area: A, name: 'Refresh keeps the open notebook and the Library view', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Refresh test');
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(900);
  const title = await page.locator('#displayTitle').textContent(); const editor = !(await inLibrary(page));
  await toLibrary(page); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(900);
  const lib = await inLibrary(page);
  return editor && title.includes('Refresh test') && lib ? pass('reloaded in editor: same notebook; reloaded in library: library') : fail(`editor=${editor} title=${title} library=${lib}`);
}},
{ id: 'N2', area: A, name: 'Library search, pinning, folders, tags and covers', run: async (page, { base }) => {
  await openApp(page, base); await four(page);
  await page.locator('#librarySearch').fill('mech'); await page.waitForTimeout(250);
  const found = await page.locator('#shelfItems [data-shelf-id]').count();
  await page.locator('#librarySearch').fill('');
  // pin from the tile menu
  await page.locator('#shelfItems [data-shelf-id]').filter({ hasText: 'Calculus' }).locator('.tile-more').click();
  await page.locator('#noteMenu .notebook-details summary').click(); await page.locator('#pinNote').click(); await page.waitForTimeout(250);
  await page.locator('[data-collection="pinned"]').click(); await page.waitForTimeout(250);
  const pinned = await page.locator('#shelfItems [data-shelf-id]').allInnerTexts();
  // folder: create and move a notebook into it, tag it, then search the tag
  await page.locator('[data-collection="all"]').click();
  await page.locator('#galleryNewFolder').click(); await page.locator('#folderName').fill('Year 12'); await page.locator('#saveFolder').click(); await page.waitForTimeout(250);
  const folderListed = (await page.locator('#galleryFolders').innerText()).includes('Year 12');
  await page.locator('#shelfItems [data-shelf-id]').filter({ hasText: 'Mechanics' }).locator('.book-cover-button').click(); await page.waitForTimeout(400);
  await page.locator('#currentNoteOptions').click(); await page.locator('#noteMenu details summary').first().click().catch(() => {});
  await page.locator('#noteFolder').waitFor({ state: 'visible' });
  let moved = false, tagged = false;
  if (await page.locator('#noteFolder').isVisible()) { await page.selectOption('#noteFolder', 'Year 12'); moved = true; }
  if (await page.locator('#noteTags').isVisible()) { await page.locator('#noteTags').fill('forces, exam'); await page.locator('#noteTags').dispatchEvent('change'); tagged = true; }
  await page.keyboard.press('Escape'); await toLibrary(page);
  await page.locator('#galleryFolders .folder-row > button:first-child', { hasText: 'Year 12' }).click(); await page.waitForTimeout(250);
  const inFolder = await page.locator('#shelfItems [data-shelf-id]').allInnerTexts();
  await page.locator('[data-collection="all"]').click(); await page.locator('#librarySearch').fill('forces'); await page.waitForTimeout(250);
  const byTag = await page.locator('#shelfItems [data-shelf-id]').allInnerTexts();
  const ok = found === 1 && pinned.some(t => t.includes('Calculus')) && folderListed && moved && inFolder.some(t => t.includes('Mechanics')) && tagged && byTag.some(t => t.includes('Mechanics'));
  return ok ? pass('search 1 hit; pinned view; folder created and filled; tag searchable') : fail(JSON.stringify({ found, pinned: pinned.length, folderListed, moved, inFolder: inFolder.length, tagged, byTag: byTag.length }));
}},
{ id: 'N3', area: A, name: 'Continue writing row (4+), larger covers, Unsorted visible', run: async (page, { base }) => {
  await openApp(page, base); await four(page);
  const row = await page.locator('#continueRow').isVisible(); const tiles = await page.locator('#continueItems [data-shelf-id]').count();
  const cover = await page.evaluate(() => document.querySelector('#shelfItems .shelf-tile').getBoundingClientRect().width);
  const unsorted = (await page.locator('#galleryFolders').innerText()).includes('Unsorted');
  return row && tiles >= 2 && cover >= 180 && unsorted ? pass(`row shows ${tiles}, tile ${Math.round(cover)}px, Unsorted listed`) : fail(JSON.stringify({ row, tiles, cover, unsorted }));
}},
{ id: 'N4', area: A, name: 'Covers: presets, solid colour, uploaded image, full title in preview', run: async (page, { base }) => {
  await openApp(page, base); await page.locator('#galleryNew').click(); await page.waitForSelector('#coverDialog[open]');
  const presets = await page.locator('#coverOptions button').count();
  await page.locator('#coverTitle').fill('Introduction to partial differential equations'); await page.waitForTimeout(150);
  const clipped = await page.evaluate(() => { const t = document.querySelector('.cover-proof-title'); return t ? t.scrollHeight > t.clientHeight + 2 && getComputedStyle(t).webkitLineClamp === 'none' : true; });
  const solid = page.locator('#coverOptions button', { hasText: /Solid/i });
  if (await solid.count()) await solid.first().click();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
  await page.locator('#coverUpload').setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: png }); await page.waitForTimeout(400);
  const img = await page.evaluate(() => !!document.querySelector('#coverProof img, #coverProof [style*="url"]'));
  return presets >= 4 && !clipped && img ? pass(`${presets} cover options; title wraps; uploaded image shows in preview`) : fail(JSON.stringify({ presets, clipped, img }));
}},
{ id: 'N5', area: A, name: 'Returns to the Library after deleting a notebook', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'Delete me');
  await page.locator('#currentNoteOptions').click(); await page.locator('#deleteNote').click();
  await page.waitForSelector('#confirmDialog[open]'); const msg = await page.locator('#confirmDialog').innerText();
  await page.locator('#confirmAction').click(); await page.waitForTimeout(700);
  const lib = await inLibrary(page); const gone = !(await page.locator('#shelfItems').innerText()).includes('Delete me');
  return lib && gone ? pass('confirm shown: "' + msg.split('\n')[0] + '"; back in library; tile gone') : fail(JSON.stringify({ lib, gone }));
}},
{ id: 'N6', kind: 'B', area: A, name: 'Browser Back and Forward for Library, folders, notebooks and pages', run: async (page, { base }) => {
  await openApp(page, base); await newNotebook(page, 'History test'); await toLibrary(page);
  await page.goBack(); await page.waitForTimeout(700); const backToNote = !(await inLibrary(page));
  await page.goForward(); await page.waitForTimeout(700); const fwdToLib = await inLibrary(page);
  await page.locator('#galleryNewFolder').click(); await page.locator('#folderName').fill('F1'); await page.locator('#saveFolder').click();
  await page.locator('#galleryFolders .folder-row > button:first-child', { hasText: 'F1' }).click(); await page.waitForTimeout(200);
  await page.locator('[data-collection="all"]').click(); await page.waitForTimeout(200);
  await page.goBack(); await page.waitForTimeout(500);
  const folderBack = await page.evaluate(() => document.getElementById('shelfTitle').textContent);
  // pages: next page then Back
  await page.locator('[data-collection="all"]').click(); await page.waitForTimeout(200);
  await openFirst(page); await page.locator('#pagePosition').click(); await page.locator('#addPage').click(); await page.keyboard.press('Escape');
  await page.locator('#previousLeaf').click().catch(() => {}); await page.waitForTimeout(300);
  await page.locator('#nextLeaf').click().catch(() => {}); await page.waitForTimeout(300);
  const p1 = await page.locator('#pagePositionLabel').textContent(); await page.goBack(); await page.waitForTimeout(500);
  const p0 = await page.locator('#pagePositionLabel').textContent().catch(() => '');
  const pageBack = p1 !== p0;
  const ok = backToNote && fwdToLib && folderBack === 'F1' && pageBack;
  return ok ? pass('Back/Forward move between library, folder, notebook and page') : fail(JSON.stringify({ backToNote, fwdToLib, folderBack, pageBack, p1, p0 }));
}},
{ id: 'N7', kind: 'B', area: A, name: 'Full notes gallery (all notebooks, list and cover views, sort)', run: async (page, { base }) => {
  await openApp(page, base); await four(page);
  const all = await page.locator('#shelfItems [data-shelf-id]').count();
  await page.locator('#shelfView').click(); await page.waitForTimeout(200);
  const list = await page.evaluate(() => document.getElementById('shelfItems').classList.contains('list-mode'));
  await page.selectOption('#shelfSort', 'title'); await page.waitForTimeout(200);
  const titles = await page.locator('#shelfItems .note-open-title').allInnerTexts();
  const sorted = titles.join('|') === [...titles].sort((a, b) => a.localeCompare(b)).join('|');
  return all === 4 && list && sorted ? pass('all 4 shown; list view; sort by title') : fail(JSON.stringify({ all, list, sorted, titles }));
}},
];
