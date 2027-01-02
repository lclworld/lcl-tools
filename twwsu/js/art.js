/* TWWSU drawings: small line icons, and the leaves, blossoms and heart behind the cards. */
window.Art = (function () {
  "use strict";
  const ICON = {
    words: '<path d="M5 19C5 10 10 5 20 5c0 10-5 15-13 14M5 21c1-5 4-8 8-10"/>', confess: '<path d="M4 12h1M8 8v8M12 5v14M16 8v8M20 11v2"/>',
    mind: '<path d="M12 20c-5-3-8-6-8-10a4.300 4.300 0 0 1 8-2 4.300 4.300 0 0 1 8 2c0 4-3 7-8 10z"/>', body: '<path d="M3 12h4l2.500-6 4 12 2.500-6h5"/>',
    stock: '<path d="M4 9h16l-1.500 11h-13zM8 9l3-5M16 9l-3-5M10 13v3M14 13v3"/>', house: '<path d="M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5"/>', home: '<path d="M12 21v-9M12 12c-4 0-6-2-6-6 4 0 6 2 6 6zM12 15c4 0 6-2 6-6-4 0-6 2-6 6z"/>', people: '<circle cx="9" cy="9" r="3.500"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 6a3.500 3.500 0 0 1 0 6.500M18 15c2 .7 3 2.500 3 5"/>',
    gifts: '<path d="M4 9h16v4H4zM5.500 13v8h13v-8M12 9v12M12 9c-4 0-5-5-2-5 2 0 2 3 2 5zM12 9c4 0 5-5 2-5-2 0-2 3-2 5z"/>', money: '<circle cx="12" cy="12" r="8"/><path d="M14.500 9.500c-2-2-5-.8-5 2.500s3 4.500 5 2.500M12 7v10"/>',
    work: '<path d="M6 4v5a4 4 0 0 0 8 0V4M10 13v2a5 5 0 0 0 9 2M19 12.500v1"/><circle cx="19" cy="11" r="2"/>'
  };
  const petals = (n, rx, ry, d) => Array.from({ length: n }, (_, i) => `<ellipse cx="60" cy="${60 - d}" rx="${rx}" ry="${ry}" transform="rotate(${360 / n * i} 60 60)"/>`).join("");
  const SHAPE = {
    bloom: petals(5, 20, 27, 28), daisy: petals(9, 10, 27, 31),
    heart: '<path d="M60 110C20 82 6 60 6 38 6 18 20 8 34 8c12 0 21 7 26 17C65 15 74 8 86 8c14 0 28 10 28 30 0 22-14 44-54 72z"/>',
    sprig: '<path d="M57 116c-2-34 4-66 26-104l5 3C68 52 62 84 63 116z"/>' + [[40, 92, -58], [84, 86, 52], [45, 62, -50], [94, 54, 58], [58, 32, -38]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="21" transform="rotate(${r} ${x} ${y})"/>`).join("")
  };
  const OF = { words: "sprig", confess: "heart", mind: "heart", body: "bloom", home: "sprig", house: "bloom", stock: "daisy", people: "heart", gifts: "daisy", money: "daisy" };
  return {
    icon: (n) => `<svg aria-hidden="true" viewBox="0 0 24 24">${ICON[n] || ""}</svg>`,
    shape: (n) => SHAPE[n] ? `<svg class="shape" aria-hidden="true" viewBox="0 0 120 120">${SHAPE[n]}</svg>` : "",
    of: (a) => OF[a] || ""
  };
})();
