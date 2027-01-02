/* TWWSU on Cover: the laptop reminder, and what to do with the calm hours.
   Anything she starts can be dropped the moment she is called, and it waits for her. */
window.Cover = (function () {
  "use strict";
  let app, pick = null;
  const K = () => Areas.kit, esc = (s) => app.esc(s), today = () => Days.today(), tomorrow = () => Days.add(today(), 1);
  const now = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const row = (d) => Store.t.Mornings[d] || {}, save = (v, d) => Store.put("Mornings", { [d || today()]: v });
  const isCover = (d) => Days.resolve(Store.days, d).type === "cover";
  const read = (k, none) => { try { return JSON.parse(row(today())[k] || "") || none; } catch (e) { return none; } };
  const KIND = { lcl: ["LCL", "teal"], asera: ["Asēra", "violet"], learn: ["Learn something", "gold"], rest: ["Just rest", "berry"] };
  const btn = (c, label, d, cls) => `<button class="${cls || "btn"}" data-c="${c}"${Object.keys(d || {}).map((k) => ` data-${k}="${esc(d[k])}"`).join("")}>${label}</button>`;
  const chip = (k, v, label, on) => `<button class="chip pick${on ? " on" : ""}" aria-pressed="${!!on}" data-c="set" data-k="${k}" data-v="${esc(v)}">${esc(label)}</button>`;
  const card = (title, inside, hue) => `<section class="card${hue ? " tint h-" + hue : ""}"><h2>${title}</h2>${inside}</section>`;

  // ------------------------------------------------------------ the laptop
  const atWork = () => { const t = Store.t.Taps[today()] || {}; return !!t.work && !t.closed && !t.home; };
  const left = () => { const t = Store.t.Taps[today()] || {}; return !!(t.work || t.closed || t.home); };
  function laptop() {
    return isCover(today()) && !left() && !row(today()).laptop ? card("You are on Cover today", `<p>Take your laptop and charger with you.${row(today()).packed ? " They are packed." : ""}</p>${btn("took", "I have them")}`, "gold") : "";
  }
  function pack() {
    return isCover(tomorrow()) && !row(tomorrow()).packed ? card("You are on Cover tomorrow", `<p>Pack your laptop and charger tonight, so the calm hours are yours.</p>${btn("packed", "Packed")}`, "gold") : "";
  }

  // -------------------------------------------------------- the calm hours
  const rush = (t) => { const r = Plan.time(Store.t.Settings, "rush"); return t >= r && t < r + 90; };
  const soon = (t) => Plan.time(Store.t.Settings, "rush") - t;
  const jobs = (kind, min) => K().jobs(kind).sort((a, b) => (a.min > min) - (b.min > min));
  const start = () => { const s = soon(now()); return { kind: "", min: rush(now()) || (s > 0 && s < 30) ? 15 : 30, job: "", text: "", typed: "", say: "" }; };
  function chooser() {
    const a = pick || (pick = start()), t = now(), s = soon(t), short = rush(t), l = a.kind && a.kind !== "rest" ? jobs(a.kind, +a.min).slice(0, 5) : [];
    const tip = short ? "Visiting hours are on, so choose something small." : s > 0 && s < +a.min ? `Visiting hours start at ${Plan.clock(Plan.time(Store.t.Settings, "rush"))}. Something shorter may fit better.` : "You can stop any time they call you.";
    return card("Is it calm now?", `<p>${tip}</p><div class="chips tight">${Object.keys(KIND).map((k) => chip("kind", k, KIND[k][0], a.kind === k)).join("")}</div>
      ${a.kind ? `<p class="ask-line">How long?</p><div class="chips tight">${(short ? [10, 15] : [15, 30, 60]).map((m) => chip("min", m, m + " min", +a.min === m)).join("")}</div>` : ""}
      ${a.kind && a.kind !== "rest" ? `<p class="ask-line">What?</p>${l.length ? `<div class="chips tight">${l.map((j) => chip("job", j.id, j.text, a.job === j.id)).join("")}</div>` : ""}<input class="text" id="cv_typed" type="text" maxlength="80" autocomplete="off" aria-label="Or type it" placeholder="${l.length ? "Or type it" : "Type it here"}" value="${esc(a.typed)}">` : ""}
      ${a.say ? `<p class="say" role="alert">${a.say}</p>` : ""}${a.kind ? btn("start", "Start") : ""}`);
  }
  function calm() {
    if (!isCover(today()) || !atWork()) return "";
    const c = read("calm", null), did = read("calmdone", []), name = c && esc(c.text || (c.kind === "rest" ? "Rest" : KIND[c.kind][0]));
    const end = (c_) => c_.kind === "rest" ? btn("finish", "Done", {}, "btn soft") : btn("finish", "Finished it", { all: "yes" }, "btn soft") + btn("finish", "Done for now", {}, "btn soft");
    const over = c && !c.paused && now() >= c.start + c.min;
    const main = !c ? chooser()
      : c.paused ? card("Waiting for you", `<p class="read">${name}</p><p>${c.min} ${c.min === 1 ? "minute" : "minutes"} left. Go and see to them first.</p>${btn("back", "I'm back")}<div class="two">${end(c)}</div>`, "gold")
      : `<section class="card">${Daily.ring(KIND[c.kind][1], name, "", over ? "Time is up. Stop or keep going" : "until " + Plan.clock(c.start + c.min), c.start, c.start + c.min)}${btn("called", "I've been called")}<div class="two">${end(c)}</div></section>`;
    return main + (did.length ? card("What you did on Cover", `<ul class="rows">${did.map((d) => `<li class="row"><span><b>${esc(d.text || (KIND[d.kind] || KIND.rest)[0])}</b><small>${d.min} min</small></span></li>`).join("")}</ul>`) : "");
  }

  const DO = {
    took() { save({ laptop: "yes" }); }, packed() { save({ packed: "yes" }, tomorrow()); },
    set(d) {
      const a = pick; a[d.k] = d.v; a.say = "";
      if (d.k === "kind") { const j = d.v === "rest" ? null : jobs(d.v, +a.min)[0]; a.job = j ? j.id : ""; a.typed = ""; }
      if (d.k === "job") a.typed = "";
    },
    start() {
      const a = pick, j = a.typed.trim() ? null : K().jobs(a.kind).find((x) => x.id === a.job), text = a.typed.trim() || (j ? j.text : ""), min = rush(now()) ? Math.min(15, +a.min) : +a.min;
      if (a.kind !== "rest" && !text) { a.say = "Choose one or type it first."; return; }
      save({ calm: JSON.stringify({ kind: a.kind, text: a.kind === "rest" ? "" : text, id: j ? j.id : "", start: now(), min, used: 0 }) }); pick = null;
    },
    called() { const c = read("calm"); if (!c) return; const gone = Math.max(0, now() - c.start); save({ calm: JSON.stringify(Object.assign(c, { paused: true, used: c.used + gone, min: Math.max(1, c.min - gone) })) }); },
    back() { const c = read("calm"); if (c) save({ calm: JSON.stringify(Object.assign(c, { paused: false, start: now() })) }); },
    finish(d) {
      const c = read("calm"); if (!c) return;
      const min = c.used + (c.paused ? 0 : Math.max(0, now() - c.start)), did = read("calmdone", []);
      if (d.all && c.id) K().finish(c.kind, c.id, c.text);
      save({ calm: "", calmdone: JSON.stringify(did.concat({ kind: c.kind, text: c.text, min }).slice(-12)) }); pick = null;
    }
  };
  return {
    laptop, pack, calm,
    today: () => laptop() + calm() + (now() >= 1020 || (Store.t.Taps[today()] || {}).closed ? pack() : ""),
    start(a) { app = a; }, reset() { pick = null; },
    click(b) { if (!b.dataset.c) return false; DO[b.dataset.c](b.dataset); return true; },
    input(el) { if (pick && el.id === "cv_typed") { pick.typed = el.value; if (el.value.trim()) pick.job = ""; } }
  };
})();
