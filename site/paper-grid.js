// Paper coordinates are independent of the current zoom and the gap between pages.
(function (root) {
  'use strict';

  function cellSize(paper) {
    if (paper === 'dots') return 22;
    if (paper === 'lined') return 37;
    return 29;
  }

  function divisions(value) {
    return value === 2 || value === 4 ? value : 1;
  }

  function alignAxis(value, origin, step, min, max) {
    var first = Math.ceil((min - origin) / step);
    var last = Math.floor((max - origin) / step);
    if (first > last) return Math.max(min, Math.min(max, value));
    var nearest = Math.round((value - origin) / step);
    return origin + Math.max(first, Math.min(last, nearest)) * step;
  }

  function align(point, paper, pageTop, subdivision, bounds) {
    var cell = cellSize(paper);
    var step = cell / divisions(subdivision);
    // A CSS radial-gradient dot is centred inside its background tile.
    var origin = paper === 'dots' ? cell / 2 : 0;
    var minX = bounds?.minX ?? -Infinity, maxX = bounds?.maxX ?? Infinity;
    var minY = bounds?.minY ?? -Infinity, maxY = bounds?.maxY ?? Infinity;
    return {
      x: paper === 'lined' ? Math.max(minX, Math.min(maxX, point.x)) : alignAxis(point.x, origin, step, minX, maxX),
      y: alignAxis(point.y, pageTop + origin, step, minY, maxY)
    };
  }

  var grid = { cellSize: cellSize, divisions: divisions, align: align };
  if (typeof module === 'object' && module.exports) module.exports = grid;
  else root.MathpadPaperGrid = grid;
})(globalThis);
