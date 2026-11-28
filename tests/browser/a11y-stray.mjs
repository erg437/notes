import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { openApp, openFirst } from './lib.mjs';
const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await openApp(p, process.argv[2]); await openFirst(p); await p.locator('.nt-customise').focus(); await p.keyboard.press('Tab');
console.log(await p.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return a.tagName + ' id=' + a.id + ' class=' + a.className + ' tabindex=' + a.getAttribute('tabindex') + ' rect=' + [r.x, r.y, r.width, r.height].map(Math.round) + ' parent=' + a.parentElement.id + '/' + a.parentElement.className + ' html=' + a.outerHTML.slice(0, 160); }));
await b.close();
