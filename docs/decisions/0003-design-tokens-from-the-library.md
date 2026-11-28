# 0003: One design system, taken from the library

**Status:** accepted (5.6)

## Decision
All interface components use the tokens at the top of `site/ui.css` (documented in `DESIGN.md`). Their values come from the library screen, which owners and users already liked: 8px corners, 1px hairlines instead of shadows, regular text weights, the italic serif wordmark, a single clay accent.

## Alternatives considered
- **A new visual identity.** Rejected for now: the library already has a distinctive, well-liked look; the problem was that the notebook did not share it.
- **Rounder, shadow-heavy "app" styling** (tried in 5.5). Rejected after review: it made the notebook feel like a different product.

## Consequences
- The interface font ships regular and bold only, so weights of 550 and above render bold. Text uses 400 to 500; only main buttons use bold.
- Shadows are theme-aware: warm ink tints on light palettes, black on dark palettes, so nothing glows.
