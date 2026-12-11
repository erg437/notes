import { pass, fail, missing, openApp, openFirst, visible } from './lib.mjs';
const A = 'Responsive, accessibility, speed and offline';
async function clipped(page) {
  return page.evaluate(() => { const bad = []; document.querySelectorAll('button, a, input, select, [role=button]').forEach(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || !r.height || c.visibility === 'hidden' || e.closest('[hidden], dialog:not([open]), .panel[hidden]')) return; let sc = e.parentElement; while (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowX)) sc = sc.parentElement; if (sc && sc !== document.documentElement && sc !== document.body) return; if (r.right > innerWidth + 1 || r.left < -1) bad.push((e.id || e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 24)); }); const sx = document.documentElement.scrollWidth > innerWidth + 1; return { bad: bad.slice(0, 6), n: bad.length, sx }; });
}
export default [
{ id: 'R1', kind: 'B', area: A, name: 'Layout at 1440, 820, 500, 375, portrait and landscape', matrix: 'once', run: async (page, { base }) => {
  const out = {}; const sizes = [[1440, 900], [820, 1180], [1180, 820], [500, 900], [375, 812], [812, 375]];
  for (const [w, h] of sizes) { await page.setViewportSize({ width: w, height: h }); await openApp(page, base); const lib = await clipped(page); await openFirst(page); const ed = await clipped(page); out[w + 'x' + h] = { lib: lib.n + (lib.sx ? '+scroll' : ''), ed: ed.n + (ed.sx ? '+scroll' : ''), sample: [...lib.bad, ...ed.bad].slice(0, 3) }; }
  const ok = Object.values(out).every(v => v.lib === '0' && v.ed === '0');
  return ok ? pass('no off-screen controls or sideways scroll at any size') : fail(JSON.stringify(out));
}},
{ id: 'R2', kind: 'B', area: A, name: 'Narrow screens: no clipped toolbar, hidden actions, wrapping library buttons, desktop scrollbars', matrix: 'once', run: async (page, { base }) => {
  const out = {};
  for (const w of [820, 500, 375]) { await page.setViewportSize({ width: w, height: 900 }); await openApp(page, base);
    const wrap = await page.evaluate(() => [...document.querySelectorAll('.gallery-create button, .gallery-header button')].filter(b => b.getBoundingClientRect().height > 48).map(b => b.textContent.trim().slice(0, 16)));
    const bars = await page.evaluate(() => [...document.querySelectorAll('*')].filter(e => { const c = getComputedStyle(e); return (c.overflowX === 'auto' || c.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1 && e.offsetHeight - e.clientHeight > 2; }).map(e => e.className.toString().slice(0, 20)));
    await openFirst(page); const tb = await page.evaluate(() => { const r = document.querySelector('#floatingTools .toolbar').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; });
    // An action counts as reachable when its header button is on screen, or (on phones) its item is in the notebook menu.
    const offHeader = await page.evaluate(() => ['#readingMode', '#findAction', '#topSettings', '#currentNoteOptions', '#returnGallery'].filter(s => { const e = document.querySelector(s); const r = e?.getBoundingClientRect(); return !r || !r.width || r.right > innerWidth; }));
    let actions = offHeader;
    if (offHeader.length && !offHeader.includes('#currentNoteOptions')) {
      await page.locator('#currentNoteOptions').click(); await page.waitForTimeout(200);
      const inMenu = await page.evaluate(() => ({ '#readingMode': '#menuRead', '#findAction': '#menuFind', '#topSettings': '#menuSettings' }));
      const shown = await page.evaluate(ids => ids.filter(id => { const e = document.querySelector(id); return e && e.getBoundingClientRect().width > 0; }), Object.values(inMenu));
      actions = offHeader.filter(s => !shown.includes(inMenu[s])); await page.keyboard.press('Escape');
    }
    out[w] = { wrap, bars, toolbarInView: tb, hiddenActions: actions }; }
  const ok = Object.values(out).every(v => !v.wrap.length && !v.bars.length && v.toolbarInView && !v.hiddenActions.length);
  return ok ? pass('820, 500 and 375: toolbar in view, every header action on screen or in the notebook menu, no wrapping buttons or desktop scrollbars') : fail(JSON.stringify(out).slice(0, 400));
}},
{ id: 'R3', area: A, name: '44px touch targets', matrix: 'once', context: { hasTouch: true, isMobile: true }, run: async (page, { base }) => {
  await page.setViewportSize({ width: 820, height: 1180 }); await openApp(page, base); await openFirst(page);
  const small = await page.evaluate(() => [...document.querySelectorAll('.notebook-mast button, #floatingTools button, .page-intro button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.width < 43.5 || r.height < 43.5) && !b.closest('[hidden]'); }).map(b => (b.id || b.dataset.slot || b.getAttribute('aria-label') || b.textContent.trim()).slice(0, 18) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)));
  return small.length === 0 ? pass('every header, toolbar and prompt control ≥44px on touch') : fail(`${small.length} under 44px: ${small.slice(0, 8).join(', ')}`);
}},
{ id: 'R4', kind: 'B', area: A, name: 'Web app manifest and service worker', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base); await page.waitForTimeout(800);
  const r = await page.evaluate(async () => ({ manifest: document.querySelector('link[rel=manifest]')?.href || '', sw: 'serviceWorker' in navigator ? !!(await navigator.serviceWorker.getRegistration()) : false }));
  return r.manifest && r.sw ? pass('manifest linked; service worker registered') : missing(JSON.stringify(r));
}},
{ id: 'R5', kind: 'B', area: A, name: 'MathJax and PDF.js bundled for offline use', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base);
  const r = await page.evaluate(() => [...document.scripts].map(s => s.src).filter(s => /mathjax|pdf/i.test(s)));
  const origin = new URL(base).origin; const remote = r.filter(s => !s.startsWith(origin));
  return r.length && !remote.length ? pass('served from the site: ' + r.map(s => s.split('/').slice(-2).join('/')).join(', ')) : fail('loaded from a CDN: ' + remote.map(s => new URL(s).host).join(', '));
}},
{ id: 'R6', kind: 'B', area: A, name: 'Handwriting model and maths engine load on first use', matrix: 'once', run: async (page, { base }) => {
  // Startup is the Library. The maths engine may load in idle time once a notebook opens, and must load when a maths
  // dialog opens; the handwriting model loads only when something is converted.
  const reqs = []; page.on('request', r => reqs.push(r.url())); await openApp(page, base); await page.waitForTimeout(1200);
  const atStart = reqs.filter(u => /math\.js|\.onnx|ort-wasm|ort\.wasm/.test(u)).map(u => u.split('/').pop().split('?')[0]);
  await openFirst(page); await page.evaluate(() => document.getElementById('openMathActions').click()); await page.waitForSelector('#studyDialog[open]', { timeout: 15000 });
  await page.locator('#studyBody textarea').first().fill('2 + 3'); await page.waitForTimeout(600);
  const works = /5/.test(await page.evaluate(() => document.querySelector('.math-action-result')?.dataset.latex || ''));
  const model = reqs.filter(u => /\.onnx|ort-wasm/.test(u)).length;
  return atStart.length === 0 && works && !model ? pass('nothing heavy loads with the Library; math.js arrives when a notebook or maths dialog needs it (Maths actions worked: 2 + 3 = 5); the handwriting model only when converting') : fail(JSON.stringify({ atStart, works, model }));
}},
{ id: 'R7', area: A, name: 'Source files in site/ and a separate toolbar module', matrix: 'once', run: async (page, { base }) => {
  const r = await page.goto(base + 'toolbar.js'); return r.ok() ? pass('site/toolbar.js served as its own module') : fail('no toolbar module');
}},
{ id: 'R8', kind: 'B', area: A, name: 'Module split for Library, editor and toolbar', matrix: 'once', run: async (page, { base }) => {
  const get = async f => { const r = await page.request.get(base + f); return r.ok() ? await r.text() : ''; };
  const files = {}; for (const f of ['library.js', 'editor.js', 'toolbar.js', 'studio.js', 'stroke-geometry.js', 'graph-maths.js', 'math-calculate.js', 'ink-reading.js']) files[f] = (await get(f)).split('\n').length - 1;
  const studio = await get('studio.js'), editor = await get('editor.js');
  const separate = files['library.js'] > 0 && files['editor.js'] > 0 && files['toolbar.js'] > 0 && !/function renderShelf/.test(studio) && !/function shapePaths|function fitGraphRanges/.test(editor);
  return separate ? pass('library, editor and toolbar are separate modules; shared maths and geometry in their own files: ' + JSON.stringify(files)) : fail(JSON.stringify(files));
}},
{ id: 'R9', kind: 'B', area: A, name: 'A new version is indicated without interrupting the Library or writing', matrix: 'once', run: async (page, { base }) => {
  await page.context().addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', 1); localStorage.setItem('_notes-seen-version', '5.0'); }
  });
  const state = p => p.evaluate(() => ({ update: document.getElementById('versionChipLibrary').classList.contains('has-update'), modal: !!document.querySelector('dialog[open]') }));
  await openApp(page, base); await page.waitForTimeout(600);
  const afterUpdate = await state(page);
  await page.reload(); await page.waitForTimeout(600);
  const beforeReading = await state(page);
  await page.locator('#versionChipLibrary').click(); await page.waitForSelector('#guideDialog[open]');
  const read = await state(page);
  await page.keyboard.press('Escape');
  await page.reload(); await page.waitForTimeout(600);
  const afterReading = await state(page);
  const fresh = await page.context().browser().newContext(), p2 = await fresh.newPage();
  await openApp(p2, base); const first = await state(p2); await fresh.close();
  const ok = afterUpdate.update && beforeReading.update && !afterUpdate.modal && !beforeReading.modal &&
    read.modal && !read.update && !afterReading.update && !afterReading.modal && first.update && !first.modal;
  return ok ? pass('returning and fresh profiles keep the marker until the version log is read; startup opens no modal') : fail(JSON.stringify({ afterUpdate, beforeReading, read, afterReading, first }));
}},
{ id: 'R10', kind: 'B', area: A, name: 'Works offline after the first visit', matrix: 'once', run: async (page, { base }) => {
  await openApp(page, base); await openFirst(page);
  await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(2500);
  await page.context().setOffline(true); await page.reload(); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ ui: !!document.querySelector('#floatingTools .toolbar'), mathjax: !!window.MathJax?.typesetPromise, pdf: !!window.pdfjsLib }));
  await page.evaluate(() => document.getElementById('openMathActions').click()); await page.waitForTimeout(1500);
  r.engine = await page.evaluate(() => !!window.math); await page.context().setOffline(false);
  return Object.values(r).every(Boolean) ? pass('with the network off the app reloads; equations, PDFs and the maths engine all work') : fail(JSON.stringify(r));
}},
];
