import { mix } from "./color.js";
import { chaikin } from "./geometry.js";

// Wings: each is anchored along a stretch of the body, with a shoulder bulge and arm bone drawn over the body edge
// where it joins. Every vertex sits in the body's local frame at its own point on that stretch.
export function buildWings(path, T, N, hw, n, pal, unit, step, o) {
  const items = [], top = it => items.push({ ...it, z: 2 }); // z: 2 = drawn over the bodies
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
  const hmid = hwAt(fc);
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
    const line = (pts, w = 1.5, col = pal.line) => items.push({ k: "line", pts, line: col, w });
    const rod = (P, Q, w) => { line([P, Q], w + 1.8); line([P, Q], w, mix(bc, pal.line, .3)); };
    // membrane: dark rim, then lighter bands toward the body, so it looks thin and lit from behind
    const membrane = (pts, c, base) => {
      const shrink = f => pts.map(p => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f]);
      items.push({ k: "poly", pts, fill: mix(base, pal.line, .35), line: pal.line, w: 2 });
      for (const [f, t] of [[.9, 0], [.66, .22], [.4, .4]]) items.push({ k: "poly", pts: shrink(f), fill: tint(base, t), line: "", w: 1 });
    };
    // arm bones go over the body: tapered, outlined, with a sheen and round joints
    const bone = (P, Q, wa, wb) => {
      const dx = Q[0] - P[0], dy = Q[1] - P[1], l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l;
      const quad = g => [[P[0] + px * (wa + g) / 2, P[1] + py * (wa + g) / 2], [Q[0] + px * (wb + g) / 2, Q[1] + py * (wb + g) / 2], [Q[0] - px * (wb + g) / 2, Q[1] - py * (wb + g) / 2], [P[0] - px * (wa + g) / 2, P[1] - py * (wa + g) / 2]];
      top({ k: "poly", pts: quad(2.5), fill: pal.line, line: pal.line, w: 1 });
      top({ k: "poly", pts: quad(0), fill: bc, line: "", w: 1 });
      top({ k: "line", pts: [P, Q], line: tint(bc, .5), w: Math.max(1, (wa + wb) / 6) });
    };
    const knob = (P, r) => { top({ k: "oval", x: P[0], y: P[1], r: r + 1.3, fill: pal.line, line: "" }); top({ k: "oval", x: P[0], y: P[1], r, fill: bc, line: "" }); };
    // shoulder bulge on the body edge where the arm joins
    const sf = ia + .9 * (ib - ia), sp = at(sf, path), sq = at(sf, N);
    const sh0 = [sp[0] + sq[0] * s * hwAt(sf) * .75, sp[1] + sq[1] * s * hwAt(sf) * .75];
    knob(sh0, hmid * .62);

    if (o.style === "feather") {
      const feather = (b, tip, wid, base) => {
        const dx = tip[0] - b[0], dy = tip[1] - b[1], l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l, A = [], L = [], R = [];
        for (let j = 0; j <= 8; j++) {
          const t = j / 8, cx = b[0] + dx * t, cy = b[1] + dy * t, half = wid * Math.sin(Math.PI * Math.pow(t, .75));
          A.push([cx, cy]); L.push([cx + px * half, cy + py * half]); R.push([cx - px * half, cy - py * half]);
        }
        items.push({ k: "poly", pts: [...L, ...R.slice().reverse()], fill: base, line: pal.line, w: 1.5 });
        const inner = f => A.map((p, j) => [p[0] + (f[0][j][0] - p[0]) * .55, p[1] + (f[0][j][1] - p[1]) * .55]);
        items.push({ k: "poly", pts: [...inner([L]), ...inner([R]).reverse()], fill: tint(base, .35), line: "", w: 1 }); // lighter inner vane
        for (let j = 1; j <= 6; j++) { line([A[j], L[j + 1]], .8, veinCol); line([A[j], R[j + 1]], .8, veinCol); } // barbs
        line([b, tip], 1);
      };
      const M = 7;
      for (let q = 0; q < M; q++) {
        const f = q / (M - 1), u = .05 + .95 * f, a = .1 + 1.1 * (1 - f), len = .6 + .45 * Math.sin(Math.PI * (.15 + .7 * f));
        feather(root(u), pt(u, Math.cos(a) * len, -Math.sin(a) * len), Lw * .14, q % 2 ? pal.spike : pal.wing);
      }
      for (let q = 0; q < 5; q++) { const u = .12 + .2 * q; feather(root(u), pt(u, .38 + .05 * q, -.2), Lw * .1, tint(pal.wing, .2)); } // coverts
      const wr = pt(.92, .7, -.1);
      bone(sh0, wr, hmid * .55, hmid * .28); knob(wr, hmid * .24);
    } else if (o.style === "fan") {
      const M = 7, tips = [], c = pt(.5, .05, 0);
      for (let q = 0; q <= M; q++) { const a = -.2 + 1.3 * (1 - q / M); tips.push(pt(q / M, Math.cos(a) * .95, -Math.sin(a) * .95)); }
      const sc = (p, q) => { const m = mid(p, q); return [c[0] + (m[0] - c[0]) * .86, c[1] + (m[1] - c[1]) * .86]; };
      const pts = [root(0)];
      tips.forEach((t, q) => { if (q) pts.push(sc(tips[q - 1], t)); pts.push(t); });
      for (let u = 1; u > .1; u -= .25) pts.push(root(u)); // membrane edge hugs the body curve
      membrane(pts, c, pal.wing);
      for (const f of [.5, .78]) line(chaikin(tips.map((t, q) => lp(root(q / M), t, f)), 2), 1, veinCol); // cross veins
      tips.forEach((t, q) => rod(root(q / M), t, 1.6));
      bone(sh0, lp(sh0, tips[M], .9), hmid * .5, hmid * .24);
    } else {
      const sh = root(.9), el = pt(1, .5, .12), wr = pt(.9, .85, -.1);
      const f1 = pt(.85, 1, -.45), f2 = pt(.5, .95, -.85), f3 = pt(.15, .7, -1.05), rr = root(0), c = pt(.45, .1, -.05);
      const arc = (p, q) => { // scalloped edge that dips toward the wrist, so it stays between the finger bones
        const m = mid(p, q), cp = lp(m, wr, .4);
        return [.2, .4, .6, .8].map(t => [(1 - t) * (1 - t) * p[0] + 2 * (1 - t) * t * cp[0] + t * t * q[0], (1 - t) * (1 - t) * p[1] + 2 * (1 - t) * t * cp[1] + t * t * q[1]]);
      };
      membrane([sh, el, wr, f1, ...arc(f1, f2), f2, ...arc(f2, f3), f3, ...arc(f3, rr), rr, root(.25), root(.5), root(.75)], c, pal.wing);
      for (const [p, q] of [[f1, f2], [f2, f3], [f3, rr]]) { // membrane veins in each panel
        const am = arc(p, q)[1];
        line([lp(wr, am, .3), am], 1, veinCol); line([lp(wr, p, .55), am], 1, veinCol); line([lp(wr, q, .55), am], 1, veinCol);
      }
      [f1, f2, f3].forEach((f, q) => rod(wr, f, 2 - q * .35));
      bone(sh0, el, hmid * .6, hmid * .42); bone(el, wr, hmid * .42, hmid * .3); knob(el, hmid * .24); knob(wr, hmid * .22);
      const dx = wr[0] - el[0], dy = wr[1] - el[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, cw = hmid * .12, cl2 = hmid * .8;
      top({ k: "poly", pts: [[wr[0] - uy * cw, wr[1] + ux * cw], [wr[0] + ux * cl2, wr[1] + uy * cl2], [wr[0] + uy * cw, wr[1] - ux * cw]], fill: mix(pal.belly, "#ffffff", .35), line: pal.line, w: 1 }); // thumb claw
    }
  }
  return items;
}
