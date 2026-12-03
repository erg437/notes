(function () {
  'use strict';

  const notesKey = 'mathpad-notes-v1';
  const foldersKey = 'mathpad-folders-v1';
  const moved = '{"storage":"indexeddb"}';
  // Leave space for preferences and sync state before reaching the browser's Web Storage limit.
  const smallLibraryLimit = 1_500_000;
  let database, revision = null, previous, blocked = false;
  let queue = Promise.resolve(), queued = 0;
  const scriptURL = new URL(document.currentScript?.src || document.baseURI);
  const writerURL = new URL('notebook-storage-worker.js', scriptURL);
  writerURL.search = scriptURL.search;
  let background, backgroundUnavailable = false, requestId = 0;
  const pending = new Map();

  function backgroundWriter() {
    if (backgroundUnavailable || typeof Worker !== 'function') return Promise.resolve(null);
    if (!background) background = new Promise(resolve => {
      let worker, ready = false, timeout;
      const unavailable = () => {
        clearTimeout(timeout);
        backgroundUnavailable = true;
        worker?.terminate();
        if (!ready) resolve(null);
        // Never retry a submitted write: it may already have committed.
        for (const task of pending.values()) task.reject(new Error('The background notebook save stopped.'));
        pending.clear();
      };
      try { worker = new Worker(writerURL); }
      catch { unavailable(); return; }
      timeout = setTimeout(unavailable, 4000);
      worker.onerror = event => { event.preventDefault(); unavailable(); };
      worker.onmessage = ({ data }) => {
        if (data.ready) { ready = true; clearTimeout(timeout); resolve(worker); return; }
        const task = pending.get(data.id);
        if (!task) return;
        pending.delete(data.id);
        if (data.error) task.reject(Object.assign(new Error(data.error.message), { name: data.error.name }));
        else task.resolve(data.revision);
      };
    });
    return background;
  }

  async function writeSnapshot(text) {
    const worker = await backgroundWriter();
    if (!worker) {
      const db = await open();
      if (revision === null) checkLegacy();
      return writeLibrary(db, JSON.parse(text));
    }
    if (revision === null) checkLegacy();
    const id = ++requestId;
    const next = await new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      try { worker.postMessage({ id, text, revision }); }
      catch (error) { pending.delete(id); reject(error); }
    });
    revision = next;
  }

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
    let text;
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
      text = '{"notes":' + noteText + ',"folders":' + folderText + '}';
    }
    // Capture the call's snapshot without recursively cloning every ink point on the UI thread.
    // The worker decodes it and writes the same revisioned object format used by older releases.
    text ??= JSON.stringify({ notes, folders });
    queued++;
    const work = queue.then(async () => {
      if (revision === null) checkLegacy();
      await writeSnapshot(text);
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
