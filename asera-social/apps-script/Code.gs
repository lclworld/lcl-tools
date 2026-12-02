/**
 * Asēra Social Planner backend (read only).
 * The Google Sheet is the database. Claude writes to it from chat.
 * This script only lets the app read it and logs who opened the app.
 *
 * Setup: in the Asēra Social Planner Sheet, Extensions > Apps Script, paste this file,
 * save, Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 */

const TABS = { POSTS: 'Posts', ASSETS: 'Assets', AUDIO: 'Audio', SETTINGS: 'Settings', ACTIVITY: 'Activity Log', LOGIN: 'Login Log', WAITLIST: 'Waitlist' };

function readTab_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  const values = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
  const head = values.shift().map(h => String(h).trim());
  return values
    .filter(r => r.some(c => String(c).trim() !== ''))
    .map(r => { const o = {}; head.forEach((h, i) => { if (h) o[h] = r[i]; }); return o; });
}

function readSettings_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS.SETTINGS);
  const out = { lists: {}, keys: {} };
  if (!sh) return out;
  const v = sh.getDataRange().getDisplayValues();
  const head = v[0] || [];
  head.forEach((h, c) => {
    if (!h || h === 'Key' || h === 'Value') return;
    out.lists[h] = v.slice(1).map(r => r[c]).filter(x => String(x).trim() !== '');
  });
  const k = head.indexOf('Key'), val = head.indexOf('Value');
  if (k >= 0 && val >= 0) v.slice(1).forEach(r => { if (r[k]) out.keys[r[k]] = r[val]; });
  return out;
}

function recentActivity_() {
  const rows = readTab_(TABS.ACTIVITY);
  return rows.slice(-25).reverse();
}

function logLogin_(role, device) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(TABS.LOGIN);
  if (!sh) { sh = ss.insertSheet(TABS.LOGIN); sh.appendRow(['Timestamp', 'Role', 'Device']); sh.setFrozenRows(1); }
  sh.appendRow([new Date(), role || '', String(device || '').slice(0, 120)]);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.action === 'login') { logLogin_(p.role, p.device); return json_({ status: 'ok' }); }
    if (p.action === 'ping') return json_({ status: 'ok' });
    return json_({
      status: 'ok',
      posts: readTab_(TABS.POSTS),
      assets: readTab_(TABS.ASSETS),
      audio: readTab_(TABS.AUDIO),
      waitlist: readTab_(TABS.WAITLIST),
      settings: readSettings_(),
      activity: recentActivity_(),
      fetched: new Date().toISOString()
    });
  } catch (err) {
    return json_({ status: 'error', message: String(err) });
  }
}
