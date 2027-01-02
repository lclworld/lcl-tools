/* TWWSU frame, Month screen and Settings. Now and Morning are in daily.js,
   Evening and Life in areas.js. */
(function () {
  "use strict";
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const long = (d) => MONTHS[+d.slice(5, 7) - 1] + " " + +d.slice(8);
  const full = (d) => WEEK[Days.weekday(d)] + " " + long(d);
  const ICON = {
    now: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    morning: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 5v4M4.500 10.500l1.800 1.800M19.500 10.500l-1.800 1.800"/>',
    evening: '<path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/>',
    life: '<path d="M12 20s-8-4.800-8-10.400A4.400 4.400 0 0 1 12 7a4.400 4.400 0 0 1 8 2.600C20 15.200 12 20 12 20z"/>',
    month: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>'
  };
  const icon = (n) => `<svg aria-hidden="true" viewBox="0 0 24 24">${ICON[n]}</svg>`;

  const TABS = [["now", "Today"], ["morning", "Morning"], ["evening", "Evening"], ["life", "Life"], ["month", "Month"]];
  const SCREEN = { now: () => Daily.now(), morning: () => Daily.morning(), evening: () => Areas.evening().replace("</header>", () => "</header>" + Cover.pack()), life: () => Areas.life(), month: () => ui.settings ? settings() : month() };

  const today = () => Days.today();
  const ui = { tab: "now", settings: false, ym: today().slice(0, 7), day: today(), seen: today(), range: null, undo: null, said: "", confirm: false };

  // ------------------------------------------------------------------ Month
  function cell(d) {
    if (!d) return "<span></span>";
    const r = Days.resolve(Store.days, d), t = today();
    const church = r.church && r.type === "free";
    const label = r.church ? "Church" : Days.TYPES[r.type].short;
    const inRange = ui.range && ui.range.to && d >= ui.range.from && d <= ui.range.to;
    const on = ui.range ? inRange || d === ui.range.from : d === ui.day;
    const on_ = Areas.on(d), say = [full(d), Days.TYPES[r.type].name, r.church && "church", d === t && "today", r.note].concat(on_.map((x) => x.text)).filter(Boolean).join(", ");
    return `<button class="day t-${church ? "church" : r.type}${on ? " on" : ""}${d === t ? " today" : ""}" data-day="${d}" aria-pressed="${on}" aria-label="${esc(say)}">
      <b>${+d.slice(8)}</b><small>${label}</small>${r.note || on_.length ? "<i></i>" : ""}</button>`;
  }

  function sheet() {
    const g = ui.range, r = Days.resolve(Store.days, ui.day);
    const undo = ui.undo ? `<p class="said" role="status">${esc(ui.said)} <button class="link" data-do="undo">Undo</button></p>` : "";
    if (g && !g.to) return `<h2>From ${full(g.from)}</h2><p>Now tap the last day.</p><button class="btn soft" data-do="cancel">Cancel</button>`;
    const chips = (now) => `<div class="chips">${Object.keys(Days.TYPES).map((t) =>
      `<button class="chip t-${t}" data-type="${t}" aria-pressed="${t === now}">${Days.TYPES[t].name}</button>`).join("")}</div>`;
    if (g) return `<h2>${long(g.from)} to ${long(g.to)}</h2><p>${Days.range(g.from, g.to).length} days. What are they?</p>${chips("")}<button class="btn soft" data-do="cancel">Cancel</button>`;
    return `<h2>${full(ui.day)}</h2><p>${Days.describe(r)}</p>${Areas.on(ui.day).map((x) => `<button class="item ${Areas.hue(x.area)}" data-l="go" data-a="${x.area}"><span>${esc(x.text)}</span></button>`).join("")}${chips(r.type)}
      ${r.canAddChurch ? `<button class="btn soft" data-do="church">${r.church ? "Take church off" : "Add church"}</button>` : ""}
      <label for="note">Note</label><input id="note" maxlength="300" autocomplete="off" placeholder="Anything to remember" value="${esc(r.note)}">
      ${undo}
      <button class="btn" data-do="four">Set 4 days of cover</button>
      <div class="two"><button class="btn soft" data-do="range">Set a range</button>
      <button class="btn soft" data-do="reset"${r.set ? "" : " disabled"}>Back to usual</button></div>`;
  }

  function month() {
    const [y, m] = [ui.ym.slice(0, 4), +ui.ym.slice(5) - 1], away = ui.ym !== today().slice(0, 7);
    const paused = Store.status === "signin" ? `<button class="notice" data-do="settings">Your Sheet is waiting. Sign in again when you can.</button>`
      : Store.status === "full" ? `<p class="notice">This device is out of space, so changes are not being kept.</p>` : "";
    return `<header><div><h1 aria-live="polite">${MONTHS[m]}</h1>${away || ui.day !== today()
          ? `<p>${y} <button class="link" data-do="today">Back to today</button></p>` : `<p>${y}. Tap a date to set it</p>`}</div>
        <div class="moves"><button class="round" data-do="prev" aria-label="Month before">${icon("left")}</button>
        <button class="round" data-do="next" aria-label="Month after">${icon("right")}</button>
        <button class="round" data-do="settings" aria-label="Settings">${icon("gear")}</button></div></header>${paused}
      <div class="cols"><section aria-label="Calendar">
        <div class="grid">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => `<em>${w}</em>`).join("")}${Days.monthGrid(ui.ym).map(cell).join("")}</div>
      </section><section class="card" aria-label="Chosen day">${sheet()}</section></div>`;
  }

  // --------------------------------------------------------------- Settings
  function ago(ms) {
    if (!ms) return "Not yet";
    const n = Math.round((Date.now() - ms) / 60000);
    return n < 1 ? "Just now" : n < 60 ? n + " min ago" : n < 1440 ? Math.round(n / 60) + " h ago" : long(Days.today(new Date(ms)));
  }
  function settings() {
    const w = Store.waiting();
    const word = { syncing: "Saving to your Sheet", offline: "No connection. Your changes are safe here and will go up later.", error: "The Sheet did not answer. Your changes are safe here.", signin: "Sign in again to carry on." }[Store.status];
    const sheetCard = !Store.hasHub ? `<p>Not connected yet. Everything is saved on this device.</p>`
      : Store.signedIn() ? `<p>${word || "Connected. Last saved: " + ago(Store.lastSync()) + "."}${w ? ` ${w} ${w === 1 ? "change" : "changes"} waiting to go up.` : ""}</p>
          <div class="two"><button class="btn" data-do="sync">Save now</button><button class="btn soft" data-do="signout">Sign out</button></div>`
      : `<p>${word || "Sign in once on this device and your dates match everywhere."}</p><div id="gbtn"></div>`;
    return `<header><div><h1>Settings</h1><p>${ui.said ? esc(ui.said) : "Your times, your data and your devices"}</p></div>
        <button class="round" data-do="close" aria-label="Back to Month">${icon("left")}</button></header>
      <div class="cols even"><section class="card"><h2>Google Sheet</h2>${sheetCard}</section>
      <section class="card"><h2>Your file</h2><p>Keep a copy of your dates and answers, or bring in a copy.</p>
        <button class="btn" data-do="backup">Save a copy</button>
        <label class="btn soft" for="file">Bring in a file</label><input type="file" id="file" class="hide" accept=".json,application/json">
      </section>${Word.settings()}${Daily.settings()}</div><p class="mid">Version ${VERSION}</p>`;
  }

  // Google's button is drawn by Google, so it is placed after our own drawing.
  let clientId = "", gbtn = null;
  async function googleButton() {
    const slot = $("#gbtn"); if (!slot) return;
    if (gbtn) { slot.replaceWith(gbtn); return; }
    gbtn = slot;
    const fail = (t) => { gbtn = null; const s = $("#gbtn"); if (s) s.innerHTML = `<button class="btn soft" data-do="retry">${esc(t)} Try again</button>`; };
    try {
      clientId = clientId || await Store.clientId();
      if (!clientId) return fail("Sign in is not set up yet.");
      if (!(window.google && google.accounts)) await new Promise((ok, no) => {
        const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = ok; s.onerror = no; document.head.append(s);
      });
      google.accounts.id.initialize({ client_id: clientId, callback: async (r) => {
        ui.said = "Checking your sign in"; draw();
        try { await Store.signIn(r.credential, device()); gbtn = null; ui.said = "You are signed in on this device"; } catch (e) { ui.said = e.message; }
        draw();
      } });
      google.accounts.id.renderButton(gbtn, { theme: "outline", size: "large", shape: "pill", text: "signin_with" });
    } catch (e) { fail("Could not reach Google."); }
  }
  function device() {
    const u = navigator.userAgent, f = (l) => (l.find(([r]) => r.test(u)) || [0, ""])[1];
    return (f([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Mac/, "Mac"], [/Windows/, "Windows"]]) || "Device") + " " + f([[/Edg/, "Edge"], [/CriOS|Chrome/, "Chrome"], [/Safari/, "Safari"], [/Firefox/, "Firefox"]]);
  }

  // ---------------------------------------------------------------- drawing
  let shown = "";
  const VERSION = Number(($('meta[name="twwsu-version"]') || {}).content) || 0;
  // Phones hold on to old files. Each time she opens the app it asks if there is a newer one,
  // and takes it only when nothing is being written.
  async function newer() {
    try {
      const m = /name="twwsu-version" content="(\d+)"/.exec(await (await fetch("./?t=" + Date.now(), { cache: "no-store" })).text()), v = m ? +m[1] : 0;
      if (v <= VERSION || sessionStorage.getItem("twwsu_version") === String(v)) return;
      if (pressing || choosing() || Word.screen() || $("main textarea, main [id^=f_], main #mx, main #cv_typed, main #callme")) return;
      sessionStorage.setItem("twwsu_version", String(v)); location.replace("./?v=" + v);
    } catch (e) { /* no connection: what is here keeps working */ }
  }
  function draw() {
    const main = $("main"), at = document.activeElement;
    // Remember where she is, so a save arriving from another device never moves her.
    const key = at && main.contains(at) && (at.id ? "#" + at.id : Object.keys(at.dataset).map((k) => `[data-${k}="${CSS.escape(at.dataset[k])}"]`).join(""));
    const typing = at && /^(note|f_|move_|mood_|callme)/.test(at.id) && at.type !== "date" ? [at.value, at.selectionStart, at.dataset.day] : null;
    const view = ui.tab + ui.settings + (ui.tab === "morning" && !!Word.screen()) + (ui.tab === "life" ? Areas.view() : ""), lastY = scrollY;
    // The Word keeps its own screen, so a save or a new minute never moves her page or her typing.
    const held = ui.tab === "morning" ? Word.screen() : null, now = main.firstElementChild;
    if (now && now.classList.contains("word") && now !== held) Word.hold(lastY);
    if (held) { if (now !== held) { main.replaceChildren(held); shown = view; scrollTo(0, Word.held()); } }
    else main.innerHTML = SCREEN[ui.tab]();
    const [me, more] = Areas.menu(ui.tab === "life"), inArea = ui.tab === "life" && Areas.inside(), y = $("nav").scrollTop;
    $("nav").innerHTML = me + TABS.map(([k, n]) => `<button data-tab="${k}"${k === ui.tab ? ` aria-current="page"${inArea ? ' class="soft-on"' : ""}` : ""}>${icon(k)}${n}</button>`).join("") + `<div class="more">${more}</div>`;
    $("nav").scrollTop = y;
    const note = $("#note"); if (note) note.dataset.day = ui.day;
    const back = key && $(key, main);
    if (back) {
      if (typing && (at.id !== "note" || typing[2] === ui.day) && !/^f_/.test(at.id)) back.value = typing[0];
      back.focus({ preventScroll: true });
      if (typing && back.setSelectionRange) back.setSelectionRange(typing[1], typing[1]);
    }
    if (view !== shown) { scrollTo(0, 0); shown = view; }
    if (!Store.signedIn()) googleButton();
  }

  function change(changes, said) { ui.undo = Store.put("Days", changes); ui.said = said; draw(); }
  function keepNote() {
    const n = $("#note"); if (!n) return;
    const d = n.dataset.day, v = n.value.trim();
    if (v !== Days.resolve(Store.days, d).note) Store.put("Days", { [d]: { note: v } });
  }

  const DO = {
    prev() { ui.ym = Days.addMonth(ui.ym, -1); }, next() { ui.ym = Days.addMonth(ui.ym, 1); },
    today() { ui.day = today(); ui.ym = ui.day.slice(0, 7); ui.range = null; ui.undo = null; },
    settings() { ui.settings = true; ui.said = ""; ui.undo = null; }, close() { ui.settings = false; ui.said = ""; },
    range() { ui.range = { from: ui.day }; ui.undo = null; }, cancel() { ui.range = null; },
    church() { const r = Days.resolve(Store.days, ui.day); change({ [ui.day]: { church: !r.church } }, r.church ? "Church is off." : "Church is on."); },
    reset() { change({ [ui.day]: { type: "", church: false } }, "Back to usual."); },
    four() {
      const c = {}, end = Days.add(ui.day, 3);
      Days.range(ui.day, end).forEach((d) => { c[d] = { type: "cover" }; });
      change(c, `Cover from ${long(ui.day)} to ${long(end)}.`);
    },
    undo() { Store.put("Days", ui.undo); ui.undo = null; ui.said = ""; },
    sync() { Store.sync(); }, signout() { Store.signOut(); }, retry() { gbtn = null; },
    backup() {
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([Store.backup()], { type: "application/json" }));
      a.download = "TWWSU " + today() + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      ui.said = "Your copy is ready to save";
    }
  };

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const { tab, day, type } = b.dataset;
    keepNote();
    if (Word.click(b) || Cover.click(b) || Daily.click(b) || Areas.click(b)) { /* handled there */ }
    else if (tab) { if (tab === "life" && ui.tab === "life") Areas.top(); ui.tab = tab; ui.settings = false; ui.range = null; ui.undo = null; }
    else if (day) {
      if (ui.range && !ui.range.to) { ui.range = day < ui.range.from ? { from: day, to: ui.range.from } : { from: ui.range.from, to: day }; }
      else { ui.day = day; ui.range = null; ui.undo = null; }
    } else if (type) {
      const c = {}, g = ui.range;
      (g ? Days.range(g.from, g.to) : [ui.day]).forEach((d) => { c[d] = { type }; });
      ui.range = null; if (g) { ui.day = g.from; }
      return change(c, g ? `${long(g.from)} to ${long(g.to)} saved.` : "Saved.");
    } else if (b.dataset.do) DO[b.dataset.do](); else return;
    draw();
  });
  document.addEventListener("change", async (e) => {
    if (e.target.id === "note") keepNote();
    Word.change(e.target); Daily.change(e.target); Areas.change(e.target);
    if (e.target.id === "file" && e.target.files[0]) {
      try { const n = Store.restore(await e.target.files[0].text()); ui.said = n + (n === 1 ? " date" : " dates") + " brought in"; } catch (err) { ui.said = err.message; }
      draw();
    }
  });
  document.addEventListener("input", (e) => { Areas.input(e.target); Daily.input(e.target); Cover.input(e.target); });
  document.addEventListener("keydown", (e) => { if (e.target.id === "note" && e.key === "Enter") e.target.blur(); });

  // Left open past midnight or for a week: it opens on today.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && ui.seen !== today()) { ui.seen = today(); keepNote(); DO.today(); ui.tab = "now"; ui.settings = false; Daily.reset(); Areas.top(); draw(); }
    else if (document.hidden) keepNote();
    if (!document.hidden) newer();
  });

  // A redraw between pressing and letting go would swallow her tap, so saves
  // that finish in the middle of one wait until it is over.
  let pressing = false, owed = false, ending = 0;
  const settle = () => { clearTimeout(ending); ending = setTimeout(() => { pressing = false; if (owed && !choosing()) { owed = false; draw(); } }, 60); };
  document.addEventListener("pointerdown", () => { clearTimeout(ending); pressing = true; }, true);
  document.addEventListener("pointerup", settle, true);
  document.addEventListener("pointercancel", settle, true);
  document.addEventListener("focusout", () => { if (!pressing) settle(); });
  // The same goes while she is choosing a time or writing: nothing may close on her.
  const choosing = () => document.activeElement && /^(time|number|date|text|textarea)$/.test(document.activeElement.type);
  Store.onchange = () => { if (pressing || choosing()) owed = true; else draw(); };
  Word.start({ draw, icon, esc, full, time: () => Plan.hhmm(new Date().getHours() * 60 + new Date().getMinutes()), done: (d) => Daily.wordDone(d) });
  Areas.start({ esc, icon, long, full, go: (tab) => { ui.tab = tab; ui.settings = false; } });
  Cover.start({ esc });
  Daily.start({ ui, draw, icon, esc, go: (tab) => { ui.tab = tab; ui.settings = false; } });
  draw();
  newer();
  Store.sync();
})();
