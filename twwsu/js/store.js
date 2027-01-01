/* TWWSU storage. Every change is saved on this device first. If the Google
   Sheet is connected, changes go there and the other devices' changes come back.
   Keys start with twwsu_ because other apps share this web address. */
window.Store = (function () {
  "use strict";
  const HUB = (window.TWWSU_CONFIG || {}).HUB_URL || "";
  const read = (k, d) => { try { const v = localStorage.getItem("twwsu_" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem("twwsu_" + k, JSON.stringify(v)); return true; } catch (e) { S.status = "full"; return false; } };
  const drop = (k) => { try { localStorage.removeItem("twwsu_" + k); } catch (e) {} };

  /* Each table is { key: { ...values, updated } } and becomes one tab in the Sheet.
     Those in DATED use the date as the key, the rest use a short id. */
  const DATED = ["Days", "Taps", "Mornings", "Word", "Evenings", "Body", "Weeks"];
  const TABLES = DATED.concat("Settings", "Prophecies", "Confessions", "Moments", "Medicine", "Lcl", "Asera", "Money", "People", "Gifts", "Care");
  const S = { t: {}, status: "idle", onchange: () => {} };
  const plain = (v) => {
    const o = { updated: Number(v.updated) || 0 };
    Object.keys(v).slice(0, 40).forEach((k) => { if (k !== "updated" && /^[a-z]\w{0,30}$/i.test(k)) o[k] = String(v[k] == null ? "" : v[k]).slice(0, 2000); });
    return o;
  };
  const clean = (n, k, v) => !v || typeof v !== "object" ? null : n === "Days" ? Days.clean(k, v)
    : (DATED.includes(n) ? Days.isDate(k) : /^[\w-]{1,40}$/.test(k) && !(k in {})) ? plain(v) : null;

  // Read again before every write, so two open tabs never undo each other.
  const load = () => {
    TABLES.forEach((n) => { S.t[n] = read(n, {}); });
    const first = read("days", null); // from the first version of the app
    if (first) { Days.merge(S.t.Days, first); if (write("Days", S.t.Days)) { write("dirty", { Days: Object.keys(S.t.Days) }); drop("days"); } }
    S.days = S.t.Days;
  };
  const dirty = () => { const d = read("dirty", {}); return Array.isArray(d) ? { Days: d } : d; };
  load();

  S.hasHub = !!HUB;
  S.signedIn = () => !!read("token", "");
  S.waiting = () => Object.values(dirty()).reduce((a, l) => a + l.length, 0);
  S.lastSync = () => read("lastSync", 0);

  // put("Days", { "2027-06-09": { type: "off" } }) changes only what it names.
  // It returns what was there before, for Undo.
  S.put = (n, changes) => {
    load();
    const before = {}, d = dirty(), list = new Set(d[n] || []);
    Object.keys(changes).forEach((k) => {
      const old = S.t[n][k] || (n === "Days" ? { type: "", note: "", church: false, updated: 0 } : { updated: 0 });
      before[k] = {};
      Object.keys(changes[k]).forEach((f) => { before[k][f] = old[f] === undefined ? "" : old[f]; });
      S.t[n][k] = Object.assign({}, old, changes[k], { updated: Math.max(Date.now(), old.updated + 1) });
      list.add(k);
    });
    d[n] = [...list];
    const ok = write(n, S.t[n]) && write("dirty", d);
    S.onchange();
    if (ok) later();
    return before;
  };

  // Backup files. Bringing one in keeps anything the file does not mention.
  S.backup = () => { load(); return JSON.stringify({ app: "TWWSU", version: 2, tables: S.t }, null, 1); };
  S.restore = (text) => {
    let f; try { f = JSON.parse(text); } catch (e) { throw new Error("That file could not be read."); }
    if (!f || f.app !== "TWWSU" || !(f.tables || f.days)) throw new Error("That is not a TWWSU file.");
    const tables = f.tables || { Days: f.days };
    let count = 0;
    TABLES.forEach((n) => {
      const changes = {};
      Object.keys(tables[n] || {}).forEach((k) => { const v = clean(n, k, tables[n][k]); if (v) { delete v.updated; changes[k] = v; } });
      if (n === "Days") count = Object.keys(changes).length;
      if (Object.keys(changes).length) S.put(n, changes);
    });
    return count;
  };

  // ------------------------------------------------------------- Google Sheet
  async function call(action, data) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 45000);
    try {
      const r = await fetch(HUB, {
        method: "POST", cache: "no-store", signal: ctrl.signal,
        headers: { "Content-Type": "text/plain;charset=utf-8" }, // no preflight, Apps Script cannot answer one
        body: JSON.stringify(Object.assign({ action, token: read("token", "") }, data))
      });
      return await r.json();
    } finally { clearTimeout(t); }
  }

  let timer = 0, running = false, again = false;
  const later = () => { clearTimeout(timer); timer = setTimeout(() => S.sync(false), 1200); };

  // Opening the app asks for every tab. After a tap only what changed is sent, which is quicker.
  S.sync = async (all) => {
    if (!HUB || !S.signedIn()) return;
    if (running) { again = true; return; }
    running = true; again = false; S.status = "syncing"; S.onchange();
    try {
      load();
      const sent = {}, was = dirty(), names = TABLES.filter((n) => all !== false || (was[n] || []).length);
      if (!names.length) names.push("Days");
      names.forEach((n) => { sent[n] = {}; (was[n] || []).forEach((k) => { if (S.t[n][k]) sent[n][k] = S.t[n][k]; }); });
      const out = await call("sync", { tables: sent });
      if (out.status !== "ok") {
        if (out.code === "SIGNIN") drop("token");
        S.status = out.code === "SIGNIN" ? "signin" : "error";
      } else {
        load(); // she may have tapped something while we waited
        const left = dirty(), got = out.tables || {};
        names.forEach((n) => {
          left[n] = (left[n] || []).filter((k) => !sent[n][k] || S.t[n][k].updated !== sent[n][k].updated);
          let changed = false;
          Object.keys(got[n] || {}).forEach((k) => {
            const v = clean(n, k, got[n][k]);
            if (v && v.updated > ((S.t[n][k] && S.t[n][k].updated) || 0)) { S.t[n][k] = v; changed = true; }
          });
          if (changed) write(n, S.t[n]);
        });
        write("dirty", left);
        write("lastSync", Date.now());
        S.status = "idle";
      }
    } catch (e) { S.status = "offline"; }
    running = false; S.onchange();
    if (again) later();
  };

  S.clientId = async () => (await (await fetch(HUB + "?action=config", { cache: "no-store" })).json()).clientId || "";
  S.signIn = async (idToken, device) => {
    const out = await call("signIn", { idToken, device });
    if (out.status !== "ok") throw new Error(out.message || "Sign in did not work. Try again.");
    // First time on this device: send everything already saved here.
    load();
    write("token", out.token); write("dirty", Object.fromEntries(TABLES.map((n) => [n, Object.keys(S.t[n])])));
    S.status = "idle";
    return S.sync();
  };
  S.signOut = async () => { try { await call("signOut", {}); } catch (e) {} drop("token"); S.status = "idle"; S.onchange(); };

  window.addEventListener("online", S.sync);
  window.addEventListener("storage", (e) => { if (TABLES.some((n) => e.key === "twwsu_" + n)) { load(); S.onchange(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { load(); S.onchange(); S.sync(); } });
  return S;
})();
