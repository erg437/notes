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

## 5.10 (toolbar, layout and maths UI) – done
Full run `v510` in six configurations: 480 pass, 7 fail (M10, R6), 2 not found (R4, R9).

## 5.11 (batch 5, improvements) – done
Full run `v511` in six configurations: 487 pass, 0 fail, 2 not found (R4, R9).

## 5.12 (batch 6: offline, What's new, accessibility) – done
Full run `v512` in six configurations: 490 pass, 0 fail, 0 not found. The overhaul plan is complete; see FINAL-REPORT.md.

## Next
Storage and backup (out of scope for this run): see FINAL-REPORT.md, "Left for the storage work".
