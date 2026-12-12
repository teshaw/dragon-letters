// Image export: PNG at several resolutions, and SVG.
// Every format has a tier. "pro" formats are the high-resolution ones, ready to become a paid feature: set PRO_GATING to
// true and make isPro() check a real entitlement (licence key, account, receipt...). While PRO_GATING is false,
// everything is free and no "Pro" labels are shown.
import { BG } from "./color.js";
import { paintItems } from "./paint.js";
import { toSVG } from "./svg.js";

export const PRO_GATING = false;
export function isPro() {
  try { return localStorage.getItem("dragon-letters.pro") === "1"; } catch (e) { return false; } // placeholder entitlement
}
export const FORMATS = [
  { id: "png1", kind: "png", scale: 1, label: "PNG, screen size", tier: "free" },
  { id: "png2", kind: "png", scale: 2, label: "PNG, 2× (sharp on phones and retina screens)", tier: "free" },
  { id: "png4", kind: "png", scale: 4, label: "PNG, 4× (prints)", tier: "pro" },
  { id: "png8", kind: "png", scale: 8, label: "PNG, 8× (posters)", tier: "pro" },
  // vector output scales to any size, so it sits with the high-resolution formats
  { id: "svg", kind: "svg", label: "SVG, vector (any size)", tier: "pro" },
];
export const locked = f => PRO_GATING && f.tier === "pro" && !isPro();

// Browsers refuse very large canvases (Safari on iOS: about 16.7 million pixels; others: 16384 px a side or more)
const MAX_SIDE = 16384, SAFE_AREA = 16.7e6;
export const pixelSize = (W, H, scale) => [Math.round(W * scale), Math.round(H * scale)];

function renderPNG(scene, W, H, scale, transparent) {
  const [w, h] = pixelSize(W, H, scale), c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (!g) return Promise.resolve(null);
  g.setTransform(scale, 0, 0, scale, 0, 0);
  if (!transparent) { g.fillStyle = scene.bg || BG; g.fillRect(0, 0, W, H); }
  paintItems(g, scene);
  return new Promise(res => c.toBlob(res, "image/png"));
}

// Returns { blob, filename, note } (note: set when the browser forced a smaller size), or throws
export async function exportImage(f, scene, W, H, { transparent = false } = {}) {
  if (f.kind === "svg") return { blob: new Blob([toSVG(scene, W, H, { transparent })], { type: "image/svg+xml" }), filename: "dragon-letters.svg" };
  let scale = Math.min(f.scale, MAX_SIDE / W, MAX_SIDE / H), blob = await renderPNG(scene, W, H, scale, transparent), note = "";
  if (!blob && W * H * scale * scale > SAFE_AREA) { // too big for this browser: retry at the largest size it reliably allows
    scale = Math.sqrt(SAFE_AREA / (W * H));
    blob = await renderPNG(scene, W, H, scale, transparent);
  }
  if (!blob) throw new Error("This browser couldn't create an image that large.");
  if (scale < f.scale) { const [w, h] = pixelSize(W, H, scale); note = `Your browser limits images to ${w} × ${h} pixels, so it was saved at that size.`; }
  return { blob, filename: `dragon-letters${f.scale > 1 ? "@" + f.scale + "x" : ""}.png`, note };
}
