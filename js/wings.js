import { mix } from "./color.js";
import { chaikin } from "./geometry.js";
import { limb } from "./legs.js";

// Wings: each is anchored along a stretch of the body. Every vertex sits in the body's local frame at its own point on
// that stretch. Bat membranes tuck under the body (z: 0) like the legs; arms, feathers and fins lie over this dragon's
// own body and fade into its skin through a soft, body-coloured swelling, so they read as growing out of it.
export function buildWings(path, T, N, hw, n, pal, unit, step, o) {
  const items = [], under = it => items.push({ ...it, z: 0 }), over = it => items.push(it);
  const hs = o.style === "feather" ? .12 : .09; // bat and fan anchor on a shorter stretch, so bends affect both sides less
  const ia = Math.max(1, n * (o.pos - hs)), ib = Math.min(n - 3, n * (o.pos + hs));
  if (ib - ia < 2) return items;
  const Lw = Math.min(unit * .32, n * step * .5) * o.size;
  const cs = Math.cos(o.sweep), sn = Math.sin(o.sweep);
  const lerp = (a, b, w) => a + (b - a) * w;
  const sides = o.side === "both" ? [1, -1] : o.side === "left" ? [1] : [-1];
  const chord = o.style !== "feather", fc = (ia + ib) / 2, k = .5;
  const at = (f, A) => { const i0 = Math.floor(f), i1 = Math.min(i0 + 1, n - 1), w = f - i0; return [lerp(A[i0][0], A[i1][0], w), lerp(A[i0][1], A[i1][1], w)]; };
  const hwAt = f => lerp(hw[Math.floor(f)], hw[Math.min(Math.floor(f) + 1, n - 1)], f - Math.floor(f));
  const Ca = at(ia, path), Cb = at(ib, path), cl = Math.hypot(Cb[0] - Ca[0], Cb[1] - Ca[1]) || 1;
  const Tc = [(Cb[0] - Ca[0]) / cl, (Cb[1] - Ca[1]) / cl], Nc = [-Tc[1], Tc[0]];
  const bc = mix(pal.tail, pal.head, .5), tint = (c, t) => mix(c, pal.belly, t), veinCol = pal.line + "66";
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], lp = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  const mx = Math.max(...hw);
  for (const s of sides) {
    const pt = (u, out, fwd) => {
      const f = ia + u * (ib - ia), g = f + (fc - f) * k;
      const P = chord ? lp(Ca, Cb, u) : at(f, path), Nn = chord ? Nc : at(g, N), Tt = chord ? Tc : at(g, T);
      const h = hwAt(f) * .7, o2 = out * cs + fwd * sn, f2 = -out * sn + fwd * cs;
      return [P[0] + Nn[0] * s * (h + Lw * o2) + Tt[0] * Lw * f2, P[1] + Nn[1] * s * (h + Lw * o2) + Tt[1] * Lw * f2];
    };
    // root(u) is the point on the real body edge; the membrane attaches there even though bat and fan are built on the chord
    const root = u => {
      if (!chord) return pt(u, 0, 0);
      const f = ia + u * (ib - ia), P = at(f, path), Nn = at(f, N), h = hwAt(f) * .7;
      return [P[0] + Nn[0] * s * h, P[1] + Nn[1] * s * h];
    };
    const add = (p, v) => [p[0] + v[0], p[1] + v[1]];
    const vec = (u, out, fwd) => { const a = pt(u, out, fwd), b = pt(u, 0, 0); return [a[0] - b[0], a[1] - b[1]]; }; // a direction in the wing's frame
    const fOf = u => ia + u * (ib - ia);
    const inBody = (u, k) => { const f = fOf(u), P = at(f, path), Nn = at(f, N), h = hwAt(f) * k; return [P[0] + Nn[0] * s * h, P[1] + Nn[1] * s * h]; };
    // the body's own colour at u (its main band, nudged toward the lit band), for skin that blends into it
    const skin = u => { const t = fOf(u) / (n - 1); return mix(mix(pal.tail, pal.head, t), mix(pal.tailLight, pal.headLight, t), .7); };
    // soft swelling: stacked translucent ellipses, long along the body, densest in the middle, no outline
    const swell = (u, k, ra, rb, col, put = over) => {
      const C = inBody(u, k), f = fOf(u), tv = at(f, T), nv = [at(f, N)[0] * s, at(f, N)[1] * s];
      for (let j = 0; j < 5; j++) {
        const sc = 1 - j * .17, pts = [];
        for (let q = 0; q < 20; q++) { const th = Math.PI * 2 * q / 20, a = Math.cos(th) * ra * sc, b = Math.sin(th) * rb * sc; pts.push([C[0] + tv[0] * a + nv[0] * b, C[1] + tv[1] * a + nv[1] * b]); }
        put({ k: "poly", pts, fill: col + "48", line: "", w: 1 });
      }
    };
    const line = (pts, w = 1.5, col = pal.line, put = over) => put({ k: "line", pts, line: col, w });
    // tapered spar: wide at the root, nearly a point at the tip, outlined
    const spar = (P, Q, wa, wb = 1, put = over, fill = mix(bc, pal.line, .25)) => {
      const dx = Q[0] - P[0], dy = Q[1] - P[1], l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l;
      put({ k: "poly", pts: [[P[0] + px * wa / 2, P[1] + py * wa / 2], [Q[0] + px * wb / 2, Q[1] + py * wb / 2], [Q[0] - px * wb / 2, Q[1] - py * wb / 2], [P[0] - px * wa / 2, P[1] - py * wa / 2]], fill, line: pal.line, w: 1 });
    };
    // membrane: dark rim, then lighter bands toward the body, so it looks thin and lit from behind
    const membrane = (pts, c, base, put) => {
      const shrink = f => pts.map(p => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f]);
      put({ k: "poly", pts, fill: mix(base, pal.line, .35), line: pal.line, w: 2 });
      for (const [f, t] of [[.9, 0], [.66, .22], [.4, .4]]) put({ k: "poly", pts: shrink(f), fill: tint(base, t), line: "", w: 1 });
    };
    const aw = o.limbW || mx * .8; // arm thickness: a two-legged dragon's arm matches its legs

    if (o.style === "feather") {
      // A bird's wing lying over the back: a feathered arm along the leading edge; primaries hang off the hand,
      // secondaries off the forearm; coverts hide the roots and scapulars lap over the body where the wing joins
      const feather = (b, tip, wid, base) => {
        const dx = tip[0] - b[0], dy = tip[1] - b[1], l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l, A = [], L = [], R = [];
        for (let j = 0; j <= 8; j++) {
          const t = j / 8, cx = b[0] + dx * t, cy = b[1] + dy * t, half = wid * Math.sin(Math.PI * Math.pow(t, .75));
          A.push([cx, cy]); L.push([cx + px * half, cy + py * half]); R.push([cx - px * half, cy - py * half]);
        }
        over({ k: "poly", pts: [...L, ...R.slice().reverse()], fill: base, line: pal.line, w: 1.5 });
        const inner = f => A.map((p, j) => [p[0] + (f[j][0] - p[0]) * .55, p[1] + (f[j][1] - p[1]) * .55]);
        over({ k: "poly", pts: [...inner(L), ...inner(R).reverse()], fill: tint(base, .35), line: "", w: 1 }); // lighter inner vane
        if (wid > Lw * .1) for (let j = 1; j <= 6; j++) for (const E of [L, R]) over({ k: "line", pts: [A[j], E[j + 1]], line: veinCol, w: .8 }); // barbs
        over({ k: "line", pts: [b, tip], line: pal.line, w: 1 });
      };
      const S = inBody(.9, .25), E = pt(.95, .32, .06), Wr = pt(.9, .58, .02), H = pt(.85, .8, -.08);
      const arm = chaikin([S, E, Wr, H], 3), at2 = t => arm[Math.min(arm.length - 1, Math.round(t * (arm.length - 1)))];
      const prim = mix(pal.wing, pal.spike, .45), cov = tint(pal.wing, .2);
      for (let j = 6; j >= 0; j--) { // primaries, outermost first so each one tucks under the next
        const t = j / 6, a = .15 + 1 * (1 - t), len = .62 + .22 * t, r = lp(Wr, H, t * .8);
        feather(r, add(r, vec(.85, Math.cos(a) * len, -Math.sin(a) * len)), Lw * .12, j % 2 ? prim : mix(prim, pal.wing, .4));
      }
      for (let j = 6; j >= 0; j--) { // secondaries along the forearm, tertials along the upper arm
        const t = j / 6, r = at2(.15 + .6 * t), a = 1.25 + .25 * (1 - t), len = .72 - .08 * t;
        feather(r, add(r, vec(.6, Math.cos(a) * len, -Math.sin(a) * len)), Lw * .12, j % 2 ? pal.wing : mix(pal.wing, prim, .3));
      }
      for (let j = 7; j >= 0; j--) { const t = j / 7, r = at2(.12 + .8 * t), a = .95 + .45 * (1 - t); feather(r, add(r, vec(.7, Math.cos(a) * .34, -Math.sin(a) * .34)), Lw * .09, cov); } // greater coverts
      // the arm's leading edge: a soft feathered ribbon, thick at the shoulder, with small marginal coverts along it
      const ribL = [], ribR = [];
      arm.forEach((p, j) => {
        const q = arm[Math.min(j + 1, arm.length - 1)], r = arm[Math.max(j - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, t = j / (arm.length - 1), half = aw * (.6 - .42 * t) / 2;
        ribL.push([p[0] - dy / l * half, p[1] + dx / l * half]); ribR.push([p[0] + dy / l * half, p[1] - dx / l * half]);
      });
      over({ k: "poly", pts: [...ribL, ...ribR.reverse()], fill: tint(pal.wing, .3), line: pal.line, w: 1.5 });
      for (let j = 6; j >= 1; j--) { const t = j / 7, r = at2(t), a = 1.15; feather(r, add(r, vec(.8, Math.cos(a) * .15, -Math.sin(a) * .15)), Lw * .06, tint(pal.wing, .4)); } // marginal coverts
      swell(.88, .3, aw * 1.3, aw * .8, skin(.88)); // the shoulder rises out of the back...
      for (let j = 0; j < 5; j++) { // ...and scapulars, rooted near the spine, lap over it and the body edge
        const u = .98 - .13 * j, r = inBody(u, .05), a = 1.25 + .05 * j, len = .3 - .03 * j;
        feather(r, add(r, vec(u, Math.cos(a) * len, -Math.sin(a) * len)), Lw * .07, tint(pal.wing, .25 + .05 * (j % 2)));
      }
    } else if (o.style === "fan") {
      // A fin-like sail lying over the flank: spines rise out of a soft swelling along the body; the leading one is strongest
      const M = 7, tips = [], c = pt(.5, .05, 0), base = u => inBody(u, .7);
      for (let q = 0; q <= M; q++) { const a = -.2 + 1.3 * (1 - q / M); tips.push(pt(q / M, Math.cos(a) * .95, -Math.sin(a) * .95)); }
      const sc = (p, q) => { const m = mid(p, q); return [c[0] + (m[0] - c[0]) * .86, c[1] + (m[1] - c[1]) * .86]; };
      const pts = [base(0)];
      tips.forEach((t, q) => { if (q) pts.push(sc(tips[q - 1], t)); pts.push(t); });
      for (let u = 1; u > .1; u -= .125) pts.push(base(u)); // membrane edge follows the body curve
      membrane(pts, c, pal.wing, over);
      for (const f of [.5, .78]) line(chaikin(tips.map((t, q) => lp(base(q / M), t, f)), 2), 1, veinCol); // cross veins
      tips.forEach((t, q) => spar(inBody(q / M, .55), t, q === M ? aw * .55 : aw * (.22 + .12 * q / M), q === M ? 2 : 1));
      for (let j = 0; j <= 4; j++) { const u = j / 4; swell(u, .78, aw * .9, aw * .35, skin(u)); } // fleshy base along the flank
    } else {
      // Bat: the membrane tucks under the body; the arm is a real limb, built like the legs, that rises out of a
      // shoulder swelling on the back; fingers splay from the wrist and hold the membrane
      const sh = root(.9), S = inBody(.86, .45), el = pt(1, .5, .12), wr = pt(.9, .85, -.1);
      const f1 = pt(.85, 1, -.45), f2 = pt(.5, .95, -.85), f3 = pt(.15, .7, -1.05), rr = root(0), c = pt(.45, .1, -.05);
      const arc = (p, q) => { // scalloped edge that dips toward the wrist, so it stays between the finger bones
        const m = mid(p, q), cp = lp(m, wr, .4);
        return [.2, .4, .6, .8].map(t => [(1 - t) * (1 - t) * p[0] + 2 * (1 - t) * t * cp[0] + t * t * q[0], (1 - t) * (1 - t) * p[1] + 2 * (1 - t) * t * cp[1] + t * t * q[1]]);
      };
      membrane([sh, el, wr, f1, ...arc(f1, f2), f2, ...arc(f2, f3), f3, ...arc(f3, rr), rr, root(.25), root(.5), root(.75)], c, pal.wing, under);
      for (const [p, q] of [[f1, f2], [f2, f3], [f3, rr]]) { // membrane veins in each panel
        const am = arc(p, q)[1];
        for (const [a, b] of [[lp(wr, am, .3), am], [lp(wr, p, .55), am], [lp(wr, q, .55), am]]) line([a, b], 1, veinCol, under);
      }
      [f1, f2, f3].forEach((f, q) => spar(wr, f, aw * (.36 - .06 * q), 1.2, under));
      const arm = [];
      limb(arm, pal, [{ P: S, Q: el, wa: aw * .95, wb: aw * .66, ticks: 3 }, { P: el, Q: wr, wa: aw * .6, wb: aw * .4, ticks: 3 }], [[el, aw * .42], [wr, aw * .32]]);
      arm.forEach(over);
      swell(.84, .6, aw * 1.2, aw * .6, skin(.84)); // shoulder muscle: hides the arm's root and fades into the back
      const dx = wr[0] - el[0], dy = wr[1] - el[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, cw = aw * .14, cl2 = aw * .9;
      over({ k: "poly", pts: [[wr[0] - uy * cw, wr[1] + ux * cw], [wr[0] + ux * cl2, wr[1] + uy * cl2], [wr[0] + uy * cw, wr[1] - ux * cw]], fill: mix(pal.belly, "#ffffff", .35), line: pal.line, w: 1 }); // thumb claw
    }
  }
  return items;
}
