# Changelog

All notable changes to _notes. Each entry says what changed and why, grouped under Fixed, Improved, Changed and Removed. The in-app version log (Guide → Version log) has the user-facing summary of each release.

**Version numbers.** A whole number marks a big release (8.0), a second number a smaller one (8.1) and a third a tiny fix (8.1.1). Releases 1.0 to 5.3.6 already followed this. From 5.4 to 5.44.2 the first number never went up; those releases were renumbered 6.0 to 8.2 in 8.3, and `docs/VERSIONS.md` lists every old number beside its new one.

## 9.1 (17 Dec 2026) · a sample notebook and maths shortcuts

### Improved

- The Library offers an editable worked example with handwriting, an equation and an interactive graph. Open a fresh copy at any time from the Guide.
- Select handwriting to open the conversion preview directly in maths mode. Select an equation to plot it or go straight to differentiation.
- Toolbar dividers make the tool groups easier to scan. The selected tool has an outline as well as a tint. On narrow screens, More stays within reach and Import PDF keeps its label.
- Select the save status to open the Account settings for local storage, backups and Drive sync.

## 9.0 (14 Dec 2026) · saved pens, searchable pages and calculus

### Improved

- Four saved pen and highlighter setups with live samples, undo and keyboard shortcuts. A temporary pad in Settings lets you test the pen, button and finger assignments without changing any notebook. Automatic toolbar placement respects the writing hand. Rotation keeps the centre of the infinite canvas in view.
- Maths recognition handles common handwritten operators, exponents and function names. The correction strip changes a single symbol and offers undo. Calculus actions support stepping through successive derivatives, plotting the result and solving for its zeros.
- The graph sign test samples a function and its first two derivatives at the centre and on each side. A movable centre, adjustable gap and editable table link the graph to written work. Unavailable values are shown as dashes.
- Page titles and search across titles, typed material, tables, graphs and PDF text. The library filters PDFs, canvases and bookmarked books and can open a matching page directly.
- The ink renderer reuses per-page drawing order when appending a stroke. PDF decoding is shared, the thumbnail rail frees off-screen buffers, and long documents keep a limited set of page images between print jobs.
- The header and account menu show local and Drive progress separately. Offline edits resume with automatic sync. Remote replacements recheck the open notebook and local fingerprint after downloading.

### Fixed

- Pen contact wins over a second touch. Rotation and lost capture release unfinished gestures. Opening page options mid-jump targets the destination page.
- Printing through the app or keyboard waits for every PDF page. Missing pages stop the job with a message. An unavailable site update leaves the previous offline shell intact.
- Incomplete Drive transfers no longer advance the successful sync timestamp. The app saves a conflict copy before replacing the remote notebook.
- Added unit and browser checks for study tools, gestures, long notebooks, offline reloads and interrupted sync. The suite rejects duplicate IDs, incomplete runs and missing configurations.

## 8.8.2 (13 Dec 2026) · prompts off means off
### Fixed
- **Guidance toasts ignored Disable all prompts.** Before this fix, `showToast` muted only the `tool` and `action` kinds, so every other message always appeared, including the open-area colour-drop hint and the new "Examples hidden" message.
  - New kind `hint`, checked by `promptMuted(kind)`. It is silent under Disable all prompts or when Tool tips is off.
  - 18 guidance messages are now tagged `hint`: the colour-drop hint in `ink-studio.js`, plus messages such as "select some handwriting first", "page already clear", "PDF still loading", "reading selected maths…", the crossed-out strokes note, and the reading-mode note.
  - `studio.js` also hides a visible hint the moment prompts are turned off.
  - Untagged messages are now reserved for real problems: saving, reading files, connection and import failures.
- **Tests.** New check MD6 in `tests/browser/t22-maths-ui.mjs`: with all prompts off, the open-area drop and hiding the examples show nothing, while an error message still shows.

## 8.8.1 (13 Dec 2026) · hide the example chips
### Added
- **A way to switch off the example chips.**
  - New `mathExamples` preference, on by default and saved with the other preferences. `applyMathExamples` sets `body[data-math-examples]`, and when it is `off` one CSS rule hides `.math-examples`, `#graphExamples` and `#equationExamples`.
  - New `examplesDismiss()` adds an × button ("Hide examples", 40 px on touch screens) to the end of each example row. It turns the preference off, saves it, shows a toast that points to Settings, and returns focus to the input.
  - New "Show examples to try" switch (`#mathExamplesEnabled`) in Settings → Maths.
- **Tests.** New check MD5 in `tests/browser/t22-maths-ui.mjs`: the × hides the examples in the maths and graph dialogs, the choice survives a reload, and Settings turns them back on.

## 8.8 (13 Dec 2026) · clearer maths dialogs, smooth colour fills and a steadier PDF pinch
### Changed
- **Maths actions (`openMathActions` in `site/editor.js`).**
  - The typed preview and the keypad switch now share one row (`.math-input-meta`).
  - The examples follow the chosen action (`MATH_EXAMPLES`, `showExamples`). Their labels are written with `readableMaths`, and choosing one sets its action and computes the answer.
  - The answer's settings sit on one strip (`.math-action-settings`): the calculus fields come first, then the bounds, then the options. Fields are inline and sized to their content.
  - The result card shows the action as a pill (`.math-result-action`), a clearer placeholder for the empty state, and a footer (`.math-result-tools`) holding Copy LaTeX and the two launchers. `studyHeading` returns the launchers to `#mathLaunchers` before the body is cleared.
  - The dialog is pinned to the top (`margin-block: clamp(12px, 6vh, 64px) auto`), so it grows downward instead of re-centring.
- **Graph editor.**
  - New `#graphInputHint` explains `;`, and new `#graphExamples` holds five example chips.
  - `renderGraphFacts` lays out the summary as `.graph-fact` label/value rows. The colon stays in the text, in a visually hidden span, so screen readers and copied text still read "label: value".
  - `#graphFeatureCount` shows how many features are on. The preview panel loses its outer frame, and Graph information uses the normal button weight.
- **Equation editor.** The preview loses its outer frame, and the preview label uses sentence case.
- **PDF pinch (`awaitPinchPaint` in `site/paper-viewport.js`).** The 220 ms safety timeout now extends, in 40 ms steps, while `zoomTargetReached` is false, re-pinning to the anchor each time, up to 900 ms in all. The X22 check (PDF pinch hands off without a blurry frame) failed on 8.6 and 8.7 because the timeout ended the handoff before the page could scroll. It now passes.
### Added
- **Smooth fill outlines.**
  - New `NotesInkGeometry.regionOutline(boxes, width, height, tolerance)` traces the region mask into closed pixel-edge loops. It drops specks, takes edge midpoints, rounds them with two rounds of Chaikin corner cutting, and thins them with Ramer–Douglas–Peucker. A closed loop is split at its farthest point, because RDP gives zero distances when both endpoints are the same.
  - `fillAt` traces a second, finer pass (up to 4× and at most 1.5 million pixels) around the coarse region when that gives a meaningfully higher resolution. It keeps the finer result only if it stays within the coarse bounds.
  - New region objects store `outline` instead of `boxes`. `ink-renderer.js` draws outlines with an even-odd fill, so holes stay open, and still draws `boxes` for older fills.
- **Tests.**
  - New `tests/browser/t22-maths-ui.mjs`:
    - MD1: examples follow the action, and the answer comes with its tools; the launchers survive other study tools.
    - MD2: the maths dialog's top edge stays still.
    - MD3: the graph hint, the example chips and the fact rows.
    - MD4: a fill saves a smooth outline, and an older box fill still draws after a reload.
  - `regionOutline` unit checks in `tests/unit/geometry.test.cjs`: a square, a ring with a hole, and the empty case.
  - X22 samples a 4 px clip with `optimizeForSpeed`.

## 8.7 (13 Dec 2026) · stronger maths, graphs that compare and a steadier colour drop
### Added
- **New `site/math-solve.js` (`window.MathpadSolve`).** Exact polynomial roots through the rational root theorem and the quadratic formula with simplified surds (`polynomialRoots`, `quadraticRoots`). Exact isolation for other equations through `NotesGraphAnalysis.exactRoots`, with each candidate checked. `trigFamilies` for a·f(bx + c) + d = k (sin, cos, tan) in radians or degrees. `solveInequality` builds sign tables from exact roots, numeric roots, denominator roots, domain edges and vertical asymptotes; periodic inequalities are solved over one turn. `solveSystem` solves linear systems by exact Gaussian elimination and others by substitution. `cancelFraction` cancels a polynomial gcd and reports restrictions. `trigIdentities` applies Pythagorean, quotient and double-angle rules.
- **Parser.** `parseMathAction` returns `system` (two to four equations split at top-level commas, semicolons, new lines, `\\`, "and" or a cases/aligned block) and `inequality` (`<`, `>`, `<=`, `>=`, including chains). nCr/nPr, `5C2` and `\binom` map to combinations/permutations; gcd, lcm and mod are allowed. Degrees written as `°`, `deg`, `^\circ` or `\degree` become `·π/180`, and `angleInput` leaves those arguments alone. `\le`, `\ge`, `\leq`, `\geq`, `\lt` and `\gt` are read in LaTeX.
- **Multi-curve graphs.** `spec.also` holds up to three extra explicit curves, entered after semicolons. They are plotted in theme colours (`--plot-curve-2…4`, falling back to existing plot tokens). Intersections with the first curve are marked and summarised, and `fitGraphRanges` frames them instead of zooming in on one turning point. The formula preview names them g, h and k.
- **Motion.** A newly placed graph draws its solid curves with a 520 ms dash animation and then shows its markers (`drawGraphIn`, insertion only). A maths answer produced by pressing an action rises in over 220 ms; live results while typing do not animate. Both honour reduced motion and the interface motion setting.
### Improved
- `calculateMath` appends `\approx` and a decimal for irrational exact answers and shows integer results such as C(5,2) directly.
- `actionTex` flattens nested products, writes (p/q)/D as p/(qD) and (1/u)^n as 1/u^n, shows decimal powers as fractions, writes degree arguments as `30^\circ`, and drops the implicit-multiplication `~`.
- Differentiate and Integrate show the shortest of several equivalent forms (`shortestTex`): math.js simplify, trigonometric identities, rationalised with a factorised denominator, and constant division distributed over sums. Forms that only add decimals, or that evaluate differently, are rejected.
- `primitiveRule` integrates sin², cos², tan², sec², csc², cot², 1/cos², 1/sin², csc, cot, 1/cos and 1/sin of a linear argument.
- Handwriting: `mathRecognitionChoices` prefers one of the next four model readings when the first cannot be parsed and the other can and is of similar length.
### Fixed
- Dragging a colour no longer closes the pen dock or the colour wheel. The wheel fades to 18% and ignores the pointer during the drag (`!important` so the panel's entrance animation cannot hold it at full opacity). The "Colour dropped" toast is gone; the ripple confirms the fill, and the hint toast appears only for a drop outside a closed outline.
### Checks
- New `tests/browser/t21-maths-upgrade.mjs`: MU1 exact surds, logarithms, trig families and degrees; MU2 inequalities; MU3 systems; MU4 simplify and calculate; MU5 tidy derivatives and integrals; MU6 multi-curve graph, intersections, saved spec and draw-in; MU7 answer reveal only on a pressed action; MU8 colour drop keeps the dock open, no success toast, hint on an open area.
- PC1 and P10 now expect the dock and the colour wheel to stay open, out of the pointer's way, during and after a colour drop.

## 8.6 (13 Dec 2026) · smoother zoom, gentler changes and a lighter interface
### Improved
- **Camera glides.** The zoom buttons, the zoom reset, Fit, jumping to an object and tapping or arrow-keying the overview map glide over 280 ms (easeOutQuart; the view centre moves linearly and zoom on a log scale) instead of jumping (`glideCamera` in editor.js). Repeated presses build on the glide's target, so three presses still land on 195%. Pointer, wheel, touch and key input outside the zoom controls stops a glide. Dragging the overview still follows the finger directly once it moves 5 px.
- **Paged zoom glides.** On paged notebooks the zoom buttons preview the zoom with `liveZoomBy` over 240 ms and then settle into the real layout through `settleLiveZoom`, so the page keeps its sharp layout afterwards.
- **Objects enter and leave.** Objects added to the open notebook fade and scale in (200 ms); removed ones fade out (150 ms) and are then removed. Opening or switching notebooks, printing and re-rendering a changed object show them at once. At most 24 animate at a time.
- **Guide tabs and toolbar.** A Guide section revealed by its tab settles in with `NotesMotion.reveal`. The floating toolbar fades instead of vanishing when the Pages panel hides it.
### Performance
- `NotesMotion.surface` adds corner-radius keyframes and the children's counter-scale only when a surface changes shape by more than 4%. Surfaces that only appear, move or barely resize animate their transform alone, which the compositor runs. Measured at 4× CPU throttling: opening and closing panels went from four long tasks (252 ms in total) to none, and the settings dialog from 225 ms to 161 ms of long tasks.
- `NotesMotion.capture` and `reveal` use `checkVisibility()` instead of `getClientRects()`, so they no longer force a layout halfway through the caller's DOM changes. Returning to the Library skips a card capture that could not be used.
- `placeSideDock` reads every size before it writes, and only writes the dock position when it changed.
### Fixed
- A held surface (a slider pressed with the pen) kept springing until the next frame, because `Animation.pause()` only takes effect then. Setting `currentTime` now completes the pause at once.
- The page-turn glide, the camera glide, the paged zoom glide and the book turn computed progress from a requestAnimationFrame time that can be earlier than the start time, so their first frame could step slightly backwards. Progress is clamped at zero.
### Checks
- New `tests/browser/t20-motion-glide.mjs`: MG1 canvas zoom glide, compounding and reset (rising and falling only); MG2 paged zoom glide settles to 125% with no preview transform; MG3 object entry, undo exit and none on open; MG4 Guide tab motion. Each also checks that reduced motion is immediate.
- PC4 presses the middle of the slider. Pressing 4 px from its end, measured while the dock was still springing, could land on the menu around it, so the check passed or failed by timing.

## 8.5.4 (11 Dec 2026) · steadier touch gestures and clean page corners
### Fixed
- A two-finger pan on the infinite canvas could repeatedly change zoom as finger spacing varied slightly. Native touch gestures now read both contacts from one sample and distinguish panning from intentional zooming. The camera keeps its world anchor beneath the moving midpoint, including when a pan becomes a pinch. Selected-content takeover, zoom-limit reversal and the adaptive background are preserved.
- Rounded pages had a second, square outline on their parent container. Removing that duplicate shadow clears the stray corner lines in paged layouts while keeping each page's rounded edge.

## 8.5.3 (11 Dec 2026) · sturdier pen strokes and smaller saves
### Fixed
- A stroke with no points, or a point that was not a finite number, could make the page stop painting after an import, restore or sync. Notebooks now drop unreadable points when they open and remove a stroke left with none. Numeric strings are converted rather than dropped.
- Painting an empty stroke and measuring an angle mark that had lost its vertices threw errors. Both now do nothing or fall back to a plain outline.
### Improved
- New pen, highlighter and eraser strokes store points to 0.01 paper units, about half the size on disk. A point is never rounded across a book page's bottom edge. Existing strokes are untouched.
### Checks
- New `tests/unit/geometry.test.cjs` runs seeded checks of the hit tests, shapes, pen filter and enclosed-region fill in Node, with no browser. It fails on the two errors above when the fixes are removed. The browser suite was not run for this release.

## 8.5.2 (11 Dec 2026) · pinch over writing and reliable update markers
### Fixed
- Pinching over selected ink or its resize handles could edit the strokes without zooming. On an infinite canvas, the second touch now cancels the first touch's provisional edit and transfers both contacts to the view gesture. Stroke/object positions and the pre-gesture undo/redo history are restored. Pen or mouse edits are not interrupted by unrelated touch contacts, and direct graph gestures keep their existing controls.
- A fresh profile used to mark the release as read during startup, so the update badge stayed grey after reload. A release now stays unread until the Version log is actually opened; the coloured pulse survives reload and reading clears it persistently. Motion preferences are respected.
### Restored
- Adaptive grid, dots and lines change density while zooming. The single-pattern paper introduced in 8.5.1 is removed. The changing background and ink retain the same world-coordinate system.

## 8.5.1 (11 Dec 2026) · steadier canvas paper and a visible update pulse
### Fixed
- Keep one grid, dot or line pattern tied to the ink while zooming. Dense marks fade together; coarser patterns no longer replace the reference underneath the writing. Grid stroke and dot sizes also scale down with the ink. Notebook coordinates and snapping are unchanged.
- Keep the unread version dot gently pulsing until the Version log is read. The previous pulse ended after 4.8 seconds and was easy to miss. Motion off and system reduced motion keep the marker still.
### Checks
- Check actual painted ink and screenshot pixels through a 100% to 25% touch pinch for dots, squares and lines, including the original paper reference and no release movement. Check fading at 10%, camera limits, panning, colour drop and both motion preferences.

## 8.5 (11 Dec 2026) · fluid controls and steadier canvas gestures
### Improved
- Tool options, menus and dialogs animate their changing geometry with a restrained spring that retains velocity when interrupted. Counter-scaling keeps text at its normal proportions. Settings and Library entrances can be interrupted by input.
- Hold surface motion still while a range control is being dragged, then let it settle when the contact ends.
- Unread updates pulse gently for less than five seconds, then retain a steady marker. Narrow notebook headers also expose the unread marker; reduced motion leaves it still.
### Fixed
- Prevent temporary horizontal overflow while scrollable dialogs and menus open or resize.
- Recover fresh pen contacts after missed release/capture-loss events, including when the browser reuses a pointer id after erasing.
- Enable drag fill from every pen/highlighter swatch, close options during the drag, preserve normal colour taps and release captures on cancellation or lost contact.
- Re-centre side subdocks when contextual selection actions change their height.
- Infinite-canvas touch pinch follows its moving midpoint, uses exact camera scaling and persists the final view. The canvas clips its contents without accumulating native scroll offsets, and zoom limits reverse cleanly.

## 8.4 (11 Dec 2026) · smoother interactions throughout
### Improved
- Settings groups, notebook details, graph options and version history expand and collapse with native disclosure transitions where supported.
- Notebook cards move into position after sorting and filtering. Toolbar tools settle when rearranged, with interrupted animations continuing from their current visual position.
- Shared hover, press and selection feedback, dialog entrances, colour switches, toolbars, maths keypads, account menus and notices use the app's existing timing and easing tokens.
- Motion responds immediately to reduced-motion and Interface animations preferences. Layout animation is limited to visible Library cards and toolbar controls.

## 8.3 (11 Dec 2026) · canvas guide and consistent version numbers
### Improved
- **Guide.** A new **Canvas** tab covers starting an infinite canvas, the 10% to 800% zoom, moving around, the Paper choices, the fading grid and the overview picture. The Toolbar entry is shorter and the long Navigate entry in Notebook is split into Find an action, Pages panel and Library.
### Changed
- **Version numbers.** The log and this changelog follow one rule: big releases are X.0, smaller ones X.1, tiny fixes X.X.1. Releases 1.0 to 5.3.6 already followed it. The releases from 5.4 to 5.44.2, which had all been 5.x, were renumbered 6.0 to 8.2 (the three big ones are 6.0, 7.0 and 8.0). The old number of each release is in `docs/VERSIONS.md`. The version chip's marker shows again for everyone, because the number changed.

## 8.2 (11 Dec 2026) · more room to write when zoomed out
### Improved
- **Zoom out to 10%.** The infinite canvas zooms out to 10%, down from 25%, so more of the page fits on screen. The limits in `zoomPaper`, the fit calculation and the saved-camera load all change together. Zoom in still goes to 800%.
- **Grid at every zoom.** The grid now has four levels, each four times the one before (every cell, every 4th, 16th and 64th). A level fades in as its spacing opens to 16 px and fades out once it is wider than about 1500 px, so at 10% the marks are 35 px and 141 px apart rather than crowding. `editor.js` sets `--canvas-size-N`, `--canvas-x-N`, `--canvas-y-N` and `--canvas-a-N` for N = 0 to 3; `app.css` draws the levels. The old `--canvas-grid-*`, `--canvas-major-*` and `--canvas-minor-alpha` names are gone. X40 reads the new names.
- Version bump to 8.2 for the service worker cache.

## 8.1.1 (11 Dec 2026) · more zoom on the canvas
### Improved
- **Canvas zoom range.** The infinite canvas zooms in to 800%, up from 400%. This covers the zoom buttons, the pinch and wheel gestures, Fit, and a saved view restoring its zoom (`editor.js`: the clamps in `zoomPaper`, the fit calculation and the saved-camera load). The minimum stays at 25%, so the grid never gets too crowded when zoomed out. Version bump to 8.1.1 for the service worker cache.

## 8.1 (11 Dec 2026) · canvas grid fades with zoom
### Improved
- **Infinite canvas grid.** Dots, grid and lined papers draw two levels, as TLDraw does. Every fourth cell is darker and always stays at full strength. The lighter, smaller cells between them fade out continuously as you zoom out, between 16 px and 8 px apart on screen, and fade back in when you zoom in. This replaces the old step where every other dot or line was dropped. `editor.js` sets `--canvas-minor-alpha` and the coarse spacing; `app.css` draws both levels. X40 checks the coarse spacing stays at 14 px or more and that the fine level's alpha falls when zoomed out.
- **Cache.** `sw.js` VERSION and the `?v=` numbers move to 8.1, so browsers that already have the app fetch the new canvas code instead of an older cached copy.

## 8.0.2 (11 Dec 2026) · overview ink
### Fixed
- **Overview map ink on dark paper.** `overview-map.js` drew each stroke in `stroke.color` without resolving automatic ink, so `#202b49` stayed navy on a dark palette. It now calls `api.ink()`, which is `inkForPaper()` for the current paper, the same resolver the page uses (editor.js). The picture's cache key includes that resolved ink, and a MutationObserver on the root element repaints it when the palette changes. X52.

## 8.0.1 (11 Dec 2026) · thin, centred docks
### Changed
- Side pen and highlighter options return to one thin strip with one colour column and a vertical width slider.
- Side subdocks align with the middle of the main dock and keep within the viewport. Close buttons, switches and option controls align down the centre, including laser and text controls.

## 8.0 (10 Dec 2026) · a more fluid workspace
### Improved
- **Notebook desk.** A quieter mast puts the title and cover first. Wide screens have direct zoom and fit controls. Phones retain page arrows in a dedicated row. The blank-page prompt is one compact group.
- **Pen options and Pages.** Beside a vertical toolbar, pen swatches use a shorter grid with a live stroke preview and horizontal width control. Pages offers Add page, a count and predictable keyboard focus after bookmarking, and leaves room for the dock on wider layouts.
- **Library.** Search remains reachable while browsing. Bulk actions stay within view and announce the selection count. Returning from an open notebook restores the shelf position and focus, including from Continue writing.
- **Settings and release history.** Clearer headings and a category grid on small screens. Search has a clear action when there are no matches. A marker on the version chip replaces the automatic release dialog.
- **Motion.** Menus, dialogs, pickers, tool options and the Pages panel have short entry and exit transitions. The cover transition follows the actual card, and the writing surface stays in place while the editor opens. System and in-app motion preferences are respected.
- **Toolbar and Library rendering.** Toolbar overflow is measured in one pass. Library cards and folder controls are reused when their contents are the same. Tool arrangement uses stationary drag targets and feedback on input.

## 7.26.1 (10 Dec 2026) · glide adds no page
### Fixed
- **Extra page after a glide.** `paintScrolledPages()` adds a page when you scroll down to within 180 px of the end; the 7.26 page glide scrolled frame by frame, so reaching the last page (arrow or Add a page at the end) could add another. Auto-extension is skipped while `pageGlideFrame` is set; `lastScroll` is updated when the glide settles. Caught by E3 at 820 px (4 thumbnails for 3 pages).
### Tests
- X29 checks the side strip is level with the toolbar's top and within its length (7.26 behaviour) instead of centred; X48 also checks the page count.

## 7.26 (10 Dec 2026) · motion that shows what changed
### Improved
- **Page arrows glide.** `jumpToPage()` eases the scroll over 260 ms (cubic out) for a move of up to 1.6 pages in vertical and horizontal layouts, via `glidePage()`; `stopBoardMotion()` cancels it, and `stepLeaf()` counts from the target while a glide runs. Off when `boardMotionEnabled()` is false. X48.
- **Menus grow from their trigger.** `placePanel()` sets the panel's `transform-origin` to the trigger's centre (`setPanelOrigin()`), from the layout box rather than the scaled rectangle. The Add tools tray scales from the bar's side instead of always sliding up. X49.
- **Side strip keeps its top.** `placeSideDock()` aligns the strip with the top of the toolbar instead of centring it, so switching tools no longer moves the close button. Transform origin follows.
- **Tool icon spring only on choice.** `tool-pop` runs on `.just-chosen`, added by a click on a toolbar tool, instead of on every re-render of the selected tile.
- **Settings category fade and Notebook details unfold** use a new `pane-in` (4 px, 160 ms; opacity only under reduced motion). X50.

## 7.25 (10 Dec 2026) · menus, strips and settings
### Fixed
- **Library notebook menu.** `updateNoteMenu()` forced Notebook details open in the Library and the Library CSS hid its summary, so the menu was about 450 px tall and reached the Library heading. Details are now collapsed by default with the summary visible (notebook-editor.css), and a `toggle` listener re-places the open menu so it stays against its trigger and inside the viewport. X43.
- **Add tools tray over the tool strip.** `floating.is-customising` (toolbar.js) hides `#activeToolDock` and `#textDock` while customising. `placeTray()` now places the tray from the bar's rectangle and clamps it into the viewport on every side; width 460 px max. X44.
- **Blank-page prompt dismissal.** `#dismissPageIntro` set `app.pageIntro = false`, silently turning the Settings option off. It now records the notebook id in `sessionStorage` (`notes-intro-dismissed`) and leaves the preference alone. X47.
### Improved
- **Side tool strip.** Tighter gaps, shorter slider and shorter tool switch on a side toolbar; about 430 px instead of 504 px at 1440 x 900. X45.
- **Settings.** Dialog height 640 px (was 490) from 700 px wide so the category list fits; a `aria-current="location"` marker follows the section in view under All settings; sticky section titles; compact heading, search and list on short landscape screens. X46.
### Tests
- X43 to X47 added; N2 opens Notebook details before pinning.

## 7.24.2 (10 Dec 2026) · pen strip colours
### Improved
- **Option strips use the toolbar's accent.** `#activeToolDock` and `#textDock` had their own neutral `--iris` / `--iris-soft` (notebook-editor.css), so the chosen Pen / Highlighter tile, the slider and the checkboxes were grey beside the toolbar's tinted tile. They now take the theme's accent (`--accent*`, defined on `:root` and `#floatingTools`). Notebook menus and dialogs stay neutral. X42.
- **Colour picker.** `#colourWheel` is a 24 px conic ring (22 px on a side toolbar) with the current ink in the centre, replacing the second large circle that duplicated the first swatch. Swatches get a hairline; the chosen swatch ring uses the text colour so a dark ink shows on a dark theme.

## 7.24.1 (10 Dec 2026) · reduced-motion fix
### Fixed
- With reduced motion on, `.panel` menus have no transition again (P7 failed on `noteMenu` after 7.24 stopped blanket-removing toolbar transitions).

## 7.24 (10 Dec 2026) · notebook and tool animation, curved pages, canvas dots, pen strip
### Added
- **Canvas dots scale with the zoom** (`editor.js` `requestCameraUpdate`, `app.css`). `--canvas-dot` is `zoom × 1.25` px clamped to .8–4; spacing doubles until it is at least 14 px, and dots keep their original positions (`dotShift`), so snap-to-grid agrees. Lines and squares thin out the same way. X40.
- **Notebook arrival.** The canvas rises 14 px and fades in (380 ms), the header settles, the toolbar grows from its edge. **Tool choice.** The selected tile tints in and its icon springs (`tool-pop`); the options for the new tool fade up.
### Improved
- **Reduced motion** keeps short opacity fades (menus, dialogs, strips, the Pages panel, notebook arrival) and drops scale and movement; the old rule that removed every toolbar animation is limited to customise-mode wiggling. Interface animations off (`data-motion="off"`) still stops everything. X38.
- **Page corners** are 12 px (`--page-radius`) on pages, PDF pages and the outer corners of a spread. X41.
- **Pen strip** beside a side toolbar: one column of colours, narrower switches and style button; two columns on screens shorter than 760 px.
- Phones on their side get a 52 px header.
### Fixed
- The *in progress* tag is removed from the Account tab in Settings (kept on the Google account heading). X31.

## 7.23 (10 Dec 2026) · one motion style, calmer notebook header
### Improved
- **One motion style in the notebook** (`ui.css`). Anchored menus use `grow-in` (scale .96 from their own corner, 160 ms), the options strip and text strip use `dock-in` with the origin on the toolbar's edge, dialogs use `rise-in` (8 px, 220 ms), the Pages panel uses `edge-in`. All use `--ease-out`, opacity and scale/translate only, and are removed by reduced motion and the Motion setting. Strip, Pages and menu buttons share one press (scale .95). Opening a notebook fades the canvas in over 240 ms (`editor-arriving`, removed after 320 ms).
- **Options strip** shares the toolbar's surface: no border, 14 px corner, `--elev-2`.
- **Notebook header.** At 1100 px and below the folder name is hidden and the right-hand buttons stop sharing space equally, so the title and save state have room. On phones the wordmark has a divider again.
### Tests
- X38 (motion names and reduced motion), X39 (header fits, strip surface).

## 7.22 (10 Dec 2026) · overview map, Maths actions, handwriting
### Added
- **Overview map for the infinite canvas** (`overview-map.js`). A 164 × 112 picture of the strokes and objects with a rectangle for the visible area, − / % / + buttons and a fold button (remembered). The picture is drawn when the content changes; moving the view only moves the rectangle. A press or drag moves the view (the picture holds still while dragging); the percentage fits everything; arrow keys pan when the map is focused. It sits bottom-left of the canvas, bottom-right when a side toolbar is there, and above a bottom toolbar. Hidden in paged notebooks, the Library and print.
- **Corrective strokes in handwriting.** `splitCorrections` leaves out scribbles (dense zigzags covering earlier strokes) and strikes (long level lines through the middle of earlier strokes) when reading. A minus or fraction bar beside or between marks is kept. The left-out strokes are still replaced with the rest, and a toast says how many were left out.
### Improved
- **Handwriting reading with thick pens.** The maths reader gets the strokes redrawn from the vector data at its own size with every line 3.2 px (4.2 px on the retry), instead of the page raster scaled down. `21+34` written with a 6-wide pen was read `29+24`; it now reads `21+34`.
- **Maths actions.** Example chips while empty, a one-line description of the chosen action with a dot on the suggested one, angle / format / factorise folded into an Options row, a new header icon, a tinted result card.
- **Library motion.** Notebooks rise in (staggered) when the Library opens or the view changes, lift on hover and press.
### Fixed
- `NotesNotebookStorage.save` without a hint writes every notebook again (the editor passes the current notebook as a hint); the notebook fingerprint now includes short lists and small objects.
- X35–X37 fail on 7.21 and pass. X30 allows the touch sizes.

## 7.21 (10 Dec 2026) · faster saving, pen fix, calmer Pages panel
### Fixed
- **Saving got slower with every notebook.** `notebook-storage.js` serialised and rewrote the whole library as one record on every save (about 400 ms per stroke with 60 heavy notebooks). Library format 2 stores the folders and notebook order in the root record and each notebook as its own record in a new `notes` object store (database version 2). A save sends only the notebooks whose fingerprint changed, plus the one being edited, and removes deleted ones, in one transaction in the worker. Older libraries are read as before and rewritten into the new layout by the first save. After a failed write the next save writes everything. Same 60-notebook test: long tasks 5 × ~400 ms → one 213 ms migration then ~70 ms.
- **The pen could drag the page instead of writing.** A pen touching the desk around a sheet or an inserted object in the infinite canvas was taken by the browser as a scroll (`touch-action: pan-y`). The page now sets `touch-action: none` while a pen has been seen near (`body.pen-near`, cleared after 1.8 s or when a finger lands), and a pen that reports button 1 no longer starts a page pan.
### Improved
- **Storage persistence.** The library asks the browser for persistent storage after the first save in the large store, and Settings says when it was granted.
- **Pages panel.** Bookmark and grip buttons are 28 px and appear on hover or focus (36 px and dimmed on touch); a bookmarked page keeps a filled marker; the hint is visually hidden but still read; the filters are one segmented control; the scrollbar is thin.
- **Tool info.** Each tool has a one-line description in its tooltip and in the Customise toolbar tray.
- **Maths actions icon.** New `i-maths` (Phosphor math-operations) replaces the calculator.
- **README** is shorter.
### Added
- GitHub link in the Library menu and the Guide. "in progress" tags on the Account tab and the Google account heading.
- X30–X34 fail on 7.20.1 and pass.

## 7.20.1 (10 Dec 2026) · narrower, centred option strips
### Improved
- **The pen strip beside a side toolbar is 56 px, the width of the toolbar** (it was 62 px): colour swatches 22 px (two columns, 48 px), pen style 44 px, horizontal padding 4 px. The tool switch, colours, pen colour, size slider and pen style share one centre line (X29).
- **Strips are centred on the toolbar.** `placeSideDock` placed a strip on the pressed tool and clamped it to the top, which pushed the tall pen strip to the top of the screen (150 px off the toolbar's centre). It is now centred on the toolbar, and the text options column is centred the same way.
- **Laser strip** 104 px → 80 px: its mode select is labelled Trail (Settings still says Fading stroke), its labels wrap, and the Fade select has room for its arrow.
- X29 fails on 7.20 (62 px wide, 150 px off the centre) and passes.

## 7.20 (10 Dec 2026) · icons, motion and phone folders
### Improved
- **Filled icon for the active tool.** `i-<name>-fill` symbols (Phosphor fill weight) for select, pen, eraser, hand, text, shapes, equation and magic wand are in the sprite (`tools/icon-sprite.py` builds them; no existing symbol changed). `icon-states.js` swaps a toolbar button's `<use>` to its filled symbol while it is pressed or expanded, using a MutationObserver on `aria-pressed`/`aria-expanded`.
- **Menu icons.** Rename and Delete in the folder ⋯ menu have icons, like the other menus.
- **Motion.** `--ease-out` and `--turn` are now `cubic-bezier(.23, 1, .32, 1)`, with `--ease-in-out` and `--ease-drawer` added and `--dur-3`. Library navigation buttons and folder ⋯ buttons press in (`scale .98`), the selection tick presses in and pops (`tick-pop`, off with reduced motion). Only transform, colour and opacity change.
- **Phone Library.** At 800 px and narrower the navigation wraps (`flex-wrap`), so folders are no longer off to the right of a horizontal scroll (X27: 4 folder rows inside the 390 px screen; before, the row scrolled).
- **Equation examples.** An empty field in the Insert an equation dialog offers Fraction, Power and Root, in Maths input or LaTeX; they hide once there is text (X28).
- X26 (filled icon follows the pressed tool), X27 and X28 fail on 7.19 and pass.

## 7.19 (10 Dec 2026) · rename folders from the Library
### Added
- **Rename folder** in the Library's folder ⋯ menu. It opens the existing folder dialog; when the dialog closes the Library re-renders, and if the renamed folder was the one being viewed the view follows its new name. X25 covers Move to (empty folders listed, "Move 1 to…"), rename of the open folder, and delete returning to All notebooks.

## 7.18 (10 Dec 2026) · side toolbar options stand up
### Improved
- **Text options beside a side toolbar.** With the toolbar on the left or right (and the dock open, and room for it), `positionTextDock` puts the text dock next to the toolbar as a 176 px column (`side-text-dock`), aligned with the toolbar's top, instead of a bar centred along the bottom. Typeface and size, emphasis and colour, and paragraph controls are separate stacked groups; Done is full width. Top and bottom toolbars are unchanged (`toolbar.css`).
- **Maths menu beside a side toolbar.** Table, Equation, Graph and Maths actions are a 196 px list, one item per row with the icon beside its label (it was one row of four with the icon above the label).
- **Library.** The Move to placeholder shows the count ("Move 2 to…"), and the folder ⋯ button is 44 px on touch screens.
- X24 checks the text options are a column beside the toolbar and the Maths menu is one item per row; it failed on 7.17.1 (the text dock was 673×40 px, 228 px away from the toolbar).

## 7.17.1 (10 Dec 2026) · simpler folder list
### Removed
- The **All folders** entry added in 7.17. It showed the same notebooks as All notebooks. The Folder options button stays removed.

## 7.17 (10 Dec 2026) · All folders
### Added
- **All folders** in the Library's folder list, above Unsorted. It shows every notebook, whatever folder it is in (`allFolders` view in `library.js`).
### Removed
- The **Folder options** button in the Library's folder section. Deleting a folder is in each folder's ⋯ menu, so it was redundant.

## 7.16.1 (10 Dec 2026) · tidier folder menu
### Fixed
- The ⋯ button beside each folder showed its accessible label ("Options for Meth") as visible text. The label is still announced to screen readers, but it is now clipped out of view (`.library-navigation .folder-more span`).

## 7.16 (10 Dec 2026) · folders you can delete and move into
### Fixed
- **Move to only listed Unsorted and folders that already held a notebook.** The Library built the list from `api.folders()` with no argument, so the saved folder list (`app.folders`) was ignored. It now passes the saved list (`library.js`). Verified: folders Meth and M appear in Move to before they hold any notebook.
### Added
- **Delete folder from the Library.** Each folder (except Unsorted) has a ⋯ button in the sidebar that opens a menu with Delete folder. The delete asks first, moves the folder's notebooks to Unsorted, and leaves the folder's view if you were in it. The deletion is shared with the notebook editor's folder menu (`deleteFolderNamed`). Rename is not in this menu yet.
- Styles for the folder rows and ⋯ button in `studio.css`.

## 7.15 (10 Dec 2026) · quick multi-select for notebooks
### Added
- Select notebooks from their Library cards in cover or list view. Selection can be cleared or applied to all notebooks currently shown, including filtered search, folder and Pinned views.
- Move selected notebooks to an existing folder, pin or unpin them together, or delete them in one confirmed action. Deleted notebooks and their pages use the existing Recently deleted and restore flow.

## 7.14 (3 Dec 2026) · responsive saves and lighter notebook rendering
### Fixed
- Large-library autosaves no longer recursively clone the whole notebook collection twice on the interface thread. A local background worker decodes and commits snapshots using the existing IndexedDB object format, atomic revision check and durable completion signal. Browsers that block workers retain a compatible save fallback.
- Saving still captures each call's data, preserves queued edits and rejects stale-tab writes. The old local copy is released only after the expanded save commits. The worker is included in the offline app cache.

### Improved
- Pen input avoids unnecessary eraser-cursor measurements. Ink tiles retain their layout styles and unchanged page contents instead of recalculating them while writing.
- Autosaving refreshes visible page previews without rebuilding the Pages sidebar. The hidden legacy note list no longer updates behind the Library interface.
- Added a reproducible large-library responsiveness probe and regression checks for worker saves, blocked-worker fallback, queued snapshots and preview retention.

## 7.13.2 (1 Dec 2026) · flicks glide again, pen recovery
### Fixed
- **No free scroll after a finger flick** on a machine whose system asks for reduced motion (Windows sets this when animations are off). 7.8.10 gated the glide on `prefers-reduced-motion`; momentum after a flick is what touch scrolling does, not decoration, so the glide now follows only the app's Interface motion setting, and a flick counts if the finger lifts within 120 ms of its last move (was 100). Wheel easing still respects the system setting. X23 flicks with `reducedMotion: 'reduce'`: no glide on 7.13.1, 261 px of glide now.
- **A pen that stops writing.** A stroke whose pointer ended without the page hearing of it (`activePointerId` left set) made `beginStroke` ignore every later press. `releaseDeadPointer` now checks that the active pointer still holds capture on the canvas or the writing strip, and clears it when not.
### Added
- Touch diagnostics log `pan` (why a non-touch pointer started a scroll: button, buttons, tool, read mode, space key, barrel scroll), `pen-skipped` (why a pen press was ignored) and `pointer-reset`, button and pressure on every pointer-down, and the system's reduced-motion setting in the panel. The cause of a pen that acts like a finger was not found; if it was the browser reporting the pen as touch the log will show `touch` for the pen's presses.

## 7.13.1 (1 Dec 2026) · Graph information polish
### Improved
- Section headings in the dialog and the table are small uppercase labels in a heavier weight, so they read apart from the row labels, which are a size larger and muted. Rows have light dividers; vertical alignment is on the text baseline.
- The inserted table's title row is emphasised, its section rows no longer have a fill (they keep the rule above them), and numbers no longer use tabular figures.
- ∪ pieces of a domain or range stay on one line when they fit (`.graph-information-value.is-piece`), wrapping at a ∪ only when needed, with a thin space after the ∪. Dialog maths is no longer scaled up by MathJax's default.

## 7.13 (1 Dec 2026) · exact Domain and Range, quieter graph summaries
### Improved

- Domain and Range lead Graph information. Range unions continuous-piece images from critical values, one-sided endpoint limits and attained endpoints, retaining excluded values, jump gaps and isolated points. Standard periodic curves use repeating extrema; quadratic relation projections include circles.
- Symbolic values keep fractions, radicals and familiar constants. Numerical fallback values use ≈ with six significant figures and an approximate marker.
- The dialog and inserted table share quiet section headings, compact point lists and a narrow label column. Dialog maths is typeset; notebook cells remain plain Unicode with measured row heights and spanning section rows.

### Fixed

- Removed the fixed “Analysis domain” claim and estimated y-value bounds. Empty feature rows are omitted from inserted tables.
- Summary typography scales with the page, wraps at tablet widths and prints with readable ink in Paper and Midnight. Notebook storage and existing object formats are unchanged.

## 7.12 (30 Nov 2026) · global graph information and cleaner maths
### Improved

- Graph information analyses the real domain independently of the plot. Polynomial roots use coefficient bounds, standard invertible expressions are solved directly, and periodic curves use repeating families. Intervals extend to infinity and summary tables record the domain.
- General numerical searches sample both tails and neighbourhoods of expression boundaries.

### Fixed

- Solve and graph information share polynomial root isolation. Exact zero roots display as zero, while distinct tiny nonzero roots stay separate.
- Displayed maths moves negative terms into subtraction and pulls minus signs out of fractions.

## 7.11 (30 Nov 2026) · graph information and summary tables
### Improved

- Open Graph information from a preview or a placed graph. It lists intercepts, maxima and minima, stationary and other inflection points, derivatives, intervals and asymptotes. Insert the useful rows as an editable notebook table.
- Relations list both axis intercepts and an implicit slope where available.

### Fixed

- Graph markers and summaries use zero for confirmed axis crossings while keeping genuinely small nonzero values.

## 7.10 (30 Nov 2026) · notebook code overhaul
### Changed

- Moved ink rendering, paper zoom, maths input and graph rendering out of the editor into focused modules.
- Shared attachment storage and backup code between local backups and Google Drive sync. Kept existing storage keys and file formats.

### Fixed

- Horizontal page navigation uses one keyboard handler. PDF and image deletion now finishes in a single transaction, and backups capture notebook contents before loading attachments.

## 7.9 (30 Nov 2026): more room for notes and clearer Google sign-in
### Improved
- Larger libraries use IndexedDB on this device. The notebook collection moves as one transaction and the existing copy stays in place until that write succeeds. Account shows browser storage use and offers a downloadable backup.
- Google sign-in handles slow loading and popup errors, checks Drive permission, and verifies that Reconnect uses the original account. Sync waits for the local library to save and reports session expiry separately from Google setup errors.

## 7.8.11 (30 Nov 2026): smoother pinch release
### Fixed
- The notebook holds the last painted pinch frame until the new zoom and scroll position settle and the visible ink and PDF tiles are ready. The final view replaces it without a fade.
- A fresh gesture takes over immediately. Browsers without viewport snapshots paint the resized page and ink together.

## 7.8.10 (29 Nov 2026): smoother notebook scrolling
### Fixed
- A new drag, wheel input or page navigation takes over from a settling zoom or touch flick, so the view no longer fights the next gesture.
- Horizontal dragging keeps the same axis at fit. Zoomed pages can pan in both directions. Scrolling a paged notebook no longer marks it as edited.

### Improved
- Wheel steps ease sideways in Horizontal, and the wheel turns one spread per gesture in Book at fit. Native vertical and trackpad scrolling keep their normal behaviour.
- The editor keeps existing ink and PDF tiles as the pages move, updating the visible set as needed and reusing the raster for each PDF tile.

## 7.8.9 (29 Nov 2026): pinch settles where you pinched
### Fixed
- **Letting go of a pinch jumped the view elsewhere** (7.8.8). The live zoom was right, but the commit measured the page with `getBoundingClientRect` straight after removing the transform and changing the width; this browser kept reporting the old (still scaled) geometry for a few frames, so the pinched spot's fractions and the scroll target came out wrong and the scroll range, still the old one, clamped the rest.
  - The fractions, the page's top offset (in scroller content coordinates), the scroller's padding and available width are now captured once, before the pinch starts, and the scroll target is computed from them and the known new width (`app.pagedWidthPx`) with the page's centring rule (validated against the measured left edge; the measured path remains for other layouts).
  - The pin is repeated for 14 animation frames (and by the resize observer for 700 ms), re-applying the target until the browser has made room for it.
  - X19 reports the page's pre-commit geometry for 120 ms after the touch ends: on 7.8.8 the pinched spot ended 2.8 page-widths away (fy 4.3 → 7.1); now within 3%.

## 7.8.8 (29 Nov 2026): pinch zoom shows while you pinch
### Fixed
- **The zoom only appeared once the fingers lifted** (7.8.7 on the user's laptop). Every pinch step resized and redrew every visible page (canvas tiles, PDF page bitmaps, ink), so a long PDF could not keep up and the screen only caught up at the end. A 50-step pinch on a 24-page PDF at 4× CPU throttling took 53 s of main-thread time (7.8.5, 7.8.6); it now takes under 9 s.
- While the fingers move (or a trackpad pinch continues) the page is only scaled on screen: a CSS `transform: scale()` on `#pageSheet` with the pinched spot as its fixed point (`liveZoomBy`), the scroller's overflow held at `hidden` so the scaled page cannot add or remove scrollbars, and the zoom label updating live. The real zoom is applied once by `commitLiveZoom` when the pinch ends (fewer than two fingers), when a trackpad pinch has been quiet for 140 ms, or before any other zoom or scroll, with the 7.8.6/7.8.7 pin keeping the pinched spot in place. The infinite canvas keeps its own camera zoom.
- X18 checks the page shows ≥1.8× while the fingers are still moving and settles to the same zoom, with the spot in place, after they lift.

## 7.8.7 (29 Nov 2026): smoother pinch zoom
### Improved
- 7.8.6 held the pinched spot correctly but only after the browser had laid the page out, so the correction landed a frame late and the zoom looked less fluid. In the vertical layout the page's width is exactly the width just set (`app.pagedWidthPx`), known before layout, so the first correction in each step is exact; the follow-up pin is one animation frame at most (`pinSoon`, not one per step) and the resize observer only makes the small leftovers. X17 (laggy layout) and X6/X15 pass.
- The diagnostics panel's slow parts (computed-style reads) are gone from the zoom step; the panel is still off unless switched on in Settings → Labs.

## 7.8.6 (29 Nov 2026): pinch zoom stays on the spot you pinch
### Fixed
- **Pinch and trackpad zoom drifted to another page.** The user's 7.8.5 diagnostics log showed, at every zoom step, `rectTop` equal to `nextTop` and `before` equal to `after`: after the zoom changed the page's size, the browser still measured the old size (the layout lagged by several steps), so the scroll compensation computed zero and the scroll position never moved. The resize handler then caught up and scaled `scrollTop` proportionally (`scrollTop × newWidth / oldWidth`, about the top of the document), which is what dragged the view from the pinched page to a far-off one. Ctrl+wheel only worked because its steps are slow enough for the layout to settle; a trackpad pinch is a fast stream of the same events.
  - The point under the zoom's centre is now stored once as a fraction of the page (`zoomPin`), and put back under the fingers or pointer by `pinToAnchor` straight after the zoom step, on the next animation frame and in the resize observer, which runs after the layout that really happened.
  - While a zoom pin is active (700 ms after the last step) the proportional scroll in the resize handler is skipped.
  - X17 simulates the lag (the page reports its previous width until the next animation frame) for a two-finger pinch and a ctrl+wheel pinch: on 7.8.4 the point drifted 35% (touch) and 83% (trackpad), now under 0.1% / vertical-exact.

## 7.8.5 (29 Nov 2026): pinch scroll check
### Fixed
- A diagnostics log from the user's Windows touchscreen showed every zoom step changing the page size while `scrollTop` and `scrollLeft` stayed exactly where they were (`scrollTop 1395→1395`, 200 steps), so the point under the fingers drifted and a pinch at the end of a short document finished on another page. The cause on that machine is not yet known (the same pinch moves the scroll position correctly in headless Chromium at 1280×800 and 1000×600, DPR 1.5, 5 and 24 pages). Each step now scrolls with `scrollTo({behavior: 'instant'})`, checks the result against the clamped target and, if it missed, assigns the position directly. The diagnostics log gets a `zoom+` line per step with the measured rectangles, scales, wanted and reached scroll positions, scroll extents and the scroller's computed scroll-behavior, overflow and touch-action.
- The 7.8.4 deploy failed on GitHub's side (the Pages artifact step); 7.8.5 supersedes it.

## 7.8.4 (29 Nov 2026): touch diagnostics switch
### Changed
- The touch diagnostics panel can be turned on from **Settings → Labs → Touch diagnostics** (the page reloads), and `debug=touch` is also found after the `#` of a notebook's address, where it lands when typed on the end of that address. The 7.8.3 version only read the part before the `#`, so typing it on the end of an open notebook's address did nothing.

## 7.8.3 (29 Nov 2026): touch diagnostics
### Added
- `?debug=touch` on the address shows a small panel (`touch-debug.js`) with the live touch state (pointers, touches, scroll, the browser's own zoom) and a rolling log of pointer, touch, wheel, scroll and zoom events with a Copy log button, to debug a pinch that misbehaves on a real device. Off unless asked for (remembered until `?debug=off`); records no notebook content. X16 checks it stays off by default.

## 7.8.2 (29 Nov 2026): pinch zoom by the real finger spread
### Fixed
- **Pinching was wrong when the fingers landed one after the other.** The second finger's arrival started the pinch from the first finger's *original* touch position, not its current one, so the first change in span was measured against a wrong distance and the zoom jumped in size and place. A real pinch nearly always starts this way; the tests that dispatched both fingers at once never did. X15 lands one finger, drags it, then lands the second: on 7.8.1 a 2.20× spread zoomed 1.68×, now 2.20× with the point under the fingers within 0.5%.
- A touch that ended where the page never heard of it could stay remembered as a second finger and turn the next single touch into a pinch. The first finger of a new touch now clears anything left over, a finger lifting anywhere is forgotten, and `setPointerCapture` failing for a finished pointer no longer throws.

## 7.8.1 (29 Nov 2026): PDF pages export with your writing
### Fixed
- **A PDF page with writing on it exported as the writing alone.** The print engine drops the PDF page canvas underneath an ink canvas drawn over it (pages without writing have no ink canvas, so they were fine). While printing, the ink and highlighter tiles now use `mix-blend-mode: multiply`, which keeps both. X14 prints a PDF notebook with writing on page 1 and rasterises the result: on 7.8 the page had 340 dark pixels against 1496 on a plain page; it is now level with a plain page.

## 7.8 (29 Nov 2026): steadier pinch, quieter laser, lighter PDF export
### Fixed
- **Pinch jumped to another page.** Each finger kept its own zoom anchor, so when one finger moved first the anchor shifted and the view ended up elsewhere. The two fingers now share one anchor taken at the start of the pinch and it is cleared once fewer than two fingers remain (X6 moves one finger at a time).
- **The laser drew with a finger while Fingers was set to Scroll.** It now ignores touch unless Fingers is Draw (P27).
- **PDF export all white.** Print canvases are now sized to a total memory budget (about 28 million pixels across all pages, width capped at 1900px) and the empty ink layer on PDF pages is not drawn at all. This is a hypothesis about browser canvas limits; it could not be reproduced in headless Chromium.
### Improved
- The laser's glow is softer (outer layers fainter, white core thinner) and the hover dot is smaller.

## 7.7 (29 Nov 2026): smarter graph fit, steadier pinch, vertical strip fixes
### Fixed
- **Pen and finger could not drag the vertical sliders** in the tool strip (7.6 regression, caught by P19): the slider driver followed only sideways movement. It now follows y for vertical sliders (`pen-touch.js`).
- **Pinching moved the whole document.** Only the canvas had `touch-action: none`; the infinite canvas allowed `pan-y` and the areas around the paper allowed the browser's own pinch-zoom, which slid the entire page, header and toolbar included. While editing, `body` is `pan-x pan-y` (no pinch-zoom) and every page area is `none`; the Library keeps the browser's zoom (X13).
- **Graph auto-scaling.** `fitGraphRanges` kept a fixed x window of −6 to 6. It now also looks for roots (real sign changes only) and turning points within ±300 and, when there are a few outside the usual window, frames them (x² − 4000, (x − 30)², x² − 40x + 300); a function defined only for positive x (ln x, √x) fills the view; the narrow-to-key-points step no longer squeezes a gentle curve (0.01x²) into a line; a wave keeps the usual window (X12).
- **PDF export:** page preparation retries a page whose image fails to decode, falls back to the plainly loaded image, reports pages that still cannot be prepared, loads three at a time, and the print canvases stay within a memory budget (about 45 million pixels across all pages) so a long PDF does not come out with later pages blank.
### Improved
- Vertical strip: the pen style picker is centred (the labelled controls' two-column grid left it off-centre and overflowing), the Select strip's *Quick convert* has an icon, and the divider above selection commands is a line above them rather than beside.

## 7.6 (29 Nov 2026): a real vertical tool strip, taps deselect, higher derivatives
### Changed
- **Vertical tool strip** (replaces 7.5's stacked block). Beside a side toolbar the options are a slim strip designed for a column: Pen/Highlighter, Whole stroke/Precision and Object/Lasso as icon-only stacked switches (the words stay for screen readers); colours in two columns with the wheel below; sliders stand up (`writing-mode: vertical-lr`) with the value beneath; the pen style picker shows only its stroke sample; Auto-lock and Snap to grid are a box with a short label under it; selection commands are icon-only; the close button is a small × at the top. The pen strip is 66px wide, the eraser 70px. Markup gained icons in the eraser switch and wrapped labels so they can be hidden (X10, X8, T6).
- Printing: the print state (all pages drawn, print sizing) now stays until the next real use of the page after `afterprint`, because the browser can rebuild its preview from the page afterwards (changing paper or margins) and the screen view had already come back, leaving only nearby pages drawn. Printed ink is drawn about 2400px across for notebooks up to 8 pages (was 2×), stepping down for longer ones (X11).
### Added
- **Higher derivatives**: Maths actions → Differentiate has an *Order* choice from the 1st to the 10th derivative; each step is simplified, it stops at zero, and the result is labelled (M18).
- **Tap to deselect**: a finger tap on empty page clears the selection (a drag still scrolls and keeps it) (X9).
### Tests
- X6 (pinch), X7 (cursor), P27 (the laser writes with a finger when Fingers is Scroll; it already did, now it is checked).

## 7.5 (29 Nov 2026): calmer pinch, smaller cross, vertical options
### Fixed
- **Pinching scrolled the page.** Each finger's movement was applied as a pan as well as the zoom, so the page followed the fingers (the point under them drifted by 13% of the page width in a test). A pinch now only zooms, around the point between the fingers when it began, and the finger left on the screen afterwards does not scroll or glide (X6).
### Changed
- **Hover cursor**: the page cursor is a small thin cross with a light halo (a data-URI cursor, set through `--page-cursor` because the editor sets the cursor per tool), not the system crosshair, which is large when a pen hovers (X7).
- **Tool options beside a side toolbar are a column.** For Pen/Highlighter, Eraser, Select and Laser: blocks stack, colours form a grid, sliders and dropdowns fill the width with their labels above, the close button moves to the top right, and the panel scrolls if the screen is short. Top and bottom toolbars keep the horizontal strip (X8).

## 7.4.2 (29 Nov 2026): stay signed in through a reload
### Fixed
- Signing in to Google looked like being signed out straight away: the access token was kept in memory only, so any page reload (a refresh, or the page reloading for an update) dropped it. It is now kept in session storage for the tab (gone when the tab closes, and Google ends it after about an hour), and automatic sync resumes after a reload (D10).
- When Google rejected a request (HTTP 401) the app only said "your sign-in ended". It now keeps and shows what Google replied and which request it was, in Settings → Account (D11). Loading the photo and name uses a plain request, so a problem there can never end the sign-in.
### Changed
- The Drive module's note about the token ("memory only") now says it is kept for the tab (decision 0013).

## 7.4.1 (29 Nov 2026): palm rejection moves to Labs
### Changed
- **Palm rejection is a Labs feature, off by default.** Settings → Labs has a *Palm rejection* switch with *Palm rejection strength* and *Touch guard after pen lifts* beneath it; they left the Pen section. Fingers always scroll and zoom unless you turn it on, so a touchscreen that reports wide fingertips can no longer lose scrolling to it (P26, P25). Switching Labs off pauses it and remembers the choice, like the other Labs features.

## 7.4 (29 Nov 2026): touch fixed, printing fixed, Account tab, Black theme
### Fixed
- **Fingers could not scroll or pinch with palm rejection on Strong** (reported from the Yoga 7). A contact wider than a fixed 25px (Strong) or 49px (Balanced) counted as a palm, and Windows touchscreens report fingertips that wide. Size is now judged against the fingers this screen reports (an average of accepted touches, with a floor of 120px on Strong and 170px otherwise), a hovering pen no longer counts as writing, and a pen that left without lifting no longer blocks touch (P25).
- **PDF export left pages blank.** Printed pages are now sized from the sheet's own height (`100vh` in print) and the page proportions, so one notebook page is exactly one sheet on A4, Letter, A5 and other paper whatever the on-screen layout (X3). Every page of an open PDF notebook is loaded in the background (compressed, decoded only when drawn), so printing from anywhere, including the browser's own Print command, has all the pages and not only the visible one (X5).
- Sync problems were hidden behind "Everything is up to date". The message now says how many notebooks failed and what Google replied; the Account tab keeps showing the last problem.
### Added
- **Account tab** in Settings: Google name and photo (from the Drive API, so no new permission), Sign in / Sign out, Sync now, automatic sync switch, Backup (download, restore from file, snapshots in Drive), Manage access in Google, Delete everything _notes keeps in Drive. The backup and Drive rows moved here from Notes, as rows like the rest of Settings.
- **Library account button** at the bottom right: a sign-in icon, then your Google photo, with a small menu (Sync now, Account settings, Sign out, Reconnect). A dot shows when sync is paused. New icons from Phosphor: user, cloud, link.
- **Black** palette (true black, OLED): text 8:1 or better.
- A notebook made without a name is **Untitled notebook 1, 2, 3 …** (the lowest number not in use) (N7).
### Improved
- Newly imported PDF pages are stored at up to 3× the page width (was 1.5–2×), so they stay crisp when zoomed. Older imports keep their resolution; re-import to sharpen.
- Equation and Graph dialogs start with the keypad folded behind a *Maths keypad* button (remembered on this device); the keypad toggle, Cancel and Close use regular weight; the action picker is a row of pills; typing LaTeX in Maths input says so instead of "check the brackets".

## 7.3 (29 Nov 2026): Read like Focus, drag to place, version chip, glowing laser
### Changed
- **Read** hides the notebook header as well as the toolbar, as Focus on writing does. The Reading pill now shows the page number, a Library button and Edit; Escape returns to writing (U1).
- **Manual placement**: the next press on the page picks the preview up, dragging moves it and letting go places it; the Place button is gone. A tap places at the tap, arrow keys nudge and Enter places, Escape or Cancel gives up. A pasted selection uses the same flow when placement is manual (Settings → Notebook); with automatic placement it still lands beside the original (U2, P17).
- **Version history** is a chip beside the `_notes` wordmark in the Library and in a notebook; it opens the Version log. The notebook menu item is now just *Guide* (U3).
### Improved
- The **laser** is a glowing beam: a wide soft halo, a nearer halo, the coloured core and a white-hot centre, drawn as layered strokes (no blur filter, so it stays smooth and cheap). The hover dot glows too (P22).
### Tests
- The Place-button clicks in earlier checks were replaced by tapping, dragging or Enter.

## 7.2 (29 Nov 2026): sync between devices
Signing in with Google only made backups before; a second device never received the first's notebooks (decision 0013).
### Added
- **Sync.** Signing in on a second device pulls the first device's notebooks, then sends the ones only it has. After that, sync runs shortly after you save, when you return to the tab and every two minutes, and on **Sync now**. Notebooks are compared by fingerprint (content, not clocks). Only changed on one side: it follows. Changed on both: both are kept (the other device's version becomes "… (from another device)"). A notebook open in the editor is not replaced until you leave it. Notebooks nobody has written in are not copied.
- **Deleting follows.** Moving a notebook to Recently deleted on one device does the same on the others; deleting it for good removes it from Drive and moves it to Recently deleted elsewhere.
- PDF pages and images travel as their own files, uploaded once, so editing a notebook does not re-send its PDF.
- **Sync paused · Reconnect.** Google's sign-in lasts about an hour and cannot be renewed silently by a website. The app remembers that you signed in, pauses, and shows a prompt with a Reconnect button instead of looking signed out.
### Changed
- Back up / Restore in Settings are now *Save a snapshot* and *Restore the latest snapshot* (the whole library as one file, newest three kept), beside sync.
- Fingerprint, export, apply and keep-both helpers for sync live in `editor.js` (`NotesBackup.sync`); `drive.js` holds the Google side.

## 7.1 (29 Nov 2026): touch scrolling, steady pages, PDF export
### Fixed
- Fingers did not scroll on a touch laptop: the default, *Automatic*, let fingers write until a pen had been detected. Fingers now scroll and zoom by default and only the pen writes; the Fingers setting is *Scroll* or *Draw*. A saved *Automatic* becomes *Scroll*.
- The horizontal (book) layout twitched when the screen showed scrollbars: the page is sized to the screen height, and a 1px sideways overflow made a scrollbar appear, which cut the height, which resized the page, which removed the overflow. Book and spread layouts no longer show native scrollbars (wheel, touch, pen, keys and the Pages panel scroll them). The tests had hidden scrollbars, which hid the bug; a new check runs with scrollbars visible (X1).
- Exporting or printing a PDF notebook bled pages onto the next sheet (a 3-page PDF printed as 14 sheets). Each printed sheet is now A4-shaped and exactly one page tall, with the stack scaled to fit, so every page starts at the top of its own sheet (X3).
- PDF pages showed square corners inside the rounded page; the PDF layer now has the page's radius (X4).
- While customising the toolbar the cells were spaced differently from the normal toolbar; Customise had an extra 2px margin on a side toolbar. Every cell is now 4px apart (T16, T12).
### Improved
- A finger flick keeps gliding and slows down, like native scrolling (X2).

## 7.0 (29 Nov 2026): Google Drive backup and restore
Added at the owner's request; how notebooks are stored in the browser is unchanged (decision 0013).
### Added
- Sign in with Google (Settings → Notes → Google Drive) to back up to a hidden app folder in your own Drive (scope `drive.appdata` only). The newest three backups are kept; a new one is confirmed in Drive before any older one is deleted. Nothing contacts Google until you press Sign in.
- Restore from Google Drive and Restore from a backup file. Restoring only adds notebooks that are not already here (with their PDF pages, images and folders); an existing notebook is never overwritten. A file that is not a backup is refused with a message and changes nothing.
### Changed
- The file backup is built by the same code as the Drive backup (`buildBackup`); its output is unchanged.
- Notebook loading uses a named `normalizeNote`, shared with restore.

## 6.10.1 (28 Nov 2026): clean page gaps, an even toolbar
### Fixed
- Vertical notebooks: the page stack's hairline and shadow wrapped all pages together, so a line ran down through the gap between pages and the large shadow pooled in it as a dark band (most visible in Midnight). The stack is now transparent and each page has its own hairline and a lighter lift.
### Changed
- The toolbar's group spacers are gone: every icon, Undo, Redo and Customise included, is 4px from the next in every placement. Groups are still named for screen readers, and the spacers return while customising.

## 6.10 (28 Nov 2026): a tidier interface
A last UI pass at the Yoga 7's two orientations (1280×800 and 800×1280), checked for controls whose text wraps or is cut off.
### Fixed
- Long choices in Settings wrapped onto two lines inside their dropdown ("Always scroll and zoom"). Fingers is now *Automatic / Scroll / Draw* and Toolbar position *Automatic*, each with a note explaining it; the two-page layout is called *Two pages*. Saved values are unchanged. A dropdown's chosen value can no longer wrap anywhere in the app; a value too long ends in an ellipsis.
- Fingers sat on its own between two Settings groups; it now leads *Pen feel and touch protection*.
- In portrait (561–960px wide) the notebook name and save status were cut off ("Untitled note…", "Unsort…"). The cover thumbnail steps aside and the page controls tighten at those widths.
- With the toolbar on the side, Shapes and Maths opened above their tool and could cover the header. They now open beside the toolbar, level with the tool, below the header.
- "Right triangle" wrapped in the Shapes menu; the menu is slightly wider and shape names stay on one line.
### Changed
- The blank-page Equation, Graph and Table buttons use the regular weight, like other secondary buttons.

## 6.9 (28 Nov 2026): overhaul batch 6, offline, What's new and accessibility
### Added
- _notes works offline after the first visit and can be installed as an app: a web app manifest with icons, and a service worker that keeps the app's own files (never your notebooks) (decision 0012).
- What's new: the first launch after an update shows the newest release once, taken from the version log. First visits show nothing.
### Fixed
- Accessibility: the Library's main area sat inside another landmark, and the toolbar used a role its element does not allow. axe-core now reports no violations on the Library, the notebook, Maths actions or Settings, in Paper and Midnight (`docs/audit/a11y.md`).
### Improved
- Numbers that change in place (page counter, zoom, counts, readouts) keep their width; headings break into even lines and paragraphs avoid a lone last word; crisper text on macOS.

## 6.8 (28 Nov 2026): overhaul batch 5, improvements
### Improved
- Placing an equation shows the equation itself, typeset at the size it will have, instead of the word "Equation". New equations land at the size the dialog previewed them, and the corner handles scale them (B11, M10).
- Paste lands straight away just beside the original (a little further each time), already selected so you can drag it; if the original is on another page it lands in view. There is no separate Place step (B10).
- The text font list is grouped into *Same on every device* (the bundled fonts) and *From this device* (system fonts that may look different elsewhere) (B12). Existing text keeps its font.
- The maths engine (math.js, about 650 KB) loads the first time it is needed: in idle time once a notebook is open, or when a maths dialog opens or a graph is drawn. Browsing the Library no longer loads it (`site/engine.js`, R6).
### Fixed
- A graph drawn before its data was ready could throw an error while sizing its labels; such graphs now wait and draw themselves.

## 6.7 (28 Nov 2026): toolbar, layout and maths for a laptop used both ways
### Changed
- Toolbar position has a new default, *Automatic*: on the left in landscape, at the bottom in portrait, following the laptop as it turns. Tool options open beside a side toolbar, next to the tool. A position you chose before (top, left or right) is kept (decision 0011).
- The toolbar shows icons only. The small carets and the | dividers are gone; groups are separated by space. *Show tool names under icons* (Settings → Toolbar) names every tool.
- New icons throughout: Phosphor Light, finer lines that suit the Library's serif type (`tools/icon-sprite.py`, MIT licence in `site/vendor/phosphor/`).
- Graphs resize in proportion from any handle, so the plot always fills the card.
### Improved
- Snap to grid also snaps resizing from a side or a corner, and has a switch in Select's options as well as in Shapes and Settings.
- The notebook header is slimmer on short landscape screens.
- Maths actions, Equation and Graph dialogs: regular-weight labels, flat panels without gradients, a calmer keypad, the five actions as one segmented control, a live preview of the expression you type, and Open in Equation or Graph after the result.
- Graph readouts round to four significant figures (turning points showed six).
- The page menu's Bookmarks filter and page shortcuts are small pills.
- CHANGELOG: one entry per version from 6.0 on (they had been grouped).

## 6.6 (28 Nov 2026): pen and touch, from testing on a Lenovo Yoga 7 2-in-1
### Fixed
- Fingers drew instead of scrolling. A new Fingers setting (Settings → Pen) defaults to *Scroll once a pen is used*: after the first pen contact, fingers scroll and zoom and only the pen writes, so a resting palm cannot draw either (decision 0010).
- Sliders stopped after the first touch of a pen or finger (for example the graph's a, b and c). Every slider now follows a pen and a finger (`site/pen-touch.js`).
- Opening Maths actions, an equation or a graph with a pen or finger brought up the on-screen keyboard. Focus now goes to the dialog until you tap a field.
- Hold to snap a shape failed when the pen drifted on glass. Small drift (8px for a pen) now counts as holding still.
- Print or save PDF left out PDF pages that had not been scrolled into view. All PDF pages are loaded before printing, from the menu and from Ctrl+P, and print at up to 2× resolution.
- The infinite canvas showed the desk colour, a page edge and no grid (a shared rule from 6.1 overrode its paper). It is paper with a grid everywhere again.
- The Labs switch took three clicks to turn off and cleared your choices. It now pauses the chosen features in one click and remembers them.
- Handwritten "sinx", "sin²x", "x sin x", "sec x", "arcsin x" and similar now convert to functions (`\sin x`), not letters.
### Improved
- New PDF imports are stored at the screen's sharpness (1.5× to 2×), so they stay crisp when zoomed. Pages imported before stay as they were; import the PDF again to sharpen them.
- The laser draws a smooth curve from every pen sample, has a Width slider like the pen, and no longer glows.
- MathJax and pdf.js are bundled in `site/vendor/`, so equations and PDFs work offline and without a CDN. (Text recognition for scanned PDFs, a Labs feature, still downloads on first use.)
- Phones: the notebook header keeps the title readable (Read, Find an action and Settings move into the notebook menu), the blank-page prompt fits on one line, and the pen style is no longer cut off.
- Customise toolbar uses the full width, so tools wrap into rows instead of a tall column on narrow screens.
- The guide's sections are tabs (underline, arrow keys).
- Tests: the suite runs six configurations, adding the Yoga 7 in landscape and portrait with touch, and nine checks driven by real pen and touch input.

## 6.5 (28 Nov 2026): overhaul batch 3, UX and copy
### Added
- Reorder pages in the Pages panel: drag a thumbnail (or its grip on touch screens), or press Alt+↑ or Alt+↓. Everything on the page moves with it; Undo puts it back (decision 0009).
### Improved
- The notebook menu opened from the Library shows only what belongs to that notebook (no Guide item).
- Library search shows a clear focus ring, like the other search fields.
- The notebook screen has a heading for screen readers (the visible title is an editable field).
- The laser's "fading ink" message only appears when its options do not open, since the options already show the mode.
- Wording across the app: confirmations say what happens and how to undo it ("Delete notebook", "…move to Recently deleted, where you can restore them"); "note" is now "notebook" in messages; "Reset workspace controls" is now "Reset toolbar settings"; error messages say what to do next.
- The guide matches the app: toolbar, tool options, three page layouts, the Pages panel, the Library's buttons and Labs. It had described the Main dock, a sidebar and "In testing", and once called the app Mathpad.
### Fixed
- The Labs note said "Writing or Maths"; the mode is called LaTeX everywhere else.
### Removed
- The Colour rows in the notebook and folder menus. They coloured a sidebar that no longer appears, so they changed nothing. The saved colours are left as they are.

## 6.4 (28 Nov 2026): overhaul batch 2, code quality
### Fixed
- Hide toolbar (··· menu or F8) did nothing since 6.0, because toolbar.css set `display: flex` and beat the older hide rule. It now hides and restores the toolbar. The menu item said "Hide Main dock" until opened; it now says Hide toolbar.
### Changed
- Module split (decision 0008). `app.js` is now `editor.js`. The Library moved out of `studio.js` into `library.js`. 63 pure functions moved out of the editor into `stroke-geometry.js`, `graph-maths.js`, `math-calculate.js` and `ink-reading.js`.
### Removed
- The Arrange Main dock styles, 117 older toolbar rules that toolbar.css overrode, and 72 other selectors that nothing used. The toolbar rules still in use (placement, folding, label hiding) moved into toolbar.css.
- The superseded Toolbar shortcut setting and its hidden toolbar button. The saved preference is left as it is.
- Three unused functions (`clearPdfCacheForNote`, `inkOffset`, `paperOffset`).
- Duplicate `[hidden]` rules, the reduced-motion rule (repeated in four stylesheets) and four `!important` specificity hacks. Reduced motion is now one block in `ui.css`.
### Improved
- Every empty `catch` outside storage says why it falls back.
- Test tooling: deterministic screenshots of every screen and toolbar placement, a pixel diff (`visual-diff.py`), and a computed-style diff for the toolbar (`style-diff.mjs`).

## 6.3 (28 Nov 2026): overhaul batch 1, bugs and failing checklist items
Found by the new browser suite (`tests/browser/`), run at 1440px and 820px in Paper and Midnight against the 6.2.1 baseline. See `docs/audit/TEST-LOG.md`.
### Fixed
- Browser Back left the site. The address now follows the library view, folder, notebook and page (`#library`, `#folder=…`, `#note=…&page=N`), with pushState for moves you make and replaceState for restores (decision 0006).
- Pressing Escape in a text box threw away what you had typed. It now keeps the text and closes the box.
- A sticky note placed with Place lost its text, because placement moved focus back to the canvas while you were typing.
- The Continue writing row showed in Recently deleted.
- Settings opened on whichever tab was last used instead of All settings.
- The second-notebook picker started on the first notebook in the list, not the most recent one.
- Library header buttons wrapped onto two lines at 820px. The 375px folder strip gave no sign that it scrolls (it now fades at the edge).
- Header controls were 32 to 40px on touch screens. They are now 44px.
### Improved
- Read only mode shows a persistent Reading pill with an Edit button, replacing a toast that vanished.
- The page menu is split into Go to page and This page. Delete this page comes last and is still confirmed. "Add a page after this one" is now "Add a page at the end", which is what it did.
- Toolbar tools sit in labelled Writing, Insert and View groups (`role="group"`). The toolbar uses a roving tabindex, so arrow keys, Home and End move between tools.
- Headings typed in the default font use the serif, matching the dialog titles.
### Changed
- One Labs switch turns all experimental features on or off. The section was called Experimental (decision 0007).
- All asset URLs share one cache-busting release number (`?v=6.3`).

## 6.2.2 (28 Nov 2026)
### Fixed
- The equation box pinned its text to the top edge (a shared field rule overrode its padding). The text is centred and the box grows with each line.

## 6.2.1 (28 Nov 2026)
### Changed
- Every entry in the version log follows one layout: a summary, then topics. Versions and topics share one arrow.
### Fixed
- The guide's sticky heading had lost its background, so scrolled text showed through.
- Icons used five sizes (15 to 22px); they now use two (17px and 20px) and one stroke weight.

## 6.2 (28 Nov 2026)
### Changed
- The notebook uses the library's design: 8px corners, hairline borders, regular text weights, the italic `_notes` wordmark and bordered round header buttons. The notebook had used its own rounder, heavier style and felt like a different app.
### Fixed
- Dialog backdrops were tinted with the ink colour, which is light on dark palettes, so they came out white. They now use the palette's veil with a 4px blur.

## 6.1.1 (28 Nov 2026)
### Fixed
- Page and toolbar shadows glowed on dark palettes; shadows are now always dark there.

## 6.1 (28 Nov 2026)
### Changed
- One design system for the notebook: tokens for space, type, radius, control size, elevation and motion (`site/ui.css`, `DESIGN.md`). Older stylesheets moved into a low-priority cascade layer (`site/legacy.css`).
### Fixed
- Colour fills left a pale halo and then broke thin outlines. Fills are now painted behind the ink and grow one pixel into the soft edge of the stroke.

## 6.0.3 (28 Nov 2026)
### Fixed
- Colour fills stopped short of the outline, leaving a pale gap. The fill now grows into the soft edge of the stroke.

## 6.0.2 (28 Nov 2026)
### Fixed
- Dragging the colour wheel button dropped the stored automatic ink instead of the colour it showed (white showed, dark dropped on Midnight).

## 6.0.1 (28 Nov 2026)
### Changed
- Tool options open as soon as you pick a tool (Settings → Toolbar can turn this off).

## 6.0 (28 Nov 2026)
### Changed
- The toolbar is customised in place (Customise, drag, ×, tray, Reset toolbar), replacing Arrange Main dock. Undo and Redo are pinned at the end; tools that do not fit move into More automatically.
- The library leads with your notebooks: a Continue writing row, larger covers, Unsorted always visible.
- One name for things: notebook, toolbar, tool options, second notebook.

## 5.3.6 (28 Nov 2026)
### Changed
- The site moved from `site.zip` plus `site-overrides/` into plain files in `site/`, published as they are, so every change can be reviewed in GitHub.
