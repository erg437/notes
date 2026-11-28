# Test run history

Each full run of `tests/browser/all.sh` (four configurations). Counts are per check per configuration.

- 2026-11-28 10:50 `baseline-5.6.1` (5.6.1, first version of the checks): pass 180, fail 89, not-found 10, skipped 4
- 2026-11-28 11:20 `batch1` (5.7): pass 266, not-found 6, fail 7, skipped 4
- 2026-11-28 13:05 `batch2` (5.7.1): pass 271, not-found 6, fail 6, skipped 4. A first run caught three maths and handwriting failures from the module split; fixed and re-run.
- 2026-11-28 12:12 `batch3`: pass 275, fail 6, skipped 4, not-found 2
- 2026-11-28 14:10 `batch3` (5.8): pass 275, fail 6, skipped 4, not-found 2
