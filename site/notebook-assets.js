/* PDFs and images share a database. Keep its name and keys stable across releases. */
(function () {
  'use strict';

  const pagesStore = 'pages';
  const imagesStore = 'images';
  let database;

  function open() {
    if (database) return database;
    const opening = new Promise((resolve, reject) => {
      const request = indexedDB.open('mathpad-pdf-pages', 2);
      let blocked = false;
      request.onupgradeneeded = () => {
        for (const name of [pagesStore, imagesStore]) {
          if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        if (blocked) { db.close(); return; }
        const forget = () => { if (database === opening) database = null; };
        db.onversionchange = () => { db.close(); forget(); };
        db.onclose = forget;
        resolve(db);
      };
      request.onblocked = () => {
        blocked = true;
        reject(new Error('Notebook attachments are still open in another tab.'));
      };
      request.onerror = () => reject(request.error || new Error('Could not open notebook attachments.'));
    });
    database = opening;
    opening.catch(() => { if (database === opening) database = null; });
    return opening;
  }

  async function transact(stores, mode, operation) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let request;
      tx.oncomplete = () => resolve(request?.result);
      tx.onabort = () => reject(tx.error || new Error('Could not finish the notebook attachment operation.'));
      try {
        request = operation(tx);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }

  function read(store, key) {
    return transact(store, 'readonly', tx => tx.objectStore(store).get(key));
  }

  function write(store, key, value) {
    return transact(store, 'readwrite', tx => { tx.objectStore(store).put(value, key); });
  }

  async function loadPdfPage(key) {
    const page = await read(pagesStore, key);
    return typeof page === 'string' ? { dataUrl: page } : page || null;
  }

  function removeAssets(pages, images = []) {
    return transact([pagesStore, imagesStore], 'readwrite', tx => {
      for (const key of pages) tx.objectStore(pagesStore).delete(key);
      for (const key of images) tx.objectStore(imagesStore).delete(key);
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  window.NotesNotebookAssets = {
    open, loadPdfPage, removeAssets, blobToDataUrl,
    loadPdfRaster: async key => (await loadPdfPage(key))?.dataUrl,
    savePdfPage: (key, page) => write(pagesStore, key, page),
    loadImageRaster: async key => (await read(imagesStore, key)) || null,
    saveImageRaster: (key, data) => write(imagesStore, key, data)
  };
})();
