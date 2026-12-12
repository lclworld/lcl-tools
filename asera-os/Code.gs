/**
 * Asēra OS backend (Google Apps Script)
 * Bind this script to the Asēra OS Google Sheet, run setup() once,
 * then Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).
 * The app sends the catalogue (packaging items + recipes) on first connect.
 */

const TABS = {
  Items:   ['id','name','kind','group','product','reorderPoint','leadDays','supplier','unitCost','active','fillG'],
  Recipes: ['id','sku','itemId','qty'],
  Ledger:  ['id','ts','date','type','ref','itemId','qty','note','role'],
  Batches: ['id','ts','date','product','batchCode','batchG','regular','discovery','refill','sample','wastageG','note','role'],
  Orders:  ['id','ts','date','orderNo','channel','delivery','lines','outer','sticker','value','note','role'],
  Prices:   ['id','label','price'],
  Expenses: ['id','name','amount','frequency','date','active','note'],
  Settings: ['id','value'],
  SyncLog: ['ts','sheet','rows']
};
const TEXT_COLS = ['id','ts','date','ref','itemId','sku','orderNo','batchCode','lines'];

function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(TABS[name]);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, TABS[name].length).setFontWeight('bold').setBackground('#313D00').setFontColor('#F6F4F0');
    }
  });
}

function sheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) { setup(); return SpreadsheetApp.getActive().getSheetByName(name); }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function readTab_(name) {
  const sh = sheet_(name);
  if (sh.getLastRow() < 2) return [];
  const values = sh.getDataRange().getValues();
  const head = values.shift();
  const tz = Session.getScriptTimeZone();
  return values.filter(r => r[0] !== '').map(r => {
    const o = {};
    head.forEach((k, i) => {
      let v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, tz, k === 'ts' ? "yyyy-MM-dd'T'HH:mm:ss" : 'yyyy-MM-dd');
      o[k] = v;
    });
    return o;
  });
}

function doGet(e) {
  setup();
  const out = { ok: true, serverTime: new Date().toISOString() };
  ['Items','Recipes','Ledger','Batches','Orders','Prices','Expenses','Settings'].forEach(n => out[n] = readTab_(n));
  return json_(out);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    setup();
    const body = JSON.parse(e.postData.contents || '{}');
    (body.ops || []).forEach(op => {
      if (!TABS[op.sheet] || !op.rows || !op.rows.length) return;
      if (op.mode === 'upsert') upsert_(op.sheet, op.rows); else append_(op.sheet, op.rows);
    });
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function ids_(sh) {
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => String(r[0]));
}

function toRow_(head, obj) {
  return head.map(k => (obj[k] === undefined || obj[k] === null) ? '' : obj[k]);
}

function formatText_(sh, head, startRow, n) {
  head.forEach((k, i) => {
    if (TEXT_COLS.indexOf(k) > -1) sh.getRange(startRow, i + 1, n, 1).setNumberFormat('@');
  });
}

// Append rows, skipping any id already present (safe for offline retries)
function append_(name, rows) {
  const sh = sheet_(name);
  const head = TABS[name];
  const seen = new Set(ids_(sh));
  const fresh = rows.filter(r => r.id && !seen.has(String(r.id)));
  if (!fresh.length) return;
  const start = sh.getLastRow() + 1;
  formatText_(sh, head, start, fresh.length);
  sh.getRange(start, 1, fresh.length, head.length).setValues(fresh.map(r => toRow_(head, r)));
  sheet_('SyncLog').appendRow([new Date().toISOString(), name, fresh.length]);
}

// Insert or replace rows by id
function upsert_(name, rows) {
  const sh = sheet_(name);
  const head = TABS[name];
  const existing = ids_(sh);
  rows.forEach(r => {
    const i = existing.indexOf(String(r.id));
    if (i > -1) {
      sh.getRange(i + 2, 1, 1, head.length).setValues([toRow_(head, r)]);
    } else {
      const start = sh.getLastRow() + 1;
      formatText_(sh, head, start, 1);
      sh.getRange(start, 1, 1, head.length).setValues([toRow_(head, r)]);
      existing.push(String(r.id));
    }
  });
}
