# 0005: A browser test suite drives the real app

**Status:** accepted (overhaul, November 2026)

## Decision
`tests/browser/` holds a Playwright suite that opens the app in Chromium and runs one check per feature on the owner's checklist, at 1440px and 820px, in the Paper (light) and Midnight (dark) palettes. Every batch re-runs it before it is pushed, because every push to main deploys.

## Alternatives considered
- **Unit tests only.** Most bugs here are interaction and layout bugs that only show in a browser.
- **Manual checking.** Not repeatable across 70+ features and four configurations.

## Consequences
- Results are written to `tests/browser/results/<label>.json` and summarised in `docs/audit/TEST-LOG.md`.
- Some features cannot be fully automated (real handwriting, a real iPad pen); the test log says so where that applies.
