import { mix } from "./color.js";
import { rngFor } from "./random.js";
import { buildHead } from "./head.js";
import { legSpecs } from "./legs.js";
import { bodyOf } from "./bodies.js";
import { buildWings } from "./wings.js";
import { buildScales } from "./scales.js";
import { buildCrest, buildTailFin, buildBelly } from "./anatomy.js";

const LIGHT = [-.6, -.8]; // light comes from the upper left

// Half-width along the body (0 = tail tip, 1 = head): swells from the tail, full mid-body, then the neck narrows
// (or widens) to `neck` times full width where it meets the head
function profile(t, neck = .6) {
  const v = t < .45 ? Math.pow(t / .45, .7) : t < .8 ? 1 : 1 + (neck - 1) * (t - .8) / .2;
  return Math.max(v, .04);
}

// Where along the stroke the wings and legs can sit. Wings and legs look wrong at a sharp bend (the apex of A, V, W...),
// so if the stretch under `pos` bends too much, the anchor slides to the nearest calmer stretch.
function calmSpot(path, pos, span) {
  const n = path.length, k = Math.max(2, Math.round(n * .04)), bend = new Float64Array(n);
  for (let i = k; i < n - k; i++) { // turning angle between the chord before and after i
    const a = path[i - k], b = path[i], c = path[i + k];
    const v1x = b[0] - a[0], v1y = b[1] - a[1], v2x = c[0] - b[0], v2y = c[1] - b[1];
    bend[i] = Math.abs(Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y));
  }
  const worst = u => { const lo = Math.max(0, Math.floor((u - span) * n)), hi = Math.min(n - 1, Math.ceil((u + span) * n)); let m = 0; for (let i = lo; i <= hi; i++) m = Math.max(m, bend[i]); return m; };
  const LIMIT = 25 * Math.PI / 180, lo = span + .02, hi = 1 - span - .02, clamp = u => Math.min(hi, Math.max(lo, u));
  let best = clamp(pos), bestBend = Infinity;
  for (let j = 0; j <= 40; j++) for (const sgn of j ? [1, -1] : [1]) { // nearest calm spot to the requested one
    const u = clamp(pos + sgn * j * .01), w = worst(u);
    if (w < LIMIT) return u;
    if (w < bestBend) { bestBend = w; best = u; }
  }
  return best;
}

// key seeds this letter's stroke. Each feature (legs, crest, scales) gets its own generator from that key, so switching
// body changes only what the body changes: the crest and scale details stay the same.
export function buildDragon(path, key, pal, unit, maxhw, step, opts) {
  const sub = name => rngFor(`${key}-${name}`);
  const n = path.length, T = [];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, n - 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    T.push([dx / l, dy / l]);
  }
  const N = T.map(t => [-t[1], t[0]]);
  const neck = opts.neck ?? .6, hw = path.map((_, i) => maxhw * profile(i / (n - 1), neck));
  const off = (i, k) => [path[i][0] + N[i][0] * hw[i] * k, path[i][1] + N[i][1] * hw[i] * k];
  const items = [];

  // Wings and legs form one body plan that moves with the wing Position and Size sliders:
  // - two legs: the hips sit behind the wing roots, further back the bigger the wings; with arm-boned wings (bat,
  //   feather) the legs also grow and shrink with the wings, arm and leg equally thick
  // - four legs: the wings sit midway between the front and back pairs, which spread apart as the wings grow
  const wings = opts.wings && n >= 14, size = opts.size ?? 1, clampU = u => Math.min(.9, Math.max(.06, u));
  const pos = calmSpot(path, opts.pos ?? .38, opts.style === "feather" ? .12 : .09);
  const B = bodyOf(opts.body), armWings = wings && B.armWings;
  const ls = armWings && opts.style !== "fan" ? Math.min(1.3, Math.max(.75, Math.sqrt(size))) : 1;
  let legsAt = B.legs;
  if (armWings && legsAt.length === 1) legsAt = [clampU(pos - (.08 + .07 * size))];
  else if (wings && legsAt.length === 2) { const g = Math.max(.12, Math.min(.14 + .08 * size, .88 - pos, pos - .08)); legsAt = [clampU(pos + g), clampU(pos - g)]; }
  // Wing parts marked z: 0 go under every body (like the legs); the rest lie over this dragon's own body only
  const wingItems = wings ? buildWings(path, T, N, hw, n, pal, unit, step, { ...opts, pos, limbW: armWings ? maxhw * ls : 0 }) : [];
  items.push(...wingItems.filter(it => it.z === 0));
  const legRng = sub("legs");
  if (n >= 10) for (const u of legsAt) items.push(...legSpecs(path, T, N, hw, n, pal, maxhw * ls, legRng, u, B).map(spec => ({ k: "group", kind: "leg", spec })));
  // Back crest (Auto: the body preset's crest) and tail fin, both tucked under the body
  const crest = !opts.crest || opts.crest === "auto" ? B.crest : opts.crest;
  const feat = { path, T, N, hw, n, maxhw, pal, step };
  items.push(...buildCrest(feat, crest, sub("crest")));
  items.push(...buildTailFin(feat, !opts.tailFin || opts.tailFin === "auto" ? B.tail : opts.tailFin));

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
  // Level of detail (set from the text length, see scene.js): long texts drop the finest skin and belly detail
  const lod = opts.lod ?? 0;
  if (lod < 2) items.push(...buildScales({ path, N, hw, lit, n, step, maxhw, pal, light: LIGHT }, opts.scales ?? "chevron", lod ? Math.max(1, Math.floor((opts.density ?? 2) / 2)) : opts.density ?? 2, sub("scales")));
  if (!lod) items.push(...buildBelly({ ...feat, lit }, !opts.belly || opts.belly === "auto" ? B.belly : opts.belly));
  items.push(...wingItems.filter(it => it.z !== 0));
  const hh = maxhw * 1.15 * Math.sqrt(Math.max(1, neck / .6)), hp = path[n - 1]; // a thick neck gets a bigger head to match
  items.push({ k: "group", kind: "head", x: hp[0], y: hp[1], dx: T[n - 1][0], dy: T[n - 1][1], h: hh,
    pivot: [hp[0] - T[n - 1][0] * hh * .25, hp[1] - T[n - 1][1] * hh * .25], items: buildHead(hp, T[n - 1], hh, pal, { ...opts, whiskers: !!B.whiskers, head: opts.headShape && opts.headShape !== "auto" ? opts.headShape : B.head }) });
  return items;
}
