# 0012 Offline app and What's new

Date: 28 Nov 2026 · Status: accepted

## Context
The checklist asks for a web app manifest and service worker, MathJax and PDF.js bundled for offline use (done in 5.9), and a "What's new" launch page. Storage and backup of notebooks are out of scope and must not change.

## Decision
- **Manifest** (`site/manifest.webmanifest`) with the app name, standalone display, the Paper colours and icons generated from the favicon (192, 512, maskable 512, Apple touch 180) so _notes can be installed from the browser.
- **Service worker** (`site/sw.js`) caches only the app's own files, in caches named `notes-app-<version>` and `notes-runtime`. Notebooks stay in the browser storage they always used. At install it reads `index.html`, the stylesheets and the font list to find the app shell, so there is no file list to maintain. Pages are fetched network first (updates arrive when online); other files come from the cache first, and large files used on demand (the 20 MB handwriting model, MathJax extensions) are cached the first time they are used. `VERSION` in `sw.js` is bumped with each release so old app caches are deleted.
- **What's new** opens once on the first launch after an update. Its text is read from the newest version log entry, so there is one source. A first visit shows nothing. The last version seen is kept under `_notes-seen-version` in local storage (a display preference, not notebook data).

## Consequences
- Each release now bumps three things: the `?v=` numbers, `VERSION` in `sw.js`, and the version log entry (README → Deployment).
- The first visit after this release downloads the app shell once more in the background (a few MB; the model only when used).
