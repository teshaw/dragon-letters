import { wisp, chaikin } from "./geometry.js";
import { mix } from "./color.js";

// Head coordinates: x runs forward toward the snout, y sideways, both in units of the head size h.
// Horns and ears are built in these coordinates, then mapped to the page, so they turn with the head when it sways.

// A strand along centreline C that narrows from w0 at the base to a point (pow < 1 keeps it fuller for longer).
// Returns { pts, L, R } so callers can add ridges across it.
function taper(C, w0, pow = 1) {
  const L = [], R = [], m = C.length - 1;
  C.forEach((p, k) => {
    const q = C[Math.min(k + 1, m)], r = C[Math.max(k - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1;
    const half = w0 * Math.pow(1 - k / m, pow) / 2;
    L.push([p[0] - dy / l * half, p[1] + dx / l * half]); R.push([p[0] + dy / l * half, p[1] - dx / l * half]);
  });
  return { pts: [...L, ...R.slice().reverse()], L, R };
}
const bez2 = (p0, p1, p2, m = 12) => Array.from({ length: m + 1 }, (_, k) => { const t = k / m, u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; });

// Horns are placed from the head shape. A horn layout is [base, direction, size] per horn, with base [x, y] on the skull:
// y is the skull's half-width at that x (a little in from the edge), so horns always grow out of the head. The whole set
// scales with the head's width, so a slim serpent head gets small horns and a broad basilisk head gets bigger ones.
// Direction is [back, out] (about 1.14 head units at size 1). The first pair is the original horn pair.
const halfWidth = (outline, x) => {
  for (let i = 1; i < outline.length; i++) {
    const [x0, y0] = outline[i - 1], [x1, y1] = outline[i];
    if (x >= x0 && x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1);
  }
  return 0;
};
function hornLayout(hd, count) {
  const ax = hd.horn ?? 0, sc = Math.min(1.25, Math.max(.75, Math.max(...hd.outline.map(p => p[1])) / .6));
  const pair = (dx, back, out, rel) => { const x = ax + dx; return [[x, halfWidth(hd.outline, x) * .75], [back, out], rel]; };
  const P0 = pair(0, .9, .7, 1), P1 = pair(.32, .66, .93, .75), P2 = pair(-.18, 1.07, .39, .62);
  const C = [[ax + .3, 0], [-1, 0], .9]; // a lone horn points forward from the forehead, unicorn-style, over the head
  const layouts = { 0: [], 1: [C], 2: [P0], 3: [C, P0], 4: [P0, P1], 6: [P0, P1, P2] };
  return { list: layouts[count] || layouts[2], scale: sc };
}

// One horn as shapes in head coordinates. s = +1 / -1 for the side, 0 on the midline.
function horn(shape, [bx, by], [db, dout], k, s, pal) {
  const sg = s || 1, dl = Math.hypot(db, dout), u = [-db / dl, sg * dout / dl], v = [sg * u[1], -sg * u[0]]; // u: along the horn, v: outward
  const P = (a, b) => [bx + u[0] * a + v[0] * b, by + u[1] * a + v[1] * b];
  const fill = pal.spike, line = pal.line, out = [];
  const ridges = (t, every = 2) => { for (let j = 2; j < t.L.length - 2; j += every) out.push({ k: "line", pts: [t.L[j], t.R[j]], line: pal.line + "77", w: 1 }); };
  const sheen = C => out.push({ k: "line", pts: C.slice(0, Math.ceil(C.length * .7)), line: mix(fill, "#ffffff", .45), w: 1.2 });
  if (shape === "curved") { // crescent: bows outward, then the tip hooks back in
    const L = 1.3 * k, C = bez2(P(0, 0), P(.55 * L, .55 * L), P(L, .05 * L));
    const t = taper(C, .3 * Math.sqrt(k), .8);
    out.push({ k: "poly", pts: t.pts, fill, line, w: 1.5 }); ridges(t, 3); sheen(C);
  } else if (shape === "straight") { // long, thin, straight back
    const L = 1.5 * k, C = [P(0, 0), P(L, 0)];
    out.push({ k: "poly", pts: [P(0, -.13 * Math.sqrt(k)), P(L, 0), P(0, .13 * Math.sqrt(k))], fill, line, w: 1.5 }); sheen(C);
  } else if (shape === "ram") { // thick ridged curl beside the head
    // spiral round a centre out to the side; turn whichever way first heads back along the horn
    const c = P(.2 * k, .5 * k), r0 = Math.hypot(.2, .5) * k, phi0 = Math.atan2(by - c[1], bx - c[0]);
    const C = [], turns = 1.6 * Math.PI, dir = (-(by - c[1]) * u[0] + (bx - c[0]) * u[1]) > 0 ? 1 : -1;
    for (let j = 0; j <= 24; j++) { const t = j / 24, ph = phi0 + dir * turns * t, r = r0 * (1 - .7 * t); C.push([c[0] + Math.cos(ph) * r, c[1] + Math.sin(ph) * r]); }
    const t = taper(C, .42 * Math.sqrt(k), .6);
    out.push({ k: "poly", pts: t.pts, fill, line, w: 1.5 }); ridges(t, 2);
  } else if (shape === "antler") { // branching beam with two tines
    const L = 1.4 * k, C = bez2(P(0, 0), P(.5 * L, .12 * L), P(L, .05 * L));
    for (const [f, len, a] of [[.35, .5, .9], [.65, .42, 1]]) { // tines first so the beam overlaps their roots
      const b = C[Math.round(f * (C.length - 1))], d = [u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a)];
      const tip = [b[0] + d[0] * len * k, b[1] + d[1] * len * k], mid = [(b[0] + tip[0]) / 2 - u[0] * .08 * k, (b[1] + tip[1]) / 2 - u[1] * .08 * k];
      out.push({ k: "poly", pts: taper(bez2(b, mid, tip, 6), .2 * Math.sqrt(k), .8).pts, fill, line, w: 1 });
    }
    out.push({ k: "poly", pts: taper(C, .3 * Math.sqrt(k), .7).pts, fill, line, w: 1.2 }); sheen(C);
  } else { // swept: the original triangular horn (the default pair is exactly the old shape)
    const tip = [bx - db * k, by + sg * dout * k];
    out.push({ k: "poly", pts: s ? [[bx, by], tip, [bx + .55, by + s * .05]] : [[bx, -.13], tip, [bx + .55, .13]], fill, line, w: 1.5 });
  }
  return out;
}

// One ear, on side s, as shapes in head coordinates
function ear(shape, s, pal) {
  const base = [.22, s * .56], ang = shape === "long" ? .4 : 1.15, u = [-Math.cos(ang), s * Math.sin(ang)], v = [s * u[1], -s * u[0]];
  const P = (a, b) => [base[0] + u[0] * a + v[0] * b, base[1] + u[1] * a + v[1] * b];
  const skin = mix(pal.head, pal.tail, .25), inner = mix(pal.belly, pal.head, .35), out = [];
  const shrink = (pts, f) => { const c = P(.35, 0); return pts.map(p => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f]); };
  if (shape === "round") {
    const pts = []; for (let j = 0; j <= 12; j++) { const th = -Math.PI / 2 + Math.PI * j / 12; pts.push(P(.55 * Math.cos(th), .3 * Math.sin(th))); }
    out.push({ k: "poly", pts, fill: skin, line: pal.line, w: 1.5 }, { k: "poly", pts: shrink(pts, .6), fill: inner, line: "", w: 1 });
  } else if (shape === "frill") { // webbed fan of spines, like a water dragon's frill
    const spines = [[-.55, .7], [-.15, .9], [.25, .85], [.62, .62]].map(([a, len]) => P(Math.cos(a) * len, Math.sin(a) * len));
    const root = P(0, 0), pts = [P(0, -.18)];
    spines.forEach((t, j) => { if (j) { const q = spines[j - 1]; pts.push([(t[0] + q[0]) / 2 * .8 + root[0] * .2, (t[1] + q[1]) / 2 * .8 + root[1] * .2]); } pts.push(t); });
    pts.push(P(0, .18));
    const web = mix(pal.wing, pal.belly, .15), rib = mix(pal.spike, web, .45);
    out.push({ k: "poly", pts, fill: web, line: pal.line, w: 1.5 }, { k: "poly", pts: shrink(pts, .55), fill: mix(web, pal.belly, .35), line: "", w: 1 });
    for (const t of spines) out.push({ k: "line", pts: [root, t], line: pal.line + "aa", w: 1.6 }, { k: "line", pts: [root, t], line: rib, w: .8 });
  } else if (shape === "long") { // drooping, sweeps back along the neck
    const t = taper(bez2(P(0, 0), P(.7, .25), P(1.45, -.05)), .42, .55);
    out.push({ k: "poly", pts: t.pts, fill: skin, line: pal.line, w: 1.5 });
    out.push({ k: "poly", pts: taper(bez2(P(.1, 0), P(.7, .2), P(1.2, -.03)), .2, .6).pts, fill: inner, line: "", w: 1 });
  } else { // pointed: leaf-shaped
    const pts = [P(0, -.2), P(.45, -.16), P(.95, 0), P(.45, .22), P(0, .2)];
    out.push({ k: "poly", pts, fill: skin, line: pal.line, w: 1.5 }, { k: "poly", pts: [P(.1, -.1), P(.75, 0), P(.1, .1)], fill: inner, line: "", w: 1 });
  }
  return out;
}

// Head types, chosen by body preset. outline: half the skull from the back (x = -.3) to the snout tip (last point, y = 0),
// in head units; eye: [x, y] of one eye; eyeR: eye size; nostril: [x, y]; brow: a heavy brow ridge; spurs: jaw spurs.
export const HEADS = {
  classic:  { outline: [[-.34, 0], [-.3, .3], [-.18, .52], [-.02, .6], [.25, .64], [.55, .55], [.85, .4], [1.25, .3], [1.62, .25], [1.86, .16], [1.95, 0]], eye: [.6, .36], eyeR: 1, nostril: [1.72, .11], brow: true, spurs: true, horn: 0 },
  serpent:  { outline: [[-.3, 0], [-.28, .3], [-.14, .46], [.15, .5], [.6, .44], [1.2, .32], [1.75, .2], [2.1, .08], [2.2, 0]], eye: [.5, .36], eyeR: .95, nostril: [2.05, .1], brow: false, spurs: false, horn: 0.05 },
  wyvern:   { outline: [[-.3, 0], [-.26, .36], [-.06, .56], [.3, .56], [.75, .4], [1.3, .26], [1.8, .16], [2.1, 0]], eye: [.6, .34], eyeR: 1, nostril: [1.95, .09], brow: true, spurs: true, horn: 0.1 },
  naga:     { outline: [[-.26, 0], [-.2, .34], [.04, .5], [.4, .5], [.8, .4], [1.15, .3], [1.4, 0]], eye: [.5, .38], eyeR: 1.2, nostril: [1.28, .1], brow: false, spurs: false, horn: 0.1 },
  wyrm:     { outline: [[-.3, 0], [-.3, .5], [-.1, .7], [.4, .72], [.9, .62], [1.3, .5], [1.5, .2], [1.55, 0]], eye: [.62, .4], eyeR: .9, nostril: [1.38, .14], brow: false, spurs: true, horn: -0.05 },
  lindworm: { outline: [[-.3, 0], [-.28, .5], [0, .7], [.5, .68], [.9, .5], [1.1, .25], [1.15, 0]], eye: [.5, .4], eyeR: 1.15, nostril: [1.02, .12], brow: false, spurs: false, horn: 0 },
  basilisk: { outline: [[-.4, 0], [-.36, .6], [-.1, .85], [.4, .88], [.9, .75], [1.2, .45], [1.25, 0]], eye: [.5, .5], eyeR: 1.3, nostril: [1.1, .15], brow: true, spurs: true, horn: 0.1 },
  eastern:  { outline: [[-.3, 0], [-.25, .22], [0, .33], [.5, .32], [1.1, .24], [1.7, .16], [2.1, 0]], eye: [.7, .27], eyeR: .95, nostril: [1.98, .08], brow: true, spurs: false, horn: 0.3 },
  six:      { outline: [[-.3, 0], [-.2, .45], [.2, .6], [.7, .55], [1.1, .4], [1.45, .22], [1.6, 0]], eye: [.55, .38], eyeR: 1, nostril: [1.5, .11], brow: true, spurs: true, horn: 0.05 },
};

// Names for the head type menu
export const HEAD_NAMES = { classic: "Classic", wyvern: "Long snout", serpent: "Slender", naga: "Small, wide-set", wyrm: "Blunt", lindworm: "Round", basilisk: "Broad, plated", eastern: "Eastern", six: "Broad, spurred" };

// a: { head, body, hornShape, horns, hornSize, ears, whiskers }
export function buildHead(p, d, h, pal, a) {
  const nx = -d[1], ny = d[0], hd = HEADS[a.head] || HEADS.classic;
  const W = (x, y) => [p[0] + d[0] * x * h + nx * y * h, p[1] + d[1] * x * h + ny * y * h];
  const toPage = it => ({ ...it, pts: it.pts.map(([x, y]) => W(x, y)) }); // horns and ears are polys and lines only
  const items = [];
  // ears and horns go under the head shape, so only the part sticking out shows
  if (a.ears && a.ears !== "none") for (const s of [-1, 1]) items.push(...ear(a.ears, s, pal).map(toPage));
  // Paired horns go under the head shape; a lone central horn lies over it, pointing forward (curls and sideways
  // bows look wrong on the midline, so curved and ram become a straight unicorn horn there)
  const shape = a.hornShape || "swept", { list: horns, scale } = hornLayout(hd, a.horns ?? 2), over = [];
  for (const [base, dir, rel] of horns) {
    const k = rel * (a.hornSize ?? 1) * scale;
    if (!base[1]) { over.push(...horn(shape === "ram" || shape === "curved" ? "straight" : shape, base, dir, k * .8, 0, pal).map(toPage)); continue; }
    for (const s of [-1, 1]) items.push(...horn(shape, [base[0], s * base[1]], dir, k, s, pal).map(toPage));
  }
  // Head seen from above: skull and cheeks, a snout that ends in a rounded nose. The shape, eye and nostril positions
  // come from the head type (see HEADS); one side is smoothed and mirrored so both sides match.
  const L = hd.outline[hd.outline.length - 1][0], R = hd.eyeR;
  const half = chaikin(hd.outline, 3);
  const outline = [...half.map(([x, y]) => W(x, -y)), ...half.slice().reverse().map(([x, y]) => W(x, y))];
  const skin = pal.head, lite = mix(pal.head, pal.belly, .35), dark = mix(pal.head, pal.line, .35);
  if (hd.spurs) for (const s of [-1, 1]) { // cheek spurs at the back of the jaw, tucked under the head
    for (const [bx, by, tx, ty] of [[-.08, .52, -.42, .86], [.18, .6, -.08, .9]]) items.push({ k: "poly", pts: [W(bx, s * (by - .12)), W(tx, s * ty), W(bx + .22, s * by)], fill: pal.spike, line: pal.line, w: 1.2 });
  }
  items.push({ k: "poly", pts: outline, fill: skin, line: pal.line, w: 2 });
  // lit crown and snout ridge, like the bands along the body
  const crown = chaikin(hd.outline.filter(([x]) => x >= -.16 && x <= L - .15).map(([x, y]) => [x, y * .5]), 2);
  items.push({ k: "poly", pts: [...crown.map(([x, y]) => W(x, -y)), ...crown.slice().reverse().map(([x, y]) => W(x, y))], fill: lite, line: "", w: 1 });
  items.push({ k: "line", pts: [W(L * .5, 0), W(L * .9, 0)], line: dark, w: Math.max(1, h * .05) });
  for (const s of [-1, 1]) {
    const E = (x, y) => W(x, s * y), [ex, ey] = hd.eye;
    // almond eye, slanted down toward the snout: dark rim, iris with a brighter centre, slit pupil, a glint
    const eye = (sc, y0 = 0) => { const pts = []; for (let j = 0; j < 16; j++) { const th = Math.PI * 2 * j / 16, x = Math.cos(th) * .17 * sc, y = Math.sin(th) * .1 * sc * (1 - .25 * Math.cos(th)); pts.push(E(ex + x, ey + y0 + y + x * .25)); } return pts; };
    items.push({ k: "poly", pts: eye(1.15 * R), fill: pal.line, line: "", w: 1 });
    items.push({ k: "poly", pts: eye(R), fill: mix(pal.eye, pal.line, .35), line: "", w: 1 });
    items.push({ k: "poly", pts: eye(.7 * R), fill: pal.eye, line: "", w: 1 });
    items.push({ k: "poly", pts: [E(ex - .12 * R, ey - .03 * R), E(ex, ey - .022 * R), E(ex + .12 * R, ey + .03 * R), E(ex, ey + .022 * R)], fill: "#000000", line: "", w: 1 }); // slit along the eye
    const g = E(ex + .06 * R, ey - .03 * R);
    items.push({ k: "oval", x: g[0], y: g[1], r: Math.max(.8, h * .025), fill: "#ffffffd0", line: "" });
    if (hd.brow) // brow ridge: a heavy crescent hooding the top of the eye, lowest at the front, which gives the scowl
      items.push({ k: "poly", pts: [...bez2(E(ex - .3, ey - .06), E(ex - .02, ey - .24), E(ex + .38, ey - .02)), ...bez2(E(ex + .38, ey - .02), E(ex + .02, ey - .06), E(ex - .3, ey - .06))], fill: dark, line: pal.line, w: 1.2 });
    const no = E(hd.nostril[0], hd.nostril[1]); // nostril
    items.push({ k: "oval", x: no[0], y: no[1], r: Math.max(1, h * .045), fill: pal.line, line: "" });
  }
  items.push(...over);
  if (a.whiskers) for (const s of [-1, 1]) for (const [len, wd] of [[1, .16], [.65, .12]]) // long flowing whiskers
    items.push(wisp(W(1.5, s * .14), W(1.1, s * (.7 * len + .2)), W(-.1, s * 1.9 * len), W(-1.7 * len, s * (1.1 * len + .3)), h * wd, pal.spike + "e0"));
  return items;
}
