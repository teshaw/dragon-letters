// UI wiring: reads the controls, builds the scene, caches static layers and hands off to the animator
import { BG, THEMES, THEME_NAMES, CUSTOM_DEFAULT, mix } from "./color.js";
import { buildScene, themePreview } from "./scene.js";
import { paintItems } from "./paint.js";
import { createAnimator } from "./animation.js";
import { legItems } from "./legs.js";
import { FORMATS, PRO_GATING, locked, pixelSize, exportImage } from "./export.js";
import { BODIES, bodyOf, bodyIcon } from "./bodies.js";

const $ = id => document.getElementById(id);
const cv = $("cv"), ctx = cv.getContext("2d");
let scene = [], size = [0, 0], queued = false, preview = false, settleT = 0, lastMs = 0;
// Above this many dragons the legs and heads are painted into the static layers instead of redrawn every frame
const LIVE_MAX = 24;
// Two cached layers (back: background and wing membranes; front: bodies with their wing roots) so the legs and heads can be redrawn live between and above them
const bgLow = document.createElement("canvas"), bgHigh = document.createElement("canvas");
// Animation: still | idle (sway, no breath) | smoke | fire
const ANIM = { still: { breath: "off", moves: false }, idle: { breath: "off", moves: true }, smoke: { breath: "smoke", moves: true }, fire: { breath: "fire", moves: true } };
const animator = createAnimator(ctx, { low: bgLow, high: bgHigh }, () => ANIM[$("anim").value] || ANIM.fire);
const restartAnim = () => animator.start();
// Pause / Play: holds the current frame, or carries on from it; the button shows the action it will take
const pauseBtn = $("pause");
function showPause() {
  const p = animator.isPaused();
  pauseBtn.textContent = p ? "Play" : "Pause";
  pauseBtn.setAttribute("aria-pressed", String(p));
}
pauseBtn.addEventListener("click", () => { if (animator.isPaused()) animator.resume(); else animator.pause(); showPause(); });

function draw() {
  queued = false;
  const t0 = performance.now();
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  bgLow.width = bgHigh.width = cv.width; bgLow.height = bgHigh.height = cv.height;
  const seed = parseInt($("seed").value, 10) || 0;
  const wings = $("wstyle").value, horn = $("hornshape").value;
  const opts = { body: currentBody(), headShape: $("headtype").value, theme: currentTheme(), custom: customColours(), wings: wings !== "none", style: wings, pos: $("wpos").value / 100, size: $("wsize").value / 100, sweep: $("wsweep").value * Math.PI / 180, side: $("wside").value, scales: $("scales").value, density: +$("density").value,
    hornShape: horn === "none" ? "swept" : horn, horns: horn === "none" ? 0 : +$("horns").value, hornSize: $("hornsize").value / 100, ears: $("ears").value,
    lettering: $("lettering").value, background: $("background").value, tailFin: $("tailfin").value, crest: $("crest").value, belly: $("belly").value, neck: $("neck").value / 100 };
  showRelevant(opts);
  const wrapMode = { auto: "auto", on: true, off: false }[$("wrap").value] ?? "auto";
  scene = buildScene($("text").value, seed, { ...opts, preview, noProps: $("nopunct").checked }, W, H, wrapMode);
  scene.live = scene.parts.heads.length <= LIVE_MAX;
  size = [W, H];
  const lo = bgLow.getContext("2d"), hi = bgHigh.getContext("2d"), sx = cv.width / W, sy = cv.height / H;
  lo.setTransform(sx, 0, 0, sy, 0, 0); hi.setTransform(sx, 0, 0, sy, 0, 0);
  lo.fillStyle = scene.bg || BG; lo.fillRect(0, 0, W, H);
  paintItems(lo, scene.parts.below); paintItems(hi, scene.parts.above);
  if (!scene.live) { // static: the rest pose of legs and heads goes into the layers, so only smoke moves
    for (const g of scene.parts.legs) paintItems(lo, legItems(g.spec, 0));
    paintItems(hi, scene.parts.heads.flatMap(g => g.items));
  }
  animator.start(scene);
  lastMs = performance.now() - t0;
}
// A control being dragged draws a preview (less detail); once it has been still for a moment, the full drawing follows
// On a long text a redraw is slow, so while a control moves the drawing waits until it settles rather than redrawing each step
function schedule(live = false) {
  clearTimeout(settleT);
  if (live) settleT = setTimeout(() => schedule(false), 300);
  if (live && lastMs > 50) return;
  preview = live;
  if (!queued) { queued = true; requestAnimationFrame(draw); }
}

// Hide the controls that don't apply right now (rows marked data-show="...")
function showRelevant(opts) {
  const show = { horns: opts.horns > 0, wings: opts.wings, scales: opts.scales !== "none", custom: opts.theme === "custom" };
  updateSwatches(opts);
  $("bodydesc").textContent = bodyOf(opts.body).desc;
  for (const el of document.querySelectorAll("[data-show]")) el.hidden = !show[el.dataset.show];
}

// Any change in the top bar or the Customize panel redraws (animation has its own handler below)
for (const el of document.querySelectorAll("header input, header select, #panel input, #panel select")) if (el.id !== "anim" && el.id !== "mode") el.addEventListener("input", () => schedule(true));

// Customize panel: open/closed is remembered between visits; Escape closes it
const panel = $("panel"), customize = $("customize");
function setPanel(open) {
  panel.hidden = !open; customize.setAttribute("aria-expanded", String(open));
  try { localStorage.setItem("dragon-letters.panel", open ? "1" : "0"); } catch (e) { /* storage unavailable */ }
}
customize.addEventListener("click", () => setPanel(panel.hidden));
document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden && !$("savedlg").open) { setPanel(false); customize.focus(); } });
try { if (localStorage.getItem("dragon-letters.panel") === "1") setPanel(true); } catch (e) { /* storage unavailable */ }
$("reroll").addEventListener("click", () => { $("seed").value = Math.floor(Math.random() * 100000); schedule(); });

// Text snippets: saved in localStorage (a list of strings, newest first). Cookies were rejected: they travel with every
// request and hold about 4 KB, which is far too little for a list of texts.
const SNIP_KEY = "dragon-letters.snippets";
const snippets = () => { try { const v = JSON.parse(localStorage.getItem(SNIP_KEY) || "[]"); return Array.isArray(v) ? v.filter(s => typeof s === "string") : []; } catch (e) { return []; } };
const putSnippets = list => { try { localStorage.setItem(SNIP_KEY, JSON.stringify(list.slice(0, 50))); return true; } catch (e) { return false; } };
function renderSnippets(select = "") {
  const list = snippets(), sel = $("snips");
  sel.replaceChildren(new Option("Snippets…", ""), ...list.map(s => new Option(s.length > 40 ? s.slice(0, 39) + "…" : s, s)));
  sel.value = list.includes(select) ? select : "";
  $("snipdel").hidden = !sel.value;
}
$("snipsave").addEventListener("click", () => {
  const t = $("text").value.trim();
  if (!t) return;
  putSnippets([t, ...snippets().filter(s => s !== t)]);
  renderSnippets(t);
});
$("snips").addEventListener("change", () => {
  $("text").value = $("snips").value;
  $("snipdel").hidden = !$("snips").value;
  if ($("snips").value) schedule();
});
$("snipdel").addEventListener("click", () => {
  const t = $("snips").value;
  if (!t) return;
  putSnippets(snippets().filter(s => s !== t));
  renderSnippets();
});
renderSnippets();
new ResizeObserver(schedule).observe($("stage"));
schedule();
if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) $("anim").value = "still";
$("anim").addEventListener("input", restartAnim);
$("mode").addEventListener("input", () => {
  const v = $("mode").value;
  if (v === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", v);
});

// Colour themes: a chip per theme, each showing a few letters' colours and the eye colour; "Custom" opens its pickers
const STORE = "dragon-letters.colours";
const themesEl = $("themes");
for (const t of THEMES) {
  const label = document.createElement("label");
  label.innerHTML = `<input type="radio" name="theme" value="${t}"><span class="sw" aria-hidden="true"></span><span class="nm">${THEME_NAMES[t]}</span>`;
  label.title = THEME_NAMES[t];
  themesEl.appendChild(label);
}
const currentTheme = () => (themesEl.querySelector("input:checked") || {}).value || "rainbow";
const customColours = () => ({ body: $("cbody").value, accent: $("caccent").value, eye: $("ceye").value, vary: $("cvary").value / 100 });
let swatchKey = "";
function updateSwatches(opts) {
  const seed = parseInt($("seed").value, 10) || 0, key = JSON.stringify([seed, opts.custom]);
  if (key === swatchKey) return;
  swatchKey = key;
  for (const label of themesEl.children) {
    const t = label.querySelector("input").value, pals = themePreview(t, seed, opts.custom), sw = label.querySelector(".sw");
    sw.style.background = `conic-gradient(${pals.map((p, i) => `${mix(p.tail, p.head, .5)} ${i * 20}% ${i * 20 + 14}%, ${p.wing} ${i * 20 + 14}% ${(i + 1) * 20}%`).join(", ")})`;
    sw.style.setProperty("--eye", pals[0].eye);
  }
}
function saveColours() {
  try { localStorage.setItem(STORE, JSON.stringify({ theme: currentTheme(), custom: customColours() })); } catch (e) { /* storage unavailable */ }
}
(() => {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || "{}"); } catch (e) { /* storage unavailable or corrupt */ }
  const c = { ...CUSTOM_DEFAULT, ...saved.custom };
  $("cbody").value = c.body; $("caccent").value = c.accent; $("ceye").value = c.eye; $("cvary").value = Math.round(c.vary * 100);
  const input = themesEl.querySelector(`input[value="${THEMES.includes(saved.theme) ? saved.theme : "rainbow"}"]`);
  input.checked = true;
})();
themesEl.addEventListener("change", () => {
  saveColours(); schedule();
  if (currentTheme() === "custom") { setPanel(true); $("customcolours").open = true; }
});
for (const id of ["cbody", "caccent", "ceye", "cvary"]) $(id).addEventListener("input", saveColours);

// Body presets: a chip per body with a small schematic of its legs; the selected one's description shows beside them
const BODY_STORE = "dragon-letters.body";
const bodiesEl = $("bodies");
const groups = {};
for (const [id, B] of Object.entries(BODIES)) (groups[B.group] ||= []).push([id, B]);
for (const [group, list] of Object.entries(groups)) {
  const heading = document.createElement("span");
  heading.className = "grp"; heading.textContent = group; bodiesEl.appendChild(heading);
  for (const [id, B] of list) {
    const label = document.createElement("label");
    label.title = B.desc;
    label.innerHTML = `<input type="radio" name="body" value="${id}"><span class="ic">${bodyIcon(id)}</span><span class="nm">${B.name}</span>`;
    bodiesEl.appendChild(label);
  }
}
const currentBody = () => (bodiesEl.querySelector("input:checked") || {}).value || "serpent";
{
  let saved = null;
  try { saved = localStorage.getItem(BODY_STORE); } catch (e) { /* storage unavailable */ }
  const input = bodiesEl.querySelector(`input[value="${BODIES[saved] ? saved : "serpent"}"]`);
  input.checked = true;
}
// Picking a body also sets the skin that suits it (scale style and density); the Skin controls can change them after
function applyBodySkin() {
  const B = bodyOf(currentBody());
  $("scales").value = B.scales; $("density").value = B.density;
}
bodiesEl.addEventListener("change", () => {
  try { localStorage.setItem(BODY_STORE, currentBody()); } catch (e) { /* storage unavailable */ }
  applyBodySkin(); schedule();
});
applyBodySkin();

// Saving: a dialog with PNG sizes, SVG and a transparent-background option. High-resolution formats are marked "pro"
// in export.js; while PRO_GATING is off they're free and unlabelled.
const dlg = $("savedlg"), formatsEl = $("formats"), msg = $("savemsg");
for (const f of FORMATS) {
  const label = document.createElement("label");
  label.innerHTML = `<input type="radio" name="format" value="${f.id}"><span>${f.label}</span>${PRO_GATING && f.tier === "pro" ? '<span class="pro">Pro</span>' : ""}<span class="dims"></span>`;
  formatsEl.appendChild(label);
}
formatsEl.querySelector('input[value="png2"]').checked = true;
const chosenFormat = () => FORMATS.find(f => f.id === (formatsEl.querySelector("input:checked") || {}).value) || FORMATS[0];
function openSave() {
  for (const label of formatsEl.children) {
    const f = FORMATS.find(x => x.id === (label.querySelector("input") || {}).value);
    if (!f) continue;
    const [w, h] = pixelSize(size[0], size[1], f.scale || 1);
    label.querySelector(".dims").textContent = f.kind === "svg" ? "scalable" : `${w} × ${h} px`;
  }
  msg.textContent = "";
  dlg.showModal();
}
formatsEl.addEventListener("change", () => { msg.textContent = locked(chosenFormat()) ? "This size is part of Dragon Letters Pro." : ""; });
(async () => {
  let dl = null;
  try { dl = await claude.use("downloads"); } catch (e) { /* not hosted in Claude */ }
  if (dl || typeof claude === "undefined") $("save").hidden = false;
  $("save").addEventListener("click", openSave);
  $("dosave").addEventListener("click", async () => {
    const f = chosenFormat();
    if (locked(f)) { msg.textContent = "This size is part of Dragon Letters Pro."; return; } // the place to offer an upgrade
    const btn = $("dosave");
    btn.disabled = true; msg.textContent = f.kind === "png" && f.scale > 2 ? "Rendering a large image…" : "";
    try {
      const { blob, filename, note } = await exportImage(f, scene, size[0], size[1], { transparent: $("transparent").checked });
      let saved = false;
      if (dl) { // hosted in Claude: SVG goes as text; PNG as a Blob if the host accepts it, else fall back to a normal download
        try { await dl.save({ filename, data: f.kind === "svg" ? await blob.text() : blob }); saved = true; } catch (e) { /* fall back */ }
      }
      if (!saved) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
      msg.textContent = note || `Saved ${filename}.`;
    } catch (e) {
      msg.textContent = e.message || "Couldn't save the image.";
    } finally { btn.disabled = false; }
  });
})();
