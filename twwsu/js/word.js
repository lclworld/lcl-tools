/* TWWSU the Word: her devotional, two questions, and her answers to look back on.
   The PDF is kept only on the device she adds it to. It never goes to the Sheet,
   to the backup file or anywhere else. Finding the right page is in book.js. */
window.Word = (function () {
  "use strict";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const LIB = new URL("vendor/", document.currentScript.src).href;
  const ASKS = [["learned", "What did you learn from the Word today?"], ["doing", "What will you do with it today?"]];
  let app, el = null, view = "", date = "", short = false, until = "", since = 0, need = 0, said = "";
  let pdf = null, pages = [], turn = 0, zoom = 0, scroll = 0, busy = false, months = [];
  const ZOOM = [1, 1.3, 1.7];
  const $ = (s) => el && el.querySelector(s);
  const row = () => Store.t.Word[date] || {};
  const monthName = (ym) => MONTHS[+ym.slice(5) - 1] + " " + ym.slice(0, 4);
  const local = (k, v) => { try { if (v === undefined) return localStorage.getItem("twwsu_" + k); localStorage.setItem("twwsu_" + k, v); } catch (e) {} return null; };

  // ------------------------------------------------- her files, on this device
  function files(mode, work) {
    return new Promise((ok, no) => {
      const open = indexedDB.open("twwsu", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("books");
      open.onerror = () => no(open.error);
      open.onsuccess = () => {
        const db = open.result, tx = db.transaction("books", mode), req = work(tx.objectStore("books"));
        tx.oncomplete = () => { db.close(); ok(req.result); };
        tx.onerror = tx.onabort = () => { db.close(); no(tx.error); };
      };
    });
  }
  const list = async () => { try { months = (await files("readonly", (s) => s.getAllKeys())).sort(); } catch (e) { months = []; } };

  let lib = null;
  async function read(data) {
    if (!lib) { lib = await import(LIB + "pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = LIB + "pdf.worker.min.mjs"; }
    return lib.getDocument({ data: new Uint8Array(data), isEvalSupported: false }).promise;
  }
  async function layout(doc, n) {
    const page = await doc.getPage(n), v = page.getViewport({ scale: 1 }), t = await page.getTextContent();
    return { page, w: v.width, h: v.height, items: t.items.filter((i) => i.str).map((i) => {
      const [x, y] = v.convertToViewportPoint(i.transform[4], i.transform[5]);
      return { s: i.str, x, right: x + i.width, top: y - (i.height || Math.abs(i.transform[3])), bottom: y };
    }) };
  }
  // The usual page first, then the whole file.
  async function find(doc, d) {
    const first = Book.usual(d), order = [first].concat(Array.from({ length: doc.numPages }, (_, i) => i + 1).filter((n) => n !== first));
    for (const n of order) {
      if (n > doc.numPages) continue;
      const a = await layout(doc, n); if (!Book.opens(a, d)) continue;
      const b = n < doc.numPages ? await layout(doc, n + 1) : null;
      return b && !Book.opens(b, Days.add(d, 1)) ? [a, b] : [a];
    }
    return [];
  }

  async function add(file) {
    if (busy) return; busy = true; said = "Opening your file"; paint();
    let doc = null;
    try {
      const data = await file.arrayBuffer();
      try { doc = await read(data.slice(0)); } catch (e) { throw new Error("That file could not be opened. Choose the devotional PDF."); }
      let ym = "";
      for (let n = 1; n <= Math.min(6, doc.numPages) && !ym; n++) ym = Book.edition((await layout(doc, n)).items.map((i) => i.s).join(" "));
      if (!ym && (await find(doc, Days.today())).length) ym = Days.today().slice(0, 7);
      if (!ym) throw new Error("This does not look like the devotional. Choose another file.");
      try { await files("readwrite", (s) => s.put(data, ym)); } catch (e) { throw new Error("There is not enough space on this device for the file."); }
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      await list(); said = monthName(ym) + " is ready on this device";
    } catch (e) { said = e.message; }
    if (doc) doc.destroy();
    busy = false;
    if (view === "read") await load(); else paint();
  }

  // --------------------------------------------------------------- the screen
  const head = (title, line) => `<header><div><h1>${title}</h1><p>${line}</p></div><button class="round" data-w="close" aria-label="Back to Morning">${app.icon("left")}</button></header>`;
  const picker = (id, text, soft) => `<label class="btn${soft ? " soft" : ""}" for="${id}">${text}</label><input type="file" id="${id}" class="hide book" accept="application/pdf,.pdf">`;

  function draw() {
    if (view === "back") {
      const all = Object.keys(Store.t.Word).filter((d) => Store.t.Word[d].learned || Store.t.Word[d].doing).sort().reverse();
      el.innerHTML = head("Your answers", all.length ? "Newest first" : "They will be here after the Word") + `<div class="answers">${all.map((d) => {
        const a = Store.t.Word[d];
        return `<section class="card"><h2>${app.full(d)}${d.slice(0, 4) === Days.today().slice(0, 4) ? "" : " " + d.slice(0, 4)}</h2>${ASKS.filter(([k]) => a[k]).map(([k, q]) => `<p>${q}</p><p class="said">${app.esc(a[k])}</p>`).join("")}</section>`;
      }).join("")}</div>`;
      return;
    }
    el.innerHTML = head("The Word", app.full(date) + (until ? ". Until " + until : "")) + `<div class="cols reader">
      <section><div class="tools"></div><div class="paper" tabindex="0" aria-label="Today's devotional"></div></section>
      <section class="side"><div class="state"></div><div class="asks"></div></section></div>`;
    asks();
  }
  function asks() {
    const box = $(".asks"); if (!box) return;
    const show = ASKS.slice(0, short && !row().doing ? 1 : 2);
    box.innerHTML = !row().read ? "" : `<section class="card">${show.map(([k, q]) => `<label for="ans_${k}"><h2>${q}</h2></label><textarea id="ans_${k}" rows="4" maxlength="2000">${app.esc(row()[k] || "")}</textarea>`).join("")}
      <button class="btn" data-w="save">Save and carry on</button><p class="need" role="status"></p></section>`;
  }
  // The card beside the page: the file, the letter size and "I read it aloud".
  function paint() {
    const box = $(".state"); if (!box) { if (!view) app.draw(); return; }
    const ym = date.slice(0, 7), have = pages.length;
    const note = said ? `<p role="status">${app.esc(said)}</p>` : "";
    $(".tools").innerHTML = busy || !have ? "" : `<div class="two"><button class="btn soft" data-w="size">${zoom === ZOOM.length - 1 ? "Smaller letters" : "Bigger letters"}</button>${short ? '<button class="btn soft" data-w="all">Show all of today</button>' : ""}</div>`;
    const file = busy || have ? "" : `<section class="card"><h2>${months.includes(ym) ? "Today's page could not be found" : MONTHS[+ym.slice(5) - 1] + " is not on this device yet"}</h2><p>Add your devotional PDF, or read from another copy and carry on below.</p>${picker("bookhere", "Add the file", true)}</section>`;
    box.innerHTML = note + file + (row().read || busy ? "" : `<button class="btn" data-w="read"><span>I read it aloud<small></small></span></button>`);
    tick();
  }
  function tick() {
    const b = $('[data-w="read"]'); if (!b) return;
    const left = pages.length ? Math.ceil(need - (Date.now() - since) / 1000) : 0;
    b.disabled = left > 0;
    b.querySelector("small").textContent = left > 0 ? "Opens in " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") : "";
  }

  async function load() {
    const mine = ++turn, want = date; busy = true; pages = []; if (!said) said = "Opening your devotional"; const keep = said !== "Opening your devotional"; paint();
    let doc = null;
    try {
      const data = await files("readonly", (s) => s.get(want.slice(0, 7)));
      if (data) { doc = await read(data); const got = await find(doc, want); if (mine === turn) pages = got; }
    } catch (e) { /* the card below offers the file again and lets her carry on */ }
    if (mine !== turn) { if (doc) doc.destroy(); return; }
    if (pdf) pdf.destroy(); pdf = doc; busy = false; if (!keep || pages.length) said = "";
    await show();
  }
  // Draws the parts she needs, without the margins, sharp at any letter size.
  async function show() {
    const box = $(".paper"), mine = ++turn; if (!box) return;
    const parts = pages.length ? Book.parts(pages, short) : [];
    need = Book.seconds(parts); paint();
    box.classList.toggle("empty", !parts.length);
    const wide = box.clientWidth * ZOOM[zoom], made = [];
    for (const p of parts) {
      const c = document.createElement("canvas"), css = wide / p.box.w;
      const scale = css * Math.min(3, Math.max(1.5, devicePixelRatio || 1), Math.sqrt(12e6 / (wide * css * p.box.h)));
      c.width = Math.round(p.box.w * scale); c.height = Math.round(p.box.h * scale); c.style.width = ZOOM[zoom] * 100 + "%";
      c.setAttribute("role", "img"); c.setAttribute("aria-label", "Today's devotional, part " + (made.length + 1));
      const page = pages[p.n].page;
      try { await page.render({ canvasContext: c.getContext("2d"), viewport: page.getViewport({ scale, offsetX: -p.box.x * scale, offsetY: -p.box.y * scale }) }).promise; } catch (e) { pages = []; if (mine === turn) { box.replaceChildren(); box.classList.add("empty"); paint(); } return; }
      if (mine !== turn) return;
      made.push(c);
    }
    box.replaceChildren(...made); box.dataset.wide = box.clientWidth;
  }

  // Half written answers are kept too, in case the phone closes the app.
  function keep() {
    if (view !== "read") return;
    const c = {}; ASKS.forEach(([k]) => { const t = $("#ans_" + k); if (t && t.value.trim() !== (row()[k] || "")) c[k] = t.value.trim(); });
    if (Object.keys(c).length) Store.put("Word", { [date]: c });
  }
  function close() {
    if (!view) return;
    keep(); turn++; view = ""; el = null; said = ""; pages = []; busy = false;
    if (pdf) { pdf.destroy(); pdf = null; }
  }

  const DO = {
    close() { close(); },
    size() { zoom = (zoom + 1) % ZOOM.length; local("zoom", zoom); show(); },
    all() { short = false; show(); },
    read() { Store.put("Word", { [date]: { read: app.time() } }); paint(); asks(); const t = $("textarea"); if (t) t.closest(".card").scrollIntoView({ behavior: "smooth", block: "start" }); },
    save() {
      keep();
      const empty = [...el.querySelectorAll("textarea")].find((t) => !t.value.trim());
      if (empty) { $(".need").textContent = "A few words are enough."; empty.focus(); return; }
      const d = date; close(); app.done(d);
    },
    remove(b) { files("readwrite", (s) => s.delete(b.dataset.ym)).then(list).then(() => { said = ""; app.draw(); }); }
  };

  return {
    start(a) {
      app = a; zoom = Math.min(ZOOM.length - 1, Math.max(0, Number(local("zoom")) || 0));
      list().then(() => { if (!view) app.draw(); });
      setInterval(tick, 1000);
      let t = 0;
      addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { const b = $(".paper"); if (b && b.isConnected && pages.length && +b.dataset.wide !== b.clientWidth) show(); }, 250); });
      document.addEventListener("visibilitychange", () => { if (document.hidden) keep(); });
    },
    open(d, isShort, end) {
      close(); el = document.createElement("div"); el.className = "word"; view = "read"; date = d; short = isShort; until = end; scroll = 0;
      // Closing the app while she reads does not start the wait again.
      const was = (local("reading") || "").split(" "); since = was[0] === d ? +was[1] : Date.now(); local("reading", d + " " + since);
      draw(); setTimeout(load, 0); // after the screen is showing, so its width is known
    },
    look() { close(); el = document.createElement("div"); el.className = "word"; view = "back"; draw(); },
    screen: () => el, close,
    hold(y) { scroll = y; }, held: () => scroll,
    hasAnswers: () => Object.values(Store.t.Word).some((a) => a.learned || a.doing),
    settings: () => `<section class="card"><h2>Your devotional</h2><p>${app.esc(said || "Kept only on this device. Add each new month here.")}</p>
      ${months.map((m) => `<div class="set"><span>${monthName(m)}</span><button class="link" data-w="remove" data-ym="${m}" aria-label="Remove ${monthName(m)}">Remove</button></div>`).join("")}${picker("bookset", "Add a month", false)}</section>`,
    click(b) { if (!b.dataset.w) return false; if (DO[b.dataset.w]) DO[b.dataset.w](b); return true; },
    change(t) { if (t.classList.contains("book") && t.files[0]) { add(t.files[0]); t.value = ""; } else if (/^ans_/.test(t.id)) keep(); }
  };
})();
