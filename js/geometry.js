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
