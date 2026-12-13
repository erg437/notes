// Usage: node run.mjs --base http://localhost:8110/notes/ --label after-batch-1 [--quick] [--only id1,id2]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? a.push([v.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]) : 0, a), []));
const base = args.base || 'http://localhost:8110/notes/';
const label = args.label || 'run';
if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(label)) throw new Error('Invalid results label');
const only = args.only ? String(args.only).split(',') : null;
// 1440 and 820 in a light and a dark palette, plus the Lenovo Yoga 7 2-in-1 (14", 1920×1200 at 150%) as a touch
// screen in landscape (1280×800) and portrait (800×1280).
const ALL = [{ w: 1440, pal: 'paper' }, { w: 1440, pal: 'midnight' }, { w: 820, pal: 'paper' }, { w: 820, pal: 'midnight' },
  { w: 1280, h: 800, pal: 'paper', touch: true }, { w: 800, h: 1280, pal: 'midnight', touch: true }];
// --config 2 runs one configuration (so four processes can run in parallel); 'once' checks run in config 0 only.
if (args.config !== undefined && (args.quick || !/^\d+$/.test(args.config) || !ALL[args.config])) throw new Error('Choose one configuration from 0 to 5 or use --quick');
const matrix = args.quick ? [ALL[0]] : args.config !== undefined ? [ALL[+args.config]] : ALL;
const onceHere = args.config === undefined || +args.config === 0;
const files = fs.readdirSync(new URL('.', import.meta.url)).filter(f => /^t\d.*\.mjs$/.test(f)).sort();
const checks = [];
for (const f of files) for (const c of (await import('./' + f)).default) checks.push(c);
const ids = new Set(checks.map(check => check.id));
if (ids.size !== checks.length) throw new Error('Each browser check needs a unique ID');
if (only?.some(id => !ids.has(id))) throw new Error('Unknown check in --only');
const browser = await chromium.launch(process.env.NOTES_CHROMIUM ? { executablePath: process.env.NOTES_CHROMIUM } : {});
const results = [];
for (const c of checks) {
  if (only && !only.includes(c.id)) continue;
  for (const m of (c.matrix === 'once' ? (onceHere ? matrix.slice(0, 1) : []) : matrix)) {
    const ctx = await browser.newContext({ viewport: { width: m.w, height: m.h || (m.w >= 1000 ? 900 : 1180) }, hasTouch: !!m.touch, deviceScaleFactor: m.touch ? 1.5 : 1, ...(c.context || {}) });
    await ctx.addInitScript(p => { try { if (!localStorage.getItem('_notes-studio-v5')) localStorage.setItem('_notes-studio-v5', JSON.stringify({ palette: p, paletteEdition: 2 })); } catch {} }, m.pal);
    const page = await ctx.newPage(); page.setDefaultTimeout(6000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    let r, timeout;
    try { r = await Promise.race([c.run(page, { base, w: m.w, h: m.h, touch: !!m.touch, pal: m.pal, ctx }), new Promise((_, rej) => { timeout = setTimeout(() => rej(new Error('timed out after 45s')), 45000); })]); }
    catch (e) { if (args.verbose) console.error(c.id, e.stack); r = { status: 'fail', note: 'error: ' + String(e.message).split('\n')[0].slice(0, 160) }; }
    finally { clearTimeout(timeout); }
    if (errors.length && r.status === 'pass') r = { status: 'fail', note: (r.note ? r.note + '; ' : '') + 'page error: ' + errors[0].slice(0, 120) };
    results.push({ id: c.id, area: c.area, name: c.name, kind: c.kind || 'T', w: m.w, pal: m.pal, ...r });
    process.stdout.write(`${r.status === 'pass' ? '.' : r.status === 'fail' ? 'F' : r.status === 'skipped' ? 's' : '?'}`);
    await ctx.close();
  }
}
await browser.close();
const out = path.join(new URL('.', import.meta.url).pathname, 'results'); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, label + '.json'), JSON.stringify({ label, base, date: new Date().toISOString(), results }, null, 1));
const tally = results.reduce((t, r) => (t[r.status] = (t[r.status] || 0) + 1, t), {});
console.log('\n' + label + ' ' + JSON.stringify(tally));
if (tally.fail || tally['not-found'] || !results.length) process.exitCode = 1;
for (const r of results.filter(r => r.status !== 'pass')) console.log(`${r.status.padEnd(9)} ${r.id.padEnd(5)} ${r.w}/${r.pal.padEnd(8)} ${r.name} :: ${r.note}`);
