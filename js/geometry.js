const plen = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
// Drop the first `d` of arc length from a polyline (interpolating the new start point)
function trimStart(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l >= d) { const f = d / (l || 1); return [[a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], ...pts.slice(i)]; }
    d -= l;
  }
  return [pts[pts.length - 1]];
}
const trimEnd = (pts, d) => trimStart(pts.slice().reverse(), d).reverse();

// Flatten an SVG-style path ("M x,y L x,y Q cx,cy x,y C c1x,c1y c2x,c2y x,y", absolute coords only) into a polyline.
// Each curve is sampled at `seg` evenly spaced t values. Where two segments meet at an angle, the joint is filleted
// with a quadratic curve reaching up to `round` along each side (capped so it never eats more than 45% of a segment),
// so a dragon's body bends round the corner instead of folding.
export function flattenPath(d, { seg = 16, round = .12 } = {}) {
  const tok = d.match(/[MLQC]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) || [];
  const segs = []; // each a polyline including its start point
  let i = 0, cmd = null, cur = null;
  const num = () => { const v = parseFloat(tok[i++]); if (Number.isNaN(v)) throw new Error(`bad path "${d}"`); return v; };
  const pt = () => [num(), num()];
  while (i < tok.length) {
    if (/^[MLQC]$/i.test(tok[i])) cmd = tok[i++].toUpperCase();
    else if (!cmd) throw new Error(`path must start with M: "${d}"`);
    const p0 = cur, out = [p0];
    if (cmd === "M") { if (cur) throw new Error(`one subpath per stroke: "${d}"`); cur = pt(); cmd = "L"; continue; }
    if (!cur) throw new Error(`path must start with M: "${d}"`);
    if (cmd === "L") out.push(pt());
    else if (cmd === "Q") {
      const c = pt(), p = pt();
      for (let k = 1; k <= seg; k++) { const t = k / seg, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p[1]]); }
    } else {
      const c1 = pt(), c2 = pt(), p = pt();
      for (let k = 1; k <= seg; k++) {
        const t = k / seg, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
        out.push([a * p0[0] + b * c1[0] + c * c2[0] + e * p[0], a * p0[1] + b * c1[1] + c * c2[1] + e * p[1]]);
      }
    }
    cur = out[out.length - 1];
    segs.push(out);
  }
  if (!segs.length) return cur ? [cur] : [];
  // Fillet each joint that turns by more than ~15 degrees
  const lens = segs.map(plen), cut = segs.map(() => [0, 0]), fillets = [];
  for (let j = 0; j < segs.length - 1; j++) {
    const A = segs[j], B = segs[j + 1], P = A[A.length - 1];
    const ax = P[0] - A[A.length - 2][0], ay = P[1] - A[A.length - 2][1], bx = B[1][0] - P[0], by = B[1][1] - P[1];
    const cos = (ax * bx + ay * by) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1);
    if (cos > .966) { fillets.push(null); continue; }
    const r = Math.min(round, lens[j] * .45, lens[j + 1] * .45);
    cut[j][1] = cut[j + 1][0] = r;
    fillets.push(P);
  }
  const pts = [];
  segs.forEach((s, j) => {
    let p = s;
    if (cut[j][0]) p = trimStart(p, cut[j][0]);
    if (cut[j][1]) p = trimEnd(p, cut[j][1]);
    pts.push(...(j && !cut[j][0] ? p.slice(1) : p)); // skip the shared joint point when it wasn't filleted
    const c = fillets[j];
    if (c) {
      const a = pts[pts.length - 1], b = trimStart(segs[j + 1], cut[j + 1][0])[0];
      for (let k = 1; k < 8; k++) { const t = k / 8, u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
    }
  });
  return pts;
}

export function chaikin(pts, n = 3) {
  for (let k = 0; k < n; k++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      out.push([.75 * p[0] + .25 * q[0], .75 * p[1] + .25 * q[1]], [.25 * p[0] + .75 * q[0], .25 * p[1] + .75 * q[1]]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

export function resample(pts, step) {
  const cum = [0];
  for (let i = 0; i < pts.length - 1; i++) cum.push(cum[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
  const total = cum[cum.length - 1], n = Math.max(Math.floor(total / step), 6), out = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const s = total * k / n;
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1), a = pts[j], b = pts[j + 1];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

// Tapered, curved wisp (mane strand / whisker): a cubic curve whose width falls to a point
export function wisp(p0, p1, p2, p3, w0, fill) {
  const pts = [];
  for (let k = 0; k <= 10; k++) {
    const t = k / 10, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    pts.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  const L = [], R = [];
  pts.forEach((p, k) => {
    const q = pts[Math.min(k + 1, 10)], r = pts[Math.max(k - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1;
    const half = w0 * Math.pow(1 - k / 10, .8) / 2;
    L.push([p[0] - dy / l * half, p[1] + dx / l * half]); R.push([p[0] + dy / l * half, p[1] - dx / l * half]);
  });
  return { k: "poly", pts: [...L, ...R.reverse()], fill, line: "", w: 1 };
}
