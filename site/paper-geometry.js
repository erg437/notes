/* Geometric sheet model. Ink y always uses fixed-height continuous pages. */
(function (root) {
  'use strict';
  const pageHeight = 1100, gap = 28;
  const paperRatios = { legacy: 840/1100, a4: 210/297, letter: 8.5/11, phone: 9/16, square: 1, landscape: 297/210 };

  function logicalWidth(note) {
    return Math.round(pageHeight * (paperRatios[note?.paperSize] || paperRatios.legacy));
  }
  function sheet(mode, count, width, index = 0) {
    count = Math.max(1, Math.floor(count));
    const spread = mode === 'spread';
    const first = spread ? 2 * Math.floor(Math.max(0, Math.min(count - 1, index || 0)) / 2) : 0;
    const columns = mode === 'horizontal' ? count : spread ? 2 : 1;
    const rows = spread ? 1 : Math.ceil(count / columns);
    const gutter = spread ? 2 : gap;
    const dx = width + gutter, dy = pageHeight + gap;
    return { first, columns, rows, count, width, dx, dy, w: columns * dx - gutter, h: rows * dy - gap };
  }
  function origin(board, index) {
    index -= board.first;
    return { x: (index % board.columns) * board.dx, y: Math.floor(index / board.columns) * board.dy };
  }
  function inkToPaper(board, x, y) {
    const page = Math.max(0, Math.min(board.count - 1, Math.floor(y / pageHeight)));
    const at = origin(board, page);
    return { x: at.x + x, y: at.y + y - page * pageHeight };
  }
  function paperToInk(board, x, y, skipGap = true) {
    const col = Math.max(0, Math.min(board.columns - 1, Math.floor(x / board.dx)));
    const row = Math.max(0, Math.min(board.rows - 1, Math.floor(y / board.dy)));
    let page = board.first + row * board.columns + col;
    if (skipGap && page >= board.count) return null;
    page = Math.min(board.count - 1, page);
    const at = origin(board, page);
    const dx = x - at.x, dy = y - at.y;
    if (skipGap && (dx < 0 || dx > board.width || dy < 0 || dy >= pageHeight)) return null;
    return { x: Math.min(board.width, Math.max(0, dx)), y: page * pageHeight + Math.max(0, Math.min(pageHeight - .001, dy)) };
  }
  /* Includes viewport overscan across all rows and columns, up to the final real leaf. */
  function visible(board, x, y, w, h, margin = 0) {
    const firstCol = Math.max(0, Math.floor((x - margin) / board.dx));
    const lastCol = Math.min(board.columns - 1, Math.floor((x + w + margin) / board.dx));
    const firstRow = Math.max(0, Math.floor((y - margin) / board.dy));
    const lastRow = Math.min(board.rows - 1, Math.floor((y + h + margin) / board.dy));
    const result = [];
    for (let row = firstRow; row <= lastRow; row++) for (let col = firstCol; col <= lastCol; col++) {
      const index = board.first + row * board.columns + col;
      if (index < board.count) result.push(index);
    }
    return result;
  }
  const api = { pageHeight, gap, logicalWidth, sheet, origin, inkToPaper, paperToInk, visible };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NotesPaperGeometry = api;
})(globalThis);
