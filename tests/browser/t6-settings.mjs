import { pass, fail, missing, openApp, openFirst, visible, settings, setSelect } from './lib.mjs';
const A = 'Settings, themes and prompts';
export default [
{ id: 'S1', area: A, name: 'Palettes including Midnight and a custom palette with live preview', run: async (page, { base }) => {
  await openApp(page, base); await settings(page);
  const tiles = await page.evaluate(() => [...document.querySelectorAll('#paletteBlock [data-palette], #paletteBlock button, #paletteBlock input[type=radio]')].map(e => e.dataset.palette || e.value || e.textContent.trim()).filter(Boolean));
  const midnight = tiles.some(t => /midnight/i.test(t)); const custom = !!(await page.evaluate(() => document.getElementById('customSample')));
  const pick = page.locator('#paletteBlock [data-palette="midnight"], #paletteBlock button:has-text("Midnight")').first();
  let applied = false; if (await pick.count()) { await page.locator('#paletteSettings > summary').click().catch(() => {}); await pick.click({ force: true }).catch(() => {}); await page.waitForTimeout(300); applied = await page.evaluate(() => document.documentElement.dataset.palette === 'midnight'); }
  return midnight && custom && applied ? pass(`${tiles.length} palettes; Midnight applies live; custom preview present`) : fail(JSON.stringify({ n: tiles.length, midnight, custom, applied }));
}},
{ id: 'S2', area: A, name: 'Settings search and grouped sections; opens on All settings', run: async (page, { base }) => {
  await openApp(page, base); await settings(page);
  const first = await page.evaluate(() => document.querySelector('.settings-index [aria-pressed="true"]')?.dataset.settings);
  await page.locator('#searchSettings').fill('palm'); await page.waitForTimeout(250);
  const hits = await page.evaluate(() => [...document.querySelectorAll('#settingsDialog .setting-row')].filter(r => r.getBoundingClientRect().height > 0).map(r => r.textContent.trim().slice(0, 30)));
  const groups = await page.locator('#settingsDialog details.setting-group').count();
  const ok = first === 'all' && hits.length >= 1 && hits.every(h => /palm/i.test(h)) && groups >= 3;
  return ok ? pass(`opens on All settings; "palm" finds ${hits.length}; ${groups} groups`) : fail(JSON.stringify({ first, hits, groups }));
}},
{ id: 'S3', kind: 'B', area: A, name: 'Switching tabs does not change buttons in other tabs', run: async (page, { base }) => {
  await openApp(page, base); await settings(page);
  const snap = () => page.evaluate(() => [...document.querySelectorAll('#settingsDialog .settings-index button')].map(b => b.textContent.trim() + ':' + Math.round(b.getBoundingClientRect().width)).join('|'));
  await page.locator('[data-settings="writing"]').click(); const a = await snap();
  await page.locator('[data-settings="maths"]').click(); const b = await snap();
  const guide = await page.evaluate(() => { const g = document.getElementById('openGuide') || document.getElementById('galleryGuide'); return !!g; });
  return a === b ? pass('tab buttons keep their size and labels when switching') : fail('tab buttons change size or text between tabs');
}},
{ id: 'S4', kind: 'B', area: A, name: 'Reset all preferences, separate from Reset toolbar', run: async (page, { base }) => {
  await openApp(page, base); await settings(page);
  const both = await page.evaluate(() => ({ all: !!document.getElementById('resetAllPreferences'), toolbar: !!document.getElementById('resetWorkspace') }));
  await setSelect(page, 'palmMode', 'strict'); await page.locator('[data-settings="all"]').click();
  await page.locator('#resetAllPreferences').click(); if (await page.locator('#confirmDialog[open]').count()) await page.locator('#confirmAction').click(); await page.waitForTimeout(400);
  await page.waitForFunction(() => document.getElementById('palmMode'), null, { timeout: 10000 });
  const palm = await page.evaluate(() => document.getElementById('palmMode').value);
  return both.all && both.toolbar && palm !== 'strict' ? pass('separate resets; Reset all returns palm mode to default') : fail(JSON.stringify({ both, palm }));
}},
{ id: 'S5', area: A, name: 'Prompt controls: master switch plus per-prompt options', run: async (page, { base }) => {
  await openApp(page, base); await settings(page);
  const r = await page.evaluate(() => ({ master: !!document.getElementById('mutePrompts'), tool: !!document.getElementById('toolPrompts'), action: !!document.getElementById('actionPrompts') }));
  await page.locator('[data-settings="prompts"]').click(); await page.locator('#mutePrompts').check({ force: true }); await page.waitForTimeout(200);
  const disabled = await page.evaluate(() => document.getElementById('toolPrompts').disabled || document.getElementById('toolPrompts').closest('[aria-disabled=true], .is-disabled') !== null);
  return r.master && r.tool && r.action ? pass('master and per-prompt switches' + (disabled ? '; per-prompt disabled while muted' : '')) : fail(JSON.stringify(r));
}},
{ id: 'S6', kind: 'B', area: A, name: 'One Labs switch for all experimental features', run: async (page, { base }) => {
  await openApp(page, base); await settings(page);
  const r = await page.evaluate(() => { const rows = [...document.querySelectorAll('#settingsDialog .setting-row')].map(r => r.textContent.trim()); return { labs: rows.filter(t => /labs/i.test(t)), testing: rows.filter(t => /experiment|testing|beta/i.test(t)).length }; });
  return r.labs.length === 1 ? pass('one Labs switch: ' + r.labs[0].slice(0, 40)) : fail(`no single Labs switch; ${r.testing} separate experimental settings`);
}},
];
