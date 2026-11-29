// 5.15: Google sign-in with Drive backup and restore, and restore from a backup file.
// Google is faked: the sign-in script and the Drive API (appDataFolder) are answered inside the test, so no real
// account is used. A real sign-in is checked by hand on the device.
import { pass, fail, openApp, newNotebook, note, settings } from './lib.mjs';
const A = 'Settings, themes and prompts';

const GSI = `window.__gsi = { revoked: 0, prompts: [] };
window.google = { accounts: { oauth2: {
  initTokenClient: cfg => ({ requestAccessToken: o => { window.__gsi.prompts.push(o.prompt); setTimeout(() => cfg.callback({ access_token: 'fake-token', expires_in: 3600 }), 10); } }),
  revoke: (t, cb) => { window.__gsi.revoked++; cb && cb(); } } } };`;

// A tiny in-memory Drive. `store.files` is [{ id, name, createdTime, text }].
async function fakeGoogle(ctx, store = { files: [], seq: 0, contacted: 0 }) {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'Location' };
  await ctx.route('https://accounts.google.com/gsi/client', r => { store.contacted++; return r.fulfill({ status: 200, contentType: 'application/javascript', body: GSI }); });
  await ctx.route('https://www.googleapis.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), method = req.method();
    const json = (body, status = 200, headers = {}) => route.fulfill({ status, contentType: 'application/json', headers: { ...cors, ...headers }, body: JSON.stringify(body) });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    // The resumable upload address identifies the upload itself, so it takes no token (as in the real Drive API).
    if (!url.pathname.startsWith('/upload/drive/v3/resume/') && !/Bearer fake-token/.test(req.headers().authorization || '')) return json({ error: 'unauthorised' }, 401);
    const add = (name, text) => { const f = { id: 'f' + (++store.seq), name, createdTime: new Date(Date.UTC(2026, 10, 29, 12, 0, store.seq)).toISOString(), text }; store.files.push(f); return f; };
    const pub = f => ({ id: f.id, name: f.name, createdTime: f.createdTime, size: String(f.text.length) });
    const path = url.pathname;
    if (method === 'GET' && path === '/drive/v3/files') return json({ files: [...store.files].sort((a, b) => b.createdTime.localeCompare(a.createdTime)).map(pub) });
    if (method === 'POST' && path === '/upload/drive/v3/files' && url.searchParams.get('uploadType') === 'multipart') {
      const body = req.postData() || '', parts = body.split(/--notes[a-z0-9]+/).filter(p => /Content-Type/.test(p));
      const meta = JSON.parse(parts[0].split('\r\n\r\n')[1].trim()), text = parts[1].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '');
      if (!meta.parents?.includes('appDataFolder')) return json({ error: 'wrong folder' }, 400);
      return json(pub(add(meta.name, text)));
    }
    if (method === 'POST' && path === '/upload/drive/v3/files' && url.searchParams.get('uploadType') === 'resumable') {
      store.pending = JSON.parse(req.postData() || '{}'); store.resumable = (store.resumable || 0) + 1;
      return route.fulfill({ status: 200, headers: { ...cors, Location: 'https://www.googleapis.com/upload/drive/v3/resume/1' }, body: '' });
    }
    if (method === 'PUT' && path.startsWith('/upload/drive/v3/resume/')) return json(pub(add(store.pending.name, req.postData() || '')));
    const one = path.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (one && method === 'GET') { const f = store.files.find(x => x.id === one[1]); return f ? route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: f.text }) : json({}, 404); }
    if (one && method === 'DELETE') { store.files = store.files.filter(x => x.id !== one[1]); return route.fulfill({ status: 204, headers: cors }); }
    return json({ error: 'unhandled ' + method + ' ' + path }, 400);
  });
  return store;
}

const open = async page => { await settings(page); };
const click = (page, id) => page.locator('#' + id).click();
const status = page => page.locator('#driveStatus').textContent();
async function signIn(page) { await click(page, 'driveSignIn'); await page.locator('#driveSignedIn:not([hidden])').waitFor(); }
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
{ id: 'G1', area: A, name: 'Google Drive: nothing contacts Google until you sign in; signing in shows Back up, Restore and Sign out', run: async (page, { base }) => {
  const store = await start(page, base);
  const before = store.contacted;
  await open(page);
  const hidden = await page.evaluate(() => document.getElementById('driveSignedIn').hidden && !document.getElementById('driveSignedOut').hidden);
  await signIn(page);
  const shown = await page.evaluate(() => !document.getElementById('driveSignedIn').hidden && document.getElementById('driveSignedOut').hidden);
  const prompt = await page.evaluate(() => window.__gsi.prompts[0]);
  return before === 0 && hidden && shown && prompt === 'consent' ? pass(`no contact before sign-in, then Back up / Restore / Sign out shown (first sign-in asks for consent)`) : fail(JSON.stringify({ before, hidden, shown, prompt }));
}},
{ id: 'G2', area: A, name: 'Back up to Google Drive stores the full backup file in the app folder', run: async (page, { base }) => {
  const store = await start(page, base, 'Backed up notebook');
  await open(page); await signIn(page); await click(page, 'driveBackup');
  await page.waitForFunction(() => /Last backed up/.test(document.getElementById('driveStatus').textContent));
  const f = store.files[0]; const data = f && JSON.parse(f.text);
  const ok = store.files.length === 1 && /^notes-backup-.*\.json$/.test(f.name) && data.app === 'Mathpad' && data.notes.some(n => n.title === 'Backed up notebook');
  return ok ? pass(`1 file "${f.name}", ${data.notes.length} notebook(s), status "${(await status(page)).trim()}"`) : fail(JSON.stringify({ files: store.files.length, name: f?.name }));
}},
{ id: 'G3', area: A, name: 'Restore from Google Drive brings notebooks back in an empty browser, and the status line says what was added', run: async (page, { base }) => {
  const store = await start(page, base, 'Come back to me');
  await open(page); await signIn(page); await click(page, 'driveBackup');
  await page.waitForFunction(() => /Last backed up/.test(document.getElementById('driveStatus').textContent));
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base);
    const emptyBefore = !(await note(p)).some(n => n.title === 'Come back to me');
    await open(p); await signIn(p); await click(p, 'driveRestore');
    await waitToast(p, /Restored \d+ notebook/);
    await p.waitForTimeout(500);
    const back = (await note(p)).some(n => n.title === 'Come back to me');
    const line = (await status(p)).trim();
    return emptyBefore && back && /^Restored \d+ notebook/.test(line) ? pass('empty browser, then "' + line + '"') : fail(JSON.stringify({ emptyBefore, back, line }));
  } finally { await ctx.close(); }
}},
{ id: 'G4', area: A, name: 'Restoring never overwrites notebooks you already have', run: async (page, { base }) => {
  const store = await start(page, base, 'Original');
  await open(page); await signIn(page); await click(page, 'driveBackup');
  await page.waitForFunction(() => /Last backed up/.test(document.getElementById('driveStatus').textContent));
  // Change the notebook here after the backup, then restore: the local change must survive.
  await page.evaluate(() => { const n = JSON.parse(localStorage.getItem('mathpad-notes-v1')); n.find(x => x.title === 'Original').title = 'Changed after backup'; localStorage.setItem('mathpad-notes-v1', JSON.stringify(n)); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800);
  const before = (await note(page)).map(n => n.title).sort().join('|');
  await open(page); await signIn(page); await click(page, 'driveRestore');
  await page.waitForFunction(() => /already here|stayed as they were/.test(document.getElementById('toast')?.textContent || ''));
  const after = (await note(page)).map(n => n.title).sort().join('|');
  return before === after && /Changed after backup/.test(after) && !/Original/.test(after) ? pass('"' + (await toast(page)).trim() + '"; titles unchanged: ' + after) : fail(JSON.stringify({ before, after }));
}},
{ id: 'G5', area: A, name: 'Restore from a backup file; a file that is not a backup changes nothing', run: async (page, { base }) => {
  const store = await start(page, base, 'From a file');
  await open(page); await signIn(page); await click(page, 'driveBackup');
  await page.waitForFunction(() => /Last backed up/.test(document.getElementById('driveStatus').textContent));
  const backup = store.files[0].text;
  const { ctx, p } = await freshBrowser(page, store);
  try {
    await openApp(p, base); await open(p);
    await p.locator('#backupFileInput').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('{"hello":1}') });
    await p.waitForFunction(() => /not a _notes backup/.test(document.getElementById('toast')?.textContent || ''));
    const none = !(await note(p)).some(n => n.title === 'From a file');
    await p.locator('#backupFileInput').setInputFiles({ name: '_notes-backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
    await waitToast(p, /Restored \d+ notebook/);
    await p.waitForTimeout(500);
    const back = (await note(p)).some(n => n.title === 'From a file');
    return none && back ? pass('bad file rejected with a message; good file restored the notebook') : fail(JSON.stringify({ none, back }));
  } finally { await ctx.close(); }
}},
{ id: 'G6', area: A, name: 'Only the newest three Drive backups are kept', run: async (page, { base }) => {
  const store = await start(page, base);
  await open(page); await signIn(page);
  for (let i = 0; i < 5; i++) { await click(page, 'driveBackup'); await page.waitForFunction(n => document.getElementById('driveBackup').disabled === false, null, { timeout: 8000 }); await page.waitForTimeout(150); }
  const names = store.files.map(f => f.name).sort();
  return store.files.length === 3 ? pass('5 backups made, 3 kept: newest ' + names[2].slice(13, 33)) : fail(`${store.files.length} files kept`);
}},
{ id: 'G7', area: A, name: 'Backups above the multipart limit use a resumable upload', run: async (page, { base }) => {
  const store = await start(page, base, 'Large');
  await open(page);
  await page.evaluate(() => { window.NotesDrive.multipartLimit = 50; }); await signIn(page); await click(page, 'driveBackup');
  await page.waitForFunction(() => /Last backed up/.test(document.getElementById('driveStatus').textContent), null, { timeout: 15000 });
  return store.resumable === 1 && store.files.length === 1 && store.files[0].text.length > 50 ? pass(`resumable upload used above the multipart limit, ${store.files[0].text.length} bytes stored`) : fail(JSON.stringify({ resumable: store.resumable, files: store.files.length }));
}},
{ id: 'G8', area: A, name: 'Sign out hides the Drive actions and revokes the token; nothing is lost locally', run: async (page, { base }) => {
  const store = await start(page, base, 'Stay put');
  await open(page); await signIn(page); await click(page, 'driveSignOut');
  const state = await page.evaluate(() => ({ revoked: window.__gsi.revoked, backup: document.getElementById('driveSignedIn').hidden, signIn: !document.getElementById('driveSignedOut').hidden, label: document.getElementById('driveSignIn').textContent }));
  const stays = (await note(page)).some(n => n.title === 'Stay put');
  return state.revoked === 1 && state.backup && state.signIn && state.label === 'Sign in with Google' && stays ? pass('token revoked, buttons hidden, "' + state.label + '", notebook still here') : fail(JSON.stringify({ ...state, stays }));
}},
{ id: 'G9', area: A, name: 'Google Drive: a refused request explains itself and leaves notebooks alone', run: async (page, { base }) => {
  const store = await start(page, base, 'Safe');
  await page.context().route('https://www.googleapis.com/drive/v3/files*', r => r.request().method() === 'GET' ? r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, body: '{}' }) : r.fallback());
  await open(page); await signIn(page); await click(page, 'driveRestore');
  await page.waitForFunction(() => /test user/.test(document.getElementById('driveStatus').textContent));
  const stays = (await note(page)).some(n => n.title === 'Safe');
  return stays ? pass('"' + (await status(page)).trim() + '"') : fail('notebook missing');
}},
];
