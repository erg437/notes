# 0001: The toolbar is edited in place

**Status:** accepted (5.4, November 2026)

## Decision
The toolbar is customised on the toolbar itself. Customise puts it in edit mode: tools wiggle, each has a remove badge, a tray of other tools opens beside it, and tools are dragged with pointer events (mouse, touch and pen). Shift and the arrow keys move the focused tool; Delete removes it. Undo and Redo are pinned at the end and cannot be removed. There is no tool cap: tools that do not fit overflow into More automatically, and More only appears when something overflows.

## Alternatives considered
- **Keep the Arrange Main dock dialog.** Rejected: three menus deep, a two-step move, a grid that did not look like the toolbar, and browser drag-and-drop that fails on touch.
- **A fixed cap of about seven tools.** Rejected by the owner: automatic overflow keeps every tool reachable without a hard limit.
- **HTML5 drag-and-drop.** Rejected: no touch or pen support on iPad.

## Consequences
- Saved layouts keep their shape (`dock` and `more` arrays in `_notes-studio-v5`); tools saved under More now follow the toolbar tools and overflow into More when needed. Nothing is migrated destructively.
- Code lives in `site/toolbar.js` and `site/toolbar.css`; `studio.js` only mounts it.
