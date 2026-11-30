import { fail, openApp, openFirst, canvasBox, pass } from './lib.mjs';

const area = 'Graph information';

export default [
  { id: 'GI1', kind: 'B', area, matrix: 'once', name: 'Graph analysis distinguishes zero, repeated roots, turning points and the two types of inflection', async run(page, { base }) {
    await openApp(page, base);
    const values = await page.evaluate(async () => {
      await window.MathpadEngine.load();
      const expressions = ['x^3', 'x^3+x', '(x-0.25)^4', 'sin(x)', 'x-1.2e-12', 'x^2+1.2e-12', 'cbrt(x)', '-abs(x)'];
      return expressions.map(expression => {
        const spec = window.MathpadGraphMaths.graphDefaults({ expression, derivative: true, secondDerivative: true, xMin: -4, xMax: 4 });
        const model = window.NotesGraphRenderer.prepareGraph(spec);
        const rows = window.NotesGraphAnalysis.report(spec, model, x => String(Number(x.toPrecision(6))));
        return Object.fromEntries(rows.map(row => [row.label, row.text]));
      });
    });
    const [cubic, tilted, quartic, sine, smallRoot, above, cubeRoot, cusp] = values;
    return cubic['Stationary inflections (SPOI)'] === '(0, 0)' && cubic['Turning points'] === 'None found' &&
      tilted['Other inflections (POI)'] === '(0, 0)' && tilted['Stationary inflections (SPOI)'] === 'None found' &&
      quartic['x-intercepts'] === '(0.25, 0)' && quartic['Turning points'] === 'Min (0.25, 0)' &&
      quartic['Other inflections (POI)'] === 'None found' && !sine['Other inflections (POI)'].includes('e-') &&
      smallRoot['x-intercepts'] === '(1.2e-12, 0)' && above['x-intercepts'] === 'None found' &&
      above['y-intercept'] === '(0, 1.2e-12)' && cubeRoot['Other inflections (POI)'] === '(0, 0)' &&
      cusp['Turning points'] === 'Max (0, 0)' ? pass('repeated roots, inflection classification and true tiny coordinates are preserved') :
      fail(JSON.stringify(values.map(r => [r['x-intercepts'], r['Turning points'], r['Stationary inflections (SPOI)'], r['Other inflections (POI)']])).slice(0, 1000));
  }},
  { id: 'GI2', kind: 'B', area, matrix: 'once', name: 'Graph analysis respects missing domain points, asymptotes and both axes for a relation', async run(page, { base }) {
    await openApp(page, base);
    const values = await page.evaluate(async () => {
      await window.MathpadEngine.load();
      return ['1/x + x', 'ln(x)', '(x^2-1)/(x-1)', 'x^2+y^2=4', 'tan(x)', 'sqrt(x^2-2)'].map(expression => {
        const spec = window.MathpadGraphMaths.graphDefaults({ expression, derivative: true, secondDerivative: true, xMin: -4, xMax: 4, yMin: -4, yMax: 4 });
        const format = x => String(Number(x.toPrecision(6)));
        return Object.fromEntries(window.NotesGraphAnalysis.report(spec, window.NotesGraphRenderer.prepareGraph(spec), format).map(row => [row.label, row.text]));
      });
    });
    const [rational, log, hole, circle, tangent, radical] = values;
    return rational['Asymptotes'].includes('x = 0 (vertical)') && rational['Asymptotes'].includes('y = x (oblique)') &&
      rational['x-intercepts'] === 'None found' && rational['y-intercept'] === 'Undefined at x = 0' &&
      log['Domain in this window'] === '(0, 4]' && log['x-intercepts'] === '(1, 0)' &&
      hole['Holes and jumps'].startsWith('Hole near (1, 2') && hole['Asymptotes'] === 'None found' &&
      circle['x-intercepts'] === '(-2, 0); (2, 0)' && circle['y-intercepts'] === '(0, -2); (0, 2)' &&
      circle['Implicit slope dy/dx'].includes('x / y') && tangent['Asymptotes'] === 'x = -1.5708 (vertical); x = 1.5708 (vertical)' &&
      radical['Domain in this window'] === '[-4, -1.41421]; [1.41421, 4]' && radical['x-intercepts'] === '(-1.41421, 0); (1.41421, 0)' ?
      pass('poles, holes and included endpoints are distinct, and the circle has four axis intercepts') :
      fail(JSON.stringify(values.map(r => [r['Asymptotes'], r['Domain in this window'], r['Holes and jumps'], r['x-intercepts'], r['y-intercepts']])).slice(0, 1000));
  }},
  { id: 'GI3', kind: 'B', area, name: 'Open graph information from the preview and a placed graph, insert it as a table and reopen it after refresh', async run(page, { base }) {
    await openApp(page, base);
    await openFirst(page);
    const canvas = await canvasBox(page);
    await page.locator('#dismissPageIntro').click().catch(() => {});
    await page.evaluate(() => document.getElementById('openGraph').click());
    await page.locator('#graphExpression').fill('x^3');
    await page.locator('#previewGraphInformation').click();
    const info = page.locator('#graphInformation[open]');
    const stationary = info.getByRole('row', { name: /Stationary inflections/ });
    await stationary.waitFor();
    if (!(await stationary.textContent()).includes('(0, 0)')) return fail('stationary point missing from preview information');
    const secondDerivative = info.getByRole('row', { name: /Second derivative/ });
    await secondDerivative.locator('mjx-container').waitFor();
    if (await secondDerivative.locator('mjx-merror').count()) return fail('second derivative has a typesetting error');
    await page.keyboard.press('Escape');
    await page.locator('#insertGraph').click();
    await page.mouse.click(canvas.x + canvas.w / 2, canvas.y + 290);
    const entry = page.locator('.graph-object [aria-label="Graph information"]').first();
    await entry.click();
    await info.getByRole('row', { name: /First derivative/ }).waitFor();
    await info.getByRole('button', { name: 'Insert as table' }).click();
    await page.locator('.placement-controls').waitFor();
    await page.keyboard.press('Enter');
    const table = page.locator('.table-object').filter({ hasText: 'Graph information' }).first();
    await table.waitFor();
    await page.waitForFunction(() => window.NotesBackup.sync.snapshot().some(entry =>
      window.NotesBackup.sync.export(entry.id).note.objects.some(object => object.type === 'table' && object.rows[0][1] === 'Graph information')));
    await page.reload({ waitUntil: 'load' });
    await table.waitFor();
    const contents = await table.textContent();
    return contents.includes('Stationary inflections (SPOI)') && contents.includes('(0, 0)') && contents.includes('First derivative') ?
      pass('the inserted summary is an editable notebook table and survives a reload') : fail(contents.slice(0, 300));
  }}
];
