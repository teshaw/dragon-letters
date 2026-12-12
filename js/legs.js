import { mix } from "./color.js";

// Legs: thigh sweeps out and back, shin forward, a fan of claws at the foot.
// legSpecs fixes the pose of each leg; legItems turns a spec into shapes for a moment in time t (t = 0 is at rest).
export const LEGS = { drake: [.74, .26], wyvern: [.3], eastern: [.72, .28] };
export function legSpecs(path, T, N, hw, n, pal, maxhw, rng, u, kind) {
  const i = Math.max(1, Math.min(n - 2, Math.round(u * (n - 1)))), L = maxhw * (kind === "eastern" ? 2.4 : 3.2), base = rng() * 6.28;
  return [1, -1].map(s => ({
    pal, maxhw, kind, ph: base + (s > 0 ? 0 : Math.PI), claws: kind === "eastern" ? 4 : 3,
    R: [path[i][0] + N[i][0] * s * hw[i] * .7, path[i][1] + N[i][1] * s * hw[i] * .7],
    n: [N[i][0] * s, N[i][1] * s], t: T[i],
    a1: .55 + rng() * .25, a2: .5 + rng() * .3, L1: L * (.5 + rng() * .1), L2: L * (.42 + rng() * .1),
  }));
}
export function legItems(sp, t) {
  const [nx, ny] = sp.n, [tx, ty] = sp.t, R = sp.R, { pal, maxhw } = sp;
  const sw = t ? Math.sin(t * 2.2 + sp.ph) : 0, a1 = sp.a1 + .16 * sw, a2 = sp.a2 - .24 * sw;
  const d1 = [nx * Math.cos(a1) - tx * Math.sin(a1), ny * Math.cos(a1) - ty * Math.sin(a1)];
  const K = [R[0] + d1[0] * sp.L1, R[1] + d1[1] * sp.L1];
  const d2 = [nx * Math.cos(a2) + tx * Math.sin(a2), ny * Math.cos(a2) + ty * Math.sin(a2)];
  const A = [K[0] + d2[0] * sp.L2, K[1] + d2[1] * sp.L2];
  const w0 = maxhw * .95, w1 = maxhw * .68, w2 = maxhw * .42; // thigh tapers to the knee, shin to the ankle
  const clawFill = mix(pal.belly, "#ffffff", .35), items = [], cl = maxhw * .9, cw = maxhw * .17;
  for (let c = 0; c < sp.claws; c++) { // claws first, so the toes tuck under the foot
    const ang = (c - (sp.claws - 1) / 2) * .55, ca = Math.cos(ang), sa = Math.sin(ang);
    const dx = d2[0] * ca - d2[1] * sa, dy = d2[0] * sa + d2[1] * ca;
    items.push({ k: "poly", pts: [[A[0] - dy * cw, A[1] + dx * cw], [A[0] + dx * cl * .55 + dy * cw * .5, A[1] + dy * cl * .55 - dx * cw * .5], [A[0] + dx * cl, A[1] + dy * cl], [A[0] + dy * cw, A[1] - dx * cw]], fill: clawFill, line: pal.line, w: 1 });
  }
  limb(items, pal, [{ P: R, Q: K, wa: w0, wb: w1, ticks: 4 }, { P: K, Q: A, wa: w1 * .9, wb: w2, ticks: 3 }], [[K, w1 * .62], [A, w2 * .78]]);
  return items;
}

const quad = (P, Q, wa, wb, grow = 0) => {
  const dx = Q[0] - P[0], dy = Q[1] - P[1], l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l, a = (wa + grow) / 2, b = (wb + grow) / 2;
  return [[P[0] + px * a, P[1] + py * a], [Q[0] + px * b, Q[1] + py * b], [Q[0] - px * b, Q[1] - py * b], [P[0] - px * a, P[1] - py * a]];
};
// A jointed limb (leg or wing arm): tapered segments { P, Q, wa, wb, ticks } and round joints [point, radius].
// Silhouette outline first, then fills on top so the joints stay seamless; then a sheen and scale chevrons toward the end.
export function limb(items, pal, segs, joints) {
  const fill = mix(pal.tail, pal.head, .5), lite = mix(fill, pal.belly, .5);
  for (const s of segs) items.push({ k: "poly", pts: quad(s.P, s.Q, s.wa, s.wb, 3), fill: pal.line, line: pal.line, w: 1 });
  for (const [P, r] of joints) items.push({ k: "oval", x: P[0], y: P[1], r: r + 1.5, fill: pal.line, line: "" });
  for (const s of segs) items.push({ k: "poly", pts: quad(s.P, s.Q, s.wa, s.wb), fill, line: "", w: 1 });
  for (const [P, r] of joints) items.push({ k: "oval", x: P[0], y: P[1], r, fill, line: "" });
  for (const s of segs) items.push({ k: "line", pts: [s.P, s.Q], line: lite, w: s.wb * .33 });
  for (const s of segs) {
    const dx = s.Q[0] - s.P[0], dy = s.Q[1] - s.P[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, px = -uy, py = ux;
    for (let k = 1; k <= s.ticks; k++) {
      const f = (k - .3) / s.ticks, wd = (s.wa + (s.wb - s.wa) * f) * .4, cx = s.P[0] + dx * f, cy = s.P[1] + dy * f;
      items.push({ k: "line", pts: [[cx - px * wd - ux * wd * .5, cy - py * wd - uy * wd * .5], [cx + ux * wd * .45, cy + uy * wd * .45], [cx + px * wd - ux * wd * .5, cy + py * wd - uy * wd * .5]], line: pal.line + "88", w: 1 });
    }
  }
}
