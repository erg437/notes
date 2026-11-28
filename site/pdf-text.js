(function () {
  'use strict';

  // Positions use the same paper units and viewport transform as the raster.
  function words(content, viewport, left, top, context) {
    var result = [], previousLine;
    for (var item of content.items) {
      if (typeof item.str !== 'string') continue;
      var matches = Array.from(item.str.matchAll(/\S+/gu));
      if (matches.length && item.width > 0) {
        var [a, b, c, d, x, y] = window.pdfjsLib.Util.transform(viewport.transform, item.transform);
        var font = content.styles[item.fontName] || {};
        var height = Math.hypot(c, d), angle = Math.atan2(b, a);
        if (font.vertical) angle += Math.PI / 2;
        var width = (font.vertical ? item.height : item.width) * viewport.scale;
        if (!(height > 0 && width > 0)) continue;
        var ascent = (font.ascent || (font.descent ? 1 + font.descent : .82)) * height;
        var cos = Math.cos(angle), sin = Math.sin(angle);
        var originX = left + x + ascent * sin, originY = top + y - ascent * cos;
        var line = originY * cos - originX * sin;
        if (result.length && previousLine !== undefined && Math.abs(line - previousLine) > height * .55) result.at(-1).breakAfter = true;
        previousLine = line;
        context.font = '32px ' + (font.fontFamily || 'sans-serif');
        var total = context.measureText(item.str).width || item.str.length;
        for (var match of matches) {
          var word = match[0];
          var offset = width * context.measureText(item.str.slice(0, match.index)).width / total;
          var w = width * context.measureText(word).width / total;
          if (item.dir === 'rtl') offset = width - offset - w;
          if (w > 0) result.push({ text: word, x: originX + offset * cos, y: originY + offset * sin, w: w, h: height, angle: angle });
        }
      }
      if (item.hasEOL && result.length) result.at(-1).breakAfter = true;
    }
    return result;
  }

  var workerPromise;
  function loadOcrWorker() {
    if (!workerPromise) {
      var assetRoot = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/';
      workerPromise = new Promise(function (resolve, reject) {
        if (window.Tesseract) { resolve(); return; }
        var script = document.createElement('script');
        script.src = assetRoot + 'tesseract.min.js';
        script.onload = resolve;
        script.onerror = function () {
          script.remove();
          reject(new Error('Could not load PDF text recognition.'));
        };
        document.head.appendChild(script);
      }).then(function () {
        return window.Tesseract.createWorker('eng', 1, {
          workerPath: assetRoot + 'worker.min.js',
          corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',
          langPath: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int'
        });
      }).catch(function (error) {
        workerPromise = null;
        throw error;
      });
    }
    return workerPromise;
  }

  async function scan(dataUrl) {
    var worker = await loadOcrWorker();
    var { data } = await worker.recognize(dataUrl, {}, { blocks: true });
    var result = [];
    for (var block of data.blocks || []) {
      for (var paragraph of block.paragraphs || []) {
        for (var line of paragraph.lines || []) {
          var start = result.length;
          for (var word of line.words || []) {
            var { x0, y0, x1, y1 } = word.bbox;
            var text = word.text.trim();
            if (text && word.confidence >= 45 && x1 > x0 && y1 > y0) {
              result.push({ text: text, x: x0, y: y0, w: x1 - x0, h: y1 - y0, angle: 0 });
            }
          }
          if (result.length > start) result.at(-1).breakAfter = true;
        }
      }
    }
    return result;
  }

  function wordDistance(word, x, y) {
    var dx = x - word.x, dy = y - word.y;
    var cos = Math.cos(word.angle), sin = Math.sin(word.angle);
    var along = dx * cos + dy * sin, down = dy * cos - dx * sin;
    return Math.hypot(Math.max(0, -along, along - word.w), Math.max(0, -down, down - word.h));
  }

  function wordOutline(word) {
    var cos = Math.cos(word.angle), sin = Math.sin(word.angle);
    return [[0, 0], [word.w, 0], [word.w, word.h], [0, word.h]].map(function ([u, v]) {
      return { x: word.x + u * cos - v * sin, y: word.y + u * sin + v * cos };
    });
  }

function readPdfSelection(words) {
  const runs = [];
  let run;
  const toBaseline = w => w.y * Math.cos(w.angle || 0) - w.x * Math.sin(w.angle || 0) + w.h * .8;
  const inline = w => w.x * Math.cos(w.angle || 0) + w.y * Math.sin(w.angle || 0);
  for (const w of words) {
    if (!w || !w.text.trim()) continue;
    const clean = w.text.replace(/[ﬀﬁﬂﬃﬄ]/g, s => s.normalize('NFKC')).replace(/\u00ad/g, '').trim();
    const small = run && w.h < .82 * run.height;
    const previous = run?.words.at(-1);
    const nearPrevious = previous && Math.abs(inline(w) - (inline(previous.w) + previous.w.w)) < run.height * .4;
    const raised = small && nearPrevious && /^[-+]?\d+$/.test(clean) && toBaseline(w) < run.baseline - run.height * .17 &&
      toBaseline(w) > run.baseline - run.height * .8 && Math.abs((w.angle || 0) - (run.angle || 0)) < .1;
    if (raised && previous && /[A-Za-z0-9)]$/.test(previous.text)) {
      previous.text += '^(' + clean + ')';
      previous.w = Object.assign({}, previous.w, { w: inline(w) + w.w - inline(previous.w) });
      run.afterBreak = w.breakAfter;
      continue;
    }
    if (!run || run.afterBreak || Math.abs(toBaseline(w) - run.baseline) > .48 * Math.max(w.h,run.height) ||
        Math.abs((w.angle || 0) - run.angle) > .2) {
      run = { baseline: toBaseline(w), x: inline(w), height: w.h, angle: w.angle || 0, words: [], afterBreak: false };
      runs.push(run);
    }
    run.words.push({text: clean, w});
    run.afterBreak = w.breakAfter;
  }
  let result = '';
  for (let i=0; i<runs.length; i++) {
    const row = runs[i], prev = runs[i-1];
    const line = row.words.map(w => w.text).join(' ').replace(/\s+([,.;:!?)])/g, '$1').replace(/([(])\s+/g, '$1');
    if (!prev) { result=line; continue; }
    const height = Math.max(row.height,prev.height);
    const isListItem = /^(?:[•◦▪]|\(?\d{1,3}[.)]|\([a-z]\))\s/.test(line);
    const paragraph = row.baseline - prev.baseline > height * 1.8 || row.baseline < prev.baseline - height * .6 ||
      Math.abs(row.x - prev.x) > height * 1.5 || Math.abs(row.height - prev.height) > height * .22 ||
      Math.abs(row.angle-prev.angle)>.2;
    if (isListItem || paragraph) result += (isListItem ? '\n' : '\n\n') + line;
    else if (/[a-z]{2}-$/i.test(result) && /^[a-z]/.test(line)) result = result.slice(0,-1)+line;
    else result += ' '+line;
  }
  return result;
}

  window.MathpadPdf = { reflow:readPdfSelection, words: words, scan: scan, wordDistance: wordDistance, wordOutline: wordOutline };
})();
