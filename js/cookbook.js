// ── v5c cookbook page art: 3 colour tiers made in code from ONE full-colour Codex scene (port of sepia.py compose3) ──
// unplayed ≈ 30 % saturation + cream wash (soft pastel), current ≈ 60 % + light wash, cleared = full colour (1.1 sat).
// Tier images and per-level masks are pre-rendered once (canvas) and composites are cached per progress state:
// nothing is filtered per frame. The tier change on a first clear is a ~0.8 s widening-circle reveal.
import { makeCanvas } from "./util.js";
const T = { done: [1.1, 0.0, 1.0], cur: [0.6, 0.16, 1.03], todo: [0.28, 0.46, 1.05] };
const CREAM = [250, 238, 214];
const cache = { tiers: null, masks: null, comp: new Map(), outside: null };
function tierImg(src, [sat, wash, br]) {
  const W = src.width, H = src.height, c = makeCanvas(W, H), g = c.getContext("2d");
  g.drawImage(src, 0, 0);
  const id = g.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2], l = r * 0.3 + gg * 0.59 + b * 0.11;
    d[i] = Math.min(255, (l + (r - l) * sat) * br * (1 - wash) + CREAM[0] * wash);
    d[i + 1] = Math.min(255, (l + (gg - l) * sat) * br * (1 - wash) + CREAM[1] * wash);
    d[i + 2] = Math.min(255, (l + (b - l) * sat) * br * (1 - wash) + CREAM[2] * wash);
  }
  g.putImageData(id, 0, 0);
  return c;
}
// nearest-anchor (Voronoi) masks at low resolution, box-blurred (feather), upscaled with smoothing when drawn
function buildMasks(W, H, zones, rect) {
  const k = 8, w = Math.ceil(W / k), h = Math.ceil(H / k), n = zones.length;
  const anchors = []; zones.forEach((z, i) => [z.node, ...z.extra].forEach(([x, y]) => anchors.push([x / k, y / k, i])));
  const own = new Int8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x * k, Y = y * k;
    if (X < rect[0] || Y < rect[1] || X > rect[2] || Y > rect[3]) { own[y * w + x] = -1; continue; }
    let best = 0, bd = 1e9; for (const [ax, ay, i] of anchors) { const d = (ax - x) ** 2 + (ay - y) ** 2; if (d < bd) { bd = d; best = i; } }
    own[y * w + x] = best;
  }
  const blur = (a) => { const t = new Float32Array(a.length); for (let pass = 0; pass < 3; pass++) { const r = 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let dx = -r; dx <= r; dx++) { const xx = x + dx; if (xx >= 0 && xx < w) { s += a[y * w + xx]; c++; } } t[y * w + x] = s / c; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy >= 0 && yy < h) { s += t[yy * w + x]; c++; } } a[y * w + x] = s / c; } } return a; };
  const toCanvas = (a) => { const c = makeCanvas(w, h), g = c.getContext("2d"), id = g.createImageData(w, h); for (let i = 0; i < a.length; i++) { id.data[i * 4 + 3] = Math.round(a[i] * 255); } g.putImageData(id, 0, 0); return c; };
  const masks = []; for (let i = 0; i < n; i++) { const a = new Float32Array(w * h); for (let j = 0; j < a.length; j++) a[j] = own[j] === i ? 1 : 0; masks.push(toCanvas(blur(a))); }
  const o = new Float32Array(w * h); for (let j = 0; j < o.length; j++) o[j] = own[j] === -1 ? 1 : 0;
  return { masks, outside: toCanvas(blur(o)) };
}
export function prepareTiers(img, zones, rect) {
  if (cache.tiers) return;
  cache.tiers = { done: tierImg(img, T.done), cur: tierImg(img, T.cur), todo: tierImg(img, T.todo) };
  const m = buildMasks(img.width, img.height, zones, rect); cache.masks = m.masks; cache.outside = m.outside;
}
function masked(tier, mask, W, H) {
  const c = makeCanvas(W, H), g = c.getContext("2d");
  g.drawImage(cache.tiers[tier], 0, 0); g.globalCompositeOperation = "destination-in"; g.imageSmoothingQuality = "high"; g.drawImage(mask, 0, 0, W, H);
  return c;
}
/** composite for states e.g. ["done","done","cur","todo","todo"] (cached) */
export function composite(states) {
  const key = states.join(",");
  if (cache.comp.has(key)) return cache.comp.get(key);
  const base = cache.tiers.todo, W = base.width, H = base.height, c = makeCanvas(W, H), g = c.getContext("2d");
  g.drawImage(base, 0, 0);
  g.drawImage(masked("done", cache.outside, W, H), 0, 0);
  states.forEach((s, i) => { if (s !== "todo") g.drawImage(masked(s, cache.masks[i], W, H), 0, 0); });
  if (cache.comp.size > 12) cache.comp.delete(cache.comp.keys().next().value);
  cache.comp.set(key, c);
  return c;
}
