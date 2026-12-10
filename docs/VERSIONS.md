# Version numbers

_notes uses three kinds of version number:

- **Big, X.0** (for example 8.0). A change in how the app works or what it is for: a redesigned toolbar and library, cloud backup and sync, a more fluid workspace.
- **Smaller, X.1** (for example 8.1). A feature or a group of visible improvements.
- **Tiny, X.X.1** (for example 8.1.1). A fix or a piece of polish. Several in a row count up: 6.0.1, 6.0.2.

The first number only goes up for a big release. (5.3.6 is tiny: it follows 5.3.5.) A smaller release adds one to the second number and clears the third. Each number is also the `?v=` cache-busting number in `site/index.html` and `site/legacy.css`, and `VERSION` in `site/sw.js`.

Releases 1.0 to 5.3.6 (25 to 28 November 2026) already followed this and keep their numbers. From 5.4 to 5.44.2 the first number never went up, so everything was 5.x. In 8.3 those releases were renumbered 6.0 to 8.2 without changing their order, dates or content. Older notes in `docs/audit` (the test history, issue list and reports) and comments in the code still use the old numbers; this table is the key. The file names in `tests/browser/results/` are also unchanged.

| Version | Was | Size | Date | Summary |
|---|---|---|---|---|
| 8.3 | (new) | smaller | 11 Dec 2026 | canvas guide and consistent version numbers |
| 8.2 | 5.44.2 | smaller | 11 Dec 2026 | more room to write when zoomed out |
| 8.1.1 | 5.44.1 | tiny | 11 Dec 2026 | more zoom on the canvas |
| 8.1 | 5.44 | smaller | 11 Dec 2026 | canvas grid fades with zoom |
| 8.0.2 | 5.43.2 | tiny | 11 Dec 2026 | overview ink |
| 8.0.1 | 5.43.1 | tiny | 11 Dec 2026 | thin, centred docks |
| 8.0 | 5.43 | big | 10 Dec 2026 | a more fluid workspace |
| 7.26.1 | 5.42.1 | tiny | 10 Dec 2026 | glide adds no page |
| 7.26 | 5.42 | smaller | 10 Dec 2026 | motion that shows what changed |
| 7.25 | 5.41 | smaller | 10 Dec 2026 | menus, strips and settings |
| 7.24.2 | 5.40 | tiny | 10 Dec 2026 | pen strip colours |
| 7.24.1 | 5.39.1 | tiny | 10 Dec 2026 | reduced-motion fix |
| 7.24 | 5.39 | smaller | 10 Dec 2026 | notebook and tool animation, curved pages, canvas dots, pen strip |
| 7.23 | 5.38 | smaller | 10 Dec 2026 | one motion style, calmer notebook header |
| 7.22 | 5.37 | smaller | 10 Dec 2026 | overview map, Maths actions, handwriting |
| 7.21 | 5.36 | smaller | 10 Dec 2026 | faster saving, pen fix, calmer Pages panel |
| 7.20.1 | 5.35 | tiny | 10 Dec 2026 | narrower, centred option strips |
| 7.20 | 5.34 | smaller | 10 Dec 2026 | icons, motion and phone folders |
| 7.19 | 5.33 | smaller | 10 Dec 2026 | rename folders from the Library |
| 7.18 | 5.32 | smaller | 10 Dec 2026 | side toolbar options stand up |
| 7.17.1 | 5.31.1 | tiny | 10 Dec 2026 | simpler folder list |
| 7.17 | 5.31 | smaller | 10 Dec 2026 | All folders |
| 7.16.1 | 5.30.1 | tiny | 10 Dec 2026 | tidier folder menu |
| 7.16 | 5.30 | smaller | 10 Dec 2026 | folders you can delete and move into |
| 7.15 | 5.29.1 | smaller | 10 Dec 2026 | quick multi-select for notebooks |
| 7.14 | 5.29 | smaller | 3 Dec 2026 | responsive saves and lighter notebook rendering |
| 7.13.2 | 5.28.2 | tiny | 1 Dec 2026 | flicks glide again, pen recovery |
| 7.13.1 | 5.28.1 | tiny | 1 Dec 2026 | Graph information polish |
| 7.13 | 5.28 | smaller | 1 Dec 2026 | exact Domain and Range, quieter graph summaries |
| 7.12 | 5.27 | smaller | 30 Nov 2026 | global graph information and cleaner maths |
| 7.11 | 5.26 | smaller | 30 Nov 2026 | graph information and summary tables |
| 7.10 | 5.25 | smaller | 30 Nov 2026 | notebook code overhaul |
| 7.9 | 5.24 | smaller | 30 Nov 2026 | more room for notes and clearer Google sign-in |
| 7.8.11 | 5.23.11 | tiny | 30 Nov 2026 | smoother pinch release |
| 7.8.10 | 5.23.10 | tiny | 29 Nov 2026 | smoother notebook scrolling |
| 7.8.9 | 5.23.9 | tiny | 29 Nov 2026 | pinch settles where you pinched |
| 7.8.8 | 5.23.8 | tiny | 29 Nov 2026 | pinch zoom shows while you pinch |
| 7.8.7 | 5.23.7 | tiny | 29 Nov 2026 | smoother pinch zoom |
| 7.8.6 | 5.23.6 | tiny | 29 Nov 2026 | pinch zoom stays on the spot you pinch |
| 7.8.5 | 5.23.5 | tiny | 29 Nov 2026 | pinch scroll check |
| 7.8.4 | 5.23.4 | tiny | 29 Nov 2026 | touch diagnostics switch |
| 7.8.3 | 5.23.3 | tiny | 29 Nov 2026 | touch diagnostics |
| 7.8.2 | 5.23.2 | tiny | 29 Nov 2026 | pinch zoom by the real finger spread |
| 7.8.1 | 5.23.1 | tiny | 29 Nov 2026 | PDF pages export with your writing |
| 7.8 | 5.23 | smaller | 29 Nov 2026 | steadier pinch, quieter laser, lighter PDF export |
| 7.7 | 5.22 | smaller | 29 Nov 2026 | smarter graph fit, steadier pinch, vertical strip fixes |
| 7.6 | 5.21 | smaller | 29 Nov 2026 | a real vertical tool strip, taps deselect, higher derivatives |
| 7.5 | 5.20 | smaller | 29 Nov 2026 | calmer pinch, smaller cross, vertical options |
| 7.4.2 | 5.19.2 | tiny | 29 Nov 2026 | stay signed in through a reload |
| 7.4.1 | 5.19.1 | tiny | 29 Nov 2026 | palm rejection moves to Labs |
| 7.4 | 5.19 | smaller | 29 Nov 2026 | touch fixed, printing fixed, Account tab, Black theme |
| 7.3 | 5.18 | smaller | 29 Nov 2026 | Read like Focus, drag to place, version chip, glowing laser |
| 7.2 | 5.17 | smaller | 29 Nov 2026 | sync between devices |
| 7.1 | 5.16 | smaller | 29 Nov 2026 | touch scrolling, steady pages, PDF export |
| 7.0 | 5.15 | big | 29 Nov 2026 | Google Drive backup and restore |
| 6.10.1 | 5.14 | tiny | 28 Nov 2026 | clean page gaps, an even toolbar |
| 6.10 | 5.13 | smaller | 28 Nov 2026 | a tidier interface |
| 6.9 | 5.12 | smaller | 28 Nov 2026 | overhaul batch 6, offline, What's new and accessibility |
| 6.8 | 5.11 | smaller | 28 Nov 2026 | overhaul batch 5, improvements |
| 6.7 | 5.10 | smaller | 28 Nov 2026 | toolbar, layout and maths for a laptop used both ways |
| 6.6 | 5.9 | smaller | 28 Nov 2026 | pen and touch, from testing on a Lenovo Yoga 7 2-in-1 |
| 6.5 | 5.8 | smaller | 28 Nov 2026 | overhaul batch 3, UX and copy |
| 6.4 | 5.7.1 | smaller | 28 Nov 2026 | overhaul batch 2, code quality |
| 6.3 | 5.7 | smaller | 28 Nov 2026 | overhaul batch 1, bugs and failing checklist items |
| 6.2.2 | 5.6.2 | tiny | 28 Nov 2026 |  |
| 6.2.1 | 5.6.1 | tiny | 28 Nov 2026 |  |
| 6.2 | 5.6 | smaller | 28 Nov 2026 |  |
| 6.1.1 | 5.5.1 | tiny | 28 Nov 2026 |  |
| 6.1 | 5.5 | smaller | 28 Nov 2026 |  |
| 6.0.3 | 5.4.3 | tiny | 28 Nov 2026 |  |
| 6.0.2 | 5.4.2 | tiny | 28 Nov 2026 |  |
| 6.0.1 | 5.4.1 | tiny | 28 Nov 2026 |  |
| 6.0 | 5.4 | big | 28 Nov 2026 |  |
| 5.3.6 | 5.3.6 | tiny | 28 Nov 2026 |  |
