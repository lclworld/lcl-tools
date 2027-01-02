const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), S = require("../js/scripture.js");
const book = (n) => JSON.parse(fs.readFileSync(__dirname + "/../bible/" + n + ".json")), at = (t) => { const r = S.find(t); return r && [r.book, r.chapter, r.from, r.to, r.version, r.whole]; };
test("references are read the way she writes them", () => {
  assert.deepEqual(at("Psalms 121:1-8 TPT"), [19, 121, 1, 8, "TPT", true]); assert.deepEqual(at("Psalms 119 TPT"), [19, 119, 0, 0, "TPT", true]); assert.deepEqual(at("Psalms 23:1"), [19, 23, 1, 1, "", true]);
  assert.deepEqual(at("He is faithful. 1 Cor 1:9 (NKJV)"), [46, 1, 9, 9, "NKJV", false]); assert.deepEqual(at("2 Timothy 1:7"), [55, 1, 7, 7, "", true]); assert.deepEqual(at("Phil 4:13"), [50, 4, 13, 13, "", true]);
  for (const t of ["", "I will do 10 things", "It cost $5,000 that year", "Easter 2020", "On May 14 I said yes"]) assert.equal(at(t), null, t);
});
test("the words are the King James words, and the version is named", () => {
  const r = S.find("Psalm 23:1"); assert.equal(S.pick(book(19), r)[0].text, "The LORD is my shepherd; I shall not want.");
  assert.equal(S.credit(r, "KJV"), "Psalm 23:1, King James Version"); assert.equal(S.credit(S.find("Psalms 121:1-8"), "KJV"), "Psalm 121:1 to 8, King James Version");
  assert.match(S.pick(book(19), S.find("Psalm 121"))[0].text, /^I will lift up mine eyes/); assert.equal(S.pick(book(19), S.find("Psalm 119")).length, 176); assert.equal(S.pick(book(19), S.find("Psalm 151")), null);
  assert.match(S.pick(book(43), S.find("John 3:16"))[0].text, /^For God so loved the world/);
});
test("every book is there and every verse has words", () => { let n = 0; for (let i = 1; i <= 66; i++) for (const c of book(i)) for (const v of c) { assert.ok(v.length > 5); n++; } assert.equal(n, 31102); });

test("The Passion Translation: the official page, and her pasted words come first", () => {
  assert.equal(S.page(S.find("Psalms 23:1-6 TPT")), "https://www.bible.com/bible/1849/PSA.23.1-6.TPT");
  assert.equal(S.page(S.find("Psalm 24")), "https://www.bible.com/bible/1849/PSA.24.TPT"); assert.equal(S.page(S.find("1 John 1:9")), "https://www.bible.com/bible/1849/1JN.1.9.TPT");
  assert.equal(S.tidy("Line one\nLine two 7\n\nPsalms 23:1-6 TPT\nhttps://bible.com/bible/1849/psa.23.1-6.TPT"), "Line one\nLine two 7");
  const o = S.of("Psalms 23:1-6 TPT", "Psalms 23:1-6 TPT", "My pasted words"); assert.deepEqual([o.words, o.verses[0].text, o.credit, o.own], ["", "My pasted words", "Psalm 23:1 to 6, The Passion Translation", true]);
  assert.equal(S.of("A word", "", "stray").verses, null); assert.equal(S.of("A word", "Psalms 16:6 NIV", "").ref, null);
});
