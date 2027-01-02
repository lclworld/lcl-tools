/* TWWSU thinking for the whole of life. Pure functions: her records in, answers out.
   Dates are "2027-01-12". Times are minutes after midnight. */
(function (root) {
  "use strict";
  const Days = root.Days || (typeof require !== "undefined" ? require("./days.js") : null);
  const gap = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
  const num = (v) => { const n = Number(String(v == null ? "" : v).replace(/[^\d.-]/g, "")); return isFinite(n) ? n : 0; };
  const total = (rows) => rows.reduce((a, r) => a + num(r.amount), 0);

  // ------------------------------------------------------------------ targets
  /* Where a yearly target stands. need is what each month left asks for,
     counting this one. ahead says whether she is where the calendar is. */
  function target(goal, got, date) {
    const y = date.slice(0, 4), day = gap(y + "-01-01", date) + 1, all = gap(y + "-01-01", y + "-12-31") + 1;
    const left = Math.max(0, goal - got), months = 13 - +date.slice(5, 7);
    return { goal, got, left, part: goal ? Math.min(1, got / goal) : 0, should: goal * day / all, ahead: got >= goal * day / all, need: Math.ceil(left / months) };
  }

  // ------------------------------------------------------------- free evenings
  const openType = (r) => r.type === "free" || r.type === "off" || r.type === "leave";
  const restful = (r) => r.type === "off" || r.type === "leave";
  function freeEvenings(days, from, count, taken) {
    const out = []; let d = from;
    for (let i = 0; i < 120 && out.length < count; i++, d = Days.add(d, 1)) if (openType(Days.resolve(days, d)) && !(taken || []).includes(d)) out.push(d);
    return out;
  }

  // ----------------------------------------------------------------- LCL work
  const WORK = {
    known: { name: "Price quote, product I know", parts: [["Price it", 45]] },
    fresh: { name: "Price quote, new product", parts: [["Think it through", 30], ["Price it", 60]] },
    meeting: { name: "Client meeting", parts: [["Meet", 60]] },
    reply: { name: "Supplier reply", parts: [["Reply", 20]], breaks: true },
    other: { name: "Something else", parts: [["Work on it", 45]] }
  };
  /* Gives each piece of work its evenings: earliest deadline first, never more than
     two on one evening, and the two halves of a new quote on separate evenings. */
  function planWork(items, days, from, taken) {
    const load = {}, out = [], byDue = items.slice().sort((a, b) => (a.due || "9999") < (b.due || "9999") ? -1 : (a.due || "9999") > (b.due || "9999") ? 1 : String(a.id) < String(b.id) ? -1 : 1);
    byDue.forEach((w) => {
      const k = WORK[w.type] || WORK.other, todo = k.parts.slice(Math.min(num(w.part), k.parts.length - 1));
      if (k.breaks) { out.push({ id: w.id, date: from, min: 20, title: w.title, part: "On a break", breaks: true, due: w.due, late: !!w.due && w.due < from }); return; }
      let d = w.after && w.after > from ? w.after : from;
      todo.forEach(([part, min], i) => {
        let n = 0;
        while (n++ < 200 && (!openType(Days.resolve(days, d)) || (taken || []).includes(d) || (load[d] || 0) > 1)) d = Days.add(d, 1);
        load[d] = (load[d] || 0) + 1;
        out.push({ id: w.id, date: d, min, title: w.title, part, due: w.due, late: !!w.due && d > w.due, step: num(w.part) + i });
        d = Days.add(d, 1);
      });
    });
    return out;
  }

  // ------------------------------------------------------------------ evening
  const CLOSE = 1280; // 9:20pm
  /* items: [{ key, min, must }]. Each gets its full time in order, or what is left if
     that is at least half. What does not fit is returned in moved. */
  function evening(start, items) {
    let t = Math.max(0, start); const list = [], moved = [];
    items.forEach((i) => {
      const left = CLOSE - t, min = left >= i.min ? i.min : left >= i.min / 2 ? left : 0;
      if (min > 0) { list.push(Object.assign({}, i, { start: t, min })); t += min; } else moved.push(i);
    });
    if (CLOSE - t >= 10) list.push({ key: "yours", start: t, min: CLOSE - t });
    list.push({ key: "close", start: Math.max(CLOSE, start), min: 10 });
    return { list, moved };
  }

  // ---------------------------------------------------------------- self care
  const canBook = (days, d, booked) => openType(Days.resolve(days, d)) && Days.weekday(d) !== 0 && !(booked || []).includes(d);
  /* The best day to take a style down. It looks at the last 30 percent of the time,
     likes days off, then later days, and keeps the very last day as a spare. */
  function hairDay(done, keep, days, booked, from) {
    const end = Days.add(done, keep), first = Days.add(done, Math.ceil(keep * 0.7 - 1e-9)), ok = (d) => d >= (from || done) && canBook(days, d, booked);
    const pick = (l) => l.filter((d) => restful(Days.resolve(days, d))).pop() || l[l.length - 1];
    const main = Days.range(first, Days.add(end, -1)).filter(ok);
    if (main.length) return { date: pick(main), end, early: false };
    if (ok(end)) return { date: end, end, early: false };
    const before = Days.range(Days.add(done, 1), Days.add(first, -1)).filter(ok);
    return { date: before.length ? before[before.length - 1] : "", end, early: true };
  }
  // The next day that suits. A day off soon is better than a free evening sooner.
  function careDay(days, from, booked, within) {
    const l = Days.range(from, Days.add(from, 60)).filter((d) => canBook(days, d, booked)), near = l.filter((d) => gap(from, d) <= (within || 10));
    return near.find((d) => restful(Days.resolve(days, d))) || l[0] || "";
  }

  // ------------------------------------------------------------------- people
  // A birthday as "05-25" or a full date gives the next time it comes round.
  function nextYearly(v, today) {
    const m = /(\d\d)-(\d\d)$/.exec(v || ""); if (!m) return "";
    for (let y = +today.slice(0, 4); y < +today.slice(0, 4) + 9; y++) { const d = y + "-" + m[1] + "-" + m[2]; if (d >= today && Days.isDate(d)) return d; }
    return "";
  }
  // Days past the time she wanted to speak to them. Below zero means not yet.
  const overdue = (p, today) => !num(p.every) ? -999 : !p.last ? 0 : gap(p.last, today) - num(p.every);

  // --------------------------------------------------------------- body, mind
  /* Hours slept before waking on this day, from the two taps. A bed time before
     noon belongs to the same morning, so 00:40 counts as tonight. */
  function slept(bed, awake) {
    if (bed === null || awake === null) return null;
    const m = ((awake - bed) % 1440 + 1440) % 1440;
    return m >= 60 && m <= 960 ? Math.round(m / 6) / 10 : null;
  }
  const average = (l) => l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length * 10) / 10 : null;

  // One from a list for each day, in turn, so every one gets its day.
  const turn = (list, date) => list.length ? list[((gap("2027-01-01", date) % list.length) + list.length) % list.length] : null;
  const monday = (d) => Days.add(d, -((Days.weekday(d) + 6) % 7));

  // ------------------------------------------------------- what she needs most
  /* One thing only. Her heart and her rest come before anything on a list.
     f: type, heavy, keep, short, mins, meals, ate, still, must, asks */
  function need(f) {
    if (f.heavy) return "heavy";
    if (f.type === "after" || f.type === "night" || f.type === "cover") return f.type;
    if (f.keep === "yes") return "kept";
    if (f.short && f.keep !== "no") return "short";
    if (f.meals && !f.ate && f.mins >= 840) return "food";
    if (f.must) return "ask";
    if (f.still !== null && f.still >= 4) return "still";
    return f.asks ? "ask" : "none";
  }
  /* What her own days show. It only speaks with four days on each side and a clear
     gap between them. days: [{ mood: 1 to 5 or 0, moved, slept }] */
  function pattern(days) {
    const l = days.filter((d) => d.mood), mean = (x) => x.reduce((a, d) => a + d.mood, 0) / x.length;
    const clear = (x, y) => x.length > 3 && y.length > 3 && mean(x) - mean(y) >= 0.5;
    if (clear(l.filter((d) => d.moved), l.filter((d) => !d.moved))) return "You feel lighter on the days you exercise.";
    const s = l.filter((d) => d.slept);
    if (clear(s.filter((d) => d.slept >= 7), s.filter((d) => d.slept < 7))) return "You feel lighter after seven hours of sleep.";
    return "";
  }

  /* Looking after her space. These are suggestions: name, where, and about how often in days.
     Her own changes are kept in the Care tab under the same id. */
  const CHORES = [["ch_sweep", "Sweep", "Room", 2], ["ch_trash", "Take out the trash", "Room", 2], ["ch_mop", "Mop", "Room", 7], ["ch_dust", "Wipe the surfaces", "Room", 7], ["ch_sheets", "Change the bedsheets", "Room", 14],
    ["ch_toilet", "Clean the toilet", "Bathroom", 3], ["ch_basin", "Clean the sink", "Bathroom", 3], ["ch_scrub", "Scrub the floor and shower", "Bathroom", 7], ["ch_mirror", "Clean the mirror", "Bathroom", 7], ["ch_towels", "Change the towels", "Bathroom", 7],
    ["ch_ksink", "Clean the sink", "Kitchen", 2], ["ch_stove", "Wipe the counter and stove", "Kitchen", 2], ["ch_ksweep", "Sweep", "Kitchen", 2], ["ch_ktrash", "Take out the trash", "Kitchen", 2], ["ch_fridge", "Empty the fridge", "Kitchen", 7], ["ch_wipe", "Wipe inside the fridge", "Kitchen", 30],
    ["ch_laundry", "Do the laundry", "Clothes", 7], ["ch_wardrobe", "Arrange the wardrobe", "Clothes", 14]];
  function chores(saved, today) {
    const base = Object.fromEntries(CHORES.map(([id, name, place, every]) => [id, { name, place, every, date: "" }])), ids = CHORES.map((c) => c[0]).concat(Object.keys(saved).filter((k) => saved[k].kind === "chore" && !base[k]));
    return ids.map((id) => {
      const s = saved[id] || {}, b = base[id] || {}, date = s.date && s.date <= today ? s.date : "", every = num(s.every) || b.every || 7, days = date ? gap(date, today) : null;
      return { id, kind: "chore", gone: s.gone, name: s.name || b.name || "", place: s.place || b.place || "Other", every, date, days, ready: days !== null && days >= every, fresh: days === null ? 0 : Math.max(0, 1 - days / every) };
    }).filter((c) => !c.gone && c.name);
  }
  // Where to begin: the part that has waited longest for its turn, and no more than two things in it.
  function begin(list) {
    const w = (c) => c.days / c.every, l = list.filter((c) => c.ready).sort((a, b) => w(b) - w(a)), from = l.length ? l : list.filter((c) => c.days === null);
    return from.filter((c) => c.place === from[0].place).slice(0, 2);
  }

  /* What she keeps at home: full, low or finished. Counting tins would be work, so it never asks.
     Suggestions first; her own changes are kept in the Care tab under the same id. */
  const SHELF = { Toiletries: "Toothpaste,Toothbrush,Bath soap,Sponge,Lotion,Deodorant,Pads,Tissue,Shampoo", Groceries: "Rice,Oil,Eggs,Milk,Cereal,Bread,Tomatoes,Onions,Spices,Salt,Sugar,Tea", Water: "Drinking water", Cleaning: "Detergent,Dish soap,Bleach,Toilet cleaner,Bin bags" };
  const STOCK = Object.entries(SHELF).flatMap(([group, l]) => l.split(",").map((name) => ["st_" + name.toLowerCase().replace(/\W/g, ""), name, group]));
  function stock(saved) {
    const base = Object.fromEntries(STOCK.map(([id, name, group]) => [id, { name, group }]));
    const ids = STOCK.map((x) => x[0]).concat(Object.keys(saved).filter((k) => !base[k] && (saved[k].kind === "stock" || (saved[k].kind === "get" && !saved[k].did))));
    return ids.map((id) => {
      const s = saved[id] || {}, b = base[id] || {};
      return { id, gone: s.gone, name: s.name || b.name || "", group: s.group || b.group || "Other", level: s.kind === "get" ? "low" : ["low", "out"].includes(s.level) ? s.level : "full", since: s.since || "", cost: num(s.cost), later: s.later || "", bought: s.bought || "", was: s.was || "" };
    }).filter((x) => !x.gone && x.name);
  }
  // What to buy, finished things first. What she left for another day comes back the next day.
  function shopping(list, today) {
    const want = list.filter((x) => x.level !== "full").sort((a, b) => (a.level === "out" ? 0 : 1) - (b.level === "out" ? 0 : 1)), buy = want.filter((x) => x.later !== today), sum = (l) => l.reduce((a, x) => a + x.cost, 0);
    const got = list.filter((x) => x.level === "full" && x.was && x.bought === today);
    return { buy, later: want.filter((x) => x.later === today), got, total: sum(buy), spent: sum(got), unpriced: buy.filter((x) => !x.cost).length };
  }

  const api = { STOCK, stock, shopping, CHORES, chores, begin, need, pattern, gap, num, total, target, freeEvenings, openType, restful, WORK, planWork, CLOSE, evening, hairDay, careDay, nextYearly, overdue, slept, average, turn, monday };
  if (typeof module !== "undefined") module.exports = api; else root.Life = api;
})(typeof window !== "undefined" ? window : globalThis);
