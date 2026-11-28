// Shared helpers for the _notes browser suite. Each check gets a fresh browser
// context, so saved notebooks never leak between checks.
export const pass = (note = '') => ({ status: 'pass', note });
export const fail = (note = '') => ({ status: 'fail', note });
export const missing = (note = '') => ({ status: 'not-found', note });
export const skip = (note = '') => ({ status: 'skipped', note });

export async function openApp(page, base) {
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => window.NotesStudio && document.querySelector('[data-shelf-id], .shelf-empty'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
}
export const inLibrary = page => page.evaluate(() => document.body.classList.contains('gallery-open'));
export async function openFirst(page) {
  await page.locator('[data-shelf-id] .book-cover-button').first().click();
  await page.waitForFunction(() => !document.body.classList.contains('gallery-open'), null, { timeout: 5000 });
  await page.waitForTimeout(400);
}
export async function toLibrary(page) {
  await page.locator('#returnGallery').click();
  await page.waitForFunction(() => document.body.classList.contains('gallery-open'), null, { timeout: 5000 });
  await page.waitForTimeout(300);
}
// Create a notebook from the library. opts: { layout, paper, grid, cover }
export async function newNotebook(page, title, opts = {}) {
  if (!(await inLibrary(page))) await toLibrary(page);
  await page.locator('#galleryNew').click();
  await page.waitForSelector('#coverDialog[open]');
  await page.locator('#coverTitle').fill(title);
  if (opts.layout) await page.selectOption('#coverLayout', opts.layout);
  if (opts.paper) await page.selectOption('#coverPaper', opts.paper);
  if (opts.grid) await page.selectOption('#coverGrid', opts.grid);
  await page.locator('#saveCover').click();
  await page.waitForFunction(() => !document.body.classList.contains('gallery-open'), null, { timeout: 5000 });
  await page.waitForTimeout(400);
}
export async function canvasBox(page) {
  return page.evaluate(() => {
    const c = [...document.querySelectorAll('.page-sheet canvas, #inkCanvas canvas')].filter(c => c.getBoundingClientRect().width > 200)
      .sort((a, b) => b.width * b.height - a.width * a.height)[0] || document.querySelector('.page-sheet');
    const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
}
export async function stroke(page, pts) {
  await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down();
  for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y);
  await page.mouse.up(); await page.waitForTimeout(150);
}
export function circle(cx, cy, r, n = 48) { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; }
// The notebook open in the editor (found by the #note= address), waiting until pred(note) holds.
export async function current(page, pred = () => true, ms = 3000) {
  const t0 = Date.now(); let n = null;
  while (Date.now() - t0 < ms) {
    n = await page.evaluate(() => { const all = JSON.parse(localStorage.getItem('mathpad-notes-v1') || '[]'); const list = Array.isArray(all) ? all : Object.values(all); const m = location.hash.match(/#note=([^&]+)/); const id = m ? decodeURIComponent(m[1]) : null; return list.find(x => x.id === id) || list[0] || null; });
    if (n && pred(n)) return n; await page.waitForTimeout(200);
  }
  return n || { strokes: [], objects: [] };
}
// Set a <select> that may sit inside a collapsed settings group.
export const setSelect = (page, id, value) => page.evaluate(([id, v]) => { const s = document.getElementById(id); s.closest('details')?.setAttribute('open', ''); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, [id, value]);
export const note = page => page.evaluate(() => { const n = JSON.parse(localStorage.getItem('mathpad-notes-v1') || '[]'); return Array.isArray(n) ? n : Object.values(n); });
export const visible = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && !e.closest('[hidden]'); }, sel);
export const exists = (page, sel) => page.evaluate(s => !!document.querySelector(s), sel);
export const toast = page => page.evaluate(() => document.getElementById('toast')?.textContent || '');
export async function tool(page, slot) { await page.locator(`#floatingTools .nt-tool[data-slot="${slot}"], #floatingTools [data-slot="${slot}"]`).first().click(); await page.waitForTimeout(250); }
export async function openNoteMenu(page) { await page.locator('#currentNoteOptions').click(); await page.waitForSelector('#noteMenu:not([hidden])'); }
export async function settings(page) { await page.locator('#topSettings:visible, #gallerySettings:visible').first().click(); await page.waitForSelector('#settingsDialog[open]'); }
