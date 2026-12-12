// Manuscript style: a parchment page with a three-band border, an illuminated panel behind the first letter of each
// word, and dividers between the lines. Every colour is derived from the dragon theme (see manuscriptPage), so the
// page, ink and gold leaf match the dragons. The decoration is ordinary scene items (poly / line / oval, z: 0), so it
// paints under the dragons and exports to PNG and SVG with them.
import { makePalette, mix } from "./color.js";
import { rngFor } from "./random.js";

const poly = (pts, fill, line = null, w = 1) => ({ k: "poly", pts, fill, line, w, z: 0 });
const stroke = (pts, w, line) => ({ k: "line", pts, w, line, z: 0 });
const dot = (x, y, r, fill) => ({ k: "oval", x, y, r, fill, line: null, z: 0 });
const closed = pts => [...pts, pts[0]];

// Page colours for a theme. Parchment is tinted toward the theme's wing hue; the panel field is a pale wash of it; the
// ink is the theme's outline colour made darker; gold leaf is warmed toward the theme's spike colour; the accent is the
// spike colour darkened toward the outline, so rules and rosettes stay visible on the pale page.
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

// Points along a cubic Bézier from p0 to p3
const bez = (p0, p1, p2, p3, n = 16) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
});

// A spiral curl whose first point is (x, y); it winds `turns` times around a centre and tightens as it goes
const curlAt = (x, y, r, dir = 1, start = 0, turns = 1.25, n = 28) => {
  const cx = x - r * Math.cos(start), cy = y - r * Math.sin(start);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = start + dir * t * turns * 2 * Math.PI, rr = r * (1 - .75 * t);
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  });
};

// A pointed leaf from base (x, y) along angle a
const leaf = (x, y, a, L, hw, fill, line) => {
  const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + u * c - v * s, y + u * s + v * c];
  const up = bez(P(0, 0), P(L * .3, hw * 1.5), P(L * .8, hw * 1.2), P(L, 0), 12);
  const down = bez(P(L, 0), P(L * .8, -hw * 1.2), P(L * .3, -hw * 1.5), P(0, 0), 12);
  return poly([...up, ...down.slice(1)], fill, line, Math.max(.6, hw * .25));
};

// A six-petalled rosette with a centre boss
const fleuron = (cx, cy, r, petal, edge, boss) => {
  const out = [];
  for (let k = 0; k < 6; k++) out.push(leaf(cx, cy, k * Math.PI / 3, r, r * .3, petal, edge));
  out.push(dot(cx, cy, r * .3, boss));
  return out;
};

// A rounded rectangle as an open outline (its first point is at the top edge, after the top-left corner)
const roundRect = (x, y, w, h, r) => {
  const pts = [];
  for (const [cx, cy, a0] of [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]])
    for (let i = 0; i <= 6; i++) { const a = a0 + i / 6 * Math.PI / 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
};

// Dots spaced evenly along a rectangle's edges, skipping the corner zones
const rectDots = (x0, y0, x1, y1, gap, skip, r, fill) => {
  const out = [], pts = [];
  for (let x = x0 + skip; x <= x1 - skip; x += gap) { pts.push([x, y0], [x, y1]); }
  for (let y = y0 + skip; y <= y1 - skip; y += gap) { pts.push([x0, y], [x1, y]); }
  for (const [x, y] of pts) out.push(dot(x, y, r, fill));
  return out;
};

// A divider between two lines: a fleuron at the centre, a wavy rule running out each side to a curl, a pair of leaves
// and a dot at each end
function divider(cx, cy, half, unit, page) {
  const lw = Math.max(.8, unit * .02), out = [];
  out.push(...fleuron(cx, cy, unit * .13, page.accent, page.ink, page.gold));
  for (const d of [1, -1]) {
    const x1 = cx + d * half, a = unit * .07;
    out.push(stroke(bez([cx + d * unit * .25, cy], [cx + d * half * .35, cy - a], [cx + d * half * .65, cy + a], [x1, cy], 24), lw * 1.2, page.ink));
    out.push(stroke(curlAt(x1, cy, unit * .09, -d, d > 0 ? 0 : Math.PI), lw, page.ink));
    out.push(dot(x1 + d * unit * .18, cy, unit * .035, page.accent));
    const lx = cx + d * half * .55;
    out.push(leaf(lx, cy, d > 0 ? -Math.PI / 3 : -2 * Math.PI / 3, unit * .24, unit * .06, page.field, page.ink));
    out.push(leaf(lx, cy, d > 0 ? Math.PI / 3 : 2 * Math.PI / 3, unit * .24, unit * .06, page.field, page.ink));
  }
  return out;
}

// The page furniture: { W, H } page size in page units, unit the letter height, top and pitch the line layout,
// rows the { x0, w, y0 } of each line, starts the { x, y, w } box of each word's first letter, page the manuscriptPage colours.
export function manuscriptItems({ W, H, unit, top, pitch, rows, starts, page }) {
  const out = [], b = Math.max(1.5, Math.min(W, H) * .004), m = Math.max(6, Math.min(W, H) * .025);
  const rule = (inset, w, line) => stroke(closed([[m + inset, m + inset], [W - m - inset, m + inset], [W - m - inset, H - m - inset], [m + inset, H - m - inset]]), w, line);
  // three bands: heavy ink, gold, thin ink; then a row of dots inside them
  out.push(rule(0, b * 1.8, page.ink));
  out.push(rule(b * 2.6, b * 1.3, page.gold));
  out.push(rule(b * 4.6, b * .6, page.ink));
  const corner = b * 12;
  out.push(...rectDots(m + b * 7.4, m + b * 7.4, W - m - b * 7.4, H - m - b * 7.4, b * 3.2, corner - b * 7.4, b * .55, page.accent));
  for (const [x, y] of [[m + corner, m + corner], [W - m - corner, m + corner], [W - m - corner, H - m - corner], [m + corner, H - m - corner]])
    out.push(...fleuron(x, y, b * 4.2, page.accent, page.ink, page.gold));
  for (const [x, y] of [[W / 2, m + b * 2.6], [W / 2, H - m - b * 2.6], [m + b * 2.6, H / 2], [W - m - b * 2.6, H / 2]]) {
    const g = b * 3.4; // a gold diamond on the middle of each side
    out.push(poly([[x, y - g], [x + g, y], [x, y + g], [x - g, y]], page.gold, page.ink, b * .7));
  }

  // an illuminated panel behind each word's first letter: gold leaf frame, a pale field with punched gold dots,
  // an accent rule, and a rosette at each corner
  for (const s of starts) {
    const pad = unit * .2, L = s.x - pad, T = s.y - pad, PW = s.w + 2 * pad, PH = unit + 2 * pad, r = pad * 1.1;
    const lw = Math.max(.8, unit * .02), fi = pad * .42; // fi: inset of the field from the outer edge
    out.push(poly(roundRect(L, T, PW, PH, r), page.gold, page.ink, Math.max(1, unit * .025)));
    out.push(stroke(closed(roundRect(L + pad * .2, T + pad * .2, PW - pad * .4, PH - pad * .4, r * .8)), lw * .7, page.ink));
    out.push(poly(roundRect(L + fi, T + fi, PW - 2 * fi, PH - 2 * fi, r * .6), page.field, page.accent, lw));
    const gap = Math.max(3, unit * .13), inner = fi + pad * .18, gold = page.gold + "a0";
    for (let y = T + inner; y <= T + PH - inner; y += gap)
      for (let x = L + inner; x <= L + PW - inner; x += gap) out.push(dot(x, y, Math.max(.6, unit * .02), gold));
    for (const [x, y] of [[L + fi, T + fi], [L + PW - fi, T + fi], [L + PW - fi, T + PH - fi], [L + fi, T + PH - fi]])
      out.push(...fleuron(x, y, pad * .3, page.accent, page.ink, page.gold));
  }

  // dividers above the first line, between the lines, and below the last one
  const half = Math.max(unit * 1.6, Math.max(...rows.map(r => r.w)) * .3);
  for (let i = 0; i <= rows.length; i++) out.push(...divider(W / 2, top + i * pitch - (pitch - unit) / 2, half, unit, page));
  return out;
}
