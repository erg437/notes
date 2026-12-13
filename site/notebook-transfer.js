/* The local backup and Drive formats are shared by every published version. */
(function () {
  'use strict';

  const { loadPdfPage, savePdfPage, loadImageRaster, saveImageRaster, blobToDataUrl } = window.NotesNotebookAssets;
  const volatileFields = new Set(['updatedAt', 'camera', 'doubleView']);

  function fingerprint(note) {
    const json = JSON.stringify(note, function (key, value) {
      return this === note && volatileFields.has(key) ? undefined : value;
    });
    // Keep the existing wire fingerprint so a refactor does not create false Drive conflicts.
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < json.length; i++) {
      const code = json.charCodeAt(i);
      h1 = Math.imul(h1 ^ code, 2654435761);
      h2 = Math.imul(h2 ^ code, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + '-' + json.length.toString(36);
  }

  function untouched(note) {
    return !note.deletedAt && !note.strokes.length && !note.objects.length && !note.pdfFileName &&
      !Object.keys(note.pdfPages || {}).length && /^Untitled (notebook|canvas)( \d+)?$/.test(note.title) &&
      !note.pinned && !(note.tags || []).length && !Object.keys(note.pageOptions || {}).length;
  }

  function referenceKey(note, kind) {
    return note.references?.[kind]?.storageKey || note.id + ':reference-' + kind;
  }

  function imageKey(note, objectId) {
    return note.id + ':' + objectId;
  }

  function asDataUrl(value) {
    return value instanceof Blob ? blobToDataUrl(value) : typeof value === 'string' ? value : null;
  }

  async function writeReference(key, dataUrl) {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) throw new Error('A notebook attachment could not be read.');
    const data = await fetch(dataUrl);
    await saveImageRaster(key, await data.blob());
  }

  async function buildBackup(notes, folders, readImage) {
    // Read one snapshot of the notebook metadata before waiting on attachment reads.
    const snapshot = {
      app: 'Mathpad', version: 8,
      notes: structuredClone(notes), folders: structuredClone(folders),
      pdfPages: {}, images: {}, referenceFiles: {}
    };
    for (const note of snapshot.notes) {
      const pageEntries = Object.entries(note.pdfPages || {});
      if (pageEntries.length) {
        const pages = snapshot.pdfPages[note.id] = {};
        for (const [index, key] of pageEntries) pages[index] = await loadPdfPage(key);
      }
      for (const kind of Object.keys(note.references || {})) {
        const data = await asDataUrl(await loadImageRaster(referenceKey(note, kind)));
        if (data) (snapshot.referenceFiles[note.id] ||= {})[kind] = data;
      }
      for (const object of note.objects) {
        if (object.type !== 'image') continue;
        (snapshot.images[note.id] ||= {})[object.id] = await asDataUrl(await readImage(imageKey(note, object.id)));
      }
    }
    return snapshot;
  }

  async function restoreAssets(backup, note) {
    for (const [index, page] of Object.entries(backup.pdfPages?.[note.id] || {})) {
      const key = note.pdfPages[index];
      if (key && page) await savePdfPage(key, page);
    }
    for (const [id, data] of Object.entries(backup.images?.[note.id] || {})) {
      if (typeof data === 'string') await saveImageRaster(imageKey(note, id), data);
    }
    for (const [kind, data] of Object.entries(backup.referenceFiles?.[note.id] || {})) {
      if (typeof data === 'string') await writeReference(referenceKey(note, kind), data);
    }
  }

  function driveAsset(kind, key, read, encode, write, readForUpload = read) {
    return {
      kind, key, name: 'a-' + kind + '-' + String(key).replace(/[^\w.:-]/g, '_'),
      has: async (target = key) => Boolean(await read(target)),
      load: async () => encode(await readForUpload(key)),
      put: (text, target = key) => write(target, text)
    };
  }

  function driveAssets(note, readImage) {
    const assets = [];
    for (const key of Object.values(note.pdfPages || {})) {
      assets.push(driveAsset('pdf', key, loadPdfPage, page => page ? JSON.stringify(page) : null,
        (target, text) => savePdfPage(target, JSON.parse(text))));
    }
    for (const object of note.objects || []) {
      if (object.type === 'image') {
        assets.push(driveAsset('img', imageKey(note, object.id), loadImageRaster, asDataUrl, saveImageRaster, readImage));
      }
    }
    for (const kind of Object.keys(note.references || {})) {
      assets.push(driveAsset('ref', referenceKey(note, kind), loadImageRaster, asDataUrl, writeReference));
    }
    return assets;
  }

  async function copyWithAssets(source, id, label, download) {
    const note = structuredClone(source), oldId = note.id;
    const assets = driveAssets(note);
    function rekey(key) {
      return String(key).startsWith(oldId + ':') ? id + key.slice(oldId.length) : key;
    }
    note.id = id;
    note.title = (note.title || 'Untitled notebook') + ' (' + label + ')';
    delete note.deletedAt;
    for (const index of Object.keys(note.pdfPages || {})) note.pdfPages[index] = rekey(note.pdfPages[index]);
    for (const reference of Object.values(note.references || {})) {
      if (reference?.storageKey) reference.storageKey = rekey(reference.storageKey);
    }
    for (const asset of assets) {
      const text = await download(asset);
      if (text != null) await asset.put(text, rekey(asset.key));
    }
    return note;
  }

  window.NotesNotebookTransfer = { fingerprint, untouched, referenceKey, buildBackup, restoreAssets, driveAssets, copyWithAssets };
})();
