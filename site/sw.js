/* Offline support for _notes. Caches the app's own files, never your notebooks (those stay in the browser's
   storage, unchanged).
   - Install: caches the app shell. The list is read from index.html, the stylesheets and the font list, so it never
     needs updating by hand.
   - Pages: network first, so a new version arrives as soon as you are online; the cached page is used offline.
   - Everything else from this site: the cache first, then the network, keeping a copy. Files carry a ?v= release
     number, so a new release fetches new copies. Large files used only on demand (the handwriting model, MathJax
     extensions) are cached the first time they are used.
   Bump VERSION with each release so old app caches are cleared. */
const VERSION = '5.30.1';
const APP_CACHE = 'notes-app-' + VERSION;
const RUNTIME_CACHE = 'notes-runtime';

async function shellFiles() {
  const base = new URL('./', self.location).href;
  const html = await (await fetch(base + 'index.html', { cache: 'no-cache' })).text();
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
  add('notebook-storage-worker.js?v=' + VERSION, base);
  return [...urls];
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    const files = await shellFiles();
    // One failed file must not stop the rest from being cached.
    await Promise.all(files.map(url => cache.add(new Request(url, { cache: 'no-cache' })).catch(() => {})));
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
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        const cache = await caches.open(APP_CACHE); cache.put(new URL('./index.html', self.location).href, fresh.clone());
        return fresh;
      } catch (error) {
        return (await caches.match(new URL('./index.html', self.location).href)) || Response.error();
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') (await caches.open(RUNTIME_CACHE)).put(request, response.clone());
    return response;
  })());
});
