export const BG = "#14110f";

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

// tail/head colours blend along the body; belly is the highlight; line is the outline
export function makePalette(theme, i, baseHue) {
  const h = baseHue + .11 * i, C = hexcol;
  // v spreads letters across the theme's hue range, d across dark to light; both step evenly so neighbours differ
  const v = (baseHue * 3 + i * .382) % 1, d = (i * .618 + .3) % 1, k = .72 + .5 * d;
  const S = (hh, s, val) => C(hh, s, Math.min(1, val * k));
  const T = {
    rainbow: { tail: C(h, .7, .45), head: C(h + .05, .7, .62), belly: C(h + .04, .4, .92), spike: C(h + .08, .7, .95), wing: C(h + .08, .55, .55), line: C(h, .8, .15), eye: "#ffd23a" },
    fire: { tail: S(-.01 + .14 * v, .92, .4), head: S(.03 + .14 * v, .88 - .2 * v, .72), belly: C(.12 + .03 * v, .5, 1), spike: C(.13, .9, 1), wing: S(-.01 + .14 * v, .85, .42), line: C(-.01 + .12 * v, .9, .12), eye: "#fff6a0" },
    ice: { tail: S(.48 + .22 * v, .65, .5), head: S(.45 + .22 * v, .45, .88), belly: C(.45 + .22 * v, .15, 1), spike: C(.5, .12, 1), wing: S(.46 + .22 * v, .4, .72), line: C(.5 + .2 * v, .7, .2), eye: "#aef0ff" },
    jade: { tail: S(.3 + .2 * v, .78, .4), head: S(.27 + .2 * v, .6, .75), belly: C(.13 + .03 * v, .45, .98), spike: C(.12, .8, .95), wing: S(.32 + .2 * v, .6, .45), line: C(.3 + .2 * v, .8, .1), eye: "#ffd23a" },
    shadow: { tail: S(.68 + .2 * v, .55, .26), head: S(.71 + .2 * v, .5, .56), belly: C(.73 + .2 * v, .3, .9), spike: C(.78 + .2 * v, .6, .95), wing: S(.68 + .2 * v, .42, .36), line: C(.68 + .2 * v, .5, .32), eye: "#7dffb0" },
    dark: { tail: S(.6 + .4 * v, .3, .1), head: S(.62 + .4 * v, .3, .22), belly: C(.6 + .4 * v, .2, .46), spike: C(.03 + .05 * v, .9, 1), wing: S(.62 + .4 * v, .3, .15), line: C(.6 + .4 * v, .3, .42), eye: "#ff6a2a" },
  }[theme] || null;
  const t = T || { tail: C(h, .7, .45), head: C(h + .05, .7, .62), belly: C(h + .04, .4, .92), spike: C(h + .08, .7, .95), wing: C(h + .08, .55, .55), line: C(h, .8, .15), eye: "#ffd23a" };
  return { ...t, body: t.head, edge: mix(t.tail, t.line, .45), tailLight: mix(t.tail, t.belly, .4), headLight: mix(t.head, t.belly, .4) };
}
