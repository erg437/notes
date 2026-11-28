# 0009 Reordering pages from the Pages panel

Date: 28 Nov 2026 · Status: accepted

## Context
The checklist asks for dragging thumbnails to reorder pages. A page is not an object in the data: page *i* is the band of the notebook between y = i × 1100 and (i + 1) × 1100, and per-page data (PDF page, PDF text, paper, bookmark) is keyed by page number. Storage is out of scope, so the format cannot change.

## Decision
- `movePage(from, to)` in `editor.js` builds the new page order and moves everything that belongs to each page by whole pages: strokes (by the middle of the stroke, as Delete page does), objects (by their top edge), and the PDF page, PDF text and page options (paper, bookmark) keyed by page number. It records an undo step first, so Undo puts the page back.
- In the Pages panel a mouse drags the whole thumbnail. A finger or pen drags the grip in the thumbnail's corner, because the rest of the panel has to keep scrolling by touch. A line shows where the page will land, and the panel scrolls when you drag near its edge.
- Keyboard: Alt+↑ and Alt+↓ on a focused thumbnail move that page. Each move is announced ("Page 3 moved to page 2.") in a live region, and a hint under the thumbnails says how.
- Reordering is off while reading and while the panel shows only bookmarks (the gaps between bookmarked pages would make the drop position ambiguous).

## Consequences
- No change to the stored format: a moved page is the same data at a different height.
- A stroke that crosses a page boundary moves with the page that holds its middle, the same rule Delete page uses.
