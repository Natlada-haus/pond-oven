// ── v5c FX v2: hand-drawn sprite particles (Codex CLI sprites in assets/img/fx, ≤160 px) ──
// One pooled list drawn on the main canvas with drawImage only: no blur / filters per frame,
// transform + opacity only. Hard cap shared with the old particle list (≤ 40 on screen).
// Reduced motion → half the particles, no confetti, simple fades.
import { TAU, clamp, lerp, easeInOutCubic } from "./util.js";
export const FX_MAX = 40;
const pool = [];
let IMG = {}, reduced = false, budget = () => 0, scale = 1;
export function fxInit(images, otherCount) { IMG = images; budget = otherCount; }
export function fxReduced(on) { reduced = !!on; }
export const fxCount = () => pool.length;
export function fxClear() { pool.length = 0; }
// auto-quality: below 45 fps the counts halve
export function fxQuality(fps) { scale = fps < 45 ? 0.5 : 1; }
const R = (a, b) => a + Math.random() * (b - a);
function add(p) {
  if (pool.length + budget() >= FX_MAX) { // drop the oldest decorative particle (coins always win)
    const i = pool.findIndex((q) => q.kind !== "coin"); if (i < 0 || p.kind !== "coin" && pool.length < 6) return; pool.splice(i, 1);
  }
  pool.push(p);
}
const n = (k) => Math.max(1, Math.round(k * scale * (reduced ? 0.5 : 1)));
function sprite(k) { return IMG["fx/" + k]; }
/** presets: puff, drop, splat, sparkle, twinkle, steam, conf, star, coin, pop */
export function fx(kind, x, y, o = {}) {
  const count = n(o.n || 1);
  for (let i = 0; i < count; i++) {
    const a = o.a ?? Math.random() * TAU, sp = (o.sp ?? 60) * R(0.4, 1);
    const base = { kind, x, y, vx: Math.cos(a) * sp + (o.vx || 0), vy: Math.sin(a) * sp + (o.vy || 0), g: 0, drag: 2, life: 0, rot: R(0, TAU), vr: R(-2, 2), delay: (o.delay || 0) + (o.stagger || 0) * i };
    let p;
    switch (kind) {
      case "puff": p = { ...base, img: sprite(Math.random() < 0.5 ? "puff" : "puff2"), max: R(0.5, 0.75), s0: R(18, 26) * (o.size || 1), s1: 1.7, vy: base.vy - 20, vr: R(-0.6, 0.6) }; break;
      case "drop": p = { ...base, img: sprite("drop"), max: R(0.35, 0.5), s0: R(8, 13) * (o.size || 1), s1: 0.6, g: 380, drag: 1, rot: 0, vr: 0 }; break;
      case "splat": p = { ...base, img: sprite("splat"), max: 0.45, s0: R(14, 22) * (o.size || 1), s1: 1, pop: true, vx: 0, vy: 0, vr: 0 }; break;
      case "sparkle": case "twinkle": p = { ...base, img: sprite(kind), max: R(0.45, 0.8), s0: R(12, 22) * (o.size || 1), s1: 1, tw: true, drag: 3 }; break;
      case "steam": p = { ...base, img: sprite(Math.random() < 0.5 ? "steam" : "steam2"), max: R(1.1, 1.6), s0: R(34, 52) * (o.size || 1), s1: 1.4, vx: R(-6, 6), vy: R(-38, -26), drag: 0, rot: 0, vr: 0, sway: R(0, 6), alpha: o.alpha ?? 0.75 }; break;
      case "conf": if (reduced) return; if (o.slow) { p = { ...base, img: sprite(Math.random() < 0.5 ? "conf-pink" : "conf-green"), max: R(2.1, 2.5), s0: R(12, 16), s1: 1, g: 48, drag: 0.8, vy: R(-35, 5), vx: R(-22, 22), vr: R(-2.5, 2.5), sway: R(0, 6), fadeEnd: true }; break; } p = { ...base, img: sprite(Math.random() < 0.5 ? "conf-pink" : "conf-green"), max: R(2, 2.6), s0: R(11, 16), s1: 1, g: 55, drag: 1.2, vy: R(-160, -60), vx: R(-70, 70), vr: R(-4, 4), sway: R(0, 6), fadeEnd: true }; break;
      case "star": p = { ...base, img: sprite("star"), max: R(0.6, 0.9), s0: R(16, 26) * (o.size || 1), s1: 1, tw: true, drag: 2.5 }; break;
      case "pop": p = { ...base, img: sprite("tap-ripple"), max: 0.38, s0: 18 * (o.size || 1), s1: 2.4, vx: 0, vy: 0, vr: 0, rot: R(0, TAU), alpha: 0.7 }; break;
      case "coin": p = { ...base, img: sprite("coin"), max: R(0.6, 0.8), s0: 20, s1: 0.8, sx: x + R(-30, 30), sy: y + R(-10, 10), tx: o.tx, ty: o.ty, arc: R(60, 110), fly: true, rot: 0, vr: 0, onEnd: o.onEnd }; break;
      default: return;
    }
    if (!p.img) continue;
    add(p);
  }
}
export function fxUpdate(dt) {
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    if (p.delay > 0) { p.delay -= dt; continue; }
    p.life += dt;
    if (p.life >= p.max) { pool.splice(i, 1); if (p.onEnd) p.onEnd(); continue; }
    if (p.fly) { const k = easeInOutCubic(clamp(p.life / p.max)); p.x = lerp(p.sx, p.tx, k); p.y = lerp(p.sy, p.ty, k) - Math.sin(k * Math.PI) * p.arc; continue; }
    p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; p.vy += p.g * dt;
    p.x += p.vx * dt + (p.sway ? Math.sin(p.life * 3 + p.sway) * 12 * dt : 0); p.y += p.vy * dt; p.rot += p.vr * dt;
  }
}
export function fxDraw(c) {
  for (const p of pool) {
    if (p.delay > 0) continue;
    const k = p.life / p.max, im = p.img;
    let s = p.s0 * lerp(1, p.s1, k), a = (p.alpha || 1);
    if (p.tw) { s *= Math.sin(k * Math.PI); }
    else if (p.pop) { s *= Math.min(1, 0.4 + k * 4); a *= k > 0.7 ? (1 - k) / 0.3 : 1; }
    else if (p.fadeEnd) a *= k > 0.75 ? (1 - k) / 0.25 : 1;
    else if (p.kind === "steam") a *= Math.sin(k * Math.PI);
    else if (!p.fly) a *= 1 - k * k;
    if (s <= 0.5 || a <= 0.01) continue;
    const w = s * im.width / im.height;
    c.globalAlpha = a;
    if (p.rot) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.drawImage(im, -w / 2, -s / 2, w, s); c.restore(); }
    else c.drawImage(im, p.x - w / 2, p.y - s / 2, w, s);
  }
  c.globalAlpha = 1;
}
