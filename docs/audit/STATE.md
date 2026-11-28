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

## Next
1. Batch 3 (UX, copy, [B]) in progress: E4 reorder, L2 tile menu, L3 wording, L5 focus, E-c heading, E-e laser toast, B9, B14 guide, copy pass.
2. Batches 4–6 per docs/superpowers/plans/2026-11-28-complete-overhaul.md.
