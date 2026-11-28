# Handoff spec: the toolbar (5.10)

Code: `site/toolbar.js`, `site/toolbar.css`, placement in `site/editor.js` (`applyToolbarPlacement`, `placeSideDock`). Decisions: 0001 (edited in place), 0011 (placement and icons).

## Overview
The one floating bar of tools in a notebook. Its job is to stay out of the way of the page: icons only, evenly spaced, at the edge that leaves the most of the page visible. The main device is a 14" touch-screen laptop with a pen, used as a laptop (landscape) and as a tablet (both orientations), so every control works with a pen, a finger, a mouse and a keyboard.

## Layout
| Setting (Settings → Toolbar → Toolbar position) | Landscape (width > height, at least 900px wide) | Portrait or narrower |
|---|---|---|
| Automatic (default) | Left edge, centred vertically | Bottom edge, centred |
| Top / Bottom / Left / Right | That edge | That edge |

- Horizontal bars are centred with `left: 0; right: 0; width: fit-content; margin-inline: auto` (not `left: 50%` + translate, which caps the bar at half the screen).
- Distance from the edge: `--dock-edge` (bottom/top); `clamp(8px, 1.55vw, 26px)` for left/right.
- Order: Select, Pen, Eraser, Scroll · Text, Shapes, Maths · Laser · Undo, Redo (pinned) · Customise. The middle dots are 10px gaps (6px under 560px), not lines.
- Tools that do not fit move into More; Undo, Redo and Customise never move.
- Rotating the laptop re-applies Automatic placement on the next resize.

## Design tokens used
| Token | Value | Usage |
|---|---|---|
| `--panel` | palette surface | bar background |
| `--elev-2` | hairline + soft shadow | bar and tool options |
| `--nt-size` | 44px (52px with names) | tool cell width and height |
| `--nt-pad` | 6px | bar padding |
| `--nt-radius` | 8px (`--r-md`) | tool cell corners; bar is radius + padding |
| `--icon-lg` | 20px | tool icons (Phosphor Light) |
| `--muted` / `--ink` | palette | idle icon / hovered icon |
| `--iris-soft` / `--iris` | palette | selected tile / selected icon |
| `--hover` | palette | hover tile |
| `--focus-ring` | palette | 2px focus outline, 1px offset |

## Components
| Component | Variant | Notes |
|---|---|---|
| Tool cell | idle, hover, selected, disabled, focused, pressed | Icon centred. No caret: picking a tool (or holding it) opens its options. |
| Tool name | off (default), on | Settings → Toolbar → Show tool names under icons. On: every tool shows its name in 10px text under the icon, the cell grows to 52px. |
| Spacing | horizontal, vertical | Every control 4px from the next (since 5.14). The group spacers (`role="separator"`) stay in the markup but are hidden outside customising; groups are named for screen readers. |
| Tool options | beside the bar (left/right), above it (bottom), below it (top) | Beside a side bar: 8px from the bar, level with the active tool, kept 8px inside the workspace. |
| Customise button | — | Sliders icon at the end; opens edit mode. |

## States and interactions
| Element | State | Behaviour |
|---|---|---|
| Tool | tap / click | Picks the tool; tools with options open them (Settings can turn this off). Tapping the active tool again closes its options. |
| Tool | hold 480ms | Opens its options without changing tool. |
| Tool | hover (mouse) | `--hover` tile, icon `--ink`. |
| Tool | pressed | Scales to 0.94. |
| Tool | disabled (Undo with nothing to undo) | 38% opacity. |
| Bar | Hide toolbar (menu or F8) | Hidden; F8 or the menu item brings it back. |
| Bar | reading | Hidden; the Reading pill shows instead. |
| Bar | dragging a colour | Hidden and ignores pointers so the drop reaches the page. |
| Customise | edit mode | Tools wiggle, × badges remove, the tray below offers more tools, drag to reorder (mouse, pen and finger), Done or Escape finishes. |

## Responsive behaviour
| Width | Changes |
|---|---|
| ≥ 900 landscape | Automatic → left edge, options open beside the active tool. |
| Portrait / < 900 | Automatic → bottom edge, options above the bar. |
| ≤ 560 | Group gaps 6px; Customise wraps tools into rows using the full width. |

## Edge cases
- More tools than fit: the overflow goes into More, in order. Nothing is clipped.
- Very short landscape screens: the header slims to 52px, and the side bar may scroll within `max-height: calc(100% - 16px)`.
- Long tool names with names on: clipped at the cell edge (`text-overflow: clip`); names are short by design (Select, Pen, Eraser, Scroll, Text, Shapes, Maths, Laser).

## Animation / motion
| Element | Trigger | Animation | Duration | Easing |
|---|---|---|---|---|
| Tool tile | hover, select | background and colour | 150ms | ease |
| Tool | press | scale to 0.94 | 120ms | ease-out |
| Customise | edit mode | gentle wiggle | 520ms alternate | ease-in-out |
All motion stops with reduced motion (system setting or Settings → Display → Motion).

## Accessibility notes
- `role="toolbar"` labelled Toolbar, with groups `role="group"` named Writing tools, Insert tools and View tools.
- One Tab stop (roving tabindex). Arrow keys move between tools (Up/Down when the bar is vertical), Home and End jump to the ends.
- Customise: Shift+Arrow moves the focused tool, Delete removes it; changes are announced in a polite live region.
- Every tool button has an accessible name even with names hidden.
- Touch targets: 44px cells (52px with names).
