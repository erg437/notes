# Test run history

Each full run of `tests/browser/all.sh` (four configurations). Counts are per check per configuration.

- 2026-11-28 10:50 `baseline-5.6.1` (5.6.1, first version of the checks): pass 180, fail 89, not-found 10, skipped 4
- 2026-11-28 11:20 `batch1` (5.7): pass 266, not-found 6, fail 7, skipped 4
- 2026-11-28 13:05 `batch2` (5.7.1): pass 271, not-found 6, fail 6, skipped 4. A first run caught three maths and handwriting failures from the module split; fixed and re-run.
- 2026-11-28 12:12 `batch3`: pass 275, fail 6, skipped 4, not-found 2
- 2026-11-28 14:10 `batch3` (5.8): pass 275, fail 6, skipped 4, not-found 2
- 2026-11-28 16:12 `v59`: pass 455, fail 7, not-found 2
- 2026-11-28 16:30 `v59` (5.9, six configurations including the Yoga 7 with touch): pass 455, fail 7, not-found 2. M5 and M6 re-run after their check was changed to read the LaTeX behind MathJax's rendering (MathJax now loads).
- 2026-11-28 16:34 `v510`: pass 480, fail 7, not-found 2
- 2026-11-28 18:40 `v510` (5.10, six configurations): pass 480, fail 7, not-found 2.
- 2026-11-28 16:44 `v511`: pass 487, not-found 2
- 2026-11-28 20:10 `v511` (5.11, six configurations): pass 487, not-found 2. No failures.
- 2026-11-28 16:58 `v512`: pass 490
- 2026-11-28 21:15 `v512` (5.12, six configurations): pass 490. P20 failed twice under six-way load because the check measured the prompt before it appeared; the check now waits, and passes in all six configurations run together.
- 2026-11-28 22:30 `v513` (5.13, six configurations): pass 487, fail 3 under six-way load (P20 ×2, the known load-sensitive check; P23 once). Re-run of those three configurations alone (`v513r`): 79 of 79 each, no failures.
- 2026-11-28 23:20 `v514` (5.14, six configurations): pass 488, fail 2 (P20 at 820, the known load-sensitive check). Re-run of the two 820 configurations alone (`v514r`): 79 of 79 each.
- 2026-11-29 `v515` (5.15, six configurations): pass 542, fail 2 under six-way load (P20 at 820, P18 at 800, both touch-timing checks). Re-run of those two configurations alone (`v515r`): 88 of 88 each. New checks G1–G9 (Google Drive, with a faked Google) pass in all six.
- 2026-11-29 `v516` (5.16, six configurations): pass 562, fail 2 under six-way load (P20 at 1440, known; X2 at 1280, a timing check). Re-run alone: X2 passed 3 of 3. New checks X1–X4 and T16 pass in every configuration.
- 2026-11-29 `v517` (5.17, six configurations): pass 617, fail 1 (S4 at 820 midnight: the check read the page while it reloaded under load; it now waits, and passes). New checks G1–G9 and D1–D9 (Google Drive sync with two simulated devices) pass in every configuration.
- 2026-11-29 `v518b` (5.18, six configurations): pass 633, fail 3 under load (X2 ×2 glide timing, P20). `v519` (5.19): pass 648, fail 1 (P20 at 1440 midnight, the known load-sensitive keyboard check). New checks X3 (four paper sizes), X5, P25, N7, U1–U3, D1–D9, G1–G9.
- 2026-11-29 `v5191` (5.19.1, six configurations): pass 654, fail 1 (P23 at 820 midnight under load; re-run alone: passed twice). New checks P25 (palm rejection on Strong, in Labs) and P26 (off by default, lives in Labs).
- 2026-11-29 `v5192` (5.19.2, six configurations): pass 629, fail 38. 36 were Drive checks that reloaded the page and then clicked Sign in again; the sign-in now survives a reload (the fix), so the test helper was changed to sign in only when needed (tests only, no site change). Re-run of all Drive checks plus P23 on all six configurations (`v5192r`): 21 of 21 each. The other 2 failures were P23 (load flake). New checks D10 (reload keeps the sign-in) and D11 (a rejection shows why).
- 2026-11-29 `v523` (5.23, six configurations): pass 709, fail 1 under six-way load (P20 at 820 midnight, the known keyboard-timing check; re-run alone: passed). X6 now moves one finger at a time; P27 checks the laser ignores a finger on Scroll and writes on Draw.
- 2026-11-29 `v5231` (5.23.1, six configurations): pass 710, fail 1 under six-way load (P20 at 800 midnight, the known keyboard-timing check; re-run alone: passed). New check X14 (a PDF page with writing exports the PDF page too; failed on 5.23 with 340 dark pixels against 1496 on a plain page, passes now).
- 2026-11-29 `v5232` (5.23.2, six configurations): pass 715, fail 2 under six-way load (P20 at 1280, known; P18 at 800 midnight, a touch-timing check). Re-run alone in the touch configurations: both passed. New check X15 (a pinch where one finger lands and moves first; failed on 5.23.1 with a 2.20x spread zooming 1.68x, passes now).
- 2026-11-29 `v5238` (5.23.8, six configurations): pass 728, fail 7 under six-way load: X16 ×4 (the diagnostics check read the panel before it repainted after the pinch ended; it now waits) and X18 ×1 (a late touch event moved the zoom a few percent between two reads; tolerance widened), plus P20 and X2 (known load-sensitive timing checks). All re-run alone in three configurations: pass. New checks since 5.23.3: X15 (staggered pinch), X16 (diagnostics off by default), X17 (zoom with laggy layout, touch and trackpad), X18 (live zoom while the fingers move).
