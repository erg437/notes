// Compares computed styles of the toolbar between two builds, per toolbar state.
// Usage: node style-diff.mjs <before-base> <after-base> <width>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { openApp, openFirst, tool } from './lib.mjs';
const [, , A, B, W = '1440'] = process.argv; const w = +W;
const variants = { bottom: {}, top: { toolbarPosition: 'top' }, left: { toolbarPosition: 'left' }, right: { toolbarPosition: 'right' }, nolabels: { dockLabels: false }, opposite: { dockOpposite: true } };
const probe = () => {
  const pick = { bar: '#floatingTools .toolbar', layer: '#floatingTools', tools: '.nt-tools', pinned: '.nt-pinned', cell: '.nt-cell', btn: '.nt-tool:not([aria-pressed=true])', sel: '.nt-tool[aria-pressed=true]', icon: '.nt-tool .icon', label: '.nt-tool[aria-pressed=true] > span:not(.ink-dot)', sep: '.nt-sep', more: '.nt-customise', undo: '[data-slot=undo]' };
  const out = {};
  for (const [k, s] of Object.entries(pick)) { const e = document.querySelector('#floatingTools ' + s) || document.querySelector(s); if (!e) { out[k] = null; continue; }
    const cs = getComputedStyle(e), o = {}; for (const p of cs) if (!/^(--tool-width|transition|animation|will-change|-webkit-tap|perspective-origin|transform-origin|block-size|inline-size|min-block|min-inline|max-block|max-inline|inset-|border-(block|inline)|margin-(block|inline)|padding-(block|inline)|overflow-(block|inline))/.test(p)) o[p] = cs.getPropertyValue(p); const r = e.getBoundingClientRect(); o['@rect'] = [r.x, r.y, r.width, r.height].map(Math.round).join(','); out[k] = o; }
  return out;
};
const b = await chromium.launch(); const res = {};
for (const [name, prefs] of Object.entries(variants)) for (const [tag, base] of [['a', A], ['b', B]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: w >= 1000 ? 900 : 1180 } });
  await ctx.addInitScript(prefs => { if (localStorage.getItem('_notes-studio-v5')) return; localStorage.setItem('_notes-studio-v5', JSON.stringify({ palette: 'paper', paletteEdited: true })); localStorage.setItem('mathpad-preferences-v1', JSON.stringify(prefs)); }, prefs);
  await ctx.clock.setFixedTime(new Date('2026-11-28T10:00:00Z'));
  const p = await ctx.newPage(); await openApp(p, base); await openFirst(p); await p.waitForTimeout(300);
  (res[name] ||= {})[tag] = await p.evaluate(probe); await ctx.close();
}
await b.close();
for (const [name, r] of Object.entries(res)) for (const k of Object.keys(r.a)) {
  const x = r.a[k] || {}, y = r.b[k] || {}; const d = Object.keys({ ...x, ...y }).filter(p => x[p] !== y[p]);
  if (d.length) console.log(`${name} ${k}: ` + d.map(p => `${p}: ${x[p]} -> ${y[p]}`).join('; '));
}
