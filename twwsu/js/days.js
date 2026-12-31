/* TWWSU day types. Every date has one type and everything else depends on it.
   Pure functions, no screen and no storage, so they can be tested on their own.

   A saved day is { type, note, church, updated }.
   type "" means she has not set it, so the rules decide. */
(function (root) {
  "use strict";
  const TYPES = {
    free: { name: "Not on cover", short: "" },
    cover: { name: "Cover", short: "Cover" },
    night: { name: "Night shift", short: "Night" },
    unknown: { name: "Duty, not known", short: "Duty ?" },
    after: { name: "After night", short: "After" },
    off: { name: "Off", short: "Off" },
    leave: { name: "Leave", short: "Leave" }
  };
  const isType = (t) => Object.prototype.hasOwnProperty.call(TYPES, t);

  // Dates are "2027-01-05" strings. UTC is used only to count, never to find today.
  const toMs = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  const add = (d, n) => new Date(toMs(d) + n * 864e5).toISOString().slice(0, 10);
  const weekday = (d) => new Date(toMs(d)).getUTCDay(); // 0 is Sunday
  const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(toMs(d)) && add(d, 0) === d;
  const today = (now) => {
    const n = now || new Date(), p = (x) => String(x).padStart(2, "0");
    return n.getFullYear() + "-" + p(n.getMonth() + 1) + "-" + p(n.getDate());
  };
  function range(a, b) {
    if (a > b) [a, b] = [b, a];
    const out = [];
    for (let d = a; d <= b && out.length < 400; d = add(d, 1)) out.push(d);
    return out;
  }

  /* What a date is, after the rules:
     1. What she set herself always wins.
     2. The day after a night shift is After night.
     3. Everything else is Not on cover.
     church: any Sunday that is not Cover, Night shift, After night or an
     unknown duty. After a night shift she can add church herself. */
  function resolve(days, date) {
    const own = days[date], set = !!(own && isType(own.type));
    const prev = days[add(date, -1)];
    const type = set ? own.type : prev && prev.type === "night" ? "after" : "free";
    const sunday = weekday(date) === 0;
    const canAddChurch = sunday && type === "after";
    const church = (sunday && ["free", "off", "leave"].includes(type)) || (canAddChurch && !!own && !!own.church);
    return { date, type, set, church, canAddChurch, note: (own && own.note) || "" };
  }

  // The one or two sentences she reads when she taps a date.
  function describe(r) {
    const sat = weekday(r.date) === 6;
    if (r.type === "cover") return "Leave by 6:30am, work until 8:00pm. The evening is for recovery." + (weekday(r.date) === 0 ? " No church." : "");
    if (r.type === "night") return "No evening plan. The day after becomes After night by itself.";
    if (r.type === "unknown") return "The station is not out yet, so nothing gets booked. Change it when the roster comes.";
    if (r.type === "after") return r.church ? "Sleep first, then church if you are up to it." : "Sleep first, then a short day.";
    if (r.type === "off" || r.type === "leave") return r.church ? "No reviews. Church around 9:00am, then the day is free." : "No leaving time. The day is free.";
    if (r.church) return "Reviews around 8:00am, church around 9:00am, then the day is free.";
    if (sat) return "Patient reviews in the morning, then the day is free.";
    return "Leave by 6:30am, close by 5:00pm. The evening is free.";
  }

  // The dates of a month in rows that start on Monday. null is an empty square.
  function monthGrid(ym) {
    const first = ym + "-01", out = Array((weekday(first) + 6) % 7).fill(null);
    for (let d = first; d.slice(0, 7) === ym; d = add(d, 1)) out.push(d);
    return out;
  }
  const addMonth = (ym, n) => {
    const m = +ym.slice(0, 4) * 12 + (+ym.slice(5, 7) - 1) + n;
    return Math.floor(m / 12) + "-" + String((m % 12) + 1).padStart(2, "0");
  };

  // Makes anything read from a file or the Sheet safe to keep. null if it is not a day.
  function clean(date, v) {
    if (!isDate(String(date)) || !v || typeof v !== "object") return null;
    return {
      type: isType(v.type) ? v.type : "",
      note: String(v.note == null ? "" : v.note).slice(0, 300),
      church: v.church === true || v.church === "yes",
      updated: Number(v.updated) || 0
    };
  }

  // The newest change to each date wins. Returns true if anything changed here.
  function merge(days, incoming) {
    let changed = false;
    Object.keys(incoming).forEach((d) => {
      const v = clean(d, incoming[d]);
      if (v && v.updated > ((days[d] && days[d].updated) || 0)) { days[d] = v; changed = true; }
    });
    return changed;
  }

  const api = { TYPES, isType, add, weekday, isDate, today, range, resolve, describe, monthGrid, addMonth, clean, merge };
  if (typeof module !== "undefined") module.exports = api; else root.Days = api;
})(typeof window !== "undefined" ? window : globalThis);
