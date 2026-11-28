# _notes complete overhaul: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (the owner chose in-session execution). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Audit every feature of _notes, then fix, improve and redesign in tested batches, each pushed to main only after it passes the browser suite.

**Architecture:** Static site in `site/` (no build). A Playwright suite in `tests/browser/` drives the real app at 1440px and 820px in light and dark palettes, writes `docs/audit/TEST-LOG.md`, and is re-run after every batch. Findings live in `docs/audit/ISSUES.md`.

**Tech stack:** Vanilla JS and CSS, Playwright (pre-installed Chromium), GitHub Pages.

**Spec:** the owner's overhaul brief (feature checklist [T]/[B], principles, toolbar rules), copied into `docs/audit/TEST-LOG.md` as the checklist.

## Global constraints
- Storage and backup are out of scope: do not change how notes are stored or backed up (keys, formats, `localStorage` / IndexedDB usage).
- Toolbar default: Select, Pen, Eraser, Scroll, Text, Shapes, Maths, Laser, then Undo and Redo pinned right; no More button when nothing overflows; no tool cap; overflow goes to More automatically.
- Product name is _notes. Every push to main deploys, so push only after the suite passes.
- Commit code, docs and test-log entries together. CHANGELOG entry per batch (Fixed / Improved / Changed / Removed).

## Review focus (inputs the checklist implies but nobody lists)
1. Existing saved notebooks and preferences from older versions must open unchanged.
2. Dark palettes: every new surface must stay legible and must not glow.
3. Keyboard-only use: every action reachable, focus visible and never trapped.
4. Narrow screens (820px and below): no clipped or overlapping controls.
5. Offline or blocked CDN: the app must still open and say clearly what is unavailable.

## Batches
- [ ] **Batch 0: harness and audit.** Browser suite covering the checklist; baseline run against 5.6.1 (`4f7e0b1`); TEST-LOG and ISSUES written; DESIGN.md updated before any visual change.
- [ ] **Batch 1: bugs.** Every failed checklist item and every bug in ISSUES.
- [ ] **Batch 2: code quality.** Dead and duplicated code, leftover dock/arranger code and CSS, fragile logic; module split where it lowers risk.
- [ ] **Batch 3: UX problems and [B] features.** Navigation history, page menu, second notebook, settings, Labs, prompts, thumbnails.
- [ ] **Batch 4: visual polish.** Spacing, alignment, type, colour, states, motion (reduced-motion aware), copy.
- [ ] **Batch 5: improvements.** Equations, text styles, colour picker, laser, fills, lazy loading.
- [ ] **Batch 6: bold ideas.** Offline (manifest, service worker, bundled MathJax and PDF.js), What's new page, anything larger the audit justifies.

Each batch: implement, re-run the full suite at 1440 and 820 in light and dark, update TEST-LOG and ISSUES, update CHANGELOG / README / docs, commit, verify, push.
