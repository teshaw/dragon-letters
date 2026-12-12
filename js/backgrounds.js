// Background scenes drawn behind the dragons. Each is built from shapes (poly / line / oval, z: 0), not an image file,
// so it paints on screen and exports to PNG and SVG with the rest of the scene. Colours and details are seeded, so the
// same seed gives the same background.
import { rngFor } from "./random.js";

export const BACKGROUNDS = [
  { id: "none", name: "Plain" },
  { id: "stone", name: "Stone wall" },
  { id: "night", name: "Night sky" },
  { id: "parchment", name: "Parchment" },
  { id: "sea", name: "Sea" },
  { id: "cavern", name: "Cavern" },
];

const poly = (pts, fill, line = null, w = 1) => ({ k: "poly", pts, fill, line, w, z: 0 });
const stroke = (pts, w, line) => ({ k: "line", pts, w, line, z: 0 });
const dot = (x, y, r, fill) => ({ k: "oval", x, y, r, fill, line: null, z: 0 });
const rect = (x, y, w, h, fill, line = null, lw = 1) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, line, lw);

// Blend two #rrggbb colours (same as color.js mix, kept local so this module stands alone)
const mix = (a, b, t) => {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
const alpha = (c, a) => c + Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, "0");

// Returns { bg, items } for a background id, or null for "none" (the plain page colour)
export function backgroundItems(id, W, H, seed) {
  const rng = rngFor(`${seed}-background`), between = (a, b) => a + (b - a) * rng();
  const m = Math.min(W, H);
  switch (id) {
    case "stone": { // courses of staggered blocks with dark mortar
      const bg = "#3f3c37", u = Math.max(36, m / 7), ch = u * .6, out = [];
      for (let j = 0, y = 0; y < H; j++, y += ch) {
        for (let x = -(j % 2) * u * .55; x < W; x += u * 1.1) {
          const t = between(0, .5);
          out.push(rect(x + 1, y + 1, u * 1.1 - 2, ch - 2, mix("#7a746a", "#2e2b27", t), "#1f1c19", Math.max(1, m * .002)));
        }
      }
      return { bg, items: out };
    }
    case "night": { // deep sky, scattered stars, a crescent moon
      const bg = "#0c1330", out = [], n = Math.round(W * H / 7000);
      for (let i = 0; i < n; i++) out.push(dot(between(0, W), between(0, H), between(.4, 1.6), alpha("#fff6dd", between(.35, 1))));
      for (let i = 0; i < 12; i++) { // a few four-point sparkles
        const x = between(0, W), y = between(0, H), r = between(3, 6) * m / 600;
        out.push(poly([[x, y - r], [x + r * .25, y - r * .25], [x + r, y], [x + r * .25, y + r * .25], [x, y + r], [x - r * .25, y + r * .25], [x - r, y], [x - r * .25, y - r * .25]], alpha("#fff6dd", .9)));
      }
      const mx = W * .82, my = H * .18, mr = m * .08;
      out.push(dot(mx, my, mr, "#f3e7b5"), dot(mx + mr * .45, my - mr * .12, mr * .9, bg));
      return { bg, items: out };
    }
    case "parchment": { // aged paper: foxing spots and a few faint stains
      const bg = "#e9d7a8", out = [], n = Math.round(W * H / 3000);
      for (let i = 0; i < n; i++) out.push(dot(between(0, W), between(0, H), between(.6, 2.6), alpha("#8a5a2a", between(.08, .3))));
      for (let i = 0; i < 5; i++) out.push(dot(between(0, W), between(0, H), m * between(.15, .32), alpha("#b08040", .08)));
      return { bg, items: out };
    }
    case "sea": { // bands of deepening blue with wave crests
      const bg = "#0b2a44", out = [], bands = 12;
      for (let j = 0; j < bands; j++) {
        const y0 = H * j / bands, y1 = H * (j + 1) / bands + 1, t = j / (bands - 1);
        out.push(rect(0, y0, W, y1 - y0, mix("#2a7fa8", "#0b2a44", t)));
      }
      for (let j = 1; j < bands; j++) {
        const y = H * j / bands + H / bands * .3, amp = H / bands * .18, ph = between(0, 6.28), pts = [];
        for (let x = 0; x <= W; x += W / 40) pts.push([x, y + amp * Math.sin(x / W * 12 + ph)]);
        out.push(stroke(pts, Math.max(1, m * .004), alpha("#b9e4f0", .22)));
      }
      return { bg, items: out };
    }
    case "cavern": { // rock faces in shades of violet-grey, with a few embers
      const bg = "#2a2330", out = [], n = Math.max(10, Math.round(W * H / 40000));
      for (let i = 0; i < n; i++) {
        const cx = between(0, W), cy = between(0, H), r = m * between(.12, .3), k = 7 + Math.floor(between(0, 3));
        const pts = Array.from({ length: k }, (_, j) => { const a = j / k * 6.283 + between(-.25, .25), rr = r * between(.6, 1.1); return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; });
        out.push(poly(pts, mix("#3a3142", "#1a1520", rng()), "#0f0c12", Math.max(1, m * .0025)));
      }
      for (let i = 0; i < 20; i++) out.push(dot(between(0, W), between(0, H), between(.8, 2.2), alpha("#ff7a1a", between(.4, .9))));
      return { bg, items: out };
    }
    default: return null;
  }
}
