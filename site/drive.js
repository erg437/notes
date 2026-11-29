/* Google Drive for _notes: sign in, keep notebooks in sync between devices, and keep snapshot backups.
   Everything lives in a hidden app folder in the user's own Drive that only _notes can see (scope drive.appdata).
   - Sync: each notebook is a file (nb-<id>.json); its PDF pages and images are separate files (a-…) uploaded once.
     Signing in on a second device pulls what the first has, then sends what only this device has. If the same notebook
     changed on both devices, both versions are kept. Deleting a notebook moves it to Recently deleted on the others.
   - Snapshots: Back up writes the whole library as one file (the newest three are kept); Restore adds what is missing.
   - Google's sign-in lasts about an hour and a website cannot renew it silently, so the app remembers who you are,
     pauses, and shows Reconnect; one tap and it carries on.
   - Nothing contacts Google until you press Sign in. The access token is kept for this tab only (session storage), so a page
     reload does not sign you out; it is gone when the tab closes, and Google ends it after about an hour. */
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
  var POLL_MS = 120000, SAVE_DELAY_MS = 15000;

  var token = '', tokenExpires = 0, gisReady = null, running = null, saveTimer = 0, pollTimer = 0, listeners = [];
  var lastError = '', phase = '';

  function readState() { try { return JSON.parse(localStorage.getItem(STATE_KEY) || '{}') || {}; } catch (error) { return {}; } }
  function writeState(patch) { try { localStorage.setItem(STATE_KEY, JSON.stringify(Object.assign(readState(), patch))); } catch (error) { /* private mode */ } }
  function changed() { listeners.forEach(function (fn) { try { fn(); } catch (error) { /* a listener must not stop sync */ } }); }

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

  var TOKEN_KEY = '_notes-drive-token';
  function keepToken() { try { sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ token: token, expires: tokenExpires })); } catch (error) { /* it just will not survive a reload */ } }
  function forgetToken() { token = ''; tokenExpires = 0; try { sessionStorage.removeItem(TOKEN_KEY); } catch (error) { /* nothing kept */ } }
  (function restoreToken() {
    try {
      var saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null');
      if (saved?.token && saved.expires > Date.now() + 60000) { token = saved.token; tokenExpires = saved.expires; }
    } catch (error) { /* no kept sign-in */ }
  })();
  function signedIn() { return !!token && Date.now() < tokenExpires - 30000; }
  function connected() { return !!readState().connected; }

  // prompt: '' reuses the earlier consent without asking again; 'consent' asks (first time).
  function getToken(prompt) {
    if (signedIn()) return Promise.resolve(token);
    return loadGoogle().then(function () {
      return new Promise(function (resolve, reject) {
        var client = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPE,
          callback: function (response) {
            if (response.error || !response.access_token) { reject(new Error(response.error || 'denied')); return; }
            token = response.access_token;
            tokenExpires = Date.now() + (Number(response.expires_in) || 3600) * 1000;
            keepToken();
            writeState({ connected: true });
            changed();
            resolve(token);
          },
          error_callback: function (error) { reject(new Error(error?.type || 'closed')); }
        });
        client.requestAccessToken({ prompt: prompt === undefined ? (connected() ? '' : 'consent') : prompt });
      });
    });
  }

  async function call(url, options) {
    if (!signedIn()) { var expired = new Error('expired'); expired.status = 401; changed(); throw expired; }
    var response = await fetch(url, Object.assign({}, options, { headers: Object.assign({}, options?.headers, { Authorization: 'Bearer ' + token }) }));
    if (response.status === 401) {
      // Google rejected the sign-in. Keep what it said, so the Account tab can show the reason instead of just "signed out".
      var error = new Error('expired'); error.status = 401;
      try { error.detail = (await response.clone().json()).error?.message || ''; } catch (parseError) { /* no detail */ }
      lastError = 'Google rejected the sign-in' + (error.detail ? ': ' + error.detail : '') + ' (' + new URL(url).pathname.replace('/drive/v3', '') + ')';
      forgetToken(); changed(); throw error;
    }
    if (!response.ok) {
      var failure = new Error('drive ' + response.status); failure.status = response.status;
      try { failure.detail = (await response.clone().json()).error?.message || ''; } catch (error) { /* no detail */ }
      throw failure;
    }
    return response;
  }

  async function listFiles() {
    var files = [], page = '';
    do {
      var query = new URLSearchParams({ spaces: 'appDataFolder', orderBy: 'createdTime desc', pageSize: '1000', fields: 'nextPageToken,files(id,name,createdTime,modifiedTime,size,appProperties)' });
      if (page) query.set('pageToken', page);
      var body = await (await call(API + '/files?' + query)).json();
      files = files.concat(body.files || []); page = body.nextPageToken || '';
    } while (page);
    return files;
  }

  // Create a file, or replace the content of an existing one (opts.id), with optional app properties.
  async function upload(name, text, opts) {
    opts = opts || {};
    var meta = opts.id ? {} : { name: name, parents: ['appDataFolder'], mimeType: 'application/json' };
    if (opts.props) meta.appProperties = opts.props;
    var size = new Blob([text]).size, method = opts.id ? 'PATCH' : 'POST', base = UPLOAD + '/files' + (opts.id ? '/' + opts.id : '');
    var fields = '&fields=id,name,createdTime,modifiedTime';
    if (size <= (window.NotesDrive.multipartLimit || MULTIPART_LIMIT)) {
      var boundary = 'notes' + Math.random().toString(36).slice(2);
      var body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
        '\r\n--' + boundary + '\r\nContent-Type: application/json\r\n\r\n' + text + '\r\n--' + boundary + '--';
      return (await call(base + '?uploadType=multipart' + fields, { method: method, headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body: body })).json();
    }
    // Large files: a resumable upload, started with the file's details, then the content.
    var start = await call(base + '?uploadType=resumable' + fields, { method: method, headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' }, body: JSON.stringify(meta) });
    var location = start.headers.get('Location');
    if (!location) throw new Error('no upload address');
    var done = await fetch(location, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text });
    if (!done.ok) { var failure = new Error('drive ' + done.status); failure.status = done.status; throw failure; }
    return done.json();
  }

  async function downloadText(id) { return (await call(API + '/files/' + encodeURIComponent(id) + '?alt=media')).text(); }
  async function remove(id) { await call(API + '/files/' + id, { method: 'DELETE' }); }

  // ---- snapshots ----
  async function snapshots() { return (await listFiles()).filter(function (file) { return /^notes-backup-/.test(file.name); }); }
  async function backup(data) {
    var name = 'notes-backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    var saved = await upload(name, JSON.stringify(data));
    // Check the new copy is really there before deleting any older one.
    var files = await snapshots();
    if (!files.some(function (file) { return file.id === saved.id; })) throw new Error('not saved');
    for (var file of files.filter(function (item) { return item.id !== saved.id; }).slice(KEEP - 1)) {
      try { await remove(file.id); } catch (error) { /* an old copy that stays is harmless */ }
    }
    return saved;
  }

  // ---- sync ----
  async function runSync() {
    var NB = window.NotesBackup.sync;
    NB.flush();
    var remoteFiles = await listFiles();
    var remote = new Map(), assets = new Map();
    remoteFiles.forEach(function (file) {
      if (/^nb-/.test(file.name) && file.appProperties?.nid) {
        var seen = remote.get(file.appProperties.nid);
        if (!seen || file.modifiedTime > seen.modified) remote.set(file.appProperties.nid, { fileId: file.id, hash: file.appProperties.hash, modified: file.modifiedTime });
      } else if (/^a-/.test(file.name)) assets.set(file.name, file.id);
    });
    var local = new Map(NB.snapshot().map(function (item) { return [item.id, item]; }));
    var base = readState().base || {}, next = Object.assign({}, base), open = NB.openId();
    var stats = { pulled: 0, pushed: 0, kept: 0, trashed: 0, removed: 0, errors: 0 }, touched = false;

    async function assetText(asset) {
      var id = assets.get(asset.name);
      return id ? downloadText(id) : null;
    }
    async function push(id, existing) {
      var exported = NB.export(id); if (!exported) return;
      for (var asset of NB.assets(exported.note)) {
        if (assets.has(asset.name)) continue;
        var text = await asset.load();
        if (text == null) continue;
        var saved = await upload(asset.name, text);
        assets.set(asset.name, saved.id);
      }
      var hash = NB.fingerprint(exported.note);
      await upload('nb-' + id + '.json', JSON.stringify(exported), { id: existing?.fileId, props: { nid: id, hash: hash } });
      next[id] = { l: hash, r: hash };
      stats.pushed += 1;
    }
    async function pull(id, entry) {
      var payload = JSON.parse(await downloadText(entry.fileId));
      for (var asset of NB.assets(payload.note)) {
        if (await asset.has()) continue;
        var text = await assetText(asset);
        if (text != null) await asset.put(text);
      }
      var hash = NB.apply(payload);
      next[id] = { l: hash, r: entry.hash };
      stats.pulled += 1; touched = true;
    }
    async function keepBoth(id, entry) {
      var payload = JSON.parse(await downloadText(entry.fileId));
      var copy = await NB.copy(payload, assetText, 'from another device');
      touched = true; stats.kept += 1;
      await push(id, entry);       // this device's version goes up over the other
      await push(copy.id, null);   // and the other device's version is kept as its own notebook
    }

    for (var id of new Set([].concat(Array.from(local.keys()), Array.from(remote.keys())))) {
      try {
        var l = local.get(id), r = remote.get(id), b = base[id];
        if (l && r) {
          if (l.hash === r.hash) { next[id] = { l: l.hash, r: r.hash }; continue; }
          var localChanged = !b || l.hash !== b.l, remoteChanged = !b || r.hash !== b.r;
          if (!localChanged && !remoteChanged) continue;
          if (localChanged && !remoteChanged) await push(id, r);
          else if (!localChanged) { if (id !== open) await pull(id, r); }
          else if (id !== open) await keepBoth(id, r);
        } else if (l && !r) {
          if (b && l.hash === b.l) {
            // Removed on another device and not changed here since: follow it into Recently deleted (or out of it).
            if (id === open) continue;
            if (l.deleted) NB.purge(id); else NB.trash(id);
            delete next[id]; stats.trashed += 1; touched = true;
          } else if (!(l.untouched && !b)) await push(id, null);
        } else if (r) {
          if (b && r.hash === b.r) { await remove(r.fileId); delete next[id]; stats.removed += 1; }
          else await pull(id, r);
        }
      } catch (error) {
        if (error.status === 401) throw error;
        stats.errors += 1; lastError = String(error.message || error) + (error.detail ? ': ' + error.detail : '') + (l?.title ? ' (' + l.title + ')' : '');
      }
    }
    if (touched) NB.commit();
    writeState({ base: next, lastSyncedAt: new Date().toISOString() });
    return stats;
  }

  function sync() {
    if (running) return running;
    if (!signedIn()) return Promise.reject(Object.assign(new Error('expired'), { status: 401 }));
    phase = 'syncing'; changed();
    running = runSync().then(function (stats) { lastError = stats.errors ? lastError : ''; return stats; })
      .finally(function () { running = null; phase = ''; changed(); });
    return running;
  }

  function describe(stats) {
    var parts = [];
    if (stats.pulled) parts.push(stats.pulled + (stats.pulled === 1 ? ' notebook' : ' notebooks') + ' from Drive');
    if (stats.pushed) parts.push(stats.pushed + (stats.pushed === 1 ? ' notebook' : ' notebooks') + ' sent to Drive');
    if (stats.kept) parts.push(stats.kept + (stats.kept === 1 ? ' notebook' : ' notebooks') + ' changed on both devices, so both copies were kept');
    if (stats.trashed) parts.push(stats.trashed + ' moved to Recently deleted, as on your other device');
    var problems = stats.errors ? ' ' + stats.errors + (stats.errors === 1 ? ' notebook' : ' notebooks') + ' could not sync: ' + lastError + '.' : '';
    return (parts.length ? 'Synced: ' + parts.join(', ') + '.' : stats.errors ? 'Sync had a problem.' : 'Everything is up to date.') + problems;
  }

  // Automatic sync while signed in: shortly after you save, when you come back to the tab, and every couple of minutes.
  function autoOn() { return readState().auto !== false; }
  function auto() {
    if (!signedIn()) { if (connected()) changed(); return; }
    if (running || document.hidden || !autoOn()) return;
    sync().then(changed, function () { changed(); });
  }
  function scheduleAfterSave() {
    if (!signedIn() || !autoOn()) return;
    clearTimeout(saveTimer); saveTimer = setTimeout(auto, SAVE_DELAY_MS);
  }
  function startAuto() {
    clearInterval(pollTimer); pollTimer = setInterval(auto, POLL_MS);
  }
  window.addEventListener('notes:saved', scheduleAfterSave);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) auto(); });

  function signOut() {
    var old = token;
    forgetToken(); clearInterval(pollTimer); clearTimeout(saveTimer); lastError = '';
    writeState({ connected: false, base: {}, lastSyncedAt: '', profile: null });
    try { if (old && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(old, function () {}); } catch (error) { /* nothing to revoke */ }
    changed();
  }

  // Name, email and photo come from the Drive API itself (about.get), which the drive.appdata scope allows, so no extra
  // permission is asked for. They are kept for display while the sign-in is paused.
  async function loadProfile() {
    try {
      // Plain fetch, not call(): a problem with the photo must never sign you out.
      var reply = await fetch(API + '/about?fields=user(displayName,emailAddress,photoLink)', { headers: { Authorization: 'Bearer ' + token } });
      if (!reply.ok) return;
      var user = (await reply.json()).user || {};
      writeState({ profile: { name: user.displayName || '', email: user.emailAddress || '', photo: user.photoLink || '' } });
      changed();
    } catch (error) { /* the account still works without a photo */ }
  }
  async function deleteAll() {
    var files = await listFiles();
    for (var file of files) await remove(file.id);
    writeState({ base: {}, lastSyncedAt: '', lastBackup: '' });
    changed();
    return files.length;
  }

  async function signInAndSync() {
    await getToken(connected() ? '' : 'consent');
    startAuto();
    loadProfile();
    return sync();
  }

  if (signedIn()) startAuto();

  window.NotesDrive = {
    signIn: signInAndSync, signOut: signOut, signedIn: signedIn, connected: connected, sync: sync, describe: describe,
    backup: backup, list: snapshots, download: function (id) { return downloadText(id).then(JSON.parse); },
    clientId: CLIENT_ID, multipartLimit: 0, onChange: function (fn) { listeners.push(fn); },
    setAuto: function (on) { writeState({ auto: !!on }); changed(); }, deleteAll: deleteAll, loadProfile: loadProfile,
    state: function () {
      var s = readState();
      return { connected: !!s.connected, signedIn: signedIn(), syncing: phase === 'syncing', lastSyncedAt: s.lastSyncedAt || '', lastBackup: s.lastBackup || '',
        error: lastError, auto: s.auto !== false, profile: s.profile || null };
    }
  };

  // ---- Settings → Account, the Library's account button, and the "Sync paused" prompt ----
  function wire() {
    var $ = function (id) { return document.getElementById(id); };
    if (!$('driveSignIn')) return;
    var status = $('driveStatus');
    var when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    var buttons = ['driveSignIn', 'driveSync', 'driveBackup', 'driveRestore', 'driveSignOut', 'driveDelete'];
    var busy = false, message = '', dismissed = false;

    function ago(iso) {
      var seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
      return seconds < 45 ? 'just now' : seconds < 3600 ? Math.round(seconds / 60) + ' min ago' : when.format(new Date(iso));
    }
    function explain(error) {
      var text = String(error?.message || error);
      if (text === 'offline') return 'Could not reach Google. Check your connection and try again.';
      if (text === 'expired' || error?.status === 401) return 'Your sign-in ended' + (error.detail ? ' (Google said: ' + error.detail + ')' : '') + '. Sign in again to carry on syncing.';
      if (/denied|access_denied|closed|popup/.test(text)) return 'Sign-in was cancelled or blocked. Allow the pop-up and try again.';
      if (error?.status === 403) return 'Google refused' + (error.detail ? ' (' + error.detail + ')' : '') + '. Make sure your account is added as a test user for this app.';
      return 'Something went wrong with Google Drive' + (error?.status ? ' (' + error.status + (error.detail ? ': ' + error.detail : '') + ')' : '') + '. Your notebooks here are unchanged.';
    }

    // The "Sync paused" prompt
    var pill = document.createElement('div');
    pill.className = 'sync-pill'; pill.hidden = true; pill.setAttribute('role', 'status');
    pill.innerHTML = '<span>Sync paused</span><button type="button" class="sync-pill-go">Reconnect</button><button type="button" class="sync-pill-close" aria-label="Dismiss">×</button>';
    document.body.appendChild(pill);

    // The Library's account button (bottom right): a sign-in icon, then your Google photo
    var button = document.createElement('button');
    button.type = 'button'; button.id = 'accountButton'; button.className = 'account-button';
    button.setAttribute('aria-haspopup', 'menu'); button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', 'accountMenu');
    button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-user"/></svg><img alt="" referrerpolicy="no-referrer" hidden><i class="account-dot" hidden></i>';
    var menu = document.createElement('div');
    menu.id = 'accountMenu'; menu.className = 'account-menu'; menu.setAttribute('role', 'menu'); menu.hidden = true;
    document.body.append(button, menu);

    function avatar(target, profile) {
      var img = target.querySelector('img'), icon = target.querySelector('svg');
      if (profile?.photo) { if (img.getAttribute('src') !== profile.photo) img.src = profile.photo; img.hidden = false; icon.style.display = 'none'; }
      else { img.hidden = true; icon.style.display = ''; }
    }
    function item(label, handler, quiet) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.className = 'account-menu-item' + (quiet ? ' is-quiet' : ''); b.textContent = label;
      b.addEventListener('click', function () { closeMenu(); handler(); });
      return b;
    }
    function closeMenu() { menu.hidden = true; button.setAttribute('aria-expanded', 'false'); }
    function openSettings() {
      if (!$('settingsDialog').open) { ($('topSettings').offsetParent ? $('topSettings') : $('gallerySettings')).click(); }
      setTimeout(function () { document.querySelector('[data-settings="account"]')?.click(); }, 60);
    }
    function renderMenu(state) {
      menu.replaceChildren();
      var head = document.createElement('div'); head.className = 'account-menu-head';
      var who = document.createElement('div'); who.className = 'account-who';
      var name = document.createElement('strong'), email = document.createElement('span');
      if (state.connected) { name.textContent = state.profile?.name || 'Signed in with Google'; email.textContent = state.profile?.email || ''; }
      else { name.textContent = 'Not signed in'; email.textContent = 'Keep your notebooks the same on every device.'; }
      who.append(name, email); head.append(who); menu.append(head);
      if (!state.connected) menu.append(item('Sign in with Google', reconnect));
      else if (!state.signedIn) menu.append(item('Reconnect to carry on syncing', reconnect));
      else menu.append(item('Sync now', function () { syncOnce(); }));
      menu.append(item('Account settings', openSettings, true));
      if (state.connected) menu.append(item('Sign out', doSignOut, true));
    }
    button.addEventListener('click', function () {
      if (!menu.hidden) { closeMenu(); return; }
      renderMenu(window.NotesDrive.state()); menu.hidden = false; button.setAttribute('aria-expanded', 'true'); menu.querySelector('button')?.focus();
    });
    document.addEventListener('pointerdown', function (event) { if (!menu.hidden && !menu.contains(event.target) && !button.contains(event.target)) closeMenu(); }, true);
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && !menu.hidden) { closeMenu(); button.focus(); } });

    function render() {
      var state = window.NotesDrive.state(), on = state.signedIn, profile = state.profile;
      $('driveSignedOut').hidden = on;
      ['driveSignedIn', 'driveSignOutGroup', 'driveSnapshots', 'driveData'].forEach(function (id) { $(id).hidden = !on; });
      $('driveSignIn').textContent = state.connected ? 'Sign in again' : 'Sign in';
      $('driveAuto').checked = state.auto;
      $('accountName').textContent = state.connected ? (profile?.name || 'Signed in with Google') : 'Not signed in';
      $('accountEmail').textContent = state.connected ? (profile?.email || '') : '';
      avatar($('accountAvatar'), profile);
      avatar(button, state.connected ? profile : null);
      button.setAttribute('aria-label', state.connected ? 'Account, ' + (profile?.name || 'signed in') + (on ? '' : ', sync paused') : 'Sign in to sync your notebooks');
      button.classList.toggle('is-signed-in', state.connected);
      button.querySelector('.account-dot').hidden = !(state.connected && !on);
      if (!busy) {
        status.textContent = message || (on ? (state.syncing ? 'Syncing…' : state.lastSyncedAt ? 'Synced ' + ago(state.lastSyncedAt) + '.' : 'Signed in.') +
          (state.error ? ' Problem: ' + state.error + '.' : '') + (state.lastBackup ? ' Last snapshot ' + ago(state.lastBackup) + '.' : '') : state.connected ? (state.error ? state.error + '. ' : 'Sync is paused because Google signed you out after a while. ') + 'Sign in again to carry on.' : 'Not signed in.');
      }
      pill.hidden = !(state.connected && !on) || dismissed;
      if (!menu.hidden) renderMenu(state);
    }
    async function run(label, work) {
      if (busy) return;
      busy = true; message = ''; buttons.forEach(function (id) { $(id).disabled = true; }); status.textContent = label;
      try { message = (await work()) || ''; } catch (error) { message = explain(error); window.NotesBackup?.toast(message); }
      busy = false; buttons.forEach(function (id) { $(id).disabled = false; }); render();
    }
    function reconnect() {
      dismissed = false;
      run('Signing in…', async function () {
        var stats = await window.NotesDrive.signIn();
        var text = window.NotesDrive.describe(stats);
        window.NotesBackup.toast(text, 'action');
        return text;
      });
    }
    function syncOnce() {
      run('Syncing…', async function () { var text = window.NotesDrive.describe(await window.NotesDrive.sync()); window.NotesBackup.toast(text, 'action'); return text; });
    }
    function doSignOut() { signOut(); message = ''; dismissed = true; render(); window.NotesBackup?.toast('Signed out of Google Drive. Notebooks here and in Drive stay as they are.'); }

    pill.querySelector('.sync-pill-go').addEventListener('click', reconnect);
    pill.querySelector('.sync-pill-close').addEventListener('click', function () { dismissed = true; render(); });
    $('driveSignIn').addEventListener('click', reconnect);
    $('driveSignOut').addEventListener('click', doSignOut);
    $('driveSync').addEventListener('click', syncOnce);
    $('driveAuto').addEventListener('change', function (event) { window.NotesDrive.setAuto(event.target.checked); });
    $('driveBackup').addEventListener('click', function () {
      run('Saving a snapshot…', async function () {
        var saved = await backup(await window.NotesBackup.build());
        writeState({ lastBackup: saved.createdTime || new Date().toISOString() });
        window.NotesBackup.toast('Snapshot saved to Google Drive.', 'action');
      });
    });
    $('driveRestore').addEventListener('click', function () {
      run('Looking for your latest snapshot…', async function () {
        var files = await snapshots();
        if (!files.length) return 'There is no snapshot in Drive yet.';
        status.textContent = 'Restoring…';
        var text = window.NotesBackup.message(await window.NotesBackup.restore(JSON.parse(await downloadText(files[0].id))));
        window.NotesBackup.toast(text, 'action');
        return text;
      });
    });
    $('driveDelete').addEventListener('click', async function () {
      if (!await window.NotesBackup.confirm('Delete everything _notes keeps in Drive?', 'This removes the synced notebooks and snapshots from your Google Drive. Notebooks on this device stay, and syncing will upload them again.', 'Delete from Drive')) return;
      run('Deleting…', async function () { var n = await window.NotesDrive.deleteAll(); return n ? 'Deleted ' + n + (n === 1 ? ' file' : ' files') + ' from Drive.' : 'There was nothing in Drive to delete.'; });
    });
    window.NotesDrive.onChange(function () { if (!busy) render(); });
    setInterval(function () { if (!busy) render(); }, 30000);
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
