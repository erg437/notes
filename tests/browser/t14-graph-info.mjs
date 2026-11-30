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
      quartic['x-intercepts'] === '(1/4, 0)' && quartic['Turning points'] === 'Min (1/4, 0)' &&
      quartic['Other inflections (POI)'] === 'None found' && !sine['Other inflections (POI)'].includes('e-') &&
      smallRoot['x-intercepts'] === '(3/2500000000000, 0)' && above['x-intercepts'] === 'None found' &&
      above['y-intercept'] === '(0, 3/2500000000000)' && cubeRoot['Other inflections (POI)'] === '(0, 0)' &&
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
      rational['x-intercepts'] === 'None found' && rational['y-intercept'] === 'No intercept' &&
      log['Domain'] === '(0, ∞)' && log['x-intercepts'] === '(1, 0)' &&
      hole['Holes and jumps'].startsWith('Hole near (1, 2') && hole['Asymptotes'] === 'None found' &&
      circle['x-intercepts'] === '(−2, 0)\n(2, 0)' && circle['y-intercepts'] === '(0, −2)\n(0, 2)' &&
      circle['Implicit slope dy/dx'] === '−(x/y)' && tangent['Asymptotes'] === 'x = π/2 + k·π (vertical)' &&
      radical['Domain'] === '(−∞, −√2] ∪ [√2, ∞)' && radical['x-intercepts'] === '(−√2, 0)\n(√2, 0)' ?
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
    const stationary = info.getByRole('row', { name: /Stationary.*SPOI/ });
    await stationary.waitFor();
    if (!(await stationary.textContent()).replace(/\s+/g, '').includes('(0,0)')) return fail('stationary point missing from preview information');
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
      window.NotesBackup.sync.export(entry.id).note.objects.some(object => object.type === 'table' && object.rows[0][0] === 'Graph information')));
    await page.reload({ waitUntil: 'load' });
    await table.waitFor();
    const contents = await table.textContent();
    return contents.includes('Stationary (SPOI)') && contents.includes('(0, 0)') && contents.includes('First derivative') ?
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
      first['x-intercepts'] === '(−200000, 0)\n(200000, 0)' && first.Domain === '(−∞, ∞)' &&
      first.Increasing === '(0, ∞)' && first.Decreasing === '(−∞, 0)' &&
      stationary['Stationary inflections (SPOI)'] === '(10000, 7)' &&
      sine['x-intercepts'] === '(k·π, 0)' && sine['Repeating period'].includes('k ∈ ℤ') &&
      rational.Asymptotes.includes('x = 5000 (vertical)') && !rational['Other inflections (POI)'].includes('5000') &&
      circle['y-intercepts'] === '(0, −200000)\n(0, 200000)' && exponential.Increasing === '(−∞, ∞)' ?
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
,
  { id: 'GI6', kind: 'B', area, matrix: 'once', name: 'Domain and Range match all fourteen exact acceptance cases', async run(page, { base }) {
    await openApp(page, base);
    const expected = [["x^2","(−∞, ∞)","[0, ∞)"],["x^3","(−∞, ∞)","(−∞, ∞)"],["1/x","(−∞, 0) ∪ (0, ∞)","(−∞, 0) ∪ (0, ∞)"],["sqrt(x)","[0, ∞)","[0, ∞)"],["ln(x)","(0, ∞)","(−∞, ∞)"],["e^x","(−∞, ∞)","(0, ∞)"],["1/(x^2+1)","(−∞, ∞)","(0, 1]"],["x/(x^2+1)","(−∞, ∞)","[−1/2, 1/2]"],["sqrt(4-x^2)","[−2, 2]","[0, 2]"],["sqrt(x^2-2)","(−∞, −√2] ∪ [√2, ∞)","[0, ∞)"],["(x^2-1)/(x-1)","(−∞, 1) ∪ (1, ∞)","(−∞, 2) ∪ (2, ∞)"],["sin(x)","(−∞, ∞)","[−1, 1]"],["tan(x)","x ≠ π/2 + kπ, k ∈ ℤ","(−∞, ∞)"],["abs(x)","(−∞, ∞)","[0, ∞)"]];
    const result = await page.evaluate(async expected => {
      await window.MathpadEngine.load();
      return expected.map(([expression, domain, range]) => {
        const spec = window.MathpadGraphMaths.graphDefaults({ expression, derivative: true, secondDerivative: true });
        const rows = window.NotesGraphAnalysis.report(spec, window.NotesGraphRenderer.prepareGraph(spec));
        return { expression, domain: rows[0].text, range: rows[1].text,
          exact: !rows[0].approximate && !rows[1].approximate,
          pass: rows[0].label === 'Domain' && rows[1].label === 'Range' && rows[0].text === domain && rows[1].text === range };
      });
    }, expected);
    const failures = result.filter(row => !row.pass || !row.exact);
    return failures.length ? fail(JSON.stringify(failures)) : pass('all fourteen domains and ranges have exact strings and correct open/closed endpoints');
  }},
  { id: 'GI7', kind: 'B', area, matrix: 'once', name: 'Range handles relations, isolated points, parameters, constants, jumps and time-axis graphs', async run(page, { base }) {
    await openApp(page, base);
    const result = await page.evaluate(async () => {
      await window.MathpadEngine.load();
      const cases = [
        ['x^2+y^2=4', {}, '[−2, 2]', '[−2, 2]'],
        ['x^2+y^2=0', {}, '{0}', '{0}'],
        ['x^2+y^2=4', { timeAxis: true }, '[0, 2]', '[−2, 2]'],
        ['x*y=1', { timeAxis: true }, '(0, ∞)', '(0, ∞)'],
        ['x^2+y^2=-1', {}, '∅', '∅'],
        ['sqrt(-x^2)', {}, '{0}', '{0}'],
        ['sqrt(-1)', {}, '∅', '∅'],
        ['3', {}, '(−∞, ∞)', '{3}'],
        ['x^0', {}, '(−∞, ∞)', '{1}'],
        ['0.1+0.2', {}, '(−∞, ∞)', '{3/10}'],
        ['x^2', { timeAxis: true }, '[0, ∞)', '[0, ∞)'],
        ['a*x^2+c', { params: { a: -2, b: 0, c: 3 } }, '(−∞, ∞)', '(−∞, 3]'],
        ['sin(a*x)+c', { params: { a: 0, b: 0, c: 2 } }, '(−∞, ∞)', '{2}'],
        ['1e-12*x^2', {}, '(−∞, ∞)', '[0, ∞)'],
        ['1e16*x^2', {}, '(−∞, ∞)', '[0, ∞)'],
        ['min(x,-x)', {}, '(−∞, ∞)', '(−∞, 0]'],
        ['min((x-1)^2,2)', {}, '(−∞, ∞)', '[0, 2]'],
        ['max(-(x-1)^2,-2)', {}, '(−∞, ∞)', '[−2, 0]'],
        ['sign(x)', {}, '(−∞, ∞)', '{−1} ∪ {0} ∪ {1}']
      ];
      return cases.map(([expression, options, domain, range]) => {
        const spec = window.MathpadGraphMaths.graphDefaults({ expression, derivative: true, secondDerivative: true, ...options });
        const rows = window.NotesGraphAnalysis.report(spec, window.NotesGraphRenderer.prepareGraph(spec));
        return { expression, domain: rows[0].text, range: rows[1].text, pass: rows[0].text === domain && rows[1].text === range };
      });
    });
    const failures = result.filter(row => !row.pass);
    return failures.length ? fail(JSON.stringify(failures)) : pass('relations, jumps, time and degenerate domains have the expected ranges');
  }},
  { id: 'GI8', kind: 'B', area, name: 'The compact summary has real Domain/Range first, Unicode cells, spanning sections and readable print', async run(page, { base }) {
    await page.setViewportSize({ width: 360, height: 800 });
    await openApp(page, base); await openFirst(page);
    await page.evaluate(() => document.getElementById('openGraph').click());
    await page.locator('#graphExpression').fill('sqrt(x^2-2)');
    await page.locator('#previewGraphInformation').click();
    const info = page.locator('#graphInformation');
    await info.locator('mjx-container').first().waitFor();
    const layout = await info.evaluate(dialog => ({ fits: dialog.scrollWidth <= dialog.clientWidth,
      data: [...dialog.querySelectorAll('tr')].filter(row => row.querySelector('td')).slice(0, 2).map(row => row.querySelector('th').firstChild.textContent) }));
    if (!layout.fits || layout.data.join(',') !== 'Domain,Range') return fail(JSON.stringify(layout));
    await page.setViewportSize({ width: 800, height: 1280 });
    await info.getByRole('button', { name: 'Insert as table' }).click();
    await page.locator('.placement-controls').waitFor(); await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
    const table = page.locator('.graph-summary-table').first();
    await table.waitFor();
    const content = await table.evaluate(table => ({
      rows: [...table.rows].filter(row => row.cells.length === 2).slice(1, 3).map(row => row.cells[0].textContent),
      text: table.textContent, span: [...table.querySelectorAll('.graph-summary-section')].every(cell => cell.colSpan === 2),
      fontSize: parseFloat(getComputedStyle(table.querySelector('td')).fontSize),
      width: table.getBoundingClientRect().width,
      clipped: table.closest('.table-object').scrollHeight > table.closest('.table-object').clientHeight + 2
    }));
    const printed = await page.pdf({ format: 'A4', printBackground: true });
    return content.rows.join(',') === 'Domain,Range' && !/Analysis domain|e-\d|NaN|undefined|\\[a-z]/.test(content.text) &&
      content.span && !content.clipped && content.fontSize >= content.width / 620 * 13 && printed.length > 1000 ? pass('real rows, Unicode maths, section spans and measured heights survive printing') :
      fail(JSON.stringify(content).slice(0, 800));
  }}

];
