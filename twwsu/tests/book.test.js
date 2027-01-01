const test = require("node:test"), assert = require("node:assert/strict"), Book = require("../js/book.js");
// Made up pages. Nothing here comes from the book.
const line = (s, y, x = 40) => ({ s, x, right: x + 300, top: y - 12, bottom: y });
const page = (...l) => ({ w: 400, h: 620, items: l.map((a) => line(...a)) });
const one = page(["thursday", 130, 200], ["4", 131, 360], ["A TITLE", 150], ["Some verse words (Book 3:16).", 180], ["Body words here", 230], ["12", 580]);
const two = page(["More body", 60], ["last body line", 300], ["PRAYER", 320], ["Thank you.", 335], ["FURTHER STUDY:", 355], ["Book 1:1", 370]);

test("reads the edition", () => {
  assert.equal(Book.edition("x January  2027 Edition y"), "2027-01");
  assert.equal(Book.edition("no month here"), "");
});
test("finds the day by weekday and date", () => {
  assert.equal(Book.usual("2026-12-31"), 66);
  assert.ok(Book.opens(one, "2027-02-04"));
  assert.ok(!Book.opens(one, "2027-01-04"), "the 4th of January is a Monday");
  assert.ok(!Book.opens(two, "2027-02-04"));
});
test("full pages leave out the page number", () => {
  const p = Book.parts([one, two]);
  assert.equal(p.length, 2); assert.ok(p[0].box.y + p[0].box.h < 260);
});
test("short version is the scripture, then the prayer, touching no other line", () => {
  const [a, b] = Book.parts([one, two], true);
  assert.ok(a.box.y + a.box.h >= 183 && a.box.y + a.box.h < 218);
  assert.equal(b.n, 1); assert.ok(b.box.y > 300 && b.box.y <= 308); assert.ok(b.box.y + b.box.h >= 338 && b.box.y + b.box.h <= 343);
});
test("short version gives full pages when the parts cannot be found", () => {
  assert.equal(Book.parts([one], true).length, 1); assert.ok(Book.parts([one], true)[0].box.h > 100);
});
test("reading time stays sensible", () => {
  assert.equal(Book.seconds([{ words: 540 }]), 180); assert.equal(Book.seconds([{ words: 5 }]), 30); assert.equal(Book.seconds([{ words: 9999 }]), 480);
});
