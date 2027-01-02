/* TWWSU morning engine and status taps. Pure functions: times in, plan out.
   Times are minutes after midnight inside here, "05:30" when saved. */
(function (root) {
  "use strict";
  const Days = root.Days || (typeof require !== "undefined" ? require("./days.js") : null);
  const TASKS = {
    word: { name: "The Word", full: 20, short: 3 },
    exercise: { name: "Exercise", full: 20, short: 0 }, // skipped in the short version
    bath: { name: "Bath and skin", full: 25, short: 15 },
    dress: { name: "Dress and scent", full: 15, short: 10 },
    room: { name: "Bed and room", full: 10, short: 2 },
    eat: { name: "Eat", full: 20, short: 10 },
    pack: { name: "Pack your bag", full: 10, short: 5 }
  };
  const TIMES = { up: ["Usual time up", "05:00"], leave: ["Leave home", "06:30"], reviews: ["Leave for weekend reviews", "07:30"], church: ["Leave for church, no reviews", "08:30"], rush: ["On Cover, visiting hours start", "15:45"] };

  const min = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
  const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const clock = (m, ampm) => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60); return (h % 12 || 12) + ":" + String(m % 60).padStart(2, "0") + (ampm ? (h < 12 ? "am" : "pm") : ""); };

  // settings: { up: {value:"05:00"}, word: {value:"20"}, ... }. Anything odd falls back to the usual.
  const time = (s, k) => { const v = min(s && s[k] && s[k].value); return v === null ? min(TIMES[k][1]) : v; };
  const minutes = (s, k) => { const n = Math.round(Number(s && s[k] && s[k].value)); return s && s[k] && s[k].value && n >= 1 && n <= 120 ? n : TASKS[k].full; };

  // When she leaves home on this day, or null when nothing is waiting.
  function leaveFor(r, s) {
    const wd = Days.weekday(r.date);
    if (r.type === "cover" || r.type === "unknown") return time(s, "leave");
    if (r.type === "free") return time(s, wd === 0 || wd === 6 ? "reviews" : "leave");
    if ((r.type === "off" || r.type === "leave") && r.church) return time(s, "church");
    return null;
  }
  const tasksFor = (r) => r.type === "after" ? ["word", "bath", "room"] : r.type === "night" ? ["word", "bath", "eat", "pack"] : ["word", "exercise", "bath", "dress", "room"];

  // The order she chose today. Anything it does not name stays after what it usually follows.
  function arrange(usual, order) {
    const l = String(order || "").split(",").filter((k, i, a) => usual.includes(k) && a.indexOf(k) === i);
    usual.forEach((k, i) => { if (!l.includes(k)) l.splice(i ? l.indexOf(usual[i - 1]) + 1 : 0, 0, k); });
    return l;
  }
  // She chose k, so it comes straight after the last thing that is finished.
  function pick(list, k, done) {
    const at = list.reduce((a, x, n) => min(done[x]) !== null ? n : a, -1);
    return list.indexOf(k) <= at ? list : [...list.slice(0, at + 1), k, ...list.slice(at + 1).filter((x) => x !== k)];
  }
  /* What she adds herself: { id, area, text, min, where }. where "word" comes straight after
     the Word, anything else once she is ready. One added after that point comes next. */
  function sequence(base, extras, done, order) {
    const own = new Set(extras.map((e) => e.id)), ids = (w) => extras.filter((e) => (e.where === "word") === w).map((e) => e.id), i = base.indexOf("word") + 1;
    const l = arrange([...base.slice(0, i), ...ids(true), ...base.slice(i), ...ids(false)], order), at = l.reduce((a, k, n) => min(done[k]) !== null ? n : a, -1);
    const missed = l.slice(0, at + 1).filter((k) => own.has(k) && min(done[k]) === null);
    return [...l.slice(0, at + 1).filter((k) => !missed.includes(k)), ...missed, ...l.slice(at + 1)];
  }
  // The latest she can be up and still give everything its full time.
  const upBy = (base, extras, s, leave) => leave === null ? null : leave - base.reduce((a, k) => a + minutes(s, k), 0) - extras.reduce((a, e) => a + e.min, 0);
  // A list kept as text in the Sheet. Anything odd in it is left out.
  function readList(text) {
    let l; try { l = JSON.parse(text || "[]"); } catch (e) { l = []; }
    return (Array.isArray(l) ? l : []).filter((e) => e && /^x\w{3,14}$/.test(e.id) && e.min >= 1 && e.min <= 240).slice(0, 8)
      .map((e) => ({ id: e.id, area: ["lcl", "asera"].includes(e.area) ? e.area : "own", text: String(e.text || "").slice(0, 60), min: Math.round(e.min), where: e.where === "word" ? "word" : "ready" }));
  }

  // Shares a number of minutes by weight. Nobody gets more than their cap, and
  // the whole minutes always add up to exactly what was shared.
  function share(weights, caps, total) {
    const out = weights.map(() => 0);
    let open = weights.map((_, i) => i).filter((i) => weights[i] > 0), left = Math.min(total, open.reduce((a, i) => a + caps[i], 0));
    const goal = left;
    for (;;) {
      const sum = open.reduce((a, i) => a + weights[i], 0), over = open.filter((i) => weights[i] * left / sum > caps[i] + 1e-9);
      if (!over.length) { open.forEach((i) => { out[i] = weights[i] * left / sum; }); break; }
      over.forEach((i) => { out[i] = caps[i]; left -= caps[i]; });
      open = open.filter((i) => !over.includes(i));
    }
    const whole = out.map((x) => Math.floor(x + 1e-9));
    const spare = goal - whole.reduce((a, b) => a + b, 0);
    out.map((x, i) => [x - whole[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, spare).forEach(([, i]) => { whole[i]++; });
    return whole;
  }

  /* The shrinking morning.
     o: { tasks: ["word",...], extras: [her own], settings, wake, leave (or null), done: { word: "05:43", exercise: "05:44 skip" }, now,
          from: when she last chose what comes next, if she did }
     Every finish recalculates what is left, so early shares minutes and late shrinks them. */
  function morning(o) {
    const { wake, leave, done = {}, now = wake } = o, keys = o.tasks;
    const own = Object.fromEntries((o.extras || []).map((e) => [e.id, e.min]));
    const full = (k) => own[k] || minutes(o.settings, k), small = (k) => own[k] ? 0 : TASKS[k].short;
    const add = (l, f) => l.reduce((a, k) => a + f(k), 0);
    const short = leave !== null && leave - wake < 45;
    const least = add(keys, small);
    const until = leave === null ? null : short ? Math.max(leave, wake + least) : leave;
    let last = -1, t = wake;
    keys.forEach((k, i) => { const m = min(done[k]); if (m !== null) { last = i; t = Math.max(t, m); } });
    if (o.from <= now) t = Math.max(t, o.from);

    function split(list, from) {
      if (leave === null) return list.map(full);
      const have = until - from, floor = add(list, small);
      if (have <= floor) return list.map(small);
      if (short) return share(list.map(small), list.map(full), Math.min(have, Math.max(floor, wake + least - from)));
      return share(list.map(full), list.map(full), Math.min(have, add(list, full)));
    }
    const items = keys.slice(0, last + 1).map((k) => ({ key: k, state: min(done[k]) === null || / skip/.test(done[k]) ? "skipped" : "done" }));
    // Leave out what has no minutes: exercise, once only the short version fits.
    const coming = keys.slice(last + 1), hasTime = (list, from) => { const m = split(list, from); return list.filter((_, i) => m[i]); };
    const rest = hasTime(coming.filter((k) => !(short && !small(k))), t);
    const placed = {};
    if (rest.length) {
      const first = split(rest, t)[0];
      placed[rest[0]] = { state: "now", start: t, min: first, over: now > t + first };
      t = Math.max(t + first, now);
      const later = hasTime(rest.slice(1), t), m = split(later, t);
      later.forEach((k, i) => { placed[k] = { state: "next", start: t, min: m[i] }; t += m[i]; });
    }
    coming.forEach((k) => items.push(Object.assign({ key: k, state: "skipped" }, placed[k])));
    return {
      short, items, wake, have: leave === null ? null : leave - wake,
      leaving: leave === null ? null : Math.max(leave, t), late: leave !== null && t > leave,
      end: t, spare: leave === null ? 0 : Math.max(0, leave - t), finished: !rest.length
    };
  }

  // ---------------------------------------------------------- where you at?
  const TAPS = { awake: "I'm awake", work: "I'm at work", closed: "I've closed", home: "I'm home" };
  const reviewsOnly = (r) => r.type === "free" && [0, 6].includes(Days.weekday(r.date));
  const tapName = (k, r) => k === "closed" && reviewsOnly(r) ? "Reviews done" : TAPS[k];
  // What each day asks for, in order. After a night she comes home before she wakes.
  const order = (r) => r.type === "after" ? ["closed", "home", "awake"] : r.type === "off" || r.type === "leave" ? ["awake"] : ["awake", "work", "closed", "home"];
  const ASK = { awake: "What time did you wake up?", work: "What time did you get to work?", closed: "What time did you close?" };
  const guess = (k, r, s) => k === "awake" ? time(s, "up") : k === "work" ? (r.type === "night" ? 1200 : reviewsOnly(r) ? 480 : (leaveFor(r, s) || 390) + 30)
    : r.type === "after" ? 480 : reviewsOnly(r) ? 540 : r.type === "cover" ? 1200 : 1020;

  // The most likely next tap, from the day type, what is tapped and the time.
  function nextTap(r, taps, s, now) {
    const list = order(r);
    let i = -1; list.forEach((k, n) => { if (taps[k]) i = n; });
    // Well past the usual time for the tap after this one, so move on without her.
    while (i + 2 < list.length && now >= guess(list[i + 2], r, s) + (list[i + 2] === "home" ? 90 : 0)) i++;
    return list[i + 1] || null;
  }
  // The tap just before this one, if she missed it. Asked once.
  function missed(k, r, taps) {
    const list = order(r), p = list[list.indexOf(k) - 1];
    return p && !taps[p] ? p : null;
  }

  const api = { TASKS, TIMES, min, hhmm, clock, time, minutes, leaveFor, tasksFor, arrange, pick, sequence, upBy, readList, share, morning, tapName, order, ASK, guess, nextTap, missed, reviewsOnly };
  if (typeof module !== "undefined") module.exports = api; else root.Plan = api;
})(typeof window !== "undefined" ? window : globalThis);
