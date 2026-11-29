// Image preloader + derived caches (topping sprites with soft shadows).
// Art: hand-drawn style images generated with Codex CLI image_generation, −15% orange.
import { TRAY_ORDER } from "./config.js";
import { makeCanvas } from "./util.js";

const BASE = "assets/img/";
const LIST = {
  "bg-shop": "bg-shop.webp", "bg-shop-front": "bg-shop-front.webp", "bg-table": "bg-table.webp", "bg-oven": "bg-oven.webp",
  chef: "chef.webp",
  "na-happy": "cust-na-happy.webp", "na-meh": "cust-na-meh.webp",
  "sali-happy": "cust-sali-happy.webp", "sali-meh": "cust-sali-meh.webp",
  "klah-happy": "cust-klah-happy.webp", "klah-meh": "cust-klah-meh.webp",
  peel: "peel.webp", plate: "plate.webp",
};
// v4: painted melted-mozzarella patches, used as stamps on the pizza
export const CHEESE_KEYS = ["a-0", "a-1", "a-2", "b-0", "b-1", "b-2"];
CHEESE_KEYS.forEach((k) => { LIST["cheese-" + k] = `cheese-${k}.webp`; });
// toppings-N / bowls-N follow TRAY_ORDER (pepper, corn, tomato, mushroom, basil), checked by eye.
TRAY_ORDER.forEach((t, i) => { LIST["top-" + t] = `toppings-${i}.webp`; LIST["bowl-" + t] = `bowls-${i}.webp`; });

export const IMG = {};
export const TOP = {}; // type → { img: canvas (sprite, max side = TOP_PX), sh: shadow canvas, w, h }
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
export const imgURL = (key) => BASE + LIST[key];

function load(key) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => { const done = () => { IMG[key] = im; res(); }; im.decode ? im.decode().then(done, done) : done(); };
    im.onerror = () => rej(new Error("image failed: " + LIST[key]));
    im.src = BASE + LIST[key];
  });
}

export async function preload(onProgress) {
  const keys = Object.keys(LIST);
  let n = 0;
  await Promise.all(keys.map((k) => load(k).then(() => { n++; onProgress && onProgress(n / keys.length); })));
  buildCheese();
  TRAY_ORDER.forEach((t) => {
    const im = IMG["top-" + t];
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
  });
}
