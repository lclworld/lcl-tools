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
var TABS = {
  'Days': ['DATE', 'TYPE', 'NOTE', 'CHURCH', 'UPDATED'],
  'Devices': ['TOKEN HASH', 'DEVICE', 'CREATED', 'EXPIRES']
};

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || '';
  if (action === 'config') return json_({ status: 'ok', clientId: prop_('OAUTH_CLIENT_ID') || '' });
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
  var clientId = prop_('OAUTH_CLIENT_ID');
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

// Takes the days changed on one device and returns every day.
// The newest change to a date wins, so sending the same thing twice is safe.
function sync_(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_('Days'), values = sh.getDataRange().getValues(), at = {}, days = {};
    for (var i = 1; i < values.length; i++) {
      var d = text_(values[i][0]);
      if (!d) continue;
      at[d] = i + 1;
      days[d] = { type: text_(values[i][1]), note: text_(values[i][2]), church: text_(values[i][3]) === 'yes', updated: Number(values[i][4]) || 0 };
    }
    var sent = body.days || {}, fresh = [];
    Object.keys(sent).forEach(function (d) {
      var v = sent[d];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !v || !(Number(v.updated) > (days[d] ? days[d].updated : 0))) return;
      days[d] = { type: String(v.type || '').slice(0, 20), note: String(v.note || '').slice(0, 300), church: v.church === true, updated: Number(v.updated) };
      // The leading apostrophe keeps dates and notes as plain text, never a formula.
      var line = ["'" + d, "'" + days[d].type, "'" + days[d].note, days[d].church ? 'yes' : '', days[d].updated];
      if (at[d]) sh.getRange(at[d], 1, 1, 5).setValues([line]); else fresh.push(line);
    });
    if (fresh.length) sh.getRange(sh.getLastRow() + 1, 1, fresh.length, 5).setValues(fresh);
    return { status: 'ok', days: days };
  } finally { lock.releaseLock(); }
}

// ---------------------------------------------------------------- helpers

function sheet_(name) {
  var id = prop_('SHEET_ID');
  if (!id) throw new Error('Run setup once in the Apps Script editor.');
  var ss = SpreadsheetApp.openById(id), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(TABS[name]); sh.setFrozenRows(1); }
  return sh;
}
function text_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Africa/Accra', 'yyyy-MM-dd') : String(v == null ? '' : v); }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

// Run once from the editor. Makes the private Sheet and asks for permission.
function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SHEET_ID')) props.setProperty('SHEET_ID', SpreadsheetApp.create('TWWSU').getId());
  Object.keys(TABS).forEach(function (n) { sheet_(n); });
  var missing = ['OWNER_EMAIL', 'OAUTH_CLIENT_ID'].filter(function (k) { return !props.getProperty(k); });
  Logger.log(missing.length ? 'Still to add in Script Properties: ' + missing.join(', ') : 'All set. Now deploy.');
}
