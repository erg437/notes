(function () {
  'use strict';
  var base = new URL('./recognition/', document.currentScript.src);
  var mathModel, mathWorker, textWorker, sequence = 0;
  var mathQueue = Promise.resolve(), textQueue = Promise.resolve();

  function createWorker(file) {
    return new Worker(new URL(file, base), { type: 'module' });
  }

  function workerResult(worker, data, transfer, onProgress, timeout) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { finish(new Error('Recognition timed out.')); }, timeout);
      function finish(error, result) {
        clearTimeout(timer);
        worker.removeEventListener('message', receive);
        worker.removeEventListener('error', fail);
        if (error) reject(error);
        else resolve(result);
      }
      function fail(event) { finish(new Error(event?.message || 'The recognition worker could not load.')); }
      function receive(event) {
        var reply = event.data;
        if (reply.id !== data.id) return;
        if (reply.progress !== undefined) { if (onProgress) onProgress(reply.progress); return; }
        finish(reply.error ? new Error(reply.error) : null, reply);
      }
      worker.addEventListener('message', receive);
      worker.addEventListener('error', fail);
      try { worker.postMessage(data, transfer); }
      catch (error) { finish(error); }
    });
  }

  function prepareMath() {
    if (!mathModel) {
      mathWorker = createWorker('math-worker.mjs');
      var init = workerResult(mathWorker, {
        type: 'init', encoderUrl: new URL('encoder_int8.onnx', base).href,
        decoderUrl: new URL('decoder_int8.onnx', base).href, executionProvider: 'wasm'
      }, [], null, 45000);
      var vocab = fetch(new URL('vocab.json', base), { signal: AbortSignal.timeout(20000) }).then(function (response) {
        if (!response.ok) throw new Error('The maths vocabulary is unavailable.');
        return response.json();
      });
      mathModel = Promise.all([vocab, init]).then(function (result) { return result[0]; }).catch(function (error) {
        mathWorker.terminate();
        mathModel = null;
        throw error;
      });
    }
    return mathModel;
  }

  function findInk(pixels, width, height, top, bottom) {
    var left = width, right = -1, first = height, last = -1;
    for (var y = top; y <= bottom; y += 1) {
      for (var x = 0; x < width; x += 1) {
        if (pixels[(y * width + x) * 4] >= 210) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        first = Math.min(first, y); last = Math.max(last, y);
      }
    }
    return right >= 0 ? { left: left, right: right, top: first, bottom: last } : null;
  }

  function mathPixels(image, alternate) {
    var context = image.getContext('2d', { willReadFrequently: true });
    var source = context.getImageData(0, 0, image.width, image.height).data;
    var bounds = findInk(source, image.width, image.height, 0, image.height - 1);
    if (!bounds) throw new Error('No visible handwriting in this selection.');
    var widthIn = bounds.right - bounds.left + 1, heightIn = bounds.bottom - bounds.top + 1;
    var padding = 6, height = 256, maxWidth = 1024;
    var heightTarget = widthIn < heightIn * 1.6 ? (alternate ? 146 : 116) : (alternate ? 152 : 126);
    var scale = Math.min(heightTarget / heightIn, (maxWidth - padding * 2) / widthIn);
    var contentW = Math.max(1, Math.round(widthIn * scale)), contentH = Math.max(1, Math.round(heightIn * scale));
    var raster = document.createElement('canvas');
    raster.width = Math.min(maxWidth, contentW + padding * 2);
    raster.height = contentH + padding * 2;
    var rasterContext = raster.getContext('2d', { willReadFrequently: true });
    rasterContext.fillStyle = '#fff';
    rasterContext.fillRect(0, 0, raster.width, raster.height);
    rasterContext.drawImage(image, bounds.left, bounds.top, widthIn, heightIn, padding, padding, contentW, contentH);
    var pixels = rasterContext.getImageData(0, 0, raster.width, raster.height).data;
    var width = Math.max(128, Math.ceil(raster.width / 64) * 64);
    var tensor = new Float32Array(height * width), mask = new Uint8Array(height * width).fill(1);
    for (var y = 0; y < raster.height; y += 1) {
      for (var x = 0; x < raster.width; x += 1) {
        var shade = 1 - pixels[(y * raster.width + x) * 4] / 255;
        tensor[y * width + x] = alternate ? Math.min(1, shade * 1.22) : shade;
        mask[y * width + x] = 0;
      }
    }
    return { tensor: tensor, mask: mask, width: width, height: height, maskWidth: width, maskHeight: height };
  }

  function latexFor(tokens, vocab) {
    var skip = new Set(Object.values(vocab.special_tokens));
    var terms = tokens.filter(function (id) { return !skip.has(id); })
      .map(function (id) { return vocab.idx2word[id] || ''; });
    var depth = 0;
    terms = terms.filter(function (term) {
      if (term === '{') depth += 1;
      if (term === '}' && depth-- <= 0) { depth = 0; return false; }
      return Boolean(term);
    });
    return terms.map(function (term) {
      return /^\\[a-z]+$/i.test(term) ? term + ' ' : term;
    }).join('').trim() + '}'.repeat(depth);
  }

  async function recogniseMath(image, alternate) {
    var pixels = mathPixels(image, alternate);
    var job = mathQueue.then(function () { return runMath(pixels, alternate); });
    mathQueue = job.catch(function () {});
    return job;
  }

  async function runMath(pixels, alternate) {
    var vocab = await prepareMath();
    try {
      var result = await workerResult(mathWorker, Object.assign({
        type: 'recognize', id: ++sequence, vocabSize: vocab.vocab_size,
        sos: vocab.special_tokens.sos, eos: vocab.special_tokens.eos, pad: vocab.special_tokens.pad,
        beamWidth: alternate ? 7 : 5, maxSteps: 72, mode: 'expression'
      }, pixels), [pixels.tensor.buffer, pixels.mask.buffer], null, 55000);
      return Array.from(new Set(result.candidates.map(function (candidate) {
        return latexFor(candidate.ids, vocab);
      }).filter(Boolean)));
    } catch (error) {
      mathWorker.terminate();
      mathModel = null;
      throw error;
    }
  }

  function writingLines(image, alternate) {
    var context = image.getContext('2d', { willReadFrequently: true });
    var width = image.width, height = image.height;
    var rgba = context.getImageData(0, 0, width, height).data;
    var runs = [];
    for (var row = 0; row < height; row += 1) {
      var count = 0;
      for (var x = 0; x < width; x += 1) {
        if (rgba[(row * width + x) * 4] < 202) count += 1;
      }
      if (!count) continue;
      var last = runs.at(-1);
      if (last && row - last.end <= 2) {
        last.end = row;
        last.mass += count;
      } else runs.push({ start: row, end: row, mass: count });
    }
    if (!runs.length) return [];
    var heights = runs.map(function (run) { return run.end - run.start + 1; }).filter(function (size) { return size >= 6; });
    heights.sort(function (a,b) { return a-b; });
    var usualHeight = heights[Math.floor(heights.length / 2)] || 18;
    var gap = Math.max(5, Math.min(20, usualHeight * .22));
    var bands = [];
    runs.forEach(function (run, i) {
      var last = bands.at(-1);
      if (last && run.start - last.end <= gap) {
        last.end = run.end;
        last.mass += run.mass;
        return;
      }
      var next = runs[i + 1];
      // Keep dots and accents with the closest body of writing.
      if (run.end - run.start + 1 < usualHeight * .30) {
        var above = last ? run.start - last.end : Infinity;
        var below = next ? next.start - run.end : Infinity;
        if (Math.min(above, below) < Math.max(9, usualHeight * .45)) {
          if (above <= below) { last.end = run.end; last.mass += run.mass; }
          else { next.start = run.start; next.mass += run.mass; }
          return;
        }
      }
      bands.push({ start: run.start, end: run.end, mass: run.mass });
    });
    if (bands.length > 8) throw new Error('Select up to eight lines of handwriting.');
    return bands.map(function (band) {
      var bounds = findInk(rgba, width, height, band.start, band.end);
      var sourceW = bounds.right - bounds.left + 1, sourceH = bounds.bottom - bounds.top + 1;
      var pad = Math.max(6, Math.round(sourceH * (alternate ? .20 : .12)));
      // Keep narrow selections from being stretched across the entire input image.
      var w = Math.max(sourceW + pad * 2, Math.round(sourceH * (alternate ? 1.65 : 1.3))), h = sourceH + pad * 2;
      var inset = Math.round((w - sourceW) / 2);
      var source = context.getImageData(bounds.left, bounds.top, sourceW, sourceH).data;
      var data = new Uint8Array(w * h * 3).fill(255);
      for (var y = 0; y < sourceH; y += 1) {
        for (var x = 0; x < sourceW; x += 1) {
          var shade = source[(y * sourceW + x) * 4];
          if (alternate) shade = Math.max(0, Math.min(255, (shade - 18) * 1.18));
          var i = ((y + pad) * w + x + inset) * 3;
          data[i] = data[i + 1] = data[i + 2] = shade;
        }
      }
      var isolatedGlyph = sourceW <= sourceH * 1.15;
      if (isolatedGlyph) {
        var blanks = 0;
        for (var x = 0; x < sourceW; x += 1) {
          var occupied = false;
          for (var y = 0; y < sourceH && !occupied; y += 1) occupied = source[(y * sourceW + x) * 4] < 210;
          blanks = occupied ? 0 : blanks + 1;
          if (blanks > Math.max(2, sourceH * .095)) { isolatedGlyph = false; break; }
        }
      }
      return { data: data, width: w, height: h, isolatedGlyph: isolatedGlyph };
    });
  }

  function wordPieces(line) {
    var runs = [], gap = Math.max(3, line.height * .125);
    for (var x = 0; x < line.width; x += 1) {
      var count = 0;
      for (var y = 0; y < line.height; y += 1) {
        if (line.data[(y * line.width + x) * 3] < 195) count += 1;
      }
      if (!count) continue;
      var last = runs.at(-1);
      if (last && x - last.end <= gap) last.end = x;
      else runs.push({ start: x, end: x });
    }
    return runs;
  }

  function cropPiece(line, piece) {
    var image = document.createElement('canvas');
    image.width = piece.end - piece.start + 13;
    image.height = line.height;
    var ctx = image.getContext('2d', { willReadFrequently: true });
    var pixels = ctx.createImageData(image.width, image.height);
    pixels.data.fill(255);
    for (var y = 0; y < line.height; y += 1) {
      for (var x = piece.start; x <= piece.end; x += 1) {
        var shade = line.data[(y * line.width + x) * 3], at = (y * image.width + x - piece.start + 6) * 4;
        pixels.data[at] = pixels.data[at + 1] = pixels.data[at + 2] = shade;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return image;
  }

  async function recoverDigits(lines, result) {
    var first = result.lines?.map(function (options) { return options[0] || ''; }) || [];
    if (!first.length) return [];
    var corrected = first.slice(), attempts = 0;
    var units = /^(?:dollars?|cents?|hours?|minutes?|seconds?|units?|metres?|marks?|days?|years?|kg|cm|mm|m|km|%)[.,;:]?$/i;
    for (var [row, line] of lines.entries()) {
      var words = first[row].split(/\s+/).filter(Boolean);
      var pieces = wordPieces(line);
      if (!words.length || pieces.length > 20 || attempts >= 2) continue;
      var choice;
      if (pieces.length === words.length) {
        var suspect = words.findIndex(function (word, index) {
          return /^[IlOoQqbBSsZz|][IlOoQqbBSsZz|0-9]{0,3}$/.test(word) && units.test(words[index + 1] || '');
        });
        if (suspect !== -1) choice = { index: suspect, piece: pieces[suspect], replace: true };
      } else if (pieces.length === words.length + 1) {
        var possible = pieces.map(function (piece, index) {
          var width = (piece.end - piece.start + 1) / line.height;
          if (width < .19 || width > 2.2) return null;
          var score = pieces.reduce(function (sum, other, j) {
            if (j === index) return sum;
            var match = words[j < index ? j : j - 1];
            var nominal = match.replace(/[.,:;!?]/g, '').length * .36;
            return sum + Math.abs((other.end - other.start + 1) / line.height - nominal);
          }, 0);
          if (units.test(words[index] || '')) score -= .22;
          return { index: index, score: score, piece: piece };
        }).filter(Boolean).sort(function (a, b) { return a.score - b.score; });
        if (possible.length && (!possible[1] || possible[1].score - possible[0].score >= .14)) choice = possible[0];
      }
      if (!choice) continue;
      attempts += 1;
      try {
        var candidates = await recogniseMath(cropPiece(line, choice.piece), false);
        var digit = candidates[0];
        if (!/^\d{1,6}(?:\.\d+)?$/.test(digit || '')) continue;
        if (!choice.replace && ['1', '0'].includes(digit) && !units.test(words[choice.index] || '') &&
            !result.lines[row].some(function (text) { return new RegExp('\\b' + digit + '\\b').test(text); })) continue;
        words.splice(choice.index, choice.replace ? 1 : 0, digit);
        corrected[row] = words.join(' ');
      } catch (error) {
        // Keep the original reading when the number crop is unclear.
      }
    }
    var reading = corrected.join('\n');
    return reading === first.join('\n') ? [] : [reading];
  }

  async function recogniseText(image, onProgress, alternate) {
    var lines = writingLines(image, alternate);
    if (!lines.length) return [];
    if (!alternate && lines.length === 1 && lines[0].isolatedGlyph) {
      try {
        var symbols = await recogniseMath(image, false);
        if (/^[A-Za-z0-9]$/.test(symbols[0])) return symbols.filter(function (symbol) { return /^[A-Za-z0-9]$/.test(symbol); });
      } catch (error) {
        // When an isolated mark is unclear, use the English reader.
      }
    }
    var pieces = lines.map(function (line) {
      return { data: line.data.slice(), width: line.width, height: line.height };
    });
    var job = textQueue.then(function () { return runText(pieces, onProgress, alternate); });
    textQueue = job.catch(function () {});
    var result = await job;
    var restored = await recoverDigits(lines, result);
    return Array.from(new Set(restored.concat(result.candidates || [])));
  }

  async function runText(lines, onProgress, alternate) {
    if (!textWorker) textWorker = createWorker('text-worker.mjs?v=14');
    try {
      return await workerResult(textWorker, { id: ++sequence, lines: lines, alternate: alternate },
        lines.map(function (line) { return line.data.buffer; }), onProgress, 120000);
    } catch (error) {
      textWorker.terminate();
      textWorker = null;
      throw error;
    }
  }

  window.MathpadHandwriting = { recogniseMath: recogniseMath, recogniseText: recogniseText };
})();
