// Image preloader + derived caches (topping sprites with soft shadows, bowls, cheese stamps).
// Art: hand-drawn style images made with AI image tools (Codex CLI image_generation), −15% orange.
import { TOPPINGS, TOP_ORDER, CUSTOMERS, SHOP, LOOKS, LOOK_TABS, SPECIALS } from "./content.js";
import { makeCanvas, rng } from "./util.js";

const BASE = "assets/img/";
const LIST = {
  "bg-shop": "bg-shop.webp", "bg-shop-front": "bg-shop-front.webp", "bg-table": "bg-table.webp", "bg-desk": "bg-desk.webp?v=20261203a", "bg-oven": "bg-oven.webp",
  chef: "chef.webp", "chef-nohat": "chef-nohat.webp", peel: "peel.webp", plate: "plate.webp", dough: "dough.webp",
};
// customers: <id>-happy | -neutral | -meh
Object.values(CUSTOMERS).forEach((c) => ["happy", "neutral", "meh"].forEach((m) => { LIST[`${c.sprite}-${m}`] = `cust-${c.sprite}-${m}.webp`; }));
// v4: painted melted-mozzarella patches, used as stamps on the pizza
export const CHEESE_KEYS = ["a-0", "a-1", "a-2", "b-0", "b-1", "b-2"];
CHEESE_KEYS.forEach((k) => { LIST["cheese-" + k] = `cheese-${k}.webp`; });
TOP_ORDER.forEach((t) => { const T = TOPPINGS[t]; LIST["top-" + t] = T.sprite + ".webp"; if (T.bowl) LIST["bowl-" + t] = T.bowl + ".webp"; });
// v5c: cookbook page art, drawn UI kit (Codex), FX v2 sprites
LIST["book/b01-page"] = "book/b01-page.webp";
["world-lotus", "world-wheat", "world-mushroom", "world-castle"].forEach((k) => { LIST["book/" + k] = `book/${k}.webp`; });
LIST["cheese-bowl"] = "cheese-bowl.webp";
["sparkle", "twinkle", "puff", "puff2", "splat", "drop", "steam", "steam2", "conf-pink", "conf-green", "star", "coin", "stamp-star", "tap-ripple"].forEach((k) => { LIST["fx/" + k] = `fx/${k}.webp`; });
["ui-back", "ui-cog", "ui-tasks", "ui-coin", "ui-star", "ui-star0", "ui-lock", "ui-tabL", "ui-tabR", "ribbon", "label", "seal-gold", "seal-red", "seal-king", "lock-envelope", "lock-frame", "lock-parchment", "sparkle", "twinkle", "sign-wood", "coin-plaque",
  "ing-0", "ing-1", "ing-2", "ing-3", "ing-4", "ing-5", "tile-daily", "tile-tools", "tile-ducks", "tile-settings", "ico-empty"].forEach((k) => { LIST["ui/" + k] = `ui/${k}.webp`; });
SHOP.forEach((it) => { if (it.img && !LIST[it.img]) LIST[it.img] = it.img + ".webp"; });
// v6 creator: the layered human chef. Boot loads body + skin mask + the free default layers; every other layer and all tiles
// load on demand (equipped ones are fetched right after the save is read, the rest when the creator opens).
LIST["chef/l-body"] = "chef/l-body.webp"; LIST["chef/l-skinmask"] = "chef/l-skinmask.webp";
const LAZY = { "creator/chef-stage": "creator/chef-stage.webp?v=20261202s5" };
const DEFAULT_LAYERS = new Set(["hair-bob", "hat-chef", "top-starter", "bot-khaki", "shoes-sneaker"]);
LOOKS.forEach((it) => {
  if (it.layer) { const k = "chef/l-" + it.layer, f = `chef/l-${it.layer}.webp?v=20261202h`; if (DEFAULT_LAYERS.has(it.layer)) LIST[k] = f; else LAZY[k] = f; }
  if (it.tile) LAZY["chef/" + it.tile] = `chef/${it.tile}.webp?v=20261202h`;
});
LOOK_TABS.forEach((t) => { LAZY["chef/t-ico-" + t.k] = `chef/t-${({ hair: "hair", hat: "hat", top: "top", bottom: "bot", shoes: "shoes", acc: "acc" })[t.k]}-${t.ico}.webp`; });
SPECIALS.forEach((d) => { LAZY["album/" + d.id] = `album/${d.id}.webp`; });
// batch 13: special-guest customer sprites (one pose each), fetched when a level with a guest is opened
SPECIALS.forEach((d) => { if (d.guest) LAZY[`g-${d.id}-neutral`] = `cust-g-${d.id}.webp`; });

export const IMG = {};
export const TOP = {}; // type → { img: canvas (sprite, max side = TOP_PX), sh: shadow canvas, w, h }
export const BOWL = {}; // type → canvas (painted bowl; new toppings get a bowl composed from bowls-1 + piled sprites)
export const TOP_PX = 160;
// v4: cheese stamp variants, pre-tinted once (no ctx.filter): raw (pale, freshly melted), gold (as painted,
// golden spots), burnt (dark), sh (soft cast-shadow silhouette). Each: { raw, gold, burnt, sh, w, h } (w/h = aspect).
export const CHEESE = [];
export const CHEESE_PX = 200;
function tinted(im, w, h, pad, fn) {
  const c = makeCanvas(w + pad * 2, h + pad * 2), g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(im, pad, pad, w, h);
  if (fn) { g.globalCompositeOperation = "source-atop"; fn(g, c.width, c.height); }
  return c;
}
function buildCheese() {
  CHEESE_KEYS.forEach((k) => {
    const im = IMG["cheese-" + k]; if (!im) return;
    const sc = CHEESE_PX / Math.max(im.width, im.height), w = Math.round(im.width * sc), h = Math.round(im.height * sc), pad = 8;
    const gold = tinted(im, w, h, pad, (g, W, H) => { g.fillStyle = "rgba(238,168,78,.1)"; g.fillRect(0, 0, W, H); }); // as painted, a touch warmer
    // raw = freshly melted: toasted spots washed to warm cream, painted creamy detail kept
    const raw = tinted(im, w, h, pad, (g, W, H) => { g.fillStyle = "rgba(253,241,206,.5)"; g.fillRect(0, 0, W, H); });
    const burnt = tinted(im, w, h, pad, (g, W, H) => { g.fillStyle = "rgba(92,46,18,.55)"; g.fillRect(0, 0, W, H); });
    const sh = makeCanvas(w + pad * 2, h + pad * 2), s = sh.getContext("2d");
    s.shadowColor = "rgba(110,30,12,.6)"; s.shadowBlur = 5; s.shadowOffsetX = 2000;
    s.drawImage(im, pad - 2000, pad, w, h);
    CHEESE.push({ raw, gold, burnt, sh, w: w + pad * 2, h: h + pad * 2, core: Math.max(w, h) });
  });
}
function buildTop(t) {
  const im = IMG["top-" + t]; if (!im) return;
  const k = TOP_PX / Math.max(im.width, im.height);
  const w = Math.round(im.width * k), h = Math.round(im.height * k), pad = 16;
  const spr = makeCanvas(w + pad * 2, h + pad * 2), g = spr.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(im, pad, pad, w, h);
  // soft shadow: blurred dark silhouette (shadowBlur via far-offset trick, works on iOS without ctx.filter)
  const sh = makeCanvas(w + pad * 2, h + pad * 2), s = sh.getContext("2d");
  s.shadowColor = "rgba(70,32,14,.55)"; s.shadowBlur = 7; s.shadowOffsetX = 2000;
  s.drawImage(im, pad - 2000, pad, w, h);
  TOP[t] = { img: spr, sh, w: w + pad * 2, h: h + pad * 2, core: Math.max(w, h) };
}
// Bowl for a topping that has no painted bowl: take the painted bowl of bowls-1, paint its inside as an
// empty cream bowl, then pile the topping's own sprites in it (clipped to the bowl's opening).
function buildBowl(t) {
  if (IMG["bowl-" + t]) { BOWL[t] = IMG["bowl-" + t]; return; }
  const base = IMG["bowl-corn"] || IMG["bowl-pepper"], T = TOP[t];
  if (!base || !T) return;
  const c = makeCanvas(base.width, base.height), g = c.getContext("2d");
  g.drawImage(base, 0, 0);
  // opening of bowls-1 (measured on the 268×293 art): centre (134, 121), radii 113 × 105
  const cx = 134 * base.width / 268, cy = 121, rx = 113 * base.width / 268, ry = 105;
  g.save(); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.clip();
  const gr = g.createRadialGradient(cx, cy + 14, 10, cx, cy, rx);
  gr.addColorStop(0, "#F3E3C6"); gr.addColorStop(0.75, "#E9D2AE"); gr.addColorStop(1, "#C9A47A");
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  const R = rng(t.length * 97 + t.charCodeAt(0));
  const pile = [];
  for (let i = 0; i < 11; i++) { const a = R() * Math.PI * 2, q = Math.sqrt(R()) * 0.7; pile.push([cx + Math.cos(a) * q * rx, cy + 8 + Math.sin(a) * q * ry, R() * Math.PI * 2]); }
  pile.sort((a, b) => a[1] - b[1]);
  const sz = rx * 0.95, k = sz / T.core;
  pile.forEach(([x, y, rot]) => {
    g.save(); g.translate(x + 3, y + 5); g.rotate(rot); g.globalAlpha = 0.7; g.drawImage(T.sh, -T.w * k / 2, -T.h * k / 2, T.w * k, T.h * k); g.restore();
    g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(T.img, -T.w * k / 2, -T.h * k / 2, T.w * k, T.h * k); g.restore();
  });
  // inner wall shadow at the top of the opening (depth)
  const sh = g.createLinearGradient(0, cy - ry, 0, cy - ry * 0.35);
  sh.addColorStop(0, "rgba(120,70,30,.35)"); sh.addColorStop(1, "rgba(120,70,30,0)");
  g.fillStyle = sh; g.fillRect(0, cy - ry, c.width, ry);
  g.restore();
  g.strokeStyle = "rgba(150,100,60,.35)"; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.stroke();
  BOWL[t] = c;
}
export const imgURL = (key) => BASE + (LIST[key] || LAZY[key]);
export const hasImg = (key) => !!IMG[key];

function load(key) {
  return new Promise((res) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => { const done = () => { IMG[key] = im; res(); }; im.decode ? im.decode().then(done, done) : done(); };
    im.onerror = () => res(); // degrade gracefully: missing art is simply skipped by the callers
    im.src = BASE + (LIST[key] || LAZY[key]);
  });
}

export async function preload(onProgress) {
  const keys = Object.keys(LIST);
  let n = 0;
  await Promise.all(keys.map((k) => load(k).then(() => { n++; onProgress && onProgress(n / keys.length); })));
  buildCheese();
  TOP_ORDER.forEach(buildTop);
  TOP_ORDER.forEach(buildBowl);
}
// v5c: on-demand art (creator / album). Resolves when every key has loaded or failed; failed keys stay out of IMG
// so callers can skip that item (never a grey box).
const lazyP = {};
export function loadLazy(keys) { return Promise.all(keys.map((k) => lazyP[k] || (lazyP[k] = IMG[k] ? Promise.resolve() : load(k)))); }
// small data-URL icon per topping (order chips / recipe card)
export function toppingIcon(t) {
  const T = TOP[t]; if (!T) return "";
  const c = makeCanvas(64, 64), g = c.getContext("2d"), k = 54 / Math.max(T.w, T.h) * 1.12;
  g.drawImage(T.img, 32 - T.w * k / 2, 32 - T.h * k / 2, T.w * k, T.h * k);
  return c.toDataURL();
}
export function bowlIcon(t) {
  const b = BOWL[t]; if (!b) return "";
  const c = makeCanvas(120, 130), g = c.getContext("2d"), k = Math.min(120 / b.width, 130 / b.height);
  g.drawImage(b, 60 - b.width * k / 2, 65 - b.height * k / 2, b.width * k, b.height * k);
  return c.toDataURL();
}
