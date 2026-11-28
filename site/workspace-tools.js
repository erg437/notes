(function () {
  'use strict';

  var favourites = {
    openGraph: ['Graph', 'graph'], insertEquation: ['Equation', 'equation'],
    insertTable: ['Table', 'table'], openMathActions: ['Calculate', 'calculator']
  };

  // Every result uses the same action as its menu or toolbar counterpart.
  var commands = [
    ['Notebook library', 'Notebook', 'returnGallery', 'library', 'gallery covers folders home'],
    ['Page thumbnails', 'Notebook', 'showPages', 'pages', 'sidebar bookmarks outline'],
    ['Read only', 'Notebook', 'readingMode', 'read', 'reading lock unlock view'],
    ['Customise toolbar', 'Settings', 'arrangeDock', 'sliders', 'arrange reorder add remove tools more dock'],
    ['Sticky note', 'Writing', 'studioSticky', 'sticky', 'post it memo'],
    ['Laser', 'Writing', 'studioLaser', 'laser', 'pointer fading presentation'],

    ['Plot a graph', 'Maths', 'openGraph', 'graph', 'plot curve tangent axes derivative'],
    ['Insert an equation', 'Maths', 'insertEquation', 'equation', 'formula latex typeset'],
    ['Maths actions', 'Maths', 'openMathActions', 'calculator', 'calculate simplify factor solve differentiate integrate'],
    ['Insert a table', 'Insert', 'insertTable', 'table', 'cells rows columns'],
    ['Pen', 'Writing', 'pen', 'pen', 'ink handwrite draw'],
    ['Highlighter', 'Writing', 'highlighter', 'highlight', 'marker colour'],
    ['Text box', 'Writing', 'text', 'text', 'type keyboard text'],
    ['Stroke eraser', 'Writing', 'stroke-eraser', 'erase', 'erase remove ink'],
    ['Select objects', 'Writing', 'select', 'select', 'select move lasso'],
    ['Pan and scroll', 'Writing', 'scroll', 'hand', 'pan canvas'],
    ['Zoomed writing strip', 'Writing', 'studyWriting', 'pen', 'enlarged handwriting'],
    ['New notebook', 'Notebook', 'newNote', 'page', 'new blank page notebook'],
    ['New infinite canvas', 'Notebook', 'newCanvas', 'canvas', 'whiteboard'],
    ['Second notebook', 'Notebook', 'openDoubleNote', 'split', 'double two notebooks side by side split'],
    ['Pages and bookmarks', 'Notebook', 'pagePosition', 'bookmark', 'jump page navigation'],
    ['Import a PDF', 'Notebook', 'importPdf', 'page', 'document scan'],
    ['Workspace settings', 'Workspace', 'topSettings', 'settings', 'preferences theme dock snap'],
    ['Feature guide', 'Workspace', 'openGuide', 'info', 'help version changelog keyboard'],
    ['Plot measurements', 'Study tools', '[data-study="data"]', 'graph', 'scatter regression data'],
    ['Check an algebra step', 'Study tools', 'algebraTool', 'equation', 'algebra verify'],
    ['Physics diagrams and graphs', 'Study tools', '[data-study="physics"]', 'graph', 'motion force kinematics'],
    ['Chemistry tools', 'Study tools', '[data-study="chemistry"]', 'flask', 'balance moles'],
    ['Reveal working', 'Study tools', 'studyReview', 'study', 'practice revision']
  ];

  function bind(options) {
    var dialog = document.getElementById('actionFinder'), input = document.getElementById('actionQuery');
    var results = document.getElementById('actionResults'), hint = document.getElementById('actionStatus');
    function render() {
      var terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      var items = commands.filter(function (item) {
        return options.available(item) && terms.every(function (term) { return item.join(' ').toLowerCase().includes(term); });
      });
      var fragment = document.createDocumentFragment();
      items.forEach(function (item) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'finder-row';
        var title = document.createElement('span'), group = document.createElement('small');
        title.textContent = item[0]; group.textContent = item[1];
        button.append(options.icon(item[3]), title, group);
        button.addEventListener('click', function () { dialog.close(); options.run(item[2]); });
        fragment.appendChild(button);
      });
      results.replaceChildren(fragment);
      results.scrollTop = 0;
      hint.textContent = items.length ? items.length + (items.length === 1 ? ' action' : ' actions') : 'No matching actions. Try “graph”, “pen” or “page”.';
    }
    function open() {
      if (dialog.open || document.querySelector('dialog[open]')) return;
      options.beforeOpen();
      input.value = '';
      render();
      dialog.showModal();
      input.focus();
    }
    document.getElementById('findAction').addEventListener('click', open);
    input.addEventListener('input', render);
    dialog.addEventListener('keydown', function (event) {
      if (event.isComposing) return;
      var buttons = Array.from(results.children), index = buttons.indexOf(document.activeElement);
      if (event.key === 'Enter' && document.activeElement === input) {
        event.preventDefault();
        buttons[0]?.click();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (event.key === 'ArrowUp' && index <= 0) input.focus();
        else buttons[Math.min(buttons.length - 1, Math.max(0, index + (event.key === 'ArrowDown' ? 1 : -1)))]?.focus();
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.isComposing || event.altKey || event.repeat) return;
      if (options.keyboard() && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
        event.preventDefault(); open();
      } else if (event.key === 'F8' && !document.querySelector('dialog[open]')) {
        event.preventDefault(); options.fold();
      }
    });
  }

  window.MathpadWorkspace = { favourites: favourites, bind: bind };
})();
