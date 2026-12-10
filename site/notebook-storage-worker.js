/* Keep large notebook reads, cloning and writes off the interface thread.
   The database, root record, revision check and stored note format remain unchanged. */
'use strict';
let database;
function openLibrary() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open('_notes-library', 2);
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; reject(new Error('Notebook storage took too long to open.')); }, 2500);
    request.onupgradeneeded = () => {
      const names = request.result.objectStoreNames;
      if (!names.contains('library')) request.result.createObjectStore('library');
      if (!names.contains('notes')) request.result.createObjectStore('notes');
    };
    request.onerror = () => { clearTimeout(timeout); reject(request.error); };
    request.onsuccess = () => {
      clearTimeout(timeout);
      const db = request.result;
      if (timedOut) { db.close(); return; }
      db.onversionchange = () => { db.close(); database = null; };
      db.onclose = () => { database = null; };
      resolve(db);
    };
  }).catch(error => { database = null; throw error; });
  return database;
}
/* Library format 2 (5.36): the root record holds the folders and the order of the notebooks, and every notebook is its own record.
   A save sends only the notebooks that changed, so it no longer gets slower with every notebook added. */
async function writeDelta(delta, expected) {
  if (!Array.isArray(delta.order) || !Array.isArray(delta.folders) || !Array.isArray(delta.notes) || !Array.isArray(delta.removed)) throw new Error('Invalid notebook snapshot.');
  const parsed = delta.notes.map(item => ({ id: item.id, note: JSON.parse(item.text) }));
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['library', 'notes'], 'readwrite', { durability: 'strict' });
    const table = tx.objectStore('library'), notes = tx.objectStore('notes'), request = table.get('current');
    const revision = (expected ?? 0) + 1;
    let mismatch = false, failure;
    request.onsuccess = () => {
      if ((request.result?.revision ?? null) !== expected) { mismatch = true; tx.abort(); return; }
      try {
        parsed.forEach(item => notes.put(item.note, item.id));
        delta.removed.forEach(id => notes.delete(id));
        table.put({ format: 2, folders: delta.folders, order: delta.order, revision }, 'current');
      } catch (error) { failure = error; tx.abort(); }
    };
    tx.oncomplete = () => resolve(revision);
    tx.onabort = () => reject(mismatch ? Object.assign(new Error('Notebooks changed in another tab.'), { name: 'LibraryChangedError' }) :
      failure || tx.error || new Error('Could not save the notebook library.'));
  });
}
self.onmessage = async ({ data }) => {
  try { self.postMessage({ id: data.id, revision: await writeDelta(data.delta, data.revision) }); }
  catch (error) { self.postMessage({ id: data.id, error: { name: error.name || 'Error', message: error.message || 'Could not save notebooks.' } }); }
};
self.postMessage({ ready: true });
