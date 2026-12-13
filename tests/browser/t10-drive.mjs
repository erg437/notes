// 5.15/5.17: Google sign-in, sync between devices, snapshots, and restore from a backup file.
// Google is faked: the sign-in script and the Drive API (appDataFolder) are answered inside the test, so no real
// account is used. A real sign-in is checked by hand on the device.
import { fileURLToPath } from 'url';
import { pass, fail, openApp, newNotebook, note, settings, toLibrary, stroke } from './lib.mjs';
const fixture = fileURLToPath(new URL('./fixtures/three-pages.pdf', import.meta.url));
const A = 'Settings, themes and prompts';
const snaps = store => store.files.filter(f => /^notes-backup-/.test(f.name));
const nbs = store => store.files.filter(f => /^nb-/.test(f.name));
const assetsOf = store => store.files.filter(f => /^a-/.test(f.name));
const titles = async page => (await note(page)).filter(n => !n.deletedAt).map(n => n.title).sort();
const syncNow = async page => { await click(page, 'driveSync'); await page.waitForFunction(() => /Synced|up to date|Sync pending/.test(document.getElementById('driveStatus').textContent) && !document.getElementById('driveSync').disabled, null, { timeout: 10000 }); };
const edit = async (page, from, to) => { await page.evaluate(([f, t]) => { const n = JSON.parse(localStorage.getItem('mathpad-notes-v1')); const x = n.find(y => y.title === f); x.title = t; localStorage.setItem('mathpad-notes-v1', JSON.stringify(n)); }, [from, to]); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800); };

const GSI = `window.__gsi = { revoked: 0, prompts: [], attempts: [] };
window.google = { accounts: { oauth2: {
  initTokenClient: cfg => ({ requestAccessToken: o => {
    window.__gsi.prompts.push(o.prompt);
    window.__gsi.attempts.push({ active: navigator.userActivation.isActive, hint: o.login_hint, scope: cfg.scope });
    setTimeout(() => {
      if (window.__gsi.error) cfg.error_callback({ type: window.__gsi.error });
      else cfg.callback({ access_token: 'fake-token', expires_in: 3600, scope: window.__gsi.scope ?? cfg.scope });
    }, 10);
  } }),
  revoke: (t, cb) => { window.__gsi.revoked++; cb && cb(); } } } };`;

// A tiny in-memory Drive. `store.files` is [{ id, name, createdTime, modifiedTime, props, text }].
async function fakeGoogle(ctx, store = { files: [], seq: 0, contacted: 0, posts: 0 }) {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'Location' };
  await ctx.route('https://accounts.google.com/gsi/client', r => { store.contacted++; return r.fulfill({ status: 200, contentType: 'application/javascript', body: GSI }); });
  await ctx.route('https://www.googleapis.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), method = req.method();
    const json = (body, status = 200, headers = {}) => route.fulfill({ status, contentType: 'application/json', headers: { ...cors, ...headers }, body: JSON.stringify(body) });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    // The resumable upload address identifies the upload itself, so it takes no token (as in the real Drive API).
    if (!url.pathname.startsWith('/upload/drive/v3/resume/') && !/Bearer fake-token/.test(req.headers().authorization || '')) return json({ error: 'unauthorised' }, 401);
    const tick = () => new Date(Date.UTC(2026, 10, 29, 12, 0, 0) + (++store.seq) * 1000).toISOString();
    const pub = f => ({ id: f.id, name: f.name, createdTime: f.createdTime, modifiedTime: f.modifiedTime, size: String(f.text.length), appProperties: f.props });
    const path = url.pathname, mode = url.searchParams.get('uploadType');
    const parse = body => { const parts = body.split(/--notes[a-z0-9]+/).filter(p => /Content-Type/.test(p)); return { meta: JSON.parse(parts[0].split('\r\n\r\n')[1].trim()), text: parts[1].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '') }; };
    const create = (meta, text) => { const t = tick(); const f = { id: 'f' + store.seq, name: meta.name, createdTime: t, modifiedTime: t, props: meta.appProperties || {}, text }; store.files.push(f); return f; };
    const update = (id, meta, text) => { const f = store.files.find(x => x.id === id); if (!f) return null; f.text = text; f.modifiedTime = tick(); if (meta.appProperties) f.props = { ...f.props, ...meta.appProperties }; return f; };
    if (method === 'GET' && path === '/drive/v3/about') return json({ user: store.user || {
      permissionId: 'test-account', displayName: 'Drive tester', emailAddress: 'test@example.com'
    } });
    if (method === 'GET' && path === '/drive/v3/files') {
      store.listings = (store.listings || 0) + 1;
      return json({ files: [...store.files].sort((a, b) => b.createdTime.localeCompare(a.createdTime)).map(pub) });
    }
    if (method === 'POST' && path === '/upload/drive/v3/files' && mode === 'multipart') {
      const { meta, text } = parse(req.postData() || ''); store.posts++;
      if (!meta.parents?.includes('appDataFolder')) return json({ error: 'wrong folder' }, 400);
      return json(pub(create(meta, text)));
    }
    const patch = path.match(/^\/upload\/drive\/v3\/files\/([^/]+)$/);
    if (method === 'PATCH' && patch && mode === 'multipart') { const { meta, text } = parse(req.postData() || ''); const f = update(patch[1], meta, text); return f ? json(pub(f)) : json({}, 404); }
    if ((method === 'POST' || method === 'PATCH') && mode === 'resumable') {
      store.pending = { meta: JSON.parse(req.postData() || '{}'), id: patch?.[1] }; store.resumable = (store.resumable || 0) + 1;
      return route.fulfill({ status: 200, headers: { ...cors, Location: 'https://www.googleapis.com/upload/drive/v3/resume/1' }, body: '' });
    }
    if (method === 'PUT' && path.startsWith('/upload/drive/v3/resume/')) { const { meta, id } = store.pending; store.posts++; return json(pub(id ? update(id, meta, req.postData() || '') : create(meta, req.postData() || ''))); }
    const one = path.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (one && method === 'GET' && store.beforeRead) await store.beforeRead(one[1]);
    if (one && method === 'GET') { const f = store.files.find(x => x.id === one[1]); return f ? route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: f.text }) : json({}, 404); }
    if (one && method === 'DELETE') { store.files = store.files.filter(x => x.id !== one[1]); return route.fulfill({ status: 204, headers: cors }); }
    return json({ error: 'unhandled ' + method + ' ' + path }, 400);
  });
  return store;
}

const open = async page => { await settings(page); };
const click = (page, id) => page.locator('#' + id).click();
const status = page => page.locator('#driveStatus').textContent();
async function signIn(page) { if (await page.locator('#driveSignIn').isVisible()) await click(page, 'driveSignIn'); await page.locator('#driveSignedIn:not([hidden])').waitFor(); await page.waitForFunction(() => /Synced|up to date/.test(document.getElementById('driveStatus').textContent) && !document.getElementById('driveSync').disabled, null, { timeout: 15000 }); }
async function start(page, base, title = 'Drive test') {
  const store = await fakeGoogle(page.context());
  await openApp(page, base); await newNotebook(page, title); await page.waitForTimeout(600);
  return store;
}
async function freshBrowser(page, store) {
  const ctx = await page.context().browser().newContext({ viewport: page.viewportSize() });
  await fakeGoogle(ctx, store);
  const p = await ctx.newPage(); p.setDefaultTimeout(6000); return { ctx, p };
}
const waitToast = async (page, re) => { try { await page.waitForFunction(r => new RegExp(r).test(document.getElementById('toast')?.textContent || ''), re.source); } catch (e) { throw new Error('toast never matched ' + re + '; toast="' + (await toast(page)) + '" status="' + (await status(page)) + '"'); } };
const toast = page => page.evaluate(() => document.getElementById('toast')?.textContent || '');

export default [
{ id: 'G1', area: A, name: 'Google Drive: nothing contacts Google until you sign in; signing in shows Sync, Snapshot, Restore and Sign out', run: async (page, { base }) => {
  const store = await start(page, base);
  const before = store.contacted;
  await open(page);
  const hidden = await page.evaluate(() => document.getElementById('driveSignedIn').hidden && !document.getElementById('driveSignedOut').hidden);
  await signIn(page);
  const shown = await page.evaluate(() => !document.getElementById('driveSignedIn').hidden && document.getElementById('driveSignedOut').hidden);
  const prompt = await page.evaluate(() => window.__gsi.prompts[0]);
  return before === 0 && hidden && shown && prompt === 'select_account' ? pass('no contact before sign-in, then Google asks you to choose an account') : fail(JSON.stringify({ before, hidden, shown, prompt }));
}},
{ id: 'G2', area: A, name: 'Save a snapshot stores the full backup file in the app folder', run: async (page, { base }) => {
  const store = await start(page, base, 'Backed up notebook');
  await open(page); await signIn(page); await click(page, 'driveBackup');
  await page.waitForFunction(() => /Last snapshot/.test(document.getElementById('driveStatus').textContent));
  const f = snaps(store)[0]; const data = f && JSON.parse(f.text);
  const ok = snaps(store).length === 1 && data.app === 'Mathpad' && data.notes.some(n => n.title === 'Backed up notebook');
  return ok ? pass(`1 snapshot "${f.name}", ${data.notes.length} notebook(s), status "${(await status(page)).trim()}"`) : fail(JSON.stringify({ snaps: snaps(store).length }));
}},
{ id: 'G3', area: A, name: 'Restore the latest snapshot brings notebooks back in an empty browser, and the status line says what was added', run: async (page, { base }) => {
  const store = await start(page, base, 'Come back to me');
  await open(page); await signIn(page); await click(page, 'driveBackup');
  await page.waitForFunction(() => /Last snapshot/.test(document.getElementById('driveStatus').textContent));
  store.files = snaps(store); // only the snapshot is left in Drive
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base);
    const emptyBefore = !(await note(p)).some(n => n.title === 'Come back to me');
    await open(p); await signIn(p); await click(p, 'driveRestore');
    await waitToast(p, /Restored \d+ notebook/); await p.waitForTimeout(500);
    const back = (await note(p)).some(n => n.title === 'Come back to me');
    const line = (await status(p)).trim();
    return emptyBefore && back && /^Restored \d+ notebook/.test(line) ? pass('empty browser, then "' + line + '"') : fail(JSON.stringify({ emptyBefore, back, line }));
  } finally { await ctx.close(); }
}},
{ id: 'G4', area: A, name: 'Restoring never overwrites notebooks you already have', run: async (page, { base }) => {
  const store = await start(page, base, 'Original');
  await open(page); await signIn(page); await click(page, 'driveBackup');
  await page.waitForFunction(() => /Last snapshot/.test(document.getElementById('driveStatus').textContent));
  store.files = snaps(store);
  await edit(page, 'Original', 'Changed after backup');
  const before = (await titles(page)).join('|');
  await open(page); await signIn(page); await click(page, 'driveRestore');
  await waitToast(page, /already here|stayed as they were/);
  const after = (await titles(page)).join('|');
  return before === after && /Changed after backup/.test(after) && !/Original/.test(after) ? pass('"' + (await toast(page)).trim() + '"; titles unchanged: ' + after) : fail(JSON.stringify({ before, after }));
}},
{ id: 'G5', area: A, name: 'Restore from a backup file; a file that is not a backup changes nothing', run: async (page, { base }) => {
  const store = await start(page, base, 'From a file');
  await open(page); await signIn(page); await click(page, 'driveBackup');
  await page.waitForFunction(() => /Last snapshot/.test(document.getElementById('driveStatus').textContent));
  const backup = snaps(store)[0].text; store.files = [];
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base); await open(p);
    await p.locator('#backupFileInput').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('{"hello":1}') });
    await waitToast(p, /not a _notes backup/);
    const none = !(await note(p)).some(n => n.title === 'From a file');
    await p.locator('#backupFileInput').setInputFiles({ name: '_notes-backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
    await waitToast(p, /Restored \d+ notebook/); await p.waitForTimeout(500);
    const back = (await note(p)).some(n => n.title === 'From a file');
    return none && back ? pass('bad file rejected with a message; good file restored the notebook') : fail(JSON.stringify({ none, back }));
  } finally { await ctx.close(); }
}},
{ id: 'G6', area: A, name: 'Only the newest three snapshots are kept', run: async (page, { base }) => {
  const store = await start(page, base);
  await open(page); await signIn(page);
  for (let i = 0; i < 5; i++) { await click(page, 'driveBackup'); await page.waitForFunction(() => document.getElementById('driveBackup').disabled === false, null, { timeout: 8000 }); await page.waitForTimeout(150); }
  return snaps(store).length === 3 ? pass('5 snapshots made, 3 kept') : fail(`${snaps(store).length} snapshots kept`);
}},
{ id: 'G7', area: A, name: 'Files above the multipart limit use a resumable upload', run: async (page, { base }) => {
  const store = await start(page, base, 'Large');
  await open(page);
  await page.evaluate(() => { window.NotesDrive.multipartLimit = 50; }); await signIn(page);
  await page.waitForFunction(() => /Synced/.test(document.getElementById('driveStatus').textContent), null, { timeout: 15000 });
  const f = nbs(store).find(x => /Large/.test(x.text));
  return store.resumable >= 1 && f && JSON.parse(f.text).note.title === 'Large' ? pass(`${store.resumable} resumable upload(s); the notebook file arrived intact`) : fail(JSON.stringify({ resumable: store.resumable, files: store.files.map(x => x.name) }));
}},
{ id: 'G8', area: A, name: 'Sign out hides the Drive actions and revokes the token; nothing is lost locally or in Drive', run: async (page, { base }) => {
  const store = await start(page, base, 'Stay put');
  await open(page); await signIn(page); const inDrive = store.files.length; await click(page, 'driveSignOut');
  const state = await page.evaluate(() => ({ revoked: window.__gsi.revoked, backup: document.getElementById('driveSignedIn').hidden, signIn: !document.getElementById('driveSignedOut').hidden, label: document.getElementById('driveSignIn').textContent }));
  const stays = (await note(page)).some(n => n.title === 'Stay put');
  return state.revoked === 1 && state.backup && state.signIn && state.label === 'Sign in' && stays && store.files.length === inDrive ? pass('token revoked, buttons hidden, notebook still here and still in Drive') : fail(JSON.stringify({ ...state, stays, inDrive, now: store.files.length }));
}},
{ id: 'G9', area: A, name: 'Google Drive: a refused request explains itself and leaves notebooks alone', run: async (page, { base }) => {
  const store = await start(page, base, 'Safe');
  await page.context().route('https://www.googleapis.com/drive/v3/files*', r => r.request().method() === 'GET' ? r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, body: '{}' }) : r.fallback());
  await open(page); await click(page, 'driveSignIn');
  await page.waitForFunction(() => /test user/.test(document.getElementById('driveStatus').textContent));
  const stays = (await note(page)).some(n => n.title === 'Safe');
  return stays ? pass('"' + (await status(page)).trim() + '"') : fail('notebook missing');
}},
{ id: 'D1', area: A, name: 'Second device: signing in pulls the first device\'s notebooks, then sends its own; the first picks them up', run: async (page, { base }) => {
  const store = await start(page, base, 'From device one');
  await open(page); await signIn(page);
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base); await newNotebook(p, 'From device two'); await p.waitForTimeout(600);
    await open(p); await signIn(p);
    const two = await titles(p);
    const inDrive = nbs(store).map(f => JSON.parse(f.text).note.title).sort();
    await syncNow(page); await page.waitForTimeout(500);
    const one = await titles(page);
    const ok = two.includes('From device one') && two.includes('From device two') && one.includes('From device two') && inDrive.includes('From device one') && inDrive.includes('From device two');
    return ok ? pass(`device 2 has: ${two.join(', ')}; device 1 then has: ${one.join(', ')}`) : fail(JSON.stringify({ two, one, inDrive }));
  } finally { await ctx.close(); }
}},
{ id: 'D2', area: A, name: 'Sync: a change on one device reaches the other and nothing is duplicated', run: async (page, { base }) => {
  const store = await start(page, base, 'Plan A');
  await open(page); await signIn(page);
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base); await open(p); await signIn(p);
    await edit(page, 'Plan A', 'Plan B'); await open(page); await signIn(page); await syncNow(page);
    await syncNow(p); await p.waitForTimeout(400);
    const two = await titles(p), n = two.filter(t => /Plan/.test(t));
    return n.length === 1 && n[0] === 'Plan B' ? pass('device 2 shows "Plan B" and still has one Plan notebook') : fail(JSON.stringify(two));
  } finally { await ctx.close(); }
}},
{ id: 'D3', area: A, name: 'Sync: a notebook changed on both devices keeps both versions', run: async (page, { base }) => {
  const store = await start(page, base, 'Shared');
  await open(page); await signIn(page);
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base); await open(p); await signIn(p);
    await edit(page, 'Shared', 'Shared on one'); await edit(p, 'Shared', 'Shared on two');
    await open(page); await signIn(page); await syncNow(page);            // device one sends its version
    await open(p); await signIn(p); await syncNow(p); await p.waitForTimeout(400); // device two meets a conflict
    await syncNow(page); await page.waitForTimeout(400);
    const two = (await titles(p)).filter(t => /Shared/.test(t)), one = (await titles(page)).filter(t => /Shared/.test(t));
    const ok = two.length === 2 && two.includes('Shared on two') && two.some(t => /Shared on one \(from another device\)/.test(t)) && one.length === 2;
    return ok ? pass(`device 2: ${two.join(' | ')}; device 1 ends with the same two`) : fail(JSON.stringify({ two, one }));
  } finally { await ctx.close(); }
}},
{ id: 'D4', area: A, name: 'Sync: a notebook moved to Recently deleted follows to the other device', run: async (page, { base }) => {
  const store = await start(page, base, 'Doomed');
  await open(page); await signIn(page);
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base); await open(p); await signIn(p);
    const had = (await titles(p)).includes('Doomed');
    await page.evaluate(() => { const n = JSON.parse(localStorage.getItem('mathpad-notes-v1')); n.find(x => x.title === 'Doomed').deletedAt = new Date().toISOString(); localStorage.setItem('mathpad-notes-v1', JSON.stringify(n)); });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800); await open(page); await signIn(page); await syncNow(page);
    await syncNow(p); await p.waitForTimeout(400);
    const gone = !(await titles(p)).includes('Doomed'), kept = (await note(p)).some(n => n.title === 'Doomed' && n.deletedAt);
    return had && gone && kept ? pass('"Doomed" is in Recently deleted on device 2 (not lost)') : fail(JSON.stringify({ had, gone, kept }));
  } finally { await ctx.close(); }
}},
{ id: 'D5', area: A, name: 'Sync: a notebook deleted for good on one device goes to Recently deleted on the other', run: async (page, { base }) => {
  const store = await start(page, base, 'Purged');
  await open(page); await signIn(page);
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base); await open(p); await signIn(p);
    await page.evaluate(() => { const n = JSON.parse(localStorage.getItem('mathpad-notes-v1')).filter(x => x.title !== 'Purged'); localStorage.setItem('mathpad-notes-v1', JSON.stringify(n)); });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800); await open(page); await signIn(page); await syncNow(page);
    const removed = !nbs(store).some(f => /Purged/.test(f.text));
    await syncNow(p); await p.waitForTimeout(400);
    const trashed = (await note(p)).some(n => n.title === 'Purged' && n.deletedAt);
    return removed && trashed ? pass('removed from Drive; device 2 moved it to Recently deleted') : fail(JSON.stringify({ removed, trashed }));
  } finally { await ctx.close(); }
}},
{ id: 'D6', area: A, name: 'Sync does not replace the notebook you have open; it updates once you leave it', run: async (page, { base }) => {
  const store = await start(page, base, 'Open one');
  await open(page); await signIn(page);
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base); await open(p); await signIn(p); await p.keyboard.press('Escape');
    await p.locator('[data-shelf-id]', { hasText: 'Open one' }).locator('.book-cover-button').first().click();
    await p.waitForFunction(() => !document.body.classList.contains('gallery-open')); await p.waitForTimeout(400);
    await edit(page, 'Open one', 'Open one, edited'); await open(page); await signIn(page); await syncNow(page);
    await p.locator('#topSettings').click(); await p.waitForSelector('#settingsDialog[open]'); await syncNow(p);
    const whileOpen = await p.evaluate(() => window.NotesDrive.state().deferred === 1) && (await titles(p)).includes('Open one') && !(await titles(p)).includes('Open one, edited');
    await p.keyboard.press('Escape'); await p.locator('#returnGallery').click(); await p.waitForFunction(() => document.body.classList.contains('gallery-open')); await p.waitForTimeout(300);
    await open(p); await syncNow(p); await p.waitForTimeout(400);
    const after = (await titles(p)).includes('Open one, edited');
    return whileOpen && after ? pass('unchanged while open; updated after returning to the Library') : fail(JSON.stringify({ whileOpen, after }));
  } finally { await ctx.close(); }
}},
{ id: 'D7', area: A, name: 'Sync: a notebook nobody has written in is not copied to Drive', run: async (page, { base }) => {
  const store = await fakeGoogle(page.context()); await openApp(page, base); await page.waitForTimeout(500);
  const blank = (await note(page)).length;
  await open(page); await signIn(page);
  return nbs(store).length === 0 ? pass(`${blank} untouched notebook(s) here, none uploaded`) : fail(nbs(store).map(f => f.name).join(', '));
}},
{ id: 'D8', area: A, name: 'Sync: PDF pages travel as their own files, uploaded once, and arrive on the other device', run: async (page, { base }) => {
  const store = await start(page, base, 'With a PDF');
  await page.locator('#pdfFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelectorAll('.page-card').length >= 3, null, { timeout: 15000 }); await page.waitForTimeout(1200);
  await open(page); await signIn(page);
  const first = assetsOf(store).length, posts = store.posts;
  await syncNow(page); const again = store.posts - posts;
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base); await open(p); await signIn(p);
    const pages = await p.evaluate(async () => { const note = JSON.parse(localStorage.getItem('mathpad-notes-v1')).find(n => Object.keys(n.pdfPages || {}).length); if (!note) return -1;
      const db = await new Promise(r => { const q = indexedDB.open('mathpad-pdf-pages', 2); q.onsuccess = () => r(q.result); });
      let n = 0; for (const key of Object.values(note.pdfPages)) { n += await new Promise(r => { const q = db.transaction('pages').objectStore('pages').get(key); q.onsuccess = () => r(q.result ? 1 : 0); }); } return n; });
        return first === 3 && again === 0 && pages === 3 ? pass('3 page files uploaded once (nothing re-sent on the next sync); device 2 holds all 3 pages') : fail(JSON.stringify({ first, again, pages }));
  } finally { await ctx.close(); }
}},
{ id: 'D9', area: A, name: 'When Google signs you out, sync pauses with a Reconnect prompt, and reconnecting resumes it', run: async (page, { base }) => {
  const store = await start(page, base, 'Pause test');
  await open(page); await signIn(page); await page.keyboard.press('Escape');
  await page.evaluate(() => { const real = Date.now.bind(Date); window.__skew = 0; Date.now = () => real() + window.__skew; window.__skew = 2 * 3600 * 1000; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForSelector('.sync-pill:not([hidden])');
  const paused = await page.locator('.sync-pill').textContent();
  await page.evaluate(() => { window.__skew = 0; });
  await page.locator('.sync-pill-go').click();
  await page.waitForSelector('.sync-pill', { state: 'hidden' });
  const state = await page.evaluate(() => window.NotesDrive.state());
  return /Sync paused/.test(paused) && state.signedIn && !!state.lastSyncedAt ? pass('prompt "' + paused.replace(/\s+/g, ' ').trim() + '" appeared, then Reconnect signed in and synced') : fail(JSON.stringify({ paused, state }));
}},
{ id: 'D10', area: A, name: 'A page reload does not sign you out: the sign-in is kept for the tab, and automatic sync carries on', run: async (page, { base }) => {
  const store = await start(page, base, 'Reload me');
  await open(page); await signIn(page);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(900);
  const state = await page.evaluate(() => window.NotesDrive.state());
  await open(page);
  const shown = await page.evaluate(() => !document.getElementById('driveSignedIn').hidden && document.getElementById('driveSignedOut').hidden);
  const pill = await page.locator('.sync-pill').isVisible();
  await syncNow(page);
  return state.signedIn && shown && !pill && nbs(store).length >= 1 ? pass('still signed in after a reload (no pill, Sync now works)') : fail(JSON.stringify({ state, shown, pill }));
}},
{ id: 'D11', area: A, name: 'If Google rejects the sign-in, the Account tab says why instead of just signing out', run: async (page, { base }) => {
  const store = await start(page, base, 'Rejected');
  await page.context().route('https://www.googleapis.com/drive/v3/files*', r => r.request().method() === 'GET' ? r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: { message: 'Invalid Credentials' } }) }) : r.fallback());
  await open(page); await click(page, 'driveSignIn');
  await page.waitForFunction(() => /Invalid Credentials/.test(document.getElementById('driveStatus').textContent), null, { timeout: 8000 });
  const text = (await status(page)).trim(), stays = (await note(page)).some(n => n.title === 'Rejected');
  return stays ? pass('"' + text.slice(0, 120) + '"') : fail('notebook missing');
}},
{ id: 'G10', kind: 'B', area: A, name: 'A delayed Google script can continue from a fresh click', matrix: 'once', run: async (page, { base }) => {
  await page.addInitScript(() => {
    const activation = navigator.userActivation;
    window.__waitingForGoogle = true;
    Object.defineProperty(navigator, 'userActivation', {
      get: () => window.__waitingForGoogle ? { isActive: false } : activation
    });
  });
  const store = await start(page, base);
  await open(page); await click(page, 'driveSignIn');
  await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
  const before = await page.evaluate(() => { window.__waitingForGoogle = false; return window.__gsi.attempts.length; });
  await signIn(page);
  const attempt = await page.evaluate(() => window.__gsi.attempts[0]);
  return before === 0 && store.contacted === 1 && attempt?.active && attempt.scope.endsWith('/drive.appdata') ?
    pass('one script load and a fresh click opens the Drive consent window') : fail(JSON.stringify({ before, loads: store.contacted, attempt }));
}},
{ id: 'G11', kind: 'B', area: A, name: 'A blocked popup explains what happened and can be retried', run: async (page, { base }) => {
  await start(page, base);
  await page.addScriptTag({ content: GSI + "\nwindow.__gsi.error = 'popup_failed_to_open';" });
  await open(page); await click(page, 'driveSignIn');
  await page.waitForFunction(() => /blocked the Google window/.test(document.getElementById('driveStatus').textContent));
  await page.evaluate(() => { delete window.__gsi.error; });
  await signIn(page);
  const attempts = await page.evaluate(() => window.__gsi.attempts);
  return attempts.length === 2 && attempts.every(x => x.active) ? pass('blocked popup was explained, and the next click signed in') : fail(JSON.stringify(attempts));
}},
{ id: 'G12', kind: 'B', area: A, name: 'Incomplete consent leaves Google Drive disconnected until Drive access is granted', run: async (page, { base }) => {
  const store = await start(page, base);
  await page.addScriptTag({ content: GSI + "\nwindow.__gsi.scope = '';" });
  await open(page); await click(page, 'driveSignIn');
  await page.waitForFunction(() => /Drive access was not granted/.test(document.getElementById('driveStatus').textContent));
  const before = await page.evaluate(() => window.NotesDrive.state());
  const uploaded = store.posts;
  await page.evaluate(() => { delete window.__gsi.scope; });
  await signIn(page);
  return !before.connected && uploaded === 0 && store.posts > 0 ? pass('nothing synced until consent included the requested Drive scope') : fail(JSON.stringify({ before, uploaded }));
}},
{ id: 'D12', kind: 'B', area: A, name: 'Reconnect verifies the original account before syncing any notebooks', run: async (page, { base }) => {
  const store = await start(page, base, 'Private notebook');
  await open(page); await signIn(page);
  const listings = store.listings;
  store.user = { permissionId: 'different-google-account', emailAddress: 'other@example.com' };
  await page.evaluate(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 2 * 3600 * 1000;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await click(page, 'driveSignIn');
  await page.waitForFunction(() => /different Google account/.test(document.getElementById('driveStatus').textContent));
  const state = await page.evaluate(() => ({ profile: window.NotesDrive.state().profile, hint: window.__gsi.attempts.at(-1).hint }));
  return store.listings === listings && state.profile.email === 'test@example.com' && state.hint === 'test@example.com' &&
    (await titles(page)).includes('Private notebook') ? pass('account mismatch stopped before listing or syncing and kept the original connection') : fail(JSON.stringify({ listings, now: store.listings, state }));
}},
{ id:'D13', area:A, matrix:'once', name:'Changes written offline are queued and reach Drive after reconnecting', async run(page,{base,ctx}) {
  const store=await start(page,base,'Offline calculus');
  await open(page); await signIn(page); await page.keyboard.press('Escape');
  const file=nbs(store).find(f=>JSON.parse(f.text).note.title==='Offline calculus');
  await ctx.setOffline(true);
  try {
    await page.waitForFunction(()=>window.NotesDrive.state().offline);
    await stroke(page,[[455,300],[475,318],[510,290]]);
    await page.waitForFunction(()=>window.NotesDrive.state().pending && document.querySelector('#saveStatus').textContent.includes('Offline'));
    if(JSON.parse(file.text).note.strokes.length) return fail('changed remote notebook while offline');
  } finally { await ctx.setOffline(false); }
  await page.waitForFunction(()=>!window.NotesDrive.state().pending && !window.NotesDrive.state().syncing);
  return JSON.parse(file.text).note.strokes.length===1 ? pass() : fail('missing reconnected edit');
}},
{ id:'D14', area:A, matrix:'once', name:'Opening and writing during a download defers the replacement and keeps both versions', async run(page,{base}) {
  const store=await start(page,base,'Calculus');
  await open(page); await signIn(page); await page.keyboard.press('Escape');
  await toLibrary(page);
  const file=nbs(store).find(f=>JSON.parse(f.text).note.title==='Calculus');
  const replacement=JSON.parse(file.text);
  replacement.note.title='Remote calculus';
  file.text=JSON.stringify(replacement);
  file.props.hash=await page.evaluate(note=>window.NotesBackup.sync.fingerprint(note),replacement.note);
  let unblock,signal;
  const paused=new Promise(resolve=>{signal=resolve;});
  const gate=new Promise(resolve=>{unblock=resolve;});
  store.beforeRead=async id=>{ if(id===file.id){ signal(); await gate; } };
  const sync=page.evaluate(()=>window.NotesDrive.sync());
  try {
    await paused;
    await page.locator('[data-shelf-id]',{hasText:'Calculus'}).locator('.book-cover-button').first().click();
    await page.waitForSelector('body:not(.gallery-open)');
    await stroke(page,[[416,338],[425,356],[480,316]]);
    await page.waitForFunction(()=>window.NotesDrive.state().pending);
  } finally { unblock(); }
  const stats=await sync;
  if(stats.deferred!==1 || !(await note(page)).some(n=>n.title==='Calculus' && n.strokes.length===1))return fail(JSON.stringify(stats));
  await toLibrary(page);
  await page.waitForFunction(()=>!window.NotesDrive.state().syncing && !window.NotesDrive.state().deferred);
  const saved=await note(page),remote=nbs(store).map(f=>JSON.parse(f.text).note);
  const both=notes=>notes.some(n=>n.title==='Calculus' && n.strokes.length===1) && notes.some(n=>n.title.startsWith('Remote calculus'));
  return both(saved)&&both(remote) ? pass() : fail(JSON.stringify([saved,remote].map(ns=>ns.map(n=>n.title))));
}},
];
