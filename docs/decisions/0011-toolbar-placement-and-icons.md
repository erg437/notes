# 0011 Toolbar placement, names and icons for a laptop used both ways

Date: 28 Nov 2026 · Status: accepted

## Context
On the owner's Yoga 7 in landscape (1280×800 at 150%), a bottom toolbar plus its options took about 110px of an already short screen, while 250px of desk sat empty on each side of the page. The owner also found the small carets on tools unnecessary, the | dividers out of place, the always-visible "Pen" label noisy, and the icons plainer than the Library's serif type.

## Decision
- **Toolbar position** gains *Automatic* (new default): left edge in landscape (at least 900px wide), bottom in portrait. It is stored as `toolbarPlacement`; an older stored position counts as a choice only if it was top, left or right (bottom was the old default). Tool options open beside a side toolbar, level with the active tool.
- **No carets**: picking a tool opens its options; holding works as before.
- **Groups by space**: 10px gaps replace the divider lines; the groups keep their names for screen readers.
- **Icons only**: the selected tool is a tinted tile. *Show tool names under icons* names every tool (new key `toolNames`, off).
- **Icons**: Phosphor Light (MIT), regenerated into the same sprite ids by `tools/icon-sprite.py`, so no markup changed. The three-dot and grip icons use the regular weight to stay visible. The finer strokes and the serif-cut T sit better with the Library's display type than the previous 1.65px line set.
- **Graphs** resize in proportion from every handle: the plot has a fixed shape, so stretching one way left blank bands.

## Consequences
- Anyone on a landscape screen who never chose a position now has the toolbar on the left; Settings → Toolbar → Toolbar position → Bottom restores it.
- The suite pins the bottom position where a check's drag maths assumes a horizontal bar (T2), and checks both orientations (T14).
