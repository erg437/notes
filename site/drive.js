/* Google Drive for _notes: sign in, keep notebooks in sync between devices, and keep snapshot backups.
   Everything lives in a hidden app folder in the user's own Drive that only _notes can see (scope drive.appdata).
   - Sync: each notebook is a file (nb-<id>.json); its PDF pages and images are separate files (a-…) uploaded once.
     Signing in on a second device pulls what the first has, then sends what only this device has. If the same notebook
     changed on both devices, both versions are kept. Deleting a notebook moves it to Recently deleted on the others.
   - Snapshots: Back up writes the whole library as one file (the newest three are kept); Restore adds what is missing.
   - The browser token expires, so the app remembers which account is connected,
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

  var token = '', tokenExpires = 0, tokenAccount = '', authRevision = 0;
  var gisReady = null, signing = null, checkingAccount = null, running = null, saveTimer = 0, pollTimer = 0, listeners = [];
  var lastError = '', phase = '', unsavedState = {};
  var savedRevision = 0, syncedRevision = 0, waiting = 0, lastReport = '';
  function offline() { return navigator.onLine === false; }
  function syncLabel() {
    if (!connected()) return 'Saved locally';
    if (!signedIn()) return 'Saved locally · Drive paused';
    if (offline()) return 'Saved locally · Offline';
    if (phase) return 'Saved locally · Syncing';
    if (lastError) return 'Saved locally · Sync failed';
    if (waiting) return 'Saved locally · Sync pending';
    if (savedRevision !== syncedRevision) return autoOn() ? 'Saved locally · Queued' : 'Saved locally';
    return readState().lastSyncedAt ? 'Saved locally · Synced' : 'Saved locally';
  }
  function showSaveStatus() {
    var element = document.getElementById('saveStatus');
    if (!element || element.dataset.local !== 'Saved locally') return;
    var label = syncLabel();
    if (element.textContent !== label) element.textContent = label;
    element.title = lastError || label;
  }

  function readState() {
    try { return Object.assign({}, JSON.parse(localStorage.getItem(STATE_KEY) || '{}'), unsavedState); }
    catch (error) { return Object.assign({}, unsavedState); }
  }
  function writeState(patch) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(Object.assign(readState(), patch))); unsavedState = {}; }
    catch (error) { Object.assign(unsavedState, patch); }
  }
  function changed() { listeners.forEach(function (fn) { try { fn(); } catch (error) { /* a listener must not stop sync */ } }); }

  function googleAuth() {
    var auth = window.google?.accounts?.oauth2;
    return typeof auth?.initTokenClient === 'function' ? auth : null;
  }

  function loadGoogle() {
    if (gisReady) return gisReady;
    gisReady = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      var timer = setTimeout(failed, 12000);
      function failed() {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        gisReady = null;
        reject(new Error('google_unreachable'));
      }
      script.onload = function () {
        var auth = googleAuth();
        if (!auth) { failed(); return; }
        clearTimeout(timer);
        resolve(auth);
      };
      script.onerror = failed;
      document.head.appendChild(script);
    });
    return gisReady;
  }

  var TOKEN_KEY = '_notes-drive-token';
  function keepToken() {
    try { sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ token: token, expires: tokenExpires, account: tokenAccount })); }
    catch (error) { /* A browser that blocks session storage needs a fresh sign-in on reload. */ }
  }
  function forgetToken() {
    token = ''; tokenExpires = 0; tokenAccount = ''; authRevision++;
    clearInterval(pollTimer); clearTimeout(saveTimer);
    savedRevision = syncedRevision = waiting = 0; lastReport = '';
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (error) { /* nothing kept */ }
  }
  (function restoreToken() {
    try {
      var saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null');
      if (saved?.token && saved.expires > Date.now() + 30000) {
        token = saved.token; tokenExpires = saved.expires; tokenAccount = saved.account || '';
      }
    } catch (error) { /* no kept sign-in */ }
  })();
  function signedIn() {
    if (!token || Date.now() >= tokenExpires - 30000) return false;
    var state = readState();
    return !!state.connected && (!tokenAccount || tokenAccount === state.account);
  }
  function connected() { return !!readState().connected; }

  function askGoogle(auth) {
    var state = readState();
    var email = state.connected ? state.profile?.email : '';
    return new Promise(function (resolve, reject) {
      function fail(code) { clearTimeout(timer); reject(new Error(code)); }
      var timer = setTimeout(function () { fail('sign_in_timeout'); }, 120000);
      try {
        var client = auth.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPE,
          include_granted_scopes: false,
          callback: function (response) {
            clearTimeout(timer);
            if (response?.error || !response?.access_token) { fail(response?.error || 'access_denied'); return; }
            if (!(response.scope || '').split(/\s+/).includes(SCOPE)) { fail('missing_drive_permission'); return; }
            var lifetime = Number(response.expires_in);
            if (!Number.isFinite(lifetime) || lifetime <= 30) { fail('expired'); return; }
            resolve({ token: response.access_token, expires: Date.now() + lifetime * 1000 });
          },
          error_callback: function (error) { fail(error?.type || 'popup_closed'); }
        });
        client.requestAccessToken(email ? { prompt: '', login_hint: email } : { prompt: 'select_account' });
      } catch (error) { fail('google_client'); }
    });
  }

  function getToken() {
    var auth = googleAuth();
    if (auth) return askGoogle(auth);
    return loadGoogle().then(function (loaded) {
      // A popup opened after a slow script load can lose the original click's permission.
      if (!navigator.userActivation?.isActive) throw new Error('continue_sign_in');
      return askGoogle(loaded);
    });
  }

  function expired() { return Object.assign(new Error('expired'), { status: 401 }); }
  function assertSession(revision) { if (revision !== authRevision || !signedIn()) throw expired(); }

  async function driveRequest(bearer, url, options) {
    var response;
    try {
      response = await fetch(url, Object.assign({ signal: AbortSignal.timeout(options?.body ? 120000 : 45000) }, options, { headers: Object.assign({}, options?.headers, { Authorization: 'Bearer ' + bearer }) }));
    } catch (error) {
      throw new Error(error?.name === 'TimeoutError' ? 'google_timeout' : 'google_unreachable');
    }
    if (!response.ok) {
      var failure = response.status === 401 ? expired() : new Error('drive ' + response.status);
      failure.status = response.status;
      try {
        var detail = (await response.json()).error;
        failure.detail = typeof detail?.message === 'string' ? detail.message.slice(0, 260) : '';
        failure.reason = detail?.errors?.[0]?.reason || detail?.details?.find(function (item) { return item.reason; })?.reason || detail?.status;
      } catch (error) { /* no detail */ }
      throw failure;
    }
    return response;
  }

  async function call(url, options) {
    if (!tokenAccount) await verifySession();
    var revision = authRevision;
    assertSession(revision);
    try {
      var response;
      try {
        response = await driveRequest(token, url, options);
      } catch (err) {
        // Retry only reads. A timed-out upload might already have succeeded.
        if (options?.method || offline() || ![502,503,504].includes(err.status)) throw err;
        await new Promise(function (resolve) { setTimeout(resolve, 800); });
        assertSession(revision);
        response = await driveRequest(token, url, options);
      }
      assertSession(revision);
      return response;
    } catch (error) {
      if (error.status === 401 && revision === authRevision) {
        lastError = explain(error);
        forgetToken();
        changed();
      }
      throw error;
    }
  }

  function verifySession() {
    if (!signedIn()) return Promise.reject(expired());
    if (tokenAccount) return Promise.resolve();
    if (!checkingAccount) {
      var revision = authRevision;
      checkingAccount = connect({ token: token, expires: tokenExpires }, revision).catch(function (error) {
        if (revision === authRevision) {
          lastError = explain(error);
          forgetToken();
          changed();
        }
        throw error;
      }).finally(function () { checkingAccount = null; });
    }
    return checkingAccount;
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
    var done = await fetch(location, { signal: AbortSignal.timeout(180000), method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text });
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
    var revision = authRevision;
    if (await NB.flush() === false) throw new Error('library_unavailable');
    assertSession(revision);
    var remoteFiles = await listFiles();
    assertSession(revision);
    var remote = new Map(), assets = new Map();
    remoteFiles.forEach(function (file) {
      if (/^nb-/.test(file.name) && file.appProperties?.nid) {
        var seen = remote.get(file.appProperties.nid);
        if (!seen || file.modifiedTime > seen.modified) remote.set(file.appProperties.nid, { fileId: file.id, hash: file.appProperties.hash, modified: file.modifiedTime });
      } else if (/^a-/.test(file.name)) assets.set(file.name, file.id);
    });
    var capturedRevision = savedRevision;
    var local = new Map(NB.snapshot().map(function (item) { return [item.id, item]; }));
    var base = readState().base || {}, next = Object.assign({}, base), open = NB.openId();
    var stats = { deferred: 0, pulled: 0, pushed: 0, kept: 0, trashed: 0, removed: 0, errors: 0 }, touched = false;

    function canReplace(id) {
      assertSession(revision);
      // Listing files and downloading attachments can span many edits. Check
      // ownership and content immediately before changing the library.
      if (NB.openId() === id || NB.hashOf(id) !== (local.get(id)?.hash ?? null)) {
        stats.deferred += 1;
        return false;
      }
      return true;
    }
    async function readRemote(id, entry) {
      var payload = JSON.parse(await downloadText(entry.fileId));
      assertSession(revision);
      if (!payload?.note || payload.note.id !== id || !Array.isArray(payload.note.strokes) ||
          !Array.isArray(payload.note.objects)) throw new Error('bad_notebook');
      return payload;
    }
    async function assetText(asset) {
      assertSession(revision);
      var id = assets.get(asset.name);
      if (!id) throw new Error('missing_attachment');
      var data = await downloadText(id);
      assertSession(revision);
      if (!data) throw new Error('missing_attachment');
      return data;
    }
    async function push(id, existing) {
      var exported = NB.export(id); if (!exported) return;
      for (var asset of NB.assets(exported.note)) {
        if (assets.has(asset.name)) continue;
        var text = await asset.load();
        assertSession(revision);
        if (text == null) throw new Error('missing_attachment');
        var saved = await upload(asset.name, text);
        assets.set(asset.name, saved.id);
      }
      var hash = NB.fingerprint(exported.note);
      await upload('nb-' + id + '.json', JSON.stringify(exported), { id: existing?.fileId, props: { nid: id, hash: hash } });
      next[id] = { l: hash, r: hash };
      stats.pushed += 1;
    }
    async function pull(id, entry) {
      var payload = await readRemote(id, entry);
      for (var asset of NB.assets(payload.note)) {
        if (await asset.has()) continue;
        var text = await assetText(asset);
        if (text != null) await asset.put(text);
      }
      if (!canReplace(id)) return;
      var hash = NB.apply(payload);
      next[id] = { l: hash, r: entry.hash };
      stats.pulled += 1; touched = true;
    }
    async function keepBoth(id, entry) {
      var payload = await readRemote(id, entry);
      var copy = await NB.copy(payload, assetText, 'from another device', function () { return canReplace(id); });
      if (!copy) return;
      touched = true; stats.kept += 1;
      // Save the conflict copy in both places before replacing the original.
      if (await NB.commit() === false) throw new Error('library_unavailable');
      await push(copy.id, null);
      if (canReplace(id)) await push(id, entry);
    }

    for (var id of new Set([].concat(Array.from(local.keys()), Array.from(remote.keys())))) {
      try {
        assertSession(revision);
        var l = local.get(id), r = remote.get(id), b = base[id];
        if (l && r) {
          if (l.hash === r.hash) { next[id] = { l: l.hash, r: r.hash }; continue; }
          var localChanged = !b || l.hash !== b.l, remoteChanged = !b || r.hash !== b.r;
          if (!localChanged && !remoteChanged) continue;
          if (localChanged && !remoteChanged) await push(id, r);
          else if (id === open || id === NB.openId()) stats.deferred++;
          else if (!localChanged) await pull(id, r);
          else await keepBoth(id, r);
        } else if (l && !r) {
          if (b && l.hash === b.l) {
            // Removed on another device and not changed here since: follow it into Recently deleted (or out of it).
            if (!canReplace(id)) continue;
            if (l.deleted) NB.purge(id); else NB.trash(id);
            delete next[id]; stats.trashed += 1; touched = true;
          } else if (!(l.untouched && !b)) await push(id, null);
        } else if (r) {
          if (b && r.hash === b.r) { if (!canReplace(id)) continue; await remove(r.fileId); delete next[id]; stats.removed += 1; }
          else await pull(id, r);
        }
      } catch (error) {
        if (error.status === 401 || error.message === 'library_unavailable') throw error;
        stats.errors += 1; lastError = explain(error) + (l?.title ? ' (' + l.title + ')' : '');
      }
    }
    if (touched && await NB.commit() === false) throw new Error('library_unavailable');
    assertSession(revision);
    waiting = stats.deferred;
    var patch = { base: next };
    if (!stats.errors && !waiting) {
      patch.lastSyncedAt = new Date().toISOString();
      syncedRevision = capturedRevision;
    }
    writeState(patch);
    return stats;
  }

  function sync() {
    if (running) return running;
    if (offline()) return Promise.reject(new Error('offline'));
    if (!signedIn()) return Promise.reject(expired());
    phase = 'syncing'; changed();
    var revision = authRevision;
    running = Promise.resolve().then(async function () {
      // Existing tabs from before account verification may still have a valid access token.
      await verifySession();
      var stats = await runSync();
      if (!stats.errors) lastError = '';
      lastReport = describe(stats);
      return stats;
    }).catch(function (error) {
      if (revision === authRevision || signedIn()) lastError = explain(error);
      if (revision === authRevision && error.status === 401) forgetToken();
      throw error;
    }).finally(function () {
      running = null; phase = '';
      if (revision === authRevision && !lastError && !waiting && savedRevision !== syncedRevision) queueSync();
      changed();
    });
    return running;
  }

  function describe(stats) {
    var parts = [];
    if (stats.pulled) parts.push(stats.pulled + (stats.pulled === 1 ? ' notebook' : ' notebooks') + ' from Drive');
    if (stats.pushed) parts.push(stats.pushed + (stats.pushed === 1 ? ' notebook' : ' notebooks') + ' sent to Drive');
    if (stats.kept) parts.push(stats.kept + (stats.kept === 1 ? ' notebook' : ' notebooks') + ' changed on both devices, so both copies were kept');
    if (stats.trashed) parts.push(stats.trashed + ' moved to Recently deleted, as on your other device');
    if (stats.deferred) parts.push(stats.deferred + (stats.deferred === 1 ? ' notebook waiting' : ' notebooks waiting') + ' for the next sync. Return to the library to finish');
    var problems = stats.errors ? ' ' + stats.errors + (stats.errors === 1 ? ' notebook' : ' notebooks') + ' could not sync: ' + lastError + '.' : '';
    if (stats.deferred && parts.length === 1) return 'Sync pending. ' + parts[0] + '.' + problems;
    return (parts.length ? 'Synced: ' + parts.join(', ') + '.' : stats.errors ? 'Sync had a problem.' : 'Everything is up to date.') + problems;
  }

  function explain(error) {
    var code = String(error?.message || error);
    var detail = error?.detail ? ' (' + error.detail + ')' : '';
    var reason = String(error?.reason || '').toLowerCase();
    var messages = {
      offline: 'Offline. Reconnect to the internet to sync with Drive.',
      bad_notebook: 'Drive returned an incomplete notebook. The local copy was kept.',
      missing_attachment: 'A PDF page or image is missing. Sync stopped for this notebook.',
      continue_sign_in: 'Google is ready. Choose Continue with Google to open sign-in.',
      google_unreachable: 'Could not reach Google. Check your connection and try again.',
      google_timeout: 'Google took too long to reply. Try again in a moment.',
      popup_failed_to_open: 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
      popup_closed: 'The Google window was closed. Choose Sign in to try again.',
      sign_in_timeout: 'Google did not finish signing in. Close the sign-in window and try again.',
      sign_in_cancelled: 'Sign-in was cancelled. You can try again.',
      missing_drive_permission: 'Google Drive access was not granted. Try again and allow _notes access to its own Drive folder.',
      wrong_account: 'That is a different Google account. Reconnect to the original account, or sign out here before switching.',
      unidentified_account: 'Google Drive did not return an account identity. Try signing in again.',
      origin_mismatch: 'Google has not allowed sign-in from this address. Open _notes on GitHub Pages.',
      access_denied: 'Google did not grant access. Try again with an approved test user account.',
      admin_policy_enforced: 'Your Google account administrator has blocked access to _notes.',
      library_unavailable: 'Could not save your library on this device. Sync is paused. Download a backup of unsaved changes before reloading.'
    };
    if (Object.hasOwn(messages, code)) return messages[code];
    if (code === 'expired' || error?.status === 401) return 'Google ended the Drive session' + detail + '. Reconnect to carry on syncing.';
    if (reason === 'storagequotaexceeded') return 'This Google Drive is full. Notebook changes can still be saved on this device.';
    if (['service_disabled', 'accessnotconfigured'].includes(reason)) return 'The Google Drive API is disabled for this app' + detail + '.';
    if (error?.status === 403) return 'Google Drive refused access' + detail + '. Check that your Google account is an approved test user.';
    return 'Google Drive could not finish' + detail + '. Your notebooks are still on this device.';
  }

  // Automatic sync while signed in: shortly after you save, when you come back to the tab, and every couple of minutes.
  function autoOn() { return readState().auto !== false; }
  function auto() {
    if (!signedIn()) { if (connected()) changed(); return; }
    if (running || offline() || document.hidden || !autoOn()) return;
    sync().then(changed, function () { changed(); });
  }
  function queueSync() {
    if (!signedIn() || !autoOn() || offline()) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(auto, SAVE_DELAY_MS);
  }
  function scheduleAfterSave() {
    if (!connected()) return;
    var wasClean = savedRevision === syncedRevision;
    savedRevision++;
    if (wasClean) changed();
    queueSync();
  }
  window.addEventListener('online', function () { changed(); auto(); });
  window.addEventListener('offline', function () { clearTimeout(saveTimer); changed(); });
  window.addEventListener('notes:library', function () { if (waiting) auto(); });
  function startAuto() {
    clearInterval(pollTimer); pollTimer = setInterval(auto, POLL_MS);
  }
  window.addEventListener('notes:saved', scheduleAfterSave);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) auto(); });

  function signOut() {
    var old = signedIn() ? token : '';
    forgetToken(); lastError = '';
    writeState({ connected: false, account: '', base: {}, lastSyncedAt: '', lastBackup: '', profile: null });
    try { if (old) googleAuth()?.revoke(old, function () {}); } catch (error) { /* nothing to revoke */ }
    changed();
  }

  async function connect(credential, revision) {
    // This uses the same Drive permission as sync. Confirm the account before using any saved sync history.
    if (revision !== authRevision) throw new Error('sign_in_cancelled');
    var url = API + '/about?' + new URLSearchParams({ fields: 'user(permissionId,displayName,emailAddress,photoLink)' });
    var user = (await (await driveRequest(credential.token, url, { signal: AbortSignal.timeout?.(15000) })).json()).user;
    if (revision !== authRevision) throw new Error('sign_in_cancelled');
    if (credential.expires <= Date.now() + 30000) throw expired();
    var email = user?.emailAddress?.trim() || '';
    var account = user?.permissionId ? 'drive:' + user.permissionId : email ? 'email:' + email.toLowerCase() : '';
    if (!account) throw new Error('unidentified_account');
    var state = readState(), rememberedEmail = state.profile?.email?.toLowerCase();
    var sameAccount = state.account === account || (!state.account || state.account === 'email:' + rememberedEmail) &&
      rememberedEmail && rememberedEmail === email.toLowerCase();
    if (state.connected && (state.account || rememberedEmail) && !sameAccount) throw new Error('wrong_account');
    writeState(Object.assign(sameAccount ? {} : { base: {}, lastSyncedAt: '', lastBackup: '' }, {
      connected: true, account: account, profile: { name: user.displayName || '', email: email, photo: user.photoLink || '' }
    }));
    token = credential.token;
    tokenExpires = credential.expires;
    tokenAccount = account;
    authRevision++;
    keepToken();
    lastError = '';
    startAuto();
    changed();
  }
  async function deleteAll() {
    var files = await listFiles();
    for (var file of files) await remove(file.id);
    writeState({ base: {}, lastSyncedAt: '', lastBackup: '' });
    changed();
    return files.length;
  }

  function signInAndSync() {
    if (signing) return signing;
    if (signedIn()) return sync();
    var revision = authRevision;
    signing = getToken().then(function (credential) { return connect(credential, revision); }).then(sync)
      .finally(function () { signing = null; });
    return signing;
  }

  window.addEventListener('storage', function (event) {
    if (event.key !== STATE_KEY) return;
    if (token && tokenAccount && readState().account !== tokenAccount) forgetToken();
    changed();
  });

  window.NotesDrive = {
    showSaveStatus: showSaveStatus, signIn: signInAndSync, signOut: signOut, signedIn: signedIn, connected: connected, sync: sync, describe: describe,
    backup: backup, list: snapshots, download: function (id) { return downloadText(id).then(JSON.parse); },
    clientId: CLIENT_ID, multipartLimit: 0, onChange: function (fn) { listeners.push(fn); },
    setAuto: function (on) { writeState({ auto: !!on }); changed(); if (on) auto(); }, deleteAll: deleteAll,
    state: function () {
      var s = readState();
      return { connected: !!s.connected, signedIn: signedIn(), syncing: phase === 'syncing', lastSyncedAt: s.lastSyncedAt || '', lastBackup: s.lastBackup || '',
        offline: offline(), pending: savedRevision !== syncedRevision, deferred: waiting, report: lastReport,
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
    var busy = false, message = '', dismissed = false, continueSignIn = false, previouslySignedIn = signedIn();

    function ago(iso) {
      var seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
      return seconds < 45 ? 'just now' : seconds < 3600 ? Math.round(seconds / 60) + ' min ago' : when.format(new Date(iso));
    }
    $('driveOriginHelp').hidden = !location.hostname.endsWith('.chatgpt.site');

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
      document.querySelector('[data-settings="account"]')?.click();
    }
    function renderMenu(state) {
      menu.replaceChildren();
      var head = document.createElement('div'); head.className = 'account-menu-head';
      var who = document.createElement('div'); who.className = 'account-who';
      var name = document.createElement('strong'), email = document.createElement('span');
      if (state.connected) { name.textContent = state.profile?.name || 'Google account'; email.textContent = state.profile?.email || ''; }
      else { name.textContent = 'Not signed in'; email.textContent = 'Keep your notebooks the same on every device.'; }
      who.append(name, email);
      if (state.connected) {
        var line = document.createElement('span');
        line.className = 'drive-summary';
        line.textContent = state.error || (state.deferred ? 'Return to the library to finish syncing.' : syncLabel());
        who.append(line);
      }
      head.append(who); menu.append(head);
      if (!state.connected) menu.append(item(continueSignIn ? 'Continue with Google' : 'Sign in with Google', reconnect));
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
      if (previouslySignedIn && !on && /^Synced|^Everything is up to date/.test(message)) message = '';
      previouslySignedIn = on;
      showSaveStatus();
      if (!busy) $('driveSync').disabled = on && (state.offline || state.syncing);
      $('driveSignedOut').hidden = on;
      ['driveSignedIn', 'driveSnapshots', 'driveData'].forEach(function (id) { $(id).hidden = !on; });
      $('driveSignOutGroup').hidden = !state.connected;
      $('driveSignIn').textContent = continueSignIn ? 'Continue with Google' : state.connected ? 'Reconnect' : 'Sign in';
      $('driveAuto').checked = state.auto;
      $('accountName').textContent = state.connected ? (profile?.name || 'Signed in with Google') : 'Not signed in';
      $('accountEmail').textContent = state.connected ? (profile?.email || '') : '';
      avatar($('accountAvatar'), profile);
      avatar(button, state.connected ? profile : null);
      button.setAttribute('aria-label', state.connected ? 'Account, ' + (profile?.name || 'signed in') + (on ? '' : ', sync paused') : 'Sign in to sync your notebooks');
      button.classList.toggle('is-signed-in', state.connected);
      button.querySelector('.account-dot').hidden = !(state.connected && !on);
      if (!busy) {
        var notice = on && (state.offline ? (state.auto ? 'Offline. Sync resumes when you reconnect.' : 'Offline. Sync manually after reconnecting.') :
          state.syncing ? 'Syncing…' : state.error || (state.deferred ? 'Sync pending. Return to the library to finish.' :
            state.pending ? (state.auto ? 'Changes saved locally. Waiting to sync.' : 'Changes saved locally. Choose Sync now to send them to Drive.') : ''));
        status.textContent = (on && state.offline ? notice : message) || notice || state.error || (on ? (state.syncing ? 'Syncing…' : state.lastSyncedAt ? 'Synced ' + ago(state.lastSyncedAt) + '.' : 'Signed in.') +
          (state.lastBackup ? ' Last snapshot ' + ago(state.lastBackup) + '.' : '') : state.connected ? 'Sync is paused. Reconnect to Google Drive.' : 'Not signed in.');
      } else if (busy === 'Signing in…' && on && state.syncing) status.textContent = 'Connected. Syncing notebooks…';
      pill.hidden = !(state.connected && !on) || dismissed;
      if (!menu.hidden) renderMenu(state);
    }
    async function run(label, work, isSignIn) {
      if (busy) return;
      busy = label; message = ''; buttons.forEach(function (id) { $(id).disabled = true; }); status.textContent = label;
      try {
        message = (await work()) || '';
      } catch (error) {
        message = explain(error);
        continueSignIn = error?.message === 'continue_sign_in';
        if (isSignIn && !$('settingsDialog').open) openSettings();
        if (!continueSignIn) window.NotesBackup?.toast(message);
      }
      busy = false; buttons.forEach(function (id) { $(id).disabled = false; }); render();
    }
    function reconnect() {
      dismissed = false;
      continueSignIn = false;
      run('Signing in…', async function () {
        var stats = await window.NotesDrive.signIn();
        var text = window.NotesDrive.describe(stats);
        window.NotesBackup.toast(text, 'action');
        return text;
      }, true);
    }
    function syncOnce() {
      run('Syncing…', async function () { var text = window.NotesDrive.describe(await window.NotesDrive.sync()); window.NotesBackup.toast(text, 'action'); return text; });
    }
    function doSignOut() { signOut(); message = ''; dismissed = true; continueSignIn = false; render(); window.NotesBackup?.toast('Signed out of Google Drive. Notebooks here and in Drive stay as they are.'); }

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
    window.NotesDrive.onChange(function () { if (!busy) message = ''; render(); });
    setInterval(function () { if (!busy) render(); }, 30000);
    render();
  }

  Promise.resolve(window.NotesReady).then(function () {
    wire();
    if (signedIn()) verifySession().then(function () { startAuto(); auto(); }, function () {});
  });
})();
