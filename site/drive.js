/* Google Drive backup for _notes.
   Sign in with Google, then keep copies of your notebooks in a hidden app folder in your own Drive that only _notes
   can see (the drive.appdata scope). Nothing here changes how notebooks are stored in the browser: a Drive backup is
   the same file the Back up button downloads, and restoring only adds notebooks that are not already here.
   - Google's sign-in script loads only when you press Sign in, so nothing contacts Google before that.
   - The access token lives in memory only and expires after about an hour; sign in again when asked.
   - Each backup is a new file; the newest three are kept and older ones are deleted. */
(function () {
  'use strict';
  // The OAuth client ID is public by design. It only works from the origins registered in Google Cloud.
  var CLIENT_ID = '402303336441-ve2s4nk25irmv0u0hk0g8jmimqk40sh6.apps.googleusercontent.com';
  var SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  var API = 'https://www.googleapis.com/drive/v3';
  var UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
  var KEEP = 3;
  var MULTIPART_LIMIT = 4 * 1024 * 1024;
  var STATE_KEY = '_notes-drive-v1';

  var token = '', tokenExpires = 0, tokenClient = null, gisReady = null, busy = false;

  function readState() { try { return JSON.parse(localStorage.getItem(STATE_KEY) || '{}') || {}; } catch (error) { return {}; } }
  function writeState(patch) { try { localStorage.setItem(STATE_KEY, JSON.stringify(Object.assign(readState(), patch))); } catch (error) { /* private mode */ } }

  function loadGoogle() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    if (gisReady) return gisReady;
    gisReady = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = resolve;
      script.onerror = function () { gisReady = null; reject(new Error('offline')); };
      document.head.appendChild(script);
    });
    return gisReady;
  }

  function signedIn() { return !!token && Date.now() < tokenExpires - 30000; }

  // prompt: '' reuses the earlier consent without asking again; 'consent' asks (first time).
  function getToken(prompt) {
    if (signedIn()) return Promise.resolve(token);
    return loadGoogle().then(function () {
      return new Promise(function (resolve, reject) {
        tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPE,
          callback: function (response) {
            if (response.error || !response.access_token) { reject(new Error(response.error || 'denied')); return; }
            token = response.access_token;
            tokenExpires = Date.now() + (Number(response.expires_in) || 3600) * 1000;
            writeState({ connected: true });
            resolve(token);
          },
          error_callback: function (error) { reject(new Error(error?.type || 'closed')); }
        });
        tokenClient.requestAccessToken({ prompt: prompt === undefined ? (readState().connected ? '' : 'consent') : prompt });
      });
    });
  }

  async function call(url, options, retry) {
    var access = await getToken();
    var response = await fetch(url, Object.assign({}, options, { headers: Object.assign({}, options?.headers, { Authorization: 'Bearer ' + access }) }));
    if (response.status === 401 && retry !== false) { token = ''; return call(url, options, false); }
    if (!response.ok) { var error = new Error('drive ' + response.status); error.status = response.status; throw error; }
    return response;
  }

  async function list() {
    var query = new URLSearchParams({ spaces: 'appDataFolder', orderBy: 'createdTime desc', pageSize: '50', fields: 'files(id,name,createdTime,size)' });
    return (await (await call(API + '/files?' + query)).json()).files || [];
  }

  async function upload(name, text) {
    var meta = { name: name, parents: ['appDataFolder'], mimeType: 'application/json' };
    var size = new Blob([text]).size;
    if (size <= (window.NotesDrive.multipartLimit || MULTIPART_LIMIT)) {
      var boundary = 'notes' + Math.random().toString(36).slice(2);
      var body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
        '\r\n--' + boundary + '\r\nContent-Type: application/json\r\n\r\n' + text + '\r\n--' + boundary + '--';
      return (await call(UPLOAD + '/files?uploadType=multipart&fields=id,name,createdTime', {
        method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body: body
      })).json();
    }
    // Large backups (PDFs and images): a resumable upload, started with the file's details, then the content.
    var start = await call(UPLOAD + '/files?uploadType=resumable&fields=id,name,createdTime', {
      method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' }, body: JSON.stringify(meta)
    });
    var location = start.headers.get('Location');
    if (!location) throw new Error('no upload address');
    var done = await fetch(location, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text });
    if (!done.ok) { var failure = new Error('drive ' + done.status); failure.status = done.status; throw failure; }
    return done.json();
  }

  async function backup(data) {
    var text = JSON.stringify(data);
    var name = 'notes-backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    var saved = await upload(name, text);
    // Check the new copy is really there before deleting any older one.
    var files = await list();
    if (!files.some(function (file) { return file.id === saved.id; })) throw new Error('not saved');
    for (var file of files.filter(function (item) { return item.id !== saved.id; }).slice(KEEP - 1)) {
      try { await call(API + '/files/' + file.id, { method: 'DELETE' }); } catch (error) { /* an old copy that stays is harmless */ }
    }
    return saved;
  }

  async function download(id) {
    return (await call(API + '/files/' + encodeURIComponent(id) + '?alt=media')).json();
  }

  function signOut() {
    var old = token;
    token = ''; tokenExpires = 0;
    writeState({ connected: false });
    try { if (old && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(old, function () {}); } catch (error) { /* nothing to revoke */ }
  }

  window.NotesDrive = { signIn: function () { return getToken(readState().connected ? '' : 'consent'); }, signOut: signOut, signedIn: signedIn, backup: backup, list: list, download: download, clientId: CLIENT_ID, multipartLimit: 0 };

  // ---- Settings → Notebook → Google Drive ----
  function wire() {
    var $ = function (id) { return document.getElementById(id); };
    if (!$('driveSignIn')) return;
    var status = $('driveStatus');
    var when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

    function say(text) { status.textContent = text; }
    function lastText() {
      var last = readState().lastBackup;
      return last ? 'Last backed up ' + when.format(new Date(last)) + '.' : 'No backup in Drive yet.';
    }
    function render() {
      var on = signedIn();
      $('driveSignedOut').hidden = on;
      $('driveSignedIn').hidden = !on;
      $('driveSignIn').textContent = readState().connected ? 'Sign in again' : 'Sign in with Google';
      if (!busy) say(on ? lastText() : readState().connected ? 'Signed out after a while. Sign in again to back up or restore.' : 'Not signed in.');
    }
    function explain(error) {
      var text = String(error?.message || error);
      if (text === 'offline') return 'Could not reach Google. Check your connection and try again.';
      if (/denied|access_denied|closed|popup/.test(text)) return 'Sign-in was cancelled or blocked. Allow the pop-up and try again.';
      if (error?.status === 403) return 'Google refused. Make sure your account is added as a test user for this app.';
      if (error?.status === 401) return 'Your sign-in ended. Sign in again.';
      return 'Something went wrong with Google Drive. Your notebooks here are unchanged.';
    }
    async function run(label, work) {
      if (busy) return;
      busy = true; ['driveSignIn', 'driveBackup', 'driveRestore', 'driveSignOut'].forEach(function (id) { $(id).disabled = true; });
      say(label);
      var after = '';
      try { after = (await work()) || ''; } catch (error) { after = explain(error); window.NotesBackup?.toast(after); }
      busy = false; ['driveSignIn', 'driveBackup', 'driveRestore', 'driveSignOut'].forEach(function (id) { $(id).disabled = false; });
      render();
      if (after) say(after);
    }

    $('driveSignIn').addEventListener('click', function () {
      run('Opening Google sign-in…', async function () { await window.NotesDrive.signIn(); window.NotesBackup?.toast('Signed in to Google Drive.', 'action'); });
    });
    $('driveSignOut').addEventListener('click', function () { signOut(); render(); window.NotesBackup?.toast('Signed out of Google Drive. Backups already in Drive stay there.'); });
    $('driveBackup').addEventListener('click', function () {
      run('Backing up…', async function () {
        var saved = await backup(await window.NotesBackup.build());
        writeState({ lastBackup: saved.createdTime || new Date().toISOString() });
        window.NotesBackup.toast('Backed up to Google Drive.', 'action');
      });
    });
    $('driveRestore').addEventListener('click', function () {
      run('Looking for your latest backup…', async function () {
        var files = await list();
        if (!files.length) return 'There is no backup in Drive yet.';
        say('Restoring…');
        var result = await window.NotesBackup.restore(await download(files[0].id));
        var message = window.NotesBackup.message(result);
        window.NotesBackup.toast(message, 'action');
        return message;
      });
    });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
