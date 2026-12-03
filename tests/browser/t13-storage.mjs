import { fail, newNotebook, openApp, pass } from './lib.mjs';

const area = 'Settings, themes and prompts';
const noteKey = 'mathpad-notes-v1';
const note = { id: 'original', title: 'Original maths notebook', folder: 'Maths', tags: ['revision'],
  pageHeight: 1100, layout: 'vertical', strokes: [{ id: 'first-ink', color: '#202b49', width: 4,
    points: [{ x: 70, y: 70 }, { x: 160, y: 140 }] }], objects: [] };

async function seed(page) {
  await page.addInitScript(({ note, noteKey }) => {
    if (localStorage.getItem(noteKey) === null) localStorage.setItem(noteKey, JSON.stringify([note]));
  }, { note, noteKey });
}

const expanded = page => page.waitForFunction(key => localStorage.getItem(key) === '{"storage":"indexeddb"}', noteKey);

export default [
{ id: 'LS1', kind: 'B', area, name: 'A library larger than Web Storage keeps its existing notebooks, strokes and folders after a reload', matrix: 'once',
  run: async (page, { base }) => {
    await seed(page);
    await openApp(page, base);
    const textLength = 6 * 1024 * 1024;
    await page.evaluate(async size => {
      await window.NotesBackup.restore({
        app: 'Mathpad', notes: [{ id: 'large', title: 'Large reference notebook', pdfText: ['x'.repeat(size)] }]
      });
    }, textLength);
    await expanded(page);
    await page.reload({ waitUntil: 'load' });
    await page.locator('[data-shelf-id="large"]').waitFor();
    const result = await page.evaluate(() => {
      const { sync } = window.NotesBackup, original = sync.export('original').note, large = sync.export('large').note;
      return { size: large.pdfText[0].length, stroke: original.strokes[0].id, folder: original.folder, tag: original.tags[0] };
    });
    return result.size === textLength && result.stroke === 'first-ink' && result.folder === 'Maths' && result.tag === 'revision' ?
      pass('over 6 MiB saved and reopened without dropping ink, notebook labels or folders') : fail(JSON.stringify(result));
  }},
{ id: 'LS2', kind: 'B', area, name: 'A full legacy storage slot spills into IndexedDB without losing earlier notes', matrix: 'once',
  run: async (page, { base }) => {
    await seed(page);
    await openApp(page, base);
    await page.evaluate(key => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name, value) {
        if (this === localStorage && name === key && value.startsWith('[')) throw new DOMException('Full', 'QuotaExceededError');
        return write.call(this, name, value);
      };
    }, noteKey);
    await newNotebook(page, 'After the storage limit');
    await expanded(page);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.NotesBackup?.sync.snapshot().some(n => n.title === 'After the storage limit'));
    const kept = await page.evaluate(() => Boolean(window.NotesBackup.sync.export('original')?.note.strokes.length));
    return kept ? pass('both the original and the new notebook survived the simulated limit and reload') : fail('original ink missing');
  }},
{ id: 'LS3', kind: 'B', area, name: 'An outdated tab cannot replace a more recent expanded library', matrix: 'once',
  run: async (page, { base }) => {
    await seed(page);
    await openApp(page, base);
    await page.evaluate(() => window.NotesBackup.restore({
      app: 'Mathpad', notes: [{ id: 'large', title: 'Large notebook', pdfText: ['x'.repeat(1_510_000)] }]
    }));
    await expanded(page);
    const stale = await page.context().newPage();
    try {
      await openApp(stale, base);
      await page.evaluate(() => window.NotesBackup.restore({ app: 'Mathpad', notes: [{ id: 'newer', title: 'Newer notebook' }] }));
      const saved = await stale.evaluate(async () => {
        try {
          await window.NotesBackup.restore({ app: 'Mathpad', notes: [{ id: 'stale', title: 'Older tab edit' }] });
          return true;
        } catch { return false; }
      });
      await page.reload({ waitUntil: 'load' });
      await page.locator('[data-shelf-id="newer"]').waitFor();
      const replaced = await page.evaluate(() => Boolean(window.NotesBackup.sync.export('stale')));
      return !saved && !replaced ? pass('the outdated write failed visibly and kept the newer notebook') : fail(JSON.stringify({ saved, replaced }));
    } finally { await stale.close(); }
  }},
{ id: 'LS4', kind: 'B', area, name: 'A failed migration keeps the existing local notebook copy', matrix: 'once', context: { serviceWorkers: 'block' },
  run: async (page, { base }) => {
    await page.route('**/notebook-storage-worker.js*', async route => {
      const response = await route.fetch();
      const failure = `const originalTransaction = IDBDatabase.prototype.transaction;
        IDBDatabase.prototype.transaction = function (table, mode, ...args) {
          if (this.name === '_notes-library' && mode === 'readwrite') throw new DOMException('Blocked', 'QuotaExceededError');
          return originalTransaction.call(this, table, mode, ...args);
        };`;
      await route.fulfill({ response, body: failure + await response.text() });
    });
    await seed(page);
    await openApp(page, base);
    const result = await page.evaluate(async key => {
      const stored = localStorage.getItem(key);
      const transaction = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (table, mode, ...args) {
        if (this.name === '_notes-library' && mode === 'readwrite') throw new DOMException('Blocked', 'QuotaExceededError');
        return transaction.call(this, table, mode, ...args);
      };
      let saved = false;
      try {
        await window.NotesBackup.restore({ app: 'Mathpad', notes: [{ id: 'temp', title: 'Pending', pdfText: ['x'.repeat(1_510_000)] }] });
        saved = true;
      } catch { /* the expanded write was blocked */ }
      return { saved, same: localStorage.getItem(key) === stored };
    }, noteKey);
    await page.reload({ waitUntil: 'load' });
    await page.locator('[data-shelf-id="original"]').waitFor();
    const pending = await page.evaluate(() => Boolean(window.NotesBackup.sync.export('temp')));
    return !result.saved && result.same && !pending ? pass('the expanded write failed and the original notebook still opens') : fail(JSON.stringify({ ...result, pending }));
  }},
{ id: 'LS5', kind: 'B', area, name: 'A backup with an older PDF raster, image and reference file survives restore and a Drive conflict copy', matrix: 'once',
  run: async (page, { base }) => {
    await openApp(page, base);
    const result = await page.evaluate(async () => {
      const { build, restore, sync } = window.NotesBackup;
      const id = 'attachments';
      const raster = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQ3UAAAAASUVORK5CYII=';
      const reference = 'data:text/plain;base64,UmV2aXNpb24gbm90ZXM=';
      const restored = await restore({
        app: 'Mathpad', version: 8,
        notes: [{ id, title: 'Notebook with attachments', pdfPageCount: 1, pdfFileName: 'pages.pdf',
          objects: [{ id: 'picture', type: 'image', x: 30, y: 40, w: 50, h: 50 }],
          references: { extra: { storageKey: id + ':reference-extra', name: 'notes.txt' } } }],
        pdfPages: { [id]: { 0: raster } },
        images: { [id]: { picture: raster } },
        referenceFiles: { [id]: { extra: reference } }
      });
      const { id: copyId } = await sync.copy(sync.export(id), asset => asset.load(), 'Device copy');
      await sync.commit();
      const backup = await build();
      const unchanged = [id, copyId].every(key => backup.pdfPages[key]?.[0]?.dataUrl === raster &&
        backup.images[key]?.picture === raster && backup.referenceFiles[key]?.extra === reference);
      const originalAssets = sync.assets(sync.export(id).note).map(asset => asset.name);
      const copyAssets = sync.assets(sync.export(copyId).note).map(asset => asset.name);
      return { restored: restored.added, unchanged, keys: originalAssets,
        independent: copyAssets.length === 3 && copyAssets.every(key => !originalAssets.includes(key)) };
    });
    return result.restored === 1 && result.unchanged && result.independent &&
      result.keys.join(',') === 'a-pdf-attachments:0,a-img-attachments:picture,a-ref-attachments:reference-extra' ?
      pass('the three attachment types kept their contents and the sync copy got its own keys') : fail(JSON.stringify(result));
  }}
];
