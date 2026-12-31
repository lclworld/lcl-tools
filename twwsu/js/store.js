/* TWWSU storage. Every change is saved on this device first. If the Google
   Sheet is connected, changes go there and the other devices' changes come back.
   Keys start with twwsu_ because other apps share this web address. */
window.Store = (function () {
  "use strict";
  const HUB = (window.TWWSU_CONFIG || {}).HUB_URL || "";
  const read = (k, d) => { try { const v = localStorage.getItem("twwsu_" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem("twwsu_" + k, JSON.stringify(v)); return true; } catch (e) { S.status = "full"; return false; } };
  const drop = (k) => { try { localStorage.removeItem("twwsu_" + k); } catch (e) {} };

  const S = { days: {}, status: "idle", onchange: () => {} };
  // Read again before every write, so two open tabs never undo each other.
  const load = () => { S.days = read("days", {}); };
  load();
  const dirty = () => read("dirty", []);

  S.hasHub = !!HUB;
  S.signedIn = () => !!read("token", "");
  S.waiting = () => dirty().length;
  S.lastSync = () => read("lastSync", 0);

  // changes: { date: { type?, note?, church? } }. Returns what was there before, for Undo.
  S.save = (changes) => {
    load();
    const before = {}, list = new Set(dirty());
    Object.keys(changes).forEach((d) => {
      const old = S.days[d] || { type: "", note: "", church: false, updated: 0 };
      before[d] = { type: old.type, note: old.note, church: old.church };
      S.days[d] = Object.assign({}, old, changes[d], { updated: Math.max(Date.now(), old.updated + 1) });
      list.add(d);
    });
    const ok = write("days", S.days) && write("dirty", [...list]);
    S.onchange();
    if (ok) later();
    return before;
  };

  // Backup files. Bringing one in keeps any date the file does not mention.
  S.backup = () => { load(); return JSON.stringify({ app: "TWWSU", version: 1, days: S.days }, null, 1); };
  S.restore = (text) => {
    let f; try { f = JSON.parse(text); } catch (e) { throw new Error("That file could not be read."); }
    if (!f || f.app !== "TWWSU" || !f.days) throw new Error("That is not a TWWSU file.");
    const changes = {};
    Object.keys(f.days).forEach((d) => { const v = Days.clean(d, f.days[d]); if (v) changes[d] = { type: v.type, note: v.note, church: v.church }; });
    S.save(changes);
    return Object.keys(changes).length;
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
  const later = () => { clearTimeout(timer); timer = setTimeout(S.sync, 1200); };

  S.sync = async () => {
    if (!HUB || !S.signedIn()) return;
    if (running) { again = true; return; }
    running = true; again = false; S.status = "syncing"; S.onchange();
    try {
      load();
      const sent = {};
      dirty().forEach((d) => { if (S.days[d]) sent[d] = S.days[d]; });
      const out = await call("sync", { days: sent });
      if (out.status !== "ok") {
        if (out.code === "SIGNIN") drop("token");
        S.status = out.code === "SIGNIN" ? "signin" : "error";
      } else {
        load(); // she may have tapped something while we waited
        write("dirty", dirty().filter((d) => !sent[d] || S.days[d].updated !== sent[d].updated));
        if (Days.merge(S.days, out.days || {})) write("days", S.days);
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
    write("token", out.token); write("dirty", Object.keys(S.days));
    S.status = "idle";
    return S.sync();
  };
  S.signOut = async () => { try { await call("signOut", {}); } catch (e) {} drop("token"); S.status = "idle"; S.onchange(); };

  window.addEventListener("online", S.sync);
  window.addEventListener("storage", (e) => { if (e.key === "twwsu_days") { load(); S.onchange(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { load(); S.onchange(); S.sync(); } });
  return S;
})();
