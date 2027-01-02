const test = require("node:test"), assert = require("node:assert");
const D = require("../js/days.js"), P = require("../js/plan.js");
const all = ["word", "exercise", "bath", "dress", "room"];
const go = (wake, x = {}) => P.morning({ tasks: all, settings: {}, leave: 390, ...x, wake: P.min(wake), now: x.now ? P.min(x.now) : P.min(wake) });
const mins = (p) => p.items.map((i) => (i.state === "skipped" ? "skip" : i.state === "done" ? "done" : i.min));

test("the four wake up times in the blueprint", () => {
  assert.deepEqual(mins(go("04:30")), [20, 20, 25, 15, 10]); assert.equal(go("04:30").spare, 30);
  assert.deepEqual(mins(go("05:00")), [20, 20, 25, 15, 10]); assert.equal(go("05:00").spare, 0);
  assert.deepEqual(mins(go("05:30")), [13, 13, 17, 10, 7]);
  assert.deepEqual(mins(go("06:00")), [3, "skip", 15, 10, 2]); assert.equal(go("06:00").late, false);
});
test("every wake up time ends exactly at the leaving time, or keeps the 30 minutes", () => {
  for (let w = 240; w <= 480; w++) {
    const p = go(P.hhmm(w)), sum = p.items.reduce((a, i) => a + (i.min || 0), 0), have = 390 - w;
    assert.equal(sum, have >= 90 ? 90 : have >= 45 ? have : 30, P.hhmm(w));
    assert.equal(p.leaving, Math.max(390, w + 30));
    assert.ok(p.items.every((i) => i.state === "skipped" || i.min <= P.TASKS[i.key].full));
  }
});
test("less than 30 minutes left keeps the short version and says when she can leave", () => {
  const p = go("06:15"); assert.deepEqual(mins(p), [3, "skip", 15, 10, 2]); assert.deepEqual([p.late, P.clock(p.leaving)], [true, "6:45"]);
});
test("on time changes nothing", () => assert.deepEqual(mins(go("05:30", { done: { word: "05:43" }, now: "05:43" })), ["done", 13, 17, 10, 7]));
test("finishing early shares the minutes, never past full time", () => {
  const p = go("05:30", { done: { word: "05:35" }, now: "05:35" });
  assert.equal(p.items.slice(1).reduce((a, i) => a + i.min, 0), 55); assert.ok(p.items[1].min > 13);
  const q = go("05:30", { done: { word: "05:35", exercise: "05:36" }, now: "05:36" });
  assert.deepEqual(mins(q), ["done", "done", 25, 15, 10]); assert.equal(q.spare, 4);
});
test("running over shrinks what is left", () => {
  const late = go("05:30", { now: "05:53" });
  assert.equal(late.items[0].over, true); assert.equal(late.leaving, 390);
  assert.equal(late.items.slice(1).reduce((a, i) => a + i.min, 0), 37);
  assert.deepEqual(mins(go("05:30", { done: { word: "06:03" }, now: "06:03" })), ["done", "skip", 15, 10, 2]);
});
test("a skipped task gives its minutes away", () => {
  const p = go("05:30", { done: { word: "05:43", exercise: "05:43 skip" }, now: "05:43" });
  assert.deepEqual(mins(p), ["done", "skip", 24, 14, 9]);
});
test("short version: early shares, over never scolds", () => {
  const p = go("06:00", { done: { word: "06:01" }, now: "06:01" });
  assert.equal(p.items.slice(2).reduce((a, i) => a + (i.min || 0), 0), 29);
  assert.equal(go("05:50").spare, 10);
  assert.deepEqual(mins(go("05:50", { done: { word: "05:53" }, now: "05:53" })), ["done", "skip", 15, 10, 2]);
});
test("changing the leaving time recalculates", () => {
  assert.deepEqual(mins(go("05:30", { leave: 420 })), [20, 20, 25, 15, 10]);
  assert.equal(go("06:00", { leave: 420 }).short, false);
});
test("no leaving time means full minutes", () => { const p = go("09:00", { leave: null }); assert.deepEqual(mins(p), [20, 20, 25, 15, 10]); assert.equal(p.late, false); });
test("everything done", () => { const p = go("05:00", { done: Object.fromEntries(all.map((k) => [k, "06:20"])), now: "06:25" }); assert.deepEqual([p.finished, p.spare], [true, 10]); });
test("her own minutes from Settings", () => assert.equal(mins(go("04:30", { settings: { word: { value: "30" }, bath: { value: "rubbish" } } })).join(), "30,20,25,15,10"));

const R = (days, d) => D.resolve(days, d), day = (type) => ({ type, note: "", church: false, updated: 1 });
const leave = (t, d) => { const m = P.leaveFor(R(t ? { [d]: day(t) } : {}, d), {}); return m === null ? null : P.clock(m); };
test("leaving time for each kind of day", () => {
  assert.deepEqual([leave("", "2027-06-09"), leave("cover", "2027-06-06"), leave("", "2027-06-06"), leave("leave", "2027-06-06"), leave("", "2027-06-05"), leave("off", "2027-06-09"), leave("night", "2027-06-09")],
    ["6:30", "6:30", "7:30", "8:30", "7:30", null, null]);
  assert.deepEqual(P.tasksFor(R({ "2027-06-08": day("night") }, "2027-06-09")), ["word", "bath", "room"]);
});
test("the likely next tap", () => {
  const n = (t, taps, at, d = "2027-06-09") => P.nextTap(R(t ? { [d]: day(t) } : {}, d), taps, {}, P.min(at));
  assert.equal(n("", {}, "05:00"), "awake");
  assert.equal(n("", { awake: "05:30" }, "05:40"), "work");
  assert.equal(n("", { awake: "05:30" }, "17:10"), "closed");
  assert.equal(n("cover", { awake: "05:30", work: "07:00" }, "17:10"), "closed");
  assert.equal(n("", { awake: "05:30", work: "07:00", closed: "17:00" }, "17:10"), "home");
  assert.equal(n("", { awake: "05:30", work: "07:00", closed: "17:00", home: "18:00" }, "18:10"), null);
  assert.equal(n("off", { awake: "08:00" }, "09:00"), null);
  assert.equal(n("after", {}, "06:00"), "closed");
  assert.equal(n("after", { closed: "08:00", home: "09:00" }, "14:00"), "awake");
});
test("Church Sunday says Reviews done, and a missed tap is noticed", () => {
  assert.equal(P.tapName("closed", R({}, "2027-06-06")), "Reviews done");
  assert.equal(P.tapName("closed", R({ "2027-06-06": day("cover") }, "2027-06-06")), "I've closed");
  assert.equal(P.missed("home", R({}, "2027-06-09"), { work: "07:00" }), "closed");
  assert.equal(P.missed("home", R({}, "2027-06-09"), { closed: "17:00" }), null);
});

const X = (id, min, where) => ({ id, area: "lcl", text: "", min, where });
test("her own work joins the morning and she still leaves on time", () => {
  const ex = [X("xlcl1", 30), X("xown1", 10, "word")], tasks = P.sequence(all, ex, {});
  assert.deepEqual(tasks, ["word", "xown1", "exercise", "bath", "dress", "room", "xlcl1"]);
  for (let w = 240; w <= 480; w++) { const p = P.morning({ tasks, extras: ex, settings: {}, leave: 390, wake: w, now: w }), sum = p.items.reduce((a, i) => a + (i.min || 0), 0), have = 390 - w; assert.equal(sum, have >= 130 ? 130 : have >= 45 ? have : 30, P.hhmm(w)); }
  assert.deepEqual(mins(P.morning({ tasks, extras: ex, settings: {}, leave: 390, wake: 240, now: 240 })), [20, 10, 20, 25, 15, 10, 30]);
  assert.deepEqual(mins(P.morning({ tasks, extras: ex, settings: {}, leave: 390, wake: 360, now: 360 })), [3, "skip", "skip", 15, 10, 2, "skip"]);
  assert.equal(P.clock(P.upBy(all, ex, {}, 390)), "4:20"); assert.equal(P.upBy(all, ex, {}, null), null);
});
test("something added late comes next, and is never passed by", () => {
  assert.deepEqual(P.sequence(all, [X("xown1", 10, "word")], { word: "05:20", exercise: "05:40" }), ["word", "exercise", "xown1", "bath", "dress", "room"]);
  const done = Object.fromEntries(all.map((k) => [k, "06:00"])), p = P.morning({ tasks: P.sequence(all, [X("xown1", 10, "word")], done), extras: [X("xown1", 10, "word")], settings: {}, leave: 390, wake: 300, done, now: 365 });
  assert.equal(p.finished, false); assert.deepEqual(mins(p).pop(), 10);
});
test("a saved list survives rubbish", () => {
  assert.deepEqual(P.readList("nope"), []); assert.deepEqual(P.readList(""), []); assert.deepEqual(P.readList('{"a":1}'), []);
  assert.deepEqual(P.readList('[{"id":"xabc1","area":"odd","text":"Call","min":15},{"id":"word","min":5},{"id":"xabc2","min":900},null]'), [{ id: "xabc1", area: "own", text: "Call", min: 15, where: "ready" }]);
});
test("every file of the app carries the same version, and nothing it needs is left out of the release", () => {
  const fs = require("node:fs"), dir = __dirname + "/../", html = fs.readFileSync(dir + "index.html", "utf8"), v = /twwsu-version" content="(\d+)"/.exec(html)[1];
  const files = [...html.matchAll(/(?:src|href)="((?:js\/|app)[^"]+)"/g)].map((m) => m[1]); assert.ok(files.length > 12); files.forEach((f) => { assert.ok(f.endsWith("?v=" + v), f); fs.accessSync(dir + f.split("?")[0]); });
  const sent = require("node:child_process").execSync("git ls-files --cached --others --exclude-standard .", { cwd: dir }).toString().split("\n");
  if (sent.length > 2) for (let i = 1; i <= 66; i++) assert.ok(sent.includes("bible/" + i + ".json"), i + ".json would not be released");
});

test("she chooses the order, and still leaves on time", () => {
  const done = { word: "05:20" }, o = P.pick(all, "dress", done); assert.deepEqual(o, ["word", "dress", "exercise", "bath", "room"]);
  assert.deepEqual(P.sequence(all, [], done, o.join(",")), o); assert.deepEqual(P.pick(o, "word", done), o);
  assert.deepEqual(P.sequence(all, [X("xown1", 10, "word")], done, "word,dress,rubbish,dress,exercise,bath,room"), ["word", "xown1", "dress", "exercise", "bath", "room"]);
  for (const k of all.slice(1)) { const p = P.morning({ tasks: P.pick(all, k, done), settings: {}, leave: 390, wake: 300, done, now: 325, from: 325 });
    const i = p.items.find((x) => x.state === "now"); assert.deepEqual([i.key, i.start, i.over, p.late], [k, 325, false, false]); assert.equal(p.items.reduce((a, x) => a + (x.min || 0), 0), 65); }
});
