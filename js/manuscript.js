// Manuscript style: a parchment page with a dragon-spine border, an illuminated panel behind the first letter of each
// word, and wing-pair dividers between the lines. Ornaments are dragon parts (wings, spines, scales), not plant
// scrollwork. Every colour is derived from the dragon theme (see manuscriptPage), so the page matches the dragons.
// The decoration is ordinary scene items (poly / line / oval, z: 0), so it paints under the dragons and exports with them.
import { makePalette, mix } from "./color.js";
import { rngFor } from "./random.js";

const poly = (pts, fill, line = null, w = 1) => ({ k: "poly", pts, fill, line, w, z: 0 });
const stroke = (pts, w, line) => ({ k: "line", pts, w, line, z: 0 });
const dot = (x, y, r, fill) => ({ k: "oval", x, y, r, fill, line: null, z: 0 });
const closed = pts => [...pts, pts[0]];

// Page colours for a theme. Parchment is tinted toward the theme's wing hue; the panel field is a pale wash of it; the
// ink is the theme's outline colour made darker; gold leaf is warmed toward the theme's spike colour; the accent is the
// spike colour darkened toward the outline, so rules and wings stay visible on the pale page.
export function manuscriptPage(theme, seed, custom) {
  const p = makePalette(theme, 0, rngFor(seed)(), custom);
  const field = mix(p.wing, "#fff8e6", .78), ink = mix(p.line, "#1a120b", .3);
  // the accent darkens toward the ink until it reads against the field (pale themes such as Ice start too light)
  let accent = mix(p.spike, p.line, .4);
  for (let t = 0; t <= 1 && contrast(accent, field) < 3; t += .05) accent = mix(accent, ink, .05);
  return { bg: mix("#f1e3c0", p.wing, .08), field, ink, gold: mix("#d9a929", p.spike, .2), accent };
}

// WCAG contrast ratio between two #rrggbb colours
const luminance = h => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
};
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

// A rounded rectangle as an open outline (its first point is at the top edge, after the top-left corner)
const roundRect = (x, y, w, h, r) => {
  const pts = [];
  for (const [cx, cy, a0] of [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]])
    for (let i = 0; i <= 6; i++) { const a = a0 + i / 6 * Math.PI / 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
};

// A spine: a triangle whose base is centred on (x, y) and whose tip points along angle a
const spike = (x, y, a, len, wid, fill, line, lw = .6) => {
  const c = Math.cos(a), s = Math.sin(a);
  return poly([[x - s * wid / 2, y + c * wid / 2], [x + c * len, y + s * len], [x + s * wid / 2, y - c * wid / 2]], fill, line, lw);
};

// A bat wing rooted at (x, y), reaching up and out (dir = 1 right, -1 left), size in page units. Its trailing edge is
// scalloped between the finger tips, as on the dragons' wings.
const WING = [[0, 0], [.25, -.22], [.55, -.55], [1, -.6], [.78, -.22], [.6, -.32], [.45, -.14], [.22, -.2]];
const wing = (x, y, size, dir, fill, line, lw) => poly(WING.map(([u, v]) => [x + dir * u * size, y + v * size]), fill, line, lw);

// Dragon-scale texture: rows of small arcs, each row offset by half a scale
const scales = (x0, y0, x1, y1, r, color, lw) => {
  const out = [];
  for (let row = 0, y = y0; y <= y1; row++, y += r * .9)
    for (let x = x0 + (row % 2) * r; x <= x1; x += 2 * r)
      out.push(stroke(Array.from({ length: 7 }, (_, i) => { const a = Math.PI * i / 6; return [x + r * Math.cos(a), y + r * Math.sin(a)]; }), lw, color));
  return out;
};

// Spines along a rectangle's edges: a row of small teeth pointing inward, like a dragon's back
const teeth = (x0, y0, x1, y1, step, amp, fill, line, lw) => {
  const out = [];
  const edges = [[x0, y0, x1, y0, 0, 1], [x1, y0, x1, y1, -1, 0], [x1, y1, x0, y1, 0, -1], [x0, y1, x0, y0, 1, 0]]; // from, to, inward normal
  for (const [ax, ay, bx, by, nx, ny] of edges) {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    const P = t => [ax + (bx - ax) * t, ay + (by - ay) * t];
    for (let k = 0; k < n; k++) {
      const [mx, my] = P((k + .5) / n);
      out.push(poly([P(k / n), [mx + nx * amp, my + ny * amp], P((k + 1) / n)], fill, line, lw));
    }
  }
  return out;
};

// A divider between two lines: hairline rules running out each side, each ending in a spine, a pair of wings at the
// centre and a gold gem between them
function divider(cx, cy, half, unit, page) {
  const lw = Math.max(.8, unit * .02), out = [];
  for (const d of [1, -1]) {
    out.push(stroke([[cx + d * unit * .3, cy], [cx + d * half, cy]], lw, page.ink));
    out.push(spike(cx + d * half, cy, d > 0 ? 0 : Math.PI, unit * .14, unit * .1, page.gold, page.ink, lw));
    out.push(wing(cx + d * unit * .08, cy + unit * .02, unit * .34, d, page.accent, page.ink, lw));
  }
  const s = unit * .09;
  out.push(poly([[cx, cy - s], [cx + s * .7, cy], [cx, cy + s], [cx - s * .7, cy]], page.gold, page.ink, lw));
  return out;
}

// The page furniture: { W, H } page size in page units, unit the letter height, top and pitch the line layout,
// rows the { x0, w, y0 } of each line, starts the { x, y, w } box of each word's first letter, page the manuscriptPage colours.
export function manuscriptItems({ W, H, unit, top, pitch, rows, starts, page }) {
  const out = [], b = Math.max(1.5, Math.min(W, H) * .004), m = Math.max(6, Math.min(W, H) * .025);
  const rect = inset => closed([[m + inset, m + inset], [W - m - inset, m + inset], [W - m - inset, H - m - inset], [m + inset, H - m - inset]]);
  // border: heavy ink rule, gold band, a row of spines pointing inward, thin ink rule
  out.push(stroke(rect(0), b * 1.8, page.ink));
  out.push(stroke(rect(b * 2.6), b * 1.3, page.gold));
  out.push(...teeth(m + b * 3.4, m + b * 3.4, W - m - b * 3.4, H - m - b * 3.4, b * 4.4, b * 2.2, page.accent, page.ink, b * .4));
  out.push(stroke(rect(b * 6.4), b * .6, page.ink));
  // a spine in each corner, pointing out of the page, and a gold gem on the middle of each side
  const corners = [[m, m, -3 * Math.PI / 4], [W - m, m, -Math.PI / 4], [W - m, H - m, Math.PI / 4], [m, H - m, 3 * Math.PI / 4]];
  for (const [x, y, a] of corners) out.push(spike(x, y, a, b * 9, b * 4.5, page.gold, page.ink, b * .7));
  for (const [x, y] of [[W / 2, m + b * 2.6], [W / 2, H - m - b * 2.6], [m + b * 2.6, H / 2], [W - m - b * 2.6, H / 2]]) {
    const g = b * 3.2;
    out.push(poly([[x, y - g], [x + g, y], [x, y + g], [x - g, y]], page.gold, page.ink, b * .7));
  }

  // an illuminated panel behind each word's first letter: gold frame with spines at its corners, a pale field with a
  // dragon-scale texture, and an accent rule inside
  for (const s of starts) {
    const pad = unit * .2, L = s.x - pad, T = s.y - pad, PW = s.w + 2 * pad, PH = unit + 2 * pad, r = pad * 1.1;
    const lw = Math.max(.8, unit * .02), fi = pad * .42; // fi: inset of the field from the outer edge
    out.push(poly(roundRect(L, T, PW, PH, r), page.gold, page.ink, Math.max(1, unit * .025)));
    out.push(poly(roundRect(L + fi, T + fi, PW - 2 * fi, PH - 2 * fi, r * .6), page.field, page.accent, lw));
    out.push(...scales(L + fi + pad * .1, T + fi + pad * .1, L + PW - fi - pad * .1, T + PH - fi - pad * .1, Math.max(2, unit * .09), page.accent + "70", Math.max(.5, unit * .012)));
    for (const [x, y, a] of [[L, T, -3 * Math.PI / 4], [L + PW, T, -Math.PI / 4], [L + PW, T + PH, Math.PI / 4], [L, T + PH, 3 * Math.PI / 4]])
      out.push(spike(x, y, a, pad * .75, pad * .45, page.gold, page.ink, lw));
  }

  // dividers above the first line, between the lines, and below the last one
  const half = Math.max(unit * 1.6, Math.max(...rows.map(r => r.w)) * .3);
  for (let i = 0; i <= rows.length; i++) out.push(...divider(W / 2, top + i * pitch - (pitch - unit) / 2, half, unit, page));
  return out;
}
