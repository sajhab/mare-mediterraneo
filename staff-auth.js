// Sign-in for the admin and cleaner pages, using Supabase Auth.
// The database decides what each role may see; this file only gets and renews the session.
function createStaffAuth(url, key, role, onSignedOut) {
  var store = 'mm_session_' + role;
  var session = null;
  var renewing = null;
  try { session = JSON.parse(sessionStorage.getItem(store)); } catch (e) { /* start signed out */ }

  function save(s) {
    session = s;
    if (s) sessionStorage.setItem(store, JSON.stringify(s));
    else sessionStorage.removeItem(store);
  }

  async function requestToken(grant, body) {
    var r = await fetch(url + '/auth/v1/token?grant_type=' + grant, {
      method: 'POST',
      headers: { 'apikey': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    var data = await r.json().catch(function() { return {}; });
    if (!r.ok) {
      var e = new Error(data.msg || data.error_description || 'Sign-in failed');
      e.status = r.status;
      throw e;
    }
    if (!data.user || !data.user.app_metadata || data.user.app_metadata.role !== role) {
      var denied = new Error('This account cannot use this page');
      denied.status = 403;
      throw denied;
    }
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + data.expires_in * 1000
    };
  }

  // Renews the session a minute before it ends. Calls made meanwhile share one renewal.
  async function token() {
    if (!session) throw new Error('Please sign in again');
    if (Date.now() < session.expires_at - 60000) return session.access_token;
    if (!renewing) {
      renewing = requestToken('refresh_token', { refresh_token: session.refresh_token })
        .then(save)
        .finally(function() { renewing = null; });
    }
    try {
      await renewing;
    } catch (e) {
      if (e.status) expire();
      throw e;
    }
    if (!session) throw new Error('Please sign in again');
    return session.access_token;
  }

  function expire() {
    if (!session) return;
    save(null);
    onSignedOut();
  }

  return {
    signedIn: function() { return !!session; },
    signIn: async function(email, password) { save(await requestToken('password', { email: email, password: password })); },
    signOut: function() {
      var old = session;
      if (old) {
        fetch(url + '/auth/v1/logout?scope=local', {
          method: 'POST', headers: { 'apikey': key, 'Authorization': 'Bearer ' + old.access_token }
        }).catch(function() { /* the session ends by itself */ });
      }
      expire();
    },
    // Same as fetch(), signed in as the current user.
    fetch: async function(address, options) {
      var opts = Object.assign({}, options);
      opts.headers = Object.assign({ 'apikey': key }, opts.headers, { 'Authorization': 'Bearer ' + await token() });
      var r = await fetch(address, opts);
      if (r.status === 401) expire();
      return r;
    }
  };
}

// Makes text safe to place inside HTML.
function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) { return '&#' + c.charCodeAt(0) + ';'; });
}
