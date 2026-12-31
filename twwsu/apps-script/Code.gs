/**
 * TWWSU (Google Apps Script web app)
 *
 * Saves the app's data in a private Google Sheet and gives it back to the
 * owner's other devices. The same sign in as the CEO Hub, without the daily PIN.
 *
 * Nothing private lives in this file. The Sheet ID, the owner's email and the
 * Google Client ID live in Script Properties (see SETUP.md).
 * Deploy: Execute as Me, access Anyone. Every request except config, ping and
 * signIn needs a device that has signed in with the owner's Google account.
 */

var DEVICE_DAYS = 180; // a signed in device is remembered this long
var TABS = { // the app's own tabs (Days, Taps, Settings...) are made the first time they are needed
  'Devices': ['TOKEN HASH', 'DEVICE', 'CREATED', 'EXPIRES']
};

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || '';
  if (action === 'config') return json_({ status: 'ok', clientId: clientId_() });
  if (action === 'ping') return json_({ status: 'ok', message: 'TWWSU is running' });
  return json_({ status: 'error', message: 'Unknown action' });
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents) || {}; } catch (err) { body = {}; }
  try {
    if (body.action === 'signIn') return json_(signIn_(body));
    var row = findDevice_(body.token);
    if (!row) return json_({ status: 'error', code: 'SIGNIN', message: 'Please sign in with Google again.' });
    if (body.action === 'sync') return json_(sync_(body));
    if (body.action === 'signOut') { sheet_('Devices').deleteRow(row); return json_({ status: 'ok' }); }
    return json_({ status: 'error', message: 'Unknown action' });
  } catch (err) {
    return json_({ status: 'error', message: String(err && err.message || err) });
  }
}

// ---------------------------------------------------------------- sign in

function signIn_(body) {
  var clientId = clientId_();
  var owner = String(prop_('OWNER_EMAIL') || '').trim().toLowerCase();
  if (!clientId || !owner) return { status: 'error', message: 'The script is not set up yet.' };
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(body.idToken || ''),
    { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return { status: 'error', message: 'Google sign in could not be checked. Try again.' };
  var info = JSON.parse(res.getContentText());
  var ok = info.aud === clientId && String(info.email || '').toLowerCase() === owner &&
    String(info.email_verified) === 'true' && Number(info.exp) * 1000 > Date.now();
  if (!ok) return { status: 'error', message: 'This Google account cannot open TWWSU.' };
  var token = Utilities.getUuid() + Utilities.getUuid(), now = Date.now();
  sheet_('Devices').appendRow([hash_(token), "'" + String(body.device || 'Device').slice(0, 80), new Date(now), new Date(now + DEVICE_DAYS * 86400000)]);
  return { status: 'ok', token: token };
}

function findDevice_(token) {
  if (!token) return 0;
  var values = sheet_('Devices').getDataRange().getValues(), h = hash_(token);
  for (var i = 1; i < values.length; i++) {
    if (values[i][0] === h) return new Date(values[i][3]).getTime() > Date.now() ? i + 1 : 0;
  }
  return 0;
}

// ---------------------------------------------------------------- saving

// Takes { tab: { key: { field: value, updated } } } and returns every row of
// those tabs. The newest change to a row wins, so sending twice is safe.
// A field the tab has not seen before becomes a new column, so new parts of the
// app do not need a new version of this script.
function sync_(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sent = body.tables || {}, out = {};
    Object.keys(sent).slice(0, 20).forEach(function (name) {
      if (/^[A-Z][A-Za-z ]{1,30}$/.test(name) && !TABS[name]) out[name] = syncTab_(name, sent[name] || {});
    });
    return { status: 'ok', tables: out };
  } finally { lock.releaseLock(); }
}

function syncTab_(name, sent) {
  var sh = sheet_(name), values = sh.getDataRange().getValues();
  var head = values[0].map(String), at = {}, rows = {}, fresh = [], grew = false;
  for (var i = 1; i < values.length; i++) {
    var key = text_(values[i][0]);
    if (!key) continue;
    at[key] = i + 1;
    rows[key] = { updated: Number(values[i][1]) || 0 };
    for (var c = 2; c < head.length; c++) if (head[c]) rows[key][head[c]] = text_(values[i][c]);
  }
  Object.keys(sent).forEach(function (key) {
    var v = sent[key];
    if (key.length > 60 || !v || !(Number(v.updated) > (rows[key] ? rows[key].updated : 0))) return;
    var row = { updated: Number(v.updated) };
    Object.keys(v).slice(0, 40).forEach(function (f) {
      if (f === 'updated' || !/^[A-Za-z]\w{0,30}$/.test(f)) return;
      if (head.indexOf(f, 2) < 0) { head.push(f); grew = true; }
      row[f] = v[f] === true ? 'yes' : v[f] === false || v[f] == null ? '' : String(v[f]).slice(0, 2000);
    });
    rows[key] = row;
    if (!at[key]) fresh.push(key);
    at[key] = at[key] || -1;
    row.changed = true;
  });
  // A Sheet tab has a fixed size, so make room before writing past its edge.
  var needRows = sh.getLastRow() + fresh.length, needCols = head.length;
  if (needRows > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), needRows - sh.getMaxRows() + 200);
  if (needCols > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), needCols - sh.getMaxColumns());
  if (grew) sh.getRange(1, 1, 1, head.length).setValues([head]);
  // The leading apostrophe keeps dates, times and notes as plain text, never a formula.
  function line(key) {
    return head.map(function (f, c) { return c === 0 ? "'" + key : c === 1 ? rows[key].updated : rows[key][f] ? "'" + rows[key][f] : ''; });
  }
  Object.keys(rows).forEach(function (key) {
    if (rows[key].changed && at[key] > 0) sh.getRange(at[key], 1, 1, head.length).setValues([line(key)]);
  });
  if (fresh.length) sh.getRange(sh.getLastRow() + 1, 1, fresh.length, head.length).setValues(fresh.map(line));
  Object.keys(rows).forEach(function (key) { delete rows[key].changed; });
  return rows;
}

// ---------------------------------------------------------------- helpers

function sheet_(name) {
  var id = prop_('SHEET_ID');
  if (!id) throw new Error('Run setup once in the Apps Script editor.');
  var ss = SpreadsheetApp.openById(id), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(TABS[name] || ['KEY', 'UPDATED']); sh.setFrozenRows(1); }
  return sh;
}
function text_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Africa/Accra', 'yyyy-MM-dd') : String(v == null ? '' : v); }
// Private values come from Script Properties, or from a second file named Private
// that exists only in the Apps Script project, never in GitHub.
function prop_(k) {
  return PropertiesService.getScriptProperties().getProperty(k) || (typeof PRIVATE !== 'undefined' && PRIVATE[k]) || null;
}
// The Google Client ID is shared with the CEO Hub. If it is not set here, it is
// read once from the Hub's public config and remembered.
function clientId_() {
  var id = prop_('OAUTH_CLIENT_ID');
  if (id || !prop_('CLIENT_ID_FROM')) return id || '';
  id = JSON.parse(UrlFetchApp.fetch(prop_('CLIENT_ID_FROM') + '?action=config').getContentText()).clientId || '';
  if (id) PropertiesService.getScriptProperties().setProperty('OAUTH_CLIENT_ID', id);
  return id;
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

// Run once from the editor. Makes the private Sheet and asks for permission.
function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!prop_('SHEET_ID')) props.setProperty('SHEET_ID', SpreadsheetApp.create('TWWSU').getId());
  Object.keys(TABS).forEach(function (n) { sheet_(n); });
  Logger.log(prop_('OWNER_EMAIL') && clientId_() ? 'All set.' : 'Still to add in Script Properties: OWNER_EMAIL and OAUTH_CLIENT_ID');
}
