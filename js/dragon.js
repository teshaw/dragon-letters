import { mix } from "./color.js";
import { wisp } from "./geometry.js";
import { buildHead } from "./head.js";
import { LEGS, legSpecs } from "./legs.js";
import { buildWings } from "./wings.js";
import { buildScales } from "./scales.js";

const LIGHT = [-.6, -.8]; // light comes from the upper left

function profile(t) {
  const v = t < .45 ? Math.pow(t / .45, .7) : t < .8 ? 1 : 1 - .4 * (t - .8) / .2;
  return Math.max(v, .04);
}

export function buildDragon(path, rng, pal, unit, maxhw, step, opts) {
  const n = path.length, T = [];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, n - 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    T.push([dx / l, dy / l]);
  }
  const N = T.map(t => [-t[1], t[0]]);
  const hw = path.map((_, i) => maxhw * profile(i / (n - 1)));
  const off = (i, k) => [path[i][0] + N[i][0] * hw[i] * k, path[i][1] + N[i][1] * hw[i] * k];
  const items = [];

  if (opts.wings && n >= 14) items.push(...buildWings(path, T, N, hw, n, pal, unit, step, opts).map(it => it.z === 2 ? it : { ...it, z: 0 }));
  if (n >= 10) for (const u of LEGS[opts.body] || []) items.push(...legSpecs(path, T, N, hw, n, pal, maxhw, rng, u, opts.body).map(spec => ({ k: "group", kind: "leg", spec })));
  if (opts.body === "eastern") for (let i = 3; i < n - 4; i += 3) { // flowing mane: long tapered wisps that sweep back along the body
    const out = [-N[i][0], -N[i][1]], back = [-T[i][0], -T[i][1]];
    const r0 = [path[i][0] + out[0] * hw[i] * .85, path[i][1] + out[1] * hw[i] * .85];
    const P = (a, b) => [r0[0] + out[0] * a + back[0] * b, r0[1] + out[1] * a + back[1] * b];
    for (const [scale, fill, wd] of [[1, pal.spike + "e8", .42], [.6, mix(pal.spike, pal.belly, .6) + "f0", .3]]) {
      const len = hw[i] * (3.6 + rng() * 2.6) * scale, curl = rng() * 2 - 1;
      items.push(wisp(r0, P(len * .5, len * .1), P(len * .75 * (1 + curl * .2), len * .5), P(len * .5 * (1 + curl * .5), len * 1.25), hw[i] * wd, fill));
    }
  }

  for (let i = 2; opts.body !== "eastern" && i < n - 3; i += 2) {
    const size = hw[i] * (.7 + .6 * rng()) * .9;
    const e0 = [path[i][0] - N[i][0] * hw[i] * .7, path[i][1] - N[i][1] * hw[i] * .7];
    const e1 = [path[i + 1][0] - N[i + 1][0] * hw[i + 1] * .7, path[i + 1][1] - N[i + 1][1] * hw[i + 1] * .7];
    const mx = (path[i][0] + path[i + 1][0]) / 2 - N[i][0] * (hw[i] + size * .9) - T[i][0] * size * .7;
    const my = (path[i][1] + path[i + 1][1]) / 2 - N[i][1] * (hw[i] + size * .9) - T[i][1] * size * .7;
    items.push({ k: "poly", pts: [e0, [mx, my], e1], fill: pal.spike, line: pal.line, w: 1.5 });
  }

  // Body: dark outline layer, then lighter bands that narrow to a highlight shifted toward the light,
  // each coloured by position along the body (tail colour -> head colour)
  const left = path.map((_, i) => off(i, 1)), right = path.map((_, i) => off(i, -1));
  items.push({ k: "poly", pts: [...left, ...right.slice().reverse()], fill: pal.edge, line: pal.line, w: 2 });
  const lit = N.map(v => v[0] * LIGHT[0] + v[1] * LIGHT[1]); // -1..1: how much each normal faces the light
  const band = (scale, shift, c0, c1) => {
    const SEG = 6;
    for (let s = 0; s < SEG; s++) {
      const a = Math.floor(s * (n - 1) / SEG), b = Math.min(n - 1, Math.floor((s + 1) * (n - 1) / SEG) + 1), idx = [];
      for (let i = a; i <= b; i++) idx.push(i);
      items.push({ k: "poly", pts: [...idx.map(i => off(i, shift * lit[i] + scale)), ...idx.map(i => off(i, shift * lit[i] - scale)).reverse()], fill: mix(c0, c1, (s + .5) / SEG), line: "", w: 1 });
    }
  };
  band(.84, 0, pal.tail, pal.head);
  band(.56, .16, pal.tailLight, pal.headLight);
  items.push({ k: "poly", pts: [...path.map((_, i) => off(i, .34 * lit[i] + .2)), ...path.map((_, i) => off(i, .34 * lit[i] - .2)).reverse()], fill: pal.belly, line: "", w: 1 });
  // Scales come after every other rng use, so switching scale style doesn't reshuffle spikes, legs or mane
  items.push(...buildScales({ path, N, hw, lit, n, step, maxhw, pal, light: LIGHT }, opts.scales ?? "chevron", opts.density ?? 2, rng));
  const hh = maxhw * 1.15, hp = path[n - 1];
  items.push({ k: "group", kind: "head", x: hp[0], y: hp[1], dx: T[n - 1][0], dy: T[n - 1][1], h: hh,
    pivot: [hp[0] - T[n - 1][0] * hh * .25, hp[1] - T[n - 1][1] * hh * .25], items: buildHead(hp, T[n - 1], hh, pal, opts.body) });
  return items;
}
