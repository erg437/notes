# Version numbers

_notes uses three kinds of version number:

- **Big, X.0** (for example 12.0). A change in how the app works or what it is for: a new toolbar and library, pen and touch, offline use, backup, sync, a restructured code base, a more fluid workspace.
- **Smaller, X.1** (for example 12.1). A feature or a group of visible improvements.
- **Tiny, X.X.1** (for example 12.1.1). A fix or a piece of polish. Several in a row count up: 6.0.1, 6.0.2.

The first number only goes up for a big release. (5.3.6 is tiny: it follows 5.3.5.) A smaller release adds one to the second number and clears the third. Each number is also the `?v=` cache-busting number in `site/index.html` and `site/legacy.css`, and `VERSION` in `site/sw.js`.

Releases 1.0 to 5.3.6 (25 to 28 November 2026) already followed this and keep their numbers. From 5.4 to 5.44.2 the first number never went up, so everything was 5.x. In 12.3 those releases were renumbered 6.0 to 12.2 without changing their order, dates or content. Older notes in `docs/audit` (the test history, issue list and reports) and comments in the code still use the old numbers; this table is the key. The file names in `tests/browser/results/` are also unchanged.

| Version | Was | Size | Date | Summary |
|---|---|---|---|---|
| 12.3 | (new) | smaller | 11 Dec 2026 | canvas guide and consistent version numbers |
| 12.2 | 5.44.2 | smaller | 11 Dec 2026 | more room to write when zoomed out |
| 12.1.1 | 5.44.1 | tiny | 11 Dec 2026 | more zoom on the canvas |
| 12.1 | 5.44 | smaller | 11 Dec 2026 | canvas grid fades with zoom |
| 12.0.2 | 5.43.2 | tiny | 11 Dec 2026 | overview ink |
| 12.0.1 | 5.43.1 | tiny | 11 Dec 2026 | thin, centred docks |
| 12.0 | 5.43 | big | 10 Dec 2026 | a more fluid workspace |
| 11.16.1 | 5.42.1 | tiny | 10 Dec 2026 | glide adds no page |
| 11.16 | 5.42 | smaller | 10 Dec 2026 | motion that shows what changed |
| 11.15 | 5.41 | smaller | 10 Dec 2026 | menus, strips and settings |
| 11.14.2 | 5.40 | tiny | 10 Dec 2026 | pen strip colours |
| 11.14.1 | 5.39.1 | tiny | 10 Dec 2026 | reduced-motion fix |
| 11.14 | 5.39 | smaller | 10 Dec 2026 | notebook and tool animation, curved pages, canvas dots, pen strip |
| 11.13 | 5.38 | smaller | 10 Dec 2026 | one motion style, calmer notebook header |
| 11.12 | 5.37 | smaller | 10 Dec 2026 | overview map, Maths actions, handwriting |
| 11.11 | 5.36 | smaller | 10 Dec 2026 | faster saving, pen fix, calmer Pages panel |
| 11.10.1 | 5.35 | tiny | 10 Dec 2026 | narrower, centred option strips |
| 11.10 | 5.34 | smaller | 10 Dec 2026 | icons, motion and phone folders |
| 11.9 | 5.33 | smaller | 10 Dec 2026 | rename folders from the Library |
| 11.8 | 5.32 | smaller | 10 Dec 2026 | side toolbar options stand up |
| 11.7.1 | 5.31.1 | tiny | 10 Dec 2026 | simpler folder list |
| 11.7 | 5.31 | smaller | 10 Dec 2026 | All folders |
| 11.6.1 | 5.30.1 | tiny | 10 Dec 2026 | tidier folder menu |
| 11.6 | 5.30 | smaller | 10 Dec 2026 | folders you can delete and move into |
| 11.5 | 5.29.1 | smaller | 10 Dec 2026 | quick multi-select for notebooks |
| 11.4 | 5.29 | smaller | 3 Dec 2026 | responsive saves and lighter notebook rendering |
| 11.3.2 | 5.28.2 | tiny | 1 Dec 2026 | flicks glide again, pen recovery |
| 11.3.1 | 5.28.1 | tiny | 1 Dec 2026 | Graph information polish |
| 11.3 | 5.28 | smaller | 1 Dec 2026 | exact Domain and Range, quieter graph summaries |
| 11.2 | 5.27 | smaller | 30 Nov 2026 | global graph information and cleaner maths |
| 11.1 | 5.26 | smaller | 30 Nov 2026 | graph information and summary tables |
| 11.0 | 5.25 | big | 30 Nov 2026 | notebook code overhaul |
| 10.7 | 5.24 | smaller | 30 Nov 2026 | more room for notes and clearer Google sign-in |
| 10.6.11 | 5.23.11 | tiny | 30 Nov 2026 | smoother pinch release |
| 10.6.10 | 5.23.10 | tiny | 29 Nov 2026 | smoother notebook scrolling |
| 10.6.9 | 5.23.9 | tiny | 29 Nov 2026 | pinch settles where you pinched |
| 10.6.8 | 5.23.8 | tiny | 29 Nov 2026 | pinch zoom shows while you pinch |
| 10.6.7 | 5.23.7 | tiny | 29 Nov 2026 | smoother pinch zoom |
| 10.6.6 | 5.23.6 | tiny | 29 Nov 2026 | pinch zoom stays on the spot you pinch |
| 10.6.5 | 5.23.5 | tiny | 29 Nov 2026 | pinch scroll check |
| 10.6.4 | 5.23.4 | tiny | 29 Nov 2026 | touch diagnostics switch |
| 10.6.3 | 5.23.3 | tiny | 29 Nov 2026 | touch diagnostics |
| 10.6.2 | 5.23.2 | tiny | 29 Nov 2026 | pinch zoom by the real finger spread |
| 10.6.1 | 5.23.1 | tiny | 29 Nov 2026 | PDF pages export with your writing |
| 10.6 | 5.23 | smaller | 29 Nov 2026 | steadier pinch, quieter laser, lighter PDF export |
| 10.5 | 5.22 | smaller | 29 Nov 2026 | smarter graph fit, steadier pinch, vertical strip fixes |
| 10.4 | 5.21 | smaller | 29 Nov 2026 | a real vertical tool strip, taps deselect, higher derivatives |
| 10.3 | 5.20 | smaller | 29 Nov 2026 | calmer pinch, smaller cross, vertical options |
| 10.2.2 | 5.19.2 | tiny | 29 Nov 2026 | stay signed in through a reload |
| 10.2.1 | 5.19.1 | tiny | 29 Nov 2026 | palm rejection moves to Labs |
| 10.2 | 5.19 | smaller | 29 Nov 2026 | touch fixed, printing fixed, Account tab, Black theme |
| 10.1 | 5.18 | smaller | 29 Nov 2026 | Read like Focus, drag to place, version chip, glowing laser |
| 10.0 | 5.17 | big | 29 Nov 2026 | sync between devices |
| 9.1 | 5.16 | smaller | 29 Nov 2026 | touch scrolling, steady pages, PDF export |
| 9.0 | 5.15 | big | 29 Nov 2026 | Google Drive backup and restore |
| 8.1.1 | 5.14 | tiny | 28 Nov 2026 | clean page gaps, an even toolbar |
| 8.1 | 5.13 | smaller | 28 Nov 2026 | a tidier interface |
| 8.0 | 5.12 | big | 28 Nov 2026 | overhaul batch 6, offline, What's new and accessibility |
| 7.2 | 5.11 | smaller | 28 Nov 2026 | overhaul batch 5, improvements |
| 7.1 | 5.10 | smaller | 28 Nov 2026 | toolbar, layout and maths for a laptop used both ways |
| 7.0 | 5.9 | big | 28 Nov 2026 | pen and touch, from testing on a Lenovo Yoga 7 2-in-1 |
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
