import { LETTERS, WIDTH, wOf } from "./letters.js";
import { rngFor } from "./random.js";
import { makePalette } from "./color.js";
import { chaikin, resample } from "./geometry.js";
import { buildDragon } from "./dragon.js";
import { legItems } from "./legs.js";
import { PROPS } from "./props.js";
import { bodyOf } from "./bodies.js";

// wrap: true / false, or "auto" to wrap only when that makes the letters noticeably bigger than one long line
export function buildScene(text, seed, opts, W, H, wrap = "auto") {
  const words = text.toUpperCase().split(/\s+/).map(w => [...w].filter(c => LETTERS[c] || PROPS[c])).filter(w => w.length);
  if (!words.length) { const e = []; e.parts = { below: [], above: [], legs: [], heads: [], props: [] }; return e; }
  const gap = .45, sp = WIDTH[" "] + 2 * gap;
  const wwidth = w => w.reduce((s, c) => s + wOf(c), 0) + gap * (w.length - 1);
  const lwidth = line => line.reduce((s, w) => s + wwidth(w), 0) + sp * (line.length - 1);
  const pack = maxw => { // maxw = Infinity: everything on one line
    const lines = [[]]; let cur = 0;
    for (const w of words) {
      const ww = wwidth(w), last = lines[lines.length - 1];
      if (!last.length) { last.push(w); cur = ww; }
      else if (cur + sp + ww > maxw) { lines.push([w]); cur = ww; }
      else { last.push(w); cur += sp + ww; }
    }
    return lines;
  };
  const lineGap = 1.45;
  const oneLine = () => { const lines = pack(Infinity); return { lines, unit: Math.min(H * .6, W * .9 / lwidth(lines[0])) }; };
  const wrapped = () => {
    let unit = H * .6, lines;
    for (;;) {
      lines = pack(W * .9 / unit);
      const fits = Math.max(...words.map(wwidth)) * unit <= W * .9 && ((lines.length - 1) * lineGap + 1) * unit <= H * .9;
      if (fits || unit < 10) break;
      unit *= .93;
    }
    return { lines, unit };
  };
  let layout;
  if (wrap === "auto") {
    layout = oneLine();
    if (words.length > 1) { const w = wrapped(); if (w.unit > layout.unit * 1.15) layout = w; }
  } else layout = wrap ? wrapped() : oneLine();
  const { lines, unit } = layout;
  const pitch = unit * lineGap, top = (H - ((lines.length - 1) * pitch + unit)) / 2;
  const maxhw = unit * bodyOf(opts.body).girth, step = unit * .035, baseHue = rngFor(seed)();
  // Level of detail: long texts have far more shapes, so fine detail is dropped to keep redraws quick. A preview (while a
  // control is being dragged) drops one level more.
  const count = words.reduce((s, w) => s + w.filter(c => LETTERS[c]).length, 0);
  const lod = Math.min(2, (opts.lod ?? (count > 24 ? 2 : count > 10 ? 1 : 0)) + (opts.preview ? 1 : 0));
  const items = []; let i = 0;
  lines.forEach((line, li) => {
    let x = (W - lwidth(line) * unit) / 2;
    const y0 = top + li * pitch;
    for (const word of line) {
      for (const c of word) {
        const w = wOf(c), pal = makePalette(opts.theme, i, baseHue, opts.custom);
        if (PROPS[c]) { // a prop: its static shapes go in the layers; any moving parts are drawn each frame
          const prop = PROPS[c], rng = rngFor(`${seed}-${i}-p`), ph = rng() * 6.28;
          items.push(...prop.build(x, y0, unit, pal, rng).map(it => ({ ...it, z: 1 })));
          if (prop.moving) {
            items.push({ k: "group", kind: "prop", c, x, y: y0, unit, pal, ph });
            items.push(...prop.moving(x, y0, unit, pal, ph, 0).map(it => ({ ...it, z: 3 }))); // rest pose, for export only
          }
          x += (w + gap) * unit; i++; continue;
        }
        LETTERS[c].forEach((stroke, si) => {
          const rng = rngFor(`${seed}-${i}-${si}`);
          const pts = stroke.map(([px, py]) => [x + px * w * unit, y0 + py * unit]);
          const path = resample(chaikin(pts), step);
          if (rng() < .5) path.reverse();
          items.push(...buildDragon(path, `${seed}-${i}-${si}`, pal, unit, maxhw, step, { ...opts, lod }));
        });
        x += (w + gap) * unit; i++;
      }
      x += (WIDTH[" "] + gap) * unit;
    }
  });
  // Layers, back to front: wing membranes | legs (animated) | bodies and static props | moving props | heads (animated).
  // `scene` itself is the flat rest-pose list, used for export.
  const groups = items.filter(it => it.k === "group"), flat = items.filter(it => it.k !== "group");
  const legs = groups.filter(g => g.kind === "leg"), heads = groups.filter(g => g.kind === "head"), props = groups.filter(g => g.kind === "prop");
  // z: 0 = under every body; z: 3 = a prop's rest pose, drawn by the animator rather than the layers
  const below = flat.filter(it => it.z === 0), above = flat.filter(it => it.z !== 0 && it.z !== 3), propRest = flat.filter(it => it.z === 3);
  const scene = [...below, ...legs.flatMap(g => legItems(g.spec, 0)), ...above, ...propRest, ...heads.flatMap(g => g.items)];
  scene.parts = { below, above, legs, heads, props };
  return scene;
}

// A few letters' worth of colours for a theme swatch: body tone and wing tone for letters 0..4, plus one eye colour
export function themePreview(theme, seed, custom) {
  const baseHue = rngFor(seed)();
  return Array.from({ length: 5 }, (_, i) => makePalette(theme, i, baseHue, custom));
}
