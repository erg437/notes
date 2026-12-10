(function () {
  'use strict';

  const notesKey = 'mathpad-notes-v1';
  const foldersKey = 'mathpad-folders-v1';
  const moved = '{"storage":"indexeddb"}';
  // Leave space for preferences and sync state before reaching the browser's Web Storage limit.
  const smallLibraryLimit = 1_500_000;
  let database, revision = null, previous, blocked = false, known = new Map();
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

  async function writeSnapshot(delta) {
    const worker = await backgroundWriter();
    if (!worker) {
      const db = await open();
      if (revision === null) checkLegacy();
      revision = await writeDelta(db, delta, revision);
      return;
    }
    if (revision === null) checkLegacy();
    const id = ++requestId;
    const next = await new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      try { worker.postMessage({ id, delta, revision }); }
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
      const request = indexedDB.open('_notes-library', 2);
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        reject(new Error('Notebook storage took too long to open.'));
      }, 2500);
      request.onupgradeneeded = () => {
        const names = request.result.objectStoreNames;
        if (!names.contains('library')) request.result.createObjectStore('library');
        if (!names.contains('notes')) request.result.createObjectStore('notes');
      };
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
      const valid = saved?.format === 2 ? Array.isArray(saved.order) : Array.isArray(saved?.notes);
      if (!valid || !Array.isArray(saved.folders) || !Number.isSafeInteger(saved.revision)) {
        throw new Error('The larger notebook store could not be read.');
      }
      revision = saved.revision;
      if (saved.format === 2) return readNotes(saved);
      known = new Map();   // an older single-record library: the first save writes every notebook into the new layout
      return saved;
    }
    if (previous.notes === moved) throw new Error('The larger notebook store is unavailable.');
    const notes = previous.notes === null ? null : JSON.parse(previous.notes);
    if (previous.notes !== null && !Array.isArray(notes)) throw new Error('Saved notebooks could not be read.');
    let folders;
    try { folders = JSON.parse(previous.folders || '[]'); } catch { folders = []; }
    return { notes, folders };
  }

  async function readNotes(root) {
    const db = await open();
    const records = await new Promise((resolve, reject) => {
      const request = db.transaction('notes').objectStore('notes').getAll(undefined);
      const keys = db.transaction('notes').objectStore('notes').getAllKeys();
      let all, ids;
      request.onsuccess = () => { all = request.result; if (ids) resolve({ all, ids }); };
      keys.onsuccess = () => { ids = keys.result; if (all) resolve({ all, ids }); };
      request.onerror = keys.onerror = () => reject(request.error || keys.error);
    });
    const byId = new Map(records.ids.map((id, index) => [id, records.all[index]]));
    const notes = root.order.map(id => byId.get(id));
    if (notes.some(note => !note || typeof note !== 'object')) throw new Error('The larger notebook store could not be read.');
    known = new Map(notes.map(note => [note.id, fingerprint(note)]));
    return { notes, folders: root.folders };
  }

  // A cheap description of a notebook that changes whenever anything a person can edit changes: every plain field, and the size of every
  // list. Edits also stamp updatedAt. The notebook being worked on is always rewritten regardless (see save).
  function fingerprint(note) {
    let text = '';
    for (const key in note) {
      const value = note[key], type = typeof value;
      if (value === null || type === 'number' || type === 'boolean') text += key + '=' + value + '|';
      else if (type === 'string') text += key + '=' + (value.length > 160 ? value.length + ':' + value.slice(0, 60) + value.slice(-60) : value) + '|';
      else if (Array.isArray(value)) {
        // Lists of words (tags) are compared by content; the big lists (strokes, objects, PDF text) by size, which every edit changes
        // along with updatedAt.
        text += key + '#' + value.length + (value.length <= 64 && value.every(item => typeof item === 'string' && item.length <= 80) ? ':' + value.join(',').slice(0, 300) : '') + '|';
      } else if (type === 'object') {
        const small = JSON.stringify(value);
        text += key + '{' + (small.length > 400 ? small.length + ':' + small.slice(0, 120) + small.slice(-120) : small) + '|';
      }
    }
    return text;
  }

  function conflict() {
    return Object.assign(new Error('Notebooks changed in another tab.'), { name: 'LibraryChangedError' });
  }

  function checkLegacy() {
    const current = legacy();
    if (current.notes !== previous.notes || current.folders !== previous.folders) throw conflict();
  }

  function writeDelta(db, delta, expected) {
    return new Promise((resolve, reject) => {
      const parsed = delta.notes.map(item => ({ id: item.id, note: JSON.parse(item.text) }));
      const tx = db.transaction(['library', 'notes'], 'readwrite', { durability: 'strict' });
      const table = tx.objectStore('library'), notes = tx.objectStore('notes');
      const request = table.get('current');
      let mismatch = false;
      const next = (expected ?? 0) + 1;
      request.onsuccess = () => {
        if ((request.result?.revision ?? null) !== expected) { mismatch = true; tx.abort(); return; }
        parsed.forEach(item => notes.put(item.note, item.id));
        delta.removed.forEach(id => notes.delete(id));
        table.put({ format: 2, folders: delta.folders, order: delta.order, revision: next }, 'current');
      };
      tx.oncomplete = () => resolve(next);
      tx.onabort = () => reject(mismatch ? conflict() : tx.error || new Error('Could not save the notebook library.'));
    });
  }

  // What has to be written for this snapshot: notebooks that are new or whose fingerprint changed, those named as always changed
  // (the one being edited), and the ids that have gone. Everything else stays as it is in the database.
  function changes(notes, folders, always) {
    // Without a hint every notebook is written, as before; the editor names the one being worked on so the rest can be skipped.
    const next = new Map(), changed = [], force = new Set(always || []), everything = always === undefined;
    for (const note of notes) {
      const print = fingerprint(note);
      next.set(note.id, print);
      if (everything || known.get(note.id) !== print || force.has(note.id)) changed.push({ id: note.id, text: JSON.stringify(note) });
    }
    const removed = [...known.keys()].filter(id => !next.has(id));
    known = next;
    return { notes: changed, removed, order: notes.map(note => note.id), folders };
  }

  function save(notes, folders, always) {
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
    // Only the notebooks that changed are serialised and sent; the worker writes them in one transaction.
    const delta = changes(notes, folders, always);
    queued++;
    const work = queue.then(async () => {
      if (revision === null) checkLegacy();
      try { await writeSnapshot(delta); }
      catch (error) { known = new Map(); throw error; }   // after a failed write, the next save writes everything again
      keepStorage();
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

  // Ask the browser not to clear the library when the disk is short on space. Allowed silently on installed or often-used sites.
  let persistence = null;
  function keepStorage() {
    if (persistence || !navigator.storage?.persist) return;
    persistence = navigator.storage.persisted().then(already => already || navigator.storage.persist()).catch(() => false);
  }

  window.NotesNotebookStorage = {
    load, save,
    block: () => { blocked = true; },
    expanded: () => revision !== null,
    persisted: () => navigator.storage?.persisted ? navigator.storage.persisted().catch(() => false) : Promise.resolve(false)
  };
})();
