// Captures every main screen and dialog for visual review.
// Usage: node screens.mjs <base> <outdir> <width> <palette>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { openApp, openFirst, newNotebook, toLibrary, canvasBox, tool } from './lib.mjs';
const [, , base, out, W = '1440', pal = 'paper'] = process.argv; const w = +W;
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: w, height: w >= 1000 ? 900 : 1180 } });
await ctx.clock.setFixedTime(new Date('2026-11-28T10:00:00Z')); // same ids, so the same generated covers
await ctx.addInitScript(() => { let s = 1; Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }); // same notebook colours every run
await ctx.addInitScript(p => { if (!localStorage.getItem('_notes-studio-v5')) localStorage.setItem('_notes-studio-v5', JSON.stringify({ palette: p, paletteEdition: 2 })); }, pal);
const p = await ctx.newPage(); p.setDefaultTimeout(5000);
const shot = async n => { await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${w}-${pal}-${n}.png` }); };
const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(150); };
const safe = async (n, fn) => { try { await fn(); await shot(n); } catch (e) { console.log('skip', n, e.message.split('\n')[0]); } await esc(); };
await openApp(p, base); await shot('01-library-empty');
for (const n of ['Calculus', 'Linear algebra', 'Mechanics']) await newNotebook(p, n); await toLibrary(p); await shot('02-library');
await safe('03-new-notebook', () => p.locator('#galleryNew').click());
await safe('04-new-folder', () => p.locator('#galleryNewFolder').click());
await safe('05-tile-menu', () => p.locator('#shelfItems .tile-more').first().click());
await p.locator('[data-collection="trash"]').click(); await shot('06-recently-deleted'); await p.locator('[data-collection="all"]').click();
await safe('07-settings', () => p.locator('#gallerySettings').click());
await safe('08-guide', () => p.locator('#galleryGuide').click());
await openFirst(p); const c = await canvasBox(p); await shot('10-editor');
await safe('11-note-menu', () => p.locator('#currentNoteOptions').click());
await safe('12-page-menu', () => p.locator('#pagePosition').click());
await safe('13-pages-panel', () => p.locator('#showPages').click()); await p.locator('#hidePages').click().catch(() => {});
for (const t of ['pen', 'erase', 'select', 'laser']) await safe('14-options-' + t, async () => { await tool(p, t); if (await p.evaluate(() => document.getElementById('activeToolDock').hidden)) await tool(p, t); });
await safe('15-shapes', () => tool(p, 'shape')); await safe('16-maths-menu', () => tool(p, 'math'));
await safe('17-equation', () => p.evaluate(() => document.getElementById('insertEquation').click()));
await safe('18-graph', async () => { await p.evaluate(() => document.getElementById('openGraph').click()); await p.locator('#graphExpression').fill('y = x^2 - 2'); });
await safe('19-table', () => p.evaluate(() => document.getElementById('insertTable').click()));
await safe('20-maths-actions', () => p.evaluate(() => document.getElementById('openMathActions').click()));
await safe('21-finder', () => p.locator('#findAction').click());
await safe('22-text-editing', async () => { await tool(p, 'text'); await p.mouse.click(c.x + 150, c.y + 300); await p.keyboard.type('Heading text'); });
await p.mouse.click(c.x + 500, c.y + 700);
await safe('23-customise', () => p.locator('.nt-customise').click()); await p.locator('.nt-customise').click().catch(() => {});
await safe('24-confirm-delete', async () => { await p.locator('#currentNoteOptions').click(); await p.locator('#deleteNote').click(); });
await safe('25-reading', () => p.locator('#readingMode').click()); await p.locator('#readingMode').click().catch(() => {});
await b.close();
