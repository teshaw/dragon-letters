// Body features: back crest, tail fin and belly segmentation.
// b: { path, T, N, hw, n, maxhw, pal, lit, step }. The back is the -N side (as for the original spikes).
import { mix } from "./color.js";
import { wisp } from "./geometry.js";

const bez2 = (p0, p1, p2, m = 8) => Array.from({ length: m + 1 }, (_, k) => { const t = k / m, u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; });
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];

// Back crest. style: none | spikes | plates | hooks | sail | mane. Every style except mane draws one random number
// per spike slot, so switching between them doesn't reshuffle anything drawn after (scales).
export function buildCrest(b, style, rng) {
  const { path, T, N, hw, n, pal } = b, items = [];
  if (style === "mane") { // flowing wisps that sweep back along the body
    for (let i = 3; i < n - 4; i += 3) {
      const out = [-N[i][0], -N[i][1]], back = [-T[i][0], -T[i][1]];
      const r0 = [path[i][0] + out[0] * hw[i] * .85, path[i][1] + out[1] * hw[i] * .85];
      const P = (a, c) => [r0[0] + out[0] * a + back[0] * c, r0[1] + out[1] * a + back[1] * c];
      for (const [scale, fill, wd] of [[1, pal.spike + "e8", .42], [.6, mix(pal.spike, pal.belly, .6) + "f0", .3]]) {
        const len = hw[i] * (3.6 + rng() * 2.6) * scale, curl = rng() * 2 - 1;
        items.push(wisp(r0, P(len * .5, len * .1), P(len * .75 * (1 + curl * .2), len * .5), P(len * .5 * (1 + curl * .5), len * 1.25), hw[i] * wd, fill));
      }
    }
    return items;
  }
  const edge = (i, k = .7) => [path[i][0] - N[i][0] * hw[i] * k, path[i][1] - N[i][1] * hw[i] * k];
  const outAt = (p, i, d) => [p[0] - N[i][0] * d, p[1] - N[i][1] * d];
  const sizes = [];
  for (let i = 2; i < n - 3; i += 2) sizes.push([i, hw[i] * (.7 + .6 * rng()) * .9]);
  if (style === "spikes") for (const [i, size] of sizes) { // the original triangles
    const e0 = edge(i), e1 = edge(i + 1);
    const mx = (path[i][0] + path[i + 1][0]) / 2 - N[i][0] * (hw[i] + size * .9) - T[i][0] * size * .7;
    const my = (path[i][1] + path[i + 1][1]) / 2 - N[i][1] * (hw[i] + size * .9) - T[i][1] * size * .7;
    items.push({ k: "poly", pts: [e0, [mx, my], e1], fill: pal.spike, line: pal.line, w: 1.5 });
  } else if (style === "plates") { // rounded plates, alternately big and small, spanning three points each
    const plateFill = mix(pal.spike, pal.wing, .35), lite = mix(plateFill, pal.belly, .4);
    sizes.forEach(([i, size], j) => {
      if (j % 2 || i + 2 >= n) return;
      const i0 = Math.max(0, i - 1), i1 = i + 2, h = size * (j % 4 ? 1.3 : 1.9), pts = [], inner = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10, f = i0 + (i1 - i0) * t, fi = Math.min(n - 2, Math.floor(f)), w = f - fi;
        const base = [path[fi][0] + (path[fi + 1][0] - path[fi][0]) * w, path[fi][1] + (path[fi + 1][1] - path[fi][1]) * w];
        const nn = [N[fi][0] + (N[fi + 1][0] - N[fi][0]) * w, N[fi][1] + (N[fi + 1][1] - N[fi][1]) * w], hh = hw[fi] + (hw[fi + 1] - hw[fi]) * w;
        const lift = Math.pow(Math.sin(Math.PI * t), .7);
        pts.push([base[0] - nn[0] * (hh * .7 + (hh * .3 + h) * lift), base[1] - nn[1] * (hh * .7 + (hh * .3 + h) * lift)]);
        inner.push([base[0] - nn[0] * (hh + h * .55 * lift), base[1] - nn[1] * (hh + h * .55 * lift)]);
      }
      items.push({ k: "poly", pts, fill: plateFill, line: pal.line, w: 1.5 }, { k: "poly", pts: inner.slice(2, 9), fill: lite, line: "", w: 1 });
    });
  } else if (style === "hooks") { // thorns curving back toward the tail
    for (const [i, size] of sizes) {
      const e0 = edge(i - 1 < 0 ? i : i - 1), e1 = edge(i + 1), m = [(path[i][0] + path[i + 1][0]) / 2, (path[i][1] + path[i + 1][1]) / 2];
      const tip = [m[0] - N[i][0] * (hw[i] + size * 1.25) - T[i][0] * size * 1.3, m[1] - N[i][1] * (hw[i] + size * 1.25) - T[i][1] * size * 1.3];
      const front = bez2(e1, outAt(e1, i, size * 1.4), tip), back = bez2(tip, outAt([m[0] - T[i][0] * size * .4, m[1] - T[i][1] * size * .4], i, hw[i] * .9 + size * .35), e0);
      items.push({ k: "poly", pts: [...front, ...back.slice(1)], fill: pal.spike, line: pal.line, w: 1.5 });
    }
  } else if (style === "sail") { // a webbed sail held up by spines, tallest mid-body
    const first = sizes[0]?.[0], last = sizes[sizes.length - 1]?.[0];
    if (first === undefined || last - first < 4) return items;
    const H = i => { const t = (i - first) / (last - first); return b.maxhw * 1.7 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), .6) * Math.sqrt(hw[i] / b.maxhw); };
    const tips = sizes.map(([i, size]) => [i, outAt(path[i], i, hw[i] + H(i) * (.8 + .4 * size / hw[i] / .9 - .3))]);
    const outer = [];
    tips.forEach(([i, t], j) => {
      if (j) { const [pi, pt] = tips[j - 1], mi = (pi + i) >> 1, dip = outAt(path[mi], mi, hw[mi] + H(mi) * .72); outer.push([(pt[0] + t[0]) / 4 + dip[0] / 2, (pt[1] + t[1]) / 4 + dip[1] / 2]); }
      outer.push(t);
    });
    const baseLine = []; for (let i = first; i <= last; i++) baseLine.push(edge(i, .6));
    const memb = [...baseLine, ...outer.slice().reverse()];
    items.push({ k: "poly", pts: memb, fill: mix(pal.wing, pal.line, .2), line: pal.line, w: 1.5 });
    const band = []; for (let i = first; i <= last; i++) band.push(outAt(path[i], i, hw[i] + H(i) * .35));
    items.push({ k: "poly", pts: [...baseLine, ...band.reverse()], fill: mix(pal.wing, pal.belly, .25), line: "", w: 1 });
    for (const [i, t] of tips) { const r = edge(i, .6); items.push({ k: "line", pts: [r, t], line: pal.line, w: 2.6 }, { k: "line", pts: [r, t], line: pal.spike, w: 1.2 }); }
  }
  return items;
}

// Tail fin at the tail tip (path[0]). style: none | spade | fan | tuft | finned. Drawn under the body.
export function buildTailFin(b, style) {
  const { path, T, N, hw, n, maxhw, pal } = b, items = [];
  if (style === "none" || !style || n < 6) return items;
  const S = maxhw, tip = path[0], back = [-T[0][0], -T[0][1]], side = N[0];
  const X = (a, c) => [tip[0] + back[0] * a * S + side[0] * c * S, tip[1] + back[1] * a * S + side[1] * c * S];
  const finFill = pal.wing, lite = mix(pal.wing, pal.belly, .35);
  // A collar: the tail widens smoothly from the body into the fin's root, so the fin grows out of the tail instead of
  // sitting on its point. It runs from the tip back along the tail and fades to nothing at k.
  if (style === "spade" || style === "fan" || style === "tuft") {
    const k = Math.max(3, Math.round(n * .16)), L = [], R = [];
    for (let i = 0; i <= k; i++) {
      const f = Math.pow(1 - i / k, 1.6), add = maxhw * .75 * f, nn = N[i], p = path[i];
      L.push([p[0] + nn[0] * (hw[i] + add), p[1] + nn[1] * (hw[i] + add)]);
      R.push([p[0] - nn[0] * (hw[i] + add), p[1] - nn[1] * (hw[i] + add)]);
    }
    items.push({ k: "poly", pts: [...L, ...R.reverse()], fill: finFill, line: pal.line, w: 1.2 });
  }
  if (style === "spade") { // heart-shaped spade, point outward, lobes wrapping the tail tip
    const pts = [], inner = [];
    for (let j = 0; j <= 32; j++) {
      const t = Math.PI * 2 * j / 32, x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      pts.push(X((5 - y) / 17 * 1.5 - .15, x / 17 * 1.1)); inner.push(X((5 - y) / 17 * .85 + .15, x / 17 * .55));
    }
    items.push({ k: "poly", pts, fill: finFill, line: pal.line, w: 1.5 }, { k: "poly", pts: inner, fill: lite, line: "", w: 1 });
    items.push({ k: "line", pts: [X(-.1, 0), X(1.25, 0)], line: pal.line + "99", w: 1.2 });
  } else if (style === "fan") { // fish-like fan of spines with a scalloped web
    const spines = [-.85, -.45, 0, .45, .85].map((a, j) => X(Math.cos(a) * (2.1 - .25 * Math.abs(j - 2)), Math.sin(a) * 2.1));
    const root = X(-.3, 0), pts = [X(-.3, -.25)];
    spines.forEach((t, j) => { if (j) { const q = spines[j - 1]; pts.push([(t[0] + q[0]) * .4 + root[0] * .2, (t[1] + q[1]) * .4 + root[1] * .2]); } pts.push(t); });
    pts.push(X(-.3, .25));
    const c = X(.6, 0);
    items.push({ k: "poly", pts, fill: finFill, line: pal.line, w: 1.5 }, { k: "poly", pts: pts.map(p => [c[0] + (p[0] - c[0]) * .55, c[1] + (p[1] - c[1]) * .55]), fill: lite, line: "", w: 1 });
    const rib = mix(pal.spike, finFill, .45);
    for (const t of spines) items.push({ k: "line", pts: [root, t], line: pal.line + "aa", w: 1.8 }, { k: "line", pts: [root, t], line: rib, w: .9 });
  } else if (style === "tuft") { // a flowing tuft of thin wisps, longest in the middle, curling alternately
    const cols = [pal.spike, mix(pal.spike, pal.belly, .5), mix(pal.spike, pal.head, .4)];
    for (let j = 0; j < 9; j++) {
      const a = (j - 4) / 4, len = 2.6 * (1 - .35 * a * a) * (j % 2 ? .85 : 1), curl = (j % 2 ? 1 : -1) * (.25 + .1 * (j % 3));
      items.push(wisp(X(-.25, a * .15), X(len * .35, a * len * .18), X(len * .7, a * len * .3 + curl * len * .2), X(len, a * len * .32 + curl * len * .4), S * .3, cols[j % 3] + "e6"));
    }
  } else if (style === "finned") { // webbed fins along both edges of the last stretch of tail
    const m = Math.max(4, Math.round(n * .3));
    for (const s of [1, -1]) {
      const inner = [], outer = [], spines = [];
      for (let i = 0; i <= m; i++) {
        const t = i / m, fh = maxhw * 1.1 * Math.pow(Math.sin(Math.PI * t), .8) * (1 - .3 * t);
        const p = path[i], nn = N[i], o = [p[0] + nn[0] * s * (hw[i] + fh), p[1] + nn[1] * s * (hw[i] + fh)];
        inner.push([p[0] + nn[0] * s * hw[i] * .5, p[1] + nn[1] * s * hw[i] * .5]);
        outer.push(i % 2 && i < m ? [p[0] + nn[0] * s * (hw[i] + fh * .8), p[1] + nn[1] * s * (hw[i] + fh * .8)] : o);
        if (!(i % 2) && i && i < m) spines.push([inner[i], o]);
      }
      items.push({ k: "poly", pts: [...inner, ...outer.reverse()], fill: finFill, line: pal.line, w: 1.5 });
      for (const sp of spines) items.push({ k: "line", pts: sp, line: pal.spike, w: 1 });
    }
  }
  return items;
}

// Belly segmentation, drawn over the scales. style: smooth | plates | fine | rings
export function buildBelly(b, style) {
  const { path, N, hw, n, maxhw, pal, lit, step } = b, items = [];
  if (!style || style === "smooth" || n < 6) return items;
  const at = f => {
    const i = Math.min(n - 2, Math.max(0, Math.floor(f))), t = Math.min(1, Math.max(0, f - i));
    return { p: [path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t],
      nn: [N[i][0] + (N[i + 1][0] - N[i][0]) * t, N[i][1] + (N[i + 1][1] - N[i][1]) * t], hw: hw[i] + (hw[i + 1] - hw[i]) * t, lit: lit[i] + (lit[i + 1] - lit[i]) * t };
  };
  const P = (f, k) => { const a = at(f); return [a.p[0] + a.nn[0] * a.hw * k, a.p[1] + a.nn[1] * a.hw * k]; };
  const rings = style === "rings", wide = style === "plates" ? .36 : .26, spacing = style === "plates" ? .6 : rings ? .75 : .34;
  // walk from the tail to the neck, one segment length (relative to the local width) at a time
  const cuts = [];
  for (let f = 1; f < n - 2;) { cuts.push(f); f += spacing * Math.max(at(f).hw, maxhw * .3) / step; }
  const outline = pal.line + "99";
  if (rings) { // body rings: a dark groove with a lit ridge just head-ward of it, bowed toward the head
    for (const f of cuts) {
      const groove = [], ridge = [];
      for (let j = 0; j <= 6; j++) { const k = -.84 + 1.68 * j / 6, bow = .25 * (1 - (k / .84) ** 2); groove.push(P(f + bow, k)); ridge.push(P(f + bow + .25, k * .95)); }
      items.push({ k: "line", pts: ridge, line: pal.belly + "55", w: 1.4 }, { k: "line", pts: groove, line: outline, w: 1.2 });
    }
    return items;
  }
  // Transverse plates (scutes) down the lit stripe. Like the overlapping scales, the free edge bows toward the tail and
  // plates are drawn tail first, so each one laps over the one behind it.
  for (let j = 0; j < cuts.length - 1; j++) {
    const f0 = cuts[j], f1 = cuts[j + 1], d = f1 - f0, c = .3 * at(f1).lit, t = f0 / (n - 1);
    const edge = (shift, narrow) => Array.from({ length: 7 }, (_, q) => { const k = -1 + 2 * q / 6; return P(f0 - .35 * (1 - k * k) * d + shift * d, c + wide * k * narrow); });
    const base = Array.from({ length: 7 }, (_, q) => P(f1 + .2 * d, c + wide - 2 * wide * q / 6)); // straight, tucked under the next plate
    const fill = mix(mix(pal.belly, mix(pal.tail, pal.head, t), .3), pal.line, j % 2 ? .06 : 0);
    items.push({ k: "poly", pts: [...edge(0, 1), ...base], fill, line: outline, w: .9 });
    items.push({ k: "line", pts: edge(.18, .85).slice(1, 6), line: mix(pal.belly, "#ffffff", .4) + "aa", w: 1 }); // sheen just inside the free edge
  }
  return items;
}
