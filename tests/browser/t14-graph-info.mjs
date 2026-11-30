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
      log['Domain'] === '(0, Infinity)' && log['x-intercepts'] === '(1, 0)' &&
      hole['Holes and jumps'].startsWith('Hole near (1, 2') && hole['Asymptotes'] === 'None found' &&
      circle['x-intercepts'] === '(-2, 0); (2, 0)' && circle['y-intercepts'] === '(0, -2); (0, 2)' &&
      circle['Implicit slope dy/dx'].includes('x / y') && tangent['Asymptotes'] === 'x = 1.5708 + k·3.14159 (vertical)' &&
      radical['Domain'] === '(-Infinity, -1.41421]; [1.41421, Infinity)' && radical['x-intercepts'] === '(-1.41421, 0); (1.41421, 0)' ?
      pass('poles, holes and included endpoints are distinct, and the circle has four axis intercepts') :
      fail(JSON.stringify(values.map(r => [r['Asymptotes'], r['Domain'], r['Holes and jumps'], r['x-intercepts'], r['y-intercepts']])).slice(0, 1000));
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
  }},
  { id: 'GI4', kind: 'B', area, matrix: 'once', name: 'Whole-domain graph information finds distant features and repeating families independently of the viewport', async run(page, { base }) {
    await openApp(page, base);
    const values = await page.evaluate(async () => {
      await window.MathpadEngine.load();
      const format = x => x === Infinity ? '∞' : x === -Infinity ? '−∞' : String(Number(x.toPrecision(8)));
      const report = (expression, xMin = -2, xMax = 2) => {
        const spec = window.MathpadGraphMaths.graphDefaults({ expression, derivative: true, secondDerivative: true, xMin, xMax });
        const model = window.NotesGraphRenderer.prepareGraph(spec);
        return Object.fromEntries(window.NotesGraphAnalysis.report(spec, model, format).map(row => [row.label, row.text]));
      };
      const first = report('x^2-40000000000'), moved = report('x^2-40000000000', 4e6, 4e6 + 1);
      return { first, moved, stationary: report('(x-10000)^3+7'), sine: report('sin(x)'), rational: report('1/(x-5000)'),
        circle: report('x^2+y^2=40000000000'), exponential: report('exp(x-1000)-5') };
    });
    const { first, moved, stationary, sine, rational, circle, exponential } = values;
    return JSON.stringify(first) === JSON.stringify(moved) &&
      first['x-intercepts'] === '(-200000, 0); (200000, 0)' && first.Domain === '(−∞, ∞)' &&
      first.Increasing === '(0, ∞)' && first.Decreasing === '(−∞, 0)' &&
      stationary['Stationary inflections (SPOI)'] === '(10000, 7)' &&
      sine['x-intercepts'] === '(k·3.1415927, 0)' && sine['Repeating period'].includes('k ∈ ℤ') &&
      rational.Asymptotes.includes('x = 5000 (vertical)') && !rational['Other inflections (POI)'].includes('5000') &&
      circle['y-intercepts'] === '(0, -200000); (0, 200000)' && exponential.Increasing === '(−∞, ∞)' ?
      pass('distant points, infinite tails, relation intercepts and periodic families ignore the viewport') :
      fail(JSON.stringify(values).slice(0, 1600));
  }},
  { id: 'GI5', kind: 'B', area, name: 'Maths actions show exact zero roots and conventional subtraction in the antiderivative', async run(page, { base }) {
    await openApp(page, base); await openFirst(page);
    await page.evaluate(() => document.getElementById('openMathActions').click());
    const input = page.locator('#studyBody textarea').first();
    await input.fill('y=x^{3}-x');
    await page.locator('[data-math-action="solve"]').click();
    await page.waitForFunction(() => document.querySelector('.math-action-result')?.dataset.latex?.includes('x=0'));
    const roots = await page.locator('.math-action-result').getAttribute('data-latex');
    await page.locator('[data-math-action="integrate"]').click();
    await page.waitForFunction(() => document.querySelector('.math-action-result')?.dataset.latex?.includes('+C'));
    const primitive = await page.locator('.math-action-result').getAttribute('data-latex');
    const errors = await page.locator('.math-action-result mjx-merror').count();
    const small = await page.evaluate(() => {
      const { math, MathpadMath: utils } = window, zero = math.parse('0');
      const solve = text => utils.realRoots(math.parse(text), zero, 'x', () => [], [-1000, 1000]).values;
      return [solve('x^3-x'), solve('x*(x-1.2e-12)'), solve('x^2+1.2e-12')];
    });
    return roots === 'x=-1,\\;x=0,\\;x=1' && primitive.includes('}-\\frac') && !primitive.includes('+-') &&
      !primitive.includes('{-1') && !errors && JSON.stringify(small) === '[[-1,0,1],[0,1.2e-12],null]' ?
      pass('the cubic gives −1, 0, 1; the integral subtracts x²/2; a true tiny root remains distinct') :
      fail(JSON.stringify({ roots, primitive, small, errors }));
  }}
];
