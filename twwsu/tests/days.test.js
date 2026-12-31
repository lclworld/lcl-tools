// Run with: node --test twwsu/tests/*.test.js
const test = require("node:test"), assert = require("node:assert");
const D = require("../js/days.js");
const day = (type, x) => Object.assign({ type, note: "", church: false, updated: 1 }, x);
const type = (days, d) => D.resolve(days, d).type;
// June 2027: the 1st is a Tuesday, the 6th a Sunday.

test("the day after a night shift is After night, unless she sets it", () => {
  const days = { "2027-06-08": day("night") };
  assert.equal(type(days, "2027-06-09"), "after");
  assert.equal(type(days, "2027-06-10"), "free");
  assert.equal(type({ ...days, "2027-06-09": day("off") }, "2027-06-09"), "off");
  assert.equal(type({ ...days, "2027-06-09": day("", { note: "x" }) }, "2027-06-09"), "after");
});
test("two nights in a row, and a night at the end of the year", () => {
  assert.equal(type({ "2027-06-08": day("night"), "2027-06-09": day("night") }, "2027-06-10"), "after");
  assert.equal(type({ "2027-12-31": day("night") }, "2028-01-01"), "after");
});
test("the day after cover is a normal day", () => assert.equal(type({ "2027-06-08": day("cover") }, "2027-06-09"), "free"));
test("Church Sunday", () => {
  const church = (t) => D.resolve({ "2027-06-06": day(t) }, "2027-06-06").church;
  assert.equal(D.resolve({}, "2027-06-06").church, true);
  assert.equal(D.resolve({}, "2027-06-07").church, false);
  assert.deepEqual(["free", "off", "leave", "cover", "night", "after", "unknown"].map(church), [true, true, true, false, false, false, false]);
});
test("a Sunday after a night has no church until she adds it", () => {
  const n = { "2027-06-05": day("night") }, d = "2027-06-06";
  assert.deepEqual([D.resolve(n, d).church, D.resolve(n, d).canAddChurch], [false, true]);
  assert.equal(D.resolve({ ...n, [d]: day("", { church: true }) }, d).church, true);
});
test("calendar, months and ranges", () => {
  const g = D.monthGrid("2027-06");
  assert.equal(g.indexOf("2027-06-01"), 1);
  assert.equal(g.filter(Boolean).length, 30);
  assert.equal(D.monthGrid("2028-02").filter(Boolean).length, 29);
  assert.deepEqual([D.addMonth("2027-12", 1), D.addMonth("2027-01", -1)], ["2028-01", "2026-12"]);
  assert.deepEqual(D.range("2027-07-01", "2027-06-29"), ["2027-06-29", "2027-06-30", "2027-07-01"]);
  assert.equal(D.isDate("2027-02-30"), false);
});
test("the newest change wins and rubbish is refused", () => {
  const days = { "2027-06-08": day("cover", { updated: 5 }) };
  assert.equal(D.merge(days, { "2027-06-08": day("off", { updated: 4 }), "bad": day("off"), "2027-06-09": day("party") }), true);
  assert.equal(days["2027-06-08"].type, "cover");
  assert.equal(days["2027-06-09"].type, "");
  assert.equal(days.bad, undefined);
});
test("no dashes in the words she reads", () => {
  for (const t of Object.keys(D.TYPES)) for (const d of ["2027-06-05", "2027-06-06", "2027-06-07"])
    assert.doesNotMatch(D.describe(D.resolve({ [d]: day(t) }, d)) + D.TYPES[t].name, /[-–—]/);
});
