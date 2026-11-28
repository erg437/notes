# Overhaul state (working checkpoint)

Updated as work progresses so the run can resume after a context reset.

## Setup
- Baseline 5.6.1 = commit 4f7e0b1, served from a scratch copy on :8120; working copy `site/` on :8110 (`python3 -m http.server -d <dir with notes -> site>`).
- Suite: `tests/browser/all.sh <base> <label>` (four parallel configs) or `node run.mjs --base <url> --label <l> --quick [--only ids]`.
- Baseline result: `tests/browser/results/baseline-5.6.1.json` = 180 pass, 89 fail, 10 not found, 4 skipped (many fails were check bugs, fixed since).

## Batch 1 (bugs) – done, 5.7
Full run `batch1`: 266 pass, 7 fail, 6 not found, 4 skipped (baseline 180 / 89 / 10 / 4). Remaining fails and not-founds are all scheduled (ISSUES.md, "Checklist items still open"). M9 re-run alone after its check was fixed.

## Next
1. Batch 2 (code quality): C1, C2, C3, C4, C5, C8, R8/C9 module split.
2. Batches 3–6 per docs/superpowers/plans/2026-11-28-complete-overhaul.md.
