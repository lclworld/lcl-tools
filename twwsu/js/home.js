/* TWWSU Today: soul, mind and body first. Work is one line at the end.
   What she needs most is chosen in life.js, the records come from areas.js. */
window.Home = (function () {
  "use strict";
  const K = Areas.kit, { act, card, body, sleepOf, rows } = K, shape = Art.shape;
  const today = () => Days.today(), esc = K.esc;
  const last = (n) => Days.range(Days.add(today(), 1 - n), today());
  const dayName = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long" });
  const hours = () => new Date().getHours();

  // ------------------------------------------------------------------ hello
  function hello(r, taps) {
    const h = hours(), name = K.name().replace(/ /g, "\u00a0"), closed = Plan.min(taps.closed) !== null || Plan.min(taps.home) !== null, n = new Date();
    const line = r.type === "cover" ? "Cover today. Tonight is for recovery." : r.type === "night" ? "Night shift tonight. Rest first." : r.type === "after" ? "After your night. Sleep comes first."
      : r.type === "off" ? "Off today. The day is yours." : r.type === "leave" ? "Leave. The day is yours." : r.type === "unknown" ? "Duty today, station not known yet."
      : r.church ? "Church Sunday." : Plan.reviewsOnly(r) ? "Reviews, then the day is yours." : closed || h >= 17 ? "The evening is yours." : "You close at 5, and the evening is yours.";
    return `<header><div><h1>${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}${name ? ", " + esc(name) : ""}</h1><p>${dayName(today())} ${n.toLocaleDateString("en-US", { month: "long", day: "numeric" })}. ${line}${r.church && r.type !== "free" ? " With church." : ""}${r.note ? " " + esc(r.note) : ""}</p></div></header>`;
  }
  const askName = () => K.set("name") ? "" : `<section class="card callme"><label for="callme"><h2>What should I call you?</h2></label><input id="callme" class="text" maxlength="40" autocomplete="off"><div class="two">${act("named", "Call me that", {}, "btn")}${act("noname", "Skip", {}, "btn soft")}</div></section>`;

  // ------------------------------------------------------------------- soul
  function word() {
    const p = K.todaysProphecy(), c = K.todaysConfession();
    const say = c ? `<div class="aloud">${p ? `<p>${esc(c.words)}</p>` : ""}${c.last === today() ? "<small>Spoken today</small>" : act("spoken", Art.icon("confess") + "Say it aloud", { id: c.id }, "small")}</div>` : "";
    if (!p && !c) return `<section class="word-over">${shape("sprig")}<div><small>A word over you</small><blockquote>What has God said about you?</blockquote><p>Add a prophecy or a confession, and one will meet you here every day.</p>${act("add", "Write the first one", { k: "prophecy" }, "small")}</div></section>`;
    // A word is shown whole. Only a very long one, such as a full psalm, opens with a tap.
    const s = p && K.scripture(p), w = p ? K.said(s) : c.words, cut = p && K.tooLong(s, p.id);
    const text = cut ? esc(w.slice(0, 700).replace(/\W+\w*$/, "") + "…") : p && !s.words ? K.numbered(s) : esc(w);
    return `<section class="word-over">${shape("sprig")}<div><small>${p ? "A word over you" : "Say it aloud"}</small><blockquote class="${w.length > 300 ? "longer most-long" : w.length > 90 ? "longer" : ""}">${text}</blockquote>${s && s.words && s.verses && !cut ? `<p class="scripture">${K.numbered(s)}</p>` : ""}
      <p>${p ? esc([p.by, s.credit].filter(Boolean).join(". ")) + " " + (cut ? act("full", "Read it all", { id: p.id }, "link") : K.wording(p, s)) : ""}</p>${say}</div></section>`;
  }

  // ------------------------------------------------------------ four numbers
  function stats() {
    const s = sleepOf(today()), b = body(), meals = ["am", "noon", "pm"].filter((k) => b[k]).length, wk = last(7), moved = wk.filter((d) => body(d).moved).length;
    const read = (d) => { const w = (Store.t.Mornings[d] || {}).word; return !!w && !/skip/.test(w); }, word = wk.filter(read).length;
    const one = (c, sh, a, title, n, unit, sub, chip) => `<button class="stat ${c}" data-l="go" data-a="${a}">${shape(sh)}<small>${title}</small><b>${n} <u>${unit}</u></b><span>${sub}</span><em>${chip}</em></button>`;
    const bed = Plan.min(body(Days.add(today(), -1)).bed), up = Plan.min((Store.t.Taps[today()] || {}).awake);
    return `<section class="stats" aria-label="Your day in numbers">${one("olive", "sprig", "body", "Slept", s || "?", s ? "hours" : "", s ? (bed !== null && up !== null && !b.hours ? Plan.clock(bed) + " to " + Plan.clock(up) : "last night") : "Not counted yet", !s ? "Tell me" : s >= 7 ? "Rested" : s >= 6 ? "Almost enough" : "Go gently today")}
      ${one("sand", "daisy", "body", "Fed", meals, "of 3 meals", meals === 3 ? "Well done" : b.pm ? "Supper is in" : "Supper is still to come", b.vit ? "Vitamins taken" : "Vitamins to take")}
      ${one("blush", "bloom", "body", "Exercise", moved, moved === 1 ? "day" : "days", "of the last 7", b.moved ? "Done today" : "Open today")}
      ${one("rose", "heart", "confess", "In the Word", word, word === 1 ? "day" : "days", "of the last 7", read(today()) ? "Read today" : "Waiting for you")}</section>`;
  }

  // ------------------------------------------------------ what she needs most
  function most(list) {
    const r = Days.resolve(Store.days, today()), e = Store.t.Evenings[today()] || {}, b = body(), wk = last(7), any = (l, ks) => l.some((d) => ks.some((k) => body(d)[k]));
    const lately = last(3).reverse().find((d) => sleepOf(d)), shortDay = lately && sleepOf(lately) < 6 ? lately : "";
    let still = null; if (any(last(14), ["moved"])) still = last(14).reverse().findIndex((d) => body(d).moved);
    const key = Life.need({ type: r.type, heavy: K.heavy(), keep: e.keep || "", short: !!shortDay, mins: hours() * 60, meals: any(wk, ["am", "noon", "pm"]), ate: !!(b.am || b.noon || b.pm), still, must: list.some((x) => x.must), asks: list.length });
    const first = key === "ask" ? list[0] : null, rest = first ? list.slice(1) : list, some = K.all() ? rest : rest.slice(0, 4);
    const T = {
      after: ["Sleep", "You worked through the night. Nothing else is asked of you until you have slept."],
      night: ["Rest before tonight", "Your shift is tonight. Eat well and lie down while you can."],
      cover: ["Be gentle with yourself", "It is a long day. Only what cannot wait is on this page, and tonight is for recovery."],
      heavy: ["Somebody with you", "It has felt heavy three times in a row. You do not have to carry it alone.", [], act("go", "See my people", { a: "people" }, "btn pink")],
      kept: ["Tonight is kept for you", "Nothing from work comes near it.", ["Bed by 9:30"], act("keep", "Change my mind", { v: "" }, "btn line")],
      short: ["An early night", shortDay ? (shortDay === today() ? "Last night" : dayName(shortDay)) + " gave you only " + sleepOf(shortDay) + " hours of sleep. Tonight can give some back." : "", ["Bed by 9:30"], act("keep", "Keep tonight for me", { v: "yes" }, "btn pink") + act("keep", "Another night", { v: "no" }, "btn line")],
      food: ["Something to eat", "The day has moved on and nothing is ticked yet. Food first, then the rest.", [], act("tick", "I have eaten", { k: "noon" }, "btn pink")],
      still: ["A slow walk", "It has been " + still + " days since you last exercised. Twenty minutes is enough.", ["20 minutes"], act("tick", "I went", { k: "moved" }, "btn pink")],
      none: ["Nothing but you", "Nothing is waiting. Say your word, eat well and enjoy the day."]
    };
    const [title, text, tags, btns] = first ? [esc(first.text), esc(first.sub), [], first.right] : T[key];
    return `<section class="most" aria-label="What you need most">${shape("daisy")}<small>What you need most</small><h2>${title}</h2>${text ? `<p>${text}</p>` : ""}${(tags || []).length ? `<div class="tags">${tags.map((t) => `<em>${t}</em>`).join("")}</div>` : ""}${btns || ""}
      ${rest.length ? `<h3>Also for you</h3><ul class="asks-list">${some.map(K.askRow).join("")}</ul>${rest.length > some.length ? act("more", "Show " + (rest.length - some.length) + " more", {}, "link") : ""}` : ""}</section>`;
  }

  // ------------------------------------------------------------------- mind
  function felt() {
    const ds = last(14), ms = ds.map((d) => { const m = K.moodOf(d); return m ? K.MOODS.indexOf(m.mood) + 1 : 0; }), X = (i) => 78 + i * 29.500, Y = (v) => 144 - v * 25;
    if (ms.filter(Boolean).length < 2) return card("How you have felt", "<p>Tell me how you are, and your two weeks will draw themselves here.</p>", "felt");
    const on = (i) => !!body(ds[i]).moved, paths = ms.map((v, i) => v && ms[i + 1] ? `<path d="M${X(i)} ${Y(v)}L${X(i + 1)} ${Y(ms[i + 1])}"/>` : "").join("");
    const say = Life.pattern(ds.map((d, i) => ({ mood: ms[i], moved: on(i), slept: sleepOf(d) })));
    return card("", `<div class="h"><h2>How you have felt</h2><small><i class="dot"></i>you exercised</small></div><svg class="moodline" viewBox="0 0 480 156" role="img" aria-label="Your mood over two weeks: ${ds.map((d, i) => ms[i] ? K.long(d) + " " + K.MOODS[ms[i] - 1] : "").filter(Boolean).join(", ")}">
      ${K.MOODS.map((w, i) => `<line x1="70" x2="472" y1="${Y(i + 1)}" y2="${Y(i + 1)}"/><text x="0" y="${Y(i + 1) + 5}">${w}</text>`).join("")}<g>${paths}${ms.map((v, i) => v ? `<circle cx="${X(i)}" cy="${Y(v)}" r="6"${on(i) ? ' class="on"' : ""}><title>${K.app().full(ds[i])}, ${K.MOODS[v - 1]}</title></circle>` : "").join("")}</g>
      <text x="${X(0)}" y="153">${K.long(ds[0])}</text><text x="472" y="153" text-anchor="end">Today</text></svg>${say ? `<p class="see">${say}</p>` : ""}`, "felt");
  }
  function again() {
    const m = Life.turn(K.nextTimes(), today()); if (!m) return "";
    return `<section class="card again">${shape("heart")}<small>You told yourself</small><blockquote>${esc(m.next)}</blockquote><p>${esc(m.situation)}${m.date ? ", " + K.long(m.date) : ""}</p></section>`;
  }

  // ------------------------------------------------------------------- body
  function nights() {
    const ds = last(7), s = ds.map(sleepOf), got = s.filter(Boolean); if (!got.length) return "";
    return card("", `<div class="h"><h2>Sleep</h2><small>Hours</small></div><div class="nights">${ds.map((d, i) => `<div><small>${s[i] || ""}</small><i${s[i] && s[i] < 6 ? ' class="low"' : ""} style="--h:${s[i] ? Math.min(10, s[i]) : 0.2}"></i><span>${dayName(d).slice(0, 3)}</span></div>`).join("")}</div><p>${Life.average(got)} hours a night.</p>`, "slept");
  }
  function tonight() {
    const l = K.tonight();
    return card("", `<div class="h"><h2>Tonight</h2><small>${l.sub}</small></div><ul class="tonight">${l.rows.map(([t, n, s, h]) => `<li class="h-${h}">${t ? `<time>${t}</time>` : ""}<i></i><span><b>${esc(n)}</b>${s ? `<small>${esc(s)}</small>` : ""}</span></li>`).join("")}</ul><button class="link" data-tab="evening">See the evening</button>`);
  }

  // ---------------------------------------------------------------- her people
  function people() {
    const ps = rows("People", "person"); if (!ps.length) return card("Your people", `<p>The people you love, and when you last spoke.</p>${act("add", "Add someone", { k: "person" }, "btn soft")}`, "folk");
    const t = today(), when = (p) => { const g = p.last ? Life.gap(p.last, t) : null; return g === null ? "Say hello" : g === 0 ? "Today" : g === 1 ? "Yesterday" : g + " days"; };
    return card("", `<div class="h"><h2>Your people</h2><small>Last spoke</small></div><div class="ps">${ps.slice(0, 6).map((p) => `<button class="p${Life.overdue(p, t) >= 0 ? " due" : ""}" data-l="go" data-a="people"><i>${esc([...p.name][0])}</i><b>${esc(p.name)}</b><small>${when(p)}</small></button>`).join("")}</div>`, "folk");
  }

  function show(r, taps, grid, timeCard, left, right) {
    const all = K.asks(), mine = all.filter((x) => !K.WORK.includes(x.area)), job = all.length - mine.length;
    return `${hello(r, taps)}<div class="mine">${askName()}<section class="steps">${grid}${timeCard}</section>${word()}
      <section class="card feel">${shape("heart")}<h2>How are you, really?</h2>${K.moodCard()}${K.moodOf(today()) ? "" : "<p>There is no wrong answer.</p>"}</section>${stats()}
      <div class="left">${felt()}<div class="pair">${tonight()}${nights()}</div></div>
      <div class="right">${most(mine)}<section class="card strip-now">${left}${right}</section>${card("Looking after you", K.ticks() + Areas.running())}</div>
      <div class="end">${again()}${people()}</div>
      <button class="workline" data-l="go" data-a="work">${Art.icon("work")}<span>${job ? `Work has ${K.many(job, "thing")} waiting. ${job === 1 ? "It" : "They"} can wait here until you open ${job === 1 ? "it" : "them"}.` : "Nothing from work is waiting."}</span><b>Open</b></button></div>`;
  }
  return { show };
})();
