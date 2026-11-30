# _notes

_notes is a maths notebook that runs in the browser. You write by hand with a pen, mouse or finger, and mix handwriting with typed text, equations, graphs, tables, shapes and imported PDFs. It can read handwriting, solve and differentiate expressions, plot and inspect graphs, and turn handwriting into typed maths.

**Live site:** https://erg437.github.io/notes/

Your notebooks are saved in your browser, with a larger local store for bigger libraries. Connecting Google Drive is optional and syncs them to its private app folder.

## Features at a glance
- **Library:** covers, folders, tags, pinning, search, a Continue writing row and Recently deleted.
- **Notebook:** vertical, horizontal, two-page Book and infinite-canvas layouts; A4, Letter, landscape, square and phone paper; a Pages panel with bookmarks where you drag pages into a new order; a second notebook side by side; a Reading mode.
- **Writing:** pen styles, highlighter, erasers, shapes, sticky notes, laser, colour drop into closed shapes, a zoomed writing strip and palm protection.
- **Maths:** an equation editor with a keypad, graph plotting and inspection (roots, turning points, tangents, areas), maths actions (calculate, simplify, solve, differentiate, integrate), handwriting recognition and conversion.
- **Toolbar:** customised in place, with Undo and Redo pinned at the end and automatic overflow into More.

## Run it locally
There is no build step. Serve the `site/` folder with any static server:

```bash
python3 -m http.server 8000 -d site
```

Then open http://localhost:8000/.

## Deployment
Every push to `main` runs `.github/workflows/pages.yml`, which uploads the `site/` folder to GitHub Pages. Pushing to `main` therefore updates the live site, so run the browser tests first.

For each release: add a version log entry in `site/index.html` (the newest one has `open`), add a CHANGELOG entry, set every `?v=` number in `site/index.html` and `site/legacy.css` to the new version, and set `VERSION` in `site/sw.js` to match so returning visitors get the new files. One change is a patch (5.11.1); several make a minor release (5.12).

## How the code is organised
```
site/
  index.html          markup for every screen and dialog
  studio.js           the shell: preferences, addresses and Back/Forward, Pages panel,
                      reading and focus modes, palettes and Settings; creates the Library
                      and mounts the toolbar
  library.js          the Library: shelf, views, folders, search, sorting, Continue writing,
                      and the cover dialog
  editor.js           connects notebook tools, objects, pages, selection, and dialogs
  ink-renderer.js     ink layers for editing, printing and page previews
  paper-viewport.js   page zoom anchors and the transition at the end of a pinch
  notebook-storage.js   local notebook metadata and library persistence
  notebook-assets.js    IndexedDB access for PDFs and images
  notebook-transfer.js  backup and Google Drive attachment formats
  toolbar.js/.css     the toolbar (see docs/decisions/0001)
  drive.js            Google sign-in, sync between devices and Drive snapshots (docs/decisions/0013)
  stroke-geometry.js  shape outlines, stroke widths and the eraser, lasso and selection hit tests
  graph-maths.js      graph ranges, fitting, zoom, roots, areas and implicit relations
  graph-renderer.js   prepares graph data and draws the SVG plot
  math-input.js       parses equation, graph and calculation input
  math-calculate.js   the maths actions (solve, d/dx, integrate, simplify) and their LaTeX
  ink-reading.js      tidies handwriting recognition results and orders the choices
  pen-touch.js        sliders that follow a pen or finger; no on-screen keyboard when a dialog opens by touch
  engine.js           loads the maths engine (math.js) the first time it is needed
  sw.js, manifest.webmanifest, icons/   offline support and installing the app (decision 0012)
  ui.css              design tokens and shared components (see DESIGN.md)
  legacy.css          older stylesheets in a low-priority cascade layer (docs/decisions/0002)
  app.css, studio.css, notebook-editor.css, workspace.css, themes.css   the older stylesheets
  palette.js, themes.css                 colour palettes
  book-turn.js, paper-*.js, ink-geometry.js   page turning, paper and pen geometry
  math-actions.js, graph-inspect.js      maths engine helpers and graph inspection
  handwriting.js, recognition/           on-device handwriting recognition (ONNX model)
  pdf-text.js, study.js, workspace-tools.js   PDF text, study tools, Find an action
  fonts/, covers/, vendor/               fonts, cover art, bundled libraries (math.js, MathJax, pdf.js)
tests/browser/        Playwright suite for the feature checklist
tools/icon-sprite.py  rebuilds the icon sprite from Phosphor (see the file for how)
docs/                 audit, decision records and plans
DESIGN.md             the design system
CHANGELOG.md          what changed and why
```

## Tests
The suite in `tests/browser/` opens the real app in Chromium and checks each feature on the checklist at 1440px and 820px in a light and a dark palette, and on the main device, a Lenovo Yoga 7 2-in-1, as a touch screen in landscape (1280×800) and portrait (800×1280). Pen and touch checks use real pen and touch input through the DevTools protocol.

```bash
python3 -m http.server 8110 -d . &          # serve the repository root; the app is at /site/
tests/browser/all.sh http://localhost:8110/site/ my-run   # six configurations in parallel
```

Results go to `tests/browser/results/`; `docs/audit/TEST-LOG.md` records each run (`node tests/browser/log.mjs <baseline> <latest>`).

For changes that should not change how anything looks, compare screenshots before and after:

```bash
node tests/browser/screens.mjs <url-before> before 1440 paper     # every screen and dialog
node tests/browser/toolbar-states.mjs <url-before> before 1440 paper   # each toolbar placement
# …the same with the new build into after/, then:
python3 tests/browser/visual-diff.py before after diff
```

The clock and random numbers are fixed, so identical builds give identical pictures.

## Contributing notes
- Edit files in `site/`; that folder is what gets published.
- Use the tokens in `site/ui.css` and the rules in `DESIGN.md` for any interface change.
- Add a line to `CHANGELOG.md` and the in-app version log (Guide → Version log) for anything people will notice.
