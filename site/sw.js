/* Offline support for _notes. Caches the app's own files, never your notebooks (those stay in the browser's
   storage, unchanged).
   - Install: caches the app shell. The list is read from index.html, the stylesheets and the font list, so it never
     needs updating by hand.
   - Pages: network first, so a new version arrives as soon as you are online; the cached page is used offline.
   - Everything else from this site: the cache first, then the network, keeping a copy. Files carry a ?v= release
     number, so a new release fetches new copies. Large files used only on demand (the handwriting model, MathJax
     extensions) are cached the first time they are used.
   Bump VERSION with each release so old app caches are cleared. */
const VERSION = '9.1';
const ROOT = new URL('./', self.location).href;
const HOME = new URL('index.html', ROOT).href;
const APP_CACHE = 'notes-app-' + VERSION;
const RUNTIME_CACHE = 'notes-runtime';

async function shellFiles() {
  const base = ROOT;
  const page = await fetch(HOME, { cache: 'no-cache' });
  if (!page.ok) throw new Error('Cannot update the offline notebook');
  const html = await page.text();
  if (!html.includes('editor.js?v=' + VERSION)) throw new Error('Incomplete site update');
  const urls = new Set([base, base + 'index.html']);
  const add = (href, from) => { try { const url = new URL(href, from); if (url.origin === self.location.origin) urls.add(url.href); } catch (error) { /* not a URL */ } };
  for (const m of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"#]+)"/g)) add(m[1], base);
  for (const url of [...urls].filter(u => /\.css(\?|$)/.test(u))) {
    try {
      const css = await (await fetch(url)).text();
      for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) add(m[1], url);
    } catch (error) { /* a missing stylesheet is fetched normally later */ }
  }
  for (const name of ['estuary', 'orrery', 'contour', 'herbarium']) add('covers/' + name + '.webp', base);
  add('vendor/math.js', base);
  add('vendor/pdfjs/pdf.worker.min.js', base);
  add('notebook-storage-worker.js?v=' + VERSION, base);
  return [...urls];
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    const files = await shellFiles();
    // Keep the installed version if the new editor cannot run offline.
    // An optional font or cover may still be fetched next time.
    await Promise.all(files.map(async url => {
      try { await cache.add(new Request(url, { cache: 'no-cache' })); }
      catch (error) {
        if (url === HOME || /\.(js|css)(\?|$)/.test(url)) throw error;
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('notes-app-') && key !== APP_CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(ROOT)) return;
  if (request.mode === 'navigate') {
    const path = new URL(request.url).pathname;
    if (path !== new URL(ROOT).pathname && path !== new URL(HOME).pathname) return;
    event.respondWith((async () => {
      const cache = await caches.open(APP_CACHE);
      let response;
      try { response = await fetch(request); } catch { /* use the last working version */ }
      if (!response?.ok) return (await cache.match(HOME)) || response || Response.error();
      // A new index can reference assets that haven't finished installing.
      // Keep this worker's matching index and scripts together until activation.
      return response;
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.type === 'basic' && response.status !== 206) {
      try { await (await caches.open(RUNTIME_CACHE)).put(request, response.clone()); }
      catch { /* A cache quota failure must not hide a working response. */ }
    }
    return response;
  })());
});
