/* The pressed tool in the toolbar shows its filled icon, the others their light one, so the active tool reads at a glance
   without relying on colour alone. The filled symbols (i-<name>-fill) are in the sprite in index.html. */
(function () {
  var FILLED = new Set(['select', 'pen', 'erase', 'hand', 'text', 'shapes', 'equation', 'laser']);
  function sync(button) {
    var use = button.querySelector('use');
    if (!use) return;
    var href = use.getAttribute('href') || '', base = href.replace(/-fill$/, '');
    if (!FILLED.has(base.slice(3))) return;
    var active = button.getAttribute('aria-pressed') === 'true' || button.getAttribute('aria-expanded') === 'true';
    var next = active ? base + '-fill' : base;
    if (next !== href) use.setAttribute('href', next);
  }
  function syncAll(root) { root.querySelectorAll('.nt-tool, .tool-button').forEach(sync); }
  function start() {
    var layer = document.getElementById('floatingTools');
    if (!layer) return;
    syncAll(layer);
    new MutationObserver(function (changes) {
      changes.forEach(function (change) {
        if (change.type === 'attributes' && change.target.matches?.('.nt-tool, .tool-button')) sync(change.target);
        else if (change.type === 'childList') syncAll(layer);
      });
    }).observe(layer, { attributes: true, attributeFilter: ['aria-pressed', 'aria-expanded'], subtree: true, childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
