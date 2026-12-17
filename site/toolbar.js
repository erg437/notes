/* The toolbar: grouped tools, Undo and Redo pinned at the end, in-place editing,
   long-press tool options and automatic overflow into More.

   Saved layouts keep their existing shape (prefs.dock / prefs.more) so nobody's
   arrangement is lost: tools saved under More simply follow the dock tools and
   overflow into the More menu when they do not fit. */
(function () {
  'use strict';

  const PINNED = ['undo', 'redo'];
  const GROUP = {
    select: 'write', pen: 'write', highlight: 'write', erase: 'write', pan: 'write',
    text: 'insert', sticky: 'insert', shape: 'insert', math: 'insert', graph: 'insert', equation: 'insert',
    table: 'insert', actions: 'insert', image: 'insert', convert: 'insert', double: 'insert',
    laser: 'view', zoom: 'view', review: 'view', data: 'view', physics: 'view', chem: 'view', algebra: 'view'
  };
  const HAS_OPTIONS = new Set(['select', 'pen', 'highlight', 'erase', 'shape', 'math', 'laser']);
  // One plain sentence per tool, shown as the tooltip and in the Customise toolbar tray (5.36).
  const TIPS = {
    select: 'Pick up strokes and objects to move, resize, copy or convert them. Draw a loop to lasso.',
    pen: 'Write and draw. Hold the pen button to erase while you write.',
    highlight: 'Mark text with see-through colour that stays behind your writing.',
    erase: 'Remove a whole stroke, or cut through ink with the precision eraser.',
    pan: 'Drag the page around with a pen or finger. Pinch to zoom.',
    text: 'Tap the page and type. Text can hold maths between dollar signs.',
    sticky: 'Drop a coloured note anywhere on the page.',
    shape: 'Draw lines, arrows, boxes, circles and angles. Draw one by hand and hold to straighten it.',
    math: 'Equations, graphs, tables and calculations.',
    graph: 'Plot functions and inspect points, roots and slopes.',
    equation: 'Type or write an equation and place it as typeset maths.',
    table: 'Insert a table of numbers or text.',
    actions: 'Solve, simplify, factor, differentiate or integrate the selected maths.',
    image: 'Add a picture to the page.',
    convert: 'Turn selected handwriting into typed text or maths.',
    double: 'Open a second notebook beside this one.',
    laser: 'Point at things while presenting. The trail fades away.',
    zoom: 'Zoom into one part of the page.',
    review: 'Read without editing.',
    undo: 'Undo the last change.', redo: 'Redo what you undid.'
  };
  const HOLD_MS = 480;
  const DRAG_PX = 6;

  function mount(ctx) {
    const {api, app, prefs, catalog, defaultDock, persist, elem, button, sameOrder} = ctx;
    const $ = id => document.getElementById(id);
    const floating = $('floatingTools');
    const dock = floating.querySelector('.toolbar');
    const holder = elem('div');
    holder.hidden = true;
    dock.after(holder);

    const oldButtons = {
      select: $('selectMenuToggle'), pen: $('inkMenuToggle'), erase: $('eraserMenuToggle'), shape: $('shapeMenuToggle'),
      math: $('mathMenuToggle'), text: dock.querySelector('[data-tool=text]'), pan: dock.querySelector('[data-tool=scroll]'),
      undo: $('undo'), redo: $('redo')
    };
    [...dock.children].forEach(n => holder.append(n));

    const nodes = new Map();
    let editing = false;
    let draft = null;          // tool order while a drag is in progress
    let dragId = null;
    let holdFired = false;

    dock.classList.add('nt-bar');
    dock.setAttribute('role', 'toolbar');
    dock.setAttribute('aria-label', 'Toolbar');

    const tools = elem('div', 'nt-tools');
    const pinned = elem('div', 'nt-pinned');
    const customise = elem('button', 'nt-customise');
    customise.type = 'button';
    const live = elem('div', 'nt-live');
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('role', 'status');
    document.body.append(live);
    const say = text => { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); };

    const visibleTool = id => !catalog[id][3] || app.betaTools;
    const isPinned = id => PINNED.includes(id);

    /* ---------- layout model ---------- */
    function order() {
      const seen = new Set();
      const out = [];
      for (const id of [...prefs.dock, ...prefs.more]) {
        if (id === 'more' || isPinned(id) || !catalog[id] || !visibleTool(id) || seen.has(id)) continue;
        seen.add(id);
        out.push(id);
      }
      return out;
    }
    function commit(list) {
      const hidden = [...prefs.dock, ...prefs.more].filter(id => id !== 'more' && !isPinned(id) && catalog[id] && !visibleTool(id));
      prefs.dock = [...list, ...hidden, ...PINNED];
      prefs.more = [];
      prefs.dockCustomized = !sameOrder(prefs.dock, defaultDock);
      persist();
      render();
    }
    const available = () => Object.keys(catalog).filter(id => id !== 'more' && !isPinned(id) && visibleTool(id) && !order().includes(id));

    /* ---------- tool actions (unchanged behaviour) ---------- */
    function pick(name, anchor) {
      if (app.readOnly) return;
      const target = catalog[name][2];
      if (name === 'more') {
        const menu = $('customMore');
        for (const item of menu.children) {
          const tool = oldButtons[item.dataset.moreTool];
          item.disabled = Boolean(tool?.disabled);
        }
        api.panel(anchor, menu);
        return;
      }
      if (name === 'sticky') { api.sticky(prefs.sticky); return; }
      if (name === 'laser') {
        const same = app.tool === 'laser';
        api.pick('laser');
        app.dockOpen = same ? !app.dockOpen : app.dockAutoOpen;
        api.docks();
        if (!app.dockOpen) api.toast(prefs.laserMode === 'pointer' ? 'Laser pointer' : 'Laser · fading ink', 'tool');
        return;
      }
      if (name === 'highlight') {
        const same = app.tool === 'highlighter';
        api.pick('highlighter');
        app.dockOpen = same ? !app.dockOpen : app.dockAutoOpen;
        api.docks();
        return;
      }
      if (['select', 'pen', 'erase', 'shape', 'math'].includes(name) && anchor !== oldButtons[name]) {
        if (name === 'shape' || name === 'math') { api.panel(anchor, $(name === 'shape' ? 'shapeMenu' : 'mathMenu')); return; }
        oldButtons[name].click();
        return;
      }
      if (target.startsWith('[')) document.querySelector(target)?.click(); else api.action(target);
    }
    function openOptions(id, node) {
      if (id === 'shape' || id === 'math') { pick(id, node); return; }
      if (node.getAttribute('aria-pressed') !== 'true') pick(id, node);
      app.dockOpen = true;
      api.docks();
    }

    /* ---------- nodes ---------- */
    function toolNode(id) {
      if (nodes.has(id)) return nodes.get(id);
      const [label, glyph] = catalog[id];
      const b = oldButtons[id] || button(label, e => pick(id, e.currentTarget), glyph, 'tool-button');
      b.classList.add('nt-tool');
      b.dataset.slot = id;
      b.setAttribute('aria-label', label);
      b.title = (TIPS[id] ? label + ' — ' + TIPS[id] : label) + (HAS_OPTIONS.has(id) ? ' Hold for options.' : '');
      if (HAS_OPTIONS.has(id)) b.classList.add('nt-opts');
      if (id === 'more') { b.setAttribute('aria-controls', 'customMore'); b.setAttribute('aria-expanded', 'false'); }
      if (id === 'highlight' || id === 'laser') {
        b.classList.add('has-dock');
        b.setAttribute('aria-controls', id === 'highlight' ? 'inkMenu' : 'laserOptions');
        b.setAttribute('aria-expanded', 'false');
      }
      b.addEventListener('contextmenu', e => { if (HAS_OPTIONS.has(id)) e.preventDefault(); });
      nodes.set(id, b);
      return b;
    }
    function cell(id) {
      const c = elem('span', 'nt-cell');
      c.dataset.id = id;
      if (id === dragId) c.classList.add('is-placeholder');
      c.append(toolNode(id));
      if (editing && !isPinned(id) && id !== 'more') {
        const x = elem('button', 'nt-remove', '×');
        x.type = 'button';
        x.setAttribute('aria-label', 'Remove ' + catalog[id][0] + ' from toolbar');
        x.title = 'Remove';
        x.addEventListener('click', e => { e.stopPropagation(); removeTool(id); });
        c.append(x);
      }
      return c;
    }
    const sep = () => { const s = elem('span', 'nt-sep'); s.setAttribute('role', 'separator'); return s; };

    const GROUP_NAME = { write: 'Writing tools', insert: 'Insert tools', view: 'View tools' };
    function paint(visible, overflow) {
      Object.values(oldButtons).forEach(b => holder.append(b));
      const parts = [];
      let last = null, group = null;
      for (const id of visible) {
        const g = GROUP[id] || 'view';
        if (g !== last) {
          if (last) parts.push(sep());
          // Groups are named for assistive technology; display: contents keeps the layout flat.
          group = elem('div', 'nt-group'); group.setAttribute('role', 'group'); group.setAttribute('aria-label', GROUP_NAME[g]);
          parts.push(group);
        }
        last = g;
        group.append(cell(id));
      }
      if (overflow.length) {
        if (parts.length) parts.push(sep());
        parts.push(cell('more'));
      }
      tools.replaceChildren(...parts);
      const menu = $('customMore');
      menu.replaceChildren();
      overflow.forEach(id => {
        const b = button(catalog[id][0], () => {
          api.close();
          pick(id, dock.querySelector('[data-slot=more]'));
        }, catalog[id][1], 'menu-action');
        b.dataset.moreTool = id;
        menu.append(b);
      });
      pinned.replaceChildren(...PINNED.map(id => { const c = elem('span', 'nt-cell is-pinned'); c.append(toolNode(id)); return c; }));
      const divider = sep();
      divider.classList.add('nt-sep-strong');
      dock.replaceChildren(tools, divider, pinned, customise);
    }
    function fittingToolCount(count) {
      const vertical = ['left', 'right'].includes(floating.dataset.position);
      const size = vertical ? tools.clientHeight : tools.clientWidth;
      const contents = vertical ? tools.scrollHeight : tools.scrollWidth;
      if (contents <= size + 1) return count;
      const style = getComputedStyle(tools);
      const padding = vertical ? [style.paddingTop, style.paddingBottom] : [style.paddingLeft, style.paddingRight];
      const available = size - parseFloat(padding[0]) - parseFloat(padding[1]);
      const gap = parseFloat(vertical ? style.rowGap : style.columnGap) || 0;
      const first = tools.querySelector('.nt-cell');
      const cellSize = vertical ? first.offsetHeight : first.offsetWidth;
      // One slot belongs to More whenever any tools overflow.
      return Math.max(1, Math.min(count - 1, Math.floor((available + gap) / (cellSize + gap)) - 1));
    }
    function render() {
      const before = editing ? window.NotesMotion?.capture(tools, '.nt-tool', 'slot') : null;
      const full = draft || order();
      const focused = dock.contains(document.activeElement) ? document.activeElement : null;
      paintCustomise();
      dock.classList.toggle('is-editing', editing);
      floating.classList.toggle('is-customising', editing);
      paint(full, []);
      if (!editing && full.length > 1) {
        const fit = fittingToolCount(full.length);
        if (fit < full.length) paint(full.slice(0, fit), full.slice(fit));
      }
      toolChanged(app.tool);
      api.updateInkButton();
      api.docks();
      if (editing) {
        if (!dragId) paintTray();
        placeTray();
      }
      const focusTarget = focused && (dock.contains(focused) ? focused : dock.querySelector('[data-slot="more"]') || customise);
      rove(focusTarget?.matches('.nt-tool, .nt-customise') ? focusTarget : null);
      focusTarget?.focus({preventScroll: true});
      window.NotesMotion?.settle(tools, '.nt-tool', 'slot', before);
    }
    // One Tab stop for the whole toolbar; arrow keys, Home and End move between its buttons.
    const focusables = () => [...dock.querySelectorAll('.nt-tool, .nt-customise')].filter(b => b.getBoundingClientRect().width && !b.disabled);
    function rove(target) {
      const all = focusables(); if (!all.length) return;
      const current = target || all.find(b => b.tabIndex === 0) || all.find(b => b.getAttribute('aria-pressed') === 'true') || all[0];
      all.forEach(b => { b.tabIndex = b === current ? 0 : -1; });
    }
    function paintCustomise() {
      customise.replaceChildren();
      if (editing) {
        customise.classList.add('is-done');
        customise.append(elem('span', '', 'Done'));
        customise.setAttribute('aria-label', 'Finish customising the toolbar');
        customise.title = 'Done';
      } else {
        customise.classList.remove('is-done');
        customise.append(api.icon('sliders'));
        customise.setAttribute('aria-label', 'Customise toolbar');
        customise.title = 'Customise toolbar';
      }
      customise.setAttribute('aria-pressed', String(editing));
    }
    function toolChanged(name) {
      for (const [id, tool] of [['laser', 'laser'], ['highlight', 'highlighter']]) {
        const b = nodes.get(id);
        if (!b) continue;
        b.classList.toggle('selected', name === tool);
        b.setAttribute('aria-pressed', String(name === tool));
      }
    }

    /* ---------- editing ---------- */
    const tray = elem('div', 'nt-tray');
    tray.inert = tray.hidden = true;
    tray.setAttribute('role', 'region');
    tray.setAttribute('aria-label', 'Tools you can add');
    document.body.append(tray);

    function paintTray() {
      const extra = available();
      const head = elem('div', 'nt-tray-head');
      head.append(elem('strong', '', 'Add tools'), elem('span', '', 'Drag to reorder, or tap × to remove. Undo and Redo always stay.'));
      const chips = elem('div', 'nt-chips');
      if (!extra.length) chips.append(elem('p', 'nt-empty', 'Every tool is on your toolbar.'));
      extra.forEach(id => {
        const c = button(catalog[id][0], () => addTool(id), catalog[id][1], 'nt-chip');
        c.dataset.id = id;
        if (TIPS[id]) c.title = catalog[id][0] + ' — ' + TIPS[id];
        c.setAttribute('aria-label', 'Add ' + catalog[id][0] + ' to toolbar');
        c.addEventListener('pointerdown', e => beginDrag(e, id, c));
        chips.append(c);
      });
      const foot = elem('div', 'nt-tray-foot');
      const beta = elem('label', 'nt-beta');
      const box = elem('input'); box.type = 'checkbox'; box.checked = app.betaTools;
      // Showing experimental tools turns Labs on if needed, then the experimental tools choice.
      box.addEventListener('change', () => {
        const fire = (el, on) => { if (el.checked !== on) { el.checked = on; el.dispatchEvent(new Event('change')); } };
        if (box.checked) fire($('labsEnabled'), true);
        fire($('showBetaTools'), box.checked);
      });
      beta.append(box, elem('span', '', 'Show experimental tools'));
      const reset = elem('button', 'nt-reset', 'Reset toolbar');
      reset.type = 'button';
      reset.disabled = sameOrder(prefs.dock, defaultDock) && !prefs.more.length;
      reset.addEventListener('click', () => {
        prefs.dock = defaultDock.slice(); prefs.more = []; prefs.dockCustomized = false; persist(); render();
        say('Toolbar reset to the default tools.');
      });
      foot.append(beta, reset);
      tray.replaceChildren(head, chips, foot);
    }
    function placeTray() {
      // 5.41: the tray sits beside the bar and is clamped into the viewport at every size and side.
      const r = dock.getBoundingClientRect();
      const pos = app.toolbarPosition;
      const w = tray.offsetWidth, h = tray.offsetHeight, m = 12;
      Object.assign(tray.style, {top: '', bottom: '', left: '', right: '', transform: ''});
      const clampX = x => Math.max(m, Math.min(x, innerWidth - w - m));
      const clampY = y => Math.max(m, Math.min(y, innerHeight - h - m));
      let x, y;
      if (pos === 'top') { x = r.left + r.width / 2 - w / 2; y = r.bottom + m; }
      else if (pos === 'left') { x = r.right + m; y = r.top; }
      else if (pos === 'right') { x = r.left - w - m; y = r.top; }
      else { x = r.left + r.width / 2 - w / 2; y = r.top - h - m; }
      tray.style.left = clampX(x) + 'px';
      tray.style.top = clampY(y) + 'px';
      // It grows out of the bar, from whichever side the bar is on.
      tray.style.transformOrigin = {top: '50% 0', left: '0 30%', right: '100% 30%'}[pos] || '50% 100%';
    }
    function enter() {
      if (editing) return;
      document.querySelectorAll('dialog[open]').forEach(d => d.close());
      api.close();
      editing = true;
      tray.inert = tray.hidden = false;
      render();
      say('Customising the toolbar. Drag tools to reorder. Shift and arrow keys move the focused tool; Delete removes it.');
      dock.querySelector('.nt-cell .nt-tool')?.focus({preventScroll: true});
    }
    function exit() {
      if (!editing) return;
      editing = false; draft = null; dragId = null;
      tray.inert = tray.hidden = true;
      render();
      customise.focus({preventScroll: true});
    }
    customise.addEventListener('click', () => (editing ? exit() : enter()));
    function removeTool(id) {
      const list = order();
      const at = list.indexOf(id);
      if (at < 0) return;
      commit(list.filter(x => x !== id));
      say(catalog[id][0] + ' removed from the toolbar.');
      (dock.querySelectorAll('.nt-cell:not(.is-pinned) .nt-tool')[Math.min(at, order().length - 1)] || customise).focus({preventScroll: true});
    }
    function addTool(id) {
      commit([...order(), id]);
      say(catalog[id][0] + ' added to the toolbar.');
      dock.querySelector('[data-slot="' + id + '"]')?.focus({preventScroll: true});
    }

    /* Intercept clicks while editing so a tap selects instead of switching tools. */
    dock.addEventListener('click', e => {
      const t = e.target.closest('.nt-cell:not(.is-pinned) .nt-tool');
      if (editing && t) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (holdFired && e.target.closest('.nt-tool')) { holdFired = false; e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);

    let chosenTool, chosenTimer;
    // Tool feedback follows an explicit choice.
    dock.addEventListener('click', e => {
      const t = !editing && e.target.closest('.nt-tool');
      if (!t || !app.interfaceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      t.classList.remove('just-chosen');
      requestAnimationFrame(() => {
        if (!t.isConnected || editing) return;
        t.classList.add('just-chosen');
        clearTimeout(chosenTimer);
        if (chosenTool !== t) chosenTool?.classList.remove('just-chosen');
        chosenTool = t;
        chosenTimer = setTimeout(() => t.classList.remove('just-chosen'), 250);
      });
    });

    dock.addEventListener('keydown', e => {
      if (!editing) {
        const vertical = ['left', 'right'].includes(app.toolbarPosition);
        const keys = vertical ? { ArrowDown: 1, ArrowUp: -1 } : { ArrowRight: 1, ArrowLeft: -1 };
        const all = focusables(), at = all.indexOf(document.activeElement);
        if (at < 0) return;
        let to = null;
        if (e.key in keys) to = all[(at + keys[e.key] + all.length) % all.length];
        else if (e.key === 'Home') to = all[0];
        else if (e.key === 'End') to = all[all.length - 1];
        if (!to) return;
        e.preventDefault(); rove(to); to.focus();
        return;
      }
      const t = e.target.closest('.nt-cell:not(.is-pinned) .nt-tool');
      if (!t) return;
      const id = t.dataset.slot;
      const list = order();
      const at = list.indexOf(id);
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeTool(id); }
      else if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const to = at + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1);
        if (to < 0 || to >= list.length) return;
        list.splice(at, 1); list.splice(to, 0, id);
        commit(list);
        dock.querySelector('[data-slot="' + id + '"]')?.focus({preventScroll: true});
        say(catalog[id][0] + ', position ' + (to + 1) + ' of ' + list.length + '.');
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const all = [...dock.querySelectorAll('.nt-cell:not(.is-pinned) .nt-tool')];
        const to = all[all.indexOf(t) + (e.key === 'ArrowLeft' ? -1 : 1)];
        if (to) { rove(to); to.focus(); }
      }
    });
    document.addEventListener('keydown', e => {
      if (editing && e.key === 'Escape') { e.stopPropagation(); exit(); }
    }, true);

    /* ---------- pointer: drag in edit mode, long-press otherwise ---------- */
    function beginDrag(e, id, node) {
      if (e.button !== 0 || !editing) return;
      const sx = e.clientX, sy = e.clientY;
      const vertical = ['left', 'right'].includes(app.toolbarPosition), pointer = e.pointerId;
      let ghost = null, last = '';
      const base = order().filter(x => x !== id);
      const fromDock = order().includes(id);
      const rectOf = el => el.getBoundingClientRect();
      function move(ev) {
        if (ev.pointerId !== pointer || !editing) return;
        if (!ghost) {
          if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < DRAG_PX) return;
          ghost = node.cloneNode(true);
          ghost.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
          ghost.removeAttribute('id');
          ghost.classList.add('nt-ghost');
          document.body.append(ghost);
          dragId = id;
          document.body.classList.add('nt-dragging');
        }
        ghost.style.transform = 'translate(' + (ev.clientX - 22) + 'px,' + (ev.clientY - 22) + 'px)';
        const t = rectOf(tray), overTray = t.left <= ev.clientX && ev.clientX <= t.right && t.top <= ev.clientY && ev.clientY <= t.bottom;
        const d = rectOf(dock), slack = 56;
        const overDock = ev.clientX >= d.left - slack && ev.clientX <= d.right + slack && ev.clientY >= d.top - slack && ev.clientY <= d.bottom + slack;
        tray.classList.toggle('is-drop', overTray && fromDock);
        let key, next;
        if (overTray && !overDock) { key = 'tray'; next = base; }
        else if (overDock) {
          const cells = [...tools.querySelectorAll('.nt-cell:not(.is-placeholder)')];
          const idx = cells.filter(c => {
            const r = rectOf(c);
            return vertical ? r.top + r.height / 2 < ev.clientY : r.left + r.width / 2 < ev.clientX;
          }).length;
          key = 'dock' + idx;
          next = base.slice(); next.splice(idx, 0, id);
        } else { key = 'none'; next = fromDock ? order() : base; }
        if (key !== last) { last = key; draft = next; render(); }
      }
      function finish(ev, cancelled) {
        if (ev.pointerId !== pointer) return;
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', cancel);
        if (!ghost) return;
        ghost.remove();
        document.body.classList.remove('nt-dragging');
        tray.classList.remove('is-drop');
        const result = draft;
        draft = null; dragId = null;
        if (!editing || cancelled || last === 'none' || !result) { if (editing) render(); return; }
        const had = order().includes(id), has = result.includes(id);
        commit(result);
        if (had && !has) say(catalog[id][0] + ' removed from the toolbar.');
        else if (!had && has) say(catalog[id][0] + ' added to the toolbar.');
        else if (has) say(catalog[id][0] + ', position ' + (result.indexOf(id) + 1) + ' of ' + result.length + '.');
        if (has) dock.querySelector('[data-slot="' + id + '"]')?.focus({preventScroll: true});
        holdFired = true; setTimeout(() => { holdFired = false; }, 0);
      }
      const up = ev => finish(ev, false), cancel = ev => finish(ev, true);
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', cancel);
    }
    dock.addEventListener('focusin', e => { const b = e.target.closest('.nt-tool, .nt-customise'); if (b) rove(b); });
    dock.addEventListener('pointerdown', e => {
      const t = e.target.closest('.nt-cell:not(.is-pinned) .nt-tool');
      if (!t || e.target.closest('.nt-remove')) return;
      if (editing) { beginDrag(e, t.dataset.slot, t.closest('.nt-cell')); return; }
      const id = t.dataset.slot;
      if (!HAS_OPTIONS.has(id) || app.readOnly) return;
      const sx = e.clientX, sy = e.clientY;
      const timer = setTimeout(() => { stop(); openOptions(id, t); holdFired = true; }, HOLD_MS);
      const drift = ev => { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) stop(); };
      function stop() {
        clearTimeout(timer);
        document.removeEventListener('pointermove', drift);
        document.removeEventListener('pointerup', stop);
        document.removeEventListener('pointercancel', stop);
      }
      document.addEventListener('pointermove', drift);
      document.addEventListener('pointerup', stop);
      document.addEventListener('pointercancel', stop);
    });

    /* ---------- housekeeping ---------- */
    const layout = () => [floating.dataset.position, floating.dataset.labels, floating.dataset.folded].join(':');
    let seenSize = '', seenLayout = layout(), inLibrary = document.body.classList.contains('gallery-open');
    new ResizeObserver(() => {
      const size = floating.clientWidth + 'x' + floating.clientHeight;
      if (size === seenSize) return;
      seenSize = size;
      if (editing) placeTray(); else if (!draft) render();
    }).observe(floating);
    new MutationObserver(() => {
      const next = layout();
      if (next === seenLayout) return;
      seenLayout = next;
      if (editing) placeTray(); else render();
    }).observe(floating, {attributes: true, attributeFilter: ['data-position', 'data-labels', 'data-folded']});
    new MutationObserver(() => {
      const home = document.body.classList.contains('gallery-open');
      if (home === inLibrary) return;
      inLibrary = home;
      if (home && editing) exit();
      // Opening a notebook may leave the workspace the same size as it was behind the Library.
      // Refit the visible bar so More is reachable even if ResizeObserver has nothing to report.
      if (!home && !editing) render();
    }).observe(document.body, {attributes: true, attributeFilter: ['class']});
    document.addEventListener('pointerdown', e => {
      if (!editing || e.target.closest('.nt-bar, .nt-tray, .nt-ghost')) return;
      e.preventDefault(); e.stopPropagation();
      exit();
    }, true);
    // After the editor has applied the change (its listener may run after this one).
    for (const id of ['showBetaTools', 'labsEnabled']) $(id).addEventListener('change', () => requestAnimationFrame(render));
    $('arrangeDock').onclick = enter;

    return {render, toolChanged, enter, exit};
  }

  window.NotesToolbar = {mount};
})();
