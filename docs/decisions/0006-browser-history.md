# 0006: Every view has an address, and Back and Forward work

**Status:** accepted (5.7)

## Decision
The address bar reflects where you are: `#library`, `#library/pinned`, `#library/trash`, `#folder=<name>`, `#note=<id>&page=<n>`. Explicit navigation (opening a notebook, returning to the library, choosing a folder or collection, the page arrows, a thumbnail, Go to page) adds a history entry. Incidental changes (scrolling or swiping to another page) only update the address. `popstate` restores the view. Code: the router section of `site/studio.js`.

## Alternatives considered
- **Keep replacing the address only** (the 5.3.4 behaviour). Refresh worked, but Back left the site, which is the most common way people lose their place.
- **A history entry for every page change.** Rejected: scrolling through a notebook would fill the history, and Back would step through pages one by one.

## Consequences
- Refresh restores the exact page, not only the notebook.
- Links to a notebook or page can be bookmarked in the same browser (notebooks still live only in that browser).
