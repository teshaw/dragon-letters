import { BG } from "./color.js";

// Colours may be #rrggbb or #rrggbbaa; SVG 1.1 renderers want the alpha as a separate *-opacity attribute
const paint = (attr, c) => {
  if (!c) return ` ${attr}="none"`;
  if (c.length !== 9) return ` ${attr}="${c}"`;
  return ` ${attr}="${c.slice(0, 7)}" ${attr}-opacity="${(parseInt(c.slice(7), 16) / 255).toFixed(2)}"`;
};

export function toSVG(items, W, H, { transparent = false } = {}) {
  const ps = pts => pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  const bg = items.bg || BG;
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(W)}" height="${Math.round(H)}" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}">`, ...(transparent ? [] : [`<rect width="100%" height="100%" fill="${bg}"/>`])];
  for (const it of items) {
    if (it.k === "poly") out.push(`<polygon points="${ps(it.pts)}"${paint("fill", it.fill)}${paint("stroke", it.line)} stroke-width="${it.w}" stroke-linejoin="round"/>`);
    else if (it.k === "line") out.push(`<polyline points="${ps(it.pts)}" fill="none"${paint("stroke", it.line)} stroke-width="${it.w}" stroke-linecap="round"/>`);
    else out.push(`<circle cx="${it.x.toFixed(1)}" cy="${it.y.toFixed(1)}" r="${it.r.toFixed(1)}"${paint("fill", it.fill)}${paint("stroke", it.line)}/>`);
  }
  out.push("</svg>");
  return out.join("\n");
}
