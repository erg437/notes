// Screenshots the toolbar in each placement and display state, for before/after comparison.
// Usage: node toolbar-states.mjs <base> <outdir> <width> <palette>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { openApp, openFirst, tool } from './lib.mjs';
const [, , base, out, W = '1440', pal = 'paper'] = process.argv; const w = +W;
const variants = {
  bottom: {}, top: { toolbarPosition: 'top' }, left: { toolbarPosition: 'left' }, right: { toolbarPosition: 'right' },
  nolabels: { dockLabels: false }, folded: { dockFolded: true }, opposite: { dockOpposite: true },
};
const b = await chromium.launch();
for (const [name, prefs] of Object.entries(variants)) {
  const ctx = await b.newContext({ viewport: { width: w, height: w >= 1000 ? 900 : 1180 } });
  await ctx.clock.setFixedTime(new Date('2026-11-28T10:00:00Z')); // same ids, so the same generated covers
  await ctx.addInitScript(() => { let s = 1; Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }); // same notebook colours every run
  await ctx.addInitScript(([p, prefs]) => {
    if (localStorage.getItem('_notes-studio-v5')) return;
    localStorage.setItem('_notes-studio-v5', JSON.stringify({ palette: p, paletteEdited: true }));
    localStorage.setItem('mathpad-preferences-v1', JSON.stringify(prefs));
  }, [pal, prefs]);
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  try {
    await openApp(p, base); await openFirst(p); await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${w}-${pal}-tb-${name}.png` });
    if (name !== 'folded') { await tool(p, 'pen'); await p.waitForTimeout(350); await p.screenshot({ path: `${out}/${w}-${pal}-tb-${name}-pen.png` }); }
  } catch (e) { console.log('skip', name, e.message.split('\n')[0]); }
  await ctx.close();
}
await b.close();
