import { BG } from "./color.js";

export function toSVG(items, W, H) {
  const ps = pts => pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(W)}" height="${Math.round(H)}" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}">`, `<rect width="100%" height="100%" fill="${BG}"/>`];
  for (const it of items) {
    if (it.k === "poly") {
      const op = it.fill.length === 9 ? ` fill-opacity="${(parseInt(it.fill.slice(7), 16) / 255).toFixed(2)}"` : "";
      out.push(`<polygon points="${ps(it.pts)}" fill="${it.fill.slice(0, 7)}"${op} stroke="${it.line || "none"}" stroke-width="${it.w}" stroke-linejoin="round"/>`);
    }
    else if (it.k === "line") {
      const op = it.line.length === 9 ? ` stroke-opacity="${(parseInt(it.line.slice(7), 16) / 255).toFixed(2)}"` : "";
      out.push(`<polyline points="${ps(it.pts)}" fill="none" stroke="${it.line.slice(0, 7)}"${op} stroke-width="${it.w}" stroke-linecap="round"/>`);
    }
    else out.push(`<circle cx="${it.x.toFixed(1)}" cy="${it.y.toFixed(1)}" r="${it.r.toFixed(1)}" fill="${it.fill}" stroke="${it.line || "none"}"/>`);
  }
  out.push("</svg>");
  return out.join("\n");
}
