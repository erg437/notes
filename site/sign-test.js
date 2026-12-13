/* A three-column sign test for the main function. Keep numerical evidence
   separate from the exact graph analysis. */
(function (root) {
  'use strict';

  function valueAt(fn, x) {
    try {
      const y = fn?.(x);
      return Number.isFinite(y) ? y : null;
    } catch { return null; }
  }

  function samples(model, spec, x, step, tangentAt) {
    if (!Number.isFinite(x) || !Number.isFinite(step) || step <= 0) return null;
    const xs = [x - step, x, x + step];
    if (!xs.every(Number.isFinite) || xs[0] >= x || xs[2] <= x) return null;
    return xs.map(t => {
      const y = valueAt(model.fn, t);
      const empty = { x: t, y, first: null, second: null };
      if (y === null) return empty;
      // Check both sides numerically. A formal derivative alone can give
      // misleading values at corners, holes and domain boundaries.
      const slope = tangentAt(model, { x: t, y }, spec);
      if (!slope?.dx || slope.oneSided) return empty;
      const first = slope.dy / slope.dx;
      if (!Number.isFinite(first)) return empty;
      let second = null;
      if (model.derivative && model.secondDerivative && valueAt(model.derivative, t) !== null) {
        const direction = tangentAt({ fn: model.derivative, derivative: model.secondDerivative }, { x: t, y: first }, spec);
        if (direction?.dx && !direction.oneSided) second = valueAt(model.secondDerivative, t);
      }
      return { x: t, y, first, second };
    });
  }

  function number(n) {
    if (n === null) return '—';
    return String(+n.toPrecision(7)).replace(/-/g, '−');
  }

  function rowsFor(points) {
    return [['x', 'x'], ['f(x)', 'y'], ['f′(x)', 'first'], ['f″(x)', 'second']]
      .map(([label, field]) => [label, ...points.map(p => number(p[field]))]);
  }

  function describe(points) {
    function comparison(key, label) {
      const left = points[0][key], right = points[2][key];
      if (left === null || right === null) return label+' unavailable on one or both sides';
      const sign = n => n > 0 ? '+' : n < 0 ? '−' : '0';
      return label+'  '+sign(left)+' → '+sign(right);
    }
    return comparison('first', 'Slope')+'   ·   '+comparison('second', 'Concavity');
  }

  function mount({ graphView, insertTable, plot, pointFromEvent }) {
    const get = id => document.getElementById(id);
    const dialog = get('signTest'), chart = get('signPlot'), table = get('signTable');
    const input = get('signCentre'), step = get('signStep'), insert = get('insertSignTable');
    let state, contact = null;
    function refresh() {
      const { model, spec, view, markers } = state;
      const data = samples(model, spec, input.valueAsNumber, step.valueAsNumber, root.MathpadGraphInspection.tangentAt);
      state.rows = data ? rowsFor(data) : null;
      insert.disabled = !data;
      table.replaceChildren();
      get('signReadout').textContent = data ? describe(data) : 'Enter a centre and a positive gap that gives three distinct x values.';
      if (data) {
        for (const [index, row] of state.rows.entries()) {
          const tr = table.insertRow();
          row.forEach((text, i) => {
            const cell = document.createElement(!index || !i ? 'th' : 'td');
            if (!i || !index) cell.scope = !i ? 'row' : 'col';
            cell.textContent = text;
            tr.append(cell);
          });
        }
      }
      markers.forEach((marker, i) => {
        const p = data?.[i];
        const visible = p && p.y !== null && p.x >= spec.xMin && p.x <= spec.xMax && p.y >= spec.yMin && p.y <= spec.yMax;
        marker.setAttribute('visibility',visible ? 'visible' : 'hidden');
        if (visible) {
          marker.setAttribute('cx',view.px(p.x));
          marker.setAttribute('cy',view.py(p.y));
        }
      });
    }
    function centreAt(x) {
      if (!Number.isFinite(x)) return;
      input.value = +x.toPrecision(12);
      refresh();
    }
    function trace(event) {
      if (contact !== event.pointerId || !state) return;
      const { view, spec } = state;
      const screen = pointFromEvent(view.svg, event);
      if (!screen) return;
      const fraction = Math.max(0, Math.min(1, (screen.x - plot.x) / plot.w));
      const value = spec.xMin + fraction * (spec.xMax - spec.xMin);
      const unit = 10 ** Math.floor(Math.log10((spec.xMax - spec.xMin) / 200));
      centreAt(Math.round(value / unit) * unit);
    }
    chart.addEventListener('pointerdown', event => {
      if (contact !== null || event.button !== 0) return;
      contact = event.pointerId;
      chart.setPointerCapture(contact);
      trace(event);
    });
    chart.addEventListener('pointermove', trace);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      chart.addEventListener(type, event => { if (contact === event.pointerId) contact = null; });
    }
    input.oninput = step.oninput = refresh;
    get('signPrev').onclick = () => centreAt(input.valueAsNumber - step.valueAsNumber);
    get('signNext').onclick = () => centreAt(input.valueAsNumber + step.valueAsNumber);
    for (const button of dialog.querySelectorAll('[data-gap]')) {
      button.onclick = () => { step.value = button.dataset.gap; refresh(); };
    }
    insert.onclick = () => { if (state?.rows) insertTable(dialog, state); };
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      contact = state = null;
      chart.replaceChildren();
    });
    return function open(spec, model, noteId, graphId, centre, readOnly) {
      if (!model?.fn) return;
      const view = graphView(spec, model);
      const markers = [0,1,2].map(i => {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('r', i === 1 ? 5.5 : 4);
        circle.setAttribute('class', i === 1 ? 'sample-centre' : 'sample-side');
        view.svg.append(circle);
        return circle;
      });
      state = { model, spec, noteId, graphId, view, markers };
      chart.replaceChildren(view.svg);
      get('signFormula').textContent = 'f(x) = '+root.NotesGraphAnalysis.unicodeFormula(model.compiled.node);
      insert.hidden = readOnly;
      step.value = '0.1';
      centreAt(Number.isFinite(centre) ? centre : spec.xMin <= 0 && spec.xMax >= 0 ? 0 : (spec.xMin + spec.xMax) / 2);
      dialog.showModal();
      dialog.scrollTop = 0;
      root.NotesGraphRenderer.updateGraphLabels(chart);
    };
  }

  const api = { samples, rowsFor, describe, mount };
  if (typeof module === 'object') module.exports = api;
  else root.NotesSignTest = api;
})(globalThis);
