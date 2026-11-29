# 0013 Google sign-in, sync between devices, and Drive snapshots

Date: 29 Nov 2026 (sync added in 5.17) · Status: accepted

## Context
Notebooks live only in the browser (local storage and IndexedDB). A backup file could be downloaded but not loaded back, and nothing left the device. The owner asked for a Google account option. The site is static (GitHub Pages), so there is no server to hold accounts or passwords. The earlier instruction not to change how notes are stored or backed up was lifted for this feature by the owner's request; local storage itself is unchanged.

## Decision
- **Sign in with Google Identity Services** (token flow, no server, no client secret). The OAuth client ID is public and lives in `site/drive.js`; it only works from the origins registered in Google Cloud (`https://erg437.github.io`). The app is in Testing mode, so only listed test users can sign in.
- **Scope `drive.appdata` only.** Backups go to a hidden app folder in the user's own Drive that only _notes can read; the rest of Drive is not visible to the app.
- **A Drive backup is the file Back up notebook already makes.** `buildBackup()` (editor.js) produces it for both. Each backup is a new file named `notes-backup-<time>.json`; after the new file is confirmed in the listing, all but the newest three are deleted. Uploads over 4 MB use Drive's resumable upload, smaller ones a single multipart request.
- **Restore only adds.** `restoreBackup()` adds notebooks whose id is not already here (with their PDF pages and images) and merges folders. A notebook that exists locally is never replaced, so a restore cannot lose newer writing. The same function serves Restore from Google Drive and Restore from a backup file.
- **Nothing contacts Google until Sign in is pressed.** The Google script loads on demand. The access token is kept in memory only (about an hour). The only thing remembered is `_notes-drive-v1` in local storage: whether the user signed in before and when the last backup finished.
- **Sync (5.17).** Each notebook is a file `nb-<id>.json` with its fingerprint in the file's app properties; PDF pages and images are separate files `a-…` uploaded once. A fingerprint is a hash of the notebook without `updatedAt`, `camera` and `doubleView`, so sync compares content, not clocks. Each device remembers, per notebook, the local and remote fingerprints at the last sync. Then: only remote changed → pull; only local changed → push; both changed → keep both (the other device's version becomes a new notebook titled "… (from another device)" and this device's version goes up over it); only here with a record → it was removed elsewhere, so it moves to Recently deleted here; only in Drive with a record → it was deleted for good here, so it is removed from Drive. A notebook that is open in the editor is never replaced mid-edit; it updates after you leave it. A notebook nobody has written in is not copied.
- **When it runs.** On sign-in (a second device pulls what the first has, then sends its own), shortly after you save, when you return to the tab, and every two minutes while signed in.
- **Google's sign-in lasts about an hour** and a website cannot renew it silently (that needs a server and a client secret). The app remembers that you signed in, pauses, and shows a "Sync paused · Reconnect" prompt; one tap signs in again and syncs.
- **Snapshots stay.** Save a snapshot / Restore the latest snapshot still write and read the whole library as one file (newest three kept), as a safety net beside sync.

## Consequences
- Tests fake the Google sign-in script and the Drive API, with two simulated devices (`tests/browser/t10-drive.mjs`); a real sign-in has to be checked by hand on the device.
- Orphaned asset files are not cleaned up when a notebook is deleted for good (they are small next to the notebooks and harmless).
- The settings search code owns the `hidden` attribute on Settings buttons, so the signed-in and signed-out groups are wrapper blocks (`display: contents`) rather than hidden buttons.
- Publishing the app to other users would need Google's verification and a privacy policy page.

## Addendum (5.19)
- The Account tab and the Library's account button show the Google name, email and photo from `GET /drive/v3/about?fields=user(...)`, which the `drive.appdata` scope allows, so no profile scope is needed. They are kept in `_notes-drive-v1` for display while sign-in is paused; Sign out removes them.
- Sync failures are reported with Google's reply instead of being counted as success.
- (5.19.2) The access token is kept in `sessionStorage` (key `_notes-drive-token`) so a reload does not sign you out; it is removed on Sign out and when Google rejects it, and it is never written to local storage.
