import { LETTERS, WIDTH, wOf } from "./letters.js";
import { rngFor } from "./random.js";
import { BG, makePalette } from "./color.js";
import { chaikin, resample } from "./geometry.js";
import { buildDragon } from "./dragon.js";
import { legItems } from "./legs.js";
import { PROPS } from "./props.js";
import { bodyOf } from "./bodies.js";
import { manuscriptItems, manuscriptPage } from "./manuscript.js";
import { backgroundItems } from "./backgrounds.js";

// wrap: true / false, or "auto" to wrap only when that makes the letters noticeably bigger than one long line
export function buildScene(text, seed, opts, W, H, wrap = "auto") {
  // a background scene (backgrounds.js) sets the page colour and its own shapes; otherwise manuscript style uses the
  // theme page colour; otherwise the plain background. Manuscript ornament is drawn on top either way.
  const scenery = backgroundItems(opts.background, W, H, seed);
  const page = opts.lettering === "manuscript" ? manuscriptPage(opts.theme, seed, opts.custom) : null;
  const bg = scenery ? scenery.bg : page ? page.bg : BG;
  const words = text.toUpperCase().split(/\s+/).map(w => [...w].filter(c => LETTERS[c] || (!opts.noProps && PROPS[c]))).filter(w => w.length);
  if (!words.length) { const e = []; e.parts = { below: [], above: [], legs: [], heads: [], props: [] }; e.bg = bg; return e; }
  const gap = .45, tightGap = .04, sp = WIDTH[" "] + 2 * gap;
  // Gap between two glyphs in a word: brackets and # fit together with almost no gap; everything else gets the usual gap
  const gapAfter = (a, b) => PROPS[a]?.tight && PROPS[b]?.tight ? tightGap : gap;
  const wwidth = w => w.reduce((s, c, k) => s + wOf(c) + (k < w.length - 1 ? gapAfter(c, w[k + 1]) : 0), 0);
  // Space before a piece: a word boundary is a full space; a piece continuing a split word only has the glyph gap
  const boundary = cont => cont ? gap : sp;
  const lwidth = line => line.reduce((s, w, k) => s + wwidth(w) + (k ? boundary(w.cont) : 0), 0);
  // A word wider than maxw is split across lines (only when wrapping); continuation pieces are flagged cont
  const pieces = (w, maxw) => {
    if (wwidth(w) <= maxw) return [w];
    const chunks = []; let ch = [], acc = 0;
    w.forEach((c, k) => {
      const add = ch.length ? gapAfter(w[k - 1], c) + wOf(c) : wOf(c);
      if (ch.length && acc + add > maxw) { chunks.push(ch); ch = [c]; acc = wOf(c); }
      else { ch.push(c); acc += add; }
    });
    chunks.push(ch);
    chunks.forEach((p, j) => { p.cont = j > 0; });
    return chunks;
  };
  const pack = maxw => { // maxw = Infinity: everything on one line
    const lines = [[]]; let cur = 0;
    for (const w of words) for (const p of pieces(w, maxw)) {
      const ww = wwidth(p), last = lines[lines.length - 1];
      if (!last.length) { last.push(p); cur = ww; }
      else if (cur + boundary(p.cont) + ww > maxw) { lines.push([p]); cur = ww; }
      else { last.push(p); cur += boundary(p.cont) + ww; }
    }
    return lines;
  };
  const lineGap = 1.45;
  const oneLine = () => { const lines = pack(Infinity); return { lines, unit: Math.min(H * .6, W * .9 / lwidth(lines[0])) }; };
  const wrapped = () => {
    let unit = H * .6, lines;
    for (;;) {
      lines = pack(W * .9 / unit);
      const fits = ((lines.length - 1) * lineGap + 1) * unit <= H * .9; // long words split, so only the height limits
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
  const items = [...(scenery ? scenery.items : [])], starts = []; let i = 0;
  lines.forEach((line, li) => {
    let x = (W - lwidth(line) * unit) / 2;
    const y0 = top + li * pitch;
    line.forEach((word, wi) => {
      // the trailing glyph gap is already in x; a word boundary adds a space and the gap, a split continuation adds nothing
      if (wi) x += (word.cont ? 0 : WIDTH[" "] + gap) * unit;
      word.forEach((c, k) => {
        const w = wOf(c), pal = makePalette(opts.theme, i, baseHue, opts.custom), next = k < word.length - 1 ? gapAfter(c, word[k + 1]) : gap;
        if (PROPS[c]) { // a prop: its static shapes go in the layers; any moving parts are drawn each frame
          const prop = PROPS[c], rng = rngFor(`${seed}-${i}-p`), ph = rng() * 6.28;
          items.push(...prop.build(x, y0, unit, pal, rng).map(it => ({ ...it, z: 1 })));
          if (prop.moving) {
            items.push({ k: "group", kind: "prop", c, x, y: y0, unit, pal, ph });
            items.push(...prop.moving(x, y0, unit, pal, ph, 0).map(it => ({ ...it, z: 3 }))); // rest pose, for export only
          }
          x += (w + next) * unit; i++; return;
        }
        if (k === 0 && !word.cont) starts.push({ x, y: y0, w: w * unit }); // first letter of a word: gets an illuminated panel in manuscript style
        LETTERS[c].forEach((stroke, si) => {
          const rng = rngFor(`${seed}-${i}-${si}`);
          const pts = stroke.map(([px, py]) => [x + px * w * unit, y0 + py * unit]);
          const path = resample(chaikin(pts), step);
          if (rng() < .5) path.reverse();
          items.push(...buildDragon(path, `${seed}-${i}-${si}`, pal, unit, maxhw, step, { ...opts, lod }));
        });
        x += (w + next) * unit; i++;
      });
    });
  });
  if (opts.lettering === "manuscript") {
    const rows = lines.map((line, li) => ({ x0: (W - lwidth(line) * unit) / 2, w: lwidth(line) * unit, y0: top + li * pitch }));
    items.push(...manuscriptItems({ W, H, unit, top, pitch, rows, starts, page }));
  }
  // Layers, back to front: wing membranes | legs (animated) | bodies and static props | moving props | heads (animated).
  // `scene` itself is the flat rest-pose list, used for export.
  const groups = items.filter(it => it.k === "group"), flat = items.filter(it => it.k !== "group");
  const legs = groups.filter(g => g.kind === "leg"), heads = groups.filter(g => g.kind === "head"), props = groups.filter(g => g.kind === "prop");
  // z: 0 = under every body; z: 3 = a prop's rest pose, drawn by the animator rather than the layers
  const below = flat.filter(it => it.z === 0), above = flat.filter(it => it.z !== 0 && it.z !== 3), propRest = flat.filter(it => it.z === 3);
  const scene = [...below, ...legs.flatMap(g => legItems(g.spec, 0)), ...above, ...propRest, ...heads.flatMap(g => g.items)];
  scene.parts = { below, above, legs, heads, props };
  scene.bg = bg;
  return scene;
}

// A few letters' worth of colours for a theme swatch: body tone and wing tone for letters 0..4, plus one eye colour
export function themePreview(theme, seed, custom) {
  const baseHue = rngFor(seed)();
  return Array.from({ length: 5 }, (_, i) => makePalette(theme, i, baseHue, custom));
}
