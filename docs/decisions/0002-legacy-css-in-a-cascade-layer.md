# 0002: Older stylesheets live in a low-priority cascade layer

**Status:** accepted (5.5)

## Decision
`site/legacy.css` imports the original stylesheets (app, workspace, themes, studio, notebook-editor) into `@layer legacy`. New stylesheets (`ui.css`, `toolbar.css`) are unlayered, so they win by cascade order regardless of selector weight.

## Alternatives considered
- **Out-specify the old rules** with IDs and repeated classes. Rejected: it was already producing `!important` and selector arms races.
- **Rewrite all CSS at once.** Rejected: around 2,600 lines of tightly coupled rules; too risky in one step.

## Consequences
- New rules are simple and readable. Old `!important` declarations inside the layer still beat normal unlayered rules, so those are removed as their components move into `ui.css`.
- Rules are migrated out of the layer component by component; a file is removed from `legacy.css` once it is empty.
