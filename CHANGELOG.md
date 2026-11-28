# Changelog

All notable changes to _notes. Each entry says what changed and why, grouped under Fixed, Improved, Changed and Removed. The in-app version log (Guide → Version log) has the user-facing summary of each release.

## 5.7 (28 Nov 2026): overhaul batch 1, bugs and failing checklist items
Found by the new browser suite (`tests/browser/`), run at 1440px and 820px in Paper and Midnight against the 5.6.1 baseline. See `docs/audit/TEST-LOG.md`.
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
- All asset URLs share one cache-busting release number (`?v=5.7`).

## 5.6.2, 5.6.1 and 5.6 (28 Nov 2026)
### Changed
- The notebook uses the library's design: 8px corners, hairline borders, regular text weights, the italic `_notes` wordmark and bordered round header buttons. The notebook had used its own rounder, heavier style and felt like a different app.
- Every 5.x entry in the version log follows one layout: a summary, then topics. Versions and topics share one arrow.
### Fixed
- Dialog backdrops were tinted with the ink colour, which is light on dark palettes, so they came out white. They now use the palette's veil with a 4px blur.
- The guide's sticky heading had lost its background, so scrolled text showed through.
- The equation box pinned its text to the top edge (a shared field rule overrode its padding).
- Icons used five sizes (15 to 22px); they now use two (17px and 20px) and one stroke weight.

## 5.5.1 and 5.5 (28 Nov 2026)
### Changed
- One design system for the notebook: tokens for space, type, radius, control size, elevation and motion (`site/ui.css`, `DESIGN.md`). Older stylesheets moved into a low-priority cascade layer (`site/legacy.css`).
### Fixed
- Colour fills left a pale halo and then broke thin outlines. Fills are now painted behind the ink and grow one pixel into the soft edge of the stroke.
- Page and toolbar shadows glowed on dark palettes; shadows are now always dark there.

## 5.4 to 5.4.3 (28 Nov 2026)
### Changed
- The toolbar is customised in place (Customise, drag, ×, tray, Reset toolbar), replacing Arrange Main dock. Undo and Redo are pinned at the end; tools that do not fit move into More automatically.
- The library leads with your notebooks: a Continue writing row, larger covers, Unsorted always visible.
- Tool options open as soon as you pick a tool.
### Fixed
- Dragging the colour wheel button dropped the stored automatic ink instead of the colour it showed (white showed, dark dropped on Midnight).

## 5.3.6 (28 Nov 2026)
### Changed
- The site moved from `site.zip` plus `site-overrides/` into plain files in `site/`, published as they are, so every change can be reviewed in GitHub.
