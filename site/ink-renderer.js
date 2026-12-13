/* Compose ink into page tiles, print views, thumbnails and the writing strip. */
(function () {
  'use strict';
  const { paintInkPath, applyStrokePattern, strokePaintWidth, boxesIntersect,
    shapeFromDrag, shapePaths, strokeBounds } = window.MathpadStrokeGeometry;

  function create({ state, layers, pageHeight, pageRadius, currentNote, isInfinite, visiblePageIndices,
    canvasTiles, viewForPage, inkPageAt, objectBounds, inkForPaper, afterDraw }) {
    const { canvas, markerCanvas, inkPreview, markerPreview } = layers;

    function clipPage(context, top, width) {
      context.beginPath();
      if (context.roundRect) context.roundRect(0, top, width, pageHeight, pageRadius);
      else context.rect(0, top, width, pageHeight);
      context.clip();
    }

    function drawStroke(ctx, stroke, darkPaper) {
      if (!stroke.points || !stroke.points.length) return;
      var erase = stroke.mode === 'erase', highlight = stroke.mode === 'highlight';
      var faded = state.strokeErasePreview && state.penEraseHits.includes(stroke.id);
      ctx.save();
      ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
      ctx.lineCap = erase && stroke.brush === 'square' ? 'square' : highlight && stroke.flat ? 'butt' : 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = strokePaintWidth(stroke);
      var colour = highlight ? stroke.color || state.highlightColor : inkForPaper(stroke.color || state.color, darkPaper);
      ctx.strokeStyle = erase ? '#000' : faded ? (darkPaper ? '#c2b9cb' : '#9da6b7') : colour;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.globalAlpha = erase ? 1 : highlight ? (stroke.opacity ?? .38) : ({
        fine: .96, pencil: .66, marker: .78, dashed: .95, dotted: .95
      }[stroke.style] || 1);
      if (faded && !erase) ctx.globalAlpha *= .43;
      applyStrokePattern(ctx, stroke.style);
      if (highlight && !state.highlightOverlap) {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'destination-out';
        paintInkPath(ctx, stroke.points, stroke.smooth);
        ctx.restore();
      }
      paintInkPath(ctx, stroke.points, stroke.smooth);
      ctx.restore();
    }

    var inkScene = {};
    var inkBoundsCache = new WeakMap();
    var inkFrame = 0, paintedInkPages = [];
    function queueInkFrame() {
      if (!inkFrame) inkFrame = requestAnimationFrame(drawAll);
    }

    // Only the editor that appended a single stroke can take this path.
    // Undo, reordering, pasted objects and edits still use the full scene builder.
    function appended(note, previous, stroke) {
      if (inkScene.strokes !== previous || inkScene.objects !== note.objects ||
          inkScene.height !== note.pageHeight || !(stroke.inkOrder > (inkScene.items.at(-1)?.inkOrder ?? -1))) return;
      const bounds = cachedInkBounds(stroke);
      if (!bounds) return;
      const first = inkPageAt(bounds.y, note.pageHeight);
      const last = inkPageAt(bounds.y + bounds.h, note.pageHeight);
      for (let i = first; i <= last; i++) {
        // New page arrays invalidate just the affected tiles, preserving other render keys.
        inkScene.pages[i] = inkScene.pages[i].concat(stroke);
        if (stroke.mode === 'highlight') inkScene.markerPages[i] = true;
      }
      inkScene.canvasMarkers ||= stroke.mode === 'highlight';
      inkScene.strokes = note.strokes;
      inkScene.items = inkScene.items.concat(stroke);
    }

    function pageItems(note, index) {
      if (inkScene.strokes !== note.strokes || inkScene.objects !== note.objects ||
          inkScene.height !== note.pageHeight) return null;
      return inkScene.pages[index] || [];
    }

    function drawAll() {
      if (inkFrame) cancelAnimationFrame(inkFrame);
      inkFrame = 0;
      var note = currentNote();
      if (!note) return;
      var infinite = isInfinite();
      var shapes = inkScene.objects === note.objects ? inkScene.shapes :
        note.objects.filter(function (object) { return object.type === 'shape'; });
      var shapesChanged = shapes !== inkScene.shapes && (!inkScene.shapes || shapes.length !== inkScene.shapes.length ||
        shapes.some(function (shape, i) { return shape !== inkScene.shapes[i]; }));
      if (inkScene.strokes !== note.strokes || shapesChanged || inkScene.height !== note.pageHeight) {
        var pages = Array.from({ length: note.pageHeight / pageHeight }, function () { return []; });
        var items = note.strokes.concat(shapes);
        items.sort(function (a, b) { return a.inkOrder - b.inkOrder; });
        items.forEach(function (item) {
          var bounds = cachedInkBounds(item);
          if (!bounds) return;
          var first = inkPageAt(bounds.y, note.pageHeight);
          var last = inkPageAt(bounds.y + bounds.h, note.pageHeight);
          for (var index = first; index <= last; index += 1) pages[index].push(item);
        });
        pages = pages.map(function (items, index) {
          var previous = inkScene.pages?.[index];
          return previous && previous.length === items.length && items.every(function (item, i) { return item === previous[i]; }) ? previous : items;
        });
        var hasMarker = function (page) { return page.some(function (item) { return item.mode === 'highlight'; }); };
        inkScene = { strokes: note.strokes, shapes: shapes, height: note.pageHeight, pages: pages, items: items,
          markerPages: pages.map(hasMarker), canvasMarkers: hasMarker(items) };
      }
      inkScene.objects = note.objects;
      var active = state.heldShape || state.heldHighlight || state.activeStroke || (state.shapePreview && shapeFromDrag(state.shapePreview));
      var activeBounds = active && inkBounds(active);
      var indices = infinite ? [0] : visiblePageIndices();
      paintedInkPages = indices;
      var erasing = active?.mode === 'erase';
      var highlight = active?.mode === 'highlight';

      function tileView(index) { return viewForPage(index, infinite); }

      function drawLayer(layer, channel, live) {
        var layerIndices = indices.filter(function (index) {
          if (live) return boxesIntersect(activeBounds, tileView(index));
          // Printing: an imported PDF page with nothing written on it needs no ink canvas at all (the PDF layer is the page), which
          // halves the canvas memory, and large canvases are what a browser quietly leaves blank (5.23).
          if (channel === 'ink') return !(state.printing && !infinite && note.pdfPages?.[index] && !(inkScene.pages[index] || []).length);
          return infinite ? inkScene.canvasMarkers || highlight : inkScene.markerPages[index] || highlight && boxesIntersect(activeBounds, tileView(index));
        });
        canvasTiles(layer, layerIndices).forEach(function (tile, position) {
          var index = layerIndices[position], view = tileView(index);
          var items = live ? null : infinite ? inkScene.items : inkScene.pages[index];
          var darkPaper = (state.paperDark ?? state.darkMode) && !state.printing && (infinite || !note.pdfPages?.[index]);
          var directHighlight = highlight && !state.highlightOverlap && channel === 'marker';
          var preview = live || (erasing || directHighlight) && boxesIntersect(activeBounds, view) ? active : null;
          var key = [items, view.x, view.y, view.w, view.h, tile.width, tile.height, darkPaper, state.highlightOverlap];
          if (!preview && !state.strokeErasePreview && tile.renderKey?.every(function (part, i) { return part === key[i]; })) return;
          tile.renderKey = preview || state.strokeErasePreview ? null : key;
          drawInkRegion(tile, view, items || [], preview, darkPaper, !infinite, channel);
        });
      }

      drawLayer(markerCanvas, 'marker', false);
      drawLayer(canvas, 'ink', false);
      if (highlight && state.highlightOverlap) drawLayer(markerPreview, 'marker', true);
      else if (markerPreview.childElementCount) markerPreview.replaceChildren();
      if (active && !highlight && !erasing) drawLayer(inkPreview, 'ink', true);
      else if (inkPreview.childElementCount) inkPreview.replaceChildren();
      afterDraw(inkScene.items || []);
    }

    var inkComposite;
    function drawInkRegion(tile, view, items, active, darkPaper, roundPage, channel) {
      if (channel) {
        drawInkChannel(tile, view, items, active, darkPaper, roundPage, channel);
        return;
      }
      if (!items.some(function (item) { return item.mode === 'highlight'; }) && active?.mode !== 'highlight') {
        drawInkChannel(tile, view, items, active, darkPaper, roundPage, 'ink');
        return;
      }
      drawInkChannel(tile, view, items, active, darkPaper, roundPage, 'marker');
      inkComposite = inkComposite || document.createElement('canvas');
      if (inkComposite.width !== tile.width) inkComposite.width = tile.width;
      if (inkComposite.height !== tile.height) inkComposite.height = tile.height;
      drawInkChannel(inkComposite, view, items, active, darkPaper, roundPage, 'ink');
      tile.getContext('2d').drawImage(inkComposite, 0, 0);
    }

    function drawInkChannel(tile, view, items, active, darkPaper, roundPage, channel) {
      var ctx = tile.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, tile.width, tile.height);
      if (!view.w || !view.h) return;
      ctx.save();
      ctx.scale(tile.width / view.w, tile.height / view.h);
      ctx.translate(-view.x, -view.y);
      if (roundPage) clipPage(ctx, view.y,view.w);
      function onChannel(item) {
        return item.mode === 'erase' || (item.mode === 'highlight') === (channel === 'marker');
      }
      items.forEach(function (item) {
        if (!onChannel(item)) return;
        if (boxesIntersect(cachedInkBounds(item), view)) paintInkItem(ctx, item, darkPaper);
      });
      if (active && onChannel(active)) paintInkItem(ctx, active, darkPaper);
      ctx.restore();
    }

    function inkBounds(item) {
      return item.type === 'shape' ? objectBounds(item) : strokeBounds(item);
    }

    function cachedInkBounds(item) {
      if (!inkBoundsCache.has(item)) inkBoundsCache.set(item, inkBounds(item));
      return inkBoundsCache.get(item);
    }

    function paintInkItem(ctx, item, darkPaper) {
      if (item.type === 'shape') drawShape(ctx, item, darkPaper);
      else drawStroke(ctx, item, darkPaper);
    }

    var shapeRaster;
    function drawShape(ctx, shape, darkPaper) {
      var greyed = state.strokeErasePreview && state.penEraseHits.includes(shape.id);
      if (!shape.cuts || !shape.cuts.length) {
        paintShape(ctx, shape, greyed, darkPaper);
        return;
      }
      // Mask one shape at a time so a cut moves with its outline.
      var box = objectBounds(shape);
      var scale = Math.min(1, 2048 / Math.max(box.w, box.h));
      shapeRaster = shapeRaster || document.createElement('canvas');
      shapeRaster.width = Math.ceil(box.w * scale);
      shapeRaster.height = Math.ceil(box.h * scale);
      var raster = shapeRaster.getContext('2d');
      raster.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
      paintShape(raster, shape, greyed, darkPaper);
      raster.globalCompositeOperation = 'destination-out';
      raster.lineCap = raster.lineJoin = 'round';
      raster.fillStyle = raster.strokeStyle = '#000';
      shape.cuts.forEach(function (cut) {
        raster.save();
        raster.translate(shape.x + (shape.flipX ? shape.w : 0), shape.y + (shape.flipY ? shape.h : 0));
        raster.scale((shape.flipX ? -1 : 1) * shape.w / cut.w, (shape.flipY ? -1 : 1) * shape.h / cut.h);
        raster.lineWidth = cut.width;
        raster.lineCap = cut.brush === 'square' ? 'square' : 'round';
        paintInkPath(raster, cut.points);
        raster.restore();
      });
      ctx.drawImage(shapeRaster, box.x, box.y, shapeRaster.width / scale, shapeRaster.height / scale);
    }

    var fillBlooms=new WeakMap();
    function clipFillBloom(context, shape) {
      var fx=fillBlooms.get(shape);if(!fx)return;
      var progress=Math.min(1,(performance.now()-fx.start)/390);
      context.beginPath();context.arc(fx.x,fx.y,Math.max(.01,fx.radius*(1-(1-progress)**2)),0,2*Math.PI);context.clip();
    }
    function animateFill(shape,point) {
      if(!state.interfaceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      var fx={x:point.x,y:point.y,radius:Math.hypot(shape.w,shape.h)+4,start:performance.now()};
      fillBlooms.set(shape,fx);
      function animate(t){
        if(t-fx.start>=390)fillBlooms.delete(shape);
        canvas.querySelectorAll('[data-tile]').forEach(function(tile){tile.renderKey=null;});
        queueInkFrame();
        if(fillBlooms.has(shape))requestAnimationFrame(animate);
      }
      requestAnimationFrame(animate);
    }
    function paintShape(context, shape, greyed, darkPaper) {
      context.save();
      context.globalCompositeOperation = 'source-over';
      context.strokeStyle = greyed ? (darkPaper ? '#b1a8b7' : '#9da6b7') : inkForPaper(shape.color || state.color, darkPaper);
      context.globalAlpha = greyed ? (darkPaper ? .46 : .34) : 1;
      context.lineWidth = shape.lineWidth || 4;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      applyStrokePattern(context, shape.style);
      context.beginPath();
      shapePaths(shape).forEach(function (path) {
        context.moveTo(path[0].x, path[0].y);
        for (var i = 1; i < path.length; i += 1) context.lineTo(path[i].x, path[i].y);
        if (path[0] === path[path.length - 1] || ['ellipse', 'circle'].includes(shape.shape)) context.closePath();
      });
      if (shape.fill) {
        context.fillStyle=shape.fill;
        if(shape.shape==='region') {
          clipFillBloom(context,shape);
          // Paint behind any ink already on this layer so the outline always stays on top of the fill.
          context.globalCompositeOperation='destination-over';
          context.translate(shape.x+(shape.flipX?shape.w:0),shape.y+(shape.flipY?shape.h:0));
          context.scale((shape.flipX?-1:1)*shape.w/Math.max(1,shape.regionW),(shape.flipY?-1:1)*shape.h/Math.max(1,shape.regionH));
          context.beginPath();
          // 8.8 fills carry a smooth outline; older ones are painted from their pixel boxes.
          if(shape.outline?.length){shape.outline.forEach(function(loop){context.moveTo(loop[0],loop[1]);for(var k=2;k<loop.length;k+=2)context.lineTo(loop[k],loop[k+1]);context.closePath();});context.fill('evenodd');}
          else{(shape.boxes||[]).forEach(function(rect){context.rect(rect[0],rect[1],rect[2],rect[3]);});context.fill();}
          context.restore();return;
        }
        if(fillBlooms.has(shape)){
          var outline=new Path2D();shapePaths(shape).forEach(function(path){outline.moveTo(path[0].x,path[0].y);path.slice(1).forEach(function(p){outline.lineTo(p.x,p.y);});outline.closePath();});
          context.save();clipFillBloom(context,shape);context.fill(outline);context.restore();
          context.stroke(outline);context.restore();return;
        }
        context.fill();
      }
      context.stroke();
      var label = shape.label;
      if (!label && shape.shape === 'angle') {
        var [first, vertex, second] = shapePaths(shape)[0];
        var a = Math.atan2(first.y - vertex.y, first.x - vertex.x);
        var b = Math.atan2(second.y - vertex.y, second.x - vertex.x);
        label = Math.round(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI) + '°';
      }
      if (label) {
        context.font = '600 15px system-ui';
        context.fillStyle = context.strokeStyle;
        context.textAlign = 'center';
        context.fillText(label, shape.x + shape.w / 2, shape.y - 6);
      }
      context.restore();
    }

    return {
      drawAll, queueInkFrame, drawInkRegion, inkBounds, cachedInkBounds, animateFill,
      appended, pageItems,
      get pending() { return Boolean(inkFrame); },
      get paintedPages() { return paintedInkPages; }
    };
  }

  window.NotesInkRenderer = { create };
})();
