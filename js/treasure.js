// Punctuation is drawn as hoard items instead of dragons: "." a small treasure chest, "," a single coin, "!" a tall
// stack of coins, "?" a bag of gold. Shapes use the letters' unit box (x scaled by the glyph width, y 0..1 from the top
// of the line), so they sit on the baseline and scale with the text.
const GOLD = "#e9b631", GOLD_DARK = "#8c5d12", GOLD_LIGHT = "#fff0a0", WOOD = "#7a4a22", WOOD_DARK = "#4a2a10";

// w: glyph width in letter widths; draw(P, pal) returns shapes, where P(x, y) maps glyph coordinates to the page
export const TREASURE = {
  ".": { w: .5, draw: (P, pal) => chest(P, pal) },
  ",": { w: .3, draw: (P, pal) => coins(P, pal, 1) },
  "!": { w: .34, draw: (P, pal) => coins(P, pal, 4) },
  "?": { w: .62, draw: (P, pal) => bag(P, pal) },
};

// an ellipse as a polygon, centred at (cx, cy) with radii rx, ry
const ellipse = (P, cx, cy, rx, ry) => Array.from({ length: 20 }, (_, j) => { const a = Math.PI * 2 * j / 20; return P(cx + rx * Math.cos(a), cy + ry * Math.sin(a)); });

function chest(P, pal) {
  const out = [], line = pal.line, rect = (x0, y0, x1, y1) => [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)];
  for (const [x, y, r] of [[.3, .5, .08], [.52, .47, .09], [.72, .52, .07]]) { const c = P(x, y); out.push({ k: "oval", x: c[0], y: c[1], r, fill: GOLD, line }); } // coins spilling from the lid
  out.push({ k: "poly", pts: rect(.06, .66, .94, 1), fill: WOOD, line, w: 1.4 }); // body
  const lid = []; for (let j = 0; j <= 8; j++) { const a = Math.PI * (1 - j / 8); lid.push(P(.5 - .44 * Math.cos(a), .66 - .2 * Math.sin(a))); } // domed lid
  out.push({ k: "poly", pts: lid, fill: WOOD, line, w: 1.4 });
  out.push({ k: "line", pts: [P(.5, .47), P(.5, 1)], line: WOOD_DARK, w: 1.2 }); // lid seam
  for (const x of [.2, .8]) out.push({ k: "poly", pts: rect(x - .05, .66, x + .05, 1), fill: GOLD_DARK, line: "", w: 1 }); // iron bands
  out.push({ k: "poly", pts: rect(.44, .72, .56, .9), fill: GOLD, line, w: 1.2 }); // lock
  const k = P(.5, .8); out.push({ k: "oval", x: k[0], y: k[1], r: 1.4, fill: WOOD_DARK, line: "" });
  return out;
}

function coins(P, pal, count) { // a stack of coins, each a flattened disc with a bright highlight
  const out = [];
  for (let j = 0; j < count; j++) {
    const cy = count === 1 ? .82 : .86 - j * .21;
    out.push({ k: "poly", pts: ellipse(P, .5, cy, .34, .11), fill: GOLD_DARK, line: pal.line, w: 1.2 });
    out.push({ k: "poly", pts: ellipse(P, .5, cy - .03, .3, .08), fill: GOLD, line: "", w: 1 });
    out.push({ k: "poly", pts: ellipse(P, .42, cy - .05, .12, .03), fill: GOLD_LIGHT, line: "", w: 1 });
  }
  return out;
}

function bag(P, pal) {
  const out = [];
  out.push({ k: "poly", pts: ellipse(P, .5, .66, .42, .32), fill: GOLD_DARK, line: pal.line, w: 1.4 }); // round sack
  out.push({ k: "poly", pts: ellipse(P, .42, .62, .14, .12), fill: GOLD, line: "", w: 1 }); // sheen
  out.push({ k: "poly", pts: [P(.36, .4), P(.64, .4), P(.58, .2), P(.42, .2)], fill: WOOD, line: pal.line, w: 1.2 }); // gathered neck
  out.push({ k: "line", pts: [P(.3, .34), P(.7, .34)], line: WOOD_DARK, w: 1.8 }); // drawstring
  return out;
}
