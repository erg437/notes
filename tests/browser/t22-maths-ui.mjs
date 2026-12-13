import { pass, fail, openApp, openFirst, canvasBox, current, tool, stroke, circle } from './lib.mjs';
const area = 'Maths dialogs, smooth fills and the PDF pinch hold (8.8)';
const editor = async (page, base) => { await openApp(page, base); await openFirst(page); await page.locator('#dismissPageIntro').click().catch(() => {}); return canvasBox(page); };
const openActions = async page => {
  await page.evaluate(() => document.getElementById('openMathActions').click()); await page.waitForSelector('#studyDialog[open]');
  await page.waitForFunction(() => window.math && window.MathpadSolve, null, { timeout: 15000 });
};
// Drops the green swatch from the colour wheel into a pen circle, as P11 does, and returns the circle's centre.
async function fillCircle(page, c) {
  await tool(page, 'pen'); const cx = c.x + 260, cy = c.y + 330; await stroke(page, circle(cx, cy, 70));
  if (!(await page.locator('#colourWheel').isVisible())) await tool(page, 'pen');
  await page.locator('#colourWheel').click(); await page.waitForTimeout(200);
  const sw = await page.locator('#colourDisc button[data-colour="#65915e"]').boundingBox();
  await page.mouse.move(sw.x + 8, sw.y + 8); await page.mouse.down(); await page.mouse.move(sw.x + 30, sw.y - 30, { steps: 4 });
  await page.mouse.move(cx, cy, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(900);
  return { cx, cy };
}
const greenAt = async (page, x, y) => {
  const shot = await page.screenshot({ clip: { x: x - 2, y: y - 2, width: 4, height: 4 } });
  return page.evaluate(async b64 => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const [r, gr, b] = g.getImageData(1, 1, 1, 1).data; return gr - Math.max(r, b); }, shot.toString('base64'));
};
export default [
{ id: 'MD1', area, name: 'Maths actions: examples follow the chosen action and choosing one shows its answer with tools underneath', run: async (page, { base }) => {
  await editor(page, base); await openActions(page);
  const chips = () => page.evaluate(() => [...document.querySelectorAll('#studyBody .math-examples .example-chip')].map(c => c.textContent));
  const before = await chips();
  await page.locator('[data-math-action="solve"]').click(); await page.waitForTimeout(200);
  const solving = await chips();
  await page.locator('#studyBody .math-examples .example-chip').first().click(); await page.waitForTimeout(700);
  const r = await page.evaluate(() => ({ latex: document.querySelector('.math-action-result')?.dataset.latex || '', pill: document.querySelector('.math-result-action')?.textContent,
    tools: [...document.querySelectorAll('.math-action-card .math-result-tools > *')].map(b => b.id || b.className), examplesHidden: document.querySelector('#studyBody .math-examples').hidden }));
  await page.keyboard.press('Escape');
  // Another study tool clears the body; the launchers must survive for the next maths session.
  await page.evaluate(() => document.querySelector('[data-study="data"]')?.click()); await page.waitForTimeout(300); await page.keyboard.press('Escape');
  await openActions(page); const home = await page.evaluate(() => !!document.getElementById('mathActionEquation') && !!document.querySelector('.math-result-tools #mathActionGraph'));
  await page.keyboard.press('Escape');
  const ok = /²/.test(solving.join(' ')) && solving.join() !== before.join() && /x=2/.test(r.latex.replace(/\s/g, '')) && r.pill === 'Solve' &&
    r.tools.includes('mathActionEquation') && r.tools.includes('mathActionGraph') && r.tools.some(t => /result-copy/.test(t)) && r.examplesHidden && home;
  return ok ? pass(`solve examples ${solving.join(' | ')}; answer ${r.latex}; tools ${r.tools.length}`) : fail(JSON.stringify({ before, solving, r, home }));
}},
{ id: 'MD2', area, name: 'Maths actions keeps its top edge still while the input and its fields change', run: async (page, { base }) => {
  await editor(page, base); await openActions(page); await page.waitForTimeout(300);
  const top = () => page.evaluate(() => Math.round(document.getElementById('studyDialog').getBoundingClientRect().top));
  const t0 = await top();
  await page.locator('#studyBody textarea').first().fill('x^2 - 5x + 6 = 0'); await page.locator('[data-math-action="solve"]').click(); await page.waitForTimeout(500);
  const t1 = await top();
  await page.locator('[data-math-action="integrate"]').click(); await page.waitForTimeout(400);
  const t2 = await top(); await page.keyboard.press('Escape');
  return Math.abs(t1 - t0) <= 1 && Math.abs(t2 - t0) <= 1 ? pass(`top stays at ${t0}px`) : fail(JSON.stringify({ t0, t1, t2 }));
}},
{ id: 'MD3', area, name: 'Graph dialog: the ; hint, example chips that plot, and the summary as label and value rows', run: async (page, { base }) => {
  await editor(page, base);
  await page.evaluate(() => document.getElementById('openGraph').click()); await page.waitForSelector('#graphDialog[open]');
  await page.locator('#graphExamples .example-chip', { hasText: ';' }).click(); await page.waitForTimeout(600);
  const r = await page.evaluate(() => ({ hint: !document.getElementById('graphInputHint').hidden && /;/.test(document.getElementById('graphInputHint').textContent),
    value: document.getElementById('graphExpression').value, curves: document.querySelectorAll('#graphPreview path[fill="none"]').length,
    rows: [...document.querySelectorAll('#graphResult .graph-fact')].map(r => r.querySelector('.graph-fact-label').textContent),
    text: document.getElementById('graphResult').textContent, count: document.getElementById('graphFeatureCount').textContent }));
  await page.keyboard.press('Escape');
  const ok = r.hint && r.value === 'x^2; x + 2' && r.curves >= 2 && r.rows.some(l => /^Intersections/.test(l)) && /Intersections: \(−1, 1\), \(2, 4\)/.test(r.text) && /\d+ on/.test(r.count);
  return ok ? pass(`two curves; rows ${r.rows.map(l => l.replace(/: $/, '')).join(', ')}; features ${r.count}`) : fail(JSON.stringify(r));
}},
{ id: 'MD4', area, name: 'A colour fill saves a smooth outline, and older box fills still draw', run: async (page, { base }) => {
  const c = await editor(page, base); const { cx, cy } = await fillCircle(page, c);
  const note = await current(page, n => n.objects.some(o => o.shape === 'region'));
  const region = note.objects.find(o => o.shape === 'region') || {};
  const loops = region.outline || [], points = loops.reduce((a, l) => a + l.length / 2, 0);
  const fractional = loops.some(l => l.some(v => v % 1 !== 0));
  const filledNow = await greenAt(page, cx, cy);
  // Turn the saved fill back into the pre-8.8 form (boxes, no outline), reload and look again.
  await page.evaluate(id => { const key = 'mathpad-notes-v1', all = JSON.parse(localStorage.getItem(key)); const list = Array.isArray(all) ? all : Object.values(all);
    for (const n of list) for (const o of n.objects || []) if (o.id === id) { delete o.outline; o.boxes = [[0, 0, o.regionW, o.regionH]]; }
    localStorage.setItem(key, JSON.stringify(all)); }, region.id);
  await page.reload(); await page.waitForFunction(() => window.NotesStudio && document.querySelector('#paperCanvas, canvas')); await page.waitForTimeout(1200);
  const box = await canvasBox(page); const legacy = await greenAt(page, cx - c.x + box.x, cy - c.y + box.y);
  const ok = loops.length >= 1 && points >= 24 && fractional && !region.boxes && filledNow > 20 && legacy > 20;
  return ok ? pass(`${loops.length} loop, ${points} points, no boxes; drawn (${filledNow}) and legacy boxes drawn (${legacy})`) : fail(JSON.stringify({ loops: loops.length, points, fractional, boxes: !!region.boxes, filledNow, legacy }));
}},
{ id: 'MD5', area, name: 'The examples row can be hidden with its × and brought back in Settings → Maths', run: async (page, { base }) => {
  await editor(page, base); await openActions(page);
  await page.locator('#studyBody .examples-dismiss').click(); await page.waitForTimeout(250);
  const hidden = await page.evaluate(() => getComputedStyle(document.querySelector('#studyBody .math-examples')).display === 'none');
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.getElementById('openGraph').click()); await page.waitForSelector('#graphDialog[open]'); await page.waitForTimeout(300);
  const graphHidden = await page.evaluate(() => getComputedStyle(document.getElementById('graphExamples')).display === 'none'); await page.keyboard.press('Escape');
  await page.reload(); await page.waitForFunction(() => window.NotesStudio); await page.waitForTimeout(600);
  const kept = await page.evaluate(() => document.body.dataset.mathExamples === 'off' && !document.getElementById('mathExamplesEnabled').checked);
  await page.evaluate(() => document.getElementById('mathExamplesEnabled').click());
  const back = await page.evaluate(() => document.body.dataset.mathExamples === 'on');
  return hidden && graphHidden && kept && back ? pass('hidden in maths and graph, remembered after reload, back on from Settings') : fail(JSON.stringify({ hidden, graphHidden, kept, back }));
}},
{ id: 'MD6', area, name: 'Disable all prompts silences the open-area fill hint and the examples message', run: async (page, { base }) => {
  const c = await editor(page, base);
  await page.evaluate(() => document.getElementById('topSettings').click()); await page.waitForSelector('#settingsDialog[open]');
  await page.locator('[data-settings="prompts"]').click(); await page.locator('#mutePrompts').check({ force: true }); await page.waitForTimeout(200);
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  const toast = () => page.evaluate(() => document.getElementById('toast').classList.contains('visible') ? document.getElementById('toast').textContent : '');
  await tool(page, 'pen'); if (!(await page.locator('#colourWheel').isVisible())) await tool(page, 'pen');
  await page.locator('#colourWheel').click(); await page.waitForTimeout(200);
  const sw = await page.locator('#colourDisc button[data-colour="#65915e"]').boundingBox();
  await page.mouse.move(sw.x + 8, sw.y + 8); await page.mouse.down(); await page.mouse.move(sw.x + 30, sw.y - 30, { steps: 4 });
  await page.mouse.move(c.x + 240, c.y + 300, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(300);
  const fill = await toast();
  await page.keyboard.press('Escape'); await openActions(page);
  await page.locator('#studyBody .examples-dismiss').click(); await page.waitForTimeout(250);
  const examples = await toast(); await page.keyboard.press('Escape');
  // A real problem still speaks up while prompts are off.
  await page.evaluate(() => window.NotesBackup.toast('Could not save this change.')); const problem = await toast();
  return !fill && !examples && /Could not save/.test(problem) ? pass('no hint for the open-area drop or hidden examples; errors still show') : fail(JSON.stringify({ fill, examples, problem }));
}},
];
