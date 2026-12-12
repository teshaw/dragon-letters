// UI wiring: reads the controls, builds the scene, caches static layers and hands off to the animator
import { BG } from "./color.js";
import { buildScene } from "./scene.js";
import { paintItems } from "./paint.js";
import { toSVG } from "./svg.js";
import { createAnimator } from "./animation.js";

const $ = id => document.getElementById(id);
const cv = $("cv"), ctx = cv.getContext("2d");
let scene = [], size = [0, 0], queued = false;
// Two cached layers (back: background and wings; front: bodies) so the legs and heads can be redrawn live between and above them
const bgLow = document.createElement("canvas"), bgHigh = document.createElement("canvas");
// Animation: still | idle (sway, no breath) | smoke | fire
const ANIM = { still: { breath: "off", moves: false }, idle: { breath: "off", moves: true }, smoke: { breath: "smoke", moves: true }, fire: { breath: "fire", moves: true } };
const animator = createAnimator(ctx, { low: bgLow, high: bgHigh }, () => ANIM[$("anim").value] || ANIM.fire);
const restartAnim = () => animator.start();

function draw() {
  queued = false;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  bgLow.width = bgHigh.width = cv.width; bgLow.height = bgHigh.height = cv.height;
  const seed = parseInt($("seed").value, 10) || 0;
  const wings = $("wstyle").value, horn = $("hornshape").value;
  const opts = { body: $("bodystyle").value, theme: $("theme").value, wings: wings !== "none", style: wings, pos: $("wpos").value / 100, size: $("wsize").value / 100, sweep: $("wsweep").value * Math.PI / 180, side: $("wside").value, scales: $("scales").value, density: +$("density").value,
    hornShape: horn === "none" ? "swept" : horn, horns: horn === "none" ? 0 : +$("horns").value, hornSize: $("hornsize").value / 100, ears: $("ears").value,
    tailFin: $("tailfin").value, crest: $("crest").value, belly: $("belly").value, neck: $("neck").value / 100 };
  showRelevant(opts);
  scene = buildScene($("text").value, seed, opts, W, H, "auto");
  size = [W, H];
  const lo = bgLow.getContext("2d"), hi = bgHigh.getContext("2d"), sx = cv.width / W, sy = cv.height / H;
  lo.setTransform(sx, 0, 0, sy, 0, 0); hi.setTransform(sx, 0, 0, sy, 0, 0);
  lo.fillStyle = BG; lo.fillRect(0, 0, W, H);
  paintItems(lo, scene.parts.below); paintItems(hi, scene.parts.above);
  animator.start(scene);
}
function schedule() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

// Hide the controls that don't apply right now (rows marked data-show="...")
function showRelevant(opts) {
  const show = { horns: opts.horns > 0, wings: opts.wings, scales: opts.scales !== "none" };
  for (const el of document.querySelectorAll("[data-show]")) el.hidden = !show[el.dataset.show];
}

// Any change in the top bar or the Customize panel redraws (animation has its own handler below)
for (const el of document.querySelectorAll("header input, header select, #panel input, #panel select")) if (el.id !== "anim" && el.id !== "mode") el.addEventListener("input", schedule);

// Customize panel: open/closed is remembered between visits; Escape closes it
const panel = $("panel"), customize = $("customize");
function setPanel(open) {
  panel.hidden = !open; customize.setAttribute("aria-expanded", String(open));
  try { localStorage.setItem("dragon-letters.panel", open ? "1" : "0"); } catch (e) { /* storage unavailable */ }
}
customize.addEventListener("click", () => setPanel(panel.hidden));
document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { setPanel(false); customize.focus(); } });
try { if (localStorage.getItem("dragon-letters.panel") === "1") setPanel(true); } catch (e) { /* storage unavailable */ }
$("reroll").addEventListener("click", () => { $("seed").value = Math.floor(Math.random() * 100000); schedule(); });
new ResizeObserver(schedule).observe($("stage"));
schedule();
if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) $("anim").value = "still";
$("anim").addEventListener("input", restartAnim);
$("mode").addEventListener("input", () => {
  const v = $("mode").value;
  if (v === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", v);
});

// SVG saving: Claude's download capability when hosted there, a normal browser download elsewhere
(async () => {
  let dl = null;
  try { dl = await claude.use("downloads"); } catch (e) { /* not hosted in Claude */ }
  if (dl || typeof claude === "undefined") $("save").hidden = false;
  $("save").addEventListener("click", () => {
    const svg = toSVG(scene, size[0], size[1]);
    if (dl) { dl.save({ filename: "dragon-letters.svg", data: svg }).catch(() => {}); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    a.download = "dragon-letters.svg";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
})();
