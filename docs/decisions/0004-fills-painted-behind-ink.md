# 0004: Colour fills are painted behind the ink

**Status:** accepted (5.4.3, 5.5)

## Decision
A colour drop flood-fills the empty area at the drop point on an offscreen mask, grows the region one pixel into the soft anti-aliased edge of the outline (never into strongly inked pixels), and paints it with `destination-over`, behind the ink already on the layer.

## Alternatives considered
- **Paint the fill above the ink** (the original approach). Left a pale halo; growing it then covered thin outlines.
- **Move fills to the lowest ink order.** Rejected: earlier pixel-eraser strokes would then cut holes in new fills.

## Consequences
- No gap between fill and outline for ballpoint, pencil or thin pens; the outline always stays on top.
- Erasers drawn after a fill still erase it, as before.
