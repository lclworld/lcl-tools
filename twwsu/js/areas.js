/* TWWSU areas of life: what each one holds, what today asks for, the evening,
   and the weekly look over everything. The sums are in life.js. */
window.Areas = (function () {
  "use strict";
  const L = Life;
  let app, at = "", form = null, undo = null, week = false, allDay = false, shop = false, names = false;
  const AREA = {
    words: ["Prophecies", "gold"], confess: ["Confessions", "violet"], mind: ["Mind", "berry"], body: ["Body", "green"],
    home: ["Home and self care", "olive"], house: ["My space", "green"], stock: ["Restock", "orange"], people: ["People", "rose"], gifts: ["Gifting", "plum"], money: ["Money", "orange"],
    medicine: ["Medicine", "teal"], lcl: ["LCL", "teal"], asera: ["Asēra", "teal"]
  };
  // She comes first. Work is last, and stays behind one door.
  const WORK = ["medicine", "lcl", "asera"];
  const FAMILY = [["Soul", ["words", "confess"]], ["Mind and body", ["mind", "body"]], ["Life", ["home", "house", "stock", "people", "gifts", "money"]], ["Work", WORK]];
  const KEYS = Object.keys(AREA), hue = (a) => "h-" + (AREA[a] || ["", "teal"])[1];

  // ---------------------------------------------------------------- records
  const today = () => Days.today(), now = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const esc = (s) => app.esc(s == null ? "" : s), short = (d) => d ? app.long(d) : "";
  const rows = (t, kind) => Object.keys(Store.t[t]).filter((k) => !Store.t[t][k].gone && (!kind || Store.t[t][k].kind === kind)).map((id) => Object.assign({ id }, Store.t[t][id]));
  const put = (t, id, v) => Store.put(t, { [id]: v });
  const fresh = () => "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const set = (k) => (Store.t.Settings[k] || {}).value || "";
  const body = (d) => Store.t.Body[d || today()] || {};
  const day = (d) => Days.resolve(Store.days, d || today());
  const byDate = (f, back) => (a, b) => ((a[f] || "") < (b[f] || "") ? -1 : (a[f] || "") > (b[f] || "") ? 1 : 0) * (back ? -1 : 1);
  const year = (l) => l.filter((r) => (r.date || "").slice(0, 4) === today().slice(0, 4));
  const inMonth = (l) => l.filter((r) => (r.date || "").slice(0, 7) === today().slice(0, 7));
  const ghs = (n, c) => (c || "GHS") + " " + (n < 0 ? "minus " : "") + Math.round(Math.abs(n)).toLocaleString("en-US");
  const inDays = (d) => { const n = L.gap(today(), d); return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? "in " + n + " days" : -n + " days ago"; };
  const many = (n, one, more) => n + " " + (n === 1 ? one : more || one + "s");
  // A prophecy can be longer than one box in the Sheet, so it is kept in up to five.
  const PARTS = ["words", "words2", "words3", "words4", "words5"];
  const whole = (r) => PARTS.map((k) => r[k] || "").join("");
  const TPT = ["tpt", "tpt2", "tpt3", "tpt4", "tpt5"], passion = (p) => TPT.map((k) => p[k] || "").join("");
  const scripture = (p) => Scripture.of(whole(p), p.verse, passion(p));
  const wording = (p, s) => s.ref ? act("edit", s.own ? "Change this wording" : "Show it in The Passion Translation", { k: "passion", id: p.id }, "link") : "";
  const said = (s) => s.words || s.verses.map((v) => v.text).join(" ");
  const numbered = (s) => s.verses.map((v) => (s.verses.length > 1 ? `<sup>${v.n}</sup>` : "") + esc(v.text)).join(" ");
  const verseText = (s, cls) => s.verses ? `<p class="${cls}">${numbered(s)}</p>` : "";
  let opened = ""; // the long word she chose to read whole
  const tooLong = (s, id) => opened !== id && (said(s) + (s.words && s.verses ? s.verses.map((v) => v.text).join(" ") : "")).length > 1200;
  const thisWeek = () => Store.t.Weeks[L.monday(today())] || {};
  const pushes = () => (thisWeek().push || "").split(",").filter((k) => AREA[k]);

  // ------------------------------------------------------------------ forms
  const AREAS = KEYS.filter((k) => k !== "words" && k !== "confess").map((k) => [k, AREA[k][0]]);
  const who = () => rows("People", "person").map((p) => [p.name, p.name]);
  const same = (l) => l.map((x) => [x, x]);
  const FORM = {
    prophecy: ["Prophecies", "A prophecy", [["words", "The words", "long"], ["by", "Who spoke it"], ["date", "When", "date"], ["verse", "Scripture"], ["area", "What it speaks to", AREAS]], "words"],
    passion: ["Prophecies", "The Passion Translation", [["tpt", "Paste the words here", "long"]]],
    seen: ["Prophecies", "I see it happening", [["note", "What are you seeing?", "area"], ["date", "When", "date"]], "note"],
    confession: ["Confessions", "A confession", [["words", "The words", "area"], ["area", "What it speaks to", AREAS]], "words"],
    moment: ["Moments", "Something happened", [["situation", "What kind of moment?", "text", () => same([...new Set(rows("Moments", "moment").map((m) => m.situation).filter(Boolean))].slice(0, 8))], ["happened", "What happened", "area"], ["reacted", "How I reacted", "area"], ["next", "Next time I will", "area"], ["date", "When", "date"]], "situation"],
    learn: ["Moments", "Something to learn", [["name", "What"], ["note", "Where or how", "area"]], "name"],
    sleep: ["Body", "Last night", [["hours", "Hours slept", "num"]], "hours"],
    room: ["Medicine", "Walk in ready", [["what", "Where", same(["Ward round", "Presentation", "Theatre", "Meeting"])], ["say", "The one thing I will say or do", "area"], ["date", "When", "date"]], "say"],
    rotation: ["Medicine", "A rotation", [["name", "Rotation"], ["date", "Starts", "date"], ["end", "Ends", "date"], ["aim", "What I want from it", "area"]], "name"],
    skill: ["Medicine", "A skill", [["name", "Skill"], ["stage", "Where I am", same(["To learn", "Practising", "Signed off"])]], "name"],
    exam: ["Medicine", "A date that matters", [["name", "What is it"], ["date", "When", "date"], ["note", "What it needs", "area"]], "name"],
    take: ["Lcl", "LCL money", [["way", "Which way", [["in", "Came in"], ["cost", "Went out"]]], ["amount", "Amount, GHS", "num"], ["name", "From or for"], ["date", "When", "date"]], "amount"],
    client: ["Lcl", "A client", [["name", "Client"], ["stage", "Where it stands", same(["Talking", "Quoted", "Ordered", "Delivered", "Quiet"])], ["next", "Next step"], ["date", "By when", "date"], ["worth", "Worth, GHS", "num"]], "name"],
    work: ["Lcl", "LCL work", [["type", "What kind", () => Object.keys(L.WORK).map((k) => [k, L.WORK[k].name])], ["title", "Who or what for"], ["due", "Deadline, if any", "date"]], "title"],
    team: ["Lcl", "Someone on the team", [["name", "Name"], ["next", "What they are on now"], ["note", "What they need from me", "area"]], "name"],
    invest: ["Lcl", "An investment", [["name", "What"], ["cost", "Cost, GHS", "num"], ["saved", "Set aside so far, GHS", "num"], ["why", "What it makes possible"]], "name"],
    sale: ["Asera", "Asēra money", [["way", "Which way", [["in", "Came in"], ["cost", "Went out"]]], ["amount", "Amount, GHS", "num"], ["name", "From or for"], ["date", "When", "date"]], "amount"],
    buyer: ["Asera", "A client", [["name", "Name"], ["stage", "Where it stands", same(["Interested", "Buying", "Comes back", "Quiet"])], ["next", "Next step"], ["date", "By when", "date"]], "name"],
    launch: ["Asera", "A launch", [["name", "What is launching"], ["date", "Launch day", "date"], ["steps", "Steps, one on each line", "area"]], "name"],
    idea: ["Asera", "An idea", [["name", "The idea", "area"], ["stage", "What now", same(["Caught", "Trying", "Done", "Resting"])]], "name"],
    ask: ["Asera", "A bold ask", [["name", "Who I asked"], ["what", "What for"], ["stage", "What they said", same(["Waiting", "Yes", "Not now"])], ["date", "When", "date"]], "name"],
    salary: ["Money", "Money came in", [["amount", "Amount, GHS", "num"], ["name", "From", "text", () => same(["Salary", "LCL", "Asēra"])], ["date", "When", "date"]], "amount"],
    save: ["Money", "Saved or invested", [["amount", "Amount, GHS", "num"], ["name", "Where it went"], ["date", "When", "date"]], "amount"],
    spend: ["Money", "Spent", [["amount", "Amount, GHS", "num"], ["name", "On", "text", () => same(["Transport", "Food out", "Clothes", "Beauty", "Family", "Fun", "Gifts"])], ["date", "When", "date"]], "amount"],
    give: ["Money", "Church giving", [["way", "Which", [["in", "Provision came in"], ["out", "I gave"]]], ["amount", "Amount, USD", "num"], ["date", "When", "date"]], "amount"],
    person: ["People", "Someone I love", [["name", "Name", "text", () => same(["Mum", "Dad", "Sis", "Bro", "Babe", "My girls"].filter((n) => !rows("People", "person").some((p) => p.name === n)))], ["every", "How often to speak", [["1", "Daily"], ["3", "Every 3 days"], ["7", "Weekly"], ["14", "Every 2 weeks"], ["30", "Monthly"], ["0", "No set time"]]], ["birthday", "Birthday", "date"], ["note", "What is going on with them", "area"], ["loves", "What they love", "area"]], "name"],
    meet: ["People", "Time together", [["name", "With", "text", who], ["what", "What", "text", () => same(["Date night", "Girls time out", "Family time", "A visit"])], ["date", "When", "date", () => L.freeEvenings(Store.days, today(), 4, taken()).map((d) => [d, app.full(d)])]], "date"],
    gift: ["Gifts", "A gift", [["name", "For", "text", who], ["what", "What"], ["occasion", "Occasion", "text", () => same(["Birthday", "Just because", "Christmas", "Thank you"])], ["date", "When", "date"], ["amount", "Cost, GHS", "num"], ["stage", "Where it stands", same(["Idea", "Bought", "Given"])]], "name"],
    hair: ["Care", "Hair", [["name", "Style"], ["date", "Done on", "date"], ["keep", "Keep for, in days", "num", () => same(["10", "14", "21"])], ["note", "Next style or note", "area"]], "name"],
    stock: ["Care", "Something for the house", [["name", "What"], ["level", "How is it", [["low", "Low"], ["out", "Finished"], ["full", "Full"]]], ["group", "Group", "text", () => same([...new Set(stock().map((x) => x.group))])], ["cost", "What it usually costs, GHS. You can leave this", "num"]], "name"],
    goalsLcl: ["Settings", "LCL target", [["goal_lcl", "Revenue this year, GHS", "num"]]],
    goalsAsera: ["Settings", "Asēra target", [["goal_asera", "Sales this year, GHS", "num"]]],
    goalsMoney: ["Settings", "Money targets", [["goal_save", "Savings and investment this year, GHS", "num"], ["goal_give", "Church giving this year, USD", "num"], ["salary_day", "Day of the month salary lands", "num"], ["budget_month", "What I want to spend in a month, GHS", "num"]]],
    vitamins: ["Settings", "My vitamins", [["vitamins", "Names, with commas", "text"]]],
    chore: ["Care", "Something to keep clean", [["name", "What"], ["place", "Which part", "text", () => same([...new Set(chores().map((c) => c.place))])], ["every", "About how often", [["1", "Every day"], ["2", "Every 2 days"], ["3", "Every 3 days"], ["7", "Every week"], ["14", "Every 2 weeks"], ["30", "Every month"]]], ["date", "Last done", "date"]], "name"],
    nextstep: ["Settings", "After house job", [["med_next", "What I want next, and what it needs", "area"]]]
  };
  const TABLE_AREA = { Prophecies: "words", Confessions: "confess", Moments: "mind", Body: "body", Medicine: "medicine", Lcl: "lcl", Asera: "asera", Money: "money", People: "people", Gifts: "gifts", Care: "home" };
  const SET_AREA = { goalsLcl: "lcl", goalsAsera: "asera", goalsMoney: "money", vitamins: "body", chore: "house", stock: "stock", nextstep: "medicine" };
  const WHEN = { take: 1, sale: 1, salary: 1, save: 1, spend: 1, give: 1, seen: 1, moment: 1, room: 1, ask: 1, hair: 1, prophecy: 0 };

  function openForm(kind, id, v) {
    const [t, , fields] = FORM[kind], old = t === "Settings" ? Object.fromEntries(fields.map(([k]) => [k, set(k)])) : id ? Object.assign({}, Store.t[t][id]) : {};
    if (old.words2) old.words = whole(old);
    if (kind === "passion") old.tpt = passion(old);
    form = { kind, id, v: Object.assign(!id && WHEN[kind] ? { date: today() } : {}, old, v), need: "" };
    week = false; at = SET_AREA[kind] || TABLE_AREA[t]; undo = null; app.go("life");
  }
  function drawForm() {
    const [t, title, fields] = FORM[form.kind], v = form.v;
    const field = ([k, label, type, hints]) => {
      const list = typeof type === "function" ? type() : Array.isArray(type) ? type : null, more = hints ? hints() : [], val = v[k] || "";
      const chips = (l) => l.length ? `<div class="chips" role="group" aria-label="${label}">${l.map(([x, n]) => `<button class="chip pick" data-l="pick" data-f="${k}" data-v="${esc(x)}" aria-pressed="${x === val}">${esc(n)}</button>`).join("")}</div>` : "";
      if (list) return `<div class="field"><b>${label}</b>${chips(list)}</div>`;
      const box = type === "area" || type === "long" ? `<textarea id="f_${k}" rows="${type === "long" ? 8 : 3}" maxlength="${type === "long" ? 10000 : 2000}">${esc(val)}</textarea>`
        : `<input id="f_${k}" class="text" ${type === "date" ? 'type="date"' : type === "num" ? 'inputmode="decimal" maxlength="14"' : 'maxlength="200"'} autocomplete="off" value="${esc(val)}">`;
      return `<div class="field"><label for="f_${k}">${label}</label>${box}${chips(more)}</div>`;
    };
    const ref = form.kind === "passion" && (Scripture.of(whole(v), v.verse, "x").ref || null);
    const steps = ref ? `<p>${esc(Scripture.label(ref))}</p><a class="btn soft" href="${Scripture.page(ref)}" target="_blank" rel="noopener noreferrer">Open it in The Passion Translation</a><p>Copy the verses there, come back and paste them below. You do this once for each scripture, and only you can see it. If there is no page for it, the King James words stay.</p>` : "";
    const before = form.kind === "moment" && !form.id && v.situation ? nextTimes().find((m) => m.situation.toLowerCase() === v.situation.trim().toLowerCase()) : null;
    const private_ = t === "Medicine" ? "<p>Never write anything here that could point to a patient.</p>" : "";
    return `<section class="card form"><h2>${title}</h2>${steps}${private_}${before ? `<p class="say">Last time you decided: ${esc(before.next)}</p>` : ""}${fields.map(field).join("")}
      <p class="need" role="status">${form.need}</p><button class="btn" data-l="save">Save</button>
      <div class="two"><button class="btn soft" data-l="cancel">Cancel</button>${form.id && t !== "Settings" && t !== "Body" && form.kind !== "passion" ? '<button class="btn soft" data-l="remove">Remove</button>' : ""}</div></section>`;
  }
  function save() {
    const [t, , fields, need] = FORM[form.kind], v = {};
    fields.forEach(([k, , type]) => { const x = String(form.v[k] || "").trim(); v[k] = type === "num" && x ? String(L.num(x)) : x; });
    if (need && (!v[need] || (need === "amount" && L.num(v.amount) <= 0))) { form.need = "Please fill in: " + fields.find(([k]) => k === need)[1].toLowerCase() + "."; return; }
    if (t === "Settings") { Store.put("Settings", Object.fromEntries(Object.keys(v).map((k) => [k, { value: v[k] }]))); form = null; return; }
    if (form.kind === "passion") { const w = Scripture.tidy(v.tpt); put(t, form.id, Object.fromEntries(TPT.map((k, i) => [k, w.slice(i * 2000, i * 2000 + 2000)]))); form = null; return; }
    if (form.kind === "prophecy") { const w = v.words; PARTS.forEach((k, i) => { v[k] = w.slice(i * 2000, i * 2000 + 2000); }); }
    ["way", "stage", "type", "what"].forEach((k) => { const f = fields.find((x) => x[0] === k); if (f && !v[k] && typeof f[2] !== "string" && f[2]) v[k] = (typeof f[2] === "function" ? f[2]() : f[2])[0][0]; });
    if (form.v.of) v.of = form.v.of;
    const twin = form.kind === "stock" && !form.id && stock().find((x) => x.name.toLowerCase() === v.name.toLowerCase());
    if (form.kind === "stock") { v.level = v.level || (form.id ? "full" : "low"); v.group = v.group || (twin ? twin.group : "Other"); if (twin) { v.name = twin.name; if (!v.cost && twin.cost) v.cost = String(twin.cost); } Object.assign(v, { since: today(), was: "", later: "" }); }
    const id = form.id || (twin ? twin.id : fresh());
    if (t !== "Body") v.kind = form.kind;
    put(t, id, v);
    if (form.kind === "gift") countGift(id);
    form = null;
  }
  // A gift she has bought counts once in what she spent, and follows any change.
  function countGift(id) {
    const g = Store.t.Gifts[id], m = "g" + id, on = !g.gone && g.stage !== "Idea" && L.num(g.amount) > 0;
    if (on) { const was = Store.t.Money[m]; put("Money", m, { kind: "spend", amount: g.amount, name: "Gift for " + g.name, date: was && !was.gone ? was.date : today(), gone: "" }); }
    else if (Store.t.Money[m] && !Store.t.Money[m].gone) put("Money", m, { gone: "yes" });
  }

  // ------------------------------------------------------- small drawing parts
  const add = (kind, label, v) => `<button class="btn soft" data-l="add" data-k="${kind}"${v ? ` data-v="${esc(JSON.stringify(v))}"` : ""}>${label}</button>`;
  const act = (l, label, d, cls) => `<button class="${cls || "small"}" data-l="${l}"${Object.keys(d || {}).map((k) => ` data-${k}="${esc(d[k])}"`).join("")}>${label}</button>`;
  const line = (r, title, sub, right) => `<li class="row"><button class="open" data-l="edit" data-k="${r.kind}" data-id="${r.id}"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</button>${right || ""}</li>`;
  const list = (l, none) => l.length ? `<ul class="rows">${l.join("")}</ul>` : none ? `<p>${none}</p>` : "";
  const card = (title, inside, cls) => `<section class="card ${cls || ""}">${title ? `<h2>${title}</h2>` : ""}${inside}</section>`;
  const bar = (part, mark) => `<div class="bar" aria-hidden="true"><i style="width:${(part * 100).toFixed(1)}%"></i>${mark === undefined ? "" : `<em style="left:${(Math.min(1, mark) * 100).toFixed(1)}%"></em>`}</div>`;
  const move = (a) => { const m = pushes().includes(a) && thisWeek()["move_" + a]; return m ? `<p class="say">This week's move: ${esc(m)}</p>` : ""; };
  function goal(key, got, cur, formKind, word) {
    const g = L.num(set(key)); if (!g) return `<p>Set the number you are believing for.</p>${add(formKind, "Set the target")}`;
    const t = L.target(g, got, today());
    return `<p class="big">${ghs(got, cur)}</p><p>${word} ${ghs(g, cur)}</p>${bar(t.part, t.should / g)}<p>${!t.left ? "You reached it. God did it!" : t.ahead ? "You are where the year is, or ahead. " + ghs(t.need, cur) + " a month finishes it." : ghs(t.need, cur) + " a month from here gets you there."}</p>`;
  }

  // ------------------------------------------------------- what connects them
  const taken = () => rows("People", "meet").map((m) => m.date);
  const work = () => L.planWork(rows("Lcl", "work").filter((w) => !w.did), Store.days, today(), taken());
  const care = (kind) => rows("Care", kind).sort(byDate("date", true))[0];
  const CARE = { hair: "Hair", lashes: "Lashes", nails: "Nails", pedicure: "Pedicure" };
  const cares = () => Object.keys(CARE).map(care).filter(Boolean); // the newest of each
  const booked = (not) => cares().filter((c) => c.kind !== not && c.planned >= today()).map((c) => c.planned);
  const nextTimes = () => { const seen = {}; return rows("Moments", "moment").filter((m) => m.next).sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.id.localeCompare(a.id)).filter((m) => { const k = m.situation.toLowerCase(); return seen[k] ? false : (seen[k] = true); }); };
  const occasions = () => rows("People", "person").map((p) => ({ name: p.name, date: L.nextYearly(p.birthday, today()), what: "birthday" })).filter((o) => o.date)
    .concat(rows("Gifts", "gift").filter((g) => g.date >= today() && g.stage !== "Given" && !(g.occasion === "Birthday" && rows("People", "person").some((p) => p.name === g.name && p.birthday))).map((g) => ({ name: g.name, date: g.date, what: (g.occasion || "gift").toLowerCase() }))).sort(byDate("date"));
  const giftFor = (name) => rows("Gifts", "gift").filter((g) => g.name === name && g.stage !== "Given");
  const sleepOf = (d) => { const own = L.num(body(d).hours); return own || L.slept(Plan.min(body(Days.add(d, -1)).bed), Plan.min((Store.t.Taps[d] || {}).awake)); };
  function hairNow() {
    const h = care("hair"); if (!h || !h.date || !L.num(h.keep)) return null;
    return Object.assign({ h }, L.hairDay(h.date, L.num(h.keep), Store.days, booked("hair"), today()));
  }
  const todaysConfession = () => { const all = rows("Confessions", "confession").sort((a, b) => a.id < b.id ? -1 : 1), p = all.filter((c) => pushes().includes(c.area)); return L.turn(p.length && L.gap("2027-01-01", today()) % 2 === 0 ? p : all, today()); };
  const todaysProphecy = () => L.turn(rows("Prophecies", "prophecy").sort((a, b) => a.id < b.id ? -1 : 1), today());

  // Everything with this date on it, for the Month screen.
  function on(d) {
    const o = [], a = (area, text) => o.push({ area, text });
    rows("People", "meet").filter((m) => m.date === d).forEach((m) => a("people", [m.what, m.name && "with " + m.name].filter(Boolean).join(" ")));
    rows("People", "person").filter((p) => p.birthday && p.birthday.slice(5) === d.slice(5)).forEach((p) => a("people", p.name + "'s birthday"));
    cares().filter((c) => c.planned === d).forEach((c) => a("home", CARE[c.kind]));
    rows("Medicine").filter((m) => m.kind === "exam" && m.date === d).forEach((m) => a("medicine", m.name));
    rows("Medicine", "rotation").filter((m) => m.date === d).forEach((m) => a("medicine", m.name + " starts"));
    rows("Lcl", "work").filter((w) => w.due === d && !w.did).forEach((w) => a("lcl", w.title + ", deadline"));
    rows("Lcl", "client").filter((w) => w.date === d && w.next && w.stage !== "Delivered").forEach((w) => a("lcl", w.name + ": " + w.next));
    rows("Asera", "launch").filter((l) => l.date === d).forEach((l) => a("asera", l.name + " launches"));
    return o;
  }

  /* What today asks for, from every area. must marks what cannot wait, which is all
     she sees on Cover, Night shift and After night days. */
  function asks() {
    const o = [], t = today(), r = day(), hard = !L.openType(r), a = (area, text, sub, right, must) => o.push({ area, text, sub, right: right || "", must: !!must });
    const working = ["free", "cover", "unknown"].includes(r.type) && ![0, 6].includes(Days.weekday(t));
    on(t).filter((x) => x.area !== "medicine" && !/deadline|: /.test(x.text)).forEach((x) => a(x.area, x.text, "Today", "", true));
    const room = rows("Medicine", "room").filter((m) => m.date === t).pop();
    if (room && !room.spoke) a("medicine", room.say, room.what, act("spoke", "I did it", { id: room.id, v: "yes" }) + act("spoke", "Not this time", { id: room.id, v: "no" }, "small quiet"), true);
    else if (!room && working && [1, 4].includes(Days.weekday(t)) && now() < 840) a("medicine", "Ward round day", "Choose the one thing you will say", act("add", "Choose", { k: "room" }), true);
    rows("Medicine", "exam").filter((e) => e.date >= t && L.gap(t, e.date) <= 21).sort(byDate("date")).slice(0, 2).forEach((e) => a("medicine", e.name, inDays(e.date), "", L.gap(t, e.date) < 4));
    rows("Lcl", "client").filter((c) => c.date && c.date <= t && c.next && c.stage !== "Delivered").forEach((c) => a("lcl", c.next, c.name + ", due " + inDays(c.date), act("clientdone", "Done", { id: c.id }), true));
    work().filter((w) => w.breaks || w.late || w.date === t).forEach((w) => a("lcl", w.title, w.late ? "No free evening before the deadline, " + short(w.due) : w.breaks ? "Supplier reply, on a break" : w.part + ", " + w.min + " min tonight", w.breaks ? act("workdone", "Done", { id: w.id }) : "", w.late));
    rows("Asera", "launch").filter((l) => l.date >= t && L.gap(t, l.date) <= 21).forEach((l) => { const s = steps(l).find((x) => !x.done); a("asera", s ? s.text : l.name + " is ready", l.name + " launches " + inDays(l.date)); });
    rows("Asera", "buyer").filter((c) => c.date && c.date <= t && c.next).forEach((c) => a("asera", c.next, c.name));
    const sd = L.num(set("salary_day"));
    if (sd && +t.slice(8) >= sd && !inMonth(rows("Money", "save")).length) { const g = L.num(set("goal_save")), n = g ? L.target(g, L.total(year(rows("Money", "save"))), t).need : 0; a("money", "Savings first" + (n ? ", " + ghs(n) : ""), "Salary has landed", act("add", "I moved it", { k: "save", v: JSON.stringify(n ? { amount: String(n) } : {}) }), true); }
    rows("People", "person").map((p) => ({ p, n: L.overdue(p, t) })).filter((x) => x.n >= 0).sort((x, y) => y.n - x.n).slice(0, 2).forEach(({ p }) => a("people", "Speak to " + p.name, p.last ? "Last time was " + inDays(p.last) : p.note, act("spoketo", "We spoke", { id: p.id })));
    occasions().filter((x) => x.date > t && L.gap(t, x.date) <= 21).slice(0, 2).forEach((x) => { const g = giftFor(x.name)[0]; if (!g || g.stage === "Idea") a("gifts", x.name + ", " + x.what + " " + inDays(x.date), g ? "Your idea: " + g.what : "No gift idea yet", g ? "" : act("add", "Add one", { k: "gift", v: JSON.stringify({ name: x.name, occasion: x.what === "birthday" ? "Birthday" : "", date: x.date }) }), L.gap(t, x.date) < 3); });
    const h = hairNow();
    if (h && !h.h.planned && h.date && L.gap(t, h.end) <= 5) a("home", "Hair comes down by " + short(h.end), "Best day: " + app.full(h.date), act("book", "Book it", { k: "hair", d: h.date }));
    cares().filter((c) => c.planned > t && !L.openType(day(c.planned))).forEach((c) => { const d = c.kind === "hair" && h ? h.date : L.careDay(Store.days, t, booked(c.kind)); a("home", CARE[c.kind] + " on " + short(c.planned) + " no longer fits", d ? app.full(d) + " works" : "", d ? act("book", "Move it", { k: c.kind, d }) : "", true); });
    const la = care("lashes"); if (la && !la.off && la.date && L.gap(la.date, t) >= 21) a("home", "Are your lashes still on?", "Done " + inDays(la.date), act("off", "They're off", {}));
    const na = care("nails"); if (na && na.date && L.gap(na.date, t) >= 14 && !(na.planned >= t)) { const d = L.careDay(Store.days, t, booked("nails")); if (d) a("home", "Trim your nails", "A good day: " + app.full(d), act("book", "Book it", { k: "nails", d })); }
    const p = pushes();
    return o.filter((x) => !hard || x.must).map((x, i) => [x, i]).sort(([x, i], [y, j]) => y.must - x.must || p.includes(y.area) - p.includes(x.area) || i - j).map(([x]) => x);
  }
  const askRow = (x) => `<li class="ask ${hue(x.area)}"><button class="open" data-l="go" data-a="${x.area}"><b>${esc(x.text)}</b><small>${esc(x.sub || AREA[x.area][0])}</small></button>${x.right}</li>`;

  // ----------------------------------------------------------- Today's parts
  const MOODS = ["Heavy", "Low", "Okay", "Good", "Light"], WHY = ["Work", "Business", "Money", "Family", "Babe", "Body", "God", "Rest"];
  const ABOUT = ["What is heavy?", "What is pulling you down?", "What is it about?", "What made it good?", "What made it light?"];
  const slot = () => "m" + today() + (now() < 720 ? "a" : now() < 1020 ? "b" : "c");
  function moodCard() {
    const m = Store.t.Moments[slot()] || {};
    return `<div class="chips tight moods">${MOODS.map((x) => act("mood", x, { v: x }, "chip pick" + (m.mood === x ? " on" : ""))).join("")}</div>${m.mood ? `<label for="mood_note">${ABOUT[MOODS.indexOf(m.mood)]}</label><div class="chips tight">${WHY.map((x) => act("why", x, { v: x }, "chip pick" + ((m.why || "").split(", ").includes(x) ? " on" : ""))).join("")}</div><input class="text" id="mood_note" maxlength="300" autocomplete="off" placeholder="A few words, or leave it" value="${esc(m.note)}">` : ""}`;
  }
  const TICKS = [["vit", "Vitamins"], ["am", "Breakfast"], ["noon", "Lunch"], ["pm", "Supper"], ["moved", "Exercise"], ["water", "Water"]];
  const ticks = () => `<div class="chips tight">${TICKS.map(([k, n]) => act("tick", n, { k }, "chip pick" + (body()[k] ? " on" : ""))).join("")}</div>`;
  function spirit() {
    const p = todaysProphecy(), c = todaysConfession(); if (!p && !c) return "";
    const s = p && scripture(p), w = p ? said(s) : "", cut = p && tooLong(s, p.id);
    return (p ? card("A word over you", `<p class="read">${cut ? esc(w.slice(0, 700).replace(/\W+\w*$/, "") + "…") : s.words ? esc(w) : numbered(s)}</p>${s.words && s.verses && !cut ? verseText(s, "scripture") : ""}<p>${esc([p.by, s.credit].filter(Boolean).join(". "))}</p>${cut ? act("full", "Read it all", { id: p.id }, "link") : wording(p, s) + act("go", "Open prophecies", { a: "words" }, "link")}`, hue("words") + " tint") : "")
      + (c ? card("Say it aloud", `<p class="read">${esc(c.words)}</p>${c.last === today() ? "<p>Spoken today.</p>" : act("spoken", "I said it", { id: c.id }, "btn")}`, hue("confess") + " tint") : "");
  }
  const TABLES = Object.fromEntries(Object.entries(TABLE_AREA).map(([t, a]) => [a, t]));
  const count = (a) => TABLES[a] ? rows(TABLES[a]).length : 0;

  // ---------------------------------------------------------------- Evening
  const aseraAsk = () => !rows("Asera", "ask").some((x) => x.date >= L.monday(today()));
  const chores = () => L.chores(Store.t.Care, today());
  const stock = () => L.stock(Store.t.Care), LEVEL = { full: "Full", low: "Low", out: "Finished" };
  const setStock = (id, v) => { const x = stock().find((i) => i.id === id); if (x) put("Care", id, Object.assign({ kind: "stock", name: x.name, group: x.group }, v)); };
  // On Today and Morning, because that is where she notices.
  const running = () => { const n = stock().filter((x) => x.level !== "full").length; return `<button class="btn soft" data-l="go" data-a="stock">Running low on something?${n ? " " + n + " on your list" : ""}</button>`; };
  const choreNames = (l) => l[0].place + ": " + l.map((c) => c.name[0].toLowerCase() + c.name.slice(1)).join(", ");
  const since = (c) => c.days === null ? "Not tapped yet" : c.days === 0 ? "Done today" : c.days === 1 ? "Done yesterday" : "It has been " + c.days + " days";
  const often = (n) => n === 1 ? "Every day" : n === 7 ? "Every week" : n === 14 ? "Every 2 weeks" : n === 30 ? "Every month" : "Every " + n + " days";
  const clean = (id) => { const c = chores().find((x) => x.id === id); if (c && c.date !== today()) put("Care", id, { kind: "chore", date: today(), before: c.date }); };
  function plan() {
    const r = day(), e = Store.t.Evenings[today()] || {}, taps = Store.t.Taps[today()] || {}, weekend = [0, 6].includes(Days.weekday(today())), closed = Plan.min(taps.closed);
    const start = Plan.min(e.from) !== null ? Plan.min(e.from) : closed !== null && !weekend ? closed : 1020, later = Plan.min(e.from) !== null, done = (k) => !!e[k];
    const items = [], put_ = (key, name, min, h, x) => items.push(Object.assign({ key, name, min, hue: h }, x));
    if (!later || !done("rest")) put_("rest", L.restful(r) ? "Eat and rest" : "Get home, eat and rest", 90, "orange");
    rows("People", "meet").filter((m) => m.date === today()).forEach((m) => put_("meet", [m.what || "Time together", m.name && "with " + m.name].filter(Boolean).join(" "), 120, "rose"));
    cares().filter((c) => c.planned === today()).forEach((c) => put_("care", CARE[c.kind], c.kind === "nails" ? 30 : 60, "olive"));
    if (!body().moved || done("walk")) put_("walk", "A slow walk", 20, "berry", { sub: "Twenty minutes, no phone calls" });
    const due = rows("People", "person").filter((x) => L.overdue(x, today()) >= 0).sort((x, y) => L.overdue(y, today()) - L.overdue(x, today()))[0], call = done("call") ? { name: e.called } : due;
    if (call) put_("call", "Call " + call.name, 20, "rose", { id: call.id, sub: call.last ? "Last time was " + inDays(call.last) : "" });
    // A kept night has no work in it.
    if (e.keep !== "yes") {
      work().filter((w) => w.date === today() && !w.breaks).forEach((w) => put_("lcl", w.part + ": " + w.title, w.min, "teal", { id: w.id }));
      const c = L.begin(chores());
      if (done("corner") || c.length) put_("corner", done("corner") ? e.cleaned || "One corner" : choreNames(c), 20, "green", { id: done("corner") ? "" : c.map((x) => x.id).join(" ") });
    }
    return Object.assign(L.evening(start, items.filter((i) => !(later && done(i.key)))), { start, e, r });
  }
  const LABEL = { yours: ["Yours", "plum"], close: ["Skin, plates, bed. Lights low", "gold"] };
  const KIND = {
    cover: [["orange", "Eat"], ["olive", "Wash and do skin"], ["green", "Plates out and bed clear"], ["violet", "Sleep"]],
    after: [["olive", "Wash"], ["orange", "Eat"], ["violet", "Sleep"]], night: [["olive", "Bath"], ["orange", "Eat"], ["teal", "Pack your bag"]]
  };
  // The short version of tonight, for Today.
  function tonight() {
    const r = day(); if (KIND[r.type]) return { sub: r.type === "night" ? "Before you go" : "Only this", rows: KIND[r.type].map(([h, n]) => ["", n, "", h]) };
    const p = plan(), sub = (i) => i.key === "rest" ? "Nobody gets you before " + Plan.clock(i.start + i.min) : i.key === "yours" ? "Whatever you like" : i.key === "close" ? "Whatever is left can wait" : i.sub || i.min + " min";
    return { sub: p.e.keep === "yes" ? "Kept for you" : "All yours", rows: p.list.map((i) => [Plan.clock(i.start), LABEL[i.key] ? LABEL[i.key][0] : i.name, p.e[i.key] && i.key !== "lcl" ? "Done" : sub(i), LABEL[i.key] ? LABEL[i.key][1] : i.hue]) };
  }
  const only = (l) => `<ul class="items">${l.map(([h, n]) => `<li class="item h-${h}"><span>${n}</span></li>`).join("")}</ul>`;
  const bed = () => body(now() < 720 ? Days.add(today(), -1) : today()).bed;
  const night = () => card("", bed() ? `<p>Good night. You are off the clock since ${Plan.clock(Plan.min(bed()), true)}.</p>${act("unbed", "Still up", {}, "btn soft")}` : `<h2>Going to sleep?</h2><p>One tap now and your sleep is counted when you wake.</p>${act("bed", "Good night", {}, "btn")}`, hue("body"));
  function evening() {
    const r = day(), head = (h, p) => `<header><div><h1>${h}</h1><p>${p}</p></div></header>`, t = now();
    if (r.type === "night") return head("Night shift", "No evening plan tonight") + `<div class="cols even"><section class="side">${card("Before you go", only(KIND.night))}</section><section class="side">${card("How are you, really?", moodCard(), hue("mind"))}</section></div>`;
    if (r.type === "after" || r.type === "cover") return head(r.type === "cover" ? "Tonight is for recovery" : "Sleep comes first", "Nothing else is asked of you") + `<div class="cols even"><section class="side">${only(KIND[r.type])}</section><section class="side">${card("How are you, really?", moodCard(), hue("mind"))}${night()}</section></div>`;
    const p = plan(), started = Plan.min((Store.t.Taps[today()] || {}).closed) !== null || Plan.min(p.e.from) !== null;
    const items = p.list.map((i) => Object.assign({}, i, LABEL[i.key] ? { name: LABEL[i.key][0], hue: LABEL[i.key][1] } : {})), cur = items.find((i) => !p.e[i.key] && t >= i.start && t < i.start + i.min);
    const row = (i) => `<li class="item h-${i.hue}${p.e[i.key] && i.key !== "lcl" ? " done" : ""}"><time>${Plan.clock(i.start)}</time><span>${esc(i.name)}<small>${i.min} min</small></span>${p.e[i.key] && i.key !== "lcl" ? "<small>Done</small>" : i.key === "yours" ? "" : act(i.key === "lcl" ? "workdone" : "evdone", "Done", { k: i.key, id: i.id || "" })}</li>`;
    return head(started ? "Your evening" : "Your evening, if you close at " + Plan.clock(p.start), L.restful(p.r) ? "The day is free, so this is only a shape" : "Rest first. It ends at 9:30") +
      `<div class="cols even"><section class="main">${cur ? Daily.ring(cur.hue, esc(cur.name), "", "until " + Plan.clock(cur.start + cur.min), cur.start, cur.start + cur.min) : ""}<ul class="items">${items.map(row).join("")}</ul>
      ${p.moved.length ? `<p class="mid">${p.moved.map((m) => esc(m.name) + (m.key === "lcl" ? " moves to your next free evening." : " can rest tonight.")).join(" ")}</p>` : ""}${act("replan", "Tonight changed, plan from now", {}, "btn soft")}</section>
      <section class="side">${card("How are you, really?", moodCard(), hue("mind"))}${card("Looking after you", ticks(), hue("body"))}${night()}</section></div>`;
  }

  // ------------------------------------------------------------------- pages
  const steps = (l) => (l.steps || "").split("\n").filter((x) => x.trim()).map((x) => ({ done: /^✓ /.test(x), text: x.replace(/^✓ /, "") }));
  const strip = (cells) => `<div class="strip">${cells.join("")}</div>`, last = (n) => Days.range(Days.add(today(), 1 - n), today());
  const money2 = (l) => { const i = L.total(l.filter((x) => x.way !== "cost")), c = L.total(l.filter((x) => x.way === "cost")); return [i, c]; };
  const business = (t, kind, key, gf, word) => {
    const all = year(rows(t, kind)), [i, c] = money2(all), [mi, mc] = money2(inMonth(all));
    return card("The year", goal(key, i, "GHS", gf, word) + `<p>Kept after costs: ${ghs(i - c)} this year, ${ghs(mi - mc)} this month.</p><div class="two">${add(kind, "Money in", { way: "in" })}${add(kind, "Money out", { way: "cost" })}</div>${L.num(set(key)) ? act("add", "Change the target", { k: gf }, "link") : ""}`, "wide") ;
  };
  const moneyRows = (l, sign) => list(l.sort(byDate("date", true)).slice(0, 6).map((m) => line(m, (sign ? sign(m) : "") + ghs(L.num(m.amount), m.kind === "give" ? "USD" : "GHS"), [m.name, short(m.date)].filter(Boolean).join(", "))));
  const PAGE = {
    words() {
      const all = rows("Prophecies", "prophecy").sort(byDate("date", true)), seen = rows("Prophecies", "seen").sort(byDate("date", true));
      return add("prophecy", "Add a prophecy") + (all.length ? "" : card("Write them down, hold on to them", "<p>Who said it, when, and what it speaks to. One comes back to you each day, and you keep a record of what you see happening.</p>")) +
        all.map((p) => { const s = scripture(p); return card("", `${s.words ? `<p class="read">${esc(s.words)}</p>` : ""}${verseText(s, s.words ? "scripture" : "read")}${s.credit ? `<p class="credit">${esc(s.credit)}</p>` : ""}${wording(p, s)}<p>${esc([p.by, short(p.date) + (p.date ? " " + p.date.slice(0, 4) : ""), p.area && AREA[p.area] && AREA[p.area][0]].filter((x) => x && x.trim()).join(". "))}</p>${list(seen.filter((s) => s.of === p.id).map((s) => line(s, s.note, short(s.date))))}<div class="two">${add("seen", "I see it happening", { of: p.id })}${act("edit", "Change", { k: "prophecy", id: p.id }, "btn soft")}</div>`, "tint"); }).join("");
    },
    confess() {
      const all = rows("Confessions", "confession"), t = todaysConfession();
      const one = (c) => card(c.area && AREA[c.area] ? AREA[c.area][0] : "", `<p class="read">${esc(c.words)}</p><div class="two">${c.last === today() ? "<p>Spoken today.</p>" : act("spoken", "I said it", { id: c.id }, "btn")}${act("edit", "Change", { k: "confession", id: c.id }, "btn soft")}</div>`, "tint");
      return add("confession", "Add a confession") + (all.length ? "" : card("What you say over your life", "<p>Add them one at a time. Each day one is ready to say after the Word, and the areas you are pushing come up more often.</p>")) + (t ? one(t) : "") + all.filter((c) => !t || c.id !== t.id).map(one).join("");
    },
    body() {
      const ds = last(14), s = ds.map(sleepOf), on_ = [], off_ = []; ds.forEach((d, i) => { if (s[i]) (L.openType(day(d)) ? off_ : on_).push(s[i]); });
      const sl = sleepOf(today()), v = set("vitamins");
      return card("Today", `${ticks()}${v ? `<p>${esc(v)}</p>` : ""}<p>${sl ? "You slept " + sl + " hours." : "Tap Good night in the evening and I'm awake in the morning, and your sleep is counted."}</p><div class="two">${act("sleepform", "Set my sleep", {}, "btn soft")}${add("vitamins", "My vitamins")}</div>`) +
        card("Sleep, two weeks", strip(ds.map((d, i) => `<span class="t-${day(d).type}" title="${app.full(d)}"><i style="height:${s[i] ? Math.min(100, s[i] * 10) : 0}%"></i><small>${+d.slice(8)}</small></span>`)) + `<p>${s.some(Boolean) ? [on_.length ? "On duty days: " + L.average(on_) + " hours" : "", off_.length ? "Other days: " + L.average(off_) + " hours" : ""].filter(Boolean).join(". ") + "." : "The bars fill in as you go."}</p>`) +
        card("Two weeks of care", `<ul class="rows">${TICKS.map(([k, n]) => { const c = ds.filter((d) => body(d)[k]).length; return `<li class="row"><span>${n}</span>${bar(c / 14)}<small>${many(c, "day")}</small></li>`; }).join("")}</ul>`);
    },
    mind() {
      const ms = rows("Moments", "mood"), of = moodOf, ds = last(14), heavy = isHeavy(), nt = nextTimes(), all = rows("Moments", "moment").sort(byDate("date", true)), why = {};
      ds.forEach((d) => { const m = of(d); if (m && ["Heavy", "Low"].includes(m.mood)) (m.why || "").split(", ").filter(Boolean).forEach((w) => { why[w] = (why[w] || 0) + 1; }); });
      const top = Object.keys(why).sort((a, b) => why[b] - why[a])[0];
      return card("Right now", moodCard()) + (heavy ? card("It has been heavy", `<p>Three times in a row now. You do not have to carry it alone. Who can sit with you today?</p>${act("go", "See my people", { a: "people" }, "btn")}`) : "") +
        add("moment", "Something happened") + (nt.length ? card("Next time I will", list(nt.map((m) => line(m, m.next, m.situation))), "tint") : card("Next time", "<p>When something shakes you, write what happened, how you reacted and what you will do next time. If it comes again, your own words will be waiting.</p>")) +
        (ms.some((m) => m.note) ? card("In your words", `<ul class="rows">${ms.filter((m) => m.note).sort((a, b) => a.id < b.id ? 1 : -1).slice(0, 8).map((m) => `<li class="row"><span><b>${esc(m.note)}</b><small>${m.mood}, ${short(m.date)}</small></span></li>`).join("")}</ul>`) : "") +
        card("Two weeks", strip(ds.map((d) => { const m = of(d), n = m ? MOODS.indexOf(m.mood) + 1 : 0; return `<span title="${app.full(d)}${m ? ", " + m.mood : ""}"><i style="height:${n * 20}%"></i><small>${+d.slice(8)}</small></span>`; })) + `<p>${top && why[top] > 1 ? top + " comes up most on the harder days." : "Taller is lighter."}</p>`) +
        card("Things I want to learn", list(rows("Moments", "learn").filter((l) => !l.did).map((l) => line(l, l.name, l.note)), "Save them here. They are offered to you in the calm hours on Cover.") + add("learn", "Add something to learn")) +
        (all.length ? card("What happened", list(all.slice(0, 20).map((m) => line(m, m.situation, [short(m.date), m.reacted].filter(Boolean).join(". "))))) : "");
    },
    medicine() {
      const t = today(), rot = rows("Medicine", "rotation").sort(byDate("date")), cur = rot.filter((r) => r.date && r.date <= t && (!r.end || r.end >= t)).pop(), sk = rows("Medicine", "skill"), rooms = rows("Medicine", "room").sort(byDate("date", true)), did = rooms.filter((r) => r.spoke === "yes").length;
      const ex = rows("Medicine", "exam").sort(byDate("date"));
      return card(cur ? cur.name : "Rotations", `${cur ? `<p>${cur.end ? "Ends " + inDays(cur.end) + ", " + short(cur.end) : ""}</p>${cur.aim ? `<p class="say">${esc(cur.aim)}</p>` : ""}` : "<p>Where you are now, where you go next, and what you want from each.</p>"}${list(rot.map((r) => line(r, r.name, [short(r.date), short(r.end)].filter(Boolean).join(" to "))))}${add("rotation", "Add a rotation")}`) +
        card("Walk in ready", `<p>${did ? "You have spoken up " + many(did, "time") + "." : "Before a round or a presentation, choose the one thing you will say or do."}</p>${list(rooms.slice(0, 5).map((r) => line(r, r.say, [r.what, short(r.date), r.spoke === "yes" ? "Done" : ""].filter(Boolean).join(", "))))}${add("room", "Choose my one thing")}`) +
        card("Skills", `${sk.length ? `<p>${sk.filter((s) => s.stage === "Signed off").length} of ${sk.length} signed off</p>` : ""}${list(["Practising", "To learn", "Signed off"].flatMap((g) => sk.filter((s) => s.stage === g)).map((s) => line(s, s.name, s.stage)), "What you want to be able to do, and what still needs a signature.")}${add("skill", "Add a skill")}`) +
        card("Exams and dates", list(ex.map((e) => line(e, e.name, e.date ? app.full(e.date) + ", " + inDays(e.date) : e.note))) + add("exam", "Add a date")) +
        card("After house job", `<p class="${set("med_next") ? "read" : ""}">${esc(set("med_next") || "What do you want next, and what does it need from you now?")}</p>${add("nextstep", "Write it")}`);
    },
    lcl() {
      const cl = rows("Lcl", "client"), pl = work(), ST = ["Ordered", "Quoted", "Talking", "Quiet", "Delivered"], open = cl.filter((c) => ["Talking", "Quoted"].includes(c.stage)), worth = open.reduce((a, c) => a + L.num(c.worth), 0);
      return business("Lcl", "take", "goal_lcl", "goalsLcl", "came in, towards") +
        card("Clients", `${worth ? `<p>${ghs(worth)} could still come from ${many(open.length, "client")} you are talking to.</p>` : ""}${list(ST.flatMap((s) => cl.filter((c) => c.stage === s)).map((c) => line(c, c.name, [c.stage, c.next, c.date && inDays(c.date)].filter(Boolean).join(". "))), "Everyone you are talking to, and the next step for each.")}${add("client", "Add a client")}`) +
        card("Work waiting", `${list(rows("Lcl", "work").filter((w) => !w.did).map((w) => { const p = pl.filter((x) => x.id === w.id); return line(w, w.title, (L.WORK[w.type] || L.WORK.other).name + ". " + p.map((x) => x.breaks ? "On a break" : x.part + " " + short(x.date)).join(", ") + (p.some((x) => x.late) ? ". No free evening before " + short(w.due) : ""), act("workdone", "Done", { id: w.id })); }), "Quotes, replies and meetings. Each one finds its own free evening.")}${add("work", "Add work")}`) +
        card("Team", list(rows("Lcl", "team").map((p) => line(p, p.name, [p.next, p.note].filter(Boolean).join(". "))), "Who is on what, and what they need from you.") + add("team", "Add someone")) +
        card("Investments", list(rows("Lcl", "invest").map((i) => line(i, i.name, L.num(i.cost) ? ghs(L.num(i.saved)) + " of " + ghs(L.num(i.cost)) : i.why)), "Machines, moulds, space. What the business needs next.") + add("invest", "Add one")) + card("Latest money", moneyRows(rows("Lcl", "take"), (m) => m.way === "cost" ? "Out " : "In ") || "<p>Nothing yet.</p>");
    },
    asera() {
      const la = rows("Asera", "launch").sort(byDate("date")), id = rows("Asera", "idea"), as = rows("Asera", "ask").sort(byDate("date", true));
      return la.filter((l) => !l.date || l.date >= Days.add(today(), -7)).map((l) => card(l.name, `<p>${l.date ? app.full(l.date) + ", " + inDays(l.date) : "No date yet"}</p><ul class="rows">${steps(l).map((s, i) => `<li class="row">${act("step", esc(s.text), { id: l.id, i }, "tickline" + (s.done ? " on" : ""))}</li>`).join("")}</ul>${act("edit", "Change", { k: "launch", id: l.id }, "link")}`, "tint")).join("") + business("Asera", "sale", "goal_asera", "goalsAsera", "came in, towards") +
        card("Ideas", list(["Trying", "Caught", "Resting", "Done"].flatMap((s) => id.filter((i) => i.stage === s)).map((i) => line(i, i.name, i.stage)), "Catch it before it goes. It does not have to be good yet.") + `<div class="two">${add("idea", "Catch an idea")}${add("launch", "Plan a launch")}</div>`) +
        card("Clients", list(rows("Asera", "buyer").map((c) => line(c, c.name, [c.stage, c.next, c.date && inDays(c.date)].filter(Boolean).join(". "))), "Who buys, who is curious, who has gone quiet.") + add("buyer", "Add a client")) +
        card("Bold asks", `<p>${aseraAsk() ? "One is open for this week." : "You asked this week."}</p>${list(as.slice(0, 6).map((a) => line(a, a.name, [a.what, a.stage, short(a.date)].filter(Boolean).join(". "))))}${add("ask", "I asked someone")}`) + card("Latest money", moneyRows(rows("Asera", "sale"), (m) => m.way === "cost" ? "Out " : "In ") || "<p>Nothing yet.</p>");
    },
    money() {
      const sv = rows("Money", "save"), gv = year(rows("Money", "give")), gIn = L.total(gv.filter((g) => g.way === "in")), gOut = L.total(gv.filter((g) => g.way !== "in")), came = L.total(inMonth(rows("Money", "salary"))), spent = L.total(inMonth(rows("Money", "spend"))), put_ = L.total(inMonth(sv)), b = L.num(set("budget_month")), left = (b ? b : came - put_) - spent, cat = {};
      inMonth(rows("Money", "spend")).forEach((m) => { const k = /^Gift for/.test(m.name) ? "Gifts" : m.name || "Other"; cat[k] = (cat[k] || 0) + L.num(m.amount); });
      return card("Savings and investment", goal("goal_save", L.total(year(sv)), "GHS", "goalsMoney", "put away, towards") + add("save", "I saved some")) +
        card("This month", `<p class="big">${ghs(b || came ? left : spent)}</p><p>${!b && !came ? "spent so far" : b ? "left of the " + ghs(b) + " you planned to spend" : "left after savings and spending"}</p><p>${ghs(came)} came in. ${ghs(put_)} saved. ${ghs(spent)} spent.</p>${list(Object.keys(cat).sort((x, y) => cat[y] - cat[x]).slice(0, 6).map((k) => `<li class="row"><span>${esc(k)}</span>${bar(cat[k] / spent)}<small>${ghs(cat[k])}</small></li>`))}<div class="two">${add("spend", "I spent")}${add("salary", "Money came in")}</div>`) +
        card("Church giving", goal("goal_give", gOut, "USD", "goalsMoney", "given, towards") + `<p>${ghs(gIn, "USD")} has been provided. ${ghs(Math.max(0, gIn - gOut), "USD")} is waiting to be given.</p><div class="two">${add("give", "Provision came in", { way: "in" })}${add("give", "I gave", { way: "out" })}</div>`) +
        card("Latest", moneyRows(rows("Money"), (m) => ({ salary: "In ", save: "Saved ", spend: "Spent " }[m.kind] || (m.way === "in" ? "Provided " : "Gave "))) || "<p>Nothing yet.</p>") + add("goalsMoney", "Targets, salary day and budget");
    },
    people() {
      const ps = rows("People", "person").map((p) => ({ p, n: L.overdue(p, today()) })).sort((a, b) => b.n - a.n), me = rows("People", "meet").filter((m) => m.date >= today()).sort(byDate("date"));
      return card("Time together", list(me.map((m) => line(m, [m.what, m.name && "with " + m.name].filter(Boolean).join(" ") || "Time together", app.full(m.date) + (L.openType(day(m.date)) ? "" : ". Your roster changed, pick another day"))), "Date nights, girls time out, family. It offers the evenings you are truly free.") + add("meet", "Plan something"), "tint") +
        ps.map(({ p }) => { const bd = L.nextYearly(p.birthday, today()); return card(esc(p.name), `<p>${[p.last ? "Last spoke " + inDays(p.last) : "", bd ? "Birthday " + short(bd) + (L.gap(today(), bd) < 60 ? ", " + inDays(bd) : "") : ""].filter(Boolean).join(". ")}</p>${p.note ? `<p class="read">${esc(p.note)}</p>` : ""}${p.loves ? `<p>Loves ${esc(p.loves)}</p>` : ""}<div class="two">${p.last === today() ? "<p>You spoke today.</p>" : act("spoketo", "We spoke", { id: p.id }, "btn")}${act("edit", "Change", { k: "person", id: p.id }, "btn soft")}</div>`); }).join("") + add("person", ps.length ? "Add someone" : "Add the people you love");
    },
    gifts() {
      const all = rows("Gifts", "gift"), oc = occasions().slice(0, 6), spent = L.total(year(rows("Money", "spend")).filter((m) => /^Gift for/.test(m.name)));
      return add("gift", "Catch a gift idea") + card("Coming up", list(oc.map((o) => { const g = giftFor(o.name); return `<li class="row"><span><b>${esc(o.name)}, ${esc(o.what)}</b><small>${short(o.date)}, ${inDays(o.date)}. ${g.length ? esc(g.map((x) => x.what + (x.stage === "Bought" ? ", bought" : "")).join(". ")) : "No idea yet"}</small></span></li>`; }), "Birthdays you add in People come up here by themselves."), "tint") +
        card("Ideas", list(["Idea", "Bought", "Given"].flatMap((s) => all.filter((g) => g.stage === s)).map((g) => line(g, g.what || "Something for " + g.name, ["For " + g.name, g.occasion, g.stage, L.num(g.amount) ? ghs(L.num(g.amount)) : ""].filter(Boolean).join(", "))), "When someone says they like a thing, save it here.") + (spent ? `<p>${ghs(spent)} on gifts this year. It is already counted in Money.</p>` : ""));
    },
    home() {
      const h = hairNow(), hr = care("hair"), la = care("lashes"), na = care("nails"), pe = care("pedicure"), t = today();
      const plan_ = (c) => c && c.planned >= t ? "Booked for " + app.full(c.planned) : "", days7 = L.freeEvenings(Store.days, t, 10, booked("hair")).filter((d) => Days.weekday(d) !== 0);
      const simple = (k, c, text, extra) => `<li class="row"><span><b>${CARE[k]}</b><small>${[plan_(c), text].filter(Boolean).join(". ")}</small></span>${extra}</li>`;
      return card(hr ? esc(hr.name) : "Hair", hr ? `${h ? (() => { const n = L.gap(t, h.end); return Daily.ring("berry", n < 0 ? "Time to take it down" : "Days left", String(Math.max(0, n)), "ends " + short(h.end)) + (plan_(hr) ? `<p class="say">${plan_(hr)}. Brows at the same visit.</p>` : h.date ? `<p class="say">Best day: ${app.full(h.date)}${h.early ? ". It is earlier than planned because nothing later fits" : ""}</p>${act("book", "Book " + short(h.date), { k: "hair", d: h.date }, "btn")}` : "<p>No free day fits yet.</p>"); })() : ""}<p>Another day</p><div class="chips tight">${days7.slice(0, 6).map((d) => act("book", short(d), { k: "hair", d }, "chip pick" + (hr.planned === d ? " on" : ""))).join("")}</div>${hr.note ? `<p class="read">${esc(hr.note)}</p>` : ""}<div class="two">${add("hair", "New style done")}${act("edit", "Change", { k: "hair", id: hr.id }, "btn soft")}</div>` : `<p>The style, the day it was done and how long you will keep it. Your best day for the next one works itself out.</p>${add("hair", "Add my hair")}`) +
        card("Lashes, nails and feet", `<ul class="rows">${simple("lashes", la, la ? la.off ? "Off since " + short(la.off) : "Done " + inDays(la.date) : "", la && !la.off ? act("off", "They're off", {}) : act("caredone", "Done today", { k: "lashes" }))}${simple("nails", na, na && na.date ? "Trimmed " + inDays(na.date) : "", act("caredone", "Done today", { k: "nails" }))}${simple("pedicure", pe, pe && pe.date ? "Done " + inDays(pe.date) : "", pe && pe.planned >= t ? act("caredone", "Done today", { k: "pedicure" }) : act("find", "Find a day", { k: "pedicure" }))}</ul>`);
    },
    stock() {
      const all = stock(), s = L.shopping(all, today()), n = s.buy.length + s.later.length, price = (x) => x.cost ? ghs(x.cost) : "", sub = (x) => [LEVEL[x.level], x.group, price(x)].filter(Boolean).join(". ");
      const row = (x, right) => `<li class="row"><button class="open" data-l="edit" data-k="stock" data-id="${x.id}"><b>${esc(x.name)}</b><small>${esc(sub(x))}</small></button>${right}</li>`;
      if (shop) return card(s.buy.length ? "Buying today" : n ? "Nothing chosen for today" : "You have everything", (s.buy.length ? (s.total ? `<p class="big">About ${ghs(s.total)}</p>${s.unpriced ? `<p>${many(s.unpriced, "thing")} ${s.unpriced === 1 ? "has" : "have"} no price yet.</p>` : ""}` : "") + `<ul class="rows">${s.buy.map((x) => row(x, act("later", "Not today", { id: x.id }, "small quiet") + act("bought", "Got it", { id: x.id }))).join("")}</ul>` : "<p>The house is stocked.</p>"), "tint") +
        (s.later.length ? card("Not today", `<ul class="rows">${s.later.map((x) => row(x, act("sooner", "Buy it", { id: x.id }))).join("")}</ul>`) : "") +
        (s.got.length ? card("In your bag", `${s.spent ? `<p>About ${ghs(s.spent)}</p>` : ""}<ul class="rows">${s.got.map((x) => `<li class="row"><span><b>${esc(x.name)}</b><small>${price(x)}</small></span>${act("unbought", "Put back", { id: x.id }, "small quiet")}</li>`).join("")}</ul>`) : "") + act("shop", "Finished shopping", {}, "btn");
      return card(n ? "To restock" : "Nothing to restock", (n ? `<ul class="rows">${s.buy.concat(s.later).map((x) => row(x, "")).join("")}</ul>` + act("shop", "Go shopping", {}, "btn") : "<p>When you see something finishing, tap it here. It waits until you have money to shop.</p>"), "tint") +
        add("stock", "Type something else") + "<p>Tap once for Low, twice for Finished, and again for Full.</p>" +
        [...new Set(all.map((x) => x.group))].map((g) => card(esc(g), `<div class="chips tight shelf">${all.filter((x) => x.group === g).map((x) => `<button class="chip pick lv-${x.level}" data-l="level" data-id="${x.id}">${esc(x.name)}${x.level === "full" ? "" : `<small>${LEVEL[x.level]}</small>`}</button>`).join("")}</div>`)).join("") +
        act("names", names ? "Close the full list" : "Change names, groups and prices", {}, "btn soft") + (names ? card("Everything you keep", `<ul class="rows">${all.map((x) => row(x, "")).join("")}</ul>`) : "");
    },
    house() {
      const all = chores(), first = L.begin(all), places = [...new Set(all.map((c) => c.place))];
      const btn = (c) => c.days === 0 ? act("unclean", "Undo", { id: c.id }, "small quiet") : act("clean", "Done", { id: c.id });
      const row = (c, where) => `<li class="row chore"><button class="open" data-l="edit" data-k="chore" data-id="${c.id}"><b>${esc(c.name)}</b><small>${where ? esc(c.place) + ". " : ""}${since(c)}. ${c.ready ? "<strong>Ready again</strong>" : often(c.every)}</small><span class="bar"><i style="width:${Math.round(c.fresh * 100)}%"></i></span></button>${btn(c)}</li>`;
      return card(first.length ? "Start here" : "Everything is fresh", first.length ? `<ul class="rows">${first.map((c) => row(c, true)).join("")}</ul>` : "<p>Nothing needs you. Enjoy your space.</p>", "tint") +
        places.map((p) => { const l = all.filter((c) => c.place === p), d = l.map((c) => c.date).sort().pop(); return card(esc(p), `<p>${d ? "Last looked after " + inDays(d) : "Tap each one when you do it"}</p><ul class="rows">${l.map((c) => row(c)).join("")}</ul>`); }).join("") +
        add("chore", "Add something to clean") + "<p>The bar is full when it is fresh and runs down as the days pass. Tap a name to change it, move it or take it off.</p>";
    }
  };

  const moodOf = (d) => rows("Moments", "mood").filter((m) => m.date === d).sort((a, b) => a.id < b.id ? 1 : -1)[0];
  const isHeavy = () => { const l = Days.range(Days.add(today(), -13), today()).reverse().map(moodOf).filter(Boolean).slice(0, 3); return l.length === 3 && l.every((m) => m.mood === "Heavy"); };
  const nameOf = () => { const n = set("name"); return n === "none" ? "" : n; };

  // ------------------------------------------------------------- Life, overall
  const WELL = [["well", "Going well"], ["steady", "Steady"], ["needs", "Needs me"]];
  function glance(a) {
    const t = today(), n = count(a);
    switch (a) {
      case "words": return n ? many(rows("Prophecies", "prophecy").length, "word") + " held" + (rows("Prophecies", "seen").length ? ", " + rows("Prophecies", "seen").length + " seen" : "") : "Write the first one";
      case "confess": { const c = todaysConfession(); return !c ? "Add what you say over your life" : c.last === t ? "Spoken today" : "One is ready to say"; }
      case "body": { const s = sleepOf(t), c = TICKS.filter(([k]) => body()[k]).length; return (s ? "Slept " + s + " hours. " : "") + c + " of " + TICKS.length + " today"; }
      case "mind": { const m = rows("Moments", "mood").sort((x, y) => x.id < y.id ? 1 : -1)[0]; return m ? "Last felt " + m.mood.toLowerCase() : "How are you, really?"; }
      case "medicine": { const r = rows("Medicine", "rotation").filter((x) => x.date <= t && (!x.end || x.end >= t)).pop(); return r ? r.name + (r.end ? ", ends " + inDays(r.end) : "") : "Rotations, skills, your next step"; }
      case "lcl": case "asera": { const g = L.num(set("goal_" + a)), i = money2(year(rows(a === "lcl" ? "Lcl" : "Asera", a === "lcl" ? "take" : "sale")))[0]; return g ? Math.round(i / g * 100) + "% of the year's target" : "Set your target"; }
      case "money": { const g = L.num(set("goal_save")); return g ? Math.round(L.total(year(rows("Money", "save"))) / g * 100) + "% of savings target" : "Set your targets"; }
      case "people": { const l = rows("People", "person").filter((p) => L.overdue(p, t) >= 0); return l.length ? "Time to speak to " + l.slice(0, 2).map((p) => p.name).join(" and ") : n ? "Everyone has heard from you" : "Add the people you love"; }
      case "gifts": { const o = occasions()[0]; return o ? o.name + ", " + inDays(o.date) : n ? many(n, "idea") + " kept" : "Catch a gift idea"; }
      case "home": { const h = hairNow(); return h ? "Hair: " + (L.gap(t, h.end) < 0 ? "time to take it down" : many(L.gap(t, h.end), "day") + " left") : "Hair, nails, lashes, feet"; }
      case "stock": { const l = stock(), o = l.filter((x) => x.level === "out").length, w = l.filter((x) => x.level === "low").length; return [o && o + " finished", w && w + " low"].filter(Boolean).join(", ") || "Toiletries, groceries, water"; }
      case "house": { const l = chores(), r = l.filter((c) => c.ready).length; return r ? many(r, "thing") + " ready again" : l.some((c) => c.date) ? "Fresh so far" : "Sweeping, trash, toilet, fridge"; }
    }
  }
  function life() {
    const w = thisWeek(), p = pushes(), back = (title, sub, l) => `<header class="${at && !week ? hue(at) : ""}"><div><h1>${title}</h1><p>${sub}</p></div><button class="round" data-l="${l}" aria-label="Back to Life">${app.icon("left")}</button></header>`;
    if (week) return back("Your week", "How is each part, honestly? Then push up to three", "up") + `<div class="grid2">${KEYS.map((a) => card(AREA[a][0], `<div class="chips tight">${WELL.map(([k, n]) => act("rate", n, { a, v: k }, "chip pick" + (w[a] === k ? " on" : ""))).join("")}</div>${act("push", p.includes(a) ? "Pushing this" : "Push this", { a }, "btn" + (p.includes(a) ? "" : " soft") + (!p.includes(a) && p.length > 2 ? " off" : ""))}${p.includes(a) ? `<div class="field"><label for="move_${a}">The one move this week</label><input class="text" id="move_${a}" maxlength="200" autocomplete="off" value="${esc(w["move_" + a] || "")}"></div>` : ""}`, hue(a))).join("")}</div>${act("up", "Finished", {}, "btn")}`;
    if (at === "work") {
      const l = asks().filter((x) => WORK.includes(x.area));
      return back("Work", l.length ? many(l.length, "thing") + " waiting" : "Nothing is waiting", "up") + (l.length ? card("Waiting", `<ul class="asks-list">${l.map(askRow).join("")}</ul>`) : "") + `<div class="tiles">${WORK.map((a) => `<button class="tile ${hue(a)}" data-l="go" data-a="${a}"><b>${AREA[a][0]}</b><span>${esc(glance(a))}</span></button>`).join("")}</div>`;
    }
    if (at) {
      const said = undo ? `<p class="said" role="status">Removed. ${act("undo", "Undo", {}, "link")}</p>` : "";
      return back(AREA[at][0], esc(glance(at)), "up") + (form ? `<div class="${hue(at)} single">${drawForm()}</div>` : `${move(at)}${said}<div class="flow ${hue(at)}">${PAGE[at]()}</div>`);
    }
    const open = asks(), need = (a) => open.filter((x) => x.area === a).length, rated = KEYS.filter((a) => w[a]);
    const tile = (a) => `<button class="tile ${hue(a)}" data-l="go" data-a="${a}">${Art.shape(Art.of(a))}<b>${AREA[a][0]}</b><span>${esc(glance(a))}</span>${need(a) ? `<em>${need(a)} today</em>` : w[a] ? `<em class="calm">${WELL.find(([k]) => k === w[a])[1]}</em>` : ""}</button>`;
    return `<header><div><h1>Your life</h1><p>${rated.length ? WELL.map(([k, n]) => [rated.filter((a) => w[a] === k).length, n.toLowerCase()]).filter(([n]) => n).map(([n, t]) => n + " " + t).join(", ") : "Everything you carry, in one place"}</p></div></header>
      ${card(p.length ? "This week you are pushing" : "Choose what to push this week", (p.length ? `<ul class="rows">${p.map((a) => `<li class="row ${hue(a)}"><i class="dot"></i><span><b>${AREA[a][0]}</b><small>${esc(w["move_" + a] || "No move chosen yet")}</small></span></li>`).join("")}</ul>` : "<p>Fifteen minutes, once a week. Three areas get more of you and the rest stay steady.</p>") + act("week", p.length || rated.length ? "Change my week" : "Look at my week", {}, "btn" + (p.length ? " soft" : "")))}
      <div class="families">${FAMILY.map(([name, keys]) => { const n = keys.reduce((a, k) => a + need(k), 0); return `<section class="family"><div><h2>${name}</h2>${n ? `<h3>${n} today</h3>` : ""}</div><div class="tiles">${keys.map(tile).join("")}</div></section>`; }).join("")}</div>`;
  }

  // The side menu on a laptop: every part of her life, and work as one word.
  function menu(here) {
    const l = asks(), h = hairNow(), t = today(), item = (a, name, n) => `<button data-l="go" data-a="${a}"${here && !week && (at === a || (a === "work" && WORK.includes(at))) ? ' aria-current="page"' : ""}>${Art.icon(a)}<span>${name}</span>${n ? `<em>${n}</em>` : ""}</button>`;
    const n = nameOf(), book = h && !h.h.planned && h.date && L.gap(t, h.end) <= 5;
    return [`<div class="me"><i>${esc(n ? [...n.split(" ").pop()][0] : "T")}</i><div><b>${esc(n || "TWWSU")}</b><small>The woman who shows up</small></div></div>`,
      FAMILY.filter(([f]) => f !== "Work").map(([f, keys]) => `<h2>${f}</h2>${keys.map((a) => item(a, AREA[a][0], l.filter((x) => x.area === a).length)).join("")}`).join("") + `<hr>${item("work", "Work")}`
      + (book ? `<div class="next-up">${Art.shape("bloom")}<small>Your hair</small><b>${L.gap(t, h.end) < 0 ? "It is time to take it down." : many(L.gap(t, h.end), "day") + " left."} ${app.full(h.date)} is open.</b>${act("book", "Book it", { k: "hair", d: h.date }, "small")}</div>` : "")];
  }

  // ------------------------------------------------------------------- taps
  const evening_ = (v) => put("Evenings", today(), v), bedDay = () => now() < 720 ? Days.add(today(), -1) : today();
  // What she can do in the calm hours on Cover, and taking it off its own list when it is finished.
  function jobs(kind) {
    if (kind === "learn") return rows("Moments", "learn").filter((l) => !l.did).map((l) => ({ id: "learn:" + l.id, text: l.name, min: 30 }));
    if (kind === "lcl") { const seen = {}; return work().filter((w) => !seen[w.id] && (seen[w.id] = 1)).map((w) => ({ id: "work:" + w.id, text: (w.breaks ? "Reply" : w.part) + ": " + w.title, min: w.min })).concat(rows("Lcl", "client").filter((c) => c.next && c.stage !== "Delivered").map((c) => ({ id: "client:" + c.id, text: c.name + ": " + c.next, min: 20 }))); }
    if (kind === "asera") return rows("Asera", "buyer").filter((b) => b.next).map((b) => ({ id: "buyer:" + b.id, text: b.name + ": " + b.next, min: 20 }))
      .concat(rows("Asera", "launch").filter((l) => !l.date || l.date >= today()).flatMap((l) => { const i = steps(l).findIndex((x) => !x.done); return i < 0 ? [] : [{ id: "step:" + l.id + ":" + i, text: l.name + ": " + steps(l)[i].text, min: 30 }]; }));
    return [];
  }
  function finish(kind, id, text) {
    if (!jobs(kind).some((j) => j.id === id && j.text === text)) return; // already done somewhere else
    const [what, key, i] = id.split(":");
    if (what === "learn") put("Moments", key, { did: today() });
    if (what === "work") DO.workdone({ id: key });
    if (what === "client") put("Lcl", key, { next: "", date: "" });
    if (what === "buyer") put("Asera", key, { next: "", date: "" });
    if (what === "step") DO.step({ id: key, i });
  }
  const DO = {
    add(d) { openForm(d.k, "", d.v ? JSON.parse(d.v) : {}); }, edit(d) { const c = d.k === "chore" && chores().find((x) => x.id === d.id); const i = d.k === "stock" && stock().find((x) => x.id === d.id); openForm(d.k, d.id, i ? { name: i.name, group: i.group, level: i.level, cost: i.cost ? String(i.cost) : "" } : c ? { name: c.name, place: c.place, every: String(c.every), date: c.date } : undefined); }, cancel() { form = null; },
    pick(d) { form.v[d.f] = form.v[d.f] === d.v ? "" : d.v; }, save, sleepform() { openForm("sleep", today(), { hours: body().hours || "" }); },
    remove() { const t = FORM[form.kind][0], id = form.id; undo = [t, Store.put(t, { [id]: { gone: "yes" } }), id]; if (t === "Gifts") countGift(id); form = null; },
    undo() { Store.put(undo[0], undo[1]); if (undo[0] === "Gifts") countGift(undo[2]); undo = null; },
    full(d) { opened = d.id; }, go(d) { at = d.a; shop = names = false; form = null; week = false; undo = null; app.go("life"); }, home() { at = ""; form = null; week = false; app.go("life"); },
    up() { if (form) form = null; else if (shop) shop = false; else { at = ""; week = false; undo = null; } }, week() { week = true; at = ""; }, more() { allDay = true; },
    rate(d) { const w = L.monday(today()); put("Weeks", w, { [d.a]: thisWeek()[d.a] === d.v ? "" : d.v }); },
    push(d) { const p = pushes(), has = p.includes(d.a); if (!has && p.length > 2) return; put("Weeks", L.monday(today()), { push: (has ? p.filter((x) => x !== d.a) : p.concat(d.a)).join(",") }); },
    mood(d) { const m = Store.t.Moments[slot()] || {}; put("Moments", slot(), { kind: "mood", date: today(), mood: d.v, why: m.why || "" }); },
    why(d) { const m = Store.t.Moments[slot()], l = (m.why || "").split(", ").filter(Boolean); put("Moments", slot(), { why: (l.includes(d.v) ? l.filter((x) => x !== d.v) : l.concat(d.v)).join(", ") }); },
    tick(d) { put("Body", today(), { [d.k]: body()[d.k] ? "" : "yes" }); },
    spoken(d) { put("Confessions", d.id, { last: today() }); }, spoke(d) { put("Medicine", d.id, { spoke: d.v }); }, spoketo(d) { put("People", d.id, { last: today() }); },
    clientdone(d) { openForm("client", d.id, { next: "", date: "" }); },
    workdone(d) { const w = Store.t.Lcl[d.id], k = L.WORK[w.type] || L.WORK.other, n = L.num(w.part) + 1; put("Lcl", d.id, n >= k.parts.length ? { part: String(n), did: today() } : { part: String(n), after: Days.add(today(), 1) }); },
    step(d) { const l = Store.t.Asera[d.id], s = steps(l); s[+d.i].done = !s[+d.i].done; put("Asera", d.id, { steps: s.map((x) => (x.done ? "✓ " : "") + x.text).join("\n") }); },
    evdone(d) {
      if (d.k === "corner" && d.id) { const ids = d.id.split(" "); evening_({ cleaned: choreNames(chores().filter((c) => ids.includes(c.id))) }); ids.forEach(clean); }
      evening_({ [d.k]: "done" });
      if (d.k === "walk") put("Body", today(), { moved: "yes" });
      if (d.k === "call" && d.id) { evening_({ called: Store.t.People[d.id].name }); put("People", d.id, { last: today() }); }
      if (d.k === "care") cares().filter((c) => c.planned === today() && c.kind !== "hair").forEach((c) => put("Care", c.id, { date: today(), planned: "", off: "" })); },
    keep(d) { evening_({ keep: d.v }); }, named() { const v = document.getElementById("callme").value.trim(); if (v) put("Settings", "name", { value: v }); }, noname() { put("Settings", "name", { value: "none" }); },
    replan() { evening_({ from: Plan.hhmm(now()) }); },
    bed() { put("Body", bedDay(), { bed: Plan.hhmm(now()) }); }, unbed() { put("Body", bedDay(), { bed: "" }); },
    book(d) { const c = care(d.k); put("Care", c ? c.id : d.k, { kind: d.k, planned: d.d }); },
    find(d) { const x = L.careDay(Store.days, Days.add(today(), 1), booked(d.k)); if (x) DO.book({ k: d.k, d: x }); },
    caredone(d) { const c = care(d.k); put("Care", c ? c.id : d.k, { kind: d.k, date: today(), planned: "", off: "" }); },
    off() { const c = care("lashes"); put("Care", c.id, { off: today(), planned: L.careDay(Store.days, Days.add(today(), 1), booked("lashes")) }); },
    clean(d) { clean(d.id); }, unclean(d) { put("Care", d.id, { date: (Store.t.Care[d.id] || {}).before || "" }); },
    level(d) { const x = stock().find((i) => i.id === d.id), v = { full: "low", low: "out", out: "full" }[x.level]; setStock(d.id, { level: v, since: today(), was: "", later: "" }); },
    shop() { shop = !shop; scrollTo(0, 0); }, names() { names = !names; },
    later(d) { setStock(d.id, { later: today() }); }, sooner(d) { setStock(d.id, { later: "" }); },
    bought(d) { const x = stock().find((i) => i.id === d.id); setStock(d.id, { level: "full", was: x.level, bought: today(), since: today() }); },
    unbought(d) { const x = stock().find((i) => i.id === d.id); setStock(d.id, { level: x.was, was: "", bought: "" }); }
  };

  return {
    AREA, hue, on, running, spirit, evening, life, menu,
    kit: { jobs, finish, act, card, rows, body, set, esc, many, asks, askRow, moodCard, MOODS, moodOf, ticks, sleepOf, nextTimes, tonight, whole, scripture, wording, said, numbered, tooLong, todaysProphecy, todaysConfession, WORK, heavy: isHeavy, name: nameOf, all: () => allDay, app: () => app, long: (d) => app.long(d) },
    start(a) { app = a; },
    inside: () => !!at && !week,
    view: () => at + (form ? "form" + form.kind : "") + week,
    top() { if (!form) { at = ""; week = false; } undo = null; allDay = false; },
    click(b) { if (!b.dataset.l) return false; const l = b.dataset.l; if (l !== "undo" && l !== "remove" && undo) undo = null; DO[l](b.dataset); return true; },
    input(t) { if (form && /^f_/.test(t.id)) form.v[t.id.slice(2)] = t.value; },
    change(t) {
      if (t.id === "mood_note") { if (Store.t.Moments[slot()]) put("Moments", slot(), { note: t.value.trim() }); return; }
      const m = /^move_(\w+)$/.exec(t.id); if (m && AREA[m[1]]) put("Weeks", L.monday(today()), { [t.id]: t.value.trim() });
    }
  };
})();
