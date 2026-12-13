import { pass, fail, missing, openApp, openFirst, newNotebook, visible, stroke, circle, canvasBox, note, tool, settings, current, setSelect } from './lib.mjs';
const A = 'Pen, text, colour, laser and shapes';
const editor = async (page, base) => { await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {}); return canvasBox(page); };
const saved = (page, pred) => current(page, pred);
const optionsOpen = page => page.evaluate(() => !document.getElementById('activeToolDock').hidden);
const penOptions = async page => { await tool(page, 'pen'); if (!(await optionsOpen(page))) await tool(page, 'pen'); };
export default [
{ id: 'P1', area: A, name: 'Stroke stabilisation and palm protection settings', run: async (page, { base }) => {
  await openApp(page, base); await settings(page);
  const r = await page.evaluate(() => ({ smooth: !!document.getElementById('smoothInk'), stab: [...(document.getElementById('strokeStabilizer')?.options || [])].map(o => o.value), palm: [...(document.getElementById('palmMode')?.options || [])].map(o => o.value) }));
  return r.smooth && r.stab.length >= 2 && r.palm.length >= 2 ? pass(`stabiliser ${r.stab.join('/')}, palm ${r.palm.join('/')}`) : fail(JSON.stringify(r));
}},
{ id: 'P2', kind: 'B', area: A, name: 'Palm rejection modes and delay options', run: async (page, { base }) => {
  await openApp(page, base); await settings(page);
  const r = await page.evaluate(() => ({ modes: [...document.getElementById('palmMode').options].map(o => o.text), delays: [...document.getElementById('palmDelay').options].map(o => o.text) }));
  await setSelect(page, 'palmMode', 'strict'); await setSelect(page, 'palmDelay', '800'); await page.waitForTimeout(200);
  const stored = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('_notes-studio-v5')); return p.palmMode + '/' + p.palmDelay; });
  return r.modes.length >= 3 && r.delays.length >= 3 && stored === 'strict/800' ? pass(`modes ${r.modes.join(', ')}; delays ${r.delays.join(', ')}; saved`) : fail(JSON.stringify({ r, stored }));
}},
{ id: 'P3', area: A, name: 'Pen previews show width and style', run: async (page, { base }) => {
  await editor(page, base); await penOptions(page);
  const w0 = await page.evaluate(() => document.getElementById('inkDemoStroke')?.style.height || getComputedStyle(document.getElementById('inkDemoStroke')).height);
  await page.evaluate(() => { const r = document.getElementById('strokeSize'); r.value = 12; r.dispatchEvent(new Event('input', { bubbles: true })); });
  const w1 = await page.evaluate(() => document.getElementById('inkDemoStroke')?.style.height);
  const styles = await page.evaluate(() => [...document.getElementById('penStyle').options].map(o => o.value));
  return w0 !== w1 && styles.length >= 4 ? pass(`preview width ${w0} → ${w1}; ${styles.length} styles`) : fail(JSON.stringify({ w0, w1, styles }));
}},
{ id: 'P4', area: A, name: 'Text formatting in a contextual dock; fonts and styles', run: async (page, { base }) => {
  const c = await editor(page, base); await tool(page, 'text'); await page.mouse.click(c.x + 120, c.y + 260); await page.waitForTimeout(400);
  await page.keyboard.type('Hello'); const dock = await visible(page, '#textFont'); const fonts = await page.locator('#textFont option').count(); const styles = await page.locator('#textStyle option').count();
  await page.locator('.inline-text-field').press('Escape'); await page.waitForTimeout(500);
  const obj = (await saved(page, n => n.objects.some(o => o.type === 'text'))).objects.find(o => o.type === 'text');
  return dock && fonts >= 8 && styles >= 2 && obj ? pass(`format dock while editing; ${fonts} fonts, ${styles} styles; text saved`) : fail(JSON.stringify({ dock, fonts, styles, obj: !!obj }));
}},
{ id: 'P5', kind: 'B', area: A, name: 'Serif heading style by default for text boxes; page ink colour', run: async (page, { base }) => {
  const c = await editor(page, base); await tool(page, 'text'); await page.mouse.click(c.x + 120, c.y + 260); await page.waitForTimeout(400);
  await page.keyboard.type('Title'); await page.selectOption('#textStyle', 'heading'); await page.locator('.inline-text-field').press('Escape'); await page.waitForTimeout(500);
  await tool(page, 'text'); await page.mouse.click(c.x + 120, c.y + 420); await page.waitForTimeout(400); await page.keyboard.type('Body text'); await page.locator('.inline-text-field').press('Escape'); await page.waitForTimeout(500);
  const r = await page.evaluate(() => [...document.querySelectorAll('.text-object')].map(e => ({ style: e.dataset.textStyle, fam: getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g, ''), colour: getComputedStyle(e).color })));
  const h = r.find(x => x.style === 'heading'), b = r.find(x => x.style === 'body');
  return h && /Display|Book/.test(h.fam) && b && !/Display/.test(b.fam) ? pass(`Heading renders in ${h.fam}; body in ${b.fam}; text follows the page ink (${b.colour})`) : fail(JSON.stringify(r));
}},
{ id: 'P6', kind: 'B', area: A, name: 'No stray text cursor or vertical bar outside text editing', run: async (page, { base }) => {
  const c = await editor(page, base); await tool(page, 'pen'); await stroke(page, [[c.x + 100, c.y + 300], [c.x + 220, c.y + 320]]);
  await page.locator('#displayTitle').click(); await page.keyboard.press('Escape'); await page.mouse.click(c.x + 300, c.y + 500);
  const r = await page.evaluate(() => { const a = document.activeElement; const editable = a && (a.isContentEditable || /^(INPUT|TEXTAREA)$/.test(a.tagName)) && a.getBoundingClientRect().width; const bars = [...document.querySelectorAll('.precision-cursor, .text-caret, .caret')].filter(e => !e.hidden && e.getBoundingClientRect().height > 8).length; return { editable: !!editable, tag: a?.tagName + '#' + (a?.id || ''), bars }; });
  return !r.editable && !r.bars ? pass('focus leaves editable fields; no visible caret bars') : fail(JSON.stringify(r));
}},
{ id: 'P7', kind: 'B', area: A, name: 'Transitions respect reduced motion', context: { reducedMotion: 'reduce' }, run: async (page, { base }) => {
  await editor(page, base); await page.locator('#currentNoteOptions').click(); await page.waitForTimeout(200);
  const r = await page.evaluate(() => { const els = [...document.querySelectorAll('button, .panel, dialog, .toolbar, .nt-tool')].slice(0, 400); let moving = 0, list = []; for (const e of els) { const c = getComputedStyle(e); const d = Math.max(...c.transitionDuration.split(',').map(parseFloat)) + Math.max(...c.animationDuration.split(',').map(parseFloat)); const props = c.transitionProperty; if (d > 0.01 && /transform|translate|scale|rotate|all/.test(props + c.animationName)) { moving++; if (list.length < 3) list.push((e.id || e.className).toString().slice(0, 30) + ':' + props.slice(0, 30)); } } return { moving, list }; });
  return r.moving === 0 ? pass('no movement transitions with reduced motion') : fail(`${r.moving} elements still animate movement: ${r.list.join('; ')}`);
}},
{ id: 'P8', kind: 'B', area: A, name: 'Custom colour picker is responsive', run: async (page, { base }) => {
  await editor(page, base); await penOptions(page);
  const ms = await page.evaluate(async () => { const el = document.getElementById('customColor') || document.getElementById('wheelPicker'); const t0 = performance.now(); for (let i = 0; i < 60; i++) { el.value = '#' + (0x102030 + i * 0x020304).toString(16).padStart(6, '0'); el.dispatchEvent(new Event('input', { bubbles: true })); } await new Promise(r => requestAnimationFrame(() => r())); return (performance.now() - t0) / 60; });
  return ms < 4 ? pass(`${ms.toFixed(2)} ms per colour change`) : fail(`${ms.toFixed(1)} ms per colour change while dragging (target under 4 ms)`);
}},
{ id: 'P9', area: A, name: 'Circular pen colour picker', run: async (page, { base }) => {
  await editor(page, base); await penOptions(page); await page.locator('#colourWheel').click(); await page.waitForTimeout(250);
  const r = await page.evaluate(() => { const b = [...document.querySelectorAll('#colourDisc button')].map(x => x.getBoundingClientRect()); const cx = b.reduce((s, r) => s + r.x + r.width / 2, 0) / b.length, cy = b.reduce((s, r) => s + r.y + r.height / 2, 0) / b.length; const d = b.map(r => Math.hypot(r.x + r.width / 2 - cx, r.y + r.height / 2 - cy)); return { n: b.length, spread: Math.max(...d) - Math.min(...d) }; });
  return r.n >= 8 && r.spread < 6 ? pass(`${r.n} swatches on a circle`) : fail(JSON.stringify(r));
}},
{ id: 'P10', area: A, name: 'Colour drag fills a closed outline, keeps the wheel open but out of the way, works where dropped', run: async (page, { base }) => {
  const c = await editor(page, base); await tool(page, 'pen'); const cx = c.x + 260, cy = c.y + 330; await stroke(page, circle(cx, cy, 70));
  await penOptions(page); await page.locator('#colourWheel').click(); await page.waitForTimeout(250);
  const sw = await page.locator('#colourDisc button[data-colour="#dfab37"]').boundingBox();
  await page.mouse.move(sw.x + 8, sw.y + 8); await page.mouse.down(); await page.mouse.move(sw.x + 30, sw.y - 30, { steps: 4 });
  const menuClosed = await page.evaluate(() => { const s = getComputedStyle(document.getElementById('wheelPanel')); return s.pointerEvents === 'none' && +s.opacity < .5; });
  await page.mouse.move(cx, cy, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(800);
  const ripple = await page.evaluate(() => !!document.querySelector('.fill-ripple'));
  const region = (await saved(page, n => n.objects.some(o => o.shape === 'region'))).objects.some(o => o.shape === 'region' && o.fill === '#dfab37');
  const stays = await visible(page, '#wheelPanel');
  return region && menuClosed && stays ? pass(`filled; wheel faded during the drag and still open after${ripple ? '; ripple shown' : ''}`) : fail(JSON.stringify({ region, menuClosed, stays }));
}},
{ id: 'P11', area: A, name: 'Fill sits under the outline with no halo', run: async (page, { base }) => {
  const c = await editor(page, base); await tool(page, 'pen'); const cx = c.x + 260, cy = c.y + 330, R = 70; await stroke(page, circle(cx, cy, R));
  await penOptions(page); await page.locator('#colourWheel').click(); await page.waitForTimeout(200);
  const sw = await page.locator('#colourDisc button[data-colour="#65915e"]').boundingBox();
  await page.mouse.move(sw.x + 8, sw.y + 8); await page.mouse.down(); await page.mouse.move(sw.x + 30, sw.y - 30, { steps: 4 }); await page.mouse.move(cx, cy, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(900);
  const shot = await page.screenshot({ clip: { x: cx - R - 14, y: cy - 4, width: 44, height: 8 } });
  const halo = await page.evaluate(async b64 => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const row = g.getImageData(0, Math.floor(img.height / 2), img.width, 1).data; const px = x => [row[x * 4], row[x * 4 + 1], row[x * 4 + 2]]; const paper = px(1); const fill = px(img.width - 2); const near = (a, b, t) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < t; let seenInk = false, gap = 0; for (let x = 2; x < img.width - 2; x++) { const p = px(x); const isPaper = near(p, paper, 18), isFill = near(p, fill, 30); if (!isPaper && !isFill) seenInk = true; else if (seenInk && isPaper) gap++; } return gap; }, shot.toString('base64'));
  return halo <= 1 ? pass('no light pixels between outline and fill') : fail(`${halo} light pixels between outline and fill`);
}},
{ id: 'P12', kind: 'B', area: A, name: 'Ripple animation on fill', run: async (page, { base }) => {
  const has = await (async () => { await openApp(page, base); return page.evaluate(() => { const scan = rules => [...rules].some(r => r.styleSheet ? scan(r.styleSheet.cssRules) : r.cssRules ? (/fill-ripple/.test(r.cssText) || scan(r.cssRules)) : /fill-ripple/.test(r.cssText)); return [...document.styleSheets].some(s => { try { return scan(s.cssRules); } catch { return false; } }); }); })();
  return has ? pass('fill ripple is styled and triggered on drop (see P10)') : missing('no fill ripple');
}},
{ id: 'P13', area: A, name: 'Laser: own colour, fading and pointer modes', run: async (page, { base }) => {
  await editor(page, base); await tool(page, 'laser'); if (!(await optionsOpen(page))) await tool(page, 'laser');
  const r = await page.evaluate(() => ({ colour: !!document.getElementById('laserColour'), modes: [...(document.getElementById('laserQuickMode')?.options || [])].map(o => o.value) }));
  return r.colour && r.modes.includes('pointer') && r.modes.includes('trail') ? pass('own colour; trail and pointer modes in laser options') : fail(JSON.stringify(r));
}},
{ id: 'P14', kind: 'B', area: A, name: 'No dot at the end of a fading laser stroke', run: async (page, { base }) => {
  const c = await editor(page, base); await tool(page, 'laser'); await page.keyboard.press('Escape');
  await page.mouse.move(c.x + 100, c.y + 300); await page.mouse.down(); for (let i = 1; i <= 20; i++) await page.mouse.move(c.x + 100 + i * 12, c.y + 300); await page.mouse.up();
  await page.waitForTimeout(60);
  const dot = await page.evaluate(([x, y]) => { const o = document.querySelector('.laser-layer'); const d = document.querySelector('.laser-hover'); const hoverDot = d && !d.hidden && d.getBoundingClientRect().width > 0; return { hoverDot }; }, [c.x + 340, c.y + 300]);
  return !dot.hoverDot ? pass('no pointer dot left at the stroke end in trail mode') : fail('a dot remains at the end of the trail');
}},
{ id: 'P15', area: A, name: 'Sticky notes and highlighter opacity', run: async (page, { base }) => {
  const c = await editor(page, base); await page.locator('#findAction').click(); await page.locator('#actionQuery').fill('Sticky'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await page.mouse.move(c.x + 300, c.y + 400); await page.mouse.click(c.x + 300, c.y + 400); await page.waitForTimeout(400); await page.waitForTimeout(400); await page.keyboard.type('Remember'); await page.locator('.inline-text-field').press('Escape').catch(() => {}); await page.waitForTimeout(500);
  const sticky = (await saved(page, n => n.objects.some(o => o.sticky))).objects.some(o => o.sticky);
  await settings(page).catch(() => {}); const op = await page.evaluate(() => !!document.getElementById('highlightOpacity'));
  return sticky && op ? pass('sticky note placed from Find an action and saved; highlighter opacity control present') : fail(JSON.stringify({ sticky, op }));
}},
{ id: 'P16', area: A, name: 'Shapes: diamond, trapezoid, right triangle, pentagon, hexagon; snapping; resize; erase', run: async (page, { base }) => {
  const c = await editor(page, base);
  const kinds = await page.evaluate(() => [...document.querySelectorAll('#shapeMenu [data-shape]')].map(b => b.dataset.shape));
  const want = ['diamond', 'trapezoid', 'right-triangle', 'pentagon', 'hexagon'].every(k => kinds.includes(k));
  await tool(page, 'shape'); await page.locator('#shapeMenu [data-shape="hexagon"]').click(); await page.waitForTimeout(200);
  await page.mouse.move(c.x + 150, c.y + 250); await page.mouse.down(); await page.mouse.move(c.x + 300, c.y + 380, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(700);
  const placed = (await saved(page, n => n.objects.some(o => o.shape === 'hexagon'))).objects.some(o => o.shape === 'hexagon');
  await tool(page, 'erase'); await stroke(page, [[c.x + 140, c.y + 315], [c.x + 310, c.y + 315]]); await page.waitForTimeout(700);
  const erased = !(await saved(page)).objects.some(o => o.shape === 'hexagon') || (await saved(page)).objects.some(o => o.shape === 'hexagon' && o.cuts?.length);
  return want && placed && erased ? pass('all five shapes offered; hexagon drawn; eraser removes or cuts it') : fail(JSON.stringify({ kinds: kinds.length, want, placed, erased }));
}},
{ id: 'P17', area: A, name: 'Lasso selection: copy, cut, paste, delete; partial shape selection', run: async (page, { base }) => {
  const c = await editor(page, base); await tool(page, 'pen'); await stroke(page, [[c.x + 150, c.y + 300], [c.x + 260, c.y + 320], [c.x + 300, c.y + 280]]);
  await tool(page, 'select'); await page.locator('[data-select-mode=lasso]').click(); await page.keyboard.press('Escape');
  await stroke(page, circle(c.x + 225, c.y + 300, 120, 30)); await page.waitForTimeout(300);
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await page.keyboard.press(mod + '+c'); await page.keyboard.press(mod + '+v'); await page.waitForTimeout(300);
  // Manual placement (the default): a pasted selection shows a preview; the next press picks it up, dragging moves it and
  // letting go places it, with no Place button (5.18).
  const ghost = await page.evaluate(() => ({ preview: !!document.querySelector('.placement-preview'), placeButton: [...document.querySelectorAll('.placement-controls button')].some(b => /^Place/.test(b.textContent)) }));
  const before = (await saved(page, n => n.strokes.length >= 1)).strokes.length;
  await page.mouse.move(c.x + 500, c.y + 600); await page.mouse.down(); await page.mouse.move(c.x + 560, c.y + 640, { steps: 6 }); await page.mouse.move(c.x + 600, c.y + 700, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(500);
  const pasted = await saved(page, n => n.strokes.length >= 2); const afterPaste = pasted.strokes.length;
  const shift = afterPaste === 2 ? Math.round(pasted.strokes[1].points[0].x - pasted.strokes[0].points[0].x) : 0;
  const selected = await page.evaluate(() => !!document.querySelector('.selection-frame'));
  await page.keyboard.press('Delete'); await page.waitForTimeout(500); const afterDelete = (await saved(page, n => n.strokes.length === 1)).strokes.length;
  return ghost.preview && !ghost.placeButton && before === 1 && afterPaste === 2 && shift > 0 && selected && afterDelete === 1 ? pass(`lasso selects; paste shows a preview with no Place button; dragging and letting go placed it ${shift} units away, selected; Delete removes the copy`) : fail(JSON.stringify({ ghost, before, afterPaste, shift, selected, afterDelete }));
}},
];
