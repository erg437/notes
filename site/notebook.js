(function () {
  'use strict';

  // Edits, paste, deletion and undo replace these arrays. Restored notes bring new arrays.
  var objectsByCollection = new WeakMap();
  var pagesByNote = new WeakMap();
  var searchRevisions = new WeakMap();
  var pdfByCollection = new WeakMap();

  function objectText(object) {
    if (!object) return '';
    var cells = object.type === 'table' && Array.isArray(object.rows) ? object.rows.flat().join(' ') : '';
    return [object.text, object.expression, object.latex, object.spec?.expression, object.label,
      object.name, object.data?.xLabel, object.data?.yLabel, cells].join(' ');
  }

  function collectionText(cache, items, itemText) {
    if (!Array.isArray(items) || !items.length) return '';
    if (!cache.has(items)) {
      var content = itemText ? items.map(itemText).join(' ') : items.join(' ');
      cache.set(items, content.toLowerCase());
    }
    return cache.get(items);
  }

  function searchRevision(note) { return searchRevisions.get(note) || 0; }

  function invalidate(note) {
    searchRevisions.set(note, searchRevision(note) + 1);
    pagesByNote.delete(note);
    objectsByCollection.delete(note.objects);
    pdfByCollection.delete(note.pdfText);
  }

  function searchTerms(query) {
    return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  }

  // Index text once per revision, never the raster data or individual pen points.
  function pageText(note) {
    var old = pagesByNote.get(note);
    if (old && old.pdf === note.pdfText && old.objects === note.objects && old.options === note.pageOptions &&
        old.height === note.pageHeight) return old.entries;
    var entries = Array.from({ length: Math.ceil(note.pageHeight / 1100) }, function (_, index) {
      return [note.pageOptions?.[index]?.title, note.pdfText?.[index]];
    });
    for (var object of note.objects || []) {
      entries[Math.floor(object.y / 1100)]?.push(objectText(object));
    }
    entries = entries.map(function (parts) {
      var text = parts.join(' ').replace(/\s+/g, ' ').trim();
      return { text: text, lower: text.toLowerCase() };
    });
    pagesByNote.set(note, { pdf: note.pdfText, objects: note.objects, options: note.pageOptions,
      height: note.pageHeight, entries: entries });
    return entries;
  }

  function pageMatches(note, query) {
    if (note.layout === 'canvas' || !query.trim()) return [];
    var number = /^#(\d+)$/.exec(query.trim());
    if (number) {
      var index = Number(number[1]) - 1;
      return index >= 0 && index < Math.ceil(note.pageHeight / 1100) ? [{ index: index, snippet: '' }] : [];
    }
    var terms = searchTerms(query), hits = [];
    pageText(note).forEach(function (entry, index) {
      if (!terms.every(function (term) { return entry.lower.includes(term); })) return;
      var start = Math.max(0, entry.lower.indexOf(terms[0]) - 18);
      var end = start + 76;
      hits.push({ index: index, snippet: (start ? '…' : '') + entry.text.slice(start, end) + (entry.text.length > end ? '…' : '') });
    });
    return hits;
  }

  function matchesSearch(note, terms) {
    if (!terms.length) return true;
    var title = String(note.title || '').trim() || 'Untitled note';
    var details = [title, note.folder, note.pdfFileName, (note.tags || []).join(' ')].join(' ').toLowerCase();
    return terms.every(function (term) {
      return details.includes(term) || collectionText(objectsByCollection, note.objects, objectText).includes(term) ||
        collectionText(pdfByCollection, note.pdfText).includes(term) ||
        Object.values(note.pageOptions || {}).some(function (option) { return String(option?.title || '').toLowerCase().includes(term); });
    });
  }

  function nearbyPages(index, count) {
    if (count <= 12) return Array.from({ length: count }, function (_, i) { return i; });
    var first = Math.max(1, Math.min(count - 6, index - 2));
    var pages = [0];
    if (first > 1) pages.push(null);
    for (var i = first; i < first + 5; i++) pages.push(i);
    if (first + 5 < count - 1) pages.push(null);
    pages.push(count - 1);
    return pages;
  }

  function bookmarkedPages(options, count) {
    return Object.keys(options || {}).filter(function (key) {
      var index = Number(key);
      return Number.isInteger(index) && String(index) === key && index >= 0 && index < count && options[key]?.bookmarked;
    }).map(Number).sort(function (a, b) { return a - b; });
  }

  function validView(view) {
    return view && ['book', 'vertical', 'spread'].includes(view.mode) && Number.isSafeInteger(view.index) && view.index >= 0 &&
      Number.isFinite(view.x) && view.x >= 0 && Number.isFinite(view.y) && view.y >= 0;
  }

  function readView(noteId) {
    try {
      var view = JSON.parse(localStorage.getItem('mathpad-page-view-v1:' + noteId));
      return validView(view) ? view : null;
    } catch (error) { return null; }
  }

  function writeView(noteId, view) {
    if (!validView(view)) return;
    try { localStorage.setItem('mathpad-page-view-v1:' + noteId, JSON.stringify({ index: view.index, mode: view.mode, x: view.x, y: view.y, zoom: view.zoom })); } catch (error) {}
  }

  function forgetView(noteId) {
    try { localStorage.removeItem('mathpad-page-view-v1:' + noteId); } catch (error) {}
  }

  globalThis.MathpadNotebook = { searchRevision, invalidate: invalidate, pageMatches: pageMatches, searchTerms: searchTerms, matchesSearch: matchesSearch,
    nearbyPages: nearbyPages, bookmarkedPages: bookmarkedPages, readView: readView, writeView: writeView, forgetView: forgetView };
})();
