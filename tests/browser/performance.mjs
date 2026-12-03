// Reproducible responsiveness probe. Uses synthetic notebooks in fresh contexts only.
// node tests/browser/performance.mjs <base-url> <output-json> [cpu-slowdown=4]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { openApp, openFirst } from './lib.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] || 'http://127.0.0.1:8110/site/';
const output = process.argv[3] || 'tests/browser/results/performance.json';
const cpu = Number(process.argv[4] || 4);
const browser = await chromium.launch();
const results = [];
try {
  for (const size of ['small', 'large']) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, deviceScaleFactor: 1.5 });
    await context.addInitScript(() => {
      localStorage.setItem('_notes-studio-v5', JSON.stringify({ palette: 'midnight', paletteEdition: 2 }));
      const counters = { raf: {}, resize: {}, mutation: {}, writes: [], long: [] };
      window.__notesPerformance = counters;
      const label = fn => fn.name || fn.toString().slice(0, 130);
      const call = (group, name, fn, args) => {
        const start = performance.now();
        try { return fn(...args); }
        finally {
          const entry = counters[group][name] ||= { calls: 0, ms: 0 };
          entry.calls++; entry.ms += performance.now() - start;
        }
      };
      const raf = window.requestAnimationFrame;
      window.requestAnimationFrame = fn => raf(time => call('raf', label(fn), fn, [time]));
      for (const [name, group] of [['MutationObserver', 'mutation'], ['ResizeObserver', 'resize']]) {
        const Original = window[name];
        window[name] = class extends Original {
          constructor(fn) { super((...args) => call(group, label(fn), fn, args)); }
        };
      }
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        const start = performance.now();
        try { return write.call(this, key, value); }
        finally { counters.writes.push({ key, bytes: String(value).length, ms: performance.now() - start }); }
      };
      new PerformanceObserver(list => counters.long.push(...list.getEntries().map(entry => ({ ms: entry.duration }))))
        .observe({ type: 'longtask', buffered: true });
    });
    const page = await context.newPage(); page.setDefaultTimeout(15000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await openApp(page, base);
    if (size === 'large') {
      await page.evaluate(async () => {
        const notes = Array.from({ length: 20 }, (_, n) => ({
          id: 'perf-' + n, title: 'Performance notebook ' + n, layout: 'vertical', grid: 'grid', pageHeight: 22000,
          strokes: Array.from({ length: n === 0 ? 2400 : 100 }, (_, i) => ({
            id: n + '-stroke-' + i, mode: 'pen', color: '#202b49', width: 3, inkOrder: i,
            points: Array.from({ length: 48 }, (_, j) => ({
              x: 50 + i % 8 * 85 + j, y: Math.floor(i / 120) * 1100 + 50 + i % 15 * 60 + Math.round(Math.sin(j / 5) * 10)
            }))
          })), objects: [], pdfText: []
        }));
        await window.NotesBackup.restore({ app: 'Mathpad', notes });
      });
    }
    await page.waitForTimeout(1500);
    async function measure(name, action) {
      await page.evaluate(() => {
        const p = window.__notesPerformance;
        for (const key of ['raf', 'resize', 'mutation']) p[key] = {};
        p.writes = []; p.long = [];
      });
      const before = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(item => [item.name, item.value]));
      await cdp.send('Profiler.enable'); await cdp.send('Profiler.start');
      const start = performance.now();
      await action();
      const elapsed = performance.now() - start;
      const { profile } = await cdp.send('Profiler.stop'); await cdp.send('Profiler.disable');
      const after = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(item => [item.name, item.value]));
      const counters = await page.evaluate(() => window.__notesPerformance);
      const hot = profile.nodes.filter(node => node.hitCount).sort((a, b) => b.hitCount - a.hitCount).slice(0, 12)
        .map(node => ({ name: node.callFrame.functionName, file: node.callFrame.url.split('/').at(-1), line: node.callFrame.lineNumber + 1, samples: node.hitCount }));
      const row = { size, name, elapsed, cpuMs: (after.TaskDuration - before.TaskDuration) * 1000,
        scriptMs: (after.ScriptDuration - before.ScriptDuration) * 1000, layoutMs: (after.LayoutDuration - before.LayoutDuration) * 1000,
        layouts: after.LayoutCount - before.LayoutCount, styles: after.RecalcStyleCount - before.RecalcStyleCount, counters, hot };
      results.push(row); console.log('PERFORMANCE ' + JSON.stringify(row));
      if (['library-idle', 'notebook-idle', 'settings-idle', 'writing-with-pages'].includes(name)) {
        const image = path.join(path.dirname(output), path.basename(output, '.json') + '-' + size + '-' + name + '.png');
        await page.screenshot({ path: image, animations: 'disabled' });
      }
    }
    await measure('library-idle', () => page.waitForTimeout(1600));
    if (size === 'large') {
      await page.locator('#shelfItems [data-shelf-id="perf-0"] .book-cover-button').click();
      await page.waitForFunction(() => !document.body.classList.contains('gallery-open'));
    } else await openFirst(page);
    await page.waitForTimeout(1800);
    await measure('notebook-idle', () => page.waitForTimeout(1600));
    await measure('settings-open', async () => { await page.locator('#topSettings').click(); await page.waitForTimeout(350); });
    await measure('settings-idle', () => page.waitForTimeout(1000));
    await page.keyboard.press('Escape');
    await page.locator('#floatingTools [data-slot="pen"]').first().click();
    const rect = await page.locator('#pageSheet').boundingBox();
    const x = Math.max(120, rect.x + 100), y = Math.max(160, rect.y + 100);
    await measure('writing-and-save', async () => {
      for (let i = 0; i < 4; i++) {
        await page.mouse.move(x, y + i * 22); await page.mouse.down();
        for (let j = 1; j <= 18; j++) await page.mouse.move(x + j * 8, y + i * 22 + Math.sin(j / 3) * 9);
        await page.mouse.up(); await page.waitForTimeout(420);
      }
      await page.waitForTimeout(700);
    });
    await measure('scroll', async () => {
      await page.locator('.canvas-scroller').hover();
      for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 160); await page.waitForTimeout(35); }
      await page.waitForTimeout(300);
    });
    await page.locator('#showPages').click(); await page.waitForTimeout(400);
    await measure('writing-with-pages', async () => {
      const b = await page.locator('#pageSheet').boundingBox();
      const py = 200, px = b.x + 130;
      for (let i = 0; i < 3; i++) {
        await page.mouse.move(px, py + i * 20); await page.mouse.down(); await page.mouse.move(px + 130, py + i * 20, { steps: 15 });
        await page.mouse.up(); await page.waitForTimeout(500);
      }
      await page.waitForTimeout(600);
    });
    if (errors.length) throw new Error(JSON.stringify(errors));
    await context.close();
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify({ base, cpu, browser: browser.version(), results }, null, 2));
} finally { await browser.close(); }
