import { fail, openApp, openFirst, pass } from './lib.mjs';
const area = 'Responsive notebook saves';
const large = () => ({ id: 'background-note', title: 'Background notebook', pageHeight: 1100, layout: 'vertical',
  strokes: [{ id: 'ink', mode: 'pen', width: 3, color: '#202b49', points: [{ x: 30, y: 40 }, { x: 90, y: 60 }] }],
  objects: [], pdfText: ['x'.repeat(1_600_000)] });

export default [
  { id: 'RF1', kind: 'B', area, matrix: 'once', name: 'Expanded saves run off the UI thread and retain the existing stored object format', async run(page, { base }) {
    await openApp(page, base);
    const value = large();
    const saved = await page.evaluate(async note => {
      const clone = window.structuredClone, put = IDBObjectStore.prototype.put;
      let uiClones = 0, uiPuts = 0;
      window.structuredClone = () => { uiClones++; throw new Error('Do not clone the library on the UI thread'); };
      IDBObjectStore.prototype.put = function () { uiPuts++; throw new Error('Do not write the large library on the UI thread'); };
      try {
        await window.NotesNotebookStorage.save([note], [{ name: 'Unsorted', colour: 'iris' }]);
        const result = await window.NotesNotebookStorage.load();
        return { uiClones, uiPuts, title: result.notes[0].title, point: result.notes[0].strokes[0].points[1],
          expanded: window.NotesNotebookStorage.expanded(), length: result.notes[0].pdfText[0].length };
      } finally { window.structuredClone = clone; IDBObjectStore.prototype.put = put; }
    }, value);
    await page.reload({ waitUntil: 'load' });
    await page.locator('#shelfItems [data-shelf-id="background-note"]').waitFor();
    return !saved.uiClones && !saved.uiPuts && saved.title === value.title && saved.point.x === 90 && saved.length === 1_600_000 && saved.expanded ?
      pass('background save preserved the revisioned notes/folders object, handwriting and large text; reopened after reload') : fail(JSON.stringify(saved));
  }},
  { id: 'RF2', kind: 'B', area, matrix: 'once', name: 'Unavailable workers fall back to a durable local save', async run(page, { base }) {
    await openApp(page, base);
    const saved = await page.evaluate(async note => {
      window.Worker = class { constructor() { throw new DOMException('Workers blocked', 'SecurityError'); } };
      await window.NotesNotebookStorage.save([note], []);
      const result = await window.NotesNotebookStorage.load();
      return result.notes[0].id === note.id && result.notes[0].pdfText[0].length === note.pdfText[0].length;
    }, large());
    return saved ? pass('saving still works with workers blocked, without changing the saved note format') : fail('fallback did not retain the notebook');
  }},
  { id: 'RF3', kind: 'B', area, matrix: 'once', name: 'Queued background saves capture the data at each call and preserve the latest edit', async run(page, { base }) {
    await openApp(page, base);
    const result = await page.evaluate(async note => {
      const storage = window.NotesNotebookStorage;
      const first = storage.save([note], []);
      note.strokes[0].points[0].x = 120;
      await first;
      const initial = (await storage.load()).notes[0].strokes[0].points[0].x;
      const second = storage.save([note], []);
      note.strokes[0].points[0].x = 160;
      const third = storage.save([note], []);
      await Promise.all([second, third]);
      const latest = (await storage.load()).notes[0].strokes[0].points[0].x;
      return { initial, latest };
    }, large());
    return result.initial === 30 && result.latest === 160 ? pass('a later mutation cannot change an in-flight snapshot; the latest queued edit wins') : fail(JSON.stringify(result));
  }},
  { id: 'RF4', kind: 'B', area, name: 'Saving while the Pages sidebar is open retains its rows and refreshes previews', async run(page, { base }) {
    let step = 'open notebook';
    try {
    await openApp(page, base);
    await openFirst(page);
    step = 'select pen';
    await page.locator('#floatingTools [data-slot="pen"]').first().click();
    step = 'open Pages sidebar';
    await page.locator('#showPages').click();
    await page.locator('#railThumbs .thumb-row').first().waitFor();
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#railThumbs canvas');
      return canvas && canvas.getContext('2d').getImageData(0, 0, 1, 1).data[3] > 0;
    });
    const before = await page.locator('#railThumbs .thumb-row').first().evaluate(row => { row.dataset.perfKept = 'yes'; return row.querySelector('canvas').toDataURL(); });
    const box = await page.locator('#pageSheet').boundingBox();
    const rail = await page.locator('#pageRail').boundingBox();
    const x = Math.max(box.x + 120, rail.x + rail.width + 40), y = box.y + 150;
    step = 'draw ink';
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + 130, y + 30, { steps: 12 }); await page.mouse.up();
    step = 'wait for preview refresh';
    await page.waitForFunction(previous => {
      const row = document.querySelector('#railThumbs .thumb-row');
      return row?.dataset.perfKept === 'yes' && row.querySelector('canvas').toDataURL() !== previous;
    }, before);
    return pass('an autosave updates the preview without recreating the sidebar or losing row focus');
    } catch (error) { return fail(step + ': ' + error.message.split('\n')[0]); }
  }}
];
