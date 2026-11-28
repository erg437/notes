/* The maths engine (math.js, about 650 KB) loads the first time it is needed: in idle time once a notebook is open,
   or straight away when a maths dialog opens or a graph is drawn. Browsing the Library never loads it. */
(function () {
  'use strict';
  var loading = null;
  function load() {
    if (window.math) return Promise.resolve(window.math);
    if (!loading) loading = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = new URL('vendor/math.js', document.baseURI).href;
      script.onload = function () { resolve(window.math); document.dispatchEvent(new CustomEvent('mathengine')); };
      script.onerror = function () { loading = null; reject(new Error('The maths engine could not load.')); };
      document.head.appendChild(script);
    });
    return loading;
  }
  function soon() {
    if (window.math || loading) return;
    (window.requestIdleCallback || function (callback) { setTimeout(callback, 300); })(function () { load().catch(function () {}); });
  }
  window.MathpadEngine = { load: load, soon: soon, ready: function () { return !!window.math; } };
})();
