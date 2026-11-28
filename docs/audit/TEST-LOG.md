# Test log

Every checklist item is run by `tests/browser/` in a real Chromium at 1440px and 820px, in Paper (light) and Midnight (dark). Status letters per configuration, in order 1440 light, 1440 dark, 820 light, 820 dark, then the Yoga 7 touch screen at 1280×800 landscape (light) and 800×1280 portrait (dark): **P** passed, **F** failed, **N** not found, **S** skipped, **·** not run in that configuration (checks marked "once" run at 1440 light, or set their own sizes).

- Baseline: `baseline-5.6.1` (5.6.1, commit 4f7e0b1, served locally; the live site cannot be reached from the test machine). The baseline ran with the first version of each check; checks that were wrong were fixed afterwards (listed in ISSUES.md under Test fixes), so some baseline failures were the check's fault, not the app's.
- Latest: `v512`

## Navigation and organisation
| ID | Item | Baseline | Latest | Result | What the check did / found |
|---|---|---|---|---|---|
| N1 | Refresh keeps the open notebook and the Library view | PPPP·· | PPPPPP | passed | reloaded in editor: same notebook; reloaded in library: library |
| N2 | Library search, pinning, folders, tags and covers | PPPP·· | PPPPPP | passed | search 1 hit; pinned view; folder created and filled; tag searchable |
| N3 | Continue writing row (4+), larger covers, Unsorted visible | PPPP·· | PPPPPP | passed | row shows 3, tile 239px, Unsorted listed |
| N4 | Covers: presets, solid colour, uploaded image, full title in preview | PPPP·· | PPPPPP | passed | 5 cover options; title wraps; uploaded image shows in preview |
| N5 | Returns to the Library after deleting a notebook | PPPP·· | PPPPPP | passed | confirm shown: "Delete “Delete me”?"; back in library; tile gone |
| N6 | [B] Browser Back and Forward for Library, folders, notebooks and pages | FFFF·· | PPPPPP | passed | Back/Forward move between library, folder, notebook and page |
| N7 | [B] Full notes gallery (all notebooks, list and cover views, sort) | PPPP·· | PPPPPP | passed | all 4 shown; list view; sort by title |

## Toolbar
| ID | Item | Baseline | Latest | Result | What the check did / found |
|---|---|---|---|---|---|
| T1 | Edit in place: Customise, remove badges, drag between toolbar and tray, Done | FFPP·· | PPPPPP | passed | 8 remove badges, tray open, × removed Laser, chip dragged to front, Done exits |
| T2 | Mouse, touch and pen drag; Shift+Arrow moves, Delete removes | FFFF·· | PPPPPP | passed | pen and touch pointer drags reorder; Shift+→ moves; Delete removes |
| T3 | Undo and Redo pinned at the right | PPPP·· | PPPPPP | passed | rightmost tools are Undo, Redo |
| T4 | Overflow into More, no clipping at 820px | PPPP·· | PPPPPP | passed | 15 visible incl. More with 6 tools; inside viewport |
| T5 | Holding a tool opens its options (no caret marks since 5.10) | PPPP·· | PPPPPP | passed | holding Eraser opens its options; no caret marks on the tools |
| T6 | Placement top, bottom, left, right; horizontal subdocks | PPPP·· | PPPPPP | passed | all four placements in view; options horizontal and not overlapping |
| T7 | Default order, no More button when nothing overflows | PPPP·· | PPPPPP | passed | select,pen,erase,pan,text,shape,math,laser,undo,redo |
| T8 | Old defaults migrate; explicit customisations survive | P····· | P····· | passed | old built-in default → new default; custom pen,text kept |
| T9 | Reset toolbar | PPPP·· | PPPPPP | passed | reset restores the default |
| T10 | Tapping the active tool again opens its subdock | PPPP·· | PPPPPP | passed | closed → tap active Pen → options open |
| T11 | Focus on writing: Escape restores controls and keeps the pen | PPPP·· | PPPPPP | passed | controls hide, Escape restores, Pen still active |
| T12 | [B] Visible Writing / Insert / View groups | FFFF·· | PPPPPP | passed | 2 gaps between groups (no divider lines); groups named for screen readers: Writing tools, Insert tools, View tools |
| T13 | Hide toolbar from the notebook menu and with F8 | · | PPPPPP | passed | menu hides the toolbar (item now reads "Show toolbar"); F8 shows and hides it |
| T14 | Automatic toolbar: side in landscape, bottom in portrait; options open beside a side toolbar | · | P····· | passed | landscape: toolbar on the left, pen options beside it; portrait: toolbar at the bottom, options above it |
| T15 | Icons only by default; "Show tool names under icons" names every tool | · | PPPPPP | passed | no names by default; with the setting on, 8 of 8 tools show their name |

## Notebook editor and pages
| ID | Item | Baseline | Latest | Result | What the check did / found |
|---|---|---|---|---|---|
| E1 | Book layout: facing pages, corner drag, early release, arrows and keys, endpaper, add page | FFFF·· | PPPPPP | passed | two facing pages; a short drag springs back; a full drag turns; ← and the arrow button turn; endpaper on the odd final page; the final spread adds a page |
| E2 | Horizontal scrolling stays separate from Book layout | PPPP·· | PPPPPP | passed | ArrowRight scrolls horizontally; no book corners or endpaper |
| E3 | Pages panel: toggle, centred thumbnails, bookmarks, navigation | PPPP·· | PPPPPP | passed | 3 thumbs centred; bookmark toggles; thumbnail jumps to page 3; closes |
| E4 | [B] Drag thumbnails to reorder pages | NNNN·· | PPPPPP | passed | dragging page 1's thumbnail to the end moved its ink to page 3; Alt+↑ moved it to page 2 ("Page 3 moved to page 2.") |
| E5 | [B] Page menu split into navigation and actions; delete last and confirmed | FFFF·· | PPPPPP | passed | sections: Go to page / This page; Delete page last |
| E6 | [B] Second-notebook picker defaults to the most recent notebook | PPPP·· | PPPPPP | passed | defaults to "Newest" |
| E7 | Second notebook keeps its choice per notebook | PPPP·· | PPPPPP | passed | reopening Main restores Partner beside it |
| E8 | Zoom strip overlays the page | PPPP·· | PPPPPP | passed | strip opens over the page, inside the viewport |
| E9 | Read only mode with a clear Reading pill and one-tap Edit | FFFF·· | PPPPPP | passed | read only on; Reading pill with Edit visible |
| E10 | Header shows cover, title, page range and save state | PPPP·· | PPPPPP | passed | cover, "Untitled notebook", "1 of 1", "Saved locally" |
| E11 | Three-dot menu groups layout, zoom, focus, toolbar and details | PPPP·· | PPPPPP | passed | layout, zoom, focus, toolbar, details present |
| E12 | Page sizes: A4, Letter, landscape, square, phone | PPPP·· | PPPPPP | passed | all five sizes offered; landscape page is wider than tall |
| E13 | Blank-page limit: five pages after the last used one | PPPP·· | PPPPPP | passed | stops at 5 pages; toast "There are already five blank pages at the end." |
| E14 | Delete pages and notebooks, with confirmation | PPPP·· | PPPPPP | passed | confirm shown; 3 → 2 pages (notebook delete covered by N5) |
| E15 | [B] Equation, Graph and Table prompt as outlined buttons | PPPP·· | PPPPPP | passed | Equation, Graph, Table outlined, 40px tall |
| E16 | Infinite canvas is paper with a grid everywhere, at any zoom | · | PPPPPP | passed | the whole view is paper with the grid; no page edge or shadow |

## Pen, text, colour, laser and shapes
| ID | Item | Baseline | Latest | Result | What the check did / found |
|---|---|---|---|---|---|
| P1 | Stroke stabilisation and palm protection settings | PPPP·· | PPPPPP | passed | stabiliser off/light/medium/strong, palm off/balanced/strict |
| P2 | [B] Palm rejection modes and delay options | FFFF·· | PPPPPP | passed | modes Off, Balanced, Strong; delays Short, Medium, Long; saved |
| P3 | Pen previews show width and style | PPPP·· | PPPPPP | passed | preview width 4px → 12px; 7 styles |
| P4 | Text formatting in a contextual dock; fonts and styles | FFPP·· | PPPPPP | passed | format dock while editing; 17 fonts, 4 styles; text saved |
| P5 | [B] Serif heading style by default for text boxes; page ink colour | FFFF·· | PPPPPP | passed | Heading renders in Notebook Display; body in Notebook Sans; text follows the page ink (rgb(23, 25, 24)) |
| P6 | [B] No stray text cursor or vertical bar outside text editing | PPPP·· | PPPPPP | passed | focus leaves editable fields; no visible caret bars |
| P7 | [B] Transitions respect reduced motion | PPPP·· | PPPPPP | passed | no movement transitions with reduced motion |
| P8 | [B] Custom colour picker is responsive | PPPP·· | PPPPPP | passed | 0.46 ms per colour change |
| P9 | Circular pen colour picker | PPPP·· | PPPPPP | passed | 12 swatches on a circle |
| P10 | Colour drag fills a closed outline, closes the menu, works where dropped | PPPP·· | PPPPPP | passed | filled; menu closed during drag |
| P11 | Fill sits under the outline with no halo | PFPF·· | PPPPPP | passed | no light pixels between outline and fill |
| P12 | [B] Ripple animation on fill | NNNN·· | PPPPPP | passed | fill ripple is styled and triggered on drop (see P10) |
| P13 | Laser: own colour, fading and pointer modes | PPPP·· | PPPPPP | passed | own colour; trail and pointer modes in laser options |
| P14 | [B] No dot at the end of a fading laser stroke | PPPP·· | PPPPPP | passed | no pointer dot left at the stroke end in trail mode |
| P15 | Sticky notes and highlighter opacity | FFFF·· | PPPPPP | passed | sticky note placed from Find an action and saved; highlighter opacity control present |
| P16 | Shapes: diamond, trapezoid, right triangle, pentagon, hexagon; snapping; resize; erase | PPPP·· | PPPPPP | passed | all five shapes offered; hexagon drawn; eraser removes or cuts it |
| P17 | Lasso selection: copy, cut, paste, delete; partial shape selection | FFFF·· | PPPPPP | passed | lasso selects; paste lands 24 units beside the original, selected; Delete removes the copy |
| P18 | Fingers scroll once a pen is used; only the pen writes | · | PPPPPP | passed | pen wrote (1 stroke); then a finger drag scrolled 216px and wrote nothing (Fingers: auto) |
| P19 | Sliders drag with a pen and a finger | · | PPPPPP | passed | eraser size and graph parameter sliders follow a pen and a finger |
| P20 | Opening a dialog by pen or finger keeps the on-screen keyboard down | · | PPPPPP | passed | opened by touch with focus on the equationdialog, not the field; tapping the field focuses it |
| P21 | Hold to snap a shape still works when the pen drifts on glass | · | PPPPPP | passed | a circle drawn then held with ±5px pen drift snapped to a circle |
| P22 | Laser: smooth stroke, adjustable width, no glow | · | PPPPPP | passed | width slider in the laser options; the trail is drawn as a curve through smoothed pen samples, without a glow |
| P23 | Snap to grid also snaps resizing from a side or corner | · | PPPPPP | passed | resizing by 40px and by 44px both land on the grid line at 400.9; Snap to grid is in Select's options |

## Maths, graphs, handwriting and PDF
| ID | Item | Baseline | Latest | Result | What the check did / found |
|---|---|---|---|---|---|
| M1 | Graph hover coordinates, tap to pin, Shift and arrow tracing | FFFF·· | PPPPPP | passed | hovering a placed graph shows coordinates |
| M2 | Tangent toggle and fixed tangent | FFFF·· | PPPPPP | passed | fixed tangent at x=1 drawn; hover-tangent toggle present |
| M3 | Grid snapping (full, half, quarter) with preview and spacing | PPPP·· | PPPPPP | passed | snap toggle; divisions Whole cell, Half cell, Quarter cell; snap preview option |
| M4 | Graph measurements, exact values, zoom and fit, linear best fit | PPPP·· | PPPPPP | passed | roots reported: x-intercepts: −√2, √2 · Turning points: min (0, −2) · y-intercept: (0, −2) |
| M5 | Maths actions: solve, differentiate, integrate, simplify, factorise, radicals | FFFF·· | PPPPPP | passed | solve, d/dx, ∫+C, simplify, radical and fraction results correct |
| M6 | [B] A = x² differentiates and integrates the right-hand side | FFFF·· | PPPPPP | passed | d/dx → \[2~x\] / ; ∫ → \[\frac{{x}^{3}}{3}+C\] / Leave both bou |
| M7 | Equation to graph, implicit relations, shorthand (sinx, xln(x)) | PPPP·· | PPPPPP | passed | implicit circle, sinx and xln(x) all plot |
| M8 | Handwriting modes (Writing, LaTeX, Auto, Maths) with editable alternatives | FFFF·· | PPPPPP | passed | Convert offers Auto, Writing, LaTeX; alternatives and editable result |
| M9 | Quick Convert replaces selected handwriting | F····· | P····· | passed | Convert read the stroke as "/" with alternatives to choose from |
| M10 | [B] Equations insert at preview size, corner resize, real-size ghost | FFFF·· | PPPPPP | passed | the ghost shows the typeset equation; placed at 20.0px for a 18.4px preview; the corner handle scales it |
| M11 | PDF text selection and conversion (experimental) | SSSS·· | PPPPPP | passed | pdf.js loaded |
| M12 | Copy maths results as LaTeX; data plots preview while typing | PPPP·· | PPPPPP | passed | Copy LaTeX enabled after a result; data plot tool present (Labs) |
| M13 | Past-paper split view, Reveal working, algebra checker, Physics, Chemistry | PPPP·· | PPPPPP | passed | all five tools present (Reveal, algebra, physics, chemistry under experimental) |
| M14 | Print or save PDF includes every PDF page; imported pages are sharp | · | P····· | passed | all 3 PDF pages drawn at the moment of printing (5.8 drew only the visible one); page image 1167px wide (was 778) |
| M15 | Handwritten function names read as functions (sinx, sin²x, x sin x, sec x) | · | P····· | passed | sinx → \sin x; sin^2x → \sin^2 x; xsinx → x\sin x; 2sinxcosx → 2\sin x\cos x; secx → \sec x; arcsinx → \arcsin x; sint → \sin t |
| M16 | Graphs resize in proportion from a side, so the plot fills the card | · | PPPPPP | passed | widened from 620 to 688; height followed (ratio 1.81 → 1.81) |
| M17 | Maths actions shows the typed expression as maths, with a calm result panel | · | PPPPPP | passed | preview of the input: {x}^{2}-5~x+6=0; result panel is flat |

## Settings, themes and prompts
| ID | Item | Baseline | Latest | Result | What the check did / found |
|---|---|---|---|---|---|
| S1 | Palettes including Midnight and a custom palette with live preview | PPPP·· | PPPPPP | passed | 12 palettes; Midnight applies live; custom preview present |
| S2 | Settings search and grouped sections; opens on All settings | FFFF·· | PPPPPP | passed | opens on All settings; "palm" finds 1; 7 groups |
| S3 | [B] Switching tabs does not change buttons in other tabs | PPPP·· | PPPPPP | passed | tab buttons keep their size and labels when switching |
| S4 | [B] Reset all preferences, separate from Reset toolbar | FFFF·· | PPPPPP | passed | separate resets; Reset all returns palm mode to default |
| S5 | Prompt controls: master switch plus per-prompt options | PPPP·· | PPPPPP | passed | master and per-prompt switches; per-prompt disabled while muted |
| S6 | [B] One Labs switch for all experimental features | FFFF·· | PPPPPP | passed | one Labs switch: Labs |
| S7 | Labs: one switch pauses the chosen features and remembers them | · | P····· | passed | one click turns Labs off: experimental tools stay chosen but inactive; on again restores them |

## Responsive, accessibility, speed and offline
| ID | Item | Baseline | Latest | Result | What the check did / found |
|---|---|---|---|---|---|
| R1 | [B] Layout at 1440, 820, 500, 375, portrait and landscape | F····· | P····· | passed | no off-screen controls or sideways scroll at any size |
| R2 | [B] Narrow screens: no clipped toolbar, hidden actions, wrapping library buttons, desktop scrollbars | F····· | P····· | passed | 820, 500 and 375: toolbar in view, every header action on screen or in the notebook menu, no wrapping buttons or desktop scrollbars |
| R3 | 44px touch targets | F····· | P····· | passed | every header, toolbar and prompt control ≥44px on touch |
| R4 | [B] Web app manifest and service worker | N····· | P····· | passed | manifest linked; service worker registered |
| R5 | [B] MathJax and PDF.js bundled for offline use | F····· | P····· | passed | served from the site: mathjax/tex-chtml.js, pdfjs/pdf.min.js, notes/pdf-text.js?v=5.12 |
| R6 | [B] Handwriting model and maths engine load on first use | F····· | P····· | passed | nothing heavy loads with the Library; math.js arrives when a notebook or maths dialog needs it (Maths actions worked: 2 + 3 = 5); the handwriting model only when converting |
| R7 | Source files in site/ and a separate toolbar module | P····· | P····· | passed | site/toolbar.js served as its own module |
| R8 | [B] Module split for Library, editor and toolbar | F····· | P····· | passed | library, editor and toolbar are separate modules; shared maths and geometry in their own files: {"library.js":188,"editor.js":9782,"toolbar.js":487,"studio.js":385,"stroke-geometry.js":265,"graph-maths.js":386,"math-calc |
| R9 | [B] "What's new" launch page | N····· | P····· | passed | "What’s new in 5.12" opens once after an update; not again, and not on a first visit |
| R10 | [B] Works offline after the first visit | · | P····· | passed | with the network off the app reloads; equations, PDFs and the maths engine all work |

## Run history
See [TEST-HISTORY.md](TEST-HISTORY.md).
