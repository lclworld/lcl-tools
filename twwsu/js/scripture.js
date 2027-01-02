// Scripture: reads a reference such as "Psalms 23:1", finds the words in the King James
// Version kept in /bible (free to use), and names the version. Her own wording always wins.
(function (root) {
  const BOOKS = ("Genesis,Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Judges,Ruth,1 Samuel,2 Samuel,1 Kings,2 Kings,1 Chronicles,2 Chronicles,Ezra,Nehemiah,Esther,Job,Psalms,Proverbs,Ecclesiastes,Song of Solomon,Isaiah,Jeremiah,Lamentations,Ezekiel,Daniel,Hosea,Joel,Amos,Obadiah,Jonah,Micah,Nahum,Habakkuk,Zephaniah,Haggai,Zechariah,Malachi,"
    + "Matthew,Mark,Luke,John,Acts,Romans,1 Corinthians,2 Corinthians,Galatians,Ephesians,Philippians,Colossians,1 Thessalonians,2 Thessalonians,1 Timothy,2 Timothy,Titus,Philemon,Hebrews,James,1 Peter,2 Peter,1 John,2 John,3 John,Jude,Revelation").split(",");
  const SHORT = { ps: 19, psa: 19, pr: 20, prov: 20, mt: 40, matt: 40, mk: 41, lk: 42, jn: 43, phil: 50, philippians: 50, philemon: 57, phm: 57, jas: 59, songofsongs: 22, song: 22, jude: 65, judg: 7 };
  const NAMES = { KJV: "King James Version", TPT: "The Passion Translation", NKJV: "New King James Version", NIV: "New International Version", AMP: "Amplified Bible", AMPC: "Amplified Bible, Classic Edition", NLT: "New Living Translation", ESV: "English Standard Version", MSG: "The Message", TLB: "The Living Bible", NASB: "New American Standard Bible" };
  const VERSION = "(" + Object.keys(NAMES).sort((a, b) => b.length - a.length).join("|") + ")";
  const REF = new RegExp("\\b((?:[123]\\s*)?[a-z]+(?:\\s+of\\s+[a-z]+)?)\\.?\\s*(\\d{1,3})(?:\\s*:\\s*(\\d{1,3})(?:\\s*(?:[-\u2013\u2014]|to)\\s*(\\d{1,3}))?)?(?![\\d:])(?:\\s*,?\\s*\\(?" + VERSION + "\\b\\)?)?", "i");

  function bookOf(name) {
    const k = name.toLowerCase().replace(/\s+/g, ""); if (SHORT[k]) return SHORT[k]; if (k.replace(/^\d/, "").length < 3) return 0;
    return BOOKS.findIndex((b) => b.toLowerCase().replace(/\s+/g, "").startsWith(k)) + 1;
  }
  // The first reference in a text, or null. whole is true when the text is nothing but the reference.
  function find(text) {
    const t = String(text || ""); let m, book = 0, at = 0;
    while (!book) { m = REF.exec(t.slice(at)); if (!m) return null; book = bookOf(m[1]); at += m.index + Math.max(1, m[1].search(/\s|$/)); }
    const from = +m[3] || 0, to = Math.max(+m[4] || from, from);
    return { book, chapter: +m[2], from, to, version: (m[5] || "").toUpperCase(), whole: !t.replace(m[0], "").replace(/[\s.,;()]/g, "") };
  }
  const label = (r) => (r.book === 19 ? "Psalm" : BOOKS[r.book - 1]) + " " + r.chapter + (r.from ? ":" + r.from + (r.to > r.from ? " to " + r.to : "") : "");
  const credit = (r, v) => label(r) + (v ? ", " + (NAMES[v] || v) : "");
  function pick(book, r) {
    const c = book && book[r.chapter - 1]; if (!c) return null;
    const a = r.from || 1, l = c.slice(a - 1, r.from ? r.to : c.length).map((text, i) => ({ n: a + i, text })); return l.length ? l : null;
  }

  // Books are opened one at a time, from this app's own address, the first time they are needed.
  const books = {}; let later = null;
  function verses(r) {
    if (!r) return null;
    if (books[r.book] === undefined) {
      books[r.book] = null;
      fetch("bible/" + r.book + ".json").then((x) => { if (!x.ok) throw 0; return x.json(); }).then((b) => { books[r.book] = b; clearTimeout(later); later = setTimeout(() => Store.onchange(), 30); }).catch(() => { setTimeout(() => { delete books[r.book]; }, 20000); });
    }
    return pick(books[r.book], r);
  }
  // The Passion Translation is not free to copy, so the app never carries it. It opens the
  // official page, and what she pastes stays in her own private Sheet.
  const CODES = "GEN,EXO,LEV,NUM,DEU,JOS,JDG,RUT,1SA,2SA,1KI,2KI,1CH,2CH,EZR,NEH,EST,JOB,PSA,PRO,ECC,SNG,ISA,JER,LAM,EZK,DAN,HOS,JOL,AMO,OBA,JON,MIC,NAM,HAB,ZEP,HAG,ZEC,MAL,MAT,MRK,LUK,JHN,ACT,ROM,1CO,2CO,GAL,EPH,PHP,COL,1TH,2TH,1TI,2TI,TIT,PHM,HEB,JAS,1PE,2PE,1JN,2JN,3JN,JUD,REV".split(",");
  const page = (r) => "https://www.bible.com/bible/1849/" + [CODES[r.book - 1], r.chapter].concat(r.from ? r.from + (r.to > r.from ? "-" + r.to : "") : []).join(".") + ".TPT";
  // Bible apps add the reference and a link when words are copied. Those lines are left out.
  const tidy = (text) => String(text || "").split(/\r?\n/).map((l) => l.replace(/https?:\/\/\S+/g, "").trim()).filter((l, i, a) => { const r = find(l); return !(r && r.whole) && (l || (i && a[i - 1])); }).join("\n").trim();

  // What to show for a prophecy: the words, the scripture under them if it adds something, and the credits.
  function of(words, verse, passion) {
    const v = find(verse), w = find(words), only = w && w.whole, r = only ? w : v;
    if (r && passion) return { words: only ? "" : words, verses: [{ n: 0, text: passion }], credit: credit(r, "TPT"), other: "", ref: r, own: true };
    const list = r && (only || !r.version || r.version === "KJV") ? verses(r) : null;
    return { words: only && list ? "" : words, verses: list, credit: list ? credit(r, "KJV") : only ? "" : v ? credit(v, v.version) : verse || "", other: list && r.version && r.version !== "KJV" ? r.version : "", ref: r && (only || !r.version || r.version === "KJV") ? r : null, own: false };
  }
  const api = { page, tidy, find, label, credit, pick, verses, of };
  if (typeof module !== "undefined") module.exports = api; else root.Scripture = api;
})(typeof window !== "undefined" ? window : globalThis);
