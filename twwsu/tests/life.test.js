const test = require("node:test"), assert = require("node:assert/strict"), L = require("../js/life.js");
const set = (o) => Object.fromEntries(Object.entries(o).map(([k, type]) => [k, { type, note: "", church: false, updated: 1 }]));
const leave = set(Object.fromEntries([11, 12, 13, 14, 15, 16, 17, 18].map((d) => ["2027-01-" + d, "leave"])));

test("hair: 14 days from December 30 with January leave gives January 12", () => {
  const h = L.hairDay("2026-12-30", 14, leave); assert.equal(h.end, "2027-01-13"); assert.equal(h.date, "2027-01-12");
});
test("hair: January 12 on cover gives a new day", () => {
  assert.equal(L.hairDay("2026-12-30", 14, Object.assign({}, leave, set({ "2027-01-12": "cover" }))).date, "2027-01-11");
});
test("hair: looks earlier, and says so, when the last days are all cover", () => {
  const c = set(Object.fromEntries([8, 9, 10, 11, 12, 13].map((d) => ["2027-01-" + String(d).padStart(2, "0"), "cover"])));
  const h = L.hairDay("2026-12-30", 14, c); assert.ok(h.early); assert.equal(h.date, "2027-01-07");
});
test("hair: never the same day as other care", () => assert.equal(L.hairDay("2026-12-30", 14, leave, ["2027-01-12"]).date, "2027-01-11"));

const items = [{ key: "rest", min: 90 }, { key: "lcl", min: 45 }, { key: "asera", min: 30 }, { key: "corner", min: 20 }];
test("closing at 5:00 and at 7:30 give different, sensible evenings", () => {
  const a = L.evening(1020, items), b = L.evening(1170, items);
  assert.deepEqual(a.list.map((i) => [i.key, i.min]), [["rest", 90], ["lcl", 45], ["asera", 30], ["corner", 20], ["yours", 75], ["close", 10]]);
  assert.deepEqual(b.list.map((i) => [i.key, i.min]), [["rest", 90], ["asera", 20], ["close", 10]]);
  assert.deepEqual(b.moved.map((i) => i.key), ["lcl", "corner"]);
  for (const e of [a, b]) assert.equal(e.list[e.list.length - 1].start, 1280);
});
test("an evening started after closing time is only the closing", () => assert.deepEqual(L.evening(1300, items).list.map((i) => i.key), ["close"]));

test("work: earliest deadline first, two an evening, never on cover", () => {
  const days = set({ "2027-01-25": "cover" });
  const p = L.planWork([{ id: "a", type: "known" }, { id: "b", type: "known", due: "2027-01-27" }, { id: "c", type: "known", due: "2027-01-26" }], days, "2027-01-25");
  assert.deepEqual(p.map((x) => [x.id, x.date]), [["c", "2027-01-26"], ["b", "2027-01-26"], ["a", "2027-01-27"]]);
});
test("work: a new product takes two separate evenings, and a missed deadline shows", () => {
  const p = L.planWork([{ id: "n", type: "fresh", due: "2027-01-26" }], {}, "2027-01-26");
  assert.deepEqual(p.map((x) => [x.date, x.min, x.late]), [["2027-01-26", 30, false], ["2027-01-27", 60, true]]);
  assert.equal(L.planWork([{ id: "n", type: "fresh", part: "1" }], {}, "2027-01-26").length, 1);
});
test("targets", () => {
  const t = L.target(1200, 0, "2027-01-15"); assert.equal(t.need, 100); assert.ok(!t.ahead);
  assert.equal(L.target(1200, 1100, "2027-12-02").need, 100); assert.ok(L.target(1200, 700, "2027-07-01").ahead); assert.equal(L.target(0, 5, "2027-01-01").part, 0);
  assert.equal(L.num("GHS 1,250.50"), 1250.5);
});
test("people", () => {
  assert.equal(L.nextYearly("1960-05-25", "2027-01-01"), "2027-05-25"); assert.equal(L.nextYearly("01-01", "2027-01-02"), "2028-01-01"); assert.equal(L.nextYearly("02-29", "2027-01-01"), "2028-02-29");
  assert.equal(L.overdue({ every: "7", last: "2027-01-01" }, "2027-01-10"), 2); assert.ok(L.overdue({ last: "" }, "2027-01-10") < 0);
});
test("sleep from the two taps", () => {
  assert.equal(L.slept(1290, 300), 7.5); assert.equal(L.slept(40, 300), 4.3); assert.equal(L.slept(null, 300), null); assert.equal(L.slept(300, 310), null);
});
test("weeks start on Monday and turns reach everything", () => {
  assert.equal(L.monday("2027-01-03"), "2026-12-28"); assert.equal(L.monday("2027-01-04"), "2027-01-04");
  assert.equal(new Set(["2027-01-01", "2027-01-02", "2027-01-03"].map((d) => L.turn(["a", "b", "c"], d))).size, 3); assert.equal(L.turn([], "2027-01-01"), null);
});
test("care prefers a day off soon", () => assert.equal(L.careDay(leave, "2027-01-07"), "2027-01-11"));

const needs = (o) => L.need(Object.assign({ type: "free", heavy: false, keep: "", short: false, mins: 900, meals: false, ate: false, still: null, must: false, asks: 0 }, o));
test("what she needs most: her heart and her rest come before any list", () => {
  assert.equal(needs({ heavy: true, type: "cover", must: true }), "heavy"); assert.equal(needs({ type: "after", short: true }), "after");
  assert.equal(needs({ short: true, must: true, asks: 3 }), "short"); assert.equal(needs({ short: true, keep: "yes" }), "kept"); assert.equal(needs({ short: true, keep: "no" }), "none");
  assert.equal(needs({ meals: true }), "food"); assert.equal(needs({ meals: true, mins: 600 }), "none"); assert.equal(needs({ meals: true, ate: true, asks: 1 }), "ask");
  assert.equal(needs({ still: 4, asks: 2 }), "still"); assert.equal(needs({ still: 4, must: true }), "ask"); assert.equal(needs({}), "none");
});
test("a pattern is only said when her days truly show it", () => {
  const d = (mood, moved, slept) => ({ mood, moved, slept }), four = (x) => [x, x, x, x];
  assert.match(L.pattern([...four(d(5, true, 7)), ...four(d(3, false, 7))]), /exercise/);
  assert.equal(L.pattern([d(5, true), d(5, true), d(5, true), ...four(d(1, false))]), "");
  assert.equal(L.pattern([...four(d(4, true)), ...four(d(4, false))]), "");
  assert.match(L.pattern([...four(d(4, false, 8)), ...four(d(2, false, 5))]), /seven hours/);
});

test("her space: days since, what is ready again, and where to begin", () => {
  const q = L, t = "2027-06-09", by = (l, id) => l.find((c) => c.id === id), all = q.chores({}, t);
  assert.equal(all.length, q.CHORES.length); assert.ok(all.every((c) => c.days === null && !c.ready)); assert.deepEqual(q.begin(all).map((c) => c.id), ["ch_sweep", "ch_trash"]);
  const s = { ch_sweep: { kind: "chore", date: "2027-06-07" }, ch_toilet: { kind: "chore", date: "2027-06-03" }, ch_basin: { kind: "chore", date: "2027-06-08" }, ch_mop: { gone: "yes" }, r1: { kind: "chore", name: "Water the plants", place: "Balcony", every: "3", date: "2027-06-08" }, h: { kind: "hair", date: t }, ch_dust: { kind: "chore", date: "2028-01-01" } }, l = q.chores(s, t);
  assert.deepEqual([by(l, "ch_sweep").days, by(l, "ch_sweep").ready, by(l, "ch_basin").ready, by(l, "ch_mop"), by(l, "r1").place, by(l, "h"), by(l, "ch_dust").days], [2, true, false, undefined, "Balcony", undefined, null]);
  assert.deepEqual(q.begin(l).map((c) => c.id), ["ch_toilet"]); assert.deepEqual(q.begin(l.map((c) => Object.assign({}, c, { days: 0, ready: false }))), []); assert.deepEqual(q.begin([]), []);
});

test("restock: what is low or finished waits, and only comes off when it is bought", () => {
  const q = L, t = "2027-06-09", all = q.stock({}); assert.equal(new Set(all.map((x) => x.id)).size, q.STOCK.length); assert.ok(all.every((x) => x.level === "full" && /^[\w-]{1,40}$/.test(x.id)));
  const s = q.stock({ st_toothpaste: { kind: "stock", level: "low", cost: "25" }, st_rice: { kind: "stock", level: "out" }, st_oil: { kind: "stock", level: "out", later: t, cost: "90" }, st_eggs: { kind: "stock", level: "full", was: "low", bought: t, cost: "40" }, st_milk: { gone: "yes" }, r1: { kind: "get", name: "Bulb" }, r2: { kind: "get", name: "Old", did: t }, r3: { kind: "hair", name: "Braids" } });
  const b = q.shopping(s, t); assert.deepEqual(b.buy.map((x) => x.name), ["Rice", "Toothpaste", "Bulb"]); assert.deepEqual([b.total, b.unpriced, b.spent], [25, 2, 40]); assert.deepEqual(b.later.map((x) => x.name), ["Oil"]); assert.deepEqual(b.got.map((x) => x.name), ["Eggs"]);
  assert.equal(q.shopping(s, "2027-06-10").buy.length, 4); assert.ok(!s.some((x) => ["Milk", "Old", "Braids"].includes(x.name)));
});
