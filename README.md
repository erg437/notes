# _notes

_notes is a maths notebook that runs in the browser. You write by hand with a pen, mouse or finger, and mix handwriting with typed text, equations, graphs, tables, shapes and imported PDFs. It can read handwriting, solve and differentiate expressions, plot and inspect graphs, and turn handwriting into typed maths.

**Live site:** https://erg437.github.io/notes/

Your notebooks are saved in your own browser on your own device. Nothing is uploaded, and nothing in this repository contains anyone's notes.

## Features at a glance
- **Library:** covers, folders, tags, pinning, search, a Continue writing row and Recently deleted.
- **Notebook:** vertical, horizontal, two-page Book and infinite-canvas layouts; A4, Letter, landscape, square and phone paper; a Pages panel with bookmarks; a second notebook side by side; read-only mode.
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

## How the code is organised
```
site/
  index.html          markup for every screen and dialog
  app.js              the notebook editor: ink, objects, pages, maths, graphs, settings
  studio.js           the library, covers, Pages panel and preferences; mounts the toolbar
  toolbar.js/.css     the toolbar (see docs/decisions/0001)
  ui.css              design tokens and shared components (see DESIGN.md)
  legacy.css          older stylesheets in a low-priority cascade layer (docs/decisions/0002)
  app.css, studio.css, notebook-editor.css, workspace.css, themes.css   the older stylesheets
  palette.js, themes.css                 colour palettes
  book-turn.js, paper-*.js, ink-*.js     page turning, paper and ink geometry
  math-actions.js, graph-inspect.js      maths engine helpers and graph inspection
  handwriting.js, recognition/           on-device handwriting recognition (ONNX model)
  pdf-text.js, study.js, workspace-tools.js   PDF text, study tools, Find an action
  fonts/, covers/, vendor/               fonts, cover art, bundled libraries
tests/browser/        Playwright suite for the feature checklist
docs/                 audit, decision records and plans
DESIGN.md             the design system
CHANGELOG.md          what changed and why
```

## Tests
The suite in `tests/browser/` opens the real app in Chromium and checks each feature on the checklist at 1440px and 820px, in a light and a dark palette.

```bash
python3 -m http.server 8110 -d . &          # serve the repository root; the app is at /site/
tests/browser/all.sh http://localhost:8110/site/ my-run
```

Results go to `tests/browser/results/`; `docs/audit/TEST-LOG.md` records each run.

## Contributing notes
- Edit files in `site/`; that folder is what gets published.
- Use the tokens in `site/ui.css` and the rules in `DESIGN.md` for any interface change.
- Add a line to `CHANGELOG.md` and the in-app version log (Guide → Version log) for anything people will notice.
