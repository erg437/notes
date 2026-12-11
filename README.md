# _notes

A maths notebook that runs in your browser. Write by hand with a pen, mouse or finger, and mix handwriting with typed text, equations, graphs, tables, shapes and PDFs.

**Use it:** https://erg437.github.io/notes/

Notebooks are saved on your device. Signing in with Google to sync between devices is optional and still in progress.

## What it does
- **Library:** covers, folders, pinning, search and Recently deleted.
- **Notebooks:** vertical, horizontal, two-page book and infinite canvas, on A4, Letter or phone paper.
- **Writing:** pens, highlighter, erasers, shapes, sticky notes and a laser pointer.
- **Maths:** an equation editor, graphs, tables, solving, simplifying and calculus, and handwriting recognition that turns writing into maths.
- **Toolbar:** arrange it yourself, and put it at the bottom or on a side.

## Run it
There is no build step. Serve the `site/` folder with any static server:

```bash
python3 -m http.server 8000 -d site
```

Then open http://localhost:8000/.

## Where things are
```
site/                the app, and the folder that gets published
  index.html         every screen and dialog
  editor.js          notebooks, tools, pages and dialogs
  studio.js          the shell: Pages panel, settings, addresses
  library.js         the Library
  toolbar.js/.css    the toolbar
  overview-map.js    the overview map on the infinite canvas
  notebook-storage.js  saving notebooks on this device
  drive.js           Google sign-in and sync
  handwriting.js, recognition/   handwriting recognition
  ui.css             design tokens and shared styles
tests/browser/       Playwright tests
tests/unit/          Node-only checks of the ink maths (`node tests/unit/geometry.test.cjs`)
docs/                decisions and audits
DESIGN.md            the design rules
CHANGELOG.md         what changed and why
```

## Working on it
- Edit files in `site/`. Every push to `main` publishes the site through `.github/workflows/pages.yml`.
- Run the tests before a release: `tests/browser/all.sh http://localhost:8110/site/ my-run` (see `tests/browser/` and `docs/audit/TEST-HISTORY.md`).
- Each release needs a version log entry in `site/index.html` (the newest has `open`), a `CHANGELOG.md` entry, the `?v=` number updated in `site/index.html` and `site/legacy.css`, and `VERSION` in `site/sw.js`.
- Number a release by its size: X.0 for a big one, X.1 for a smaller one, X.X.1 for a tiny fix (`docs/VERSIONS.md` has the rule and the history).
- Use the tokens in `site/ui.css` and the rules in `DESIGN.md` for interface changes.
