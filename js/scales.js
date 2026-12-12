// Procedural body scales.
//
// Scales are laid out in body coordinates (s, k):
//   s  runs along the spine in "scale lengths" (0 at the tail tip, increasing toward the head), so scales keep a
//      sensible aspect ratio as the body tapers and stay evenly spaced round bends;
//   k  runs across the body, -1..1 as a fraction of the local half-width (rows stay inside +-.84, the lit bands, so
//      the dark rim of the body still shows).
// Density sets the number of rows across the body (more rows = smaller, denser scales).
const lerp = (a, b, t) => a + (b - a) * t;
// Scales need thousands of colour blends, so they're done on [r, g, b] numbers and only turned into hex once per shape
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const blend = (x, y, t) => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
const hex = c => "#" + ((1 << 24) | (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2])).toString(16).slice(1);
const EDGE = .84;
// px of spine per unit of s, as a multiple of (row height in px); the shapes below are drawn to suit these
const ASPECT = { overlap: 1.1, diamond: 2.2, round: 1, organic: 1.05 };

// b: { path, N, hw, lit, n, step, maxhw, pal, light }; style: none | chevron | overlap | diamond | round | organic; density: 1..10
export function buildScales(b, style, density, rng) {
  const { path, N, hw, lit, n, step, maxhw, pal, light } = b;
  const items = [];
  if (style === "none" || n < 4) return items;
  const off = (i, k) => [path[i][0] + N[i][0] * hw[i] * k, path[i][1] + N[i][1] * hw[i] * k];
  if (style === "chevron" || !ASPECT[style]) { // the original look: a chevron every few points
    const every = Math.max(1, Math.round(4 / density));
    for (let i = 1; i < n - 2; i += every) items.push({ k: "line", pts: [off(i, .8), off(i + 1, 0), off(i, -.8)], line: pal.line + "66", w: 1 });
    return items;
  }

  // Sample the body at a fractional point index f
  const at = f => {
    f = Math.max(0, Math.min(n - 1, f));
    const i = Math.min(n - 2, Math.floor(f)), t = f - i;
    return { x: lerp(path[i][0], path[i + 1][0], t), y: lerp(path[i][1], path[i + 1][1], t), nx: lerp(N[i][0], N[i + 1][0], t), ny: lerp(N[i][1], N[i + 1][1], t),
      hw: lerp(hw[i], hw[i + 1], t), lit: lerp(lit[i], lit[i + 1], t) };
  };
  // Cumulative s at each point; the clamp keeps the thin tail tip from filling up with hundreds of tiny scales
  const R = 2 + Math.round(density), hk = 2 * EDGE / R, S = [0];
  const pxPerS = i => ASPECT[style] * hk * Math.max(hw[i], maxhw * .3);
  for (let i = 1; i < n; i++) S.push(S[i - 1] + step / ((pxPerS(i - 1) + pxPerS(i)) / 2));
  const fOf = s => { // invert S
    if (s <= 0) return 0;
    let lo = 0, hi = n - 1;
    if (s >= S[hi]) return hi;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
    return lo + (s - S[lo]) / ((S[hi] - S[lo]) || 1);
  };
  const map = (s, k) => { // same as at(), inlined: this runs for every vertex of every scale
    const f = fOf(s), i = Math.min(n - 2, Math.floor(f)), t = f - i, P = path[i], Q = path[i + 1], A = N[i], B = N[i + 1];
    const h = (hw[i] + (hw[i + 1] - hw[i]) * t) * k;
    return [P[0] + (Q[0] - P[0]) * t + (A[0] + (B[0] - A[0]) * t) * h, P[1] + (Q[1] - P[1]) * t + (A[1] + (B[1] - A[1]) * t) * h];
  };

  // Colour for a scale centred at (f, k): tail -> head along the body, lightened where the body faces the light
  // (matching the highlight band), darkened toward the rim
  // Returns [fill, highlight] as hex; `lite` is how far the highlight leans toward the belly colour, `jit` an optional
  // [colour, amount] nudge (organic scales)
  const cTail = rgb(pal.tail), cHead = rgb(pal.head), cBelly = rgb(pal.belly), cEdge = rgb(pal.edge);
  const colour = (f, k, lite, jit) => {
    const a = at(f), hl = Math.max(0, 1 - Math.abs(k - .25 * a.lit) / .8), e = Math.abs(k) - .5;
    let c = blend(blend(cTail, cHead, f / (n - 1)), cBelly, .55 * hl * hl);
    if (e > 0) c = blend(c, cEdge, e * 1.6);
    if (jit) c = blend(c, jit[0], jit[1]);
    return [hex(c), hex(blend(c, cBelly, lite))];
  };
  const outline = pal.line + "cc", cLine = rgb(pal.line);
  const shrink = (pts, f, d) => { // scale toward the centroid, then nudge toward the light by d px: a domed highlight
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return pts.map(p => [cx + (p[0] - cx) * f + light[0] * d, cy + (p[1] - cy) * f + light[1] * d]);
  };
  const scales = []; // { s, items } so they can be drawn tail first, head-ward scales overlapping the ones behind them
  const s0 = S[Math.min(1, n - 1)], s1 = S[n - 1];

  // rows: centres across the body. offset: alternate rows shift by half a scale (brick / hex packing)
  const grid = (rows, fn) => rows.forEach((k, r) => {
    for (let s = s0 + (r % 2 ? .5 : 0); s <= s1; s += 1) fn(s, k);
  });
  const rowsCentred = Array.from({ length: R }, (_, r) => -EDGE + hk * (r + .5));

  if (style === "overlap") {
    // Shield-shaped scales: straight base toward the head, rounded free edge toward the tail, 1.5 scale lengths long
    // so each one tucks under its head-ward neighbour, and a bit wider than a row so the rows overlap too
    const L = 1.5;
    grid(rowsCentred, (s, k) => {
      const W = Math.min(hk * .62, EDGE + .04 - Math.abs(k)); // outer rows stay inside the rim
      const f = fOf(s - L / 2), px = hk * at(f).hw;
      if (px < .8) return;
      const pts = [];
      for (let j = 0; j <= 8; j++) { const th = Math.PI * j / 8; pts.push(map(s - L * Math.sin(th), k + W * Math.cos(th))); }
      const [fill, lit] = colour(f, k, .35), it = [{ k: "poly", pts, fill, line: outline, w: 1 }];
      if (px > 3) { // lit dome on the part left showing (s - L .. s - 1; the head-ward neighbour covers the rest)
        const dome = [];
        for (let j = 0; j <= 8; j++) { const th = Math.PI * j / 8; dome.push(map(s - .6 - .7 * Math.sin(th), k + W * .55 * Math.cos(th))); }
        it.push({ k: "poly", pts: shrink(dome, 1, px * .1), fill: lit, line: "", w: 1 });
      }
      scales.push({ s, items: it });
    });
  } else if (style === "diamond") {
    // Rhombi spanning two rows, alternate rows shifted half a column, so they tile edge to edge
    const g = 1, rows = Array.from({ length: R - 1 }, (_, r) => -EDGE + hk * (r + 1));
    grid(rows, (s, k) => {
      const f = fOf(s), px = hk * at(f).hw;
      if (px < .8) return;
      const pts = [map(s + .5 * g, k), map(s, k + hk * g), map(s - .5 * g, k), map(s, k - hk * g)];
      const [fill, lit] = colour(f, k, .35), it = [{ k: "poly", pts, fill, line: outline, w: .8 }];
      if (px > 3) it.push({ k: "poly", pts: shrink(pts, .5, px * .15), fill: lit, line: "", w: 1 });
      scales.push({ s, items: it });
    });
  } else if (style === "round") {
    // Small beads in hex packing, each with a glint toward the light
    grid(rowsCentred, (s, k) => {
      const f = fOf(s), a = at(f), r = .46 * hk * a.hw;
      if (r < .5) return;
      const [x, y] = map(s, k), [fill, lit] = colour(f, k, .45);
      const it = [{ k: "oval", x, y, r, fill, line: r > 2 ? outline : "" }];
      if (r > 1.5) it.push({ k: "oval", x: x + light[0] * r * .35, y: y + light[1] * r * .35, r: r * .45, fill: lit, line: "" });
      scales.push({ s, items: it });
    });
  } else {
    // Organic: hex grid with jittered centres, sizes and outlines, so no two scales match
    grid(rowsCentred, (s, k) => {
      const js = s + (rng() - .5) * .35, jk = k + (rng() - .5) * hk * .35;
      if (Math.abs(jk) > EDGE - hk * .3) return;
      const f = fOf(js), a = at(f), r = .66 * hk * a.hw * (.8 + rng() * .4);
      if (r < .6) return;
      const [x, y] = map(js, jk), m = 5 + Math.floor(rng() * 3), rot = rng() * 6.28, pts = [];
      for (let j = 0; j < m; j++) {
        const ang = rot + (j + (rng() - .5) * .5) * 2 * Math.PI / m, rr = r * (.75 + rng() * .35);
        pts.push([x + Math.cos(ang) * rr, y + Math.sin(ang) * rr]);
      }
      const [fill, lit] = colour(f, jk, .35, [rng() < .5 ? cLine : cBelly, rng() * .12]), it = [{ k: "poly", pts, fill, line: outline, w: .8 }];
      if (r > 2) it.push({ k: "poly", pts: shrink(pts, .45, r * .25), fill: lit, line: "", w: 1 });
      scales.push({ s: js, items: it });
    });
  }
  scales.sort((a, b) => a.s - b.s);
  for (const sc of scales) items.push(...sc.items);
  return items;
}
