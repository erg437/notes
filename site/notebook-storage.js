(function () {
  'use strict';

  const notesKey = 'mathpad-notes-v1';
  const foldersKey = 'mathpad-folders-v1';
  const moved = '{"storage":"indexeddb"}';
  // Leave space for preferences and sync state before reaching the browser's Web Storage limit.
  const smallLibraryLimit = 1_500_000;
  let database, revision = null, previous, blocked = false;
  let queue = Promise.resolve(), queued = 0;

  function legacy() {
    try {
      return { notes: localStorage.getItem(notesKey), folders: localStorage.getItem(foldersKey) };
    } catch {
      return { notes: null, folders: null };
    }
  }

  function open() {
    if (!database) database = new Promise((resolve, reject) => {
      const request = indexedDB.open('_notes-library', 1);
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        reject(new Error('Notebook storage took too long to open.'));
      }, 2500);
      request.onupgradeneeded = () => { request.result.createObjectStore('library'); };
      request.onsuccess = () => {
        clearTimeout(timeout);
        const db = request.result;
        if (timedOut) { db.close(); return; }
        db.onversionchange = () => { db.close(); database = null; };
        db.onclose = () => { database = null; };
        resolve(db);
      };
      request.onerror = () => { clearTimeout(timeout); reject(request.error); };
    }).catch(error => { database = null; throw error; });
    return database;
  }

  function readLibrary(db) {
    return new Promise((resolve, reject) => {
      const request = db.transaction('library').objectStore('library').get('current');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function load() {
    previous = legacy();
    let saved;
    try { saved = await readLibrary(await open()); }
    catch (error) { if (previous.notes === moved) throw error; }
    if (saved !== undefined) {
      if (!Array.isArray(saved?.notes) || !Array.isArray(saved.folders) || !Number.isSafeInteger(saved.revision)) {
        throw new Error('The larger notebook store could not be read.');
      }
      revision = saved.revision;
      return saved;
    }
    if (previous.notes === moved) throw new Error('The larger notebook store is unavailable.');
    const notes = previous.notes === null ? null : JSON.parse(previous.notes);
    if (previous.notes !== null && !Array.isArray(notes)) throw new Error('Saved notebooks could not be read.');
    let folders;
    try { folders = JSON.parse(previous.folders || '[]'); } catch { folders = []; }
    return { notes, folders };
  }

  function conflict() {
    return Object.assign(new Error('Notebooks changed in another tab.'), { name: 'LibraryChangedError' });
  }

  function checkLegacy() {
    const current = legacy();
    if (current.notes !== previous.notes || current.folders !== previous.folders) throw conflict();
  }

  function writeLibrary(db, snapshot) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('library', 'readwrite', { durability: 'strict' });
      const table = tx.objectStore('library');
      const request = table.get('current');
      let mismatch = false;
      const next = (revision ?? 0) + 1;
      request.onsuccess = () => {
        if ((request.result?.revision ?? null) !== revision) {
          mismatch = true;
          tx.abort();
        } else table.put({ ...snapshot, revision: next }, 'current');
      };
      tx.oncomplete = () => { revision = next; resolve(); };
      tx.onabort = () => reject(mismatch ? conflict() : tx.error || new Error('Could not save the notebook library.'));
    });
  }

  function save(notes, folders) {
    if (blocked) return Promise.reject(new Error('The saved library is unavailable.'));
    if (revision === null && !queued) {
      checkLegacy();
      const noteText = JSON.stringify(notes), folderText = JSON.stringify(folders);
      if (noteText.length + folderText.length <= smallLibraryLimit) {
        try {
          localStorage.setItem(foldersKey, folderText);
          previous.folders = folderText;
          localStorage.setItem(notesKey, noteText);
          previous.notes = noteText;
          return Promise.resolve();
        } catch { /* Try the larger store while keeping the previous notebook copy. */ }
      }
    }
    const snapshot = structuredClone({ notes, folders });
    queued++;
    const work = queue.then(async () => {
      const db = await open();
      if (revision === null) checkLegacy();
      await writeLibrary(db, snapshot);
      // The old Web Storage copy is released only when the new library has committed.
      try {
        if (legacy().notes === previous.notes) {
          localStorage.setItem(notesKey, moved);
          previous.notes = moved;
        }
      } catch { /* On startup the committed IndexedDB copy still takes precedence. */ }
    }).finally(() => { queued--; });
    queue = work.catch(() => {});
    return work;
  }

  window.NotesNotebookStorage = {
    load, save,
    block: () => { blocked = true; },
    expanded: () => revision !== null
  };
})();
