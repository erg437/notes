# _notes

A browser notebook for handwritten maths, typed notes, equations, graphs and PDFs.

Live site: https://erg437.github.io/notes/

The app is plain static files in [`site/`](site/). GitHub Pages publishes that folder as it is, using the workflow in `.github/workflows/pages.yml`; there is no build step. To try it locally, serve the folder with any static server, for example `python3 -m http.server -d site`.

Each visitor's notebooks remain in that visitor's browser storage and are not included in this repository.
