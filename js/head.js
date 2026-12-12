import { wisp } from "./geometry.js";

export function buildHead(p, d, h, pal, body) {
  const nx = -d[1], ny = d[0];
  const W = (x, y) => [p[0] + d[0] * x * h + nx * y * h, p[1] + d[1] * x * h + ny * y * h];
  const items = [];
  for (const s of [-1, 1]) items.push({ k: "poly", pts: [W(0, s * .45), W(-.9, s * 1.15), W(.55, s * .5)], fill: pal.spike, line: pal.line, w: 1.5 });
  const half = [[-.2, .55], [.5, .6], [1.1, .38], [1.7, .24]];
  items.push({ k: "poly", pts: [...half.map(([x, y]) => W(x, -y)), W(1.85, 0), ...half.slice().reverse().map(([x, y]) => W(x, y))], fill: pal.body, line: pal.line, w: 2 });
  for (const s of [-1, 1]) {
    const e = W(.6, s * .32), n = W(1.65, s * .1);
    items.push({ k: "oval", x: e[0], y: e[1], r: h * .13, fill: pal.eye, line: pal.line });
    items.push({ k: "oval", x: e[0], y: e[1], r: h * .06, fill: "#000000", line: "" });
    items.push({ k: "oval", x: n[0], y: n[1], r: h * .05, fill: pal.line, line: "" });
  }
  if (body === "eastern") for (const s of [-1, 1]) for (const [len, wd] of [[1, .16], [.65, .12]]) // long flowing whiskers
    items.push(wisp(W(1.5, s * .14), W(1.1, s * (.7 * len + .2)), W(-.1, s * 1.9 * len), W(-1.7 * len, s * (1.1 * len + .3)), h * wd, pal.spike + "e0"));
  return items;
}
