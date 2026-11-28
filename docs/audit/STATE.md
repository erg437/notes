# Overhaul state (working checkpoint)

Updated as work progresses so the run can resume after a context reset.

## Setup
- Baseline 5.6.1 = commit 4f7e0b1, served from a scratch copy on :8120; working copy `site/` on :8110 (`python3 -m http.server -d <dir with notes -> site>`).
- Suite: `tests/browser/all.sh <base> <label>` (four parallel configs) or `node run.mjs --base <url> --label <l> --quick [--only ids]`.
- Baseline result: `tests/browser/results/baseline-5.6.1.json` = 180 pass, 89 fail, 10 not found, 4 skipped (many fails were check bugs, fixed since).

## Batch 1 (bugs) – done, 5.7
Full run `batch1`: 266 pass, 7 fail, 6 not found, 4 skipped (baseline 180 / 89 / 10 / 4). Remaining fails and not-founds are all scheduled (ISSUES.md, "Checklist items still open"). M9 re-run alone after its check was fixed.

## Batch 2 (code quality) – done, 5.7.1
Full run `batch2` (on a frozen copy of the commit): 271 pass, 6 fail, 6 not found, 4 skipped. Remaining are scheduled. Screenshots of every screen and toolbar placement identical to 5.7 except the Hide toolbar fix (B13).

## Batch 3 (UX and copy) – done, 5.8
Full run `batch3`: 275 pass, 6 fail, 2 not found, 4 skipped; all remaining are scheduled (M10, R4, R5, R6, R9, M11 skipped).

## 5.9 (pen and touch, from the owner's Yoga 7 testing) – done
Full run `v59` in six configurations: 455 pass, 7 fail (M10, R6), 2 not found (R4, R9).

## Next
1. 5.10 in progress (toolbar, layout and maths UI for the Yoga 7): done in the working copy: automatic toolbar placement (side in landscape), options beside a side toolbar, compact header on short landscape screens, no carets or dividers, icons only with an optional name under each, Phosphor Light icons, snap to grid while resizing. To do: snap toggle in Select options, graph scaling (Y12), maths UI (Y19), page menu bookmarks filter, ink dot (B17), checks T5 and T12 for the removed carets and dividers.
2. Version log review (Y13). Then batches 5 and 6 (M10, R6 lazy maths engine, R4 offline, R9 What's new).
