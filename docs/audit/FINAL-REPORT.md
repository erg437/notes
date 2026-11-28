# Overhaul final report (5.7 to 5.14)

28 Nov 2026. Baseline: 5.6.1 (commit 4f7e0b1). Plan: `docs/superpowers/plans/2026-11-28-complete-overhaul.md`.

## Releases
| Version | Batch | What it did | Full suite |
|---|---|---|---|
| 5.7 | 1, bugs | Back/Forward and addresses, Reading pill, page menu split, toolbar groups and arrow keys, one Labs switch, Escape and sticky-note fixes | 266 pass (4 configs) |
| 5.7.1 | 2, code quality | Dead CSS and code removed, module split (library.js, editor.js, toolbar.js + 4 helpers), Hide toolbar fixed | 271 pass |
| 5.8 | 3, UX and copy | Drag to reorder pages, copy pass, guide rewritten, tidier menus, editor heading, search focus | 275 pass |
| 5.9 | owner's Yoga 7 findings | Fingers scroll after pen use, sliders follow pen and finger, no keyboard on dialog open, hold-to-snap on glass, PDF print and sharpness, infinite canvas, Labs, sin x, smooth laser, MathJax and pdf.js bundled | 455 pass (6 configs) |
| 5.10 | 4, visual and layout | Automatic toolbar placement, icons only with optional names, Phosphor icons, no carets or dividers, resize snapping, proportional graphs, calmer maths dialogs, phone header | 480 pass |
| 5.11 | 5, improvements | Real-size equation ghost and preview-size insert, paste beside the original, grouped fonts, maths engine on first use | 487 pass |
| 5.12 | 6, bold ideas | Works offline and installs as an app, What's new after updates, accessibility fixes (axe: 0 violations), finishing details | 490 pass, 0 fail |
| 5.13 | final UI check | Settings choices on one line, no wrapping select values, full title in portrait, side-toolbar menus beside the bar, shape names on one line | 487 pass + 3 load flakes that pass on re-run |
| 5.14 | owner fixes | Clean gaps between pages in vertical notebooks; every toolbar icon evenly spaced | 488 pass + P20 load flake that passes on re-run |

## Test log
`docs/audit/TEST-LOG.md` lists every checklist item with its baseline and latest result in six configurations (1440 and 820 in Paper and Midnight; the Yoga 7 as a touch screen at 1280×800 and 800×1280). Latest run `v512`: all 95 checks pass.

| Area | Checks | Passing |
|---|---|---|
| Navigation and organisation | 7 | 7 |
| Toolbar | 15 | 15 |
| Notebook editor and pages | 16 | 16 |
| Pen, text, colour, laser and shapes | 23 | 23 |
| Maths, graphs, handwriting and PDF | 17 | 17 |
| Settings, themes and prompts | 7 | 7 |
| Responsive, accessibility, speed and offline | 10 | 10 |

History of every full run: `docs/audit/TEST-HISTORY.md`.

## Issues list
`docs/audit/ISSUES.md`: 70 items, 58 fixed, 8 improved, 4 left as they are, none open.

Left as they are, and why:
- **C6** layout values stored as `book` and `spread`: renaming them changes saved notebooks (storage).
- **C7** preferences in two stores: merging them is storage work.
- **L6** the cover collection banner: the cover picker is already in New notebook.
- **B17** the pen's colour dot on the toolbar: the pen options show the colour; a dot would add noise to an icons-only toolbar.

## Documentation
- `README.md`: what the app does, running locally, deployment and the per-release steps, how the code is organised, tests, screenshot comparisons.
- `CHANGELOG.md`: one entry per version from 5.3.6 to 5.12, grouped under Added, Fixed, Improved, Changed, Removed.
- `DESIGN.md`: the design system (colour roles with measured contrast, type, space, radius, depth, components, motion, icons).
- `docs/decisions/`: 0001 toolbar edited in place · 0002 legacy CSS layer (+ !important policy) · 0003 tokens from the Library · 0004 fills behind ink · 0005 browser test suite · 0006 browser history · 0007 one Labs switch · 0008 module split · 0009 reordering pages · 0010 pen and touch · 0011 toolbar placement and icons · 0012 offline and What's new.
- `docs/handoff/toolbar.md`: the toolbar spec.
- `docs/audit/`: ISSUES, TEST-LOG, TEST-HISTORY, STATE, a11y (accessibility audit), this report.
- `tools/icon-sprite.py`: rebuilds the icon sprite.

## Skills used
superpowers:writing-plans · website-design:web-review · website-design:web-design-system · frontend-design · design:design-critique · design:ux-copy · design:design-handoff · design:accessibility-review · audit-suite:audit-as-a11y-eng · audit-suite:emil-design-engineering · audit-suite:make-interfaces-feel-better · headroom:peek · token-shield:token-shield · superpowers:verification-before-completion (before every push).

Not available: token-inspector:inspect-context (not installed). The UXKIN design library behind web-design-system could not connect, so the design direction comes from the app's own Library rather than comparisons with other sites.

## Uncertain, or deliberately not changed
- **Storage and backup were not touched.** Consequences: PDFs imported before 5.9 stay at 1× (re-import to sharpen); `removeAllImageRasters` (unused, part of the PDF image store) is still there; backup messages keep their wording.
- **Pen and touch were tested with Chrome's emulated pen and touch input, not on the Yoga itself.** Windows Ink details (pressure, hover, palm contact size) may behave differently on the device. Worth checking: finger scrolling after the first pen stroke, slider dragging, hold to snap, and the toolbar moving when the laptop rotates.
- **Automatic toolbar placement** changes the default for anyone on a landscape screen who never chose a position (Settings → Toolbar → Toolbar position → Bottom restores it).
- **Graphs now resize only in proportion**; stretching a graph one way is no longer possible.
- **The baseline** ran against a local copy of commit 4f7e0b1, because the live site could not be reached from the test machine.
- **The version log has no 5.3.3**; it was missing before this work and has not been invented.
- **Text recognition for scanned PDFs** (a Labs feature) still downloads Tesseract from a CDN on first use.
- **Service worker**: the first visit after 5.12 downloads the app files once in the background. If an update ever seems stuck, a normal reload picks it up (pages are fetched network first).

## Left for the storage work
Layout value names (C6); one preference store instead of two (C7); keeping the original PDF so old imports can be re-rendered sharp (Y9); the unused `removeAllImageRasters`; backup wording ("Notes, pages and images backed up").
