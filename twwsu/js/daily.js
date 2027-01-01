/* TWWSU Now and Morning screens. The sums are in plan.js. */
window.Daily = (function () {
  "use strict";
  let app, ask = null, edit = null, offer = 0, moving = false;
  const HUE = { word: "plum", exercise: "berry", bath: "teal", dress: "violet", room: "green", eat: "orange", pack: "blue" };
  const TAPHUE = { awake: "gold", work: "blue", closed: "orange", home: "green" };
  const today = () => Days.today();
  const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const row = (n) => Store.t[n][today()] || {};
  const S = () => Store.t.Settings;
  const day = () => Days.resolve(Store.days, today());
  const put = (n, v) => Store.put(n, { [today()]: v });
  const c = Plan.clock;

  function leaving(r) { const own = Plan.min(row("Mornings").leave); return own === null ? Plan.leaveFor(r, S()) : own; }
  function plan(wake) {
    const r = day(), up = Plan.min(row("Taps").awake), w = wake === undefined ? up : wake;
    return w === null ? null : Plan.morning({ tasks: Plan.tasksFor(r), settings: S(), wake: w, leave: leaving(r), done: row("Mornings"), now: wake === undefined ? nowMin() : w });
  }

  // One circle for the whole app. from and to are minutes; the sun moves by itself.
  function ring(hue, title, big, small, from, to) {
    const rays = Array.from({ length: 8 }, (_, k) => `<path d="M0 -15.500V-20" transform="rotate(${k * 45})"/>`).join("");
    return `<div class="ring h-${hue}"${to ? ` data-from="${from}" data-to="${to}"` : ""}><svg viewBox="0 0 240 240" aria-hidden="true">
      <circle class="track" cx="120" cy="120" r="102"/><circle class="trail" cx="120" cy="120" r="102" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 120 120)"/>
      <g class="sun" transform="translate(120 18)"><circle class="gap" r="21"/><circle class="disc" r="11.500"/>${rays}</g></svg>
      <div><strong>${title}</strong><b>${big}</b><span>${small}</span></div></div>`;
  }
  function tick() {
    document.querySelectorAll(".ring[data-to]").forEach((el) => {
      const n = new Date(), s = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds(), a = +el.dataset.from * 60, z = +el.dataset.to * 60;
      const f = Math.min(1, Math.max(0, (s - a) / Math.max(1, z - a))), left = Math.max(0, z - s), t = 2 * Math.PI * f;
      const h = Math.floor(left / 3600), m = Math.floor(left / 60) % 60, p = (x) => String(x).padStart(2, "0");
      el.querySelector("b").textContent = h ? h + "h " + p(m) + "m" : m + ":" + p(left % 60);
      el.querySelector(".trail").setAttribute("stroke-dasharray", (f * 100).toFixed(2) + " 100");
      el.querySelector(".trail").style.opacity = f > 0.002 ? 1 : 0;
      el.querySelector(".sun").setAttribute("transform", `translate(${(120 + 102 * Math.sin(t)).toFixed(2)} ${(120 - 102 * Math.cos(t)).toFixed(2)})`);
    });
  }

  const item = (hue, time, name, right) => `<li class="item h-${hue}">${time ? `<time>${time}</time>` : ""}<span>${name}</span>${right}</li>`;
  const lock = '<svg class="lock" viewBox="0 0 24 24" role="img" aria-label="locked"><rect x="5" y="11" width="14" height="9" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const taskList = (p, n) => {
    const l = p.items.filter((i) => i.state === "next"), locked = p.items[0].state === "now";
    return `<ul class="items">${l.slice(0, n).map((i) => item(HUE[i.key], c(i.start), Plan.TASKS[i.key].name, `<small>${i.min} min</small>${locked ? lock : ""}`)).join("")}</ul>`;
  };
  function current(p) {
    const i = p.items.find((x) => x.state === "now");
    return ring(HUE[i.key], Plan.TASKS[i.key].name, "", i.over ? "Move on when you are ready" : "until " + c(i.start + i.min), i.start, i.start + i.min) +
      (i.key === "word" ? '<button class="btn" data-m="word">Open the Word</button>' : `<button class="btn" data-m="done" data-k="${i.key}">Done, what's next?</button>`);
  }
  const back = () => Object.keys(Plan.TASKS).some((k) => row("Mornings")[k]) ? '<button class="btn soft" data-m="back">Go back one</button>' : "";
  function tools(p) {
    const i = p.items.find((x) => x.state === "now"), skip = i && i.key !== "word" ? `<button class="btn soft" data-m="skip" data-k="${i.key}">Skip this</button>` : "";
    return skip || back() ? `<div class="two">${skip}${back()}</div>` : "";
  }
  const OFFERS = ["More prayer", "More exercise", "One supplier reply", "Tidy one corner"];
  const bonus = (p) => `<section class="card"><h2>${p.spare} bonus ${p.spare === 1 ? "minute" : "minutes"}</h2><p>${OFFERS[offer % 4]}, if you like.</p><button class="btn soft" data-m="offer">Something else</button></section>`;
  const names = { free: "Not on cover", cover: "Cover", night: "Night shift", unknown: "Duty, station not known", after: "After night", off: "Off", leave: "Leave" };

  // -------------------------------------------------------------------- Now
  function timeCard(id, title, value, extra) {
    return `<section class="card"><label for="${id}"><h2>${title}</h2></label><input type="time" id="${id}" value="${value}">
      <div class="two"><button class="btn" data-m="savetime" data-for="${id}">Save</button>${extra}</div></section>`;
  }
  function tapGrid(r, taps) {
    const next = Plan.nextTap(r, taps, S(), nowMin());
    return `<div class="taps">${["awake", "work", "closed", "home"].map((k) =>
      `<button data-tap="${k}" class="h-${TAPHUE[k]}${k === next ? " next" : ""}${taps[k] ? " tapped" : ""}">${Plan.tapName(k, r)}${taps[k] ? `<small>${c(Plan.min(taps[k]), true)}</small>` : k === next ? "<small>Next tap</small>" : ""}</button>`).join("")}</div>`;
  }
  function doing(r, taps) { // returns [the circle side, the list side]
    const list = (title, rows) => `<h2>${title}</h2><ul class="items">${rows.map(([h, n, s]) => item(h, "", n, s ? `<small>${s}</small>` : "")).join("")}</ul>`;
    const has = (k) => Plan.min(taps[k]);
    const clockNow = c(nowMin()), date = nowMin();
    if (r.type === "after" && has("awake") === null) {
      return [ring("indigo", has("home") !== null ? "You're home" : "After your night", clockNow, has("home") !== null ? "Sleep comes first" : "Tap I'm home when you get in"),
        has("home") !== null || has("closed") !== null ? list("Only this", [["teal", "Wash"], ["orange", "Eat"], ["indigo", "Sleep"]]) : ""];
    }
    if (has("home") !== null || has("closed") !== null) {
      if (Plan.reviewsOnly(r)) return [r.church && date < 780 ? ring("gold", "Church", clockNow, "around 9:00") : ring("gold", "The day is yours", clockNow, "Reviews are done"), ""];
      const title = has("home") !== null ? "Thank God you're home" : "You have closed";
      return r.type === "cover" ? [ring("orange", title, clockNow, "Tonight is for recovery"), list("Only this", [["orange", "Eat"], ["teal", "Wash and do skin"], ["green", "Plates out and bed clear"], ["indigo", "Sleep"]])]
        : [ring("orange", title, clockNow, "Eat and rest first") + '<button class="btn" data-tab="evening">Open my evening</button>', ""];
    }
    if (has("work") !== null) {
      if (Plan.reviewsOnly(r)) return [ring("blue", "Patient reviews", clockNow, r.church ? "Church is around 9:00" : "Then the day is free"), ""];
      if (r.type === "night") return [ring("indigo", "Night shift", clockNow, "Tap I've closed in the morning"), ""];
      const end = r.type === "cover" ? 1200 : 1020;
      return [date < end ? ring("blue", "At work", "", "close by " + c(end), has("work"), end) : ring("blue", "At work", clockNow, "Tap I've closed when you do"), ""];
    }
    const p = plan();
    if (p && !p.finished) return [current(p), ""];
    if (p) return [ready(r, p), p.spare ? bonus(p) : ""];
    const l = leaving(r);
    return [ring("gold", nowMin() < 720 ? "Good morning" : "Hello", clockNow, l === null ? "Tap I'm awake when you are up" : "Leave at " + c(l)), ""];
  }
  function ready(r, p) {
    if (p.leaving === null || r.type === "night" || r.type === "after") return ring("gold", "All done", c(nowMin()), r.type === "night" ? "Rest until your shift" : "The day is yours");
    return nowMin() < p.leaving ? ring("gold", "You are ready", "", "leave at " + c(p.leaving), p.end < p.leaving ? Math.min(p.end, nowMin()) : nowMin(), p.leaving) : ring("gold", "You are ready", c(nowMin()), "Go well");
  }
  function now() {
    const r = day(), taps = row("Taps"), [left, right] = doing(r, taps);
    const card = ask ? timeCard("asktime", Plan.ASK[ask], Plan.hhmm(Math.min(Plan.guess(ask, r, S()), nowMin())), '<button class="btn soft" data-m="dont">Not now</button>')
      : edit ? timeCard("edittime", Plan.tapName(edit, r), Plan.hhmm(Plan.min(taps[edit])), '<button class="btn soft" data-m="untap">Take it off</button>') : "";
    const n = new Date(), [asks, self] = Areas.today();
    return `<header><div><h1>Today</h1><p>${n.toLocaleDateString("en-GB", { weekday: "long" })} ${n.toLocaleDateString("en-US", { month: "long", day: "numeric" })}. ${r.church ? (r.type === "free" ? "Church Sunday" : names[r.type] + ", with church") : names[r.type]}.${r.note ? " " + app.esc(r.note) : ""}</p></div></header>
      <div class="cols even today-screen"><section class="side">${tapGrid(r, taps)}${card}<section class="card strip-now">${left}</section>${right}${asks}</section><section class="side">${self}</section></div>`;
  }

  // ---------------------------------------------------------------- Morning
  function morning() {
    const r = day(), up = Plan.min(row("Taps").awake), sleeping = up === null, usual = Plan.time(S(), "up");
    const p = sleeping ? plan(usual) : plan(), l = leaving(r);
    const lead = sleeping ? `If you are up at ${c(usual)}.` : p.finished ? "Everything is done." : l === null ? "No rush. Here is the plan."
      : p.short ? (p.late ? `Here is the short version. Leaving at ${c(p.leaving)} works.` : `You have ${p.have} minutes. Here is the short version.`)
      : p.late ? `Leaving at ${c(p.leaving)} works.` : `You have ${p.have} minutes. Here is the plan.`;
    const title = sleeping ? "Your morning" : p.finished ? "Look at you, ready!" : up <= usual ? "Look at you, up already!" : "Good morning";
    const bars = p.items.filter((i) => i.min);
    const scale = bars.length ? `<section class="card scale"><div aria-hidden="true">${bars.map((i) => `<i class="h-${HUE[i.key]}" style="flex-grow:${i.min}"></i>`).join("")}</div><p><span>${c(bars[0].start)}</span><span>${l === null ? "Done by " + c(p.end) : "Leave at " + c(p.leaving)}</span></p></section>` : "";
    const move = l === null ? "" : moving ? `<section class="card"><label for="leavetime"><h2>Leaving at</h2></label><input type="time" id="leavetime" value="${Plan.hhmm(l)}">
        <div class="two"><button class="btn" data-m="savetime" data-for="leavetime">Save</button><button class="btn soft" data-m="unmove">Usual time</button></div></section>`
      : '<button class="btn soft" data-m="move">Change leaving time</button>';
    const main = sleeping ? ring("plum", "First, the Word", c(nowMin()), "Tap when you are up") + '<button class="btn" data-tap="awake">I\'m awake</button>' : p.finished ? ready(r, p) : current(p);
    const rest = p.items.some((i) => i.state === "next") ? taskList(p) : "";
    const again = !sleeping && p.items[0].state === "done" ? '<button class="btn soft" data-m="word">Open the Word</button>' : "";
    const look = Word.hasAnswers() ? '<button class="btn soft" data-m="answers">Your answers</button>' : "";
    const words = again || look ? `<div class="two">${again}${look}</div>` : "";
    return `<header><div><h1>${title}</h1><p>${lead}</p></div></header>
      <div class="cols even"><section class="main">${main}${sleeping ? "" : tools(p)}</section>
      <section class="side">${scale}${rest}${!sleeping && p.items[0].state === "now" && rest ? '<p class="mid">These open after the Word.</p>' : ""}${p.spare && !sleeping ? bonus(p) : ""}${move}${words}${!sleeping && p.items[0].state === "done" ? Areas.spirit() : ""}</section></div>`;
  }

  // --------------------------------------------------------------- Settings
  function settings() {
    const t = Object.keys(Plan.TIMES).map((k) => `<div class="set"><label for="set_${k}">${Plan.TIMES[k][0]}</label><input type="time" id="set_${k}" value="${Plan.hhmm(Plan.time(S(), k))}"></div>`).join("");
    const m = Object.keys(Plan.TASKS).map((k) => `<div class="set"><label for="set_${k}">${Plan.TASKS[k].name}</label><input type="number" inputmode="numeric" min="1" max="120" id="set_${k}" value="${Plan.minutes(S(), k)}"></div>`).join("");
    return `<section class="card"><h2>Your times</h2>${t}</section><section class="card"><h2>Full minutes</h2>${m}</section>`;
  }

  // ------------------------------------------------------------------- taps
  function tap(k) {
    const r = day(), taps = row("Taps");
    if (taps[k]) { edit = edit === k ? null : k; ask = null; app.go("now"); return; }
    edit = null;
    const p = Plan.missed(k, r, taps);
    ask = p && Plan.ASK[p] && !taps["asked_" + p] ? p : null;
    put("Taps", Object.assign({ [k]: Plan.hhmm(nowMin()) }, ask ? { ["asked_" + ask]: "yes" } : {}));
    app.go(k === "awake" ? "morning" : "now");
  }
  const DO = {
    word() {
      const p = plan(), i = p && p.items.find((x) => x.key === "word");
      Word.open(today(), !!p && p.short, i && i.state === "now" && !i.over ? c(i.start + i.min) : ""); app.go("morning");
    },
    answers() { Word.look(); },
    done(b) { put("Mornings", { [b.dataset.k]: Plan.hhmm(nowMin()) }); }, skip(b) { put("Mornings", { [b.dataset.k]: Plan.hhmm(nowMin()) + " skip" }); },
    back() { const l = Plan.tasksFor(day()).filter((k) => row("Mornings")[k]).pop(); if (l) put("Mornings", { [l]: "" }); },
    offer() { offer++; }, move() { moving = true; }, unmove() { moving = false; put("Mornings", { leave: "" }); },
    dont() { ask = null; }, untap() { put("Taps", { [edit]: "" }); edit = null; },
    savetime(b) {
      const v = document.getElementById(b.dataset.for).value; if (Plan.min(v) === null) return;
      if (b.dataset.for === "leavetime") { put("Mornings", { leave: v }); moving = false; }
      else { put("Taps", { [ask || edit]: v }); ask = edit = null; }
    }
  };
  let minute = nowMin();
  return {
    now, morning, settings, ring,
    start(a) {
      app = a;
      setInterval(() => { if (nowMin() !== minute) { minute = nowMin(); Store.onchange(); } tick(); }, 1000);
      new MutationObserver(tick).observe(document.querySelector("main"), { childList: true });
    },
    // The Word is read and answered, so the rest of the morning opens.
    wordDone(d) { if (!((Store.t.Mornings[d] || {}).word)) Store.put("Mornings", { [d]: { word: Plan.hhmm(nowMin()) } }); },
    reset() { Word.close(); ask = edit = null; moving = false; },
    click(b) {
      if (b.dataset.tap) { tap(b.dataset.tap); return true; }
      if (b.dataset.m) { DO[b.dataset.m](b); return true; }
      if (b.dataset.tab) { ask = edit = null; moving = false; }
      return false;
    },
    change(el) {
      const m = /^set_(\w+)$/.exec(el.id); if (!m) return;
      const ok = el.type === "time" ? Plan.min(el.value) !== null : +el.value >= 1 && +el.value <= 120;
      if (ok) Store.put("Settings", { [m[1]]: { value: el.type === "time" ? el.value : String(Math.round(+el.value)) } });
    }
  };
})();
