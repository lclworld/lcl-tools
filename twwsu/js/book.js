/* TWWSU devotional finder. Pure functions that work out where things are on the
   pages of her own PDF. No text from the book is kept anywhere.
   A page is { w, h, items: [{ s, x, top, bottom, right }] }, measured from the top left. */
(function (root) {
  "use strict";
  const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const squash = (t) => t.toLowerCase().replace(/\s+/g, " ").trim();
  const words = (items) => (items.map((i) => i.s).join(" ").match(/[A-Za-z’']+/g) || []).length;

  // "January 2027 Edition" becomes "2027-01".
  function edition(text) {
    const m = new RegExp("(" + MONTHS.join("|") + ")\\s*,?\\s*(20\\d\\d)\\s+edition").exec(squash(text));
    return m ? m[2] + "-" + String(MONTHS.indexOf(m[1]) + 1).padStart(2, "0") : "";
  }

  // Items that share a height on the page become one line, top to bottom.
  function lines(page) {
    const out = [];
    page.items.filter((i) => i.s.trim()).sort((a, b) => a.bottom - b.bottom || a.x - b.x).forEach((i) => {
      const l = out[out.length - 1];
      if (l && Math.abs(l.bottom - i.bottom) < 4) { l.items.push(i); l.top = Math.min(l.top, i.top); l.bottom = Math.max(l.bottom, i.bottom); }
      else out.push({ top: i.top, bottom: i.bottom, items: [i] });
    });
    out.forEach((l) => { l.text = squash(l.items.sort((a, b) => a.x - b.x).map((i) => i.s).join(" ")); });
    return out;
  }

  // Does this page open the given date? It looks for "thursday 31" on one line.
  function opens(page, date) {
    const wd = WEEK[new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8))).getUTCDay()];
    return lines(page).some((l) => l.text.replace(/ /g, "") === wd + +date.slice(8));
  }
  // Where the day usually starts: page 6, then two pages for each day.
  const usual = (date) => 6 + 2 * (+date.slice(8) - 1);

  // The writing on the page, without the margins, page number or address line.
  function body(page) {
    return lines(page).filter((l) => !(l.top > page.h * 0.88 && (/^\d{1,3}$/.test(l.text) || /for more information|www\./.test(l.text))));
  }
  // The whole width of the writing, from the top of these lines to the end of them,
  // without touching the line before or after. The photo above the date stays out.
  const PAD = 6;
  function box(page, list, whole) {
    const all = (whole || list).flatMap((l) => l.items); if (!all.length || !list.length) return { x: 0, y: 0, w: page.w, h: page.h };
    const x = Math.max(0, Math.min(...all.map((i) => i.x)) - PAD), right = Math.min(page.w, Math.max(...all.map((i) => i.right)) + PAD);
    const top = Math.min(...list.map((l) => l.top)), end = Math.max(...list.map((l) => l.bottom));
    const before = (whole || []).filter((l) => l.bottom < top + 2).pop(), after = (whole || []).find((l) => l.top > end - 2 && !list.includes(l));
    const y = Math.max(0, before ? Math.max(top - PAD, Math.min(top, before.bottom + 4)) : top - 1);
    return { x, y, w: right - x, h: Math.min(page.h, after ? Math.min(end + PAD, Math.max(end + 3, after.top - 1)) : end + PAD) - y };
  }

  /* What to show for a day. Full: each page with its margins off. Short: the title
     with the opening scripture, then the prayer or confession. If the short parts
     cannot be found it gives the full pages, so nothing is ever missing. */
  function parts(pages, short) {
    const whole = pages.map((p, n) => { const l = body(p); return { n, box: box(p, l), words: words(l.flatMap((x) => x.items)) }; });
    if (!short) return whole;
    // The scripture ends with its reference, "(Matthew 6:33)."
    const first = body(pages[0]), end = first.findIndex((l) => l.bottom < pages[0].h * 0.65 && /\d+\s*:\s*\d+[^()]*\)\s*\.?$/.test(l.text));
    let pray = null;
    pages.forEach((p, n) => {
      const l = body(p), a = l.findIndex((x) => /^(prayer|confession|prayer ?(and|&|\/) ?confession)s?:?$/.test(x.text));
      if (a < 0 || pray) return;
      const z = l.findIndex((x, i) => i > a && /^further study/.test(x.text)), list = l.slice(a, z < 0 ? undefined : z);
      pray = { n, box: box(p, list, l), words: words(list.flatMap((x) => x.items)) };
    });
    if (end < 0 || !pray) return whole;
    const top = first.slice(0, end + 1);
    return [{ n: 0, box: box(pages[0], top, first), words: words(top.flatMap((x) => x.items)) }, pray];
  }

  // Reading aloud, at an easy pace. Between half a minute and eight minutes.
  const seconds = (list) => Math.round(Math.min(480, Math.max(30, list.reduce((a, p) => a + p.words, 0) / 180 * 60)));

  const api = { edition, opens, usual, parts, seconds };
  if (typeof module !== "undefined") module.exports = api; else root.Book = api;
})(typeof window !== "undefined" ? window : globalThis);
