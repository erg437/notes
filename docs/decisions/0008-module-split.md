# 0008 Module split: Library, editor, toolbar and pure helpers

Date: 28 Nov 2026 · Status: accepted

## Context
The app was three scripts with blurred roles. `app.js` (10,600 lines, 448 functions in one closure) held the editor plus pure maths and geometry; `studio.js` mixed the Library with addresses, Settings and palettes; only the toolbar had its own module. The checklist asks for a split into Library, editor and toolbar.

## Decision
- `library.js` holds the Library (shelf, views, folders, search, sort, Continue writing, cover dialog). `studio.js` creates it with `NotesLibrary.create(ctx)`, passing the shared helpers and the functions it owns (addresses, focus mode, closing panels).
- `app.js` is renamed `editor.js`, which is what it is.
- Functions in the editor that touch no shared state were found with a parser (no reference to any top-level variable except true constants) and moved, unchanged, into four modules that the editor imports at the top: `stroke-geometry.js`, `graph-maths.js`, `math-calculate.js`, `ink-reading.js`. 63 functions, about 1,000 lines.
- Code that reads or writes editor state stays in `editor.js`. Splitting it further means passing that state around, which is riskier than it is useful while storage is out of scope.

## Consequences
- `editor.js` is 9,600 lines. The moved code can be read and tested on its own.
- Scripts are plain deferred scripts (no bundler), so load order matters: helpers load before `editor.js`, and `library.js` before `studio.js`. Two helpers use each other: `math-calculate.js` imports from `graph-maths.js`, and `ink-reading.js` from `stroke-geometry.js`, so those load first.
- The first full test run caught exactly that: solve, differentiate `A = x²` and Quick Convert failed silently because those cross-module names were missing. After every move, each module's free variables were listed with a parser, and none remain beyond browser globals and the other modules.
- Verified by the full browser suite and by pixel-identical screenshots of every screen and toolbar placement before and after.
