// Manuscript style: a parchment page with a double ruled border, an illuminated panel behind the first letter of each
// word, and flourishes (dividers with leaves and curls) between the lines. The decoration is ordinary scene items
// (poly / line / oval, z: 0), so it paints under the dragons and exports to PNG and SVG with them.
import { MANUSCRIPT as M } from "./color.js";

const poly = (pts, fill, line = null, w = 1) => ({ k: "poly", pts, fill, line, w, z: 0 });
const stroke = (pts, w, line) => ({ k: "line", pts, w, line, z: 0 });
const dot = (x, y, r, fill) => ({ k: "oval", x, y, r, fill, line: null, z: 0 });
const closed = pts => [...pts, pts[0]];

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

// A rounded rectangle as an open outline (its first point is at the top edge, after the top-left corner)
const roundRect = (x, y, w, h, r) => {
  const pts = [];
  for (const [cx, cy, a0] of [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]])
    for (let i = 0; i <= 6; i++) { const a = a0 + i / 6 * Math.PI / 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
};

// A divider between two lines: a gold diamond at the centre, a wavy rule running out each side to a curl, a leaf pair
// and a dot at each end
function divider(cx, cy, half, unit) {
  const s = unit * .11, a = unit * .07, lw = Math.max(.8, unit * .02), out = [];
  out.push(poly([[cx, cy - s], [cx + s, cy], [cx, cy + s], [cx - s, cy]], M.gold, M.ink, lw));
  for (const d of [1, -1]) {
    const x1 = cx + d * half;
    out.push(stroke(bez([cx + d * s * 1.8, cy], [cx + d * half * .35, cy - a], [cx + d * half * .65, cy + a], [x1, cy], 24), lw * 1.2, M.ink));
    out.push(stroke(curlAt(x1, cy, unit * .09, -d, d > 0 ? 0 : Math.PI), lw, M.ink));
    out.push(dot(x1 + d * unit * .18, cy, unit * .035, M.red));
    const lx = cx + d * half * .55;
    out.push(leaf(lx, cy, d > 0 ? -Math.PI / 3 : -2 * Math.PI / 3, unit * .24, unit * .06, M.gold, M.ink));
    out.push(leaf(lx, cy, d > 0 ? Math.PI / 3 : 2 * Math.PI / 3, unit * .24, unit * .06, M.gold, M.ink));
  }
  return out;
}

// The page furniture: { W, H } page size in page units, unit the letter height, top and pitch the line layout,
// rows the { x0, w, y0 } of each line, starts the { x, y, w } box of each word's first letter.
export function manuscriptItems({ W, H, unit, top, pitch, rows, starts }) {
  const out = [], b = Math.max(1.5, Math.min(W, H) * .004), m = Math.max(6, Math.min(W, H) * .025), inner = m + b * 5;
  // double ruled border: a heavy ink rule and a thin red rule inside it, a gold diamond at the middle of each side
  out.push(stroke(closed([[m, m], [W - m, m], [W - m, H - m], [m, H - m]]), b * 1.6, M.ink));
  out.push(stroke(closed([[inner, inner], [W - inner, inner], [W - inner, H - inner], [inner, H - inner]]), b * .7, M.red));
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [W - m, H - m, -1, -1], [m, H - m, 1, -1]]) {
    const R = b * 12; // a curl sits in each corner of the border
    out.push(stroke(curlAt(x + sx * R, y + sy * R - R * .3, b * 3.6, sx * sy), b * .8, M.ink));
    out.push(dot(x + sx * R * .45, y + sy * R * .45, b * 1.6, M.gold));
  }
  const g = b * 4.5;
  for (const [x, y] of [[W / 2, m], [W / 2, H - m], [m, H / 2], [W - m, H / 2]])
    out.push(poly([[x, y - g], [x + g, y], [x, y + g], [x - g, y]], M.gold, M.ink, b * .7));

  // an illuminated panel behind each word's first letter: gold field, ink edge, red inner rule, a curl off its corner
  for (const s of starts) {
    const pad = unit * .2, L = s.x - pad, T = s.y - pad, PW = s.w + 2 * pad, PH = unit + 2 * pad, r = pad * 1.1;
    out.push(poly(roundRect(L, T, PW, PH, r), M.gold, M.ink, Math.max(1, unit * .025)));
    out.push(stroke(closed(roundRect(L + pad * .35, T + pad * .35, PW - pad * .7, PH - pad * .7, r * .6)), Math.max(.8, unit * .02), M.red));
    out.push(stroke(curlAt(L + PW, T, pad * .35, -1, -Math.PI / 2), Math.max(.8, unit * .02), M.ink));
  }

  // dividers above the first line, between the lines, and below the last one
  const half = Math.max(unit * 1.6, Math.max(...rows.map(r => r.w)) * .3);
  for (let i = 0; i <= rows.length; i++) out.push(...divider(W / 2, top + i * pitch - (pitch - unit) / 2, half, unit));
  return out;
}
