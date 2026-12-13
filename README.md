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

## Studying with a pen

- Try **Settings → Pen → Test pen and touch**. Check how the browser detects your pen tip, side button and fingers, then adjust the stabiliser while writing on the temporary pad.
- Open **Pen → ★** to save up to four pens or highlighters. Tap a sample or use **1–4** outside a text field. Saved pens are specific to this browser.
- Under **Settings → Display → Toolbar**, set your writing hand and choose Automatic. In landscape the dock moves opposite that hand. In portrait it moves to the bottom.
- Give a page a title in the page menu. Press **Ctrl+F** or **⌘F** to search typed notes, equations, tables and extracted PDF text. Enter **#12** to jump to page 12. Handwritten strokes and image-only pages need to be converted before text search can find them.
- In **Convert → Maths**, check the result and tap a proposed change to correct one symbol. Undo reverts that change before insertion.
- In **Maths actions → Differentiate**, plot the derivative or set it equal to zero. On a function graph, open **Sign test**, drag the centre and compare the function, slope and second derivative at three points. Insert the samples as an editable table. Three samples alone cannot prove what happens across an interval.
- Use the app’s **Print** command or **Ctrl+P** / **⌘P** for long PDF notebooks. This prepares all the pages before the print dialog opens. The browser’s own menu can start printing before distant pages have loaded.
- The save indicator shows local saves separately from Drive progress. Automatic sync retries after reconnecting. If your open notebook has a remote edit, return to the library to let sync finish. When both versions changed, check the copy from the other device.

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
tests/unit/          Geometry and study checks (`node --test tests/unit/*.cjs`)
docs/                decisions and audits
DESIGN.md            the design rules
CHANGELOG.md         what changed and why
```

## Checking a change

With Playwright and Chromium installed and the server running, use the following commands from the repository root.

```bash
node --test tests/unit/*.cjs
node tests/browser/run.mjs --base http://localhost:8000/ --label study --quick --only W1,W2,W3,W4,W5,W6,W7,W8,W9,W10,D13,D14
```

Use `--config 4` for Yoga landscape or `--config 5` for portrait in place of `--quick`. The Drive checks use an in-memory service. Tests marked once run only in the first configuration. Set `NOTES_CHROMIUM` to use an existing Chromium executable.

## Working on it
- Edit files in `site/`. Every push to `main` publishes the site through `.github/workflows/pages.yml`.
- Run the tests before a release: `tests/browser/all.sh http://localhost:8110/site/ my-run` (see `tests/browser/` and `docs/audit/TEST-HISTORY.md`).
- Each release needs a version log entry in `site/index.html` (the newest has `open`), a `CHANGELOG.md` entry, the `?v=` number updated in `site/index.html` and `site/legacy.css`, and `VERSION` in `site/sw.js`.
- Number a release by its size: X.0 for a big one, X.1 for a smaller one, X.X.1 for a tiny fix (`docs/VERSIONS.md` has the rule and the history).
- Use the tokens in `site/ui.css` and the rules in `DESIGN.md` for interface changes.
