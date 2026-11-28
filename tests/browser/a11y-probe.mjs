import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { openApp, openFirst } from './lib.mjs';
const base = process.argv[2];
const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const unlabeled = () => p.evaluate(() => [...document.querySelectorAll('button, [role=button], input, select, textarea')].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || e.closest('[hidden]')) return false; const name = (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.title || e.textContent.trim() || e.placeholder || (e.id && document.querySelector(`label[for="${e.id}"]`)) || e.closest('label')); return !name; }).map(e => e.outerHTML.slice(0, 80)));
const tabWalk = async n => { const out = []; for (let i = 0; i < n; i++) { await p.keyboard.press('Tab'); out.push(await p.evaluate(() => { const a = document.activeElement; const c = getComputedStyle(a); const ring = c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 1 || /0px 0px 0px [12]/.test(c.boxShadow); const r = a.getBoundingClientRect(); return (a.id || a.dataset.slot || a.getAttribute('aria-label') || a.textContent.trim()).slice(0, 22) + (ring ? '' : ' [NO RING]') + (r.width ? '' : ' [INVISIBLE]'); })); } return out; };
await openApp(p, base);
console.log('LIBRARY unlabeled:', JSON.stringify(await unlabeled()));
console.log('LIBRARY landmarks:', await p.evaluate(() => ['header', 'nav', 'main', 'h1'].map(t => t + ':' + document.querySelectorAll('#gallery ' + t).length).join(' ')));
console.log('LIBRARY tab order:', (await tabWalk(14)).join(' → '));
await openFirst(p);
console.log('EDITOR unlabeled:', JSON.stringify(await unlabeled()));
console.log('EDITOR headings:', await p.evaluate(() => [...document.querySelectorAll('.app-shell h1, .app-shell h2')].filter(h => h.getBoundingClientRect().width).map(h => h.tagName + ':' + h.textContent.trim().slice(0, 20)).join(', ') || 'none'));
await p.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
console.log('EDITOR tab order:', (await tabWalk(24)).join(' → '));
console.log('TOOLBAR role/arrows:', await p.evaluate(() => { const t = document.querySelector('#floatingTools .toolbar'); return t.getAttribute('role') + ' tabbable tools=' + [...t.querySelectorAll('button')].filter(b => b.tabIndex >= 0 && b.getBoundingClientRect().width).length; }));
await p.locator('.nt-tool[data-slot=pen]').focus(); await p.keyboard.press('ArrowRight');
console.log('TOOLBAR ArrowRight from Pen focuses:', await p.evaluate(() => document.activeElement.dataset.slot || document.activeElement.id));
// focus return after dialogs
for (const [trigger, dlg] of [['#topSettings', '#settingsDialog'], ['#findAction', '#actionFinder'], ['#currentNoteOptions', '#noteMenu']]) {
  await p.locator(trigger).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  const inside = await p.evaluate(d => document.querySelector(d)?.contains(document.activeElement), dlg);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const back = await p.evaluate(t => document.activeElement === document.querySelector(t), trigger);
  console.log(`FOCUS ${trigger}: moves in=${inside} returns=${back}`);
}
console.log('LIVE regions:', await p.evaluate(() => [...document.querySelectorAll('[aria-live], [role=status], [role=alert]')].map(e => e.id || e.className).slice(0, 10).join(', ')));
await b.close();
