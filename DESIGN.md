# _notes design system

The Library is the reference: a warm, quiet, editorial look. Paper colours, hairline borders, 8px corners, regular weights, a serif for titles and an italic `_notes` wordmark. The notebook, menus, dialogs and settings follow it so the app feels like one thing.

Tokens live at the top of `site/ui.css`; palettes in `site/themes.css` and `site/palette.js`. Components use token names, never raw values.

## Principles
- **The page is the hero.** Only the paper has real depth (`--paper-lift`). Everything around it stays flat and quiet.
- **No glow.** Shadows are always dark, including on dark palettes. Nothing is tinted with the ink colour, and nothing glows.
- **One of everything.** One accent colour, one serif for titles, one sans for the interface, one radius scale, one shadow scale, one motion curve.
- **Calm by default.** Advanced and experimental options sit in groups and in Labs, out of the way.
- **Accessible by default.** Text contrast at least 4.5:1, a visible focus ring, 40px controls (44px on touch), keyboard paths for everything you can drag, motion off when the system asks.

## Colour
Every palette sets the same roles. Values for the two reference palettes:

| Role | Token | Paper (light) | Midnight (dark) | Used for |
|---|---|---|---|---|
| Text | `--ink` | #2c251f | #f2f3f4 | body text, icons in use |
| Secondary text | `--muted` | #574a40 | #bcc5d0 | labels, meta, idle icons |
| Tertiary text | `--quiet` | #6c6156 | #a1adbc | hints, counts |
| Surface | `--panel` | #fffcf6 | #131923 | menus, dialogs, toolbar, cards |
| Chrome | `--chrome` | #fbf8f2 | #0d1118 | header and Library ground |
| Desk | `--board` | #d5c9b7 | #07090d | the area around the page |
| Paper | `--paper` | #fffdf6 | #151b24 | the page |
| Hairline | `--line` | #d9cec1 | #394352 | borders and dividers (1px) |
| Accent | `--iris` | #93402c | #f4c591 | selected state, current page, links |
| Accent wash | `--iris-soft` | #fae6da | #382e26 | selected backgrounds |
| Primary action | `--primary` / `--primary-ink` | #a34832 / #fff | #edc492 / #211b16 | the one main button in a view |
| Focus | `--focus-ring` | #9a432f | #f7cb98 | focus rings |
| Hover | `--hover` | #eee4d8 | #293546 | hover backgrounds |
| Danger | `--danger` | #993b42 | #ffb2b7 | delete actions |

Black (a third reference palette, true black for OLED): `--background`/`--chrome`/`--board`/`--paper` #000, `--panel` #0b0b0b, `--ink` #f5f5f5 (18:1), `--muted` #c4c4c4 (11:1), `--quiet` #a6a6a6 (8:1), `--line` #303030, accent as Midnight.

Measured contrast (text on `--panel`): ink 14.7 / 15.9, muted 8.3 / 10.1, quiet 5.9 / 7.7, primary-ink on primary 6.0 / 10.5 (Paper / Midnight). Every palette, including a custom one, keeps text at 4.5:1 or above; the custom palette editor adjusts colours that would fall below it.

## Typography
| Family | Token | Used for |
|---|---|---|
| Notebook Display (serif) | `--font-title` | screen titles, dialog titles, Library headings, text-box headings in the default font |
| Notebook Sans | `--note-ui` | interface, labels, body |
| Notebook Mono | | LaTeX source |

Sizes: `--fs-xs` 12px (meta), `--fs-sm` 14px (interface), `--fs-md` 16px (body and inputs). Titles use the serif at 20–28px in dialogs and up to 64px for the Library heading. Weights: regular (400) for nearly everything; bold only for the primary button and the current item. The interface font ships regular and bold only, so 550 and above renders bold: do not use in-between weights.

## Space, size and shape
- Space: `--sp-1` 4, `--sp-2` 8, `--sp-3` 12, `--sp-4` 16, `--sp-5` 24, `--sp-6` 32.
- Controls: `--ctl-sm` 32, `--ctl-md` 40, `--ctl-lg` 44. On touch screens sm becomes 40 and md 44.
- Icons: `--icon-md` 17 (in menus and small buttons), `--icon-lg` 20 (toolbar and header). One stroke weight.
- Radius: `--r-sm` 6 (chips, small buttons), `--r-md` 8 (buttons, fields, menu items), `--r-lg` 10 (menus, panels), `--r-xl` 14 (dialogs). A nested shape's radius is its parent's minus the padding between them.
- Depth: `--elev-1` hairline only (resting cards, thumbnails); `--elev-2` floating (toolbar, menus, tool options); `--elev-3` overlay (dialogs, a page being dragged). `--paper-lift` for the page only.

## Components
- **Buttons.** Primary: filled `--primary`, one per view. Secondary: `--panel` with a hairline. Quiet: no border until hover. Icon buttons are round in the header and square (`--r-md`) elsewhere. States: hover uses `--hover`, focus shows a 2px `--focus-ring`, disabled is 40% opacity, pressed scales to 0.96.
- **Fields.** `--panel`, 1px `--line`, `--r-md`, 40px. Focus: border and a 1px ring in `--focus-ring`. Search fields show focus on the whole field.
- **Header.** The `_notes` wordmark (italic serif) goes back to the Library. A hairline under the header. Read, Find an action, Settings and More are bordered round buttons.
- **Toolbar.** One floating bar on `--panel` with `--elev-2`. Icons only, 44px cells, evenly spaced 4px apart (Writing, Insert and View groups are named for screen readers and marked by a hairline that fits in the gap); the selected tool is a tinted, outlined tile; names under icons are an option. Undo and Redo are pinned at the end; tools that do not fit go into More. Automatic placement: left in landscape, bottom in portrait. Full spec: `docs/handoff/toolbar.md`.
- **Tool options.** The same surface as the toolbar. Above a bottom bar (or below a top bar) they are a horizontal strip; beside a side bar they are a slim vertical strip level with the active tool (icon-only switches, a two-column colour grid, vertical sliders with the value beneath, close button at the top). Tapping the tool again closes them.
- **Menus.** `--panel`, `--r-lg`, `--elev-2`, 40px rows with an icon and a label. Groups are separated by a hairline. Destructive items come last.
- **Dialogs.** `--r-xl`, `--elev-3`, serif title, hairline under the heading, actions at the bottom right with the action named on the button. The backdrop is the palette's veil with a 4px blur, never a white wash.
- **Pages panel.** Thumbnails on `--elev-1` with the current page in `--iris-soft` and a 3px accent edge. A bookmark button and a drag grip sit in the thumbnail's corners. A 2px accent line shows where a dragged page will land.
- **Reading pill.** A small floating pill at the bottom of the page: "Reading" with an eye icon, and a primary Edit button.
- **Toasts.** One line, `--panel`, `--elev-2`, bottom centre. Say what happened and what to do next.
- **Maths dialogs.** Regular-weight labels, flat panels with hairlines (no gradients), keypad keys on `--panel` with operators in the accent colour, a segmented control for the five maths actions, and a live preview of what you type.

## Motion
- One curve, `--ease-out`; `--dur-1` 120ms for press and hover, `--dur-2` 180ms for things that appear. Animate transform and opacity only.
- Reduced motion (the system setting, or Settings → Display → Motion off) is one block at the end of `ui.css`. Durations become 0.01ms so code that waits for transitions still runs. Page turns, the toolbar and toasts lose their animation entirely.

## Imagery and icons
- Icons: Phosphor Light (MIT) in the inline sprite in `index.html` (`#i-*`), rebuilt by `tools/icon-sprite.py`; the three-dot and grip icons use the regular weight so they stay visible. No emoji as icons.
- Notebook covers: the four illustrated covers in `site/covers/`, a solid colour, or an uploaded image (cropped to 3:4).

## Avoid
Glows and tinted shadows; gradients on text or buttons; glassmorphism; more than one accent; heavy weights for emphasis; centred walls of identical cards; white overlays behind dialogs.

## Files
- `ui.css`: tokens and shared components (header, menus, panels, dialogs, fields, Pages panel, Reading pill, reduced motion).
- `toolbar.css` and `toolbar.js`: the toolbar.
- `legacy.css`: the original stylesheets in a low-priority cascade layer (decision 0002). Move rules into `ui.css` over time.
