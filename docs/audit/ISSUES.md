# Audit: issues and improvements

Tags: **bug**, **code**, **ux**, **visual**, **improve**, **bold**. Status: open, fixed (batch), improved (batch), left (reason).
Checklist items from the test log that fail are listed here too, under their area.

## Code and structure
| # | Tag | Issue | Status |
|---|---|---|---|
| C1 | code | 19 CSS rules still style the deleted Arrange Main dock dialog (`.arrange-*`, `.tool-chip`, `.chip-step`, `.move-chip`, `.empty-tray`) in notebook-editor.css and studio.css | fixed (batch 2): removed, along with 72 other selectors that no markup or script uses |
| C2 | code | 117 older rules for `.toolbar` / `.tool-button` across app.css, notebook-editor.css, workspace.css, studio.css are overridden by toolbar.css | fixed (batch 2): removed; the placement, folded, reading and label rules they still supplied now live in toolbar.css. Screenshots of every screen and toolbar placement are identical before and after, except folding (B13) |
| C3 | code | 42 `!important` declarations (app 9, notebook-editor 17, studio 12, workspace 3, toolbar 1) | improved (batch 2): 42 → 25 in the older sheets. Removed duplicates of `[hidden]`, the reduced-motion rule repeated in four stylesheets (now one block in ui.css) and four specificity hacks. The rest are deliberate state overrides (Reading, Focus, dragging a colour, print, `[hidden]`), which need `!important` to beat the unlayered sheets (decision 0002) |
| C4 | code | 4 functions in app.js are never called: `clearPdfCacheForNote`, `inkOffset`, `paperOffset`, `removeAllImageRasters` | fixed (batch 2) for three; `removeAllImageRasters` left: it is part of the PDF image store, and storage is out of scope |
| C5 | code | Superseded "Dock shortcut" setting (`dockFavouriteSelect`) is still in the markup, hidden by a class | fixed (batch 2): setting, hidden toolbar group and their code removed. The saved preference key is still read and written, so stored preferences are unchanged |
| C6 | code | Layout values are misleading: "Horizontal" is stored as `book` and "Book · two pages" as `spread` | left: stored in saved notebooks (storage is out of scope); documented in docs/ instead |
| C7 | code | Preferences live in two stores (`mathpad-preferences-v1` in app.js, `_notes-studio-v5` in studio.js) | left: storage is out of scope |
| C8 | code | 14 empty `catch {}` blocks; the ones around storage are intentional, the rest hide errors | improved (batch 2): every non-storage one says why it falls back; storage ones left as they are |
| C9 | code | app.js is 10,591 lines with 451 functions; library code sits in studio.js | improved (batch 2): library.js, editor.js (was app.js), toolbar.js, plus four pure helper modules; editor.js is 9,600 lines (decision 0008) |
| C10 | code | Cache-busting `?v=` numbers are edited by hand per file and drift | fixed (batch 1): one release number for every asset |

## Library
| # | Tag | Issue | Status |
|---|---|---|---|
| L1 | bug | Recently deleted shows the "Continue writing" row (the trash view returns before the row is hidden) | fixed (batch 1) |
| L2 | ux | The tile ··· menu is the full notebook menu: layout, folder, tags, paper, colour, print, guide. "Guide & version history" does not belong to a notebook | fixed (batch 3): the Guide item is hidden when the menu opens from the Library; the dead Colour row is gone (L7) |
| L3 | ux | Delete confirmation says "Move to trash" but the place is called Recently deleted | fixed (batch 3): the button says Delete notebook, and the message says it moves to Recently deleted, where you can restore it |
| L4 | visual | At 820px "Import PDF" and "New notebook" wrap onto two lines and "My notebooks" breaks across two lines | fixed (batch 1): labels never wrap; Import becomes an icon under 1100px |
| L5 | a11y | Library search shows only a faint border change on focus | fixed (batch 3): border plus a 1px ring, like the other search fields |
| L7 | ux | The Colour rows in the notebook and folder menus coloured only the old sidebar, which is hidden, so they did nothing | fixed (batch 3): removed; saved colours left as they are |
| L6 | ux | A fresh library always holds one auto-created notebook, so the cover collection banner never appears for new users | left: the cover picker is in New notebook; showing the banner beside a notebook would duplicate it |

## Notebook editor
| # | Tag | Issue | Status |
|---|---|---|---|
| E-a | ux | Page menu mixes navigation (jump, bookmarks), page settings (paper) and actions (add, clear, delete); Delete is not separated or marked | fixed (batch 1): Go to page / This page / Delete, with icons and clearer labels |
| E-b | ux | Read only shows a passing toast only; no persistent Reading pill or one-tap Edit | fixed (batch 1) |
| E-c | a11y | The editor screen has no heading; the notebook title is a button | fixed (batch 3): a visually hidden h1 holds the notebook name |
| E-d | a11y | The toolbar has role="toolbar" but every tool is a Tab stop and arrow keys do nothing | fixed (batch 1): one Tab stop, arrows/Home/End, named groups |
| E-e | ux | Choosing the laser shows a "Laser · fading ink" toast every time | fixed (batch 3): shown only when the laser options do not open |
| E-f | visual | The guide's tabs look like five bordered buttons, not tabs | fixed (5.9): the guide sections are tabs |

## Pen, text and colour
| # | Tag | Issue | Status |
|---|---|---|---|
| P-a | ux | New text boxes start in the sans font; the plan asks for the serif heading style | fixed (batch 1): Title/Heading/Subheading in the default font use the serif |

## Maths
| # | Tag | Issue | Status |
|---|---|---|---|
| M-a | bug | With the MathJax CDN unreachable, formula previews show raw LaTeX (for example `\(f(x) = (x)^{2}-2\)`) | fixed (5.9): MathJax is bundled, so previews are typeset |

## Found while testing (batch 1)
| # | Tag | Issue | Status |
|---|---|---|---|
| B1 | bug | Escape while typing a new text box discarded everything typed | fixed (batch 1): Escape keeps the text; Undo removes it |
| B2 | bug | Sticky notes placed from Find an action (or the Sticky tool) were discarded: placement took focus back from the note's text field | fixed (batch 1) |
| B3 | bug | Settings always reopened on the last tab (Display by default) instead of All settings | fixed (batch 1) |
| B4 | bug | At 375px the library strip hid Folders off-screen with no sign it scrolls; the search placeholder was cut off | fixed (batch 1): edge fade; placeholder shortens to "Search" |
| B5 | bug | On touch screens the wordmark (34px), title (26px) and page controls (40px) were under 44px | fixed (batch 1) |
| B6 | bug | Back left the site from anywhere in the app | fixed (batch 1): every view has an address (decision 0006) |
| B7 | ux | Second notebook picked the first other notebook in list order, not the most recent | fixed (batch 1) |
| B8 | ux | Experimental features were three scattered switches under "In testing" | fixed (batch 1): one Labs switch (decision 0007) |
| B9 | ux | Settings calls the maths recognition mode "LaTeX"; the Convert dialog calls it "Maths" | fixed (batch 3): the mode is LaTeX everywhere; the Labs note had said Maths. "Replace with maths" (Quick Convert) names the result, not the mode |
| B10 | improve | Paste goes through a separate placement step; paste beside the original, selected and draggable, would save a step | fixed (5.11): paste lands beside the original, selected |
| B11 | improve | The placement ghost for graphs and equations shows only a word ("Graph"), not the real object | fixed (5.11): the equation ghost is the typeset equation at its real size |
| B12 | improve | Text font choices "Serif", "Book serif", "Humanist" and others map to system fonts, so notes look different on each computer | improved (5.11): fonts grouped into same-on-every-device and from-this-device; remapping system fonts would change existing notebooks |

## Found while testing (batch 2)
| # | Tag | Issue | Status |
|---|---|---|---|
| B13 | bug | Hide toolbar (··· menu, F8) did nothing since 5.4: toolbar.css set `display:flex`, which beat the older hide rule. The menu label still said "Hide Main dock" | fixed (batch 2) |
| B14 | ux | The guide still says "Open View or press F8 to hide and restore the Main dock" and "Tap Pen, Eraser or Select to show its dock" | fixed (batch 3): every stale passage rewritten |
| B15 | visual | At 375px, Customise stacks the tools into a tall column with Undo, Redo and Done stuck in the middle | fixed (5.9/5.10): Customise wraps tools into rows using the full width |
| B16 | visual | At 375px the notebook title is cut to one letter beside the page controls | fixed (5.9): phone header keeps the title readable |
| B17 | visual | The pen's ink-colour dot on the toolbar is hidden by an old rule; the colour only shows in the pen options | left: the pen options show the colour; a dot on an icons-only toolbar would add noise |

## Findings from testing on the Lenovo Yoga 7 2-in-1 (owner, 28 Nov)
| # | Tag | Finding | Status |
|---|---|---|---|
| Y1 | bug | Finger scrolling does not work (fingers drew) | fixed (5.9): Fingers setting, automatic after the first pen use |
| Y2 | bug | Some sliders do not drag with pen or touch | fixed (5.9): pen-touch.js drives every slider |
| Y3 | bug | Maths actions opens the on-screen keyboard | fixed (5.9): dialogs opened by pen or touch focus the dialog |
| Y4 | bug | Hold to snap shape fails because the pen slips on glass | fixed (5.9): 8px pen tolerance |
| Y5 | ux | Palm rejection could do better | improved (5.9): with Fingers on automatic, touches never write after a pen is used; existing palm delay and size rules unchanged |
| Y6 | bug | Laser does not look smooth; give it the pen's properties | fixed (5.9): smoothed curve, width slider, no glow |
| Y7 | bug | Labs switch needs three clicks; off should keep the choices | fixed (5.9) |
| Y8 | bug | Exporting leaves out the PDF that was on the page | fixed (5.9): all PDF pages load before printing |
| Y9 | bug | Zooming into a PDF loses quality | improved (5.9): new imports stored at 1.5–2×. Older imports stay 1× (the original PDF is not stored; changing that is storage work) |
| Y10 | bug | Infinite canvas is bugged | fixed (5.9): paper and grid were overridden by a 5.5 rule |
| Y11 | bug | sinx is not recognised as sin of x | fixed (5.9) |
| Y12 | ux | Graph scaling is weird | fixed (5.10): graphs resize in proportion from every handle, so the plot fills the card |
| Y13 | ux | Version log entries should make sense; one change is x.x.n | fixed (5.10): every single-change release is x.x.n; the CHANGELOG now has one entry per version. 5.3.3 is missing from the log (before this work; not invented) |
| Y14 | ux | Snap to grid should also snap resizing (sides and corners), and needs a better place than Settings and the Shapes options | fixed (5.10): resizing snaps; switch also in Select options |
| Y15 | visual | Tool carets (small dropdown arrows) are not needed | fixed (5.10) |
| Y16 | visual | Toolbar: icons only, with an option for text under each | fixed (5.10): Show tool names under icons |
| Y17 | visual | The | dividers in the toolbar do not belong | fixed (5.10): space between groups |
| Y18 | ux | Vertical layout on a landscape laptop is cluttered and shows little of the page | improved (5.10): automatic placement puts the toolbar at the side in landscape, options beside it, slimmer header |
| Y19 | ux | Maths features could use a UI update | improved (5.10): calmer dialogs, segmented actions, live preview, flat result, 4-figure readouts |
| Y20 | visual | Toolbar icons do not match the Library's finer type; find better icons | fixed (5.10): Phosphor Light |

## Copy pass (batch 3, design:ux-copy)
Confirmations now name the action on the button and say what happens and how to undo it; messages use notebook, not note; errors say what to do next. Left as they are: the backup and storage messages ("Notes, pages and images backed up.", "This browser is running low on storage…"), because storage and backup are out of scope.

## Accessibility audit (5.12)
See `docs/audit/a11y.md`. axe-core reports no violations on the Library, the notebook, Maths actions and Settings in both palettes after two fixes: the Library's main landmark was nested in a named section, and role="toolbar" sat on a section element.

## Checklist items still open after batch 1
| # | Tag | Item | Status |
|---|---|---|---|
| E4 | improve | [B] Drag thumbnails to reorder pages: not built | fixed (batch 3), decision 0009 |
| M10 | improve | [B] Equations insert at preview size, with corner resize and a real-size ghost: the ghost is a word and there is no corner handle | fixed (5.11) |
| M11 | – | PDF text selection: pdf.js could not load from the CDN in the test machine | fixed (5.9): pdf.js is bundled; M14 imports and prints a real PDF |
| R4 | bold | [B] Web app manifest and service worker: none | fixed (5.12): manifest, icons and a service worker that caches the app (decision 0012) |
| R5 | bold | [B] MathJax and PDF.js bundled for offline use | fixed (5.9): both in site/vendor. Tesseract (Labs OCR for scanned PDFs) still downloads on first use |
| R6 | improve | [B] Maths engine loaded on first use: math.js loads at startup (the handwriting model already loads on first use) | fixed (5.11): engine.js loads math.js on first use; the handwriting model already loaded on first use |
| R8 | code | [B] Module split for Library, editor and toolbar | fixed (batch 2), decision 0008 |
| R9 | bold | [B] "What's new" launch page: only the version log in the guide | fixed (5.12): shown once after an update, from the newest version log entry |

## Test fixes
Checks that were wrong in the baseline run and were fixed, so their baseline failure was the check's fault:
- M5, M6: LaTeX patterns did not allow for `~` and `\cdot` in MathJax output (now normalised).
- P2, S4: the selects sit inside collapsed groups (now opened before setting).
- P4, P5, P15, P17, M10: storage was read before the 350ms save, or from the wrong notebook (now polled for the open notebook).
- T1, T2: the synthetic drag ended outside the toolbar and aimed at the cell, not the tool button; the drop index was off by one.
- P11: the halo check assumed dark ink (now palette-aware). P12: the stylesheet scan skipped `@import`ed sheets.
- P15, P17, M1, M2, M4: placement needs a Place click; lasso needs Lasso mode; some controls live in closed groups.
- R1: compared '0' with 0 and counted swipeable strips as overflow. R5: used `location` in Node.
- E1: hit the five-blank-page limit and used a drag fast enough to count as a flick.
- N6: tried to open a notebook from inside an empty folder.
- M9: stopped waiting as soon as "Reading your maths…" appeared; the first reading loads the model and takes a few seconds.
