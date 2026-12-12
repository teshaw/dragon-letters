// Props: punctuation drawn as dragon-adjacent objects (treasure, architecture, weapons). Each entry has
//   w:      width in letter widths (also listed in WIDTH, see letters.js)
//   build:  (x, y, unit, pal, rng) => static shapes. x, y is the top-left of the glyph box in page units.
//   moving: optional (x, y, unit, pal, ph, t) => a few shapes that animate (at most ~15). Drawn every frame.
// Glyph coordinates: gx runs 0..w across the box, gy runs 0..1 down from the top of the line (the letters' box), so
// props sit on the same baseline and height as the letters. Dots and commas sit low, carets and brackets run full height.
import { mix } from "./color.js";

const LIGHT = [-.6, -.8]; // light from the upper left, as for the dragons (dragon.js)
const GOLD = "#e9b631", GOLD_DARK = "#8c5d12", GOLD_LIGHT = "#fff3b0", WOOD = "#7a4a22", WOOD_DARK = "#4a2a10";
const FLAME = "#ff9a2e", FLAME_HOT = "#fff1a0", IVORY = "#f3ead2";

// geometry: P(gx, gy) -> page point for a glyph box at (x, y) with unit u and width w
const gl = (x, y, u, w) => (gx, gy) => [x + gx * w * u, y + gy * u];
const centroid = pts => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
const ell = (P, cx, cy, rx, ry, n = 16) => Array.from({ length: n }, (_, j) => { const a = Math.PI * 2 * j / n; return P(cx + rx * Math.cos(a), cy + ry * Math.sin(a)); });
// an egg: a little narrower at the top
const egg = (P, cx, cy, rx, ry) => Array.from({ length: 18 }, (_, j) => { const a = Math.PI * 2 * j / 18, s = Math.sin(a); return P(cx + rx * Math.cos(a) * (1 + .15 * s), cy + ry * s); });
const rotAbout = (pts, c, a) => pts.map(([x, y]) => [c[0] + (x - c[0]) * Math.cos(a) - (y - c[1]) * Math.sin(a), c[1] + (x - c[0]) * Math.sin(a) + (y - c[1]) * Math.cos(a)]);

// brickwork joints over a stone block (x0..x1, y0..y1 in glyph units): level courses, with each course's joints
// offset by half a brick from the one below, and a dark, thin joint line in the outline colour
function brick(P, x0, y0, x1, y1, pal, u, rh = .14) {
  const out = [], col = pal.line + "99", bw = rh * 1.6, lw = Math.max(.8, u * .012);
  for (let r = 0, y = y0; y < y1 - .001; r++, y += rh) {
    const yb = Math.min(y + rh, y1);
    if (y > y0) out.push(line([P(x0, y), P(x1, y)], col, lw)); // course line
    for (let x = x0 + (r % 2) * bw / 2; x < x1; x += bw) if (x > x0 + .01) out.push(line([P(x, y), P(x, yb)], col, lw)); // head joints
  }
  return out;
}

// a lit solid: dark outline and fill, then a lighter band shifted toward the light
function solid(pts, base, pal, u, w = 1.6) {
  const c = centroid(pts), lite = mix(base, "#ffffff", .3);
  const hl = pts.map(p => [c[0] + (p[0] - c[0]) * .5 + LIGHT[0] * u * .03, c[1] + (p[1] - c[1]) * .5 + LIGHT[1] * u * .03]);
  return [{ k: "poly", pts, fill: base, line: pal.line, w }, { k: "poly", pts: hl, fill: lite, line: "", w: 1 }];
}
const line = (pts, col, w) => ({ k: "line", pts, line: col, w });
const oval = (c, r, fill, outline = "") => ({ k: "oval", x: c[0], y: c[1], r, fill, line: outline });
// a crescent (parenthesis): centreline C in glyph units, thickest in the middle, thickness in letter units (u)
function crescent(P, C, th, pal, u) {
  const m = C.length - 1, L = [], R = [], pg = C.map(([x, y]) => P(x, y));
  pg.forEach((p, k) => {
    const q = pg[Math.min(k + 1, m)], r = pg[Math.max(k - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, h = th * u * Math.pow(Math.sin(Math.PI * k / m), .7) / 2;
    L.push([p[0] - dy / l * h, p[1] + dx / l * h]); R.push([p[0] + dy / l * h, p[1] - dx / l * h]);
  });
  return solid([...L, ...R.reverse()], IVORY, pal, u, 1.6);
}
// a tapered curve (dagger, tusk, fang): centreline C in glyph units, width w0 at the base, a point at the end
function taper(P, C, w0, pal, u) {
  const m = C.length - 1, L = [], R = [];
  C.forEach((p, k) => {
    const q = C[Math.min(k + 1, m)], r = C[Math.max(k - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, h = w0 * Math.pow(1 - k / m, .8) / 2;
    L.push(P(p[0] - dy / l * h, p[1] + dx / l * h)); R.push(P(p[0] + dy / l * h, p[1] - dx / l * h));
  });
  return solid([...L, ...R.reverse()], IVORY, pal, u, 1.2);
}
const bez = (a, b, c, n = 10) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n, s = 1 - t; return [s * s * a[0] + 2 * s * t * b[0] + t * t * c[0], s * s * a[1] + 2 * s * t * b[1] + t * t * c[1]]; });
// a sword from hilt to tip in glyph units: steel blade, cross guard, grip and pommel
function sword(P, hx, hy, tx, ty, u, pal, bw = .05) {
  const dx = tx - hx, dy = ty - hy, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux, out = [];
  out.push(...solid([P(hx + nx * bw, hy + ny * bw), P(tx, ty), P(hx - nx * bw, hy - ny * bw)], "#c9d3dc", pal, u, 1));
  out.push(line([P(hx + nx * .13, hy + ny * .13), P(hx - nx * .13, hy - ny * .13)], WOOD_DARK, Math.max(1.6, u * .05))); // guard
  out.push(line([P(hx, hy), P(hx - ux * .14, hy - uy * .14)], WOOD_DARK, Math.max(1.6, u * .05))); // grip
  out.push(oval(P(hx - ux * .17, hy - uy * .17), Math.max(1.2, u * .03), GOLD, pal.line)); // pommel
  return out;
}
// a faceted gem centred at (cx, cy) in glyph units
function gem(P, cx, cy, r, pal, u) {
  const top = P(cx, cy - r), right = P(cx + r * .8, cy - r * .1), bot = P(cx, cy + r * 1.15), left = P(cx - r * .8, cy - r * .1);
  return [{ k: "poly", pts: [top, right, bot, left], fill: pal.spike, line: pal.line, w: 1.2 },
    line([top, P(cx, cy + r * .2), bot], pal.line + "aa", .8), line([left, P(cx, cy + r * .2), right], pal.line + "aa", .8),
    { k: "poly", pts: [top, right, P(cx, cy + r * .2)], fill: mix(pal.spike, "#ffffff", .4), line: "", w: 1 }];
}
// flame: a base and a tip, widening then narrowing; h = height, sway = how far the tip leans
const flame = (P, cx, base, h, wd, sway, col, scale = 1) => {
  const pts = [];
  for (let j = 0; j <= 8; j++) { const t = j / 8, y = base - h * t, half = wd * scale * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 - .25 * t), x = cx + sway * t * t; pts.push(P(x - half, y)); }
  for (let j = 8; j >= 0; j--) { const t = j / 8, y = base - h * t, half = wd * scale * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 - .25 * t), x = cx + sway * t * t; pts.push(P(x + half, y)); }
  return { k: "poly", pts, fill: col, line: "", w: 1 };
};

// Build a prop: P is the glyph mapper; the rest is in glyph units
// o.lsb / o.rsb: extra space before and after the glyph (in letter widths), so a glyph can sit closer to one neighbour;
// o.tight: sits flush against another tight glyph (brackets, #) with almost no gap
const prop = (w, build, moving, o = {}) => {
  const lsb = o.lsb ?? 0;
  return {
    w: w + lsb + (o.rsb ?? 0), tight: !!o.tight,
    build: (x, y, u, pal, rng) => build(gl(x + lsb * u, y, u, w), u, pal, rng),
    moving: moving && ((x, y, u, pal, ph, t) => moving(gl(x + lsb * u, y, u, w), u, pal, ph, t)),
  };
};

export const PROPS = {
  // "." a small treasure chest, low on the baseline
  ".": prop(.5, (P, u, pal) => {
    const out = [], rect = (x0, y0, x1, y1) => [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)];
    for (const [x, y, r] of [[.3, .62, .07], [.5, .58, .08], [.7, .63, .065]]) out.push(oval(P(x, y), Math.max(1, u * r), GOLD, pal.line));
    out.push(...solid(rect(.06, .72, .94, 1), WOOD, pal, u, 1.2));
    const lid = []; for (let j = 0; j <= 8; j++) { const a = Math.PI * (1 - j / 8); lid.push(P(.5 - .44 * Math.cos(a), .72 - .22 * Math.sin(a))); }
    out.push(...solid(lid, WOOD, pal, u, 1.2));
    for (const x of [.2, .8]) out.push({ k: "poly", pts: rect(x - .05, .72, x + .05, 1), fill: GOLD_DARK, line: "", w: 1 });
    out.push({ k: "poly", pts: rect(.44, .8, .56, .96), fill: GOLD, line: pal.line, w: 1 });
    return out;
  }),

  // "!" a sword planted blade-down, with a faceted gem as the dot; the gem glints
  "!": prop(.3, (P, u, pal) => [...sword(P, .5, .2, .5, .8, u, pal, .07), ...gem(P, .5, .9, .1, pal, u)],
    (P, u, pal, ph, t) => { const g = P(.5, .9), s = .5 + .5 * Math.sin(ph + t * 3); return [line([P(.5 - .06, .86 + .02 * s), P(.5 + .06, .86 - .02 * s)], "#ffffffcc", 1.2), oval(P(.42, .84), Math.max(.8, u * .012 * s), "#ffffffcc")].filter(Boolean); }),

  // "?" a crooked wizard staff, with a speckled dragon egg as the dot; the egg wobbles
  // a question mark drawn as a staff hook: an arc over the top, a curl down into the stem, the egg as the dot
  "?": prop(.42, (P, u, pal) => {
    const hook = []; // arc from the left, over the top, round to the right, then into the stem
    for (let j = 0; j <= 16; j++) { const a = Math.PI - Math.PI * 1.1 * j / 16; hook.push([.5 + .22 * Math.cos(a), .3 - .2 * Math.sin(a)]); }
    const curl = bez(hook[hook.length - 1], [.74, .5], [.5, .56], 8).slice(1);
    const stem = [[.5, .56], [.5, .8]];
    const path = [...hook, ...curl, ...stem].map(([x, y]) => P(x, y));
    const lw = Math.max(2, u * .06);
    return [line(path, pal.line, lw + 1.6), line(path, WOOD, lw), line(path, WOOD_DARK, 1)];
  }, (P, u, pal, ph, t) => {
    const c = P(.5, .93), a = .12 * Math.sin(ph + t * 2.4), body = rotAbout(egg(P, .5, .93, .1, .08), c, a);
    return [...solid(body, mix(pal.spike, "#fff3d0", .35), pal, u, 1), oval(rotAbout([P(.48, .91)], c, a)[0], Math.max(.7, u * .01), pal.line + "aa")];
  }),

  // ":" two dragon eggs, stacked; each wobbles on its own
  ":": prop(.5, () => [], (P, u, pal, ph, t) => [0, 1].flatMap(k => {
    const cy = k ? .72 : .26, a = .1 * Math.sin(ph + k * 2 + t * 2.2), c = P(.5, cy), body = rotAbout(egg(P, .5, cy, .25, .2), c, a);
    return [...solid(body, mix(pal.belly, pal.head, .3), pal, u, 1), oval(rotAbout([P(.44, cy - .06)], c, a)[0], Math.max(.8, u * .016), pal.line + "aa"), oval(rotAbout([P(.56, cy + .05)], c, a)[0], Math.max(.8, u * .012), pal.line + "aa")];
  })),

  // "," a fang, hanging below the baseline
  ",": prop(.3, (P, u, pal) => taper(P, bez([.42, .5], [.85, .8], [.46, 1.0]), .3, pal, u)),

  // ";" a coin over a feather
  ";": prop(.36, (P, u, pal) => {
    const vane = [], back = []; for (let j = 0; j <= 10; j++) { const t = j / 10, half = .15 * Math.sin(Math.PI * Math.min(1, t * 1.1)); vane.push(P(.5 + half, .58 + .4 * t)); back.unshift(P(.5 - half, .58 + .4 * t)); }
    return [...solid(ell(P, .5, .24, .24, .18, 18), GOLD, pal, u, 1.2), ...solid([...vane, ...back], mix(pal.belly, "#ffffff", .2), pal, u, 1), line([P(.5, .56), P(.5, 1.0)], pal.line, 1)];
  }),

  // "£" a gold coin with a raised £, resting on a small pile of coins
  "£": prop(.62, (P, u, pal) => {
    const out = [];
    for (const [cx, cy, rx] of [[.2, .96, .16], [.8, .96, .16], [.5, .88, .2], [.5, .98, .24]]) out.push(...solid(ell(P, cx, cy, rx, .05), GOLD, pal, u, 1));
    out.push(...solid(ell(P, .5, .3, .42, .27, 20), GOLD, pal, u, 1.4));
    out.push(line([P(.6, .12), P(.5, .06), P(.42, .14), P(.42, .42)], GOLD_DARK, Math.max(1.6, u * .06)));
    out.push(line([P(.31, .3), P(.55, .3)], GOLD_DARK, Math.max(1.6, u * .06)), line([P(.31, .44), P(.58, .44)], GOLD_DARK, Math.max(1.6, u * .06)));
    return out;
  }),

  // "$" a treasure chest overflowing with coins; the $ sits on the lid
  "$": prop(.7, (P, u, pal) => {
    const out = [];
    for (const [cx, cy] of [[.22, .3], [.5, .22], [.78, .3], [.36, .14], [.64, .12]]) out.push(oval(P(cx, cy), Math.max(1.2, u * .07), GOLD, pal.line));
    out.push(...solid([P(.08, .5), P(.92, .5), P(.92, 1), P(.08, 1)], WOOD, pal, u, 1.3));
    const lid = []; for (let j = 0; j <= 8; j++) { const a = Math.PI * (1 - j / 8); lid.push(P(.5 - .42 * Math.cos(a), .5 - .16 * Math.sin(a))); }
    out.push(...solid(lid, WOOD, pal, u, 1.3));
    const s = []; for (let j = 0; j <= 12; j++) { const t = j / 12; s.push(P(.5 + .16 * Math.sin(Math.PI * 2 * t), .34 + .38 * t)); } // an S
    out.push(line(s, GOLD_DARK, Math.max(2, u * .08)), line(s, GOLD_LIGHT, Math.max(1, u * .035))); // the $ on the lid
    out.push(line([P(.5, .24), P(.5, .42)], GOLD_DARK, 1.5), line([P(.5, .72), P(.5, .92)], GOLD_DARK, 1.5));
    return out;
  }),

  // "%" two round shields, joined by a diagonal sword
  "%": prop(.8, (P, u, pal) => {
    // a round shield: a rim, a lit face and a boss, at (cx, cy) with radius r in glyph units
    const shield = (cx, cy, r) => [...solid(ell(P, cx, cy, r, r * .9 * .8 / .8 * 1, 20), mix(pal.tail, pal.belly, .25), pal, u, 1.4), oval(P(cx - r * .2, cy - r * .2), Math.max(1, u * .05), mix(pal.belly, "#ffffff", .3), pal.line)];
    return [...sword(P, .16, .84, .84, .16, u, pal, .04), ...shield(.24, .24, .19), ...shield(.76, .76, .19)];
  }),

  // "^" a mountain peak with a snow cap and a cave mouth, standing on the baseline
  "^": prop(.8, (P, u, pal) => [
    ...solid([P(0, .98), P(.5, .08), P(1, .98)], mix(pal.tail, pal.belly, .35), pal, u, 1.4),
    ...solid([P(.5, .08), P(.4, .3), P(.5, .24), P(.6, .3)], "#f4f8fb", pal, u, 1),
    { k: "poly", pts: Array.from({ length: 12 }, (_, j) => { const a = Math.PI * j / 11; return P(.5 + .14 * Math.cos(a), .98 - .2 * Math.sin(a)); }), fill: "#1b1714", line: pal.line, w: 1 },
    { k: "poly", pts: [P(0, .98), P(1, .98), P(1, 1.02), P(0, 1.02)], fill: pal.line, line: "", w: 1 },
  ]),

  // "(" and ")": a curved tusk, mirrored for ")"
  // full letter height, so they stand beside the dragons rather than floating above the baseline
  "(": prop(.3, (P, u, pal) => crescent(P, bez([.8, 0], [-.04, .5], [.8, 1]), .085, pal, u)),
  ")": prop(.3, (P, u, pal) => crescent(P, bez([.2, 0], [1.04, .5], [.2, 1]), .085, pal, u)),

  // "[" and "]": stone towers with battlements, mirrored
  // the open side faces the dragons inside, so the space sits on the outside (lsb for "[", rsb for "]")
  "[": prop(.62, (P, u, pal) => tower(P, u, pal, false), undefined, { lsb: .22, tight: true }),
  "]": prop(.62, (P, u, pal) => tower(P, u, pal, true), undefined, { rsb: .22, tight: true }),

  // "{" and "}": wrought-iron scrolls around a gem at the point
  "{": prop(.4, (P, u, pal) => scroll(P, u, pal, false)),
  "}": prop(.4, (P, u, pal) => scroll(P, u, pal, true)),

  // "*" a many-pointed star that twinkles
  // raised to the top of the box, as an asterisk sits in a line of text
  "*": prop(.5, () => [], (P, u, pal, ph, t) => {
    const s = .9 + .12 * Math.sin(ph + t * 5), c = [.5, .3], pts = [];
    for (let j = 0; j < 16; j++) { const a = Math.PI * 2 * j / 16 - Math.PI / 2, r = (j % 2 ? .1 : .27) * s; pts.push(P(c[0] + r * Math.cos(a), c[1] + r * Math.sin(a))); }
    const rays = [0, 1, 2, 3].map(k => { const a = Math.PI / 4 * k + ph, L = .17 + .08 * Math.sin(ph + t * 7 + k); return line([P(c[0], c[1]), P(c[0] + L * Math.cos(a), c[1] + L * Math.sin(a))], GOLD_LIGHT + "cc", 1); });
    return [{ k: "poly", pts, fill: GOLD, line: pal.line, w: 1.4 }, oval(P(c[0], c[1]), Math.max(1, u * .03), GOLD_LIGHT), ...rays];
  }),

  // "#" a portcullis
  // The grille rises into a stone housing, holds, then drops: the housing covers the bar tops, so they slide out of it.
  "#": prop(.6, (P, u, pal) => {
    // static: the stone posts and the dark arch behind the grille
    const stone = mix(pal.tail, pal.belly, .35), out = [{ k: "poly", pts: [P(.1, .3), P(.9, .3), P(.9, 1), P(.1, 1)], fill: "#1b1714", line: "", w: 1 }];
    out.push(...solid([P(.02, .3), P(.14, .3), P(.14, 1), P(.02, 1)], stone, pal, u, 1.6), ...solid([P(.86, .3), P(.98, .3), P(.98, 1), P(.86, 1)], stone, pal, u, 1.6));
    return out;
  }, (P, u, pal, ph, t) => {
    // a six-second cycle: rise over .35 of it, hold, drop over .1, then rest
    const ease = s => s * s * (3 - 2 * s), cyc = (t / 6 + ph / (2 * Math.PI)) % 1;
    const up = cyc < .35 ? ease(cyc / .35) : cyc < .6 ? 1 : cyc < .7 ? 1 - ease((cyc - .6) / .1) : 0;
    const dy = -.26 * up, iron = mix(pal.line, "#8c929c", .5), lw = Math.max(1.4, u * .04), out = [];
    for (const gx of [.24, .4, .6, .76]) { // bars with a spear point at the foot
      out.push(line([P(gx, .3 + dy), P(gx, .94 + dy)], iron, lw));
      out.push({ k: "poly", pts: [P(gx - .03, .92 + dy), P(gx + .03, .92 + dy), P(gx, 1 + dy)], fill: iron, line: "", w: 1 });
    }
    for (const gy of [.5, .72, .94]) out.push(line([P(.14, gy + dy), P(.86, gy + dy)], iron, lw));
    // the housing, drawn last so it covers the bar tops
    out.push(...solid([P(0, -.02), P(1, -.02), P(1, .3), P(0, .3)], mix(pal.tail, pal.belly, .35), pal, u, 1.6));
    return out;
  }, { tight: true }),

  // "+" a shield with a cross
  "+": prop(.6, (P, u, pal) => {
    const pts = [P(.05, .08), P(.95, .08)];
    for (let j = 0; j <= 8; j++) { const t = j / 8; pts.push(P(.95 - .45 * t, .5 + .5 * t)); } // right side curving to the point
    for (let j = 1; j <= 8; j++) { const s = j / 8; pts.push(P(.5 - .45 * s, 1 - .5 * s)); } // left side back up
    return [...solid(pts, mix(pal.tail, pal.belly, .15), pal, u, 1.4), line([P(.5, .2), P(.5, .85)], GOLD, Math.max(1.6, u * .06)), line([P(.25, .48), P(.75, .48)], GOLD, Math.max(1.6, u * .06))];
  }),

  // "=" two swords laid side by side, hilts to the left, like the two bars of the sign
  "=": prop(.6, (P, u, pal) => [...sword(P, .14, .3, .96, .3, u, pal, .05), ...sword(P, .14, .72, .96, .72, u, pal, .05)]),

  // "'" a flame (the flame flickers)
  "'": prop(.22, () => [], (P, u, pal, ph, t) => {
    const f = .17 + .03 * Math.sin(ph + t * 11), sway = .02 * Math.sin(ph + t * 6);
    return [flame(P, .5, .22, f, .1, sway, FLAME), flame(P, .5, .22, f * .6, .05, sway * .5, FLAME_HOT)];
  }),

  // '"' two torches, the flames flicker
  // two small torches at the top of the line, like the marks of a quote
  '"': prop(.4, (P, u, pal) => [0.25, 0.75].flatMap(cx => [line([P(cx, .24), P(cx, .46)], WOOD, Math.max(1.6, u * .045)), ...solid([P(cx - .07, .18), P(cx + .07, .18), P(cx + .045, .26), P(cx - .045, .26)], "#5a5f6b", pal, u, 1)]),
    (P, u, pal, ph, t) => [0.25, 0.75].flatMap((cx, k) => { const f = .15 + .03 * Math.sin(ph + k + t * 10); return [flame(P, cx, .18, f, .05, .015 * Math.sin(ph + k + t * 7), FLAME), flame(P, cx, .18, f * .55, .025, 0, FLAME_HOT)]; })),

  // "-" a bone lying on its side
  "-": prop(.5, (P, u, pal) => {
    const b = Math.max(1.6, u * .08), shaft = [P(.18, .5), P(.82, .5)], k = Math.max(1.5, u * .05);
    return [line(shaft, pal.line, b + 2), line(shaft, IVORY, b), oval(P(.18, .42), k, IVORY, pal.line), oval(P(.18, .58), k, IVORY, pal.line), oval(P(.82, .42), k, IVORY, pal.line), oval(P(.82, .58), k, IVORY, pal.line)];
  }),

  // "_" a stone ledge
  "_": prop(.8, (P, u, pal) => [...solid([P(0, .88), P(1, .88), P(1, 1), P(0, 1)], mix(pal.tail, pal.belly, .35), pal, u, 1.6), ...brick(P, 0, .88, 1, 1, pal, u, .06)]),

  // "/" a spear, rising to the right
  "/": prop(.5, (P, u, pal) => [line([P(.12, .98), P(.8, .14)], WOOD, Math.max(1.6, u * .05)), ...solid([P(.74, .18), P(.94, .02), P(.84, .26)], "#c9d3dc", pal, u, 1.1)]),

  // "\" a sword, pointing down to the right
  "\\": prop(.5, (P, u, pal) => sword(P, .2, .14, .9, .92, u, pal, .05)),

  // "|" a stone pillar
  "|": prop(.25, (P, u, pal) => [
    ...solid([P(.16, 0), P(.84, 0), P(.84, .08), P(.16, .08)], mix(pal.tail, pal.belly, .4), pal, u, 1),
    ...solid([P(.28, .08), P(.72, .08), P(.7, .92), P(.3, .92)], mix(pal.tail, pal.belly, .3), pal, u, 1),
    ...brick(P, .3, .08, .7, .92, pal, u, .17),
    ...solid([P(.14, .92), P(.86, .92), P(.86, 1), P(.14, 1)], mix(pal.tail, pal.belly, .4), pal, u, 1),
  ]),

  // "<" and ">" arrowheads, pointing left and right
  "<": prop(.5, (P, u, pal) => solid([P(.04, .5), P(.9, .15), P(.66, .5), P(.9, .85)], "#c9d3dc", pal, u, 1.2)),
  ">": prop(.5, (P, u, pal) => solid([P(.96, .5), P(.1, .15), P(.34, .5), P(.1, .85)], "#c9d3dc", pal, u, 1.2)),

  // "~" a ribbon of smoke
  "~": prop(.8, (P, u, pal) => {
    const top = [], bot = [];
    for (let j = 0; j <= 16; j++) { const t = j / 16, y = .5 + .14 * Math.sin(t * Math.PI * 2), h = .1 * Math.sin(Math.PI * Math.min(1, t * 1.05 + .02)) + .02; top.push(P(t, y - h)); bot.unshift(P(t, y + h)); }
    return [{ k: "poly", pts: [...top, ...bot], fill: "#d8dce4cc", line: mix(pal.line, "#8c929c", .5) + "99", w: 1 }];
  }),

  // "@" a spiral shell
  "@": prop(.6, (P, u, pal) => {
    const pts = []; for (let j = 0; j <= 40; j++) { const t = j / 40, a = Math.PI * 2 * 2.2 * t, r = .44 * (1 - .85 * t); pts.push(P(.5 + r * Math.cos(a), .5 + r * .92 * Math.sin(a))); }
    return [line(pts, pal.line, Math.max(2.2, u * .08)), line(pts, mix(pal.belly, "#ffffff", .3), Math.max(1, u * .04))];
  }),

};

// A treasure-style stone tower for "[" (and mirrored for "]"): battlements on top, a slit window
function tower(P, u, pal, mirror) {
  const m = x => mirror ? 1 - x : x, Q = (x, y) => P(m(x), y), stone = mix(pal.tail, pal.belly, .35), out = [];
  // one outline with three merlons cut into the top: up the left side, along the battlements, down the right
  const wall = [Q(.04, 1.02), Q(.04, 0), Q(.26, 0), Q(.26, .14), Q(.4, .14), Q(.4, 0), Q(.62, 0), Q(.62, .14), Q(.76, .14), Q(.76, 0), Q(.98, 0), Q(.98, 1.02)];
  out.push(...solid(wall, stone, pal, u, 1.6));
  out.push(...brick(Q, .04, .14, .98, 1, pal, u, .16)); // coursed brickwork under the battlements
  out.push({ k: "poly", pts: [Q(.42, .4), Q(.56, .4), Q(.56, .56), Q(.42, .56)], fill: "#1b1714", line: pal.line, w: 1.2 }); // arrow slit
  return out;
}

// Wrought iron brace "{" (mirrored for "}") with a curl at each end and a gem at the point
function scroll(P, u, pal, mirror) {
  const m = x => mirror ? 1 - x : x, Q = (x, y) => P(m(x), y), iron = mix(pal.line, "#6b717c", .5), lw = Math.max(1.6, u * .05), out = [];
  const spine = bez([.78, .02], [.42, .0], [.52, .2], 8).concat(bez([.52, .2], [.52, .3], [.24, .5], 8).slice(1), bez([.24, .5], [.52, .7], [.52, .8], 8).slice(1), bez([.52, .8], [.52, 1.0], [.78, .98], 8).slice(1));
  out.push(line(spine.map(([x, y]) => Q(x, y)), iron, lw + 1.2), line(spine.map(([x, y]) => Q(x, y)), "#aab1bb", Math.max(1, lw * .4)));
  for (const [cx, cy, s] of [[.84, .06, 1], [.84, .94, -1]]) { const c = []; for (let j = 0; j <= 14; j++) { const a = s * (Math.PI * 1.5 * j / 14); c.push(Q(cx + .09 * Math.cos(a), cy + .09 * Math.sin(a))); } out.push(line(c, iron, lw)); }
  out.push(...gem(Q, .22, .5, .1, pal, u));
  return out;
}
