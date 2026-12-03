/* Keep large notebook reads, cloning and writes off the interface thread.
   The database, root record, revision check and stored note format remain unchanged. */
'use strict';
let database;
function openLibrary() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open('_notes-library', 1);
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; reject(new Error('Notebook storage took too long to open.')); }, 2500);
    request.onupgradeneeded = () => request.result.createObjectStore('library');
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
async function writeSnapshot(text, expected) {
  const snapshot = JSON.parse(text);
  if (!Array.isArray(snapshot.notes) || !Array.isArray(snapshot.folders)) throw new Error('Invalid notebook snapshot.');
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('library', 'readwrite', { durability: 'strict' });
    const table = tx.objectStore('library'), request = table.get('current');
    const revision = (expected ?? 0) + 1;
    let mismatch = false, failure;
    request.onsuccess = () => {
      if ((request.result?.revision ?? null) !== expected) { mismatch = true; tx.abort(); }
      else {
        try { table.put({ ...snapshot, revision }, 'current'); }
        catch (error) { failure = error; tx.abort(); }
      }
    };
    tx.oncomplete = () => resolve(revision);
    tx.onabort = () => reject(mismatch ? Object.assign(new Error('Notebooks changed in another tab.'), { name: 'LibraryChangedError' }) :
      failure || tx.error || new Error('Could not save the notebook library.'));
  });
}
self.onmessage = async ({ data }) => {
  try { self.postMessage({ id: data.id, revision: await writeSnapshot(data.text, data.revision) }); }
  catch (error) { self.postMessage({ id: data.id, error: { name: error.name || 'Error', message: error.message || 'Could not save notebooks.' } }); }
};
self.postMessage({ ready: true });
