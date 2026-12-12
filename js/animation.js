// Motion: legs wiggle, heads sway and shake; smoke puffs and flames from the nostrils
import { legItems } from "./legs.js";
import { paintItems } from "./paint.js";
import { PROPS } from "./props.js";

const rnd = (a, b) => a + Math.random() * (b - a);
const FL = [[255, 240, 170], [255, 165, 45], [225, 65, 15], [100, 25, 10]];
function flameColor(u) {
  const x = Math.min(.999, u) * 3, i = Math.floor(x), f = x - i;
  return FL[i].map((v, k) => Math.round(v + (FL[i + 1][k] - v) * f));
}
function puff(parts, h) {
  const s = Math.random() < .5 ? -1 : 1, nx = -h.dy, ny = h.dx, sp = h.h * rnd(1.2, 2.2);
  parts.push({ k: 0, x: h.x + h.dx * h.h * 1.65 + nx * s * h.h * .1, y: h.y + h.dy * h.h * 1.65 + ny * s * h.h * .1,
    vx: h.dx * sp + nx * s * sp * .3 + rnd(-4, 4), vy: h.dy * sp - h.h * rnd(.5, 1), t: 0, life: rnd(2.2, 3.6), r0: h.h * .18, r1: h.h * rnd(.85, 1.35) });
}
function flame(parts, h) {
  const a = rnd(-.25, .25), c = Math.cos(a), s = Math.sin(a), dx = h.dx * c - h.dy * s, dy = h.dx * s + h.dy * c, sp = h.h * rnd(5, 9);
  parts.push({ k: 1, x: h.x + h.dx * h.h * 1.85, y: h.y + h.dy * h.h * 1.85, vx: dx * sp, vy: dy * sp - h.h, t: 0, life: rnd(.35, .7), r0: h.h * .25, r1: h.h * rnd(.7, 1) });
}

// ctx: the visible canvas context. layers: { low, high } cached canvases (back: background and wings; front: bodies).
// getSettings() returns { breath: "off" | "smoke" | "fire", moves: boolean } and is read every frame.
export function createAnimator(ctx, layers, getSettings) {
  const cv = ctx.canvas;
  let scene = null, raf = 0, last = 0, clock = 0, parts = [], hs = [], paused = false;

  // One frame: back layer, legs, front layer, heads (rotated about the neck). moving = false gives the rest pose.
  function frame(t, moving) {
    const sc = cv.width / cv.clientWidth;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layers.low, 0, 0);
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    if (scene.live) for (const g of scene.parts.legs) paintItems(ctx, legItems(g.spec, moving ? t : 0));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layers.high, 0, 0);
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    for (const g of scene.parts.props) paintItems(ctx, PROPS[g.c].moving(g.x, g.y, g.unit, g.pal, g.ph, moving ? t : 0)); // a few shapes each
    if (scene.live) scene.parts.heads.forEach((g, k) => {
      ctx.save();
      ctx.translate(g.pivot[0], g.pivot[1]); ctx.rotate(moving && hs[k] ? hs[k].angle : 0); ctx.translate(-g.pivot[0], -g.pivot[1]);
      paintItems(ctx, g.items);
      ctx.restore();
    });
  }

  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
    const { breath: mode, moves } = getSettings();
    for (const h of hs) {
      let a = 0;
      if (moves) {
        a = .035 * Math.sin(clock * 1.3 + h.ph); // slow idle sway
        if (h.shakeT > 0) { h.shakeT -= dt; const p = 1 - Math.max(0, h.shakeT) / h.shakeDur; a += .34 * Math.sin(p * Math.PI) * Math.sin(p * 26); } // quick shake
        else if ((h.nextShake -= dt) <= 0) { h.shakeDur = h.shakeT = rnd(.8, 1.2); h.nextShake = rnd(12, 30); }
      }
      h.angle = a;
      if (mode === "off" || parts.length > 500) continue;
      const g = h.g, c = Math.cos(a), s = Math.sin(a), bx = g.x - g.pivot[0], by = g.y - g.pivot[1];
      const pose = { x: g.pivot[0] + bx * c - by * s, y: g.pivot[1] + bx * s + by * c, dx: g.dx * c - g.dy * s, dy: g.dx * s + g.dy * c, h: g.h };
      if (h.flameT > 0) { h.flameT -= dt; h.acc += dt * 70; while (h.acc >= 1) { h.acc--; flame(parts, pose); } }
      else {
        if (mode === "fire" && (h.nextFlame -= dt) <= 0) { h.flameT = rnd(1, 1.6); h.nextFlame = rnd(14, 24); }
        if ((h.sm -= dt) <= 0) { puff(parts, pose); puff(parts, pose); h.sm = rnd(1.2, 2.8); }
      }
    }
    for (const p of parts) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const drag = Math.max(0, 1 - (p.k ? .9 : .6) * dt); p.vx *= drag; p.vy *= drag;
    }
    parts = parts.filter(p => p.t < p.life);
    frame(clock, moves);
    for (const p of parts) if (!p.k) {
      const u = p.t / p.life;
      ctx.fillStyle = `rgba(222,222,230,${(.55 * (1 - u) * Math.min(1, u * 5)).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * u, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = "lighter";
    for (const p of parts) if (p.k) {
      const u = p.t / p.life, g = flameColor(u);
      ctx.fillStyle = `rgba(${g[0]},${g[1]},${g[2]},${(.5 * (1 - u)).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * u, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    raf = requestAnimationFrame(tick);
  }

  // Whether the current scene has anything to animate under the current settings
  const animates = () => {
    const { breath, moves } = getSettings();
    return (breath !== "off" || moves) && (hs.length > 0 || scene.parts.legs.length > 0);
  };

  // (Re)start on a scene: resets particles and head state, draws the rest pose, and runs the loop if anything moves.
  // While paused the rest pose is drawn but the loop does not run, so the pause survives a redraw.
  function start(newScene) {
    if (newScene) scene = newScene;
    if (!scene) return;
    cancelAnimationFrame(raf);
    parts = []; clock = 0;
    hs = scene.parts.heads.map(g => ({ g, sm: rnd(.3, 2.5), nextFlame: rnd(3, 12), flameT: 0, acc: 0, angle: 0, shakeT: 0, shakeDur: 1, nextShake: rnd(2, 8), ph: rnd(0, 6.28) }));
    frame(0, false);
    if (paused || !animates()) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  // Pause holds the frame on screen; resume carries on from the same point
  function pause() { paused = true; cancelAnimationFrame(raf); }
  function resume() {
    if (!paused) return;
    paused = false;
    if (!scene || !animates()) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  return { start, pause, resume, isPaused: () => paused };
}
