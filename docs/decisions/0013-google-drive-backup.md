# 0013 Google sign-in with Drive backup and restore

Date: 29 Nov 2026 · Status: accepted

## Context
Notebooks live only in the browser (local storage and IndexedDB). A backup file could be downloaded but not loaded back, and nothing left the device. The owner asked for a Google account option. The site is static (GitHub Pages), so there is no server to hold accounts or passwords. The earlier instruction not to change how notes are stored or backed up was lifted for this feature by the owner's request; local storage itself is unchanged.

## Decision
- **Sign in with Google Identity Services** (token flow, no server, no client secret). The OAuth client ID is public and lives in `site/drive.js`; it only works from the origins registered in Google Cloud (`https://erg437.github.io`). The app is in Testing mode, so only listed test users can sign in.
- **Scope `drive.appdata` only.** Backups go to a hidden app folder in the user's own Drive that only _notes can read; the rest of Drive is not visible to the app.
- **A Drive backup is the file Back up notebook already makes.** `buildBackup()` (editor.js) produces it for both. Each backup is a new file named `notes-backup-<time>.json`; after the new file is confirmed in the listing, all but the newest three are deleted. Uploads over 4 MB use Drive's resumable upload, smaller ones a single multipart request.
- **Restore only adds.** `restoreBackup()` adds notebooks whose id is not already here (with their PDF pages and images) and merges folders. A notebook that exists locally is never replaced, so a restore cannot lose newer writing. The same function serves Restore from Google Drive and Restore from a backup file.
- **Nothing contacts Google until Sign in is pressed.** The Google script loads on demand. The access token is kept in memory only (about an hour). The only thing remembered is `_notes-drive-v1` in local storage: whether the user signed in before and when the last backup finished.
- **No automatic sync.** Backup and restore are buttons. Two-way sync (conflicts, deletions, offline queues) is a separate piece of work.

## Consequences
- Tests fake the Google sign-in script and the Drive API (`tests/browser/t10-drive.mjs`); a real sign-in has to be checked by hand on the device.
- The settings search code owns the `hidden` attribute on Settings buttons, so the signed-in and signed-out groups are wrapper blocks (`display: contents`) rather than hidden buttons.
- Publishing the app to other users would need Google's verification and a privacy policy page.
