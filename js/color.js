export const BG = "#14110f";
// Manuscript style: parchment ground, iron-gall ink, gold leaf, and vermilion and lapis for the rubrics
export const MANUSCRIPT = { bg: "#eedcb0", ink: "#4a2e18", gold: "#d9a929", red: "#b22a1f", blue: "#2a4d8f" };

export function hexcol(h, s, v) {
  h = ((h % 1) + 1) % 1;
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
  return "#" + [r, g, b].map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

export function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

export function hsv(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), c = v - Math.min(r, g, b);
  const h = !c ? 0 : v === r ? ((g - b) / c + 6) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return [h / 6, v ? c / v : 0, v];
}

export const THEMES = ["rainbow", "fire", "ice", "jade", "shadow", "dark", "custom"];
export const THEME_NAMES = { rainbow: "Rainbow", fire: "Fire", ice: "Ice", jade: "Jade", shadow: "Shadow", dark: "Dark", custom: "Custom" };
export const CUSTOM_DEFAULT = { body: "#2f8f6a", accent: "#d9a441", eye: "#ffcc33", vary: .4 };

// tail/head colours blend along the body; belly is the highlight; line is the outline. Each dragon (letter i) gets its
// own eye colour, picked from a range that suits the theme: warm golds against cool bodies, embers in fire, frost in ice.
// custom: { body, accent, eye, vary } from the colour pickers, used when theme is "custom".
export function makePalette(theme, i, baseHue, custom = CUSTOM_DEFAULT) {
  const h = baseHue + .11 * i, C = hexcol;
  // v spreads letters across the theme's hue range, d across dark to light; both step evenly so neighbours differ
  const v = (baseHue * 3 + i * .382) % 1, d = (i * .618 + .3) % 1, k = .72 + .5 * d;
  const S = (hh, s, val) => C(hh, s, Math.min(1, val * k));
  const rainbowEye = C(h + .5 + .12 * (d - .5), .75, 1); // the body hue's complement, so the eyes stand out but belong
  if (theme === "custom") {
    const [bh, bs, bv] = hsv(custom.body || CUSTOM_DEFAULT.body), [ah, as, av] = hsv(custom.accent || CUSTOM_DEFAULT.accent), [eh, es, ev] = hsv(custom.eye || CUSTOM_DEFAULT.eye);
    const j = (custom.vary ?? .4) * (v - .5), lv = (custom.vary ?? .4) * (d - .5); // per-letter hue and lightness jitter
    const H = bh + .25 * j, V = Math.min(1, Math.max(.12, bv * (1 + .5 * lv)));
    const t = { tail: C(H, Math.min(1, bs * 1.05), V * .72), head: C(H + .03, bs * .85, Math.min(1, V * 1.15 + .05)), belly: C(H + .04, bs * .3, Math.min(1, .55 + V * .5)),
      spike: C(ah + .1 * j, as * .8, Math.min(1, av * 1.15 + .1)), wing: C(ah + .1 * j, as, av * .75), line: C(H, Math.min(1, bs + .2), Math.min(.2, V * .25)), eye: C(eh + .08 * j, es, Math.max(.6, ev)) };
    return finish(t);
  }
  const T = {
    rainbow: { tail: C(h, .7, .45), head: C(h + .05, .7, .62), belly: C(h + .04, .4, .92), spike: C(h + .08, .7, .95), wing: C(h + .08, .55, .55), line: C(h, .8, .15), eye: rainbowEye },
    fire: { tail: S(-.01 + .14 * v, .92, .4), head: S(.03 + .14 * v, .88 - .2 * v, .72), belly: C(.12 + .03 * v, .5, 1), spike: C(.13, .9, 1), wing: S(-.01 + .14 * v, .85, .42), line: C(-.01 + .12 * v, .9, .12), eye: C(.1 + .07 * d, .55 + .4 * v, 1) },
    ice: { tail: S(.48 + .22 * v, .65, .5), head: S(.45 + .22 * v, .45, .88), belly: C(.45 + .22 * v, .15, 1), spike: C(.5, .12, 1), wing: S(.46 + .22 * v, .4, .72), line: C(.5 + .2 * v, .7, .2), eye: C(.47 + .3 * d, .45, 1) },
    jade: { tail: S(.3 + .2 * v, .78, .4), head: S(.27 + .2 * v, .6, .75), belly: C(.13 + .03 * v, .45, .98), spike: C(.12, .8, .95), wing: S(.32 + .2 * v, .6, .45), line: C(.3 + .2 * v, .8, .1), eye: C(.08 + .1 * d, .85, 1) },
    shadow: { tail: S(.68 + .2 * v, .55, .26), head: S(.71 + .2 * v, .5, .56), belly: C(.73 + .2 * v, .3, .9), spike: C(.78 + .2 * v, .6, .95), wing: S(.68 + .2 * v, .42, .36), line: C(.68 + .2 * v, .5, .32), eye: C(.3 + .22 * d, .6, 1) },
    dark: { tail: S(.6 + .4 * v, .3, .1), head: S(.62 + .4 * v, .3, .22), belly: C(.6 + .4 * v, .2, .46), spike: C(.03 + .05 * v, .9, 1), wing: S(.62 + .4 * v, .3, .15), line: C(.6 + .4 * v, .3, .42), eye: C(.02 + .08 * d, .85, 1) },
  }[theme];
  return finish(T || { tail: C(h, .7, .45), head: C(h + .05, .7, .62), belly: C(h + .04, .4, .92), spike: C(h + .08, .7, .95), wing: C(h + .08, .55, .55), line: C(h, .8, .15), eye: rainbowEye });
}
const finish = t => ({ ...t, body: t.head, edge: mix(t.tail, t.line, .45), tailLight: mix(t.tail, t.belly, .4), headLight: mix(t.head, t.belly, .4) });
