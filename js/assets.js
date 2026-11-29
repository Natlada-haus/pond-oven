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
};
// toppings-N / bowls-N follow TRAY_ORDER (pepper, corn, tomato, mushroom, basil), checked by eye.
TRAY_ORDER.forEach((t, i) => { LIST["top-" + t] = `toppings-${i}.webp`; LIST["bowl-" + t] = `bowls-${i}.webp`; });

export const IMG = {};
export const TOP = {}; // type → { img: canvas (sprite, max side = TOP_PX), sh: shadow canvas, w, h }
export const TOP_PX = 160;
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
