// Pizza, fire and FX are painted in code; ducks, toppings, bowls and backgrounds are
// hand-drawn sprite images (see assets.js). Colours follow the −15%-orange palette.
import { PAL } from "./config.js";
import { TAU, clamp, mix, rng, makeCanvas } from "./util.js";
import { IMG, TOP, CHEESE } from "./assets.js";

const OUT = PAL.outline;
const OUT_SOFT = "rgba(107,62,42,.62)";

export function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); }
export function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); }
export function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}

// ── paper grain ────────────────────────────────────────────
let _grain = null;
export function grainPattern(c) {
  if (!_grain) {
    _grain = makeCanvas(160, 160);
    const g = _grain.getContext("2d");
    const im = g.createImageData(160, 160);
    const R = rng(7);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = R();
      im.data[i] = 110; im.data[i + 1] = 70; im.data[i + 2] = 40;
      im.data[i + 3] = v < 0.45 ? v * 46 : v > 0.97 ? 30 : 0;
    }
    g.putImageData(im, 0, 0);
  }
  return c.createPattern(_grain, "repeat");
}

// ── SPRITES ────────────────────────────────────────────────
/** Cover-fit rect of an image (iw x ih) into the box e = {x0,y0,x1,y1}; focusX (image px) is kept near
 *  stage x 195 when possible; optional anchor {imgY, y} pins image row imgY to stage y (zooming in if needed). */
export function coverRect(iw, ih, e, focusX, anchor) {
  const ew = e.x1 - e.x0, eh = e.y1 - e.y0;
  let k = Math.max(ew / iw, eh / ih);
  let oy;
  if (anchor) {
    k = Math.max(k, (anchor.y - e.y0) / anchor.imgY);
    oy = anchor.y - anchor.imgY * k;
    oy = Math.min(e.y0, Math.max(e.y1 - ih * k, oy));
  } else oy = e.y0 + (eh - ih * k) / 2;
  let ox = 195 - focusX * k;
  ox = Math.min(e.x0, Math.max(e.x1 - iw * k, ox));
  return { x: ox, y: oy, k, w: iw * k, h: ih * k, toX: (ix) => ox + ix * k, toY: (iy) => oy + iy * k };
}

/** A duck sprite standing with its feet at (x, y), height h (stage px). Squash/stretch around the feet. */
export function drawDuckSprite(c, img, o) {
  const h = o.h, w = (img.width / img.height) * h;
  c.save();
  c.translate(o.x, o.y);
  if (o.shadow !== false) {
    // v5c push2: soft contact shadow (radial, no hard edge) right under the feet; it shrinks/fades as the duck lifts
    const up = Math.max(0, o.lift || 0), k = 1 / (1 + up / 40), rx = w * 0.46 * k, ry = h * 0.06 * k;
    c.save(); c.translate(0, -3); c.scale(1, ry / rx);
    const gr = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, `rgba(70,34,18,${0.42 * k})`); gr.addColorStop(0.5, `rgba(70,34,18,${0.26 * k})`); gr.addColorStop(1, "rgba(80,40,22,0)");
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, rx, 0, Math.PI * 2); c.fill(); c.restore();
  }
  c.translate(0, -(o.lift || 0));
  c.rotate(o.tilt || 0);
  const sq = o.sq || 0;
  c.scale(1 + sq, 1 - sq);
  if (o.flip) c.scale(-1, 1);
  c.imageSmoothingQuality = "high";
  c.drawImage(o.hat ? hatless(img) : img, -w / 2, -h, w, h);
  if (o.hat) drawHatOn(c, o.hat, w, h);
  c.restore();
}
/** v5: shop chef hat layered over Chef Pang's own white hat (chef.webp is 474×720; its hat spans x 97–340,
 *  y 0–175, the head top/tuft sits at y≈130–185, brows at y≈190). The hat sprite's cuff sits at ~93% of its height.
 *  v5c push4: per-hat fit table — hats were ~1.6× the built-in hat and their cuff floated on the tuft; now each
 *  sprite is smaller and its cuff hugs the forehead (cuff bottom ≈ y 184, just above the brows). */
export const HAT_FIT = { cx: 222, bottom: 200, w: 256, rot: -0.05 };
const HAT_FITS = {
  "hats-0": { w: 252 },               // sage leaf
  "hats-1": { w: 252 },               // pink polka
  "hats-2": { w: 252, bottom: 198 },  // golden crown
  "hats-3": { w: 258, bottom: 202 },  // kneading (knit cuff is taller)
  "perk-bolt": { w: 244, bottom: 198 },
  "perk-baker": { w: 246, bottom: 198 },
};
const fitFor = (hat) => {
  const src = (hat && (hat.currentSrc || hat.src)) || "";
  const k = Object.keys(HAT_FITS).find((n) => src.includes(n + "."));
  return k ? { ...HAT_FIT, ...HAT_FITS[k] } : HAT_FIT;
};
/** push4: Chef Pang without the built-in white hat (cached), so its puffs never peek out beside a narrower shop hat.
 *  Clears the sprite above the forehead (y < 168 of 720) and the hat's side flaps at y 168–192; the worn hat covers the tuft. */
const HATLESS = new WeakMap();
function hatless(img) {
  let cv = HATLESS.get(img);
  if (cv) return cv;
  cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext("2d"), kx = img.width / 474, ky = img.height / 720;
  g.drawImage(img, 0, 0);
  g.clearRect(0, 0, img.width, Math.round(168 * ky));
  g.clearRect(0, Math.round(168 * ky), Math.round(150 * kx), Math.round(24 * ky));
  g.clearRect(Math.round(318 * kx), Math.round(168 * ky), img.width, Math.round(24 * ky));
  HATLESS.set(img, cv);
  return cv;
}
function drawHatOn(c, hat, w, h) {
  const kx = w / 474, ky = h / 720, f = fitFor(hat);
  const hw = f.w * kx, hh = hw * hat.height / hat.width;
  c.save();
  c.translate(-w / 2 + f.cx * kx, -h + f.bottom * ky);
  c.rotate(f.rot);
  c.drawImage(hat, -hw / 2, -hh, hw, hh);
  c.restore();
}

/** Topping sprite centred at (x, y); r ≈ old vector radius. Soft drop shadow first (light from top-left). */
export function drawToppingSprite(c, type, x, y, r, rot = 0, shadow = true) {
  const T = TOP[type]; if (!T) return;
  const S = (r * 2.5) / T.core; // core sprite (no padding) spans ~2.5 r
  const w = T.w * S, h = T.h * S;
  if (shadow) {
    c.save(); c.translate(x + r * 0.1, y + r * 0.2); c.rotate(rot);
    c.globalAlpha *= 0.8; c.drawImage(T.sh, -w / 2, -h / 2, w, h); c.restore();
  }
  c.save(); c.translate(x, y); c.rotate(rot);
  c.drawImage(T.img, -w / 2, -h / 2, w, h);
  c.restore();
}

/** Animated fire + glow over the oven mouth of the background art.
 *  v4: toned down to sit inside the painted flame — low alpha, warm amber (no pale-yellow core), soft rounded
 *  tongues with a gentle multi-frequency flicker; k > 1 while baking only lifts it slightly. */
export function drawFire(c, x, y, w, h, t, k = 1) {
  c.save();
  c.globalCompositeOperation = "lighter";
  const fl = 0.9 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 12.1 + 1.3) * 0.03 + Math.sin(t * 19.7) * 0.02;
  const ka = Math.min(1.15, k);
  const gy = y - h * 0.3;
  const gl = c.createRadialGradient(x, gy, 2, x, gy, w * 1.4);
  gl.addColorStop(0, `rgba(232,138,70,${0.2 * ka * fl})`); gl.addColorStop(0.6, `rgba(214,104,58,${0.07 * ka * fl})`); gl.addColorStop(1, "rgba(214,104,58,0)");
  c.fillStyle = gl; circ(c, x, gy, w * 1.4); c.fill();
  // translucent rounded tongues: the painted fire carries the detail, these only add motion
  const layers = [["rgba(214,98,56,", 1, 0.13], ["rgba(232,140,74,", 0.72, 0.12], ["rgba(240,178,108,", 0.45, 0.11]];
  const kh = 0.75 + 0.25 * Math.min(1.2, k);
  layers.forEach(([col, s, a], li) => {
    c.fillStyle = col + (a * ka * fl).toFixed(3) + ")";
    for (let i = -2; i <= 2; i++) {
      const fx = x + i * w * 0.21 * s;
      const fh = h * s * kh * (0.55 + 0.14 * Math.sin(t * (4.2 + i * 0.7) + i * 2 + li) + 0.06 * Math.sin(t * 9.1 + i)) * (1 - Math.abs(i) * 0.14);
      const fw = w * 0.24 * s + 2;
      const sway = Math.sin(t * 3.1 + i + li) * fw * 0.3;
      c.beginPath(); c.moveTo(fx - fw, y);
      c.bezierCurveTo(fx - fw * 1.1, y - fh * 0.55, fx + sway - fw * 0.35, y - fh * 0.95, fx + sway, y - fh);
      c.bezierCurveTo(fx + sway + fw * 0.35, y - fh * 0.95, fx + fw * 1.1, y - fh * 0.55, fx + fw, y); c.closePath(); c.fill();
    }
  });
  c.restore();
}
/** Soft additive glow (lamps, fairy bulbs). */
export function drawGlow(c, x, y, r, a, col = "246,226,160") {
  const g = c.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g; circ(c, x, y, r); c.fill();
}

// ── PIZZA ──────────────────────────────────────────────────
export function crustColor(b) {
  const stops = [[0, "#EED7A8"], [0.55, "#E8C78E"], [0.95, "#D8A45E"], [1.15, "#BF8248"], [1.32, "#8A5733"], [1.6, "#4E3020"]];
  for (let i = 1; i < stops.length; i++) {
    if (b <= stops[i][0]) {
      const [a0, c0] = stops[i - 1], [a1, c1] = stops[i];
      return mix(c0, c1, (b - a0) / (a1 - a0));
    }
  }
  return stops[stops.length - 1][1];
}

let _tmp = null;
function tmpCanvas(S) {
  if (!_tmp || _tmp.width !== S) _tmp = makeCanvas(S, S);
  const g = _tmp.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, S, S);
  return _tmp;
}

// Fix v3: painterly sauce texture (deep blotches, lighter streaks, seed flecks), built once, 512px.
let _sauceTex = null;
function sauceTex() {
  if (_sauceTex) return _sauceTex;
  const c = makeCanvas(512, 512), g = c.getContext("2d"), R = rng(77);
  for (let i = 0; i < 90; i++) { // deep cooked blotches
    const x = R() * 512, y = R() * 512, r = 10 + R() * 34;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(118,16,8,.55)"); gr.addColorStop(1, "rgba(118,16,8,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 70; i++) { // lighter brushed streaks
    const x = R() * 512, y = R() * 512, a = R() * TAU;
    g.fillStyle = "rgba(244,118,78,.38)"; ell(g, x, y, 9 + R() * 16, 2 + R() * 3, a); g.fill();
  }
  for (let i = 0; i < 160; i++) { // tiny herb / seed flecks
    const x = R() * 512, y = R() * 512;
    g.fillStyle = R() < 0.7 ? "rgba(96,20,10,.6)" : "rgba(250,170,110,.6)"; circ(g, x, y, 0.8 + R() * 1.6); g.fill();
  }
  return (_sauceTex = c);
}
function rimSpots(P) {
  if (P._rim) return P._rim;
  const R = rng(Math.floor((P.blisters[0] ? P.blisters[0][2] : 0.05) * 1e5) + 11), out = [];
  for (let i = 0; i < 30; i++) out.push([R() * TAU, 0.885 + R() * 0.085, 0.024 + R() * 0.036, true]);
  return (P._rim = out);
}

/** Render the pizza into canvas cv (covers [-1.3,1.3] in dough units). */
export function renderPizza(cv, P, t) {
  const g = cv.getContext("2d"), S = cv.width, U = S / 2.6;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  g.clearRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  const d = P.dough * U, b = P.bake;
  const sx = 1 + (P.squash || 0), sy = 1 - (P.squash || 0);
  g.scale(sx, sy);
  const wob = P.wobble || 0;
  const raw = P.stage === "dough", lumpy = !raw;
  const shape = (k = 1) => {
    g.beginPath();
    if (wob > 0.002) {
      const N = 56;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU;
        const q = d * k * (1 + wob * (0.6 * Math.sin(3 * a + t * 9) + 0.4 * Math.sin(5 * a - t * 7)));
        i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(q, 0);
      }
      g.closePath();
    } else if (lumpy && k > 0.98) { // hand-made, slightly irregular puffy rim (static, cheap)
      const N = 72;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU, q = d * k * (1 + 0.011 * Math.sin(7 * a + 0.6) + 0.007 * Math.sin(12 * a + 2.2) + 0.004 * Math.sin(23 * a));
        i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(q, 0);
      }
      g.closePath();
    } else g.arc(0, 0, d * k, 0, TAU);
  };

  const cc = raw ? crustColor(b) : mix(crustColor(Math.max(b, 0.85)), "#DC9440", 0.42); // warm golden crust once stretched
  // soft drop shadow
  g.save(); g.shadowColor = "rgba(80,40,20,.35)"; g.shadowBlur = U * 0.07; g.shadowOffsetY = U * 0.035;
  shape(); g.fillStyle = cc; g.fill(); g.restore();
  let gr = g.createRadialGradient(-d * 0.3, -d * 0.35, d * 0.1, 0, 0, d);
  gr.addColorStop(0, mix(cc, "#FFF4D8", raw ? 0.4 : 0.3)); gr.addColorStop(0.78, cc); gr.addColorStop(1, mix(cc, OUT, raw ? 0.32 : 0.4));
  shape(); g.fillStyle = gr; g.fill();
  if (!raw) {
    // puffy rim: seam shadow → lit top band → shaded outer edge
    gr = g.createRadialGradient(0, 0, d * 0.8, 0, 0, d);
    gr.addColorStop(0, "rgba(110,52,22,.4)"); gr.addColorStop(0.3, "rgba(255,232,180,0)");
    gr.addColorStop(0.55, "rgba(255,238,198,.34)"); gr.addColorStop(0.78, "rgba(255,232,180,0)"); gr.addColorStop(1, "rgba(104,48,20,.42)");
    shape(); g.fillStyle = gr; g.fill();
    // toasted blisters with a tiny cream highlight
    rimSpots(P).forEach(([a, q, s, toast]) => {
      const x = Math.cos(a) * q * d, y = Math.sin(a) * q * d, r = s * U;
      const bg = g.createRadialGradient(x, y, 0, x, y, r);
      if (toast) { bg.addColorStop(0, "rgba(140,72,28,.8)"); bg.addColorStop(0.5, "rgba(170,98,44,.42)"); bg.addColorStop(1, "rgba(190,124,60,0)"); }
      else { bg.addColorStop(0, "rgba(255,232,180,.42)"); bg.addColorStop(1, "rgba(255,232,180,0)"); }
      g.fillStyle = bg; circ(g, x, y, r); g.fill();
    });
    // directional light on the rim: top-left highlight, bottom-right shade
    g.lineCap = "round";
    g.strokeStyle = "rgba(110,52,22,.16)"; g.lineWidth = d * 0.05;
    g.beginPath(); g.arc(0, 0, d * 0.94, Math.PI * 0.05, Math.PI * 0.8); g.stroke();
  }
  const flat = P.stage === "dough" ? 0.8 : 0.86;
  // inner bed
  const bedC = mix("#F7E6C2", cc, 0.35);
  shape(flat); g.fillStyle = bedC; g.fill();
  gr = g.createRadialGradient(0, 0, d * flat * 0.7, 0, 0, d * flat);
  gr.addColorStop(0, "rgba(107,62,42,0)"); gr.addColorStop(1, "rgba(107,62,42,.22)");
  g.fillStyle = gr; shape(flat); g.fill();
  // rim highlight
  if (raw) {
    g.strokeStyle = "rgba(255,248,225,.32)"; g.lineWidth = d * 0.035;
    g.beginPath(); g.arc(0, 0, d * 0.94, Math.PI * 1.02, Math.PI * 1.62); g.stroke();
  } else { // soft painted sheen on the lit side of the rim (two wide, faint strokes instead of a crisp line)
    g.lineCap = "round";
    g.strokeStyle = "rgba(255,240,204,.18)"; g.lineWidth = d * 0.07;
    g.beginPath(); g.arc(0, 0, d * 0.925, Math.PI * 1.0, Math.PI * 1.65); g.stroke();
    g.strokeStyle = "rgba(255,246,220,.22)"; g.lineWidth = d * 0.028;
    g.beginPath(); g.arc(0, 0, d * 0.93, Math.PI * 1.1, Math.PI * 1.5); g.stroke();
  }
  g.lineCap = "butt";
  // v5: painted raw dough (dough.webp) scaled to the player's stretch; it fades into the code-painted golden
  // crust as the bake goes on (raw look on the table, toasted look out of the oven).
  // keeps ~half of the painted texture after baking; the rim is then toasted golden with a warm multiply
  const rawA = raw ? 1 : clamp(1 - (b - 0.12) / 0.55, 0.5, 1);
  if (rawA > 0 && IMG.dough) {
    g.save(); shape(); g.clip(); g.globalAlpha = rawA;
    g.drawImage(IMG.dough, -d * 1.004, -d * 1.004, d * 2.008, d * 2.008);
    const tk = clamp((b - 0.25) / 0.65);
    if (tk > 0) {
      g.globalAlpha = 1; g.globalCompositeOperation = "multiply";
      const rg = g.createRadialGradient(0, 0, d * 0.8, 0, 0, d);
      rg.addColorStop(0, `rgba(226,160,80,${0.25 * tk})`); rg.addColorStop(0.55, `rgba(222,150,66,${0.75 * tk})`); rg.addColorStop(1, `rgba(176,104,44,${0.85 * tk})`);
      g.fillStyle = rg; g.fillRect(-d, -d, d * 2, d * 2);
    }
    g.restore();
  }
  if (b < 0.35 && !IMG.dough) {
    g.fillStyle = `rgba(255,255,255,${0.45 * (1 - b / 0.35)})`;
    P.flour.forEach(([a, q, s]) => { circ(g, Math.cos(a) * q * d, Math.sin(a) * q * d, s * U); g.fill(); });
  }
  // sauce with gloss
  if (P.sauceCv && P.sauceAmt > 0) {
    const tc = tmpCanvas(S), tg = tc.getContext("2d");
    tg.drawImage(P.sauceCv, 0, 0, S, S);
    tg.globalCompositeOperation = "source-atop";
    tg.fillStyle = "rgba(150,24,12,.2)"; tg.fillRect(0, 0, S, S); // deeper, richer tomato
    tg.drawImage(sauceTex(), 0, 0, S, S);
    const sg = tg.createRadialGradient(S / 2, S / 2, U * 0.2, S / 2, S / 2, U * 0.95);
    sg.addColorStop(0, "rgba(255,120,90,.1)"); sg.addColorStop(1, "rgba(100,12,4,.34)");
    tg.fillStyle = sg; tg.fillRect(0, 0, S, S);
    // glossy wet highlights: soft bloom + crisp core
    P.gloss.forEach(([x, y, rx, ry, rot]) => {
      tg.fillStyle = "rgba(255,226,210,.16)"; ell(tg, S / 2 + x * U, S / 2 + y * U, rx * U * 1.6, ry * U * 1.9, rot); tg.fill();
      tg.fillStyle = "rgba(255,246,238,.5)"; ell(tg, S / 2 + x * U, S / 2 + y * U, rx * U * 0.6, ry * U * 0.55, rot); tg.fill();
    });
    if (b > 0.5) { tg.fillStyle = `rgba(90,20,8,${clamp((b - 0.5) * 0.45, 0, 0.5)})`; tg.fillRect(0, 0, S, S); }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(S / 2, S / 2); g.scale(sx, sy);
    if (!raw) { shape(0.845); g.clip(); }
    g.drawImage(tc, -S / 2, -S / 2); g.restore();
  }
  // cheese — v4: painted mozzarella patches stamped at the activated csites (random rotation/scale), clipped to
  // the bed. Pre-tinted variants crossfade raw → gold (golden spots at perfect) → burnt; nothing uses ctx.filter.
  if (P.cheeseAmt > 0 && P.csites && CHEESE.length) {
    g.save(); if (!raw) { shape(0.845); g.clip(); }
    const gold = clamp((b - 0.15) / 0.75), burnt = clamp((b - 1.05) / 0.45), grow = 1 + 0.08 * clamp(b / 0.9);
    const on = P.csites.filter((st) => st.on);
    const stamp = (st, img, a, ox = 0, oy = 0) => {
      const C = CHEESE[st.i % CHEESE.length], px = 0.4 * st.s * grow * U, k = px / C.core;
      g.save(); g.globalAlpha = a; g.translate(st.u * U + ox, st.v * U + oy); g.rotate(st.rot);
      g.drawImage(img(C), (-C.w * k) / 2, (-C.h * k) / 2, C.w * k, C.h * k); g.restore();
    };
    const fade = (st) => clamp((t - st.born) / 0.28);
    on.forEach((st) => stamp(st, (C) => C.sh, 0.32 * fade(st), U * 0.012, U * 0.02)); // soft cast shadow on the sauce
    on.forEach((st) => {
      const a = fade(st);
      stamp(st, (C) => C.raw, a);
      if (gold > 0) stamp(st, (C) => C.gold, a * gold);
      if (burnt > 0) stamp(st, (C) => C.burnt, a * burnt);
    });
    const sa = P.stage === "cheese" ? 1 : P.shredA || 0; // raw shreds while sprinkling, melting away afterwards
    if (sa > 0) { g.globalAlpha = sa; g.drawImage(P.cheeseCv, -S / 2, -S / 2, S, S); g.globalAlpha = 1; }
    g.restore();
  }
  // gentle inner shadow where the bed meets the rim
  if (!raw) {
    gr = g.createRadialGradient(0, 0, d * 0.845 * 0.8, 0, 0, d * 0.845 * 1.01);
    gr.addColorStop(0, "rgba(90,32,12,0)"); gr.addColorStop(0.75, "rgba(90,32,12,.1)"); gr.addColorStop(1, "rgba(90,32,12,.38)");
    shape(0.845 * 1.01); g.fillStyle = gr; g.fill();
  }
  // toppings
  const tr = P.topR * U;
  P.toppings.forEach((p) => {
    const sc = p.s == null ? 1 : p.s;
    g.save(); g.globalAlpha = 1;
    drawToppingSprite(g, p.type, p.x * U, p.y * U, tr * sc * (p.k || 1), p.rot);
    g.restore();
  });
  // golden bake tint + burnt darkening
  if (b > 0.2) {
    g.save(); g.globalCompositeOperation = "source-atop";
    g.fillStyle = `rgba(205,145,72,${0.1 * clamp(b)})`; g.fillRect(-S, -S, S * 2, S * 2);
    if (b > 1.08) { g.fillStyle = `rgba(55,28,12,${clamp((b - 1.08) / 0.5) * 0.62})`; g.fillRect(-S, -S, S * 2, S * 2); }
    g.restore();
  }
  // leopard char spots on rim
  if (b > 0.6) {
    const a = clamp((b - 0.6) / 0.6) * 0.85;
    P.char.forEach(([ang, q, s]) => {
      g.fillStyle = `rgba(92,52,28,${a})`;
      ell(g, Math.cos(ang) * q * d, Math.sin(ang) * q * d, s * U, s * U * 0.7, ang); g.fill();
    });
  }
  // paper / crayon grain over the whole pizza (only where painted)
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop";
  const gk = S / 520; g.scale(gk, gk); g.globalAlpha = 0.7;
  g.fillStyle = grainPattern(g); g.fillRect(0, 0, S / gk, S / gk);
  g.restore();
  // soft warm-brown hand-drawn outline
  shape(); g.strokeStyle = OUT_SOFT; g.lineWidth = Math.max(1.5, U * 0.016); g.stroke();
  g.save(); g.globalAlpha = 0.35; g.lineWidth = Math.max(1, U * 0.008);
  shape(0.995); g.stroke(); g.restore();
}

/** v4: painted wooden peel (peel.webp). (x, y) = centre of the round paddle, r = pizza-scale radius
 *  (the paddle is r·1.12, like the old code peel), sy = vertical perspective squash. Handle points down. */
export function drawPeel(c, x, y, r, sy = 1) {
  const im = IMG.peel;
  // measured on the 514×900 art: paddle centre (257, 258), paddle radius ≈ 257 px
  const k = (r * 1.12) / 257;
  c.save(); c.translate(x, y); c.scale(1, sy);
  c.fillStyle = "rgba(70,32,14,.22)"; ell(c, r * 0.04, r * 0.1, r * 1.16, r * 1.16); c.fill(); // contact shadow
  c.drawImage(im, -257 * k, -258 * k, im.width * k, im.height * k);
  c.restore();
}
/** v4: painted cream plate (plate.webp), centred at (x, y) with outer radius pr, vertical squash sy. */
export function drawPlate(c, x, y, pr, sy = 1, shadow = true, key = "plate") {
  const im = IMG[key] || IMG.plate, k = (pr * 2) / Math.max(im.width, im.height);
  c.save(); c.translate(x, y); c.scale(1, sy);
  if (shadow) { c.fillStyle = "rgba(90,40,20,.22)"; ell(c, pr * 0.03, pr * 0.07, pr * 1.02, pr * 1.0); c.fill(); }
  c.drawImage(im, (-im.width * k) / 2, (-im.height * k) / 2, im.width * k, im.height * k);
  c.restore();
}

export function drawHeart(c, x, y, s, col = PAL.heart) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = col; c.strokeStyle = OUT; c.lineWidth = 2 / Math.max(0.3, s) * 0.8;
  c.beginPath(); c.moveTo(0, 6);
  c.bezierCurveTo(-12, -2, -8, -12, 0, -6); c.bezierCurveTo(8, -12, 12, -2, 0, 6); c.closePath();
  c.fill(); c.stroke();
  c.fillStyle = "rgba(255,255,255,.7)"; ell(c, -4, -5, 2.2, 1.4, -0.6); c.fill();
  c.restore();
}
export function drawSparkle(c, x, y, s, col = "#FBF3D2") {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = col;
  c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(1.5, -1.5, 10, 0); c.quadraticCurveTo(1.5, 1.5, 0, 10); c.quadraticCurveTo(-1.5, 1.5, -10, 0); c.quadraticCurveTo(-1.5, -1.5, 0, -10); c.fill();
  c.restore();
}
/** v4: soft painted light rays — tapered wedges in translucent warm gold instead of hard sticks. */
export function drawRays(c, x, y, r0, r1, t, n = 14, col = "rgba(244,222,150,.75)") {
  c.save(); c.translate(x, y); c.rotate(t * 0.15);
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, L = (i % 2 ? 0.78 : 1) * (r1 - r0), hw = (i % 2 ? 0.035 : 0.05);
    c.beginPath();
    c.moveTo(Math.cos(a - hw) * r0, Math.sin(a - hw) * r0);
    c.lineTo(Math.cos(a) * (r0 + L), Math.sin(a) * (r0 + L));
    c.lineTo(Math.cos(a + hw) * r0, Math.sin(a + hw) * r0);
    c.closePath(); c.fill();
  }
  c.restore();
}
