import { GAME_TITLE, TAGLINE_TH, TAGLINE_EN, VERSION, STORAGE_KEY, PAL, CHEF, STEPS, INSTR, WEIGHTS, BAKE, BG } from "./config.js";
import { REWARDS, TOPPINGS, TOP_ORDER, TOP_PITCH, RECIPES, CUSTOMERS, REQ_PENALTY, reqText, dayDef, dayOrders, DAY_COUNT, SHOP, SHOP_RENAME, DECOR_POS, difficulty, CORNERS, buildOrder, helloLine, LOOKS, LOOK_TABS, LOOK_DEFAULT, SKINS, CHEF_ON_PLATE, CHEF_SPR, SPECIALS, GUESTS, custDef } from "./content.js";
import { BOOK, PAGES, ZONES, ZONE_RECT, SHELF } from "./levels/book01.js";
import { PERKS, DECOR_PERKS, LOOK_PERKS, DECOR_TOTAL_CAP, BONUS_CAP, bonusTotal, decorTotal, decorLine, lookLine, getPerkFrom, tierOf, perkLine, STAT_ICON } from "./perks.js";
import { questState, questEvent, questText, progressOf, allDone, REWARD, dateStr } from "./quests.js";
import { fx, fxInit, fxUpdate, fxDraw, fxCount, fxReduced, fxQuality, fxClear, FX_MAX } from "./fx.js";
import { prepareTiers, composite } from "./cookbook.js";
import { getStorePrice, restorePurchases, parentalGate, TIPS } from "./store.js";
import { clamp, lerp, TAU, easeOutBack, easeInOutCubic, rng, spring, makeCanvas, rgba } from "./util.js";
import { renderPizza, drawFire, drawGlow, drawPeel, drawPlate, drawHeart, drawSparkle, drawRays, drawDuckSprite, hatRise, drawToppingSprite, coverRect, ell, circ, rr } from "./art.js";
import { IMG, BOWL, preload, imgURL, loadLazy } from "./assets.js";
import { Audio } from "./audio.js";
import { track, events as playLog, exportJSON as playLogJSON, clearEvents as clearPlayLog } from "./analytics.js";

const $ = (s) => document.querySelector(s);
const cv = $("#cv");
const ctx = cv.getContext("2d");
const stageEl = $("#stage");
const audio = new Audio();

// ── save ───────────────────────────────────────────────────
// v5 adds: days {n: bestStars}, best {n: bestTotal}, owned {itemId}, hat / plate (equipped), decorOff {itemId}
const DEFAULT_SAVE = { coins: 0, xp: 0, done: {}, served: 0, met: {}, vol: 0.45, muted: false, music: true, haptics: true,
  days: {}, best: {}, owned: {}, hat: "hat-classic", plate: "plate-classic", decorOff: {},
  // v5b: first-play tutorial {seen, off}, corner = active festival id
  tut: { seen: {}, off: false }, corner: null, chefHi: false,
  // v5c: days = Book 1 level index → best stars; decorEq = equipped decor (perk slot); quests = daily decree state;
  // bonusStars = quest stars (star corners only); paid = coins already paid per order key (retry-safe);
  // unlockSeen = the L20 unlock card was shown once; reduceMotion; ver
  decorEq: "decor-none", quests: null, bonusStars: 0, paid: {}, unlockSeen: false, reduceMotion: false, ver: "5c",
  // loop r3: crispTip = the one-time extra-crispy tip card was shown
  crispTip: false,
  // v5c creator: the chef's look (cosmetic only — never read by perks or scoring). skin 0..5, slot ids from LOOKS
  look: structuredClone(LOOK_DEFAULT),
  // v6: names {chef, shop, asked}; asked = the gentle first-play name card was shown once
  names: { chef: "เชฟปิ๊ง", shop: "ร้านพิซซ่าริมบึง", asked: false } };
let save = structuredClone(DEFAULT_SAVE);
// v6 names: chef 1–12, shop 1–16 visible characters; Thai (with combining marks), English letters, digits, single spaces only.
const NAME_DEF = { chef: "เชฟปิ๊ง", shop: "ร้านพิซซ่าริมบึง" };
const NAME_MAX = { chef: 12, shop: 16 };
const THAI_MARKS = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/; // vowels above/below + tone marks: they do not count as a character
const NAME_OK = /^[\u0E01-\u0E30\u0E32\u0E33\u0E40-\u0E46\u0E31\u0E34-\u0E3A\u0E47-\u0E4EA-Za-z0-9 ]+$/;
const BAD_WORDS = ["fuck", "shit", "bitch", "cunt", "dick", "pussy", "slut", "whore", "nigg", "fag", "porn", "sex", "rape", "nazi", "asshole", "bastard", "cock", "ควย", "หี", "เหี้ย", "สัส", "สัด", "แม่ง", "มึง", "กู", "ไอ้", "อีดอก", "ตอแหล", "เย็ด", "แตด", "ชาติหมา", "ระยำ", "ห่า", "จัญไร", "เสือก", "ส้นตีน", "ปัญญาอ่อน", "โง่", "ควาย"];
function nameLen(s) { let n = 0; for (const ch of s) if (!THAI_MARKS.test(ch)) n++; return n; }
/** → { ok, name, err } ; err is a gentle Thai hint */
function checkName(kind, raw) {
  const s = String(raw == null ? "" : raw).normalize("NFC").replace(/\s+/g, " ").trim();
  if (!s) return { ok: false, err: "ใส่ชื่ออย่างน้อย 1 ตัวนะ" };
  if (!NAME_OK.test(s)) return { ok: false, err: "ใช้ได้เฉพาะตัวอักษรไทย อังกฤษ ตัวเลข และเว้นวรรคนะ" };
  if (nameLen(s) > NAME_MAX[kind]) return { ok: false, err: `ชื่อยาวไปหน่อย ใส่ได้ไม่เกิน ${NAME_MAX[kind]} ตัวนะ` };
  const flat = s.toLowerCase().replace(/[ 0-9]/g, "");
  if (BAD_WORDS.some((w) => flat.includes(w))) return { ok: false, err: "ลองใช้ชื่อที่น่ารักกว่านี้นะ" };
  return { ok: true, name: s };
}
function sanitizeNames(n) {
  const o = n && typeof n === "object" ? n : {};
  const pick = (k) => { const r = typeof o[k] === "string" ? checkName(k, o[k]) : null; return r && r.ok ? r.name : NAME_DEF[k]; };
  return { chef: pick("chef"), shop: pick("shop"), asked: !!o.asked };
}
// v5/v5b → v5c silent migration: one mode (drop mode), 12 days → 20 levels (progress kept proportionally),
// renamed shop items become tier-1 perk items, the old single daily goal is dropped (decrees replace it).
const rewardProg = (id, sv = save) => { const R = REWARDS[id]; if (!R) return null; const d = sv.days || {}; let have = 0;
  if (R.t === "clear") have = d[R.n] >= 1 ? 1 : 0; else if (R.t === "all") { for (let k = 1; k <= DAY_COUNT; k++) if (d[k] >= 1) have++; } else for (let k = 1; k <= DAY_COUNT; k++) if (d[k] === 3) have++;
  const need = R.t === "clear" ? 1 : R.t === "all" ? DAY_COUNT : R.n; return { met: have >= need, have, need, ...R }; };
function migrate(o) {
  const out = { ...structuredClone(DEFAULT_SAVE), ...o };
  if (!o.tut) out.tut = { seen: {}, off: (o.served || 0) > 0 };
  if (o.ver !== "5c") {
    delete out.mode; delete out.daily;
    const old = o.days || {}; let k = 0; while (old[k + 1] >= 1) k++;
    const nd = {}, cleared = Math.min(20, Math.floor((k * 20) / 12));
    for (let j = 1; j <= cleared; j++) nd[j] = Math.max(1, old[Math.min(12, Math.ceil((j * 12) / 20))] || 1);
    out.days = nd; out.best = {};
    const own = {};
    for (const id in o.owned || {}) { const nid = SHOP_RENAME[id] || id; if (SHOP.find((i) => i.id === nid)) own[nid] = PERKS[nid] ? 1 : true; }
    out.owned = own;
    out.hat = SHOP_RENAME[o.hat] || o.hat || "hat-classic"; out.plate = SHOP_RENAME[o.plate] || o.plate || "plate-classic";
    if (!SHOP.find((i) => i.id === out.hat) || !(own[out.hat] || out.hat === "hat-classic")) out.hat = "hat-classic";
    if (!SHOP.find((i) => i.id === out.plate) || !(own[out.plate] || out.plate === "plate-classic")) out.plate = "plate-classic";
    if (own["decor-lantern"]) out.decorEq = "decor-lantern";
    out.ver = "5c";
  }
  // v5c creator: additive — fill missing look fields; an unknown or unowned item falls back to that slot's free default
  const lk = { ...LOOK_DEFAULT, ...(o.look && typeof o.look === "object" ? o.look : {}) };
  lk.skin = Number.isInteger(lk.skin) && lk.skin >= 0 && lk.skin < SKINS.length ? lk.skin : LOOK_DEFAULT.skin;
  LOOK_TABS.forEach((t) => { const it = LOOKS.find((i) => i.id === lk[t.k] && i.kind === t.kind); if (!it || !((it.price === 0 && !REWARDS[it.id]) || out.owned[it.id] || rewardProg(it.id, out)?.met)) lk[t.k] = LOOK_DEFAULT[t.k]; });
  { const cc = lk.col && typeof lk.col === "object" ? lk.col : {}; lk.col = {}; LOOK_TABS.forEach((t) => { const v = Math.floor(+cc[t.k]); lk.col[t.k] = v >= 1 && v <= 3 ? v : 0; }); }
  lk.fav = !!lk.fav;
  out.look = lk;
  // v6: the layered chef replaced the v5c look pieces. Anything bought from the old sheet is refunded once, in coins.
  const OLD_PRICE = { "c-hat-baker": 100, "c-hat-polka": 160, "c-hat-sage": 100, "c-hat-crown": 150, "c-apron-mint": 120, "c-apron-rose": 120, "c-shirt-stripe": 100, "c-shorts-brown": 100, "c-pants-black": 120, "c-skirt-cream": 120, "c-pants-hound": 100, "c-pants-check": 100, "c-sneakers": 100, "c-boots": 150, "c-acc-tomato": 80 };
  for (const id of Object.keys(out.owned || {})) if (id.startsWith("c-") && !LOOKS.find((i) => i.id === id)) { out.coins = (out.coins | 0) + (OLD_PRICE[id] || 0); delete out.owned[id]; }
  // v6: chef + shop names (player-chosen, validated on input; an old or tampered save falls back to the defaults)
  out.names = sanitizeNames(o.names);
  return out;
}
try {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) save = migrate(JSON.parse(raw));
} catch (e) { /* private mode */ }
function persist() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
const unlockedDay = () => { let n = 1; while (save.days[n] >= 1) n++; return n; }; // next day opens with ≥1 star
const shopItem = (id) => SHOP.find((i) => i.id === id);
const owns = (id) => !!save.owned[id] || shopItem(id)?.price === 0;
const lookItem = (id) => LOOKS.find((i) => i.id === id);
const ownsLook = (id) => { const it = lookItem(id); return !!it && ((it.price === 0 && !REWARDS[id]) || !!save.owned[id] || !!rewardProg(id)?.met); }; // free items always owned; reward outfits open by play // free items always owned
const getPerk = (stat) => getPerkFrom(save, stat);
const LV = (n) => BOOK.levels[Math.min(n, DAY_COUNT) - 1];
const levelStars = () => Object.entries(save.days).reduce((a, [k, v]) => a + (+k <= DAY_COUNT ? v || 0 : 0), 0);
const reduced = () => save.reduceMotion || matchMedia("(prefers-reduced-motion: reduce)").matches;
const hatImg = () => { const it = shopItem(save.hat); return it && it.img ? IMG[it.img] : null; };
const plateKey = () => shopItem(save.plate)?.img || "plate";
const totalStars = () => levelStars() + (save.bonusStars || 0); // star corners count quest bonus stars too
const cornerOpen = (c) => totalStars() >= c.stars;
const activeCorner = () => { const c = CORNERS.find((k) => k.id === save.corner); return c && cornerOpen(c) ? c : null; };
// difficulty knobs of the level being played (one mode; perks applied once when the level starts)
const DF = () => (G.day && G.day.diff) || difficulty(dayDef(1));
function withPerks(D) {
  const out = { ...D, bake: D.bake.slice() };
  out.tol = D.tol * (1 + getPerk("doughTol"));
  const w = getPerk("bakeWindow"), c = (D.bake[0] + D.bake[1]) / 2, h = (D.bake[1] - D.bake[0]) / 2 * (1 + w);
  out.bake = [+(c - h).toFixed(3), +(c + h).toFixed(3)];
  return out;
}
// ── v5c daily decrees (js/quests.js): what the player has unlocked decides which quests are doable ──
let todayOverride = null;
const todayStr = () => todayOverride || dateStr();
function questCtx() {
  const un = unlockedDay(), tops = new Set(), ducks = new Set(), reqs = new Set(), recipes = [];
  for (let n = 1; n <= Math.min(un, DAY_COUNT); n++) { const d = dayDef(n); d.tops.forEach((t) => tops.add(t)); d.cust.forEach((c) => ducks.add(c)); d.reqs.forEach((r) => reqs.add(r)); }
  BOOK.levels.forEach((L) => { if (L.unlocks && save.days[L.index] >= 1) recipes.push(L.unlocks); });
  return { unlocked: un, tops, ducks, reqs, recipes, festival: CORNERS.some((c) => totalStars() >= c.stars) };
}
function quests() { const Q = questState(save, questCtx(), todayStr()); return Q; }

// ── haptics (feature-detected; iOS Safari has none → visuals+audio always paired) ──
const canVibrate = typeof navigator.vibrate === "function";
function buzz(p) {
  if (!canVibrate || !save.haptics) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate(p); } catch (e) { /* ignore */ }
}

// ── global state ───────────────────────────────────────────
const G = {
  scene: "boot", t: 0, W: 390, H: 760, s: 1, ox: 0, oy: 0, dpr: 1, vw: 0, vh: 0,
  shake: 0, trans: null, step: -1, cust: null, chef: null, pizza: null, score: null,
  ptr: null, bgs: {}, L: {}, sceneT: 0, toppingIcons: {},
};
const parts = [];

// ── layout ─────────────────────────────────────────────────
function insets() {
  const cs = getComputedStyle($("#safe-probe"));
  return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
}
// polish-1202: small grey sub-lines never render under 12 px. The stage scales by s (360-wide phones: s≈0.92), so on a
// scaled-down stage every 11.5–12.9 px CSS size is lifted to 12/s (≤ 13 px) — 390+ screens keep the designed sizes.
let minTextS = 1;
function minText(s) {
  const want = s < 0.995 ? Math.min(13, 12 / s) : 0; if (want === minTextS) return; minTextS = want;
  for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch { continue; }
    for (const r of rules) { const st = r.style; if (!st || !st.fontSize) continue;
      if (st.__fs == null) { const m = /^(\d+(?:\.\d+)?)px$/.exec(st.fontSize); st.__fs = m && +m[1] >= 11.5 && +m[1] < 12.95 ? st.fontSize : ""; }
      if (!st.__fs) continue;
      st.setProperty("font-size", want ? Math.max(parseFloat(st.__fs), want).toFixed(2) + "px" : st.__fs, st.getPropertyPriority("font-size")); } }
}
function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const ins = insets();
  const aw = vw - ins.l - ins.r, ah = vh - ins.t - ins.b;
  let s = aw / 390, H = ah / s;
  // polish-1202: tablets / wide screens get the phone's proportions (≥ 780 logical px tall) instead of a squashed 640 column, so every
  // screen (book, shop list, creator grid) keeps its phone layout at one consistent scale; small landscape-ish phones keep the 640 floor
  const minH = aw >= 600 ? 780 : 640;
  if (H < minH) { H = minH; s = ah / minH; }
  G.vw = vw; G.vh = vh; G.s = s; G.H = H;
  G.ox = ins.l + (aw - 390 * s) / 2; G.oy = ins.t + (ah - H * s) / 2;
  G.dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.width = Math.round(vw * G.dpr); cv.height = Math.round(vh * G.dpr);
  stageEl.style.height = H + "px";
  stageEl.style.transform = `translate(${G.ox}px, ${G.oy}px) scale(${s})`;
  // v5 safe area (stage px): buttons sit ≥ max(inset-bottom + 16px, 32px) above the screen bottom,
  // the HUD ≥ 10px below the safe-area top. The stage already starts below the top inset / ends above the bottom one.
  const sb = Math.max(14, (Math.max(ins.b + 16, 32) - ins.b - Math.max(0, G.vh - G.oy - H * s - ins.b)) / s); // loop r3: ≥ inset+16 on notched phones (unchanged 32px when inset is 0)
  const st = Math.max(8, (10 - Math.max(0, G.oy - ins.t)) / s);
  G.sb = sb; G.st = st;
  document.documentElement.style.setProperty("--sb", sb.toFixed(1) + "px");
  document.documentElement.style.setProperty("--st", st.toFixed(1) + "px");
  document.documentElement.style.setProperty("--s", s.toFixed(4));
  minText(s);
  const L = G.L;
  L.W = 390; L.H = H;
  // play area between the instruction card (top) and the bowls / bottom bar
  const topY = st + 162, botY = sb + 168;
  L.px = 188; L.py = Math.round((topY + H - botY) / 2);
  L.R = Math.max(96, Math.min(136, Math.floor((H - botY - topY) / 2 - 4))); // polish-1202: a bigger, more appetising pizza
  L.trayY = H - sb - 112;
  layoutTrays();
  document.documentElement.style.setProperty("--toast", Math.round(L.py - 36) + "px");
  // background art placement (cover-fit to the whole viewport) + anchors derived from the images
  const e = extents();
  L.bgShop = coverRect(BG.W, BG.H, e, BG.shop.focusX, { imgY: BG.shop.counterY, y: Math.max(455, Math.round(H * 0.583)) });
  L.bgTable = coverRect(BG.W, BG.H, e, BG.table.focusX);
  L.bgOven = coverRect(BG.W, BG.H, e, BG.oven.focusX);
  // shop diorama (shop scene): the whole painted shop, image rows 120–1060, fitted into the top part of the screen
  { const top = st + 34, k = Math.max(390 / BG.W, (H * 0.43) / 940); L.bgDio = { k, x: 195 - 470 * k, y: top - 120 * k, toX: (ix) => 195 + (ix - 470) * k, toY: (iy) => top + (iy - 120) * k, w: BG.W * k, h: BG.H * k }; }
  L.counterY = Math.round(L.bgShop.toY(BG.shop.counterY));
  const so = BG.shop.oven;
  L.oven = { x: L.bgShop.toX(so.x), y: L.bgShop.toY(so.y), r: so.r * L.bgShop.k };
  // oven close-up scene: mouth geometry from the painted oven
  const bo = L.bgOven, O = BG.oven;
  L.ovenC = { x: bo.toX(O.x), archY: bo.toY(O.archY), r: O.r * bo.k, fireY: bo.toY(O.fireY) };
  L.ovenC.mw = L.ovenC.r * 2; L.ovenC.mh = bo.toY(O.floorY) - (L.ovenC.archY - L.ovenC.r);
  L.ovenBase = bo.toY(O.floorY);
  L.mouthY = lerp(L.ovenC.fireY, L.ovenBase, 0.5);
  L.gaugeY = Math.round(bo.toY(O.ledgeY));
  L.peelY = Math.min(H - sb - 126, Math.max(L.gaugeY + 150, L.ovenBase + 160));
  // result
  L.resY = Math.round(st + 70 + 142 + (H - st - 70 - 142 - sb - 250) / 2);
  L.resR = Math.max(80, Math.min(112, Math.floor((H - st - 70 - 142 - sb - 250) / 2)));
  G.bgs = {};
  allocPizzaCanvas();
  if (G.cust && (G.scene === "order" || G.scene === "serve")) layoutCustomer();
  if (G.scene === "result") layoutResult();
  if (G.scene === "creator") { G.crL = crLayout(); const C = G.crL.chef; if (G.chef) { G.chef.x = C.x; G.chef.y = C.feet; G.chef.scale = C.h / DUCK_H; } renderCreator(); }
  $("#rotate").classList.toggle("hide", !(vw > vh && vh < 520 && matchMedia("(pointer: coarse)").matches));
}
// bowls for the current order (5 or 6 across the bottom)
function layoutTrays() {
  const L = G.L, list = G.order ? G.order.trays : TOP_ORDER.slice(0, 5), n = list.length, w = 390 / n;
  L.bowlW = Math.min(72, w - 6);
  L.trays = list.map((type, i) => ({ type, x: Math.round(w * (i + 0.5)), y: L.trayY }));
  const lab = $("#tray-labels");
  lab.style.top = (L.trayY + 34) + "px";
  lab.innerHTML = L.trays.map((t) => `<span style="left:${t.x}px">${TOPPINGS[t.type].th}</span>`).join("");
}
function extents(sc = 1) { return { x0: -G.ox / G.s, y0: -G.oy / G.s, x1: (G.vw - G.ox) / G.s, y1: (G.vh - G.oy) / G.s }; }
// polish-1202 (batch 12): where the painted art does not reach the screen edge (tall phones) its edge rows are stretched out — no flat band / seam
function edgeFill(g, im, r) {
  const e = extents(); if (!im) return;
  if (r.y > e.y0 + 0.5) { g.drawImage(im, 0, 0, im.width, 3, r.x, e.y0 - 1, r.w, r.y - e.y0 + 2); g.fillStyle = "rgba(90,45,25,.18)"; g.fillRect(r.x, e.y0 - 1, r.w, r.y - e.y0 + 2); }
  const by = r.y + r.h; if (by < e.y1 - 0.5) { g.drawImage(im, 0, im.height - 3, im.width, 3, r.x, by - 1, r.w, e.y1 - by + 2); }
}
function bg(name) {
  if (G.bgs[name]) return G.bgs[name];
  const k = Math.min(G.dpr, 2);
  const c = makeCanvas(G.vw * k, G.vh * k), g = c.getContext("2d");
  g.setTransform(k * G.s, 0, 0, k * G.s, k * G.ox, k * G.oy);
  g.imageSmoothingQuality = "high";
  const L = G.L;
  if (name === "table") {
    // polish-1202 (batch 4/8): the prep steps keep the painted shop around them — the shop scene (softly dimmed) behind,
    // the painted prep table (cloth, rolling pin, basil, lamp) fitted to the width under the pizza, its ends feathered.
    const e = extents(), rs = L.bgShop, im = IMG["bg-table"];
    edgeFill(g, IMG["bg-shop"], rs); g.drawImage(IMG["bg-shop"], rs.x, rs.y, rs.w, rs.h);
    g.fillStyle = "rgba(90,45,25,.22)"; g.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0);
    const k = 402 / im.width, w = im.width * k, h = im.height * k, x = 195 - w / 2, y = Math.round(L.py - h * 0.6);
    const tc = makeCanvas(Math.ceil(w), Math.ceil(h)), tg = tc.getContext("2d"); tg.imageSmoothingQuality = "high"; tg.drawImage(im, 0, 0, w, h);
    tg.globalCompositeOperation = "destination-in";
    const fg = tg.createLinearGradient(0, 0, 0, h); fg.addColorStop(0, "rgba(0,0,0,0)"); fg.addColorStop(0.07, "#000"); fg.addColorStop(0.93, "#000"); fg.addColorStop(1, "rgba(0,0,0,0)");
    tg.fillStyle = fg; tg.fillRect(0, 0, w, h);
    g.save(); g.shadowColor = "rgba(60,25,10,.35)"; g.shadowBlur = 18; g.drawImage(tc, x, y); g.restore();
  }
  else if (name === "shop") { const r = L.bgShop; edgeFill(g, IMG["bg-shop"], r); g.drawImage(IMG["bg-shop"], r.x, r.y, r.w, r.h); }
  else if (name === "counter") { // counter + items layer, drawn over the customer
    const r = L.bgShop, im = IMG["bg-shop-front"];
    g.drawImage(im, r.x, r.toY(BG.shop.frontTop), im.width * r.k, im.height * r.k);
  } else if (name === "creator") { // v5c creator stage: the staged shop plate, chef lifted out (cream until it has loaded)
    const e = extents(), r = (G.crL || crLayout()).stage, im = IMG["creator/chef-stage"];
    g.fillStyle = "#E9B9A0"; g.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0);
    if (im) { edgeFill(g, im, { x: r.x, y: r.y, w: 1024 * r.k, h: 1536 * r.k }); g.drawImage(im, r.x, r.y, 1024 * r.k, 1536 * r.k); }
  } else if (name === "oven") { const r = L.bgOven; edgeFill(g, IMG["bg-oven"], r); g.drawImage(IMG["bg-oven"], r.x, r.y, r.w, r.h); }
  else if (name === "book") { // cookbook: warm dark desk behind the book
    const e = extents(), gr = g.createRadialGradient(195, (e.y0 + e.y1) * 0.35, 20, 195, (e.y0 + e.y1) * 0.4, (e.y1 - e.y0) * 0.8);
    gr.addColorStop(0, "#5b3a29"); gr.addColorStop(1, "#2c1b14"); g.fillStyle = gr; g.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0);
    const dk = IMG["bg-desk"]; // polish-1202: painted lamp-lit desk (props at the edges) instead of flat dark bands beside the book on tablets
    if (dk) { const w = e.x1 - e.x0, h = e.y1 - e.y0, sc = Math.max(w / dk.width, h / dk.height), dw = dk.width * sc, dh = dk.height * sc;
      g.drawImage(dk, e.x0 + (w - dw) / 2, e.y0 + (h - dh) / 2, dw, dh); }
  } else if (name === "dio") { // shop scene: whole shop as a diorama at the top + decor placed in it
    const r = L.bgShop; g.drawImage(IMG["bg-shop"], r.x, r.y, r.w, r.h);
    const d = L.bgDio; g.drawImage(IMG["bg-shop"], d.x, d.y, d.w, d.h);
  }
  if (name !== "counter" && name !== "book") vignette(g, extents());
  G.bgs[name] = c;
  return c;
}
function vignette(g, e) {
  const cx = (e.x0 + e.x1) / 2, cy = (e.y0 + e.y1) / 2;
  const v = g.createRadialGradient(cx, cy * 0.9, Math.min(e.x1 - e.x0, e.y1 - e.y0) * 0.45, cx, cy, Math.max(e.x1 - e.x0, e.y1 - e.y0) * 0.75);
  v.addColorStop(0, "rgba(90,40,20,0)"); v.addColorStop(1, "rgba(90,40,20,.22)");
  g.fillStyle = v; g.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0);
}
// ── pizza model ────────────────────────────────────────────
const PN = 40, PSPAN = 2.6; // coverage grid over [-1.3,1.3]
function newPizza(seed) {
  const R = rng(seed);
  const P = {
    stage: "dough", dough: 0.38, wobble: 0, squash: 0, sqv: 0, bake: 0,
    sauceCv: makeCanvas(512, 512), cheeseCv: makeCanvas(512, 512), sauceAmt: 0, cheeseAmt: 0,
    sauceGrid: new Uint8Array(PN * PN), cheeseGrid: new Uint8Array(PN * PN), cheeseCnt: new Uint8Array(PN * PN), spill: 0,
    cheeseLvl: new Uint8Array(PN * PN), // v5: how many times each cell got cheese (extra-cheese request)
    toppings: [], topR: 0.115, cuts: [], sep: 0, falling: [], scores: {},
    flour: [], gloss: [], blisters: [], char: [], dirty: true,
  };
  for (let i = 0; i < 22; i++) P.flour.push([R() * TAU, Math.sqrt(R()) * 0.8, 0.008 + R() * 0.018]);
  for (let i = 0; i < 7; i++) { const a = R() * TAU, q = 0.2 + R() * 0.5; P.gloss.push([Math.cos(a) * q, Math.sin(a) * q, 0.05 + R() * 0.07, 0.015 + R() * 0.02, R() * 3]); }
  for (let i = 0; i < 16; i++) { const a = R() * TAU, q = Math.sqrt(R()) * 0.72; P.blisters.push([Math.cos(a) * q, Math.sin(a) * q, 0.04 + R() * 0.05]); }
  for (let i = 0; i < 30; i++) P.char.push([R() * TAU, 0.9 + R() * 0.08, 0.012 + R() * 0.026]);
  // v4: mozzarella stamp sites on a jittered hex lattice. A site melts into a painted patch once the player has
  // sprinkled enough of the coverage cells around it (visual only; coverage/scoring still use cheeseGrid).
  // A smooth noise field picks big vs small patches so the sauce peeks through between clumps.
  P.csites = [];
  const SP = 0.25, ph = R() * 6;
  for (let row = -6; row <= 6; row++) for (let col = -6; col <= 6; col++) {
    const u = (col + (row & 1) * 0.5) * SP + (R() - 0.5) * 0.07, v = row * SP * 0.866 + (R() - 0.5) * 0.07;
    if (Math.hypot(u, v) > 0.95) { R(); R(); R(); continue; }
    const nz = 0.5 + 0.26 * Math.sin(u * 8.3 + ph) * Math.sin(v * 7.6 + 0.7) + 0.18 * Math.sin(u * 4.1 - v * 5.3 + 2.1);
    const big = nz + (R() - 0.5) * 0.25 >= 0.45;
    P.csites.push({ u, v, rot: R() * TAU, s: big ? 0.92 + R() * 0.22 : 0.6 + R() * 0.14, i: Math.floor(R() * 6), on: false, born: 0 });
  }
  // v5: second, offset layer of smaller patches that melt in where the cheese is piled up (extra cheese)
  const n1 = P.csites.length;
  for (let k = 0; k < n1; k++) { const st = P.csites[k]; P.csites.push({ u: st.u + 0.125, v: st.v + 0.07, rot: R() * TAU, s: 0.55 + R() * 0.2, i: Math.floor(R() * 6), on: false, born: 0, layer2: true }); }
  return P;
}
function allocPizzaCanvas() {
  const S = Math.min(1100, Math.ceil(PSPAN * G.L.R * G.s * G.dpr));
  G.pcv = makeCanvas(S, S);
  if (G.pizza) G.pizza.dirty = true;
}
const u2p = (u) => ((u + PSPAN / 2) / PSPAN) * 512; // pizza units → paint px
function markGrid(grid, u, v, r) {
  const cs = PSPAN / PN;
  const i0 = Math.max(0, Math.floor((u - r + 1.3) / cs)), i1 = Math.min(PN - 1, Math.floor((u + r + 1.3) / cs));
  const j0 = Math.max(0, Math.floor((v - r + 1.3) / cs)), j1 = Math.min(PN - 1, Math.floor((v + r + 1.3) / cs));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const cx = -1.3 + (i + 0.5) * cs, cy = -1.3 + (j + 0.5) * cs;
    if ((cx - u) ** 2 + (cy - v) ** 2 <= r * r) grid[j * PN + i] = 1;
  }
}
function coverage(grid, rad, min = 1) {
  const cs = PSPAN / PN; let n = 0, m = 0;
  for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) {
    const cx = -1.3 + (i + 0.5) * cs, cy = -1.3 + (j + 0.5) * cs;
    if (cx * cx + cy * cy <= rad * rad) { n++; if (grid[j * PN + i] >= min) m++; }
  }
  return n ? m / n : 0;
}
// v5 extra cheese, independent of drag speed: remember how much cheese it took to first cover the pizza (95%),
// then "extra" = 2.2× that amount (0..1 progress; ≥0.75 counts as met). The second layer of painted patches melts
// in where a cell got ~1.8× the average landings it had at that moment.
function cheeseExtra(P, cov) {
  if (!P.fullAmt && cov >= 0.95) {
    const cs = PSPAN / PN, rad = covRad(); let n = 0, sum = 0;
    for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) { const cx = -1.3 + (i + 0.5) * cs, cy = -1.3 + (j + 0.5) * cs; if (cx * cx + cy * cy <= rad * rad) { n++; sum += P.cheeseLvl[j * PN + i]; } }
    P.fullAmt = Math.max(1, P.cheeseAmt); P.lvlX = Math.max(4, Math.round((sum / Math.max(1, n)) * 1.8));
  }
  return P.fullAmt && cov >= 0.95 ? clamp((P.cheeseAmt / P.fullAmt - 1) / 1.2) : 0;
}
function markLvl(grid, u, v, r) {
  const cs = PSPAN / PN;
  const i0 = Math.max(0, Math.floor((u - r + 1.3) / cs)), i1 = Math.min(PN - 1, Math.floor((u + r + 1.3) / cs));
  const j0 = Math.max(0, Math.floor((v - r + 1.3) / cs)), j1 = Math.min(PN - 1, Math.floor((v + r + 1.3) / cs));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const cx = -1.3 + (i + 0.5) * cs, cy = -1.3 + (j + 0.5) * cs;
    if ((cx - u) ** 2 + (cy - v) ** 2 <= r * r && grid[j * PN + i] < 250) grid[j * PN + i]++;
  }
}
const covRad = () => G.pizza.dough * DF().covK;

// ── particles ──────────────────────────────────────────────
function emit(type, x, y, o = {}) {
  if (parts.length + fxCount() >= FX_MAX) { if (!parts.length) return; parts.shift(); } // v5c: ≤ 40 particles on screen in total
  parts.push({ type, x, y, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, life: 0, max: o.max || 1, size: o.size || 1, rot: o.rot || 0, vr: o.vr || 0, col: o.col || "#fff", drag: o.drag || 0, tx: o.tx, ty: o.ty });
}
function burst(type, x, y, n, sp = 120, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = sp * (0.4 + Math.random() * 0.6);
    emit(type, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, max: (o.max || 0.7) * (0.7 + Math.random() * 0.6), size: (o.size || 1) * (0.6 + Math.random() * 0.7), rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 8, g: o.g || 0, col: o.col, drag: o.drag ?? 2 });
  }
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life += dt;
    if (p.life >= p.max) { parts.splice(i, 1); continue; }
    if (p.type === "coinfly") {
      const k = easeInOutCubic(clamp(p.life / p.max));
      p.x = lerp(p.sx ?? (p.sx = p.x), p.tx, k); p.y = lerp(p.sy ?? (p.sy = p.y), p.ty, k) - Math.sin(k * Math.PI) * 80;
      continue;
    }
    p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt;
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
  }
}
function drawParts(c) {
  for (const p of parts) {
    const k = p.life / p.max;
    c.save();
    switch (p.type) {
      case "flour": c.fillStyle = `rgba(255,252,242,${0.75 * (1 - k)})`; circ(c, p.x, p.y, p.size * 6 * (1 + k * 1.6)); c.fill(); break;
      case "sparkle": drawSparkle(c, p.x, p.y, p.size * Math.sin(k * Math.PI) * 0.9, p.col === "#fff" ? "#FFF6C8" : p.col); break;
      case "heart": c.globalAlpha = 1 - k * k; drawHeart(c, p.x, p.y, p.size * (0.6 + 0.4 * Math.min(1, k * 5)), PAL.heart); break;
      case "steam": { // v4: soft swaying wisp (radial puff, taller than wide) instead of a hard white disc
        const r = p.size * (8 + k * 16), x = p.x + Math.sin(p.life * 3.2 + p.max * 9) * 7 * k;
        const gr = c.createRadialGradient(x, p.y, 0, x, p.y, r);
        gr.addColorStop(0, `rgba(255,250,240,${0.3 * Math.sin(k * Math.PI)})`); gr.addColorStop(1, "rgba(255,250,240,0)");
        c.fillStyle = gr; ell(c, x, p.y, r * 0.8, r * 1.25); c.fill(); break;
      }
      case "smoke": c.fillStyle = `rgba(110,100,95,${0.45 * Math.sin(k * Math.PI)})`; circ(c, p.x, p.y, p.size * (9 + k * 18)); c.fill(); break;
      case "crumb": c.globalAlpha = 1 - k; c.fillStyle = p.col; c.translate(p.x, p.y); c.rotate(p.rot); rr(c, -p.size * 3, -p.size * 1.2, p.size * 6, p.size * 2.4, p.size); c.fill(); break;
      case "drop": c.globalAlpha = 1 - k; c.fillStyle = p.col; circ(c, p.x, p.y, p.size * 3.5); c.fill(); break;
      case "coin": case "coinfly": {
        c.globalAlpha = p.type === "coin" ? 1 - k * k : 1;
        c.translate(p.x, p.y); c.scale(Math.cos(p.life * 9) * 0.5 + 0.6, 1);
        c.fillStyle = PAL.gold; c.strokeStyle = PAL.outline; c.lineWidth = 2; circ(c, 0, 0, 8 * p.size); c.fill(); c.stroke();
        c.fillStyle = "rgba(255,255,255,.6)"; circ(c, -2.5, -2.5, 2.4 * p.size); c.fill(); break;
      }
      case "ring": c.strokeStyle = rgba(p.col, 1 - k); c.lineWidth = 4 * (1 - k) + 1; circ(c, p.x, p.y, p.size * (10 + k * 60)); c.stroke(); break;
      case "x": c.globalAlpha = 1 - k; c.strokeStyle = PAL.deepCoral; c.lineWidth = 5; c.lineCap = "round"; c.translate(p.x, p.y - k * 20); c.beginPath(); c.moveTo(-8, -8); c.lineTo(8, 8); c.moveTo(8, -8); c.lineTo(-8, 8); c.stroke(); break;
    }
    c.restore();
  }
}

// ── ducks ──────────────────────────────────────────────────
const DUCK_H = 205; // sprite height (stage px) at scale 1
function makeDuck(look, x, y, scale) {
  return { look, x, y, scale, t: Math.random() * 10, blink: 0, nextBlink: 1 + Math.random() * 2, mouth: 0, flap: 0, flapV: 0, sq: 0, sqv: 0, walk: 0, tilt: 0, mood: "neutral", bigEyes: false, tx: x, walking: false, hop: 0 };
}
function updateDuck(d, dt) {
  d.t += dt;
  d.nextBlink -= dt;
  if (d.nextBlink < 0) { d.blink = 1; d.nextBlink = 2.2 + Math.random() * 2.5; }
  d.blink = Math.max(0, d.blink - dt * 7);
  d.mouth = Math.max(0, d.mouth - dt * 3.2);
  [d.sq, d.sqv] = spring(d.sq, d.sqv, 0, 260, 11, dt);
  [d.flap, d.flapV] = spring(d.flap, d.flapV, 0, 120, 7, dt);
  if (d.walking) {
    const dir = Math.sign(d.tx - d.x);
    d.x += dir * Math.min(Math.abs(d.tx - d.x), 120 * dt);
    d.walk += dt * 11;
    d.tilt = Math.sin(d.walk) * 0.1;
    if (Math.abs(d.tx - d.x) < 0.5) { d.walking = false; d.tilt = 0; d.sqv -= 2; }
  } else d.tilt *= 1 - dt * 8;
  d.hop = Math.max(0, d.hop - dt);
}
function duckImg(d) {
  const k = d.look.sprite;
  if (k === "chef") return IMG.chef;
  if (k === "human") return chefArt(save.look) || IMG.chef;
  return IMG[`${k}-${d.mood}`] || IMG[`${k}-neutral`] || IMG[`${k}-happy`];
}
const duckH = (d) => DUCK_H * d.scale;
function drawDuckS(c, d, shadow = true) {
  // waddle bob while walking, slow idle breathing otherwise; hop arc on happy
  // v5c push2: idle breathing is squash-only (feet stay planted); only walking/hops lift the body
  // r2b: on the title Chef Pang also bobs very gently (≈1.6 px, 2.6 s loop) — off with reduced motion
  const rm = reduced(), bob = d.walking ? Math.abs(Math.sin(d.walk)) * 6 : d.idleBob && !rm ? (1 - Math.cos(d.t * TAU / 2.6)) * 0.8 : 0;
  const hopY = d.hop > 0 ? Math.sin((1 - d.hop / 0.45) * Math.PI) * 26 : 0;
  // fake blink = tiny vertical squash; quack = flap spring drives a quick stretch + wiggle
  const sq = d.sq + (d.walking || rm ? 0 : Math.sin(d.t * TAU / 2.6) * 0.018) + d.blink * 0.018 - d.flap * 0.006 + (d.mood === "meh" ? 0.02 : 0);
  if (d.peek) { if (!d.away) drawChefBadge(c, d, bob + hopY); return; }
  drawDuckSprite(c, duckImg(d), {
    x: d.x, y: d.y, h: duckH(d), lift: bob + hopY, sq, shadow, hat: d.look.sprite === "chef" ? hatImg() : null,
    tilt: d.tilt + Math.sin(d.t * 18) * d.mouth * 0.035 + (d.mood === "meh" ? -0.03 : 0),
  });
}
// polish-1202: the corner chef is a clean, intentional bust in a round wooden frame (no figure cut at the thighs by the screen edge
// or half-hidden behind a panel). Sits just above the bottom safe area in the peek's corner; bobs a touch on a happy hop.
const BADGE_R = 44;
function drawChefBadge(c, d, lift = 0) {
  const art = duckImg(d); if (!art) return;
  const R = BADGE_R, left = d.x < 195, cx = left ? R + 12 : 390 - R - 12, cy = G.H - G.sb - R - 16 - lift * 0.5;
  c.save();
  c.shadowColor = "rgba(60,25,10,.35)"; c.shadowBlur = 8; c.shadowOffsetY = 3;
  c.beginPath(); c.arc(cx, cy, R + 4, 0, TAU); c.fillStyle = "#8A5A3A"; c.fill();
  c.shadowColor = "transparent";
  const gr = c.createRadialGradient(cx, cy - R * 0.3, R * 0.2, cx, cy, R); gr.addColorStop(0, "#FFF6E4"); gr.addColorStop(1, "#F1D9B4");
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fillStyle = gr; c.fill();
  c.clip();
  const W = art.width, H = art.height, sw = W * 0.84, sh = sw * 1.08, sx = (W - sw) / 2, sy = 0; // hat tip to shoulders
  const k = 1.86 * R / sw, sq = 1 + (d.sq || 0) * 0.5;
  c.translate(cx, cy + R + 2); c.scale(1 / sq, sq);
  c.drawImage(art, sx, sy, sw, sh, -sw * k / 2, -2 * R + 3, sw * k, sh * k);
  c.restore();
  c.save(); c.beginPath(); c.arc(cx, cy, R + 0.5, 0, TAU); c.lineWidth = 2; c.strokeStyle = "#5A3A2E"; c.stroke();
  c.beginPath(); c.arc(cx, cy, R + 4, 0, TAU); c.lineWidth = 1.5; c.strokeStyle = "#5A3A2E"; c.stroke();
  c.beginPath(); c.arc(cx, cy, R - 2.5, Math.PI * 1.1, Math.PI * 1.6); c.lineWidth = 2; c.strokeStyle = "rgba(255,250,236,.7)"; c.stroke();
  c.restore();
}
function quackDuck(d, happy = true) {
  d.mouth = 1; d.sqv += happy ? -3.5 : -1.5; d.flapV += happy ? 9 : 3;
  if (d.look.sprite === "human") { d.mouth = 0; d.flapV *= 0.4; audio.plink(happy ? 1.15 : 0.9); return; } // the human chef doesn't quack
  audio.quack(d.look.pitch || 1, happy);
}
// ── v6 creator: the layered human chef (style B). One base body + layers drawn in this order on a shared canvas:
// body (skin-tinted) → top → bottom → shoes → hair → hat → held item. The hair is clipped above the hat's crown so hats
// always sit OVER the hair (hair art itself never contains a hat). Any missing layer is simply skipped (never a broken
// composite); a missing look piece falls back to the free defaults and is fetched in the background.
const HUMAN = { sprite: "human", pitch: 1 };
// polish-1202: corner peeks (order / oven / serve / level end) use the player's layered chef. The art is 550×1000 with the body
// spanning ±0.195·h around the centre; the peek shows the top `show` part (head, torso, held item) with nothing cut at the side.
const PEEK_S = 1.25, PEEK_HALF = 0.2 * DUCK_H * PEEK_S;
function chefPeek(side, s = PEEK_S, show = 0.5) {
  const h = DUCK_H * s, half = 0.2 * h, x = side === "L" ? half + 4 : 390 - half - 4;
  const d = makeDuck(HUMAN, x, G.H - G.sb + h * (1 - show), s); d.peek = true; return d;
}
const SKIN_BASE = [236, 176, 121]; // mean skin colour of the body layer (measured on chef/l-skinmask)
const LAYER_ORDER = ["bottom", "top", "shoes", "hair", "hat", "acc"]; // polish-1202: tops overlap bottoms
let chefArtCache = {}, chefLayerAsked = {};
const layerKey = (it) => it && it.layer ? "chef/l-" + it.layer : null;
function lookLayerKeys(look) { return LAYER_ORDER.map((k) => layerKey(lookItem(look[k]))).filter(Boolean); }
function wantLayers(look) { // fetch what is missing once; rebuild the sprites when it arrives
  const need = lookLayerKeys(look).filter((k) => !IMG[k] && !chefLayerAsked[k]);
  if (!need.length) return;
  need.forEach((k) => { chefLayerAsked[k] = 1; });
  loadLazy(need).then(() => { chefArtCache = {}; chefHeadKey = ""; });
}
// ── v6 stage 2: colour variants. 3 per piece + the original, computed from the art itself (no extra files): the piece's main hue is
// rotated onto a target hue; near-white / grey pieces (toque, cream tee, sneakers) are tinted instead; outlines stay brown. Hair uses
// natural-ish shades (honey, black, pastel pink). Cached per image + variant.
const TARGET_HUES = [338, 205, 155, 268, 46, 18];
// polish-1202: variants recolour only the piece's main fabric (or main hair) by multiplying a target colour onto the art's own
// luminance; outlines, alpha and accent prints are untouched (no hue rotation, no white→clear, no fringe).
const HAIR_VARS = [{ t: [196, 140, 74], sw: "#C48C4A" }, { t: [70, 50, 42], sw: "#46322A" }, { t: [238, 164, 182], sw: "#EEA4B6" }];
const hueDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0;
  if (d > 0) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; } return [h, s, l]; }
function hsl2rgb(h, s, l) { h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2; let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; } return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }
const anaCache = new WeakMap(), varCache = {};
function analyze(img) { // dominant hue (alpha/saturation weighted, outlines + near-white ignored)
  if (anaCache.has(img)) return anaCache.get(img);
  const sw = 96, sh = Math.max(8, Math.round((96 * img.height) / img.width)), c = makeCanvas(sw, sh), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, sw, sh);
  let out = { hue: 0, neutral: true, avg: [200, 170, 130] };
  try {
    const d = g.getImageData(0, 0, sw, sh).data; let vx = 0, vy = 0, wsum = 0, n = 0, chroma = 0; const sum = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue; const [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]); if (l < 0.3) continue; n++; sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2];
      if (s > 0.3 && l < 0.88) { chroma++; vx += Math.cos((h * Math.PI) / 180) * s; vy += Math.sin((h * Math.PI) / 180) * s; wsum += s; }
    }
    if (n) out = { hue: wsum ? ((Math.atan2(vy, vx) * 180) / Math.PI + 360) % 360 : 0, neutral: chroma / n < 0.2, avg: sum.map((v) => v / n) };
  } catch (e) { /* tainted (file://) → treated as neutral */ }
  anaCache.set(img, out); return out;
}
const hashStr = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
// polish-1202 A: tints that can't look clean are dropped (multi-colour prints, white jackets, very dark or heavily textured cloth)
const NO_VAR = new Set(["c-top-jacket", "c-top-pizza", "c-top-lotus", "c-top-street", "c-top-sailor", "c-bottom-sailor", "c-bottom-track"]);
function variantsFor(it, img) { // 3 variants for a piece: [{t:[r,g,b], sw}]
  if (!it || !it.layer || !img || NO_VAR.has(it.id)) return [];
  if (it.kind === "c-hair") return HAIR_VARS;
  const a = analyze(img), out = [], st = hashStr(it.id) % TARGET_HUES.length;
  for (let k = 0; k < TARGET_HUES.length && out.length < 3; k++) { const th = TARGET_HUES[(st + k) % TARGET_HUES.length]; if (a.neutral || hueDiff(th, a.hue) >= 55) out.push(th); }
  return out.map((th) => { const t = a.neutral ? hsl2rgb(th, 0.62, 0.8) : hsl2rgb(th, 0.5, 0.6); return { t, sw: `rgb(${t.map(Math.round).join(",")})` }; });
}
// polish-1203: the recolor works on the piece's FABRIC only and leaves the painted outline alone. The old mask recoloured every outline
// pixel lighter than L .30, so the half-lit side of the brown outline turned dark blue/green/purple while the rest stayed brown (ragged,
// two-tone, fringed edge) and anti-aliased rim pixels came out as a mix of tinted and untinted. Now every pixel near the silhouette is
// UNMIXED: P = (1-k)·fabric + k·ink, where fabric = the local fabric colour just inside the rim (normalised blur of the interior) and
// ink = the piece's own outline colour. The fabric part is tinted, the ink part is kept as painted → one clean brown outline in every colour.
const rimBlur = (src, W, H, r) => { // separable box blur (running sum), r px
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), n = 2 * r + 1;
  for (let y = 0; y < H; y++) { const o = y * W; let a = 0; for (let x = -r; x <= r; x++) a += src[o + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) { tmp[o + x] = a / n; a += src[o + Math.min(W - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < W; x++) { let a = 0; for (let y = -r; y <= r; y++) a += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) { out[y * W + x] = a / n; a += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]; } }
  return out;
};
function edgeDist(inside, W, H) { // chamfer distance (px) from each inside pixel to the nearest outside pixel (0 outside)
  const d = new Float32Array(inside.length), INF = 1e5, A = 1, B = 1.4142;
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? INF : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!d[i]) continue; let v = d[i];
    v = Math.min(v, (x > 0 ? d[i - 1] : 0) + A, (y > 0 ? d[i - W] : 0) + A, (x > 0 && y > 0 ? d[i - W - 1] : 0) + B, (x < W - 1 && y > 0 ? d[i - W + 1] : 0) + B); d[i] = v; }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!d[i]) continue; let v = d[i];
    v = Math.min(v, (x < W - 1 ? d[i + 1] : 0) + A, (y < H - 1 ? d[i + W] : 0) + A, (x < W - 1 && y < H - 1 ? d[i + W + 1] : 0) + B, (x > 0 && y < H - 1 ? d[i + W - 1] : 0) + B); d[i] = v; }
  return d;
}
const OUTLINE_BROWN = [114, 60, 26]; // the painted outline colour shared by every piece (measured: starter tee, chef toque, khaki shorts …)
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function recolored(it, v, img, k) { // → drawable (the original image when v === 0)
  if (!img || !v) return img;
  const ck = k + "~" + v; if (varCache[ck]) return varCache[ck];
  const sp = variantsFor(it, img)[v - 1]; if (!sp) return img;
  try {
    const c = makeCanvas(img.width, img.height), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const id = g.getImageData(0, 0, c.width, c.height), d = id.data, hair = it.kind === "c-hair", a = analyze(img), N = d.length / 4, W = c.width, H = c.height;
    const lum = new Float32Array(N), wt = new Float32Array(N); let ls = 0, ws = 0;
    for (let p = 0, i = 0; p < N; p++, i += 4) {
      if (d[i + 3] === 0) continue;
      const L = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, [h, s] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
      let line = hair ? Math.min(1, Math.max(0, (0.16 - L) / 0.08)) : Math.min(1, Math.max(0, (0.3 - L) / 0.12));
      if (line && !hair) line *= 1 - sstep(8, 14, hueDiff(h, 24)); // dark folds/shadows of red, blue … cloth are fabric (tinted), only the brown ink stays as painted
      const sel = hair ? 1 : a.neutral ? 1 - Math.min(1, Math.max(0, (s - 0.22) / 0.18)) : Math.min(1, Math.max(0, (s - 0.12) / 0.12)) * (1 - Math.min(1, Math.max(0, (hueDiff(h, a.hue) - 28) / 18)));
      lum[p] = L; wt[p] = sel * (1 - line); if (wt[p] > 0.5 && d[i + 3] > 200) { ls += L; ws++; }
    }
    const mean = ws ? ls / ws : 0.6, T = sp.t;
    let rimTf = () => null;
    const shade = (L) => { const sh = L / mean; return [0, 1, 2].map((j) => { let v2 = T[j] * sh; if (sh > 1) v2 = T[j] + (255 - T[j]) * Math.min(0.55, (sh - 1) * 0.9); return Math.min(255, v2); }); }; // highlights lift towards white but never blow out (thin light slivers, stitching on dark cloth)
    // rim unmixing (not for hair: its outline is the hair itself)
    const ink = OUTLINE_BROWN; let rimK = null, rimF = null, rimOn = null;
    const Wz = Math.max(3, Math.round(H * 0.009)); // rim zone (px): ≈ 2.5× the painted outline's thickness
    if (!hair) {
      // the pass runs on the piece's bounding box only (the art canvases are mostly empty)
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const R = Math.max(2, Wz), pad = R + 3; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
      const sw = x1 - x0 + 1, sh = y1 - y0 + 1, M = sw * sh;
      rimK = new Float32Array(N); rimF = new Float32Array(N * 3); rimOn = new Uint8Array(N);
      rimTf = (p) => shade((rimF[p * 3] * 0.3 + rimF[p * 3 + 1] * 0.59 + rimF[p * 3 + 2] * 0.11) / 255);
      if (x1 >= x0 && y1 >= y0) {
        const idx = (q) => ((y0 + ((q / sw) | 0)) * W + x0 + (q % sw)); // sub index → full pixel index
        const ins = new Uint8Array(M); for (let q = 0; q < M; q++) ins[q] = d[idx(q) * 4 + 3] > 128 ? 1 : 0;
        const de = edgeDist(ins, sw, sh);
        const fr = new Float32Array(M), fg = new Float32Array(M), fb = new Float32Array(M), fw = new Float32Array(M);
        for (let q = 0; q < M; q++) { const p = idx(q), i = p * 4; if (ins[q] && de[q] > Wz && wt[p] > 0.5 && d[i + 3] > 200) { fr[q] = d[i]; fg[q] = d[i + 1]; fb[q] = d[i + 2]; fw[q] = 1; } }
        const br = rimBlur(fr, sw, sh, R), bg = rimBlur(fg, sw, sh, R), bb = rimBlur(fb, sw, sh, R), bw = rimBlur(fw, sw, sh, R);
        const reach = Wz + 2, kb = Math.max(0.8, Wz * 0.22); // pixels within kb px of the edge are always outline
        for (let q = 0; q < M; q++) {
          const p = idx(q), i = p * 4;
          if (!ins[q]) { if (d[i + 3]) { rimK[p] = 1; rimF[p * 3] = ink[0]; rimF[p * 3 + 1] = ink[1]; rimF[p * 3 + 2] = ink[2]; } continue; } // anti-aliased outer rim = outline
          if (de[q] > reach) continue;
          if (bw[q] < 0.02) { // thin parts (straps, laces, slivers): no fabric reference nearby → outline = what is dark, the rest is fabric tinted by its own light
            const Lp0 = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; rimOn[p] = 1; rimK[p] = 1 - sstep(0.3, 0.46, Lp0); rimF[p * 3] = d[i]; rimF[p * 3 + 1] = d[i + 1]; rimF[p * 3 + 2] = d[i + 2]; continue; }
          rimOn[p] = 1;
          const F = [br[q] / bw[q], bg[q] / bw[q], bb[q] / bw[q]], u = [F[0] - ink[0], F[1] - ink[1], F[2] - ink[2]], uu = u[0] * u[0] + u[1] * u[1] + u[2] * u[2];
          let kk = 0;
          if (uu > 1600) { const kp = ((F[0] - d[i]) * u[0] + (F[1] - d[i + 1]) * u[1] + (F[2] - d[i + 2]) * u[2]) / uu; kk = Math.min(1, Math.max(0, (kp - 0.12) / 0.7)); }
          const Lf = (F[0] * 0.3 + F[1] * 0.59 + F[2] * 0.11) / 255, Lp = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
          kk = Math.max(kk, (1 - sstep(kb, kb + 1.6, de[q])) * sstep(0.02, 0.12, Lf - Lp)); // the outermost px count as outline only if darker than the fabric
          kk *= 1 - sstep(Wz, reach, de[q]); // eases into the interior path
          rimK[p] = kk; rimF[p * 3] = F[0]; rimF[p * 3 + 1] = F[1]; rimF[p * 3 + 2] = F[2];
        }
      }
    }
    for (let p = 0, i = 0; p < N; p++, i += 4) {
      const kk = rimK ? rimK[p] : 0; let w = wt[p];
      if (rimK && rimOn[p] && kk < 1) w = Math.max(w, (1 - kk) * sstep(mean * 0.85, mean, lum[p])); // near-white highlights beside the outline are fabric too (no cream specks)
      if (!w && !kk) continue;
      const tt = w ? shade(lum[p]) : null;
      for (let j = 0; j < 3; j++) {
        const std = w ? d[i + j] * (1 - w) + tt[j] * w : d[i + j];
        if (!kk) { d[i + j] = std; continue; }
        const tf = rimTf(p), lp = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, inkv = Math.min(255, ink[j] * Math.min(1.2, Math.max(0.9, lp / 0.27))), // the outline keeps a little of its painted wobble
          rim = tf[j] * (1 - kk) + inkv * kk, m = sstep(0, 0.25, kk);
        d[i + j] = std * (1 - m) + rim * m;
      }
    }
    g.putImageData(id, 0, 0); return (varCache[ck] = c);
  } catch (e) { return img; }
}
function chefArt(look) {
  const body = IMG["chef/l-body"]; if (!body) return null;
  wantLayers(look);
  const skin = SKINS[look.skin] ? look.skin : 2;
  const cols = look.col || {};
  const keys = LAYER_ORDER.map((s) => { const k = layerKey(lookItem(look[s])); return k && IMG[k] ? k : "-"; });
  const key = skin + "|" + keys.map((k, i) => (k !== "-" && cols[LAYER_ORDER[i]] > 0 ? k + "~" + cols[LAYER_ORDER[i]] : k)).join("|"); if (chefArtCache[key]) return chefArtCache[key];
  const srcs = keys.map((k, i) => (k === "-" ? null : recolored(lookItem(look[LAYER_ORDER[i]]), cols[LAYER_ORDER[i]] | 0, IMG[k], k)));
  const W = body.width, H = body.height;
  const c = makeCanvas(W, H), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(body, 0, 0, W, H);
  const to = SKINS[skin].to, mask = IMG["chef/l-skinmask"];
  if (to && mask) {
    try {
      const mc = makeCanvas(W, H), mg = mc.getContext("2d", { willReadFrequently: true }); mg.drawImage(mask, 0, 0, W, H);
      const md = mg.getImageData(0, 0, W, H).data, id = g.getImageData(0, 0, W, H), d = id.data;
      // polish-1202: luminance-preserving skin tint (line art + shading kept); blush/redness damped on darker tones
      const W3 = [0.3, 0.59, 0.11], bl = SKIN_BASE[0] * W3[0] + SKIN_BASE[1] * W3[1] + SKIN_BASE[2] * W3[2], kd = skin >= 3 ? 0.45 : 0.6;
      for (let i = 0; i < d.length; i += 4) {
        const m = md[i + 3] / 255; if (m <= 0) continue;
        const lr0 = (d[i] * W3[0] + d[i + 1] * W3[1] + d[i + 2] * W3[2]) / bl, lr = lr0 > 1 ? 1 + (lr0 - 1) * 0.45 : lr0; // highlights compressed: light tones never blow out to white
        for (let j = 0; j < 3; j++) {
          let dv = (d[i + j] / SKIN_BASE[j] - lr0) * kd;
          if (skin >= 3) dv = j === 0 ? dv * 1.3 : j === 1 ? dv * 0.6 : Math.min(dv, 0) * 0.5; // blush on deep tones stays a warm rosy brown (never mauve)
          const t = Math.min(255, to[j] * (lr + dv)); d[i + j] = d[i + j] * (1 - m) + t * m;
        }
      }
      g.putImageData(id, 0, 0);
    } catch (e) { /* tainted canvas (file://): keep the painted skin */ }
  }
  const draw = (k, i) => { const im = srcs[i]; if (im) g.drawImage(im, 0, 0, W, H); };
  const hatK = keys[4], hairK = keys[3], shoeI = LAYER_ORDER.indexOf("shoes"), shoeK = keys[shoeI];
  if (shoeK !== "-" && !/sandal/.test(shoeK)) { // polish-1202: bare toes never poke out of a shoe
    try {
      const sh = srcs[shoeI], yr = shoeRows(sh, W, H);
      if (yr) { const mc = makeCanvas(W, H), mg = mc.getContext("2d"); mg.fillRect(0, Math.round(yr[0] + (yr[1] - yr[0]) * 0.38), W, H); mg.globalCompositeOperation = "destination-out"; mg.drawImage(sh, 0, 0, W, H);
        g.globalCompositeOperation = "destination-out"; g.drawImage(mc, 0, 0); g.globalCompositeOperation = "source-over"; }
    } catch (e) { /* ignore */ }
  }
  let under = null;
  keys.forEach((k, i) => {
    if (k === "-") return;
    if (LAYER_ORDER[i] === "hair" && hatK !== "-" && !/bandana/.test(hatK) && !/afro/.test(k)) { // a big afro keeps its full volume: the hat sits in it (no notch) // hair under a hat: nothing of it above the hat's crown line
      const hc = makeCanvas(W, H), hg = hc.getContext("2d", { willReadFrequently: true }); hg.drawImage(srcs[i], 0, 0, W, H);
      try {
        const hd = (() => { const t = makeCanvas(W, H), tg = t.getContext("2d", { willReadFrequently: true }); tg.drawImage(IMG[hatK], 0, 0, W, H); return tg.getImageData(0, 0, W, H).data; })();
        // polish-1202: soft, shaped cut — the clear depth follows the hat's crown and eases out past its sides over T px
        // (no rectangular notch through big hair like the afro puffs), with a feathered edge F px tall
        const top = new Float32Array(W).fill(-1), YM = Math.round(H * 0.6);
        for (let x = 0; x < W; x++) for (let y = 0; y < YM; y++) if (hd[(y * W + x) * 4 + 3] > 40) { top[x] = y + 2; break; }
        let x0 = -1, x1 = -1; for (let x = 0; x < W; x++) if (top[x] > 0) { if (x0 < 0) x0 = x; x1 = x; }
        if (x0 >= 0) {
          const T = (x1 - x0) * 0.22, F = 7, depth = new Float32Array(W);
          for (let x = 0; x < W; x++) {
            if (top[x] > 0) depth[x] = top[x];
            else { const d = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, e = x < x0 ? top[x0] : top[x1]; depth[x] = d && d < T ? e * Math.sqrt(1 - (d / T) ** 2) * (1 - d / T * 0.35) : 0; }
          }
          const id = hg.getImageData(0, 0, W, YM), d = id.data, cut = new Uint8Array(W * YM);
          for (let x = 0; x < W; x++) { const D = depth[x]; if (D <= 0) continue; const y1 = Math.min(YM, Math.ceil(D + F));
            for (let y = 0; y < y1; y++) { const k = Math.min(1, Math.max(0, (D - y) / F + 0.5)); if (k > 0) { const q = y * W + x; if (d[q * 4 + 3] >= 30) cut[q] = 1; d[q * 4 + 3] *= 1 - k;
              if (k < 1) { const f = 1 - 0.5 * (1 - Math.abs(2 * k - 1)); d[q * 4] *= f; d[q * 4 + 1] *= f * 0.92; d[q * 4 + 2] *= f * 0.85; } } } } // inked cut edge (matches the pencil outline)
          // no floating slivers: small hair islands left by the cut (bun tips, stray strands) are dropped
          const N = W * YM, lab = new Int32Array(N).fill(-1), sizes = [], touched = [], stack = []; let big = 0;
          for (let p0 = 0; p0 < N; p0++) { if (lab[p0] >= 0 || d[p0 * 4 + 3] < 30) continue; const id0 = sizes.length; let n = 0, t = 0; lab[p0] = id0; stack.push(p0);
            while (stack.length) { const q = stack.pop(); n++; if (cut[q]) t = 1; const qx = q % W, qy = (q - qx) / W;
              for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= YM) continue; const r = ny * W + nx; if (cut[r]) t = 1; if (lab[r] < 0 && d[r * 4 + 3] >= 30) { lab[r] = id0; stack.push(r); } } }
            sizes.push(n); touched.push(t); big = Math.max(big, n); }
          // a cut-off island (touched by the cut, not reaching down into the visible hair, small) is dropped with its faint fringe
          const reach = new Uint8Array(sizes.length); for (let x = 0; x < W; x++) { const l = lab[(YM - 1) * W + x]; if (l >= 0) reach[l] = 1; }
          const drop = sizes.map((n, l) => touched[l] && !reach[l] && n < big * 0.3);
          if (drop.some(Boolean)) for (let p0 = 0; p0 < N; p0++) { const l = lab[p0];
            if (l >= 0) { if (drop[l]) d[p0 * 4 + 3] = 0; }
            else if (d[p0 * 4 + 3] > 0) { const qx = p0 % W, qy = (p0 - qx) / W; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const nx = qx + dx, ny = qy + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < YM) { const m = lab[ny * W + nx]; if (m >= 0 && drop[m]) { d[p0 * 4 + 3] = 0; dy = 9; break; } } } } }
          hg.putImageData(id, 0, 0);
          if (/bun|pony/.test(k)) { // polish-1202: a bun / tail under a hat peeks out below the brim (behind the head) instead of vanishing
            const oc = makeCanvas(W, YM), og = oc.getContext("2d", { willReadFrequently: true }); og.drawImage(srcs[i], 0, 0, W, H);
            const od = og.getImageData(0, 0, W, YM), o = od.data;
            let hx0 = W, hx1 = -1; for (let y = 0; y < YM; y++) for (let x = 0; x < W; x++) if (o[(y * W + x) * 4 + 3] > 30) { if (x < hx0) hx0 = x; if (x > hx1) hx1 = x; }
            const bun = /bun/.test(k), cx = bun ? (hx0 + hx1) / 2 : (x0 + x1) / 2, hw = bun ? (hx1 - hx0) * 0.22 : (x1 - x0) * 0.2, keep = new Uint8Array(W * YM); let dyAll = 0, any = false;
            const brimAt = (xa, xb) => { let m = 0; for (let x = Math.max(0, xa); x <= Math.min(W - 1, xb); x++) for (let y = YM - 1; y >= 0; y--) if (hd[(y * W + x) * 4 + 3] > 40) { m = Math.max(m, y); break; } return m; };
            for (const side of [-1, 1]) { // each bun / the tail separately
              let c0 = YM, c1 = -1, n = 0, nc = 0, a0 = W, a1 = -1;
              for (let y = 0; y < YM; y++) for (let x = 0; x < W; x++) { if ((x - cx) * side <= hw) continue; const q = (y * W + x) * 4; if (o[q + 3] <= 30) continue;
                if (d[q + 3] < o[q + 3] * 0.5) { nc++; if (y < c0) c0 = y; if (y > c1) c1 = y; if (x < a0) a0 = x; if (x > a1) a1 = x; } }
              if (c1 - c0 < 8) continue;
              if (bun) { // the whole bun (from its top down to the lowest cut row) moves below the brim; its leftover wedges leave the hair
                let b0 = YM; for (let y = 0; y <= c1; y++) for (let x = 0; x < W; x++) if ((x - cx) * side > hw && o[(y * W + x) * 4 + 3] > 30) { b0 = Math.min(b0, y); n++; }
                if (nc < Math.max(120, n * 0.03)) continue; // untouched by the hat: leave it as drawn (any real cut moves the whole bun — no flat-topped buns)
                // the bun's own bottom: rows below its widest point until it necks in (side hair below is not the bun)
                let mw = 0, my = b0, bEnd = c1;
                for (let y = b0; y < YM; y++) { let w = 0; for (let x = 0; x < W; x++) if ((x - cx) * side > hw && o[(y * W + x) * 4 + 3] > 30) w++;
                  if (w > mw) { mw = w; my = y; } else if (y > my && w < mw * 0.55) { bEnd = Math.max(c1, y); break; } }
                let sx = 0, sn = 0; for (let x = 0; x < W; x++) if ((x - cx) * side > hw && o[(my * W + x) * 4 + 3] > 30) { sx += x; sn++; }
                const bR = mw * 0.56, bcx = sn ? sx / sn : cx + side * (hw + mw / 2), bcy = b0 + mw * 0.5; // the round bun itself (no strand hanging off it)
                for (let y = 0; y <= Math.max(c1 + 2, bEnd) && y < YM; y++) for (let x = 0; x < W; x++) if ((x - cx) * side > hw) { const q = y * W + x; if (y < bEnd - 1 || y <= c1 + 2) { if (o[q * 4 + 3] > 30 && y < bEnd - 1 && (x - bcx) ** 2 + (y - bcy) ** 2 < bR * bR) keep[q] = 1; d[q * 4 + 3] = 0; } }
                c1 = bEnd;
                const br = brimAt(a0 - 10, a1 + 10); dyAll = Math.max(dyAll, br - b0 - (c1 - b0) * 0.55); any = true;
              } else { // the tail: only its cut top slides down under the brim
                for (let y = c0; y <= c1; y++) for (let x = 0; x < W; x++) if ((x - cx) * side > hw) { const q = y * W + x; if (o[q * 4 + 3] > 30 && d[q * 4 + 3] < o[q * 4 + 3] * 0.5) keep[q] = 1; }
                const br = brimAt(a0, a1); dyAll = Math.max(dyAll, br - c0 - (c1 - c0) * 0.45); any = true; }
            }
            if (any && bun) { // leftover locks the bun move cut loose (a stub under the ear) leave the hair too
              const lb = new Int32Array(W * YM).fill(-1), sz = [], st = []; let mx = 0;
              for (let p0 = 0; p0 < W * YM; p0++) { if (d[p0 * 4 + 3] < 30 || lb[p0] >= 0) continue; const l = sz.length; let n = 0; lb[p0] = l; st.push(p0);
                while (st.length) { const q = st.pop(); n++; const qx = q % W, qy = (q - qx) / W;
                  for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = qx + ax, ny = qy + ay; if (nx < 0 || ny < 0 || nx >= W || ny >= YM) continue; const r = ny * W + nx; if (d[r * 4 + 3] >= 30 && lb[r] < 0) { lb[r] = l; st.push(r); } } }
                sz.push(n); mx = Math.max(mx, n); }
              const reach = new Uint8Array(sz.length); for (let x = 0; x < W; x++) { const l = lb[(YM - 1) * W + x]; if (l >= 0) reach[l] = 1; }
              for (let q = 0; q < W * YM; q++) { const l = lb[q]; if (l >= 0 && !reach[l] && sz[l] < mx * 0.08 && Math.abs(q % W - cx) > hw) d[q * 4 + 3] = 0;
                else if (l < 0 && d[q * 4 + 3] > 0 && Math.abs(q % W - cx) > hw) { const qx = q % W, qy = (q - qx) / W; let near = -1; for (let ay = -2; ay <= 2 && near < 0; ay++) for (let ax = -2; ax <= 2; ax++) { const nx = qx + ax, ny = qy + ay; if (nx >= 0 && ny >= 0 && nx < W && ny < YM && lb[ny * W + nx] >= 0) { near = lb[ny * W + nx]; break; } } if (near >= 0 && !reach[near] && sz[near] < mx * 0.08) d[q * 4 + 3] = 0; } }
            }
            if (any && bun) { // only each bun's main blob moves (no stray strands / stubs under the ear)
              const lb = new Int32Array(W * YM).fill(-1), sz = [], sd = [], st = [];
              for (let p0 = 0; p0 < W * YM; p0++) { if (!keep[p0] || lb[p0] >= 0) continue; const l = sz.length; let n = 0; lb[p0] = l; st.push(p0);
                while (st.length) { const q = st.pop(); n++; const qx = q % W, qy = (q - qx) / W;
                  for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = qx + ax, ny = qy + ay; if (nx < 0 || ny < 0 || nx >= W || ny >= YM) continue; const r = ny * W + nx; if (keep[r] && lb[r] < 0) { lb[r] = l; st.push(r); } } }
                sz.push(n); sd.push((p0 % W) < cx ? 0 : 1); }
              const best = [-1, -1]; sz.forEach((n, l) => { if (best[sd[l]] < 0 || n > sz[best[sd[l]]]) best[sd[l]] = l; });
              for (let q = 0; q < W * YM; q++) if (keep[q] && lb[q] !== best[0] && lb[q] !== best[1]) keep[q] = 0; }
            if (any) { for (let q = 0; q < W * YM; q++) if (!keep[q]) o[q * 4 + 3] = 0; og.putImageData(od, 0, 0); hg.putImageData(id, 0, 0); under = { c: oc, dy: Math.round(Math.max(0, dyAll)) }; }
          }
        }
      } catch (e) { /* ignore */ }
      g.drawImage(hc, 0, 0); return;
    }
    draw(k, i);
  });
  if (under) { g.globalCompositeOperation = "destination-over"; g.drawImage(under.c, 0, under.dy); g.globalCompositeOperation = "source-over"; }
  return (chefArtCache[key] = c);
}
const shoeRowCache = new WeakMap();
function shoeRows(im, W, H) {
  if (shoeRowCache.has(im)) return shoeRowCache.get(im);
  const c = makeCanvas(W, H), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data; let y0 = -1, y1 = -1;
  for (let y = 0; y < H; y++) { let any = false; for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 60) { any = true; break; } if (any) { if (y0 < 0) y0 = y; y1 = y; } }
  const r = y0 < 0 ? null : [y0, y1]; shoeRowCache.set(im, r); return r;
}
// small head crop of the human chef (cookbook "you are here" pin) — head region of the sprite (fractions of W/H)
let chefHeadKey = "", chefHeadURLc = "";
let chefBodyKey = "", chefBodyURLc = "";
function chefBodyURL() { // whole chef, trimmed to the body box (79..468 × 0..1000 of the 550×1000 art), 2× for crisp small use
  const art = chefArt(save.look); if (!art) return imgURL("chef");
  const key = save.look.skin + "|" + LAYER_ORDER.map((k) => save.look[k] + "~" + (save.look.col?.[k] | 0)).join("|"); if (key === chefBodyKey) return chefBodyURLc;
  const c = makeCanvas(115, 240), g = c.getContext("2d"); g.imageSmoothingQuality = "high";
  g.drawImage(art, 35, 0, 480, 1000, 0, 0, 115, 240);
  try { chefBodyKey = key; return (chefBodyURLc = c.toDataURL()); } catch (e) { return imgURL("chef"); }
}
function chefHeadURL() {
  const art = chefArt(save.look); if (!art) return imgURL("chef");
  const key = save.look.skin + "|" + LAYER_ORDER.map((k) => save.look[k] + "~" + (save.look.col?.[k] | 0)).join("|"); if (key === chefHeadKey) return chefHeadURLc;
  const c = makeCanvas(90, 108), g = c.getContext("2d"); g.imageSmoothingQuality = "high";
  const W = art.width, H = art.height, sw = W * 0.64, sh = sw * 1.2, sx = W * 0.18, sy = 0; // hat tip included
  g.drawImage(art, sx, sy, sw, sh, 0, 0, 90, 108);
  chefHeadKey = key; return (chefHeadURLc = c.toDataURL());
}

// ── DOM helpers ────────────────────────────────────────────
const show = (id, on = true) => $(id).classList.toggle("hide", !on);
function animIn(el, cls = "in") { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
// polish-1203: purchase confirm — EVERY coin spend (dress-the-chef tiles, shop buy + upgrade) asks first. Shows the item, the price and the coins left,
// Cancel (default focus, Esc, tap outside, phone Back) spends nothing; Confirm spends and then runs the purchase. A Confirm tap within 350 ms of the card
// opening is ignored so a double-tap on a tile can never buy by accident.
// Review: every string is filled in ONE language (html lang, via uiLang/txt — the same th/en pairs the rest of the game already keeps).
// No bilingual concatenation. The old "ตอนนี้มี N เหรียญ · you have" line mixed English into the Thai UI, overflowed at 360, and the
// mid-dot separator was rewritten by textfix as U+00A0 (NBSP) which KabKab at weight 300 draws as tofu. data-noglue keeps textfix off the card.
// Not-enough coins uses the same card: one OK button, how many coins you are short, never a real-money offer.
let buyAsk = null;
function uiLang() { return (document.documentElement.getAttribute("lang") || "th").toLowerCase().startsWith("en") ? "en" : "th"; }
function txt(th, en) { return uiLang() === "en" ? (en || th) : th; }
function setUiLang(l) {
  document.documentElement.setAttribute("lang", String(l || "th").toLowerCase().startsWith("en") ? "en" : "th");
  if (buyAsk) fillBuyCard(buyAsk.mode, buyAsk.info);
  return uiLang();
}
function fillBuyCard(mode, { th, en = "", price, img = "" }) {
  const short = mode === "short", have = save.coins, left = have - price, need = Math.max(0, price - have), name = txt(th, en);
  $("#buyconfirm .buy-card").classList.toggle("short", short);
  $("#buy-title").textContent = short ? txt("เหรียญไม่พอ", "Not enough coins") : txt("ซื้อชิ้นนี้ไหม?", "Buy this?");
  $("#buy-name").textContent = name;
  $("#buy-price-l").textContent = txt("ราคา", "Price");
  $("#buy-left-l").textContent = txt("เหลือหลังซื้อ", "Coins left");
  $("#buy-price").textContent = price;
  $("#buy-left").textContent = left;
  $("#buy-have").textContent = short ? txt(`เหรียญไม่พอ ขาดอีก ${need} เหรียญ`, `Not enough coins. You need ${need} more coins.`) : txt(`ตอนนี้มี ${have} เหรียญ`, `You have ${have} coins`);
  $("#btn-buy-x").textContent = txt("ยกเลิก", "Cancel");
  $("#btn-buy-ok").textContent = short ? txt("ตกลง", "OK") : txt("ยืนยัน", "Confirm");
  $("#btn-buy-x").classList.toggle("hide", short);
  const pic = $("#buy-img"); if (img) { pic.src = img; pic.parentElement.classList.remove("none"); } else { pic.removeAttribute("src"); pic.parentElement.classList.add("none"); }
  $("#btn-buy-ok").setAttribute("aria-label", short
    ? txt(`ตกลง เหรียญไม่พอ ขาดอีก ${need} เหรียญ`, `OK, not enough coins, you need ${need} more coins`)
    : txt(`ยืนยันซื้อ ${name} ราคา ${price} เหรียญ`, `Confirm, buy ${name} for ${price} coins`));
  $("#btn-buy-x").setAttribute("aria-label", txt("ยกเลิก การซื้อนี้ไม่เสียเหรียญ", "Cancel, this purchase will not spend coins"));
}
function openBuy(mode, info, yes) {
  if (buyAsk) return;
  fillBuyCard(mode, info);
  buyAsk = { yes, mode, info, opener: document.activeElement, at: performance.now() };
  show("#buyconfirm"); animIn($("#buyconfirm .buy-card"));
  if (mode === "short") audio.error(); else audio.tap();
  (mode === "short" ? $("#btn-buy-ok") : $("#btn-buy-x")).focus({ preventScroll: true });
}
function askBuy(info, yes) { openBuy("confirm", info, yes); }
function askShort(info) { openBuy("short", info, null); }
function closeBuy(ok) {
  if (!buyAsk) return false;
  if (ok && buyAsk.mode === "confirm" && performance.now() - buyAsk.at < 350) return false;
  const a = buyAsk; buyAsk = null; show("#buyconfirm", false);
  try { if (a.opener && a.opener.isConnected && a.opener.focus) a.opener.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  if (ok && a.mode === "confirm" && a.yes) a.yes(); else audio.tap();
  return true;
}
function buyFocusables() { return buyAsk && buyAsk.mode === "short" ? [$("#btn-buy-ok")] : [$("#btn-buy-x"), $("#btn-buy-ok")]; }
function wireBuyConfirm() {
  wireBtn("#btn-buy-ok", () => closeBuy(true)); wireBtn("#btn-buy-x", () => closeBuy(false));
  $("#buyconfirm").addEventListener("click", (e) => { if (e.target === $("#buyconfirm")) closeBuy(false); });
  document.addEventListener("keydown", (e) => {
    if (!buyAsk) return;
    if (e.key === "Escape" || e.key === "Esc") { e.preventDefault(); e.stopPropagation(); closeBuy(false); return; }
    if (e.key === "Tab") { const f = buyFocusables(), i = Math.max(0, f.indexOf(document.activeElement)); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
  }, true);
}
let toastTimer = 0;
function toast(th, en = "", kind = "good") {
  const el = $("#toast");
  $("#toast-th").textContent = th; $("#toast-en").textContent = en;
  el.className = kind; el.style.top = STEP_SCENES.includes(G.scene) ? "" : (G.st + 70) + "px"; el.style.maxWidth = ""; el.style.whiteSpace = "";
  // loop r1: on the prep steps the toast is a solid chalk chip sitting just ABOVE the pizza (never over it)
  if (["dough", "sauce", "cheese", "toppings", "slice"].includes(G.scene)) {
    el.classList.add("board"); el.classList.remove("hide");
    el.style.top = Math.max(G.st + 4, Math.round(G.L.py - G.L.R * Math.max(1, G.pizza?.dough || 1) - 6 - el.offsetHeight)) + "px";
  }
  el.style.left = ""; toastAvoidCard(); toastAvoidSay();
  animIn(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hide"), 950);
}
// fix1201 r2: …nor on the customer portrait card (top-right): slide it left of the card, wrapping a long line if needed
function toastAvoidCard() {
  const t = $("#toast");
  if (!G.mini || !t.classList.contains("board") || tutOn()) return;
  const R = miniCard(), gap = 8;
  const box = () => ({ w: t.offsetWidth, h: t.offsetHeight, y: t.offsetTop, x: t.offsetLeft - t.offsetWidth / 2 });
  let b = box();
  if (!(b.x + b.w > R.x - gap && b.y < R.y + R.s + gap && b.y + b.h > R.y - gap)) return;
  const room = R.x - gap - 6;
  if (b.w > room) { // too wide for the space left of the card: a smaller line first, then wrap; the bottom edge stays above the pizza
    const bottom = b.y + b.h; t.classList.add("tight"); b = box();
    if (b.w > room) { t.style.maxWidth = room + "px"; t.style.whiteSpace = "normal"; b = box(); }
    t.style.top = Math.max(G.st + 4, bottom - b.h) + "px"; b = box();
  }
  t.style.left = Math.round(Math.min(195, R.x - gap - b.w / 2)) + "px";
}
// loop r2: the step toast chip must not sit on the customer's quip bubble — measure both (stage px) and
// slide the chip left (it stays above the pizza); if it still can't clear, drop it just below the bubble
function toastAvoidSay() {
  const t = $("#toast"), q = $("#say");
  if (t.classList.contains("hide") || q.classList.contains("hide") || !t.classList.contains("board")) return;
  const tw = t.offsetWidth, th = t.offsetHeight, ty = t.offsetTop, tx = t.offsetLeft - tw / 2; // translateX(-50%) is not in offsetLeft
  const qx = q.offsetLeft, qy = q.offsetTop, qw = q.offsetWidth, qh = q.offsetHeight, gap = 10; // 10: covers the chip's 1.08× pop-in
  const hit = (x) => x < qx + qw + gap && x + tw > qx - gap && ty < qy + qh + gap && ty + th > qy - gap;
  if (!hit(tx)) return;
  const nx = qx - gap - tw; // left of the bubble
  if (nx >= 6) { t.style.left = Math.round(nx + tw / 2) + "px"; return; }
  // fix1201 r2: the bubble now shares the strip above the pizza with the chip (it sits beside the portrait card):
  // the chip keeps its slot (never pushed onto the pizza) and the quip bubble steps aside — the card's face still reacts
  clearTimeout(sayTimer); q.classList.add("hide");
}
function setCoins(bump) {
  $("#coin-n").textContent = save.coins;
  $("#coins").classList.toggle("zero", save.coins <= 0 && !["serve", "result", "shop"].includes(G.scene)); // review: no "0" coin pill before the first coins
  if (bump) animIn($("#coins"), "bump");
}
function setProgress(p, ready) {
  $("#bar-fill").style.width = Math.round(clamp(p) * 100) + "%";
  $("#pct").textContent = Math.round(clamp(p) * 100) + "%";
  $("#btn-done").classList.toggle("off", !ready);
}
const hasReq = (type) => !!(G.order && G.order.reqs.find((r) => r.type === type));
const getReq = (type) => G.order && G.order.reqs.find((r) => r.type === type);
const sliceCuts = () => { const r = getReq("slices"); return r ? r.n / 2 : 4; };
// r2b slicing guide: one faint dotted guide per needed cut, evenly spaced from the vertical (8 → 4 guides, 6 → 3, 4 → 2).
// A drawn cut close to a free guide snaps onto it (exact angle, through the centre). Tolerance 12°, widened by the plate-daisy perk.
const SNAP_DEG = 12, SNAP_OFF = 0.22;
const sliceGuides = () => { const n = sliceCuts(); return Array.from({ length: n }, (_, k) => (Math.PI / 2 + (k * Math.PI) / n) % Math.PI); };
const angDiff = (a, b) => { const d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d); };
function snapGuide(ang, off) {
  const P = G.pizza, fg = getPerk("forgiveSliceDeg") || 0, tol = ((SNAP_DEG + fg) * Math.PI) / 180;
  if (off > SNAP_OFF + fg / 120) return -1; // too far from the centre to count as "on" a guide
  let best = -1, bd = tol;
  sliceGuides().forEach((g, i) => { const d = angDiff(ang, g); if (d <= bd && !P.cuts.some((k) => angDiff(k.ang, g) < 0.01)) { bd = d; best = i; } });
  return best;
}
const doughTarget = () => (hasReq("thin") ? 1.12 : 1);
function setInstr(key) {
  orderChips();
  let i = INSTR[key];
  if (key === "dough" && hasReq("thin")) i = INSTR.doughThin;
  if (key === "cheese" && hasReq("cheese")) i = INSTR.cheeseX;
  if (key === "oven2" && hasReq("crisp")) i = INSTR.oven2c;
  const c = sliceCuts(), fill = (t) => t.replace("{c}", c).replace("{n}", c * 2);
  $("#i-th").textContent = fill(i.th); $("#i-en").textContent = fill(i.en);
  const step = G.step;
  $("#dots").innerHTML = STEPS.map((s, k) => `<span class="dot ${k < step ? "done" : k === step ? "cur" : ""}"><b>${s.th}</b></span>`).join("");
  animIn($("#instr"));
}
function drawFace(def) {
  // order-card icon = head crop of the customer sprite
  const f = $("#face"), c = f.getContext("2d"), im = IMG[def.sprite + "-neutral"] || IMG[def.sprite + "-happy"];
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, f.width, f.height);
  if (!im) return;
  const [cx, cy, sz] = def.face;
  c.imageSmoothingQuality = "high";
  c.drawImage(im, cx - sz / 2, cy - sz / 2, sz, sz, 0, 0, f.width, f.height);
}
// little request icon (inline SVG / topping sprite with a "no" slash) — same look on the card, HUD and result
function reqIcon(r) {
  const svg = (p) => `<svg viewBox="0 0 24 24" class="ri">${p}</svg>`;
  const no = '<path d="M4 20 20 4" stroke="#C8432F" stroke-width="3" stroke-linecap="round"/>';
  switch (r.type) {
    case "slices": { const n = r.n, lines = Array.from({ length: n / 2 }, (_, k) => { const a = (k / (n / 2)) * Math.PI; return `<path d="M${12 - Math.cos(a) * 9} ${12 - Math.sin(a) * 9}L${12 + Math.cos(a) * 9} ${12 + Math.sin(a) * 9}"/>`; }).join("");
      return svg(`<circle cx="12" cy="12" r="9.5" fill="#F2C45A" stroke="#6B3E2A" stroke-width="2"/><circle cx="12" cy="12" r="7" fill="#D8402F"/><g stroke="#FFF3DC" stroke-width="1.6" stroke-linecap="round">${lines}</g>`); }
    case "nospicy": case "nox": return `<span class="ri-img"><img src="${G.toppingIcons[r.top || "chili"]}" alt="">${svg(no)}</span>`;
    case "thin": return svg('<ellipse cx="12" cy="14" rx="10" ry="4.5" fill="#F3DDB0" stroke="#6B3E2A" stroke-width="2"/><path d="M5 7h14M5 7l2-2M5 7l2 2M19 7l-2-2M19 7l-2 2" stroke="#6B3E2A" stroke-width="1.8" stroke-linecap="round" fill="none"/>');
    case "crisp": return svg('<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 0-6 1-9Z" fill="#E8894C" stroke="#6B3E2A" stroke-width="1.8" stroke-linejoin="round"/>');
    case "cheese": return svg('<path d="M3 17 21 17 21 11 8 6 3 11Z" fill="#F4D176" stroke="#6B3E2A" stroke-width="1.8" stroke-linejoin="round"/><circle cx="9" cy="13" r="1.6" fill="#E5B44D"/><circle cx="15" cy="14" r="1.3" fill="#E5B44D"/><path d="M18 3v5M15.5 5.5h5" stroke="#2A8C7A" stroke-width="2" stroke-linecap="round"/>');
  }
  return "";
}
function orderChips() {
  if (!G.order) return;
  const need = G.order.need, counts = toppingCounts(), live = G.step >= 3;
  if (G.memory) { // memory decree: no counts are shown, only a '?' memory card
    const reqs = G.order.reqs.map((r) => `<span class="chip req">${reqIcon(r)}<em>${reqText(r).th}</em></span>`);
    $("#o-chips").innerHTML = `<span class="chip mem"><b>?</b><em>วางจากความจำ</em></span>` + reqs.join("");
    const oh = $("#order").offsetHeight; if (oh) $("#instr").style.top = Math.round(G.st + Math.max(58, oh) + 8) + "px";
    return;
  }
  const chips = Object.entries(need).map(([t, n]) => {
    const have = counts[t] || 0;
    const cls = live ? (have === n ? "ok" : have > n ? "over" : "") : "";
    return `<span class="chip ${cls}" data-t="${t}"><img src="${G.toppingIcons[t]}" alt="">${live ? have + "/" + n : "×" + n}</span>`;
  });
  // off-recipe toppings currently on the pizza: red chip with a slash (they cost points until dragged off)
  if (live) for (const t in counts) if (!(t in need)) chips.push(`<span class="chip wrong" data-t="${t}"><img src="${G.toppingIcons[t]}" alt="">×${counts[t]}</span>`);
  const reqs = G.order.reqs.map((r) => `<span class="chip req">${reqIcon(r)}<em>${reqText(r).th}</em></span>`);
  $("#o-chips").innerHTML = chips.join("") + reqs.join("");
  // the order panel may wrap to two chip rows: keep the instruction card just below it
  const oh = $("#order").offsetHeight;
  if (oh) $("#instr").style.top = Math.round(G.st + Math.max(58, oh) + 8) + "px";
}
function toppingCounts() {
  const c = {};
  if (G.pizza) G.pizza.toppings.forEach((p) => { c[p.type] = (c[p.type] || 0) + 1; });
  return c;
}
// ── customer voice: mini portrait reacts + a short speech bubble beside it ──
let sayTimer = 0;
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function say(kind, force = false) {
  const def = G.cust && G.cust.def; if (!def) return;
  const now = G.t;
  if (!force && G.lastSay && now - G.lastSay < 1.4) return; // don't chatter on every tap
  G.lastSay = now;
  const [th, en] = kind === "hello" && G.order ? orderLine(def, G.order) : pick(def[kind] || def.good);
  $("#say-th").textContent = th; $("#say-en").textContent = en;
  const el = $("#say"); el.classList.remove("hide"); animIn(el); requestAnimationFrame(toastAvoidSay);
  clearTimeout(sayTimer); sayTimer = setTimeout(() => el.classList.add("hide"), 2300);
  const m = G.mini;
  if (m) { react(kind === "good" ? "happy" : kind === "oops" || kind === "spicy" ? "meh" : "neutral"); quackDuck(m, kind === "good"); }
}

// fix1201: every star in the UI is a hand-drawn sprite (no vector / glyph stars). Small = ui-star / ui-star0 (map kit),
// big = fx/star with a dimmed copy underneath as the empty slot.
const miniStars = (n) => [0, 1, 2].map((k) => `<img class="mstar" src="${imgURL(k < n ? "ui/ui-star" : "ui/ui-star0")}" alt="">`).join("");
const STAR_STEP = 280; // ms between stars (effects board row 5)
// big stars that pop in one by one with a ray burst + rising C–E–G; returns the ms when the last star has landed
function popStars(box, n, t0, scene) {
  const src = imgURL("fx/star");
  box.innerHTML = [0, 1, 2].map((i) => `<span class="rs${i < n ? " got" : ""}"><img class="st0" src="${src}" alt=""><i class="ray"></i><img class="st1" src="${src}" alt=""></span>`).join("");
  [...box.querySelectorAll(".rs.got")].forEach((el, i) => setTimeout(() => {
    if (G.scene !== scene) return;
    el.classList.add("on"); audio.star(i); buzz(10);
    if (!reduced()) { const p = domXY(el); fx("twinkle", p.x, p.y, { n: 2, sp: 70 }); }
  }, t0 + i * STAR_STEP));
  return t0 + Math.max(0, n - 1) * STAR_STEP + 420;
}
// coins fly (DOM sprites, so they stay above the result card) from the "+N" chip to the HUD coin plaque, 500 ms each,
// 90 ms apart, ≤ 8; the counter ticks from the old to the new total over 900 ms. save.coins was already paid in serve.
function flyCoins(fromEl, pay, t0) {
  const to = save.coins, from = to - pay, num = $("#coin-n");
  if (!(pay > 0)) { setCoins(); return; }
  num.textContent = from;
  setTimeout(() => {
    if (G.scene !== "result") { setCoins(); return; }
    const S0 = domXY(fromEl), S = { x: S0.x, y: S0.y - (fromEl.offsetHeight || 24) / 2 - 16 }, T = plaqueXY() /* polish-1202: coins pop out above the «+N» pill, never over it */, k = Math.min(8, Math.max(2, Math.round(pay / 4)));
    if (!reduced()) for (let i = 0; i < k; i++) setTimeout(() => flyCoin(S, T, i), i * 90);
    const start = performance.now() + (reduced() ? 0 : 100);
    const tick = (now) => {
      const q = clamp((now - start) / 900), v = Math.round(from + (to - from) * q);
      if (G.scene !== "result" || q >= 1) { setCoins(true); return; }
      num.textContent = v; requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, t0);
}
function flyCoin(S, T, i) {
  if (G.scene !== "result") return;
  const im = document.createElement("img"); im.className = "fly-coin"; im.src = imgURL("fx/coin"); im.alt = "";
  stageEl.appendChild(im);
  const sx = S.x + (Math.random() - 0.5) * 24, sy = S.y - Math.random() * 6, arc = 60 + Math.random() * 40, t0 = performance.now();
  const step = (now) => {
    const k = clamp((now - t0) / 500), e = easeInOutCubic(k);
    const x = lerp(sx, T.x, e), y = lerp(sy, T.y, e) - Math.sin(e * Math.PI) * arc, sc = 1 - 0.3 * e;
    im.style.transform = `translate(${(x - 11).toFixed(1)}px,${(y - 11).toFixed(1)}px) scale(${sc.toFixed(3)})`;
    if (k < 1 && G.scene === "result") requestAnimationFrame(step);
    else { im.remove(); if (k >= 1) { audio.coin(i); if (i === 0) animIn($("#coins"), "bump"); } }
  };
  requestAnimationFrame(step);
}
// slow pastel confetti: 26 pieces drifting down over ~2.4 s (skipped with reduced motion inside fx)
function slowConfetti(scene) {
  for (let i = 0; i < 26; i++) fx("conf", 16 + Math.random() * 358, G.st + 60 + Math.random() * (G.H * 0.5), { slow: true, delay: i * 0.04 });
}

// ── buttons: squash/overshoot + click sound ─────────────────
function wireBtn(id, fn) {
  const el = $(id);
  el.addEventListener("pointerdown", (e) => { e.stopPropagation(); el.classList.remove("pop"); el.classList.add("press"); audio.tap(); buzz(6); tapRipple(e); });
  const release = () => { if (el.classList.contains("press")) { el.classList.remove("press"); animIn(el, "pop"); } };
  el.addEventListener("pointerup", release);
  el.addEventListener("pointerleave", () => el.classList.remove("press"));
  el.addEventListener("pointercancel", () => el.classList.remove("press"));
  el.addEventListener("click", (e) => { e.stopPropagation(); fn(e); });
}

// ── transitions (storybook circle wipe) ─────────────────────
function goto(scene, wipe = true) {
  if (G.trans) return;
  if (buyAsk) closeBuy(false);
  if (!wipe) { enterScene(scene); return; }
  G.trans = { t: 0, dur: 0.75, to: scene, swapped: false };
  audio.whoosh();
}
function updateTrans(dt) {
  const tr = G.trans; if (!tr) return;
  tr.t += dt;
  if (!tr.swapped && tr.t >= tr.dur / 2) { tr.swapped = true; enterScene(tr.to); }
  if (tr.t >= tr.dur) G.trans = null;
}
function drawTrans(c) {
  const tr = G.trans; if (!tr) return;
  const k = tr.t / tr.dur;
  const open = k < 0.5 ? 1 - easeInOutCubic(k * 2) : easeInOutCubic((k - 0.5) * 2);
  const maxR = Math.hypot(G.vw, G.vh) / G.s;
  const cx = 195, cy = G.H / 2;
  const r = open * maxR * 0.75;
  const e = extents();
  c.save();
  c.beginPath(); c.rect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0); c.arc(cx, cy, Math.max(0.1, r), 0, TAU, true);
  c.fillStyle = PAL.cream; c.fill();
  if (r > 1) { c.strokeStyle = PAL.outline; c.lineWidth = 5; circ(c, cx, cy, r); c.stroke(); }
  if (open < 0.12) { // little duck footprint stamp in the middle
    c.globalAlpha = 1 - open / 0.12;
    c.fillStyle = PAL.coral;
    for (let i = 0; i < 3; i++) { c.save(); c.translate(cx - 18 + i * 18, cy + (i % 2 ? -6 : 6)); c.rotate(-0.3 + i * 0.3); ell(c, 0, 0, 7, 9); c.fill(); c.restore(); }
  }
  c.restore();
}

// ── scenes ─────────────────────────────────────────────────
const COOK = ["#hud", "#order", "#instr"];
const UI_SETS = {
  title: ["#title-ui", "#hud"], cookbook: ["#cookbook"], shop: ["#hud", "#shop"], dayend: ["#hud", "#dayend"],
  order: ["#hud"],
  dough: [...COOK, "#bottom"], sauce: [...COOK, "#bottom"], cheese: [...COOK, "#bottom"],
  toppings: [...COOK, "#bottom", "#tray-labels"], oven: COOK, slice: [...COOK, "#bottom"],
  serve: ["#hud"], result: ["#hud"],
  creator: ["#hud", "#creator"], album: ["#hud", "#album"],
};
const ALL_UI = ["#title-ui", "#hud", "#order", "#instr", "#bottom", "#tray-labels", "#btn-pull", "#bubble", "#btn-take", "#result", "#cookbook", "#intro", "#dayend", "#shop", "#say", "#btn-peek", "#mem-peek", "#creator", "#album"];
const STEP_SCENES = ["dough", "sauce", "cheese", "toppings", "oven", "slice"];

function enterScene(name) {
  G.prevScene = G.scene; // fix1201: the cookbook re-opens on the current level's page unless we come back from the shop
  G.scene = name; G.sceneT = 0; G.ptr = null;
  ALL_UI.forEach((id) => show(id, false));
  (UI_SETS[name] || []).forEach((id) => show(id, true));
  $("#btn-done").classList.remove("pulse");
  // coin pill opens the shop only from calm screens (never mid-pizza)
  $("#coins").classList.add("tappable"); // polish-1202 (batch 5): the coin pill answers a tap on every screen
  $("#coins").classList.toggle("zero", save.coins <= 0 && !["serve", "result", "shop"].includes(name));
  show("#timer", STEP_SCENES.includes(name) && !!(G.day && G.day.def.time));
  if (G.tut) tutHide();
  show("#chef-say", false);
  const S = SCENES[name];
  if (S && S.enter) S.enter();
  if (STEP_SCENES.includes(name)) tutShow(name);
}

function startCustomer() {
  const order = G.day.orders[G.day.i];
  const def = custDef(order.cust);
  G.order = order;
  G.cust = makeDuck({ sprite: def.sprite, pitch: def.pitch }, 470, G.L.counterY + 72, def.guest ? 0.94 : 1.12); // batch 13: ducklings stand a little smaller than the grown-up regulars
  G.cust.def = def;
  G.cust.tx = CUST_X; G.cust.walking = true;
  G.pizza = newPizza(save.served * 7 + 3);
  G.pizza.dirty = true;
  // v5c memory quest: the armed decree turns this order into a memory order (preview → hide → place from memory)
  G.memory = null; G.memResult = null;
  if (G.memArm) {
    const A = G.memArm; G.memArm = null; G.memLast = A;
    if (A.recipe && RECIPES[A.recipe] && Object.keys(RECIPES[A.recipe].need).every((t) => G.day.def.tops.includes(t))) {
      const o = buildOrder(G.day.def, order.cust, A.recipe, [], rng(7)); Object.assign(order, o); G.order = order;
    }
    const base = A.previewS || (G.day.n > 10 ? 4 : 5);
    G.memory = { previewS: base + getPerk("memoryPreviewS"), peeks: 0, targets: memTargets(order.need, save.served * 13 + G.day.n), qid: A.qid };
  }
  // herb pot perk: some orders get a free bonus herb (+points when the toppings are right)
  const hc = getPerk("bonusToppingChance"); G.herb = hc && Math.random() < hc ? 2 + (tierOf(save, "decor-herb") || 1) : 0;
  layoutTrays();
  fillBubble(def, order); layoutCustomer();
  G.step = -1;
  G.score = null;
  G.lastSay = 0;
  drawFace(def);
  $("#o-name").innerHTML = `<span class="o-who"><b>${def.th}</b></span><span class="o-rc">${RECIPES[order.recipe].th}</span>`; // loop r1: name line + recipe line (no dangling "ลุงนา ·")
  orderChips();
}

// Fix v3: the customer stands IN FRONT of the counter (no depth occlusion), whole body visible.
// Per viewport height: feet sit above the "Let's cook" button, the speech bubble sits above the hat,
// and on short phones the bubble scales down (CSS `scale`, origin bottom-centre) before the customer shrinks.
const CUST_X = 212, SERVE_CUST_X = 128, SERVE_PLATE_X = 282;
const BUB_TAIL = 18, BUB_GAP = 8;
// review fix: the order line matches the order (recipe / toppings / requests); returning ducks get "back again" lines
const orderLine = (def, order) => helloLine(def, order, (save.met[order.cust] || 0) > 0, G.day.n + G.day.i);
function fillBubble(def, order) {
  const rec = RECIPES[order.recipe];
  $("#b-name").textContent = def.th; $("#b-role").textContent = def.roleTh;
  $("#b-day").textContent = `ถาด ${G.day.i + 1}/${G.day.orders.length}`;
  const [th, en] = orderLine(def, order);
  $("#b-line").textContent = th; $("#b-line-en").textContent = en;
  $("#rc-th").textContent = "พิซซ่า" + rec.th; $("#rc-en").textContent = rec.en;
  const items = Object.entries(order.need).map(([t, n]) => `<div class="rc-item"><img src="${G.toppingIcons[t]}" alt=""><b>×${n}</b><span>${TOPPINGS[t].th}</span></div>`);
  $("#rc-items").innerHTML = items.join("");
  $("#rc-reqs").innerHTML = order.reqs.map((r) => { const t = reqText(r); return `<div class="rq">${reqIcon(r)}<span>${t.th}<small>${t.en}</small></span></div>`; }).join("");
  $("#rc-reqs").classList.toggle("hide", !order.reqs.length);
  const mem = !!G.memory;
  $("#bubble").classList.toggle("memory", mem);
  if (mem) { $("#b-line").textContent = "จำหน้าพิซซ่านี้ให้ดีนะ! เดี๋ยวจะซ่อนแล้ว"; $("#b-line-en").textContent = "Memory decree: remember the toppings!"; drawMemPreview($("#mem-cv")); $("#mem-q").classList.add("hide"); $("#mem-n").textContent = Math.ceil(G.memory.previewS); }
}
// ── v5c memory quest helpers ──
function memTargets(need, seed) {
  const R = rng(seed), out = [];
  for (const t in need) for (let i = 0; i < need[t]; i++) {
    let best = null, bd = -1;
    for (let k = 0; k < 18; k++) { const a = R() * TAU, q = Math.sqrt(R()) * 0.7, u = Math.cos(a) * q, v = Math.sin(a) * q; let md = 9; out.forEach((o) => { md = Math.min(md, Math.hypot(o.u - u, o.v - v)); }); if (md > bd) { bd = md; best = { type: t, u, v, rot: R() * TAU }; } }
    out.push(best);
  }
  return out;
}
function drawMemPreview(cvEl) {
  const c = cvEl.getContext("2d"), W = cvEl.width, r = W * 0.45, cx = W / 2;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, W);
  c.fillStyle = "#DEB068"; c.strokeStyle = PAL.outline; c.lineWidth = 5; circ(c, cx, cx, r); c.fill(); c.stroke();
  c.fillStyle = "#C9442F"; circ(c, cx, cx, r * 0.86); c.fill();
  c.fillStyle = "rgba(255,240,205,.92)"; const R = rng(3);
  for (let i = 0; i < 26; i++) { const a = R() * TAU, q = Math.sqrt(R()) * r * 0.74; c.beginPath(); c.ellipse(cx + Math.cos(a) * q, cx + Math.sin(a) * q, r * 0.13, r * 0.1, R() * 3, 0, TAU); c.fill(); }
  const k = r / 1; // targets are in pizza units (dough radius ≈ 1)
  G.memory.targets.forEach((t) => drawToppingSprite(c, t.type, cx + t.u * k * 0.98, cx + t.v * k * 0.98, G.pizza.topR * k * 1.05, t.rot));
}
function memScore() {
  const M = G.memory, P = G.pizza, used = new Set(), tolR = 0.24;
  let sum = 0;
  for (const t of M.targets) {
    let bi = -1, bd = 9;
    P.toppings.forEach((p, i) => { if (p.type !== t.type || used.has(i)) return; const d = Math.hypot(p.x - t.u, p.y - t.v); if (d < bd) { bd = d; bi = i; } });
    if (bi >= 0) { used.add(bi); sum += clamp(1 - Math.max(0, bd - tolR) / tolR); }
  }
  const acc = M.targets.length ? Math.round((sum / M.targets.length) * 100) : 0;
  const cnt = toppingCounts(), need = G.order.need;
  const countOk = Object.keys(need).every((t) => cnt[t] === need[t]) && Object.keys(cnt).every((t) => t in need);
  const typesOk = Object.keys(need).every((t) => cnt[t] > 0) && Object.keys(cnt).every((t) => t in need);
  return { acc, countOk, typesOk, types: Object.keys(need).length, peeks: M.peeks };
}
function peekMemory() {
  const M = G.memory; if (!M || G.scene !== "toppings") return;
  M.peeks++;
  drawMemPreview($("#mem-peek-cv"));
  $("#mem-peek-note").textContent = M.peeks === 1 ? "ดูซ้ำได้ 1 ครั้ง ไม่เสียคะแนน" : "ดูซ้ำ −5 คะแนน";
  show("#mem-peek"); animIn($("#mem-peek"));
  clearTimeout(G.peekT); G.peekT = setTimeout(() => show("#mem-peek", false), 1700);
  $("#btn-peek small").textContent = "ครั้งต่อไป −5";
}
function layoutCustomer() {
  const d = G.cust; if (!d) return;
  const H = G.H, b = $("#bubble");
  const hidden = b.classList.contains("hide");
  if (hidden) { b.style.visibility = "hidden"; b.classList.remove("hide"); }
  const bh = b.offsetHeight || 240; // layout px = stage px (the stage is scaled as a whole)
  if (hidden) { b.classList.add("hide"); b.style.visibility = ""; }
  const BUB_TOP = G.st + 58;
  b.style.setProperty("--top", BUB_TOP + "px");
  const foot = H - G.sb - 86; // clear of the bottom-right "Let's cook" button
  const minH = DUCK_H * 0.95, maxH = DUCK_H * 1.4;
  const room = (bs) => foot - (BUB_TOP + bh * bs + BUB_TAIL + BUB_GAP);
  let bs = 1;
  if (room(1) < minH) bs = clamp((foot - minH - BUB_TOP - BUB_TAIL - BUB_GAP) / bh, 0.72, 1);
  const ch = clamp(room(bs), DUCK_H * 0.75, maxH);
  d.scale = ch / DUCK_H; d.y = foot;
  // wide sprites (Granny Sali) shift so their box clears the chef peek (order: chef bottom-left; serve: bottom-right)
  const im = duckImg(d), half = (im.width / im.height) * ch / 2;
  if (G.scene === "serve") d.x = clamp(SERVE_CUST_X, half - 8, 390 - half);
  else { const cx = Math.min(390 - half + 10, Math.max(CUST_X, PEEK_HALF * 2 + 10 + half)); if (d.walking) d.tx = cx; else d.x = cx; }
  const bottom = foot - ch - BUB_TAIL - BUB_GAP; // bubble box bottom (tail tip sits BUB_GAP above the hat)
  b.style.scale = bs === 1 ? "" : bs.toFixed(3);
  b.style.top = Math.round(Math.max(BUB_TOP - bh * (1 - bs), bottom - bh)) + "px";
  G.L.bubBottom = bottom;
}

function beginStep(i) {
  G.step = i;
  const id = STEPS[i].id;
  enterScene(id);
}
function nextStep() {
  const i = G.step + 1;
  if (i >= STEPS.length) { goto("serve"); return; }
  const id = STEPS[i].id;
  if (id === "oven" || id === "slice") { G.step = i; goto(id); return; }
  stepJuice();
  beginStep(i);
}
function stepJuice() {
  const L = G.L;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; emit("sparkle", L.px + Math.cos(a) * L.R * 1.1, L.py + Math.sin(a) * L.R * 1.1, { vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, max: 0.7, size: 1.2, drag: 2 }); }
  audio.star(G.step % 3);
  G.pizza.sqv -= 3;
  buzz([10, 30, 10]);
}

// pointer → stage coords
function toStage(e) { return { x: (e.clientX - G.ox) / G.s, y: (e.clientY - G.oy) / G.s }; }
function toU(p) { return { u: (p.x - G.L.px) / G.L.R, v: (p.y - G.L.py) / G.L.R }; }

const pizzaRender = () => {
  const P = G.pizza;
  if (P.dirty || P.wobble > 0.002 || Math.abs(P.squash) > 0.002) {
    renderPizza(G.pcv, P, G.t);
    P.dirty = false;
  }
};
function drawPizzaAt(c, x, y, scale = 1, sy = 1) {
  const R = G.L.R * scale, S = PSPAN * R;
  c.save(); c.translate(x, y); c.scale(1, sy);
  c.drawImage(G.pcv, -S / 2, -S / 2, S, S);
  c.restore();
}

// ── individual scenes ──────────────────────────────────────
const SCENES = {};

SCENES.title = {
  enter() {
    // v5c push2: feet planted on the painted stone floor in front of the counter (bg-image coords), never on the counter face
    { const r = G.L.bgShop, base = r.toY(BG.shop.counterY + 218), floor = r.toY(BG.shop.counterY + 307);
      // v5c creator: the human chef (same height as the old duck so the hello bubble keeps its room; body centred, peel left)
      // polish-1202: feet stay above the Start button + the bottom card bar; chef stands right of centre so the hello bubble sits beside her head
      G.chef = makeDuck(IMG["chef/l-body"] ? HUMAN : CHEF, 238, Math.round(Math.min(Math.max(base + 12, floor), G.H - (innerHeight <= 720 ? 108 : G.sb + 96) - 70)), clamp((G.H - 170 - 300) / 190, 0.9, 1.45));
      if (G.chef.look === HUMAN) G.chef.scale *= 0.9; }
    G.chef.idleBob = true; G.steamT = 0.4;
    // polish-1202: the chef's shoes stay clear of the «เริ่มเลย!» sign (never stand behind its top edge)
    requestAnimationFrame(() => { const b = $("#btn-start"), ch = G.chef; if (!b || !ch || G.scene !== "title") return; const r = b.getBoundingClientRect(); if (!r.height) return;
      const top = (r.top - G.oy) / G.s; if (ch.y > top - 6) ch.y = Math.round(top - 6); });
    $("#t-title").textContent = GAME_TITLE;
    $("#t-shopname").textContent = save.names.shop;
    $("#t-sub").textContent = TAGLINE_EN;
    G.day = null; G.cust = null; G.order = null;
    syncSoundIcon();
    G.chefLine = save.chefHi ? 1 + Math.floor(Math.random() * 2) : 0; save.chefHi = true; persist();
    applyNames();
    setTimeout(() => { if (G.scene === "title" && !G.trans && $("#namecard").classList.contains("hide")) checkRewards(); }, 3400);
    setTimeout(() => { if (G.scene === "title" && !G.trans) chefSay(G.chefLine); }, 900);
    // v6: ask the names once, gently, a moment after the chef has said hello
    if (!save.names.asked) setTimeout(() => { if (G.scene === "title" && !G.trans && !save.names.asked) openNameCard(true); }, 2600);
  },
  update(dt) {
    updateDuck(G.chef, dt); if (G.sceneT > 0.6 && !reduced() && Math.random() < dt * 0.25) quackDuckSilent(G.chef);
    // r2b: a soft wisp of steam rises from the oven mouth every ~1.3 s (fx steam sprites; none with reduced motion)
    if (!reduced() && (G.steamT -= dt) <= 0) { const O = G.L.oven; G.steamT = 1.1 + Math.random() * 0.5; fx("steam", O.x - O.r * 0.15 + (Math.random() - 0.5) * O.r * 0.5, O.y - O.r * 0.45, { size: 0.62, alpha: 0.5 }); }
  },
  down(p) {
    const ch = G.chef;
    if (Math.abs(p.x - ch.x) < 70 * ch.scale && p.y < ch.y && p.y > ch.y - duckH(ch)) {
      quackDuck(ch, true); ch.hop = 0.45; buzz(12);
      burst("heart", ch.x, ch.y - duckH(ch) * 0.75, 3, 90, { max: 1.1, size: 1.1, g: -40 });
      chefSay(++G.chefLine);
    }
  },
};
function quackDuckSilent(d) { d.flapV += 4; d.sqv -= 1; }

SCENES.order = {
  enter() {
    startCustomer();
    G.chef = chefPeek("L"); // polish-1202: the player's own chef peeks bottom-left (whole head in view), clear of the customer
    G.orderShown = false;
  },
  update(dt) {
    updateDuck(G.cust, dt); updateDuck(G.chef, dt);
    if (!G.orderShown && !G.cust.walking) {
      G.orderShown = true;
      quackDuck(G.cust, true);
      const b = $("#bubble");
      show("#bubble"); layoutCustomer(); animIn(b);
      if (G.memory) G.memT = G.memory.previewS; // the take button appears after the preview hides
      else setTimeout(() => { if (G.scene === "order") { show("#btn-take"); animIn($("#btn-take"), "pop"); } }, 450);
      fx("sparkle", G.cust.x, G.cust.y - duckH(G.cust) * 0.8, { n: 5, sp: 90 });
    }
    if (G.memory && G.memT > 0) {
      G.memT -= dt; $("#mem-n").textContent = Math.max(0, Math.ceil(G.memT));
      if (G.memT <= 0) { $("#mem-q").classList.remove("hide"); animIn($("#mem-q"), "pop"); audio.plink(0.9); show("#btn-take"); animIn($("#btn-take"), "pop"); }
    }
  },
  draw(c) { shopDynamic(c); },
  down(p) {
    const d = G.cust;
    if (!d.walking && Math.abs(p.x - d.x) < 70 && p.y > d.y - duckH(d) && p.y < d.y) { quackDuck(d, true); d.hop = 0.45; burst("heart", d.x, d.y - duckH(d) * 0.8, 2, 60, { max: 1, g: -30 }); }
  },
};

// DOUGH ───────────
SCENES.dough = {
  enter() {
    setInstr("dough"); G.pizza.stage = "dough"; G.autoT = 0; G.cookT = 0; this.prog();
    G.mini = makeDuck({ sprite: G.cust.def.sprite, pitch: G.cust.def.pitch }, 0, 0, 1); G.mini.moodT = 0;
    setTimeout(() => { if (G.scene === "dough") say(hasReq("thin") ? "hello" : "good", true); }, 500);
  },
  band() { const t = doughTarget(); return [t - 0.05, t + 0.07]; },
  prog() { const P = G.pizza, t = doughTarget(); setProgress(clamp((P.dough - 0.38) / (t - 0.38)), P.dough >= t - 0.15); },
  update(dt) {
    const P = G.pizza, [lo, hi] = this.band();
    P.wobble = Math.max(0, P.wobble - dt * 0.12);
    [P.squash, P.sqv] = spring(P.squash, P.sqv, 0, 300, 10, dt);
    if (!G.ptr && P.dough >= lo && P.dough <= hi) {
      G.autoT += dt;
      if (G.autoT > 0.7) this.finish();
    } else G.autoT = 0;
  },
  finish() {
    if (G.scene !== "dough") return;
    const P = G.pizza;
    // full marks within ±0.03 of the ring (scaled by the day's + mode's tolerance), falling off linearly after that
    P.scores.dough = doughScoreF(Math.abs(P.dough - doughTarget()), DF().tol);
    if (P.scores.dough >= 0.95) toast("แป้งสวยมาก!", "Perfect dough!");
    else if (P.scores.dough >= 0.7) toast("แป้งพร้อมแล้ว", "Dough ready");
    else toast("แป้งยังไม่ถึงวงนะ", "Not quite the ring", "warn");
    say(P.scores.dough >= 0.85 ? "good" : "oops", true);
    P.stage = "sauce"; P.dirty = true; P.wobble = 0.02;
    nextStep();
  },
  draw(c) {
    const L = G.L, P = G.pizza;
    // target ring + tolerance band
    const [lo, hi] = this.band(), T = doughTarget(), ok = P.dough >= lo && P.dough <= hi;
    c.save();
    c.strokeStyle = ok ? "rgba(42,140,122,.35)" : "rgba(255,243,220,.4)"; c.lineWidth = L.R * 0.12;
    circ(c, L.px, L.py, L.R * (T + 0.01)); c.stroke();
    c.setLineDash([10, 8]); c.lineDashOffset = -G.t * 20;
    c.strokeStyle = ok ? PAL.mint : PAL.outline; c.lineWidth = 3.5;
    circ(c, L.px, L.py, L.R * T); c.stroke();
    if (T > 1) { c.setLineDash([3, 9]); c.globalAlpha = 0.5; c.lineWidth = 2; circ(c, L.px, L.py, L.R); c.stroke(); }
    c.restore();
    pizzaRender(); drawPizzaAt(c, L.px, L.py);
    if (!G.ptr && P.dough < 0.6) { // hint hand arrows
      const k = (G.t % 1.4) / 1.4;
      c.save(); c.globalAlpha = Math.sin(k * Math.PI);
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + 0.6, r0 = L.R * (0.45 + k * 0.45);
        c.translate(0, 0);
        c.fillStyle = PAL.cream; c.strokeStyle = PAL.outline; c.lineWidth = 2.5;
        c.save(); c.translate(L.px + Math.cos(a) * r0, L.py + Math.sin(a) * r0); c.rotate(a);
        c.beginPath(); c.moveTo(10, 0); c.lineTo(-6, -9); c.lineTo(-6, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
      }
      c.restore();
    }
  },
  down(p) {
    const P = G.pizza, L = G.L;
    G.ptr = { ...p, last: Math.hypot(p.x - L.px, p.y - L.py), acc: 0 };
    P.sqv += 2.2; P.dough = Math.min(doughTarget() + 0.16, P.dough + 0.01); P.wobble = Math.min(0.05, P.wobble + 0.015);
    fx("puff", p.x, p.y, { n: 3, sp: 55 });
    audio.squish(1 + (P.dough - 0.6) * 0.3); buzz(8);
    this.prog();
  },
  move(p) {
    const P = G.pizza, L = G.L, pt = G.ptr; if (!pt) return;
    const dist = Math.hypot(p.x - L.px, p.y - L.py);
    const dd = dist - pt.last;
    pt.last = dist;
    if (dd > 0 && dist < L.R * 1.6) {
      const T = doughTarget(), slow = P.dough > T ? 0.15 : P.dough > T - 0.1 ? 0.7 : 1;
      const g = (dd / L.R) * 0.42 * slow;
      P.dough = Math.min(T + 0.12, P.dough + g);
      P.wobble = Math.min(0.06, P.wobble + g * 0.25);
      pt.acc += g;
      if (pt.acc > 0.05) { pt.acc = 0; audio.squish(0.9 + P.dough * 0.3); buzz(5); fx("puff", p.x, p.y, { n: 1, sp: 30, size: 0.8 }); }
      this.prog();
    }
  },
  up() {
    G.ptr = null; G.pizza.sqv -= 1.6; G.pizza.wobble = Math.min(0.06, G.pizza.wobble + 0.02);
    const P = G.pizza;
    if (P.dough > this.band()[1]) toast("ใหญ่ไปนิดนะ", "A bit too big", "warn");
  },
};

// SAUCE ───────────
SCENES.sauce = {
  enter() { setInstr("sauce"); G.pizza.stage = "sauce"; this.prog(); },
  prog() { const cov = coverage(G.pizza.sauceGrid, covRad()); G.pizza.sauceCov = cov; setProgress(cov / DF().sauceNeed, cov >= 0.5); if (cov >= 0.985 && !G.ptr) this.finish(); },
  update(dt) {
    const P = G.pizza;
    P.wobble = Math.max(0, P.wobble - dt * 0.1);
    [P.squash, P.sqv] = spring(P.squash, P.sqv, 0, 300, 10, dt);
  },
  finish() {
    const P = G.pizza;
    const cov = coverage(P.sauceGrid, covRad());
    P.scores.sauce = sauceScoreF(cov, P.spill, DF());
    if (P.scores.sauce > 0.85) toast("ซอสเนียนกริบ!", "Saucy!");
    say(P.scores.sauce >= 0.8 ? "good" : "oops", true);
    nextStep();
  },
  dab(u, v) {
    const P = G.pizza, d = P.dough, r = Math.hypot(u, v);
    if (r > d * (0.95 + getPerk("sauceRing"))) { P.spill += 0.04; if (Math.random() < 0.25) fx("drop", G.L.px + u * G.L.R, G.L.py + v * G.L.R, { n: 1, sp: 60, a: Math.atan2(v, u) }); return; }
    const g = P.sauceCv.getContext("2d");
    const br = 0.15 * (1 + getPerk("sauceSpeed")); // hat-bolt: a wider brush = faster sauce
    g.save();
    g.beginPath(); g.arc(256, 256, (d * 0.88 / PSPAN) * 512, 0, TAU); g.clip();
    const x = u2p(u), y = u2p(v), R = (br / PSPAN) * 512;
    const shade = Math.random();
    const col = shade < 0.5 ? [216, 64, 47] : [196, 50, 36];
    const gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, `rgba(${col},0.95)`); gr.addColorStop(0.65, `rgba(${col},0.85)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
    g.restore();
    markGrid(P.sauceGrid, u, v, br * 0.82);
    P.sauceAmt++; P.dirty = true;
  },
  stroke(a, b) {
    const L = G.L;
    const A = toU(a), B = toU(b);
    const len = Math.hypot(B.u - A.u, B.v - A.v);
    const n = Math.max(1, Math.ceil(len / 0.045));
    for (let i = 1; i <= n; i++) this.dab(lerp(A.u, B.u, i / n), lerp(A.v, B.v, i / n));
    if (len > 0.02) { audio.sauceA(); if (Math.random() < 0.18) fx("drop", b.x, b.y, { n: 1, sp: 110, vy: -60 }); if (Math.random() < 0.05) fx("splat", b.x + (Math.random() - 0.5) * 20, b.y + (Math.random() - 0.5) * 20, { size: 0.7 }); }
  },
  draw(c) {
    const L = G.L;
    pizzaRender(); drawPizzaAt(c, L.px, L.py);
    if (G.ptr) drawLadle(c, G.ptr.x, G.ptr.y);
    else if (G.pizza.sauceAmt === 0) { // swirl hint
      const a = G.t * 3;
      drawLadle(c, L.px + Math.cos(a) * L.R * 0.45, L.py + Math.sin(a) * L.R * 0.45, 0.6);
    }
  },
  down(p) { G.ptr = { ...p }; this.dab(toU(p).u, toU(p).v); audio.sauceA(); buzz(5); G.pizza.sqv += 0.8; this.prog(); },
  move(p) {
    const pt = G.ptr; if (!pt) return;
    this.stroke(pt, p); pt.x = p.x; pt.y = p.y;
    G.lastBuzz = G.lastBuzz || 0; if (G.t - G.lastBuzz > 0.25) { buzz(4); G.lastBuzz = G.t; }
    this.prog();
  },
  up() { G.ptr = null; this.prog(); },
};
function drawLadle(c, x, y, alpha = 1) {
  c.save(); c.globalAlpha = alpha; c.translate(x, y);
  c.strokeStyle = PAL.outline; c.lineWidth = 3;
  c.fillStyle = "#D1A474"; c.save(); c.rotate(-0.7); rr(c, -5, -78, 10, 60, 5); c.fill(); c.stroke(); c.restore();
  c.fillStyle = "#E8E2D8"; ell(c, 0, 0, 20, 16); c.fill(); c.stroke();
  c.fillStyle = PAL.tomato; ell(c, 0, 1, 15, 11); c.fill();
  c.fillStyle = "rgba(255,255,255,.5)"; ell(c, -5, -3, 5, 2.4, -0.3); c.fill();
  c.restore();
}

// CHEESE ──────────
SCENES.cheese = {
  enter() { setInstr("cheese"); G.pizza.stage = "cheese"; G.emitT = 0; this.prog(); },
  prog() {
    const P = G.pizza, cov = coverage(P.cheeseGrid, covRad()), x = hasReq("cheese");
    P.cheeseCov = cov; P.cheese2 = cheeseExtra(P, cov);
    setProgress(x ? Math.min(cov / DF().cheeseNeed, 0.5 + P.cheese2 / 0.85 * 0.5) : cov / DF().cheeseNeed, cov >= 0.5);
    if ((x ? P.cheese2 >= 1 : cov >= 0.985) && !G.ptr && P.falling.length === 0) this.finish();
  },
  finish() {
    if (G.scene !== "cheese") return;
    const P = G.pizza;
    P.scores.cheese = clamp(coverage(P.cheeseGrid, covRad()) / DF().cheeseNeed);
    P.cheese2 = cheeseExtra(P, coverage(P.cheeseGrid, covRad()));
    if (hasReq("cheese")) { if (P.cheese2 >= 0.75) toast("ชีสเยอะสะใจ!", "Extra cheesy!"); else toast("ชีสยังไม่เยอะพอนะ", "Needs more cheese", "warn"); }
    else if (P.scores.cheese > 0.85) toast("ชีสเยิ้ม ๆ!", "So cheesy!");
    say(P.scores.cheese >= 0.8 && (!hasReq("cheese") || P.cheese2 >= 0.75) ? "good" : "oops", true);
    P.falling.length = 0;
    nextStep();
  },
  update(dt) {
    const P = G.pizza;
    [P.squash, P.sqv] = spring(P.squash, P.sqv, 0, 300, 10, dt);
    if (G.ptr) {
      G.emitT += dt;
      while (G.emitT > 0.022) {
        G.emitT -= 0.022;
        const c = toU(G.ptr);
        for (let k = 0; k < 2; k++) {
          const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * 0.2;
          P.falling.push({ u: c.u + Math.cos(a) * q, v: c.v + Math.sin(a) * q - 0.02, t: 0, dur: 0.18 + Math.random() * 0.12, rot: Math.random() * TAU, len: 0.05 + Math.random() * 0.04 });
        }
      }
    }
    if (P.lastBorn && G.t - P.lastBorn < 0.32) P.dirty = true; // patch fade-in
    let landed = false;
    for (let i = P.falling.length - 1; i >= 0; i--) {
      const f = P.falling[i]; f.t += dt;
      if (f.t >= f.dur) { P.falling.splice(i, 1); this.land(f); landed = true; }
    }
    if (landed) this.prog();
  },
  land(f) {
    const P = G.pizza, r = Math.hypot(f.u, f.v), L = G.L;
    if (r > P.dough * 0.93) { if (Math.random() < 0.3) emit("crumb", L.px + f.u * L.R, L.py + f.v * L.R, { vx: f.u * 30, vy: f.v * 30 + 10, max: 0.6, col: "#F6DC93", size: 1, rot: f.rot, drag: 3 }); return; }
    const g = P.cheeseCv.getContext("2d");
    const x = u2p(f.u), y = u2p(f.v), k = 512 / PSPAN;
    // v4: raw shred where it landed (melts away after the cheese step); the painted patches come from csites
    const cs = PSPAN / PN, ci = Math.min(PN * PN - 1, Math.floor((f.v + 1.3) / cs) * PN + Math.floor((f.u + 1.3) / cs));
    const n = P.cheeseCnt[ci]++;
    if (n < 2) {
      g.save();
      g.beginPath(); g.arc(256, 256, (P.dough * 0.85 / PSPAN) * 512, 0, TAU); g.clip(); // stay inside the crust
      g.translate(x, y); g.rotate(f.rot);
      const len = f.len * k * 0.5, w = 0.022 * k;
      g.fillStyle = "#FBEBC2"; g.strokeStyle = "rgba(196,150,80,.45)"; g.lineWidth = 1;
      rr(g, -len / 2, -w / 2, len, w, w / 2); g.fill(); g.stroke();
      g.fillStyle = "rgba(255,255,246,.6)"; rr(g, -len / 2 + 2, -w / 2 + 1, len * 0.5, w * 0.3, w * 0.15); g.fill();
      g.restore();
    }
    markGrid(P.cheeseGrid, f.u, f.v, 0.075);
    markLvl(P.cheeseLvl, f.u, f.v, 0.075);
    P.cheeseAmt++; P.dirty = true;
    for (const st of P.csites) {
      if (st.on || Math.abs(st.u - f.u) > 0.2 || Math.abs(st.v - f.v) > 0.2) continue;
      let hit = 0, tot = 0;
      for (let dv = -2; dv <= 2; dv++) for (let du = -2; du <= 2; du++) {
        const i = Math.floor((st.u + 1.3) / cs) + du, j = Math.floor((st.v + 1.3) / cs) + dv;
        if (i < 0 || j < 0 || i >= PN || j >= PN || du * du + dv * dv > 5) continue;
        tot++; if (st.layer2 ? P.cheeseLvl[j * PN + i] >= (P.lvlX || 999) : P.cheeseGrid[j * PN + i]) hit++;
      }
      if (hit >= tot * 0.5) { st.on = true; st.born = G.t; P.lastBorn = G.t; }
    }
    if (Math.random() < 0.08) emit("crumb", L.px + f.u * L.R, L.py + f.v * L.R, { vx: (Math.random() - 0.5) * 60, vy: -40, g: 200, max: 0.4, col: "#F6DC93", size: 0.7, rot: f.rot, vr: 6 });
  },
  draw(c) {
    const L = G.L, P = G.pizza;
    pizzaRender(); drawPizzaAt(c, L.px, L.py);
    for (const f of P.falling) {
      const k = f.t / f.dur, h = (1 - k) * 34, sc = 1 + (1 - k) * 0.7;
      const x = L.px + f.u * L.R, y = L.py + f.v * L.R - h;
      c.save(); c.translate(x, y); c.rotate(f.rot + k * 2); c.scale(sc, sc);
      const len = f.len * L.R, w = 0.024 * L.R;
      c.fillStyle = "#F6DF95"; c.strokeStyle = "rgba(190,145,70,.85)"; c.lineWidth = 1;
      rr(c, -len / 2, -w / 2, len, w, w / 2); c.fill(); c.stroke();
      c.restore();
    }
    const at = G.ptr || (P.cheeseAmt === 0 ? { x: L.px + Math.sin(G.t * 2) * L.R * 0.5, y: L.py - 10, hint: true } : null);
    if (at) drawCheeseBlock(c, at.x, at.y - 40, at.hint ? 0.88 : 1);
  },
  down(p) { G.ptr = { ...p, t0: G.t }; G.emitT = 0.03; buzz(5); audio.cheeseA(); },
  move(p) { if (G.ptr) { if (Math.hypot(p.x - G.ptr.x, p.y - G.ptr.y) > 1.5) audio.cheeseA(); G.ptr.x = p.x; G.ptr.y = p.y; } }, // one grater stroke per ≥90 ms of movement
  up() {
    // quick taps barely drop any cheese: remind the player it's press-and-hold
    if (G.ptr && G.t - G.ptr.t0 < 0.22 && (!G.holdHintT || G.t - G.holdHintT > 4)) { G.holdHintT = G.t; toast("กดค้างไว้นะ แล้วค่อยลาก", "Press and hold, then drag", "warn"); }
    G.ptr = null;
  },
};
function drawCheeseBlock(c, x, y, a) {
  // loop mockups-in: grated-cheese bowl (approved B) in place of the painted white wedge
  const im = IMG["cheese-bowl"];
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-0.15 + Math.sin(G.t * 20) * (G.ptr ? 0.05 : 0));
  if (im) {
    const w = 80, h = w * im.height / im.width;
    c.fillStyle = "rgba(90,40,20,.22)"; ell(c, 2, h * 0.36, w * 0.42, 8); c.fill();
    c.imageSmoothingQuality = "high";
    c.drawImage(im, -w / 2, -h / 2, w, h);
  } else {
    c.strokeStyle = PAL.outline; c.lineWidth = 3;
    c.fillStyle = "#F4D176";
    c.beginPath(); c.moveTo(-26, 12); c.lineTo(26, 12); c.lineTo(26, -6); c.lineTo(-10, -22); c.lineTo(-26, -6); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#F8E5AA"; c.beginPath(); c.moveTo(-26, -6); c.lineTo(-10, -22); c.lineTo(26, -6); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#E5B44D"; [[-14, 2, 4], [6, 4, 3], [16, -1, 2.5]].forEach(([hx, hy, hr]) => { circ(c, hx, hy, hr); c.fill(); });
  }
  c.restore();
}

// TOPPINGS ────────
SCENES.toppings = {
  enter() {
    setInstr("toppings"); G.pizza.stage = "toppings"; G.pizza.shredA = 1; G.held = null; layoutTrays(); orderChips(); this.prog();
    if (G.memory) { show("#btn-peek"); $("#btn-peek small").textContent = G.memory.peeks ? "ครั้งต่อไป −5" : "ไม่เสียคะแนน 1 ครั้ง"; $("#i-th").textContent = "วางท็อปปิ้งจากความจำ ให้ครบและตรงที่"; $("#i-en").textContent = "Place the toppings from memory"; }
  },
  prog() {
    const rec = G.order.need, cnt = toppingCounts();
    let m = 0, tot = 0, extra = 0, wrong = 0;
    for (const t in rec) { m += Math.min(cnt[t] || 0, rec[t]); tot += rec[t]; extra += Math.max(0, (cnt[t] || 0) - rec[t]); }
    for (const t in cnt) if (!(t in rec)) wrong += cnt[t];
    G.pizza.topStats = { m, tot, extra, wrong };
    if (G.memory) { const placed = G.pizza.toppings.length; setProgress(placed / tot, placed / tot >= 0.5); orderChips(); return; }
    const perfect = m === tot && extra === 0 && wrong === 0;
    setProgress(m / tot, m / tot >= 0.5);
    $("#btn-done").classList.toggle("pulse", perfect);
    if (perfect && !G.pizza.topPerfectShown) { G.pizza.topPerfectShown = true; toast("ครบตามสูตร!", "Recipe complete!"); audio.ding(); stepJuiceSmall(); say("good", true); }
    if (!perfect) G.pizza.topPerfectShown = false;
    orderChips();
  },
  finish() {
    if (G.scene !== "toppings") return;
    const st = G.pizza.topStats;
    // review fix: the first "done" with off-recipe pieces still on is held back once with a clear hint (they cost points)
    if (!G.memory && st.wrong > 0 && !G.pizza.offWarned) {
      G.pizza.offWarned = true; audio.wrongA(); buzz([20, 40, 20]);
      toast("ยังมีของนอกสูตรบนพิซซ่า แตะชิ้นที่มีวงแดงเพื่อเอาออก", "Off-recipe piece still on · tap it to remove", "warn");
      const ch = document.querySelector("#o-chips"); if (ch) animIn(ch, "shake");
      return;
    }
    // v5: off-recipe pieces left on the pizza clearly cost points (−15 each on the toppings part) and are listed on the result
    G.pizza.scores.toppings = clamp(st.m / st.tot - (DF().extraPen ?? 0.07) * st.extra - 0.15 * st.wrong);
    if (G.memory) { G.memResult = memScore(); G.pizza.scores.toppings = clamp(0.5 * G.pizza.scores.toppings + 0.5 * G.memResult.acc / 100); show("#btn-peek", false); show("#mem-peek", false); }
    G.pizza.offRecipe = Object.fromEntries(Object.entries(toppingCounts()).filter(([t]) => !(t in G.order.need)));
    G.held = null;
    say(st.m === st.tot && !st.wrong && !st.extra ? "good" : "oops", true);
    nextStep();
  },
  update(dt) {
    const P = G.pizza;
    [P.squash, P.sqv] = spring(P.squash, P.sqv, 0, 300, 10, dt);
    if (P.shredA > 0) { P.shredA = Math.max(0, P.shredA - dt * 1.6); P.dirty = true; } // v4: raw shreds melt into the patches
    let anim = false;
    for (const p of P.toppings) {
      if (p.s !== 1) {
        [p.s, p.sv] = spring(p.s, p.sv || 0, 1, 380, 14, dt);
        if (Math.abs(p.s - 1) < 0.003 && Math.abs(p.sv) < 0.02) p.s = 1;
        anim = true;
      }
    }
    if (anim) P.dirty = true;
  },
  draw(c) {
    const L = G.L;
    pizzaRender(); drawPizzaAt(c, L.px, L.py);
    // trays
    const rec = G.order.need;
    // review fix: off-recipe pieces still on the pizza get a pulsing coral ring (tap or drag them off)
    if (!G.memory) {
      const rr = G.pizza.topR * L.R * 1.25, pulse = reduced() ? 1 : 0.75 + 0.25 * Math.sin(G.t * 6);
      c.save(); c.strokeStyle = PAL.deepCoral; c.lineWidth = 3; c.setLineDash([5, 4]); c.globalAlpha = pulse;
      for (const t of G.pizza.toppings) if (!(t.type in rec)) { circ(c, L.px + t.x * L.R, L.py + t.y * L.R, rr); c.stroke(); }
      c.restore();
    }
    L.trays.forEach((t, i) => {
      const needed = t.type in rec && !G.memory;
      c.save(); c.translate(t.x, t.y);
      const bw = L.bowlW, im = BOWL[t.type]; if (!im) { c.restore(); return; }
      const bh = bw * im.height / im.width;
      c.fillStyle = "rgba(90,40,20,.24)"; ell(c, 2, bh * 0.42, bw * 0.46, 9); c.fill();
      c.imageSmoothingQuality = "high";
      c.drawImage(im, -bw / 2, -bh / 2 - 2, bw, bh);
      if (needed) { // little mint check badge for recipe items
        const bx = bw * 0.375, by = -bh * 0.4;
        c.fillStyle = PAL.mint; c.strokeStyle = "rgba(107,62,42,.8)"; c.lineWidth = 2; circ(c, bx, by, 9); c.fill(); c.stroke();
        c.strokeStyle = "#fff"; c.lineWidth = 2.6; c.beginPath(); c.moveTo(bx - 4.5, by); c.lineTo(bx - 1, by + 3.5); c.lineTo(bx + 4.5, by - 3); c.stroke();
      } else if (!G.memory && G.order.reqs.some((r) => r.top === t.type || (r.type === "nospicy" && TOPPINGS[t.type].spicy))) {
        const bx = bw * 0.375, by = -bh * 0.4; // "customer said no" badge
        c.fillStyle = PAL.deepCoral; c.strokeStyle = "rgba(107,62,42,.8)"; c.lineWidth = 2; circ(c, bx, by, 9); c.fill(); c.stroke();
        c.strokeStyle = "#fff"; c.lineWidth = 2.6; c.beginPath(); c.moveTo(bx - 3.5, by - 3.5); c.lineTo(bx + 3.5, by + 3.5); c.moveTo(bx + 3.5, by - 3.5); c.lineTo(bx - 3.5, by + 3.5); c.stroke();
      }
      c.restore();
    });
    if (G.held) {
      const h = G.held;
      // lifted piece: bigger, shadow further away
      drawToppingSprite(c, h.type, h.x, h.y, G.pizza.topR * L.R * 1.3, h.rot);
    }
  },
  down(p) {
    const L = G.L, P = G.pizza;
    const tray = L.trays.find((t) => Math.abs(p.x - t.x) < L.bowlW / 2 + 3 && Math.abs(p.y - t.y) < 40);
    if (tray) {
      G.held = { type: tray.type, x: p.x, y: p.y - 26, rot: Math.random() * TAU, from: "tray", sx: p.x, sy: p.y, moved: false };
      audio.pop(1.1); buzz(6);
      return;
    }
    // pick existing piece off the pizza
    let best = -1, bd = 1e9;
    P.toppings.forEach((t, i) => { const d = Math.hypot(L.px + t.x * L.R - p.x, L.py + t.y * L.R - p.y); if (d < bd) { bd = d; best = i; } });
    if (best >= 0 && bd < P.topR * L.R * 1.6) {
      const t = P.toppings.splice(best, 1)[0];
      G.held = { type: t.type, x: p.x, y: p.y - 26, rot: t.rot, from: "pizza", sx: p.x, sy: p.y, moved: false };
      P.dirty = true; audio.pop(0.9); buzz(6); this.prog();
    }
  },
  move(p) {
    const h = G.held; if (!h) return;
    h.x = p.x; h.y = p.y - 26;
    if (Math.hypot(p.x - h.sx, p.y - h.sy) > 10) h.moved = true;
  },
  up(p) {
    const h = G.held; if (!h) return;
    G.held = null;
    const L = G.L, P = G.pizza;
    let x = h.x, y = h.y;
    if (h.from === "pizza" && !h.moved && !G.memory && !(h.type in G.order.need)) { // review fix: a tap removes an off-recipe piece
      burst("flour", x, y, 5, 60, { max: 0.5 }); audio.pop(0.7); this.prog();
      toast("เอาออกแล้ว", "Removed", "warn"); return;
    }
    if (h.from === "tray" && !h.moved) { // tap on tray: piece hops to a free spot
      const spot = freeSpot();
      x = L.px + spot.u * L.R; y = L.py + spot.v * L.R;
    }
    const u = (x - L.px) / L.R, v = (y - L.py) / L.R;
    if (Math.hypot(u, v) < P.dough * 0.84) this.place(h.type, u, v, h.rot);
    else {
      burst("flour", x, y, 5, 60, { max: 0.5 });
      audio.pop(0.7);
      if (h.from === "pizza") toast("เอาออกแล้ว", "Removed", "warn");
    }
  },
  place(type, u, v, rot) {
    const P = G.pizza, L = G.L;
    P.toppings.push({ type, x: u, y: v, rot, s: 1.6, sv: 0, k: 0.9 + Math.random() * 0.2 });
    P.dirty = true; P.sqv += 0.7;
    const rec = G.order.need;
    const cnt = toppingCounts();
    const px = L.px + u * L.R, py = L.py + v * L.R;
    if (G.memory) { audio.toppingA(TOP_PITCH[type] || 1); buzz(10); fx("pop", px, py, { size: 0.8 }); this.prog(); return; } // from memory: no hints
    if (!(type in rec)) {
      emit("x", px, py, { max: 0.8 }); audio.wrongA(); buzz([20, 40, 20]);
      const asked = G.order.reqs.find((r) => r.top === type || (r.type === "nospicy" && TOPPINGS[type].spicy));
      if (asked) toast(reqText(asked).th + "!", "The customer said no!", "warn");
      else toast("ไม่อยู่ในสูตร แตะหรือลากออกนะ", "Not in the recipe · tap or drag it off", "warn");
      say(TOPPINGS[type].spicy && hasReq("nospicy") ? "spicy" : "oops", true);
      setTimeout(() => { const ch = document.querySelector("#o-chips"); if (ch) animIn(ch, "shake"); }, 0);
    } else {
      const pitch = TOP_PITCH[type] || 1;
      audio.toppingA(pitch); if (cnt[type] <= rec[type]) audio.correctA(cnt[type]); buzz(10);
      if (cnt[type] === rec[type]) react("happy"); else if (cnt[type] > rec[type]) react("meh"); // fix1201 r2: the customer card reacts
      fx("pop", px, py, { size: 0.9 }); fx("sparkle", px, py, { n: 2, sp: 60, size: 0.8 });
      if (cnt[type] > rec[type]) toast("เกินสูตรแล้ว", "Too many!", "warn");
    }
    this.prog();
  },
};
function stepJuiceSmall() { const L = G.L; burst("sparkle", L.px, L.py, 10, 180, { max: 0.8, size: 1.2 }); }
function freeSpot() {
  const P = G.pizza;
  let best = null, bs = -1;
  for (let k = 0; k < 24; k++) {
    const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * P.dough * 0.72;
    const u = Math.cos(a) * q, v = Math.sin(a) * q;
    let md = 9;
    P.toppings.forEach((t) => { md = Math.min(md, Math.hypot(t.x - u, t.y - v)); });
    if (md > bs) { bs = md; best = { u, v }; }
  }
  return best;
}

// OVEN ────────────
SCENES.oven = {
  enter() {
    setInstr("oven"); G.pizza.stage = "oven"; G.pizza.shredA = 0; G.pizza.dirty = true;
    G.ov = { phase: "load", y: G.L.peelY, vy: 0, k: 0, outT: 0, zone: "" };
    G.chef = chefPeek("R", 1.1);
    show("#btn-pull", false);
  },
  update(dt) {
    const ov = G.ov, L = G.L, P = G.pizza, Z = bakeZone();
    if (G.chef) { updateDuck(G.chef, dt); G.chef.lookX = 1; }
    const mouthY = L.mouthY;
    if (ov.phase === "load") {
      if (!G.ptr) [ov.y, ov.vy] = spring(ov.y, ov.vy, L.peelY, 160, 14, dt);
    } else if (ov.phase === "slide") {
      ov.k = Math.min(1, ov.k + dt * 2.6);
      ov.y = lerp(ov.y0, mouthY, easeInOutCubic(ov.k));
      if (ov.k >= 1) {
        ov.phase = "bake"; audio.thud(); audio.fireStart(); buzz(25); G.shake = reduced() ? 0 : 4;
        if (G.tut) tutHide();
        setTimeout(() => { if (G.scene === "oven" && G.ov.phase === "bake") tutShow("oven2"); }, 600);
        setInstr("oven2"); show("#btn-pull"); animIn($("#btn-pull"), "pop");
        burst("sparkle", L.px, mouthY, 8, 120, { max: 0.6, col: "#F5CF84" });
      }
    } else if (ov.phase === "bake") {
      const prev = P.bake;
      P.bake += (DF().rate || BAKE.rate) * dt; // loop r1: needle speed rises with the level
      P.dirtyT = (P.dirtyT || 0) + dt; if (P.dirtyT > 0.06) { P.dirty = true; P.dirtyT = 0; }
      if (Math.random() < dt * 9) audio.crackle();
      if (prev < Z.lo && P.bake >= Z.lo) { audio.plink(1.5); buzz(12); toast(hasReq("crisp") ? "อีกนิดให้กรอบ…" : "ตอนนี้แหละ!", hasReq("crisp") ? "A bit more for crispy…" : "Now!"); }
      if (hasReq("crisp") && prev < Z.clo && P.bake >= Z.clo) { audio.plinkCrisp(); buzz(12); toast("กรอบแล้ว เอาออก!", "Crispy now!"); }
      if (prev < Z.hi && P.bake >= Z.hi) { audio.warnTick(1); audio.error(); toast("ใกล้ไหม้แล้ว! รีบเอาออก", "Almost burnt · take it out!", "warn"); react("meh"); } // review: clear pre-burn warning (+ gauge label / hot button below)
      $("#btn-pull").classList.toggle("hot", P.bake >= Z.hi && P.bake < BAKE.burnt);
      if (prev < BAKE.burnt - 0.05 && P.bake >= BAKE.burnt - 0.05) { audio.warnTick(2); buzz(8); } // loop r2: nearly burnt
      if (P.bake > 0.55 && Math.random() < dt * 3) fx("steam", L.px + (Math.random() - 0.5) * 120, mouthY - 30, { size: 0.9 });
      if (P.bake > BAKE.burnt && Math.random() < dt * 8) emit("smoke", L.px + (Math.random() - 0.5) * 100, mouthY - 40, { vy: -50, vx: (Math.random() - 0.5) * 30, max: 1.6, size: 1 });
      if (P.bake >= BAKE.max) this.pull();
    } else if (ov.phase === "out") {
      ov.outT += dt;
      ov.y = lerp(mouthY, L.peelY, easeOutBack(clamp(ov.outT / 0.55)));
      // v4 quick win: hot pizza keeps steaming on the peel
      if (ov.outT > 0.35 && Math.random() < dt * 6) fx("steam", L.px + (Math.random() - 0.5) * L.R * 1.1, ov.y - 10 + (Math.random() - 0.5) * L.R * 0.3, { size: 1 });
      if (ov.outT > 1.5 && !ov.done) { ov.done = true; nextStep(); }
    }
  },
  pull() {
    const ov = G.ov, P = G.pizza, Z = bakeZone(); if (ov.phase !== "bake") return;
    // review fix: a clearly-too-early tap (still raw) no longer ends the bake — the button stays, with a hint
    if (P.bake < Z.lo - 0.15) { audio.pop(0.8); buzz(8); toast("ยังดิบอยู่ รออีกนิดนะ", "Still raw · wait for the green", "warn"); animIn($("#btn-pull"), "pop"); return; }
    $("#btn-pull").classList.remove("hot");
    ov.phase = "out"; ov.outT = 0; audio.fireStop(); audio.whoosh(); show("#btn-pull", false);
    const b = P.bake;
    const s = bakeScoreF(b, Z, DF());
    P.scores.bake = s;
    P.crispOk = b >= Z.clo && b <= Z.chi;
    P.dirty = true;
    const L = G.L, crisp = hasReq("crisp");
    if (s === 1) {
      ov.zone = "perfect"; audio.ding(); buzz([15, 40, 15, 40, 30]); setTimeout(() => { fx("sparkle", L.px, L.peelY - 20, { n: 6, sp: 170, size: 1.2 }); fx("twinkle", L.px, L.peelY - 20, { n: 4, sp: 120, size: 1.1 }); }, 300);
      if (crisp && !P.crispOk) toast("สุกดี แต่ยังไม่กรอบพิเศษ", "Good, but not extra crispy", "warn"); else toast(crisp ? "กรอบกำลังดี!" : "สุกกำลังดี!", crisp ? "Perfectly crispy!" : "Perfect bake!");
    }
    else if (b < Z.lo) { ov.zone = "under"; toast("ยังไม่ค่อยสุกนะ", "A little underbaked", "warn"); audio.error(); }
    else if (b <= BAKE.burnt) { ov.zone = "over"; toast("เกรียมไปนิด…", "A bit overdone", "warn"); audio.error(); }
    else { ov.zone = "burnt"; toast("ไหม้แล้ว…", "Oops, burnt", "warn"); audio.error(); for (let i = 0; i < 8; i++) setTimeout(() => emit("smoke", L.px + (Math.random() - 0.5) * 120, L.peelY - 20, { vy: -60, max: 1.5 }), i * 80); }
    setTimeout(() => { if (G.scene === "oven") say(s === 1 && (!crisp || P.crispOk) ? "good" : "oops", true); }, 650);
    setTimeout(() => { for (let i = 0; i < 4; i++) fx("steam", L.px + (Math.random() - 0.5) * 140, L.peelY - 14, { size: 1.15 }); if (!reduced()) G.shake = Math.max(G.shake, 4); }, 450); // one gentle bump
  },
  draw(c) {
    const L = G.L, ov = G.ov, P = G.pizza, O = L.ovenC;
    const mouthY = L.mouthY;
    const fireK = ov.phase === "bake" ? 1.1 : 0.8;
    drawFire(c, O.x, O.fireY, O.r * 0.42, O.r * 0.7, G.t, fireK);
    pizzaRender();
    const inside = ov.phase === "bake" || ov.phase === "slide" || (ov.phase === "out" && ov.outT < 0.3);
    const k = clamp((L.peelY - ov.y) / (L.peelY - mouthY));
    const sc = lerp(0.9, 0.56, k);
    if (inside) {
      c.save();
      // clip to mouth opening while inside
      const mr = O.r * 0.97;
      if (ov.phase === "bake") { c.beginPath(); c.moveTo(O.x - mr, L.ovenBase); c.lineTo(O.x - mr, O.archY); c.arc(O.x, O.archY, mr, Math.PI, 0); c.lineTo(O.x + mr, L.ovenBase); c.closePath(); c.clip(); }
      if (ov.phase !== "bake") drawPeel(c, L.px, ov.y, L.R * sc * clamp(P.dough, 0.75, 1.1), 0.55);
      drawPizzaAt(c, L.px, ov.y, sc, 0.55);
      // fire glow on pizza
      c.globalCompositeOperation = "lighter";
      const gl = c.createRadialGradient(O.x, O.fireY, 10, O.x, O.fireY, O.r * 1.1);
      gl.addColorStop(0, `rgba(232,140,76,${0.13 + Math.sin(G.t * 7.3) * 0.02 + Math.sin(G.t * 12.1) * 0.015})`); gl.addColorStop(1, "rgba(232,140,76,0)");
      c.fillStyle = gl; c.fillRect(O.x - O.r * 1.2, O.archY - O.r, O.r * 2.4, L.ovenBase - O.archY + O.r + 20);
      c.restore();
    } else {
      drawPeel(c, L.px, ov.y, L.R * sc * clamp(P.dough, 0.75, 1.1), 0.55);
      drawPizzaAt(c, L.px, ov.y, sc, 0.55);
      if (ov.phase === "load" && !G.ptr) { // swipe-up hint
        const t = (G.t % 1.2) / 1.2;
        c.save(); c.globalAlpha = Math.sin(t * Math.PI);
        c.fillStyle = PAL.cream; c.strokeStyle = PAL.outline; c.lineWidth = 3;
        const ay = ov.y - L.R * 0.7 - t * 40;
        c.beginPath(); c.moveTo(L.px, ay - 18); c.lineTo(L.px + 18, ay + 4); c.lineTo(L.px + 7, ay + 4); c.lineTo(L.px + 7, ay + 20); c.lineTo(L.px - 7, ay + 20); c.lineTo(L.px - 7, ay + 4); c.lineTo(L.px - 18, ay + 4); c.closePath(); c.fill(); c.stroke();
        c.restore();
      }
    }
    if (G.chef) drawDuckS(c, G.chef);
    if (ov.phase === "bake" || ov.phase === "out") drawGauge(c);
  },
  down(p) {
    const ov = G.ov, L = G.L;
    if (ov.phase === "load" && Math.abs(p.y - ov.y) < L.R * 0.9 && Math.abs(p.x - L.px) < L.R * 1.1) { G.ptr = { ...p, y0: ov.y, py: p.y, t: G.t }; audio.tap(); buzz(5); }
    else if (ov.phase === "bake") G.ptr = { ...p, py: p.y, t: G.t, swipe: true };
  },
  move(p) {
    const ov = G.ov, pt = G.ptr; if (!pt) return;
    if (ov.phase === "load" && !pt.swipe) {
      ov.y = Math.min(G.L.peelY + 20, pt.y0 + (p.y - pt.py));
      ov.vy = 0;
      if (G.L.peelY - ov.y > 110) this.slideIn();
    }
    pt.x = p.x; pt.y = p.y;
  },
  up(p) {
    const ov = G.ov, pt = G.ptr; G.ptr = null; if (!pt) return;
    if (ov.phase === "load" && G.L.peelY - ov.y > 55) this.slideIn();
    else if (ov.phase === "bake" && pt.swipe && p.y - pt.py > 60) this.pull();
  },
  slideIn() {
    const ov = G.ov; if (ov.phase !== "load") return;
    G.ptr = null; ov.phase = "slide"; ov.k = 0; ov.y0 = ov.y; audio.whoosh(); buzz(15);
  },
};
// perfect zone of the current day; crisp = late part of it (extra-crispy request)
function bakeZone() {
  const [lo, hi] = G.day ? DF().bake : [BAKE.perfectLo, BAKE.perfectHi];
  return { lo, hi, clo: lo + (hi - lo) * 0.6, chi: hi + 0.03 };
}
function drawGauge(c) {
  const L = G.L, P = G.pizza, Z = bakeZone();
  const x0 = 48, x1 = 342, y = L.gaugeY, h = 22;
  const bx = (b) => x0 + (clamp(b / BAKE.max)) * (x1 - x0);
  c.save();
  c.fillStyle = "rgba(90,40,20,.3)"; rr(c, x0 - 6, y - h / 2 - 3, x1 - x0 + 12, h + 10, 16); c.fill();
  c.fillStyle = PAL.cream; c.strokeStyle = PAL.outline; c.lineWidth = 3;
  rr(c, x0 - 6, y - h / 2 - 6, x1 - x0 + 12, h + 12, 16); c.fill(); c.stroke();
  c.save(); rr(c, x0, y - h / 2, x1 - x0, h, 11); c.clip();
  const zones = [[0, Z.lo, "#EDD7A6"], [Z.lo, Z.hi, "#5CC2A9"], [Z.hi, BAKE.burnt, "#DB9B66"], [BAKE.burnt, BAKE.max, "#7A4A30"]];
  zones.forEach(([a, b, col]) => { c.fillStyle = col; c.fillRect(bx(a), y - h / 2, bx(b) - bx(a) + 0.5, h); });
  if (hasReq("crisp")) { c.fillStyle = "#2F9E84"; c.fillRect(bx(Z.clo), y - h / 2, bx(Math.min(Z.chi, Z.hi)) - bx(Z.clo), h); c.fillStyle = "rgba(255,255,255,.3)"; for (let k = 0; k < 4; k++) c.fillRect(bx(Z.clo) + k * 7 + ((G.t * 14) % 7), y - h / 2, 2.5, h); }
  c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(x0, y - h / 2, x1 - x0, 5);
  c.restore();
  c.strokeStyle = PAL.outline; c.lineWidth = 2.5; rr(c, x0, y - h / 2, x1 - x0, h, 11); c.stroke();
  // labels drawn as tiny icons (no canvas text): under = dough dot, perfect = star, burnt = smoke
  drawSparkle(c, (bx(Z.lo) + bx(Z.hi)) / 2, y, 0.8, "#FFFFFF");
  c.fillStyle = "rgba(255,255,255,.75)"; circ(c, (bx(BAKE.burnt) + bx(BAKE.max)) / 2 - 3, y + 1, 3.5); c.fill(); circ(c, (bx(BAKE.burnt) + bx(BAKE.max)) / 2 + 3, y - 2, 4.5); c.fill();
  // loop r1: the extra-crispy band gets a bracket + "กรอบ" label (flame) above the late part of the green zone
  if (hasReq("crisp")) {
    const ax = bx(Z.clo), bx2 = bx(Math.min(Z.chi, Z.hi)), ty = y - h / 2 - 10;
    c.strokeStyle = "#1E6A5C"; c.lineWidth = 2.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(ax, ty + 6); c.lineTo(ax, ty); c.lineTo(bx2, ty); c.lineTo(bx2, ty + 6); c.stroke();
    const mx = (ax + bx2) / 2;
    c.font = '400 15px "KabKab Rounded", system-ui'; c.textAlign = "center"; c.textBaseline = "alphabetic";
    const tw = c.measureText("กรอบ").width, lw = tw + 26;
    c.fillStyle = PAL.cream; rr(c, mx - lw / 2, ty - 27, lw, 22, 11); c.fill(); c.strokeStyle = "#1E6A5C"; c.lineWidth = 2; c.stroke();
    // little flame
    const fx0 = mx - lw / 2 + 11, fy0 = ty - 10;
    c.fillStyle = "#E8894C"; c.beginPath(); c.moveTo(fx0, fy0 - 12); c.quadraticCurveTo(fx0 + 7, fy0 - 5, fx0 + 5, fy0 - 1); c.quadraticCurveTo(fx0, fy0 + 3, fx0 - 5, fy0 - 1); c.quadraticCurveTo(fx0 - 6, fy0 - 6, fx0, fy0 - 12); c.fill();
    c.fillStyle = "#1E6A5C"; c.fillText("กรอบ", mx + 6, ty - 10);
  }
  // needle
  const nx = bx(P.bake);
  c.fillStyle = PAL.outline;
  c.beginPath(); c.moveTo(nx, y - h / 2 + 2); c.lineTo(nx - 9, y - h / 2 - 14); c.lineTo(nx + 9, y - h / 2 - 14); c.closePath(); c.fill();
  c.fillStyle = PAL.cream; c.strokeStyle = PAL.outline; c.lineWidth = 2.5;
  rr(c, nx - 3, y - h / 2 - 2, 6, h + 4, 3); c.fill(); c.stroke();
  // review: pre-burn cue — the orange band pulses coral with a «ใกล้ไหม้!» tag above it
  if (G.ov && G.ov.phase === "bake" && P.bake > Z.hi && P.bake < BAKE.burnt) {
    const a = reduced() ? 0.9 : 0.55 + 0.4 * Math.abs(Math.sin(G.t * 9)), ax = bx(Z.hi), bx2 = bx(BAKE.burnt);
    c.strokeStyle = `rgba(200,67,47,${a})`; c.lineWidth = 4; rr(c, ax - 4, y - h / 2 - 5, bx2 - ax + 8, h + 10, 10); c.stroke();
    c.font = '400 15px "KabKab Rounded", system-ui'; c.textAlign = "center"; c.textBaseline = "alphabetic";
    const mx = Math.min(x1 - 40, (ax + bx2) / 2), tw = c.measureText("ใกล้ไหม้!").width + 18;
    c.fillStyle = PAL.deepCoral; rr(c, mx - tw / 2, y - h / 2 - 40, tw, 24, 12); c.fill();
    c.fillStyle = "#FFF6E6"; c.fillText("ใกล้ไหม้!", mx, y - h / 2 - 22);
  }
  const inPerfect = P.bake >= Z.lo && P.bake <= Z.hi;
  if (inPerfect) { c.strokeStyle = `rgba(92,194,169,${0.5 + Math.sin(G.t * 12) * 0.4})`; c.lineWidth = 4; rr(c, x0 - 10, y - h / 2 - 10, x1 - x0 + 20, h + 20, 18); c.stroke(); }
  c.restore();
}

// SLICE ───────────
SCENES.slice = {
  enter() { setInstr("slice"); G.pizza.stage = "slice"; G.pizza.dirty = true; G.trail = null; G.sliceFinished = false; G.sliceDoneT = 0; G.guideLit = null; this.prog(); },
  prog() { const n = G.pizza.cuts.length, need = sliceCuts(); setProgress(n / need, n >= Math.min(2, need)); },
  update(dt) {
    const P = G.pizza;
    [P.squash, P.sqv] = spring(P.squash, P.sqv, 0, 300, 10, dt);
    if (G.guideLit) { G.guideLit.t -= dt; if (G.guideLit.t <= 0) G.guideLit = null; }
    if (P.cuts.length >= sliceCuts()) {
      P.sep = Math.min(1, P.sep + dt * 2.5);
      G.sliceDoneT = (G.sliceDoneT || 0) + dt;
      if (G.sliceDoneT > 1.1 && !G.sliceFinished) this.finish();
    }
  },
  finish() {
    if (G.sliceFinished) return;
    G.sliceFinished = true;
    const P = G.pizza;
    P.scores.slice = sliceScore();
    P.sliceOk = P.cuts.length === sliceCuts();
    say(P.scores.slice >= 0.8 ? "good" : "oops", true);
    nextStep();
  },
  draw(c) {
    const L = G.L, P = G.pizza;
    pizzaRender();
    drawSliced(c, L.px, L.py, 1, 1);
    this.drawGuides(c);
    if (G.trail) {
      const t = G.trail;
      c.save(); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 4; c.setLineDash([8, 7]); c.lineCap = "round";
      c.beginPath(); c.moveTo(t.x0, t.y0); c.lineTo(t.x1, t.y1); c.stroke(); c.restore();
      drawCutter(c, t.x1, t.y1, Math.atan2(t.y1 - t.y0, t.x1 - t.x0));
    } else if (P.cuts.length === 0) {
      const k = (G.t % 1.6) / 1.6;
      const a = sliceHintAng();
      const x = L.px + Math.cos(a) * L.R * (-1.2 + k * 2.4), y = L.py + Math.sin(a) * L.R * (-1.2 + k * 2.4);
      c.save(); c.globalAlpha = Math.sin(k * Math.PI) * 0.8; drawCutter(c, x, y, a); c.restore();
    }
  },
  // faint dotted guides for the cuts still to make; the one a swipe would snap to brightens, a snapped one flashes
  drawGuides(c) {
    const L = G.L, P = G.pizza; if (G.sliceFinished || P.cuts.length >= sliceCuts()) return;
    const R = L.R * P.dough * 1.06, gs = sliceGuides();
    let aim = -1; const t = G.trail;
    if (t) { const dx = t.x1 - t.x0, dy = t.y1 - t.y0, len = Math.hypot(dx, dy); if (len > L.R * 0.5) { let a = Math.atan2(dy, dx); if (a < 0) a += Math.PI; aim = snapGuide(a % Math.PI, Math.abs((L.px - t.x0) * dy - (L.py - t.y0) * dx) / len / L.R); } }
    c.save(); c.lineCap = "round"; c.setLineDash([0.1, 10]); // round dots, like a pencil-dotted line in the recipe book
    gs.forEach((g, i) => {
      const lit = G.guideLit && G.guideLit.i === i ? G.guideLit.t / 0.6 : 0, used = P.cuts.some((k) => angDiff(k.ang, g) < 0.01);
      if (used && !lit) return;
      const on = i === aim ? 1 : lit;
      const ux = Math.cos(g), uy = Math.sin(g), r0 = L.R * 0.1; // two half-lines out from the centre (no dot pile-up where guides cross)
      c.beginPath(); c.moveTo(L.px + ux * r0, L.py + uy * r0); c.lineTo(L.px + ux * R, L.py + uy * R); c.moveTo(L.px - ux * r0, L.py - uy * r0); c.lineTo(L.px - ux * R, L.py - uy * R);
      c.strokeStyle = `rgba(107,62,42,${0.3 + 0.15 * on})`; c.lineWidth = 5 + on * 2; c.stroke(); // soft ink halo so the dots read on pale cheese
      c.strokeStyle = `rgba(255,248,232,${0.78 + 0.22 * on})`; c.lineWidth = 3 + on * 1.6; c.stroke();
    });
    c.restore();
  },
  down(p) { G.trail = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; G.ptr = { ...p }; },
  move(p) { if (G.trail) { G.trail.x1 = p.x; G.trail.y1 = p.y; if (Math.random() < 0.3) audio.swish(); } },
  up(p) {
    const t = G.trail; G.trail = null; G.ptr = null; if (!t) return;
    t.x1 = p.x; t.y1 = p.y;
    this.cut(t);
  },
  cut(t) {
    const L = G.L, P = G.pizza;
    if (P.cuts.length >= 6 || G.sliceFinished) return;
    const dx = t.x1 - t.x0, dy = t.y1 - t.y0, len = Math.hypot(dx, dy);
    const d0 = Math.hypot(t.x0 - L.px, t.y0 - L.py), d1 = Math.hypot(t.x1 - L.px, t.y1 - L.py);
    if (len < L.R * 0.9) { if (len > 12) toast("ปาดให้ยาวผ่านพิซซ่านะ", "Swipe all the way across", "warn"); return; }
    const off = Math.abs((L.px - t.x0) * dy - (L.py - t.y0) * dx) / len; // distance centre→line
    const proj = ((L.px - t.x0) * dx + (L.py - t.y0) * dy) / (len * len);
    if (off > L.R * 0.45 || proj < 0.1 || proj > 0.9 || Math.min(d0, d1) > L.R * 1.6) { toast("ลองปาดให้ผ่านกลางพิซซ่า", "Cut through the middle", "warn"); audio.error(); return; }
    let ang = Math.atan2(dy, dx); if (ang < 0) ang += Math.PI; if (ang >= Math.PI) ang -= Math.PI;
    const gi = snapGuide(ang, off / L.R);
    if (gi >= 0) { ang = sliceGuides()[gi]; P.cuts.push({ ang, off: 0, snap: true }); G.guideLit = { i: gi, t: 0.6 }; audio.plink(1.25); }
    else P.cuts.push({ ang, off: off / L.R });
    audio.chop(); buzz(18); G.shake = reduced() ? 0 : 5; P.sqv += 1.2;
    for (let i = 0; i < 10; i++) {
      const k = Math.random() * 2 - 1;
      emit("crumb", L.px + Math.cos(ang) * L.R * k, L.py + Math.sin(ang) * L.R * k, { vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 60, g: 320, max: 0.7, col: Math.random() < 0.5 ? "#DEB068" : "#F6DC93", size: 0.8, rot: Math.random() * 6, vr: 8 });
    }
    for (let i = 0; i < 3; i++) emit("steam", L.px + (Math.random() - 0.5) * L.R, L.py + (Math.random() - 0.5) * L.R, { vy: -40, max: 1.2 });
    const n = P.cuts.length, need = sliceCuts();
    toast(n >= need ? `หั่นครบ ${need * 2} ชิ้น!` : `หั่นแล้ว ${n}/${need}`, n >= need ? `${need * 2} slices!` : `${n} / ${need} cuts`, "good");
    if (n >= need) { audio.ding(); burst("sparkle", L.px, L.py, 14, 200, { max: 0.9, size: 1.2 }); G.sliceDoneT = 0; }
    this.prog();
  },
};
// the idle cutter / tutorial hand sweep along a real guide (never across one at an odd angle)
function sliceHintAng() { const gs = sliceGuides(), g = gs[1 % gs.length]; return g > Math.PI / 2 ? g - Math.PI : g; }
function drawCutter(c, x, y, a) {
  c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
  c.strokeStyle = PAL.outline; c.lineWidth = 3;
  c.fillStyle = "#D1A474"; rr(c, -6, 14, 12, 46, 6); c.fill(); c.stroke();
  c.fillStyle = "#C8432F"; rr(c, -4, 8, 8, 10, 3); c.fill(); c.stroke();
  const g = c.createRadialGradient(-5, -5, 2, 0, 0, 18);
  g.addColorStop(0, "#FFFFFF"); g.addColorStop(1, "#AEB5BB");
  c.fillStyle = g; circ(c, 0, 0, 17); c.fill(); c.stroke();
  c.fillStyle = PAL.outline; circ(c, 0, 0, 3.5); c.fill();
  c.restore();
}
function cutRays() {
  const rays = [];
  G.pizza.cuts.forEach((k) => { rays.push(k.ang, k.ang + Math.PI); });
  return rays.sort((a, b) => a - b);
}
function drawSliced(c, x, y, scale, sy) {
  const P = G.pizza, L = G.L;
  const R = L.R * scale, S = PSPAN * R;
  if (!P.cuts.length) { drawPizzaAt(c, x, y, scale, sy); return; }
  const rays = cutRays();
  c.save(); c.translate(x, y); c.scale(1, sy);
  for (let i = 0; i < rays.length; i++) {
    const a0 = rays[i], a1 = i + 1 < rays.length ? rays[i + 1] : rays[0] + TAU;
    const m = (a0 + a1) / 2;
    const gap = 1 + P.sep * R * 0.028;
    c.save();
    c.translate(Math.cos(m) * gap, Math.sin(m) * gap);
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * 1.3, a0, a1); c.closePath(); c.clip();
    c.drawImage(G.pcv, -S / 2, -S / 2, S, S);
    // cut edge shading
    c.strokeStyle = "rgba(120,40,20,.45)"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(Math.cos(a0) * R * P.dough, Math.sin(a0) * R * P.dough); c.lineTo(0, 0); c.lineTo(Math.cos(a1) * R * P.dough, Math.sin(a1) * R * P.dough); c.stroke();
    c.restore();
  }
  c.restore();
}
function sliceScore() {
  const P = G.pizza, n = P.cuts.length;
  if (!n) return 0;
  const rays = cutRays();
  const ideal = TAU / rays.length;
  let dev = 0;
  for (let i = 0; i < rays.length; i++) {
    const g = (i + 1 < rays.length ? rays[i + 1] : rays[0] + TAU) - rays[i];
    dev += Math.abs(g - ideal);
  }
  const avgOff = P.cuts.reduce((s, k) => s + k.off, 0) / n;
  // plate-daisy perk: forgive one small slip per pizza (the worst gap, up to N degrees)
  const fg = getPerk("forgiveSliceDeg"); if (fg) { let worst = 0; for (let i = 0; i < rays.length; i++) { const g = (i + 1 < rays.length ? rays[i + 1] : rays[0] + TAU) - rays[i]; worst = Math.max(worst, Math.abs(g - ideal)); } dev = Math.max(0, dev - Math.min(worst, fg * Math.PI / 180) * 2); }
  return sliceScoreF(n, sliceCuts(), dev, avgOff, DF());
}
// ── v5b pure scoring helpers (shared by the game and the balance check hook) ──
function doughScoreF(dev, tol) { return clamp(1 - Math.max(0, dev - 0.03 * tol) / (0.27 * tol)); }
function sauceScoreF(cov, spill, D) { return clamp(clamp(cov / D.sauceNeed) - Math.min(0.3, spill * D.spill)); }
function bakeScoreF(b, Z, D) { if (b > BAKE.burnt) return 0; /* loop r3b: a real burn (dark zone) scores 0 for bake */ return b < Z.lo ? clamp(1 - (Z.lo - b) / D.bakeUnder) : b <= Z.hi ? 1 : clamp(1 - (b - Z.hi) / D.bakeOver); }
function sliceScoreF(n, need, dev, avgOff, D) {
  const count = n === need ? 1 : n < need ? n / need * 0.85 : Math.max(0.6, 1 - (n - need) * 0.15);
  const even = clamp(1 - dev / TAU * D.sliceEven), centred = clamp(1 - avgOff * D.sliceCentre), [a, b, c, d] = D.sliceW;
  return clamp(count * (a + b * even) * (c + d * centred));
}

// SERVE ───────────
// Final reaction: happy only if ≥85 AND not burnt AND complete (all recipe toppings, baked through);
// a burnt or incomplete pizza is capped at neutral (or meh below 60).
function reactionTier(total, burnt, complete) {
  if (total >= 85 && !burnt && complete) return "happy";
  return total >= 60 ? "neutral" : "meh";
}
// loop r1: why a request failed (shown on the result list, Thai)
function reqMissWhy(q) {
  const r = q.r, P = G.pizza;
  switch (r.type) {
    case "crisp": return P.bake > bakeZone().chi ? "เอาออกช้าไป เลยไหม้" : "ต้องเอาออกช่วงเขียวเข้มท้ายช่อง";
    case "slices": return `หั่นได้ ${P.cuts.length * 2} ชิ้น ต้อง ${r.n}`;
    case "nospicy": return "ยังมีพริกอยู่";
    case "nox": return `ยังมี${TOPPINGS[r.top]?.th || ""}อยู่`;
    case "thin": return "แป้งต้องแผ่ถึงวงนอกสุด";
    case "cheese": return "ชีสยังไม่หนาพอ โรยซ้ำอีก";
    default: return "ยังไม่ตรงคำขอ";
  }
}
// request checks → [{ r, ok }]
function judgeRequests(P) {
  const cnt = toppingCounts();
  return G.order.reqs.map((r) => {
    let ok = true;
    if (r.type === "slices") ok = P.cuts.length === r.n / 2;
    else if (r.type === "nospicy") ok = !cnt.chili;
    else if (r.type === "nox") ok = !cnt[r.top];
    else if (r.type === "thin") ok = Math.abs(P.dough - 1.12) <= 0.06;
    else if (r.type === "crisp") ok = !!P.crispOk;
    else if (r.type === "cheese") ok = (P.cheese2 || 0) >= 0.75;
    return { r, ok };
  });
}
SCENES.serve = {
  enter() {
    const P = G.pizza, sc = P.scores, D = G.day.def;
    const sub = {};
    for (const k in WEIGHTS) sub[k] = clamp(sc[k] ?? 0);
    let base = 0; for (const k in WEIGHTS) base += WEIGHTS[k] * sub[k];
    const reqs = judgeRequests(P);
    const pen = reqs.filter((q) => !q.ok).length * REQ_PENALTY;
    const M = G.memory ? (G.memResult || memScore()) : null;
    const peekPen = M ? Math.max(0, M.peeks - 1) * 5 : 0; // one free peek, then −5 each
    let total = Math.max(0, Math.round(base) - pen - peekPen);
    const st = P.topStats || { m: 0, tot: 1 };
    // perks (clamped): plate score bonus + herb pot bonus ≤ +5 points in total
    let perkPts = Math.round(total * getPerk("scoreBonusPct"));
    if (G.herb && st.m >= st.tot && !st.wrong) perkPts += G.herb;
    perkPts = Math.min(5, perkPts); total = Math.min(100, total + perkPts);
    const burnt = P.bake > bakeZone().hi + 0.06, raw = P.bake < bakeZone().lo - 0.25;
    const complete = (M ? M.typesOk : st.m >= st.tot) && !raw && P.cuts.length > 0;
    const tier = reactionTier(total, burnt, complete);
    const relief = D.royal ? getPerk("royalStarRelief") : 0, TH = D.stars.map((v) => v - relief); // gold plate: royal order only
    let stars = total >= TH[2] ? 3 : total >= TH[1] ? 2 : total >= TH[0] ? 1 : 0;
    if (tier !== "happy") stars = Math.min(stars, 2);
    const scorched = P.bake > BAKE.burnt; // loop r2: a really burnt bake (dark gauge zone) caps the order at 1★
    if (scorched) stars = Math.min(stars, 1);
    // polish-1202 (batch 6): the number and the stars always agree — a capped order shows a score just under the next star line
    for (let k = 2; k >= 0; k--) if (stars <= k && total >= TH[k]) total = Math.max(0, Math.ceil(TH[k]) - 1);
    const limit = D.time ? D.time * (1 + getPerk("patience")) : 0;
    const fast = !!(limit && G.cookT <= limit);
    const page = PAGES[D.page - 1], tip = page && G.order.recipe === page.recipe ? getPerk("newRecipeTip") : 0;
    const coins = Math.round((5 + Math.round(total / 5) + (stars === 3 ? 5 : 0) + (fast ? 8 : 0)) * (1 + getPerk("coinMult"))) + tip;
    // v5c retry fix: per order of a level only the BEST attempt pays — a retry pays the difference (min 0)
    const key = `${D.id}:${G.day.i}`, before = save.paid[key] || 0, pay = Math.max(0, coins - before);
    save.paid[key] = Math.max(before, coins);
    const recId = G.order.recipe;
    const isNew = !save.done[recId];
    G.score = { parts: sub, total, stars, coins, pay, paidBefore: before, isNew, tier, happy: tier === "happy", burnt, scorched, complete, reqs, pen, peekPen, perkPts, tip, fast, time: Math.round(G.cookT || 0), limit: Math.round(limit), off: P.offRecipe || {}, memory: M };
    G.day.results.push({ cust: G.order.cust, recipe: recId, total, stars, coins, pay, tier, parts: sub }); // loop r3: parts → day-end practice line
    track("order_result", { level: D.n, order: G.day.i + 1, stars, total, burnt: !!burnt });
    if (pay > 0) track("coins_earned", { n: pay, src: "order" });
    save.done[recId] = true; save.coins += pay; save.served++; save.met[G.order.cust] = (save.met[G.order.cust] || 0) + 1;
    // daily decrees (retry-safe: each order key counts once, best attempt)
    const Q = quests(), newest = questCtx().recipes.slice(-1)[0];
    G.questDone = questEvent(Q, "order", { key, stars, total, cust: G.order.cust, recipe: recId, counts: toppingCounts(), reqs: reqs.map((q) => ({ type: q.r.type, n: q.r.n, ok: q.ok })),
      slices: P.cuts.length * 2, parts: sub, fast, happy: tier === "happy", wrong: (st.wrong || 0) > 0, festival: !!G.order.festival, newestRecipe: !!newest && recId === newest,
      memory: M && { ...M, previewS: G.memory.previewS, perkS: getPerk("memoryPreviewS") } });
    persist();
    G.cust.x = SERVE_CUST_X; G.cust.walking = false; G.cust.tilt = 0; G.cust.mood = "neutral";
    G.mini = null; show("#say", false);
    layoutCustomer();
    G.serveT = 0; G.reacted = false;
    G.chef = chefPeek("R"); // peeks bottom-right while the customer stands left
  },
  update(dt) {
    updateDuck(G.cust, dt); updateDuck(G.chef, dt);
    G.serveT += dt;
    const d = G.cust, L = G.L, s = G.score;
    if (!G.reacted && G.serveT > 0.7) {
      G.reacted = true;
      d.mood = s.tier;
      if (s.tier === "happy") {
        quackDuck(d, true); d.hop = 0.45; buzz([20, 40, 20]);
        setTimeout(() => { if (G.scene === "serve") { d.hop = 0.45; d.sqv -= 2.5; } }, 520);
        burst("heart", d.x, d.y - duckH(d) * 0.85, 7, 130, { max: 1.6, size: 1.3, g: -60, drag: 1.5 });
      } else if (s.tier === "neutral") { quackDuck(d, true); d.sqv -= 1.2; buzz(12); }
      else { quackDuck(d, false); buzz(15); }
      // fix1201: the coins now arc to the counter on the result screen (flyCoins), after the stars
    }
    if (G.reacted && s.tier === "happy" && Math.random() < dt * 3) emit("heart", d.x + (Math.random() - 0.5) * 80, d.y - duckH(d) * 0.9, { vy: -50, vx: (Math.random() - 0.5) * 30, max: 1.4, size: 0.9 });
    if (Math.random() < dt * 4) emit("steam", SERVE_PLATE_X + (Math.random() - 0.5) * 50, L.counterY - 8, { vy: -40, max: 1.2, size: 0.8 });
    if (G.serveT > 2.3 && G.scene === "serve") { if (G.chef && G.chef.peek) { G.chef.away = true; render(); } goto("result", false); } // polish-1202: the blurred result backdrop has no half-hidden chef badge behind the buttons
  },
  draw(c) { shopDynamic(c); },
};

// RESULT ──────────
// loop r1: the score block (stars / score / chips) always sits ABOVE the next/share buttons (measured, so 1–3 chip
// rows never slide under the plank), and the pizza is fitted between the speech bubble and that block.
function layoutResult() {
  if (G.scene !== "result") return;
  const rb = $(".r-bottom"), nb = $("#btn-next"), sh = $("#btn-share"), bub = $(".r-bubble");
  if (!rb || !nb.offsetParent) return;
  const btnTop = Math.min(nb.offsetTop, sh.offsetParent ? sh.offsetTop : 1e9);
  rb.style.bottom = Math.round(G.H - btnTop + 10) + "px";
  const top = bub.offsetTop + bub.offsetHeight + 8, bot = rb.offsetTop - 6;
  const pd = Math.max(1, G.pizza?.dough || 1), k = 0.9 * pd * 1.25 * 1.04; // plate radius = resR × k
  const base = layout0Res();
  G.L.resR = Math.max(64, Math.min(base.R, Math.floor((bot - top) / 2 / k)));
  G.L.resY = Math.round((top + bot) / 2);
}
// loop r1: freeze what the share card shows at the moment the result opens (finished sliced pizza on the plate,
// score/stars/tier, customer, recipe), so the card always matches this result even if state moves on later
const SNAP_N = 680, SNAP_PR = 300;
function snapShare() {
  pizzaRender();
  const c = makeCanvas(SNAP_N, SNAP_N), g = c.getContext("2d"), m = SNAP_N / 2;
  drawPlate(g, m, m + 8, SNAP_PR, 1, true, plateKey());
  drawSliced(g, m, m, (SNAP_PR * 0.8 / Math.max(1, G.pizza.dough)) / G.L.R, 1);
  G.shareSnap = { img: c, score: { ...G.score }, def: G.cust.def, recipe: G.order.recipe };
}
function layout0Res() { const H = G.H, st = G.st, sb = G.sb; return { R: Math.max(80, Math.min(112, Math.floor((H - st - 70 - 142 - sb - 250) / 2))) }; }
SCENES.result = {
  enter() {
    const s = G.score, def = G.cust.def, rec = RECIPES[G.order.recipe];
    // blurred snapshot of the shop behind the popup
    // progressive down- then up-scaling = smooth, cheap blur (ctx.filter is not reliable on iOS)
    let src = cv; const steps = [];
    for (let i = 0; i < 4; i++) { const c2 = makeCanvas(src.width / 2, src.height / 2); const g2 = c2.getContext("2d"); g2.imageSmoothingQuality = "high"; g2.drawImage(src, 0, 0, c2.width, c2.height); steps.push(c2); src = c2; }
    for (let i = steps.length - 2; i >= 0; i--) { const c2 = makeCanvas(steps[i].width, steps[i].height); const g2 = c2.getContext("2d"); g2.imageSmoothingQuality = "high"; g2.drawImage(src, 0, 0, c2.width, c2.height); src = c2; }
    G.blur = src;
    show("#result");
    const shout = s.isNew && !s.burnt && !s.scorched && s.stars >= 1; // a burnt pizza is never cheered as a new recipe
    $("#r-rib").textContent = shout ? "สูตรใหม่!" : "เสิร์ฟแล้ว!";
    $("#r-rib-en").textContent = shout ? "New recipe!" : "Served!";
    // review fix: the line matches the score — "top" praise only at ≥ 92, a burnt pizza gets its own lines, no repeat in a row
    const lk = s.burnt || s.scorched ? "burnt" : s.tier === "happy" ? (s.total >= 92 ? "top" : "happy") : s.tier;
    const pool = def[lk] || def[s.tier], prevLine = (G.lastLine ||= {})[def.th];
    const [lth, len] = pick(pool.length > 1 ? pool.filter((l) => l[0] !== prevLine) : pool); G.lastLine[def.th] = lth;
    $("#r-line").innerHTML = `<b>${def.th}:</b> “${lth}”<small>${len}</small>`;
    $("#r-name").innerHTML = `พิซซ่า${rec.th}<small>${rec.en}</small>`;
    $("#r-xp").textContent = `ถาด ${G.day.i + 1}/${G.day.orders.length}`;
    animIn($(".r-bubble")); animIn($("#r-xp"));
    // fix1201 (effects board row 5): stars every 280 ms with a ray burst + C–E–G, short fanfare after the last star,
    // then the coins arc from the "+N" chip to the plaque while the counter ticks up; slow pastel confetti for ≥ 1 star
    const starsEnd = popStars($("#r-stars"), s.stars, 500, "result");
    $("#r-score").innerHTML = `คะแนน <b>${s.total}</b>/100 <span class="r-c"><i class="coin"></i>+${s.pay}</span>${s.paidBefore ? `<small class="r-paid">ได้เหรียญตามรอบที่ดีที่สุด</small>` : ""}`;
    setTimeout(() => { if (G.scene === "result") audio.fanfare(s.stars >= 1 && s.total >= 60); }, s.stars ? starsEnd - 200 : 500);
    flyCoins($("#r-score .r-c"), s.pay, starsEnd - 120);
    if (s.stars >= 1) setTimeout(() => { if (G.scene === "result") slowConfetti(); }, 700);
    const lab = { dough: "แป้ง", sauce: "ซอส", cheese: "ชีส", toppings: "ท็อปปิ้ง", bake: "อบ", slice: "หั่น" };
    // polish-1202 (batch 5): fewer, bigger pills — all great = one pill; otherwise the best step + up to two to practise
    const ks = Object.keys(WEIGHTS).sort((a, b) => s.parts[a] - s.parts[b]), pc = (k) => Math.round(s.parts[k] * 100);
    const weak = ks.filter((k) => pc(k) < 90).slice(0, 2), best = ks[ks.length - 1];
    let html = !weak.length ? `<span class="rb ok">ทุกขั้นเยี่ยม <b>${Math.round(ks.reduce((a, k) => a + pc(k), 0) / ks.length)}</b></span>`
      : `<span class="rb ok">เก่งสุด: ${lab[best]} <b>${pc(best)}</b></span>` + weak.map((k) => `<span class="rb">ฝึก${lab[k]} <b>${pc(k)}</b></span>`).join("");
    const extra = [];
    for (const t in s.off) extra.push(`<span class="bad"><img src="${G.toppingIcons[t]}" alt="">นอกสูตร ${TOPPINGS[t].th} ×${s.off[t]}</span>`);
    s.reqs.forEach((q) => extra.push(`<span class="${q.ok ? "ok" : "bad"}">${reqIcon(q.r)}${reqText(q.r).th}${q.ok ? " ทำได้" : `: ${reqMissWhy(q)} −${REQ_PENALTY}`}</span>`));
    if (s.scorched) extra.push(`<span class="bad">ไหม้ — ลองเอาออกเร็วขึ้น · สูงสุด 1 ดาว</span>`);
    else if (s.burnt) extra.push(`<span class="bad">ไหม้</span>`);
    if (G.day.def.time) extra.push(`<span class="${s.fast ? "ok" : ""}">เวลา ${s.time} วิ${s.fast ? " · โบนัส +8" : ` (เป้า ${s.limit})`}</span>`);
    if (s.memory) extra.push(`<span class="${s.memory.acc >= 70 ? "ok" : "bad"}">จำแม่น ${s.memory.acc}%${s.peekPen ? ` · ดูซ้ำ −${s.peekPen}` : ""}</span>`);
    if (s.perkPts) extra.push(`<span class="ok">ของจากร้าน +${s.perkPts}</span>`);
    if (s.tip) extra.push(`<span class="ok">ทิปเขียงไม้ +${s.tip}</span>`);
    if (extra.length) html += `<div class="r-extra">${extra.join("")}</div>`;
    $("#r-break").innerHTML = html;
    show("#btn-retry", s.stars <= 2);
    // loop r2: below the level's 2★ the retry reads as "try this tray again" (same single-order retry)
    $("#btn-retry span").innerHTML = s.stars < 2 ? "ลองถาดนี้อีกครั้ง<small>Retry this order</small>" : "ลองใหม่ให้ดีขึ้น<small>Try again for more stars</small>";
    // polish-1202: no toast over the result card — a finished decree is announced on the level-end card (#de-daily) and the map board dot
    if (G.questDone && G.questDone.length) { G.questKeep = [...(G.questKeep || []), ...G.questDone]; G.questDone = null; }
    const last = G.day.i + 1 >= G.day.orders.length;
    $("#btn-next").innerHTML = last ? "สรุปวัน<small>Day summary</small>" : "ถาดต่อไป<small>Next order</small>";
    layoutResult(); requestAnimationFrame(layoutResult);
    snapShare();
    G.resPop = 0;
    setTimeout(() => { if (G.scene === "result") quackDuck(G.cust, s.tier === "happy"); }, 300);
  },
  update(dt) {
    G.resPop = Math.min(1, G.resPop + dt * 2.2);
    updateDuck(G.cust, dt);
    const L = G.L;
    if (G.score.tier !== "happy") return; // loop r1: celebration VFX only for the happy tier
    if (Math.random() < dt * 2) { const a = Math.random() * TAU; fx(Math.random() < 0.5 ? "sparkle" : "twinkle", 195 + Math.cos(a) * L.resR * 1.3, L.resY + Math.sin(a) * L.resR * 1.1, { sp: 10 }); }
    if (Math.random() < dt * 0.9) emit("heart", 195 + (Math.random() < 0.5 ? -1 : 1) * (L.resR + 30), L.resY + (Math.random() - 0.3) * 60, { vy: -30, max: 1.8, size: 1.1 });
  },
  draw(c) {
    const L = G.L;
    const e = extents();
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(G.blur, 0, 0, cv.width, cv.height); c.restore();
    c.fillStyle = "rgba(250,228,200,.28)"; c.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0);
    const pop = easeOutBack(G.resPop);
    const glow = c.createRadialGradient(195, L.resY, 10, 195, L.resY, L.resR * 2.2);
    glow.addColorStop(0, "rgba(250,238,198,.7)"); glow.addColorStop(1, "rgba(250,238,198,0)");
    c.fillStyle = glow; circ(c, 195, L.resY, L.resR * 2.2); c.fill();
    // v4: painted floral plate; the pizza is scaled to sit inside the rim (rim + flowers stay visible)
    const pk = 0.9, pd = Math.max(1, G.pizza.dough), pr = L.resR * pk * pd * 1.25;
    if (G.score.tier === "happy") drawRays(c, 195, L.resY, pr * 1.04, pr * 1.04 + 56 * pop, G.t, 16, "rgba(244,209,118,.55)");
    c.save(); c.translate(195, L.resY); c.scale(pop, pop); c.translate(-195, -L.resY);
    drawPlate(c, 195, L.resY + 4, pr, 1, true, plateKey());
    pizzaRender(); // re-paint after a resize (the pizza canvas is re-allocated on resize)
    drawSliced(c, 195, L.resY, (L.resR * pk) / L.R, 1);
    c.restore();
  },
};

// ── v5: Day map ───────────────────────────────────────────
const faceCache = {};
function faceURL(id) { // head crop of a customer as a small data URL (map / intro / day end)
  if (faceCache[id]) return faceCache[id];
  const def = custDef(id), im = def && IMG[def.sprite + "-happy"]; if (!im) return "";
  const c = makeCanvas(96, 96), g = c.getContext("2d"), [cx, cy, sz] = def.face;
  g.imageSmoothingQuality = "high"; g.drawImage(im, cx - sz / 2, cy - sz / 2, sz, sz, 0, 0, 96, 96);
  return (faceCache[id] = c.toDataURL());
}
const dayStarsTotal = (d) => d.stars.map((v) => v * d.orders); // day-total thresholds for 1/2/3 stars
const LOCK_SVG = '<svg viewBox="0 0 24 24" width="22" height="22"><rect x="5" y="10" width="14" height="10" rx="3" fill="#E9D9BF" stroke="#6B3E2A" stroke-width="2"/><path d="M8 10V8a4 4 0 0 1 8 0v2" fill="none" stroke="#6B3E2A" stroke-width="2"/></svg>';
// ── v5c: Cookbook level select (D4, banner B) ─────────────────
// One page = 5 levels on the Codex scene; 3 colour tiers per level zone (js/cookbook.js), drawn UI kit (Codex),
// recipe banner (red ribbon + parchment strip + gold seal), tile bar (icon set C). No emoji / glyph icons.
const UI = (k) => imgURL("ui/" + k);
const OL = "-1px -1px 0 #4a2212,1px -1px 0 #4a2212,-1px 1px 0 #4a2212,1px 1px 0 #4a2212,0 -1.2px 0 #4a2212,0 1.2px 0 #4a2212,-1.2px 0 0 #4a2212,1.2px 0 0 #4a2212,0 1.5px 2px rgba(60,25,10,.55)";
const curLevel = () => Math.min(unlockedDay(), DAY_COUNT);
function levelState(n) { return save.days[n] >= 1 ? "done" : n === curLevel() && !(save.days[n] >= 1) ? "cur" : "todo"; }
function pageStates(page, override) { return [1, 2, 3, 4, 5].map((k) => { const n = (page - 1) * 5 + k; return override && override[n] ? override[n] : levelState(n); }); }
function ingIcon(spec) {
  const [kind, k] = spec.split(":");
  if (kind === "ui") return UI(k);
  if (kind === "top") return G.toppingIcons[k];
  if (kind === "req") return "data:image/svg+xml;utf8," + encodeURIComponent(reqIcon(k === "slices" ? { type: k, n: 6 } : { type: k }).replace('class="ri"', 'xmlns="http://www.w3.org/2000/svg" width="64" height="64"'));
  return "";
}
function cbLayout() {
  const H = G.H, sb = G.sb, st = G.st;
  const pageTop = st + 60;
  // polish-1202: on short logical screens (tablets) the book AND the whole bottom area (ribbon, ingredient strip, seal, tiles, footer)
  // shrink together by kb, so the strip/tiles match the book width instead of staying phone-scale (753 = book 561 − overlap 46 + bottom 238)
  const kb = Math.min(1, (H - sb - pageTop) / 753);
  if (kb < 1) { const ph = 561 * kb, pw = 374 * kb, bannerTop = pageTop + ph - 46 * kb;
    return { tilesTop: bannerTop + 128, bannerTop, pageTop, pw, ph, kb, left: Math.round((390 - pw) / 2) }; }
  const tilesTop = H - sb - 22 - 88, bannerTop = tilesTop - 128;
  let ph = Math.min(561, bannerTop + 46 - pageTop), pw = ph * 2 / 3;
  if (pw > 374) { pw = 374; ph = 561; }
  return { tilesTop, bannerTop, pageTop, pw, ph, kb: 1, left: Math.round((390 - pw) / 2) };
}
function renderCookbook(anim) {
  const page = G.cbPage, P = PAGES[page - 1], Lt = cbLayout(), k = Lt.pw / 374, el = $("#cookbook");
  const firstN = (page - 1) * 5 + 1, cur = curLevel();
  const coinHTML = `<div class="cb-coin${save.coins > 0 ? "" : " zero"}" style="top:${G.st}px"><img src="${UI("ui-coin")}" alt=""><b id="cb-coins">${save.coins}</b></div>`;
  let h = `<button class="cb-rb" id="cb-back" style="left:12px;top:${G.st + 4}px" aria-label="back"><img src="${UI("ui-back")}" alt=""></button>
    <button class="cb-rb" id="cb-tasks" style="right:64px;top:${G.st + 4}px" aria-label="royal decrees"><img src="${UI("ui-tasks")}" alt="">${questBadge()}</button>
    <button class="cb-rb" id="cb-cog" style="right:12px;top:${G.st + 4}px" aria-label="settings"><img src="${UI("ui-cog")}" alt=""></button>${coinHTML}`;
  h += `<div class="cb-page" style="left:${Lt.left}px;top:${Lt.pageTop}px;width:${Lt.pw}px;height:${Lt.ph}px"><canvas id="cb-cv"></canvas></div>`;
  h += `<button class="cb-head lab" id="cb-head" style="top:${Lt.pageTop + 6 * k}px;width:${Math.round(300 * k)}px;height:${Math.round(70 * k)}px;padding:${(6 * k).toFixed(1)}px ${(16 * k).toFixed(1)}px">
    <b class="ink" style="font-size:${(17 * k).toFixed(1)}px">ตำราพิซซ่าของราชาเป็ด</b>
    <span class="ink" style="font-size:${Math.max(Math.min(13, 12 / Math.min(1, G.s)), 12 * k).toFixed(1)}px">${k < 0.95 ? "เล่ม 1 · " : "เล่ม 1 · หมู่บ้านเป็ด · "}<img src="${UI("ui-star")}" alt=""> ${levelStars()}/60${k < 0.8 ? "" : " · ดูชั้นตำรา"}</span></button>`;
  for (let i = 0; i < 5; i++) {
    const n = firstN + i, L = LV(n), z = ZONES[i], x = Lt.left + (z.node[0] / 1024) * Lt.pw, y = Lt.pageTop + (z.node[1] / 1536) * Lt.ph;
    const stt = levelState(n), stars = save.days[n] || 0;
    let nh = `<button class="node ${stt}" data-n="${n}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--k:${Math.max(0.92 * k, 45 / (46 * G.s)).toFixed(3)}"><span class="nn">${n}</span>`;
    if (stt === "done") [[-30, -12], [-6, -38], [18, -12]].forEach(([dx, dy], j) => { nh += `<img class="st" src="${UI(j < stars ? "ui-star" : "ui-star0")}" style="left:${23 + dx - 8}px;top:${23 + dy - 8}px" alt="">`; });
    if (stt === "todo") nh += `<img class="lk" src="${UI("ui-lock")}" alt="">`;
    if (stt === "cur") nh += `<span class="ring" aria-hidden="true"></span>`;
    if (stt === "cur") nh += `<img class="spk s1" src="${UI("sparkle")}" alt=""><img class="spk s2" src="${UI("twinkle")}" alt=""><img class="spk s3" src="${UI("sparkle")}" alt="">`;
    if (L.royal) nh += `<img class="royal-seal" src="${UI("seal-gold")}" alt="">`;
    nh += `<span class="nm lab ink">${L.th}</span></button>`;
    h += nh;
  }
  // fix1201: "you are here" marker (Chef Pang's head + paper label + bobbing ink pointer), placed beside the node after layout
  const curN = levelState(cur) === "cur" ? cur : 0, curPage = curN ? LV(curN).page : 0;
  // polish-1202 (C): no «เล่นอยู่ตรงนี้» tag — the player's own chef (current look, small, whole body) stands beside the current node
  if (curN && curPage === page) h += `<div class="here" id="cb-here" aria-hidden="true"><img class="hb" src="${chefBodyURL()}" alt=""></div>`;
  h += `<div class="cb-bot" style="left:0;top:0;width:390px;height:${G.H}px;transform-origin:195px ${Lt.bannerTop}px;transform:scale(${Lt.kb.toFixed(4)})">`;
  // page-corner tabs (fix1201: a dot + hint on the tab that leads to the page with the current level)
  const tabY = Lt.bannerTop - 26, toCur = curPage && curPage !== page ? (curPage > page ? "r" : "l") : "";
  h += `<button class="cb-tab l${page === 1 ? " off" : ""}${toCur === "l" ? " has-cur" : ""}" id="cb-prev" style="top:${tabY}px" aria-label="previous page"><img src="${UI("ui-tabL")}" alt="">${toCur === "l" ? `<i class="tab-dot"></i>` : ""}</button>
    <button class="cb-tab r${page === 4 ? " off" : ""}${toCur === "r" ? " has-cur" : ""}" id="cb-next" style="top:${tabY}px" aria-label="next page"><img src="${UI("ui-tabR")}" alt="">${toCur === "r" ? `<i class="tab-dot"></i>` : ""}</button>`;
  if (toCur) h += `<span class="tab-hint lab ${toCur}" style="top:${tabY - 8}px"><b class="ink">${toCur === "r" ? "ด่านที่เล่นอยู่ →" : "← ด่านที่เล่นอยู่"}</b></span>`;
  // recipe banner B
  const B = Lt.bannerTop, rec = RECIPES[P.recipe], unlockedRec = save.days[page * 5] >= 1;
  h += `<div class="bn-strip" style="top:${B + 56}px"></div>
    <div class="bn-ribbon" style="top:${B}px"><b class="ink">พิซซ่า${rec.th}</b></div>`;
  const x0 = 46, step = 226 / 4, y = B + 88;
  let path = "";
  for (let i = 0; i < 4; i++) { const xa = x0 + i * step + 19, xb = x0 + (i + 1) * step - 19; path += `M${xa} ${y} Q ${(xa + xb) / 2} ${y + (i % 2 ? 5 : -5)} ${xb} ${y}`; }
  h += `<svg class="bn-path" width="390" height="${G.H}" viewBox="0 0 390 ${G.H}"><path d="${path}" fill="none" stroke="#8a5a3a" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"/></svg>`;
  P.ing.forEach(([spec, name], i) => {
    const n = firstN + i, stt = levelState(n), x = x0 + i * step;
    h += `<img class="ing ${stt}" src="${ingIcon(spec)}" style="left:${x - 17}px;top:${y - 17}px" alt=""><span class="ing-l ${stt}" style="left:${x}px;top:${y + 15}px;text-shadow:${OL}">${name}</span>`;
  });
  h += `<div class="bn-seal${unlockedRec ? " got" : ""}" style="top:${B + 46}px"><b class="ink">${unlockedRec ? "ได้สูตร" : `ด่าน ${page * 5}`}</b><span>${unlockedRec ? "แล้ว!" : "ปลดล็อก"}</span></div>`;
  // tile bar (icon set C)
  const tile = (id, img, th, en, hot) => `<button class="tile${hot ? " hot" : ""}" id="${id}"><img src="${UI(img)}" alt=""><b>${th}</b><small>${en}</small>${id === "t-daily" ? questBadge() : ""}</button>`;
  h += `<div class="tiles" style="top:${Lt.tilesTop}px">${tile("t-daily", "tile-daily", "ราชโองการ", "", true)}${tile("t-tools", "tile-tools", "เครื่องมือ", "Tools shop")}${tile("t-ducks", "tile-ducks", "สมุดลูกค้า", "Customers")}${tile("t-set", "tile-settings", "ตั้งค่า", "Settings")}</div>`;
  h += `<div class="cb-foot" style="top:${Lt.tilesTop + 92}px">${curN ? `ด่านที่เล่นอยู่: ด่าน ${curN} · ${LV(curN).th}` : "ผ่านครบทุกด่านแล้ว"} · หน้า ${page}/4</div></div>`;
  el.innerHTML = h;
  // page art
  const cvEl = $("#cb-cv"), dpr = Math.min(G.dpr, 2.5);
  cvEl.width = Math.round(Lt.pw * dpr); cvEl.height = Math.round(Lt.ph * dpr);
  const g = cvEl.getContext("2d"); g.imageSmoothingQuality = "high";
  const now = composite(pageStates(page));
  if (anim && LV(anim.n).page === page) cbAnimate(g, cvEl, anim, now, Lt);
  else g.drawImage(now, 0, 0, cvEl.width, cvEl.height);
  placeLabels(); placeHere();
  // wiring
  el.querySelectorAll(".node").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const n = +b.dataset.n; audio.tap(); buzz(6); tapRipple(e);
    if (n > unlockedDay()) { toast("ผ่านด่านก่อนหน้าก่อนนะ", "Clear the level before first", "warn"); animIn(b, "shake"); return; }
    openIntro(n); }));
  const W = (id, fn) => wireBtn(id, fn);
  W("#cb-back", () => goto("title")); W("#cb-cog", () => openSettings()); W("#cb-tasks", () => openQuests()); W("#t-daily", () => openQuests());
  W("#t-tools", () => { G.shopBack = "cookbook"; goto("shop"); }); W("#t-set", () => openSettings()); W("#t-ducks", () => { G.albumBack = "cookbook"; goto("album"); });
  W("#cb-head", () => openShelf());
  W("#cb-prev", () => { if (G.cbPage > 1) { G.cbPage--; audio.whoosh(); renderCookbook(); } });
  W("#cb-next", () => { if (G.cbPage < 4) { G.cbPage++; audio.whoosh(); renderCookbook(); } });
}
// fix1201: put the "you are here" marker beside the current node on the side with the most room: try right / left at a
// few heights and keep the first spot that stays inside the page and touches no other node, star, lock, name, tab or head.
// polish-1202: a level name sits under its node — unless that lands on the next ring / name (short phones), then it moves beside the node
function placeLabels() {
  const nodes = [...document.querySelectorAll("#cookbook .node")], page = $(".cb-page"); if (!nodes.length || !page) return;
  const R = (e) => e.getBoundingClientRect(), pr = R(page);
  const rect = (e) => { const b = R(e); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
  const ring = (n) => { const b = R(n.querySelector(".nn") || n); const cx = b.left + b.width / 2, cy = b.top + b.height / 2, r = Math.max(b.width, b.height) / 2 + 5; return { l: cx - r, t: cy - r, r: cx + r, b: cy + r }; };
  const pad = (q, m) => ({ l: q.l - m, t: q.t - m, r: q.r + m, b: q.b + m });
  // polish-1202: clearance — every node's ring, stars, padlock and seal are obstacles (with a margin), not just the ring
  const rings = nodes.map((n) => [pad(ring(n), 3), ...[...n.querySelectorAll(".st,.lk,.royal-seal")].map((e) => pad(rect(e), 3))]);
  const ov = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const placed = [];
  nodes.forEach((n, i) => {
    const nm = n.querySelector(".nm"); if (!nm) return;
    let best = null;
    for (const cls of ["", "sr", "sl", "br", "bl"]) {
      nm.classList.remove("sr", "sl", "br", "bl"); if (cls) nm.classList.add(cls);
      const b = pad(rect(nm), 4); let cost = 0;
      rings.forEach((rg, j) => rg.forEach((q, m) => { if (j !== i || m > 0) cost += ov(b, q); })); placed.forEach((q) => { cost += ov(b, q); });
      cost += (Math.max(0, pr.left + 22 - b.l) + Math.max(0, b.r - (pr.right - 10)) + Math.max(0, b.b - (pr.bottom - 6))) * 60;
      if (!best || cost < best.cost) best = { cost, cls }; if (cost === 0) break;
    }
    nm.classList.remove("sr", "sl", "br", "bl"); if (best.cls) nm.classList.add(best.cls);
    placed.push(rect(nm));
  });
}
function placeHere() {
  const m = $("#cb-here"); if (!m) return;
  const node = $("#cookbook .node.cur"); if (!node) { m.remove(); return; }
  const el = $("#cookbook"), base = el.getBoundingClientRect(), sc = G.s || 1;
  const R = (e) => { const b = e.getBoundingClientRect(); return { x: (b.left - base.left) / sc, y: (b.top - base.top) / sc, w: b.width / sc, h: b.height / sc }; };
  const page = R($(".cb-page")), nr = R(node);
  const obs = [];
  el.querySelectorAll(".node").forEach((n) => { if (n !== node) obs.push(R(n)); n.querySelectorAll(".st,.lk,.royal-seal,.nm").forEach((c) => obs.push(R(c))); });
  el.querySelectorAll("#cb-head,.cb-tab,.tab-hint,.bn-ribbon,.tiles,.bn-strip,.cb-foot").forEach((c) => obs.push(R(c)));
  const hit = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  m.classList.remove("left"); const mw = Math.max(m.offsetWidth, 32), mh = Math.max(m.offsetHeight, 66); // the sprite may still be decoding — never measure it as 0
  const cy = nr.y + nr.h / 2, inset = 8, padL = 20; // the red bookmark ribbon covers the page's left edge
  let best = null;
  fit: for (const dx of [0, 10, 22]) for (const dy of [0, 12, -12, 24, -24, 36, -36, 48, -48, 60, -60, 72, -72]) for (const side of ["right", "left"]) {
    const x = side === "right" ? nr.x + nr.w + 6 + dx : nr.x - 6 - mw - dx, y = cy - mh / 2 + dy, box = { x, y, w: mw, h: mh };
    const out = Math.max(0, page.x + padL - x) + Math.max(0, x + mw - (page.x + page.w - inset)) + Math.max(0, page.y + inset - y) + Math.max(0, y + mh - (page.y + page.h - inset));
    const cost = obs.reduce((a, o) => a + hit(box, o), 0) + out * 40;
    if (!best || cost < best.cost) best = { cost, x, y, side };
    if (cost === 0) break fit;
  }
  m.style.left = best.x.toFixed(1) + "px"; m.style.top = best.y.toFixed(1) + "px";
  m.classList.toggle("left", best.side === "left");
  G.hereFit = { side: best.side, cost: Math.round(best.cost) };
}
// first clear: the zone fills from the old tier to the new one in a widening circle from its node (~0.8 s)
function cbAnimate(g, cvEl, anim, now, Lt) {
  const before = composite(pageStates(LV(anim.n).page, { [anim.n]: "cur", [anim.n + 1]: "todo" }));
  const i = (anim.n - 1) % 5, z = ZONES[i], cx = (z.node[0] / 1024) * cvEl.width, cy = (z.node[1] / 1536) * cvEl.height;
  const t0 = performance.now(), dur = reduced() ? 400 : 850, R = Math.hypot(cvEl.width, cvEl.height) * 0.75;
  g.drawImage(before, 0, 0, cvEl.width, cvEl.height);
  setTimeout(() => { audio.arp(); }, 250);
  const spk = $("#cookbook").querySelector(`.node[data-n="${anim.n}"]`);
  if (spk && !reduced()) spk.classList.add("filled");
  const step = (t) => {
    const k = clamp((t - t0 - 250) / dur), e = 1 - Math.pow(1 - k, 3);
    g.drawImage(before, 0, 0, cvEl.width, cvEl.height);
    if (reduced()) { g.globalAlpha = e; g.drawImage(now, 0, 0, cvEl.width, cvEl.height); g.globalAlpha = 1; }
    else { g.save(); g.beginPath(); g.arc(cx, cy, Math.max(1, R * e), 0, TAU); g.clip(); g.drawImage(now, 0, 0, cvEl.width, cvEl.height); g.restore(); }
    if (k < 1 && document.body.contains(cvEl)) requestAnimationFrame(step);
    else if (anim.done) anim.done();
  };
  requestAnimationFrame(step);
}
function questBadge() { const Q = quests(); const ready = Q.list.filter((q) => progressOf(Q, q) >= q.target && !Q.claimed[q.id]).length + (allDone(Q) && !Q.chest ? 1 : 0); return ready ? `<i class="q-badge">${ready}</i>` : ""; }
SCENES.cookbook = {
  enter() {
    const img = IMG["book/b01-page"];
    prepareTiers(img, ZONES, ZONE_RECT);
    // fix1201: entering the map always opens the page with the current level (paging inside one visit, or a trip to
    // the tools shop and back, keeps the page the player chose)
    if (!G.cbPage || G.prevScene !== "shop") G.cbPage = LV(curLevel()).page;
    const anim = G.cbAnim; G.cbAnim = null;
    if (anim) G.cbPage = LV(anim.n).page;
    G.cust = null; G.mini = null; G.day = G.day || null;
    if (anim) anim.done = () => { if (anim.then) setTimeout(anim.then, 250); };
    renderCookbook(anim);
    if (!anim) { const then = G.cbThen; G.cbThen = null; if (then) setTimeout(then, 350); }
  },
  update() {},
  draw() {},
};
function veil(c, a) { const e = extents(); c.fillStyle = `rgba(250,232,205,${a})`; c.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0); }
const TIER_TH = { easy: "ง่าย", medium: "กลาง", hard: "ยาก", royal: "ออเดอร์ราชา" };
function openIntro(n) {
  const d = dayDef(n), tot = dayStarsTotal(d), prev = n > 1 ? dayDef(n - 1) : null;
  $("#in-rib").innerHTML = `ด่าน ${n}<small>${TIER_TH[d.tier]}</small>`;
  $("#in-title").innerHTML = `${d.th}<small>${d.en}</small>`;
  $("#in-story").innerHTML = `<b>${save.names.chef}:</b> “${d.story[0]}”<small>${d.story[1]}</small>`;
  $("#in-goal").innerHTML = `เป้าหมาย: เสิร์ฟ ${d.orders} ถาด<small>Goal: serve ${d.orders} pizzas${d.time ? ` · bonus coins under ${Math.round(d.time * (1 + getPerk("patience")))}s (optional)` : ""}</small>`;
  // review (dr eggbot): the star goal before each level = average score per pizza for 1/2/3 stars (same thresholds as the result)
  $("#in-stars").innerHTML = `<em class="in-sg">ดาวของด่านนี้ · คะแนนเฉลี่ยต่อถาด<small>Stars · average score per pizza</small></em>` + d.stars.map((v, i) => `<span>${miniStars(i + 1)}<b>${v}+</b></span>`).join("");
  const nw = [];
  if (d.intro) nw.push(`<span><img class="dc-face" src="${faceURL(d.intro)}" alt="">ลูกค้าใหม่ ${CUSTOMERS[d.intro].th}</span>`);
  const newTops = prev ? d.tops.filter((t) => !prev.tops.includes(t)) : [];
  if (newTops.length) nw.push(`<span>${newTops.map((t) => `<img src="${G.toppingIcons[t]}" alt="">`).join("")}ของใหม่ ${newTops.map((t) => TOPPINGS[t].th).join(" ")}</span>`);
  const newReqs = prev ? d.reqs.filter((t) => !prev.reqs.includes(t)) : d.reqs;
  newReqs.forEach((t) => { const r = t === "slices" ? { type: t, n: 6 } : t === "nox" ? { type: t, top: "onion" } : { type: t }; nw.push(`<span>${reqIcon(r)}คำขอใหม่ ${t === "nox" ? "ไม่ใส่บางอย่าง" : reqText(r).th}</span>`); });
  if (d.unlocks) nw.push(`<span><img src="${UI("seal-gold")}" alt="">ผ่านแล้วได้สูตร ${RECIPES[d.unlocks].th}</span>`);
  const gv = dayOrders(n, null, guestsOpen()).find((o) => o.guest);
  if (gv) { const gd = GUESTS[gv.cust]; nw.push(`<span><img class="dc-face" src="${imgURL("album/" + gv.cust)}" alt="">ลูกค้าพิเศษ ${gd.th} จะแวะมา</span>`); loadGuests([gv]); }
  if (G.memArm) nw.push(`<span>${STAT_ICON.eye}ภารกิจจำ: ออเดอร์แรกจะให้จำหน้าพิซซ่า</span>`);
  $("#in-new").innerHTML = nw.join("");
  $("#in-new").classList.toggle("hide", !nw.length);
  G.introDay = n;
  show("#intro"); animIn($(".intro-card"));
}
// batch 13: special guests unlock like the other specials (clear their level); an unlocked guest visits later levels (dayOrders)
const guestsOpen = () => SPECIALS.filter((d) => d.guest && save.days[d.level] >= 1);
function guestReady(id) { // one painted pose → the three mood keys; head crop measured from the sprite itself
  const im = IMG["g-" + id + "-neutral"], def = GUESTS[id]; if (!im || !def) return false;
  IMG["g-" + id + "-happy"] = IMG["g-" + id + "-meh"] = im;
  if (!def.face[2]) def.face = [Math.round(im.width / 2), Math.round(im.height * 0.3), Math.round(im.height * 0.5)];
  return true;
}
function loadGuests(orders) {
  const ids = [...new Set(orders.filter((o) => o.guest).map((o) => o.cust))];
  return loadLazy(ids.map((id) => "g-" + id + "-neutral")).then(() => ids.forEach(guestReady)).catch(() => {});
}
function startDay(n) {
  const def = dayDef(n), fest = activeCorner();
  let orders = dayOrders(n, fest ? fest.id : null, guestsOpen());
  if (orders.some((o) => o.guest && !IMG["g-" + o.cust + "-happy"])) { // sprite not here yet: fetch it, then start (falls back to regulars on failure)
    loadGuests(orders).then(() => { if (orders.some((o) => o.guest && !guestReady(o.cust))) orders = dayOrders(n, fest ? fest.id : null); startDayWith(n, def, orders); });
    return;
  }
  startDayWith(n, def, orders);
}
function startDayWith(n, def, orders) {
  G.day = { n, def, orders, i: 0, results: [], diff: withPerks(difficulty(def)) };
  show("#intro", false);
  track("level_start", { level: n, replay: (save.days[n] || 0) > 0 });
  goto("order");
}

// ── v5c: level clear (stamp, stars, coins; retry-safe) ─────────
SCENES.dayend = {
  enter() {
    const D = G.day, d = D.def, tot = dayStarsTotal(d);
    const total = D.results.reduce((a, r) => a + r.total, 0), earned = D.results.reduce((a, r) => a + (r.pay ?? r.coins), 0);
    const relief = d.royal ? getPerk("royalStarRelief") * d.orders : 0;
    const stars = tot.filter((v) => total >= v - relief).length;
    const prev = save.days[D.n] || 0, wasOpen = unlockedDay();
    const bonus = Math.max(0, stars - prev) * 10; // star bonus only for NEW stars (never re-earned by retrying)
    save.days[D.n] = Math.max(prev, stars); save.best[D.n] = Math.max(save.best[D.n] || 0, total); save.coins += bonus;
    const firstClear = prev === 0 && stars >= 1;
    // fix1201 r2: first clear of level 1 tops the level's coins up to at least 100, so a new player can buy one item (shop prices unchanged)
    const gift = firstClear && D.n === 1 ? Math.max(20, 100 - (earned + bonus)) : 0; save.coins += gift;
    const page3 = PAGES.some((P) => [1, 2, 3, 4, 5].every((k) => save.days[(P.page - 1) * 5 + k] === 3));
    G.questDone = questEvent(quests(), "level", { key: d.id, stars, prevStars: prev, firstClear, index: D.n, royal: !!d.royal, page3 });
    persist(); setCoins(bonus + gift > 0);
    G.dayResult = { n: D.n, total, stars, bonus, earned, firstClear, gift };
    track("level_complete", { level: D.n, stars, total, coins: earned + bonus + gift });
    setTimeout(() => { if (["result", "dayend", "cookbook"].includes(G.scene)) checkRewards(); }, 2200);
    if (bonus > 0) track("coins_earned", { n: bonus, src: "level_stars" });
    if (gift > 0) track("coins_earned", { n: gift, src: "level_gift" });
    // fix1201 r2: the level shows ONE name everywhere (map node, footer, intro, day-end): Thai name first + small English
    $("#de-rib").innerHTML = `${stars === 0 ? "จบ" : "ผ่าน"}ด่าน ${D.n}${stars === 0 ? "" : "!"}<small>${d.th}</small>`;
    popStars($("#de-stars"), stars, 400, "dayend");
    $("#de-total").innerHTML = `คะแนนรวม <b>${total}</b><small>1 ดาว ${tot[0]} · 2 ดาว ${tot[1]} · 3 ดาว ${tot[2]}</small>`;
    const lines = [["ไม่เป็นไรนะ ลองอีกครั้งกัน เชฟเชื่อว่าทำได้!", "That's okay, let's try again!"], ["ผ่านแล้ว! ด่านต่อไปเปิดแล้วนะ", "Cleared! The next level is open."],
      ["เก่งมาก! ลองเก็บ 3 ดาวไหม", "Great! Try for 3 stars?"], ["สุดยอดเลยเชฟ! ลูกค้าติดใจทุกคน", "Amazing! Every customer loved it."]];
    $("#de-line").innerHTML = `<b>${save.names.chef}:</b> “${lines[stars][0]}”<small>${lines[stars][1]}</small>`;
    // loop r3: "step to practise" = the lowest average part over this level's trays, only when it is below 0.9
    { const PL = { dough: ["แป้ง", "Dough"], sauce: ["ทาซอส", "Sauce"], cheese: ["โรยชีส", "Cheese"], toppings: ["วางท็อปปิ้ง", "Toppings"], bake: ["อบ", "Bake"], slice: ["หั่น", "Slice"] };
      const rs = D.results.filter((r) => r.parts), avg = {};
      for (const k in PL) { const v = rs.map((r) => r.parts[k]).filter((x) => typeof x === "number"); if (v.length) avg[k] = v.reduce((a, x) => a + x, 0) / v.length; }
      const low = Object.keys(avg).sort((x, y) => avg[x] - avg[y])[0];
      $("#de-tip").innerHTML = low && avg[low] < 0.9 ? `ขั้นที่ควรฝึก: <b>${PL[low][0]}</b><small>Step to practise: ${PL[low][1]}</small>` : "";
      show("#de-tip", !!(low && avg[low] < 0.9)); }
    $("#de-list").innerHTML = D.results.map((r) => `<div class="de-row"><img class="dc-face" src="${faceURL(r.cust)}" alt=""><span>พิซซ่า${RECIPES[r.recipe].th}</span><b>${r.total}</b><span class="dc-stars">${miniStars(r.stars)}</span></div>`).join("");
    $("#de-coins").innerHTML = `<i class="coin"></i>+${earned}${bonus ? ` <span>โบนัสดาวใหม่ +${bonus}</span>` : ""}${gift ? ` <span>ของขวัญด่านแรก +${gift}</span>` : ""}`;
    const opened = unlockedDay() > wasOpen && unlockedDay() <= DAY_COUNT ? unlockedDay() : 0;
    const nd = opened ? dayDef(opened) : null, gotRec = firstClear && d.unlocks;
    $("#de-new").innerHTML = (gotRec ? `<span><img src="${UI("seal-gold")}" alt="">ได้สูตรใหม่ในตำรา: ${RECIPES[d.unlocks].th}</span>` : "") +
      (opened ? `<span>เปิดด่าน ${opened} แล้ว!</span>${nd.intro ? `<img class="dc-face" src="${faceURL(nd.intro)}" alt=""><span>${CUSTOMERS[nd.intro].th}กำลังมา</span>` : ""}` : "");
    $("#de-new").classList.toggle("hide", !opened && !gotRec);
    const canNext = stars >= 1 || (save.days[D.n] || 0) >= 1;
    show("#btn-de-next", canNext);
    $("#btn-de-next").innerHTML = D.n >= DAY_COUNT ? "ดูตำรา<small>Cookbook</small>" : "ด่านต่อไป<small>Next level</small>";
    $("#btn-de-retry").classList.toggle("mint", stars === 0); $("#btn-de-retry").classList.toggle("cream", stars > 0);
    $("#btn-de-retry").innerHTML = stars <= 2 ? "ลองใหม่ให้ดีขึ้น<small>Try for more stars</small>" : "เล่นอีกครั้ง<small>Retry</small>";
    $("#de-daily").innerHTML = (G.questDone = [...(G.questDone || []), ...(G.questKeep || [])], G.questKeep = null, G.questDone && G.questDone.length) ? `<div class="dg done"><span class="dg-txt"><b>ราชโองการสำเร็จ ${G.questDone.length} ข้อ</b><small>ไปรับรางวัลที่กระดานราชโองการ</small></span></div>` : "";
    // royal wax stamp drops onto the card (stamp-star sprites inside the seal)
    const sealEl = $("#de-stamp");
    sealEl.innerHTML = stars ? `<img class="seal" src="${UI("seal-red")}" alt=""><span class="ss">${[0, 1, 2].map((i) => `<img src="${imgURL("fx/stamp-star")}" class="${i < stars ? "" : "off"}" alt="">`).join("")}</span>` : "";
    sealEl.classList.toggle("hide", !stars);
    if (stars) setTimeout(() => { if (G.scene !== "dayend") return; animIn(sealEl, "drop"); setTimeout(() => { audio.stamp(); buzz(20); const p = domXY(sealEl); fx("puff", p.x, p.y + 10, { n: 5, sp: 70, size: 0.9 }); }, reduced() ? 50 : 380); }, 900);
    if (firstClear) G.cbAnim = { n: D.n };
    if (firstClear && d.royal && !save.unlockSeen) G.pendingUnlock = true;
    audio.fanfare(stars >= 1);
    if (stars >= 1) setTimeout(() => { if (G.scene === "dayend") slowConfetti(); }, 1300);
    G.chef = null; G.cust = null; G.mini = null;
    // polish-1202: the player's chef stands on the floor between the card and the buttons (full body, never under a button)
    setTimeout(() => { if (G.scene !== "dayend") return;
      const card = $(".de-card").getBoundingClientRect(), btns = $(".de-btns").getBoundingClientRect(), Y = (cy) => (cy - G.oy) / G.s;
      const top = Y(card.bottom) + 6, feet = Y(btns.top) - 4, h = Math.min(DUCK_H * 1.15, feet - top);
      if (h < DUCK_H * 0.55) return;
      G.chef = makeDuck(HUMAN, 390 - 0.2 * h - 12, feet, h / DUCK_H); G.chef.idleBob = true; }, 60);
  },
  update(dt) { if (G.chef) updateDuck(G.chef, dt); if (Math.random() < dt * 1.5) fx("sparkle", Math.random() * 390, G.st + 40 + Math.random() * 200, { sp: 10 }); },
  draw(c) { shopDynamic(c); veil(c, 0.3); if (G.chef) drawDuckS(c, G.chef); },
};

// ── v5c: Chef's tools shop — perk equip system (coins only) + v5 cosmetics + tip jar (UI only) ──
let shopTab = "hat";
const classicHatURL = () => {
  if (faceCache.hat) return faceCache.hat;
  const c = makeCanvas(130, 95), g = c.getContext("2d"); g.drawImage(IMG.chef, 90, 0, 260, 190, 0, 0, 130, 95);
  return (faceCache.hat = c.toDataURL());
};
const itemImg = (it) => (it.img ? imgURL(it.img) : it.kind === "hat" ? classicHatURL() : "");
const equippedId = (kind) => (kind === "decor" ? save.decorEq : save[kind]);
// polish-1202 (batch 9): placed cosmetic decor (lemon tree …) — the plain-shop slot never says «ร้านโล่ง» while something stands in the shop
const placedDecor = () => SHOP.filter((it) => it.cosmetic && owns(it.id) && !save.decorOff[it.id]);
function slotHTML(kind) {
  const pd = kind === "decor" && save.decorEq === "decor-none" ? placedDecor() : [];
  if (pd.length) return `<div class="slot"><img src="${itemImg(pd[0])}" alt=""><span><b>${pd[0].th}</b><span class="sl"><em>${pd.length > 1 ? `วางอยู่ ${pd.length} ชิ้น` : "วางในร้านอยู่"}</em></span></span></div>`;
  const it = shopItem(equippedId(kind)) || shopItem(kind === "decor" ? "decor-none" : kind + "-classic"), t = tierOf(save, it.id);
  const line = PERKS[it.id] ? `${STAT_ICON[PERKS[it.id].ico]}<em>${perkLine(it.id, t).replace(/^[^+−\d]*/, "")}</em>` : `<em>${it.price ? "ของแต่งสวย" : "ของเริ่มต้น"}</em>`;
  return `<div class="slot">${it.img || kind === "hat" ? `<img src="${itemImg(it)}" alt="">` : `<span class="slot-empty"><img src="${imgURL("ui/ico-empty")}" alt=""></span>`}<span><b>${it.th}</b><span class="sl">${line}</span></span></div>`;
}
// loop r1: one atmosphere line per cosmetic card ("ไม่มีพลัง" is said once in the tab header instead of on every row)
const SHOP_MOOD = {
  "hat-classic": "หมวกขาวใบแรกของเชฟ", "hat-polka": "ลายจุดชมพู สดใสทั้งครัว",
  "plate-classic": "จานขาวเรียบ เข้ากับทุกสูตร",
  "decor-none": "ร้านโล่ง เห็นวิวบึงเต็มตา", "decor-lemon": "ต้นมะนาวเขียวสด หอมทั้งร้าน",
  "decor-painting": "ภาพบึงบัวยามเย็น แขวนกลางร้าน", "decor-stool": "เบาะเป็ดนุ่ม ๆ ให้ลูกค้านั่งรอ",
  "decor-bunting": "ธงสีสดแขวนใต้กันสาด", "decor-lotus": "บัวบานพร้อมเป็ดยางตัวน้อย", "decor-cat": "แมวกวักเหรียญมาให้", "decor-board": "ป้ายชอล์กวาดมือหน้าร้าน",
};
const SHOP_HEAD = {
  hat: ["หมวก", "หมวกมีไอคอนช่วยทักษะนิดหน่อย · ใบอื่นไว้แต่งสวย"],
  plate: ["จาน", "จานพลังช่วยเรื่องลูกค้า · จานเรียบเป็นของเริ่มต้น"],
  decor: ["ของแต่งร้าน", "วางของแต่งในร้านให้สวย · ชิ้นที่มีโบนัสช่วยเล่นนิดหน่อย ซื้อด้วยเหรียญในเกมเท่านั้น"],
};
function renderShop() {
  document.querySelectorAll("#shop-tabs .tab").forEach((t) => t.classList.toggle("on", t.dataset.k === shopTab));
  $("#loadout").innerHTML = `<button class="lo-chef" id="lo-chef" aria-label="แต่งตัวเชฟ"><img src="${chefHeadURL()}" alt=""><span>แต่งตัว</span></button>` + ["hat", "plate", "decor"].map(slotHTML).join("");
  $("#lo-chef").addEventListener("click", () => { audio.tap(); G.creatorBack = "shop"; goto("creator"); });
  if (shopTab === "corner") {
    $("#shop-grid").innerHTML = `<div class="corner-head">ดาวทั้งหมด ${totalStars()} ดวง (รวมดาวโบนัสจากราชโองการ) · เก็บดาวเพื่อเปิดมุมใหม่</div>` + cornerCards();
    $("#shop-grid").querySelectorAll(".buy.corner").forEach((b) => b.addEventListener("click", () => cornerAction(b.dataset.c)));
    $("#shop-grid").scrollTop = 0; moreCue();
    return;
  }
  const items = SHOP.filter((it) => it.kind === shopTab && (!it.img || IMG[it.img]));
  const row = (it) => {
    const P = PERKS[it.id], t = tierOf(save, it.id), own = P ? t > 0 : owns(it.id);
    const plain = it.id === "decor-none", anyPlaced = plain && placedDecor().length > 0;
    const on = it.cosmetic ? own && !save.decorOff[it.id] : equippedId(it.kind) === it.id && !anyPlaced;
    const pips = P ? `<span class="pips">${[1, 2, 3].map((k) => `<i class="${k <= t ? "on" : ""}"></i>`).join("")}</span>` : "";
    let eff;
    if (P) eff = `${STAT_ICON[P.ico]}<span>${perkLine(it.id, Math.max(1, t))}${t > 0 && t < 3 ? ` <b class="nx">→ ขั้น ${t + 1}: ${perkLine(it.id, t + 1).match(/[+−]?[\d.]+\s?(%|วิ|°|เหรียญ|คะแนน)?/g)?.[0] || ""}</b>` : ""}</span>`;
    else if (DECOR_PERKS[it.id]) eff = `${STAT_ICON[DECOR_PERKS[it.id].ico]}<span class="dp">โบนัสเมื่อวางในร้าน: ${decorLine(it.id)}</span>`;
    else eff = `<span class="mood">${SHOP_MOOD[it.id] || (it.price ? "ของแต่งสวย" : "ของเริ่มต้น")}</span>`;
    let btn;
    if (P && !own) btn = `<button class="buy buyp${save.coins < P.cost[0] ? " poor" : ""}" data-id="${it.id}" data-a="buy">ซื้อ<small><i class="coin"></i>${P.cost[0]}</small></button>`;
    else if (!P && !own) btn = `<button class="buy buyp${save.coins < it.price ? " poor" : ""}" data-id="${it.id}" data-a="buy">ซื้อ<small><i class="coin"></i>${it.price}</small></button>`;
    else if (anyPlaced) btn = `<button class="buy use" data-id="${it.id}" data-a="clear">เก็บของแต่ง</button>`;
    else if (it.cosmetic) btn = `<button class="buy ${on ? "on" : "use"}" data-id="${it.id}" data-a="toggle">${on ? "วางอยู่" : "วางในร้าน"}</button>`;
    else if (!on) btn = `<button class="buy use" data-id="${it.id}" data-a="wear">ใส่</button>`;
    else if (P && t < 3) btn = `<button class="buy up${save.coins < P.cost[t] ? " poor" : ""}" data-id="${it.id}" data-a="up">อัปขั้น ${t + 1}<small><i class="coin"></i>${P.cost[t]}</small></button>`;
    else btn = `<button class="buy on" data-id="${it.id}" data-a="none">${P ? "ขั้นสูงสุด" : plain ? "เลือกอยู่" : "ใส่อยู่"}</button>`;
    const img = it.img || it.kind === "hat" ? `<img src="${itemImg(it)}" alt="">` : `<span class="slot-empty big"><img src="${imgURL("ui/ico-empty")}" alt=""></span>`;
    return `<div class="prow${on ? " on" : ""}">${img}<div class="pt"><b>${it.th} ${pips}</b><span class="eff">${eff}</span></div>${btn}</div>`;
  };
  const hd = SHOP_HEAD[shopTab];
  // fix1201 shop: coin shop = play coins only; two sections — looks only (no perk) first, then chef's tools (perks)
  const placed = items.filter((it) => DECOR_PERKS[it.id]), looks = items.filter((it) => !PERKS[it.id] && !DECOR_PERKS[it.id]), tools = items.filter((it) => PERKS[it.id]);
  const sec = (th) => `<div class="shop-sec"><b>${th}</b></div>`;
  $("#shop-grid").innerHTML = (hd ? `<div class="shop-sub">${hd[1]}</div>` : "") +
    (looks.length ? sec(shopTab === "decor" ? "ร้านโล่ง · ไม่วางของแต่ง" : "ของแต่ง · สวยอย่างเดียว") + looks.map(row).join("") : "") +
    (placed.length ? sec("ของแต่งวางในร้าน · โบนัสเล็กน้อย", `Placed decor · small bonus, shared with chef looks · now +${Math.round(bonusTotal(save) * 100)}% (max +${Math.round(BONUS_CAP * 100)}%)`) + placed.map(row).join("") : "") +
    (tools.length ? sec("เครื่องมือเชฟ · ช่วยเล่น", "Chef's tools · small help") + tools.map(row).join("") : "") +
    `<div class="shop-note">${shopTab === "decor" ? "วางได้หลายชิ้น · โบนัสรวมสูงสุด +15% · ไม่มีของก็ได้ 3 ดาว" : "ใส่ได้หมวดละ 1 ชิ้น · อัปเกรด 3 ขั้น · ไม่มีของก็ผ่านทุกด่าน"}</div>`;
  $("#shop-grid").querySelectorAll(".buy").forEach((b) => b.addEventListener("click", (e) => { tapRipple(e); shopAction(b.dataset.id, b.dataset.a); }));
  $("#shop-grid").scrollTop = 0; moreCue();
}
// fix1201 shop: "more below" cue — soft fade + small label while the list still has rows below the fold
function moreCue() {
  const g = $("#shop-grid"), more = g.scrollHeight - g.clientHeight - g.scrollTop > 8;
  g.classList.toggle("more", more); show("#shop-more", false); // polish-1202 (batch 5): a soft fade says "more below"; no pill over the last row
}
// fix1201 shop: «สนับสนุนเชฟปัง» — books 2–5 + tip jar (same demo handlers + store.js prices), opened from the shop header
function openSupport() {
  $("#sup-book-price").textContent = getStorePrice("full_unlock");
  if (!$("#sup-tips").dataset.on) { $("#sup-tips").innerHTML = tipJarHTML(); wireTips($("#sup-tips")); $("#sup-tips").dataset.on = 1; }
  show("#support"); $(".sup-panel").scrollTop = 0; animIn($(".sup-panel")); audio.tap();
}
function shopAction(id, act) {
  const it = shopItem(id); if (!it || act === "none") return;
  const P = PERKS[id];
  audio.tap(); buzz(6);
  if (act === "buy" || act === "up") { // polish-1203: ask before any coins leave the purse
    const t = tierOf(save, id), cost = act === "buy" ? (P ? P.cost[0] : it.price) : P.cost[t];
    if (save.coins < cost) { askShort({ th: act === "up" ? `${it.th} ขั้น ${t + 1}` : it.th, en: act === "up" ? `${it.en}, tier ${t + 1}` : it.en, price: cost, img: itemImg(it) }); return; }
    askBuy({ th: act === "up" ? `${it.th} ขั้น ${t + 1}` : it.th, en: act === "up" ? `${it.en}, tier ${t + 1}` : it.en, price: cost, img: itemImg(it) }, () => shopApply(id, act));
    return;
  }
  shopApply(id, act);
}
function shopApply(id, act) {
  const it = shopItem(id); if (!it) return;
  const P = PERKS[id];
  const pay = (n) => { if (save.coins < n) { askShort({ th: it.th, en: it.en, price: n, img: itemImg(it) }); return false; } save.coins -= n; track("coins_spent", { item: id, n, act }); return true; };
  const wear = () => { if (it.kind === "decor") save.decorEq = id; else save[it.kind] = id; };
  if (act === "buy") {
    if (!pay(P ? P.cost[0] : it.price)) return;
    save.owned[id] = P ? 1 : true; if (it.cosmetic) delete save.decorOff[id]; else wear();
    audio.fanfare(true); toast("ได้ของใหม่แล้ว!", "Bought!");
    for (let i = 0; i < 8; i++) fx("sparkle", 195 + (Math.random() - 0.5) * 200, G.L.bgDio.toY(700) + (Math.random() - 0.5) * 160, { sp: 30 });
  } else if (act === "up") {
    const t = tierOf(save, id); if (!pay(P.cost[t])) return;
    save.owned[id] = t + 1; audio.fanfare(true); toast(`อัปเป็นขั้น ${t + 1} แล้ว!`, `Upgraded to tier ${t + 1}`);
    for (let i = 0; i < 8; i++) fx("star", 195 + (Math.random() - 0.5) * 200, G.L.bgDio.toY(700) + (Math.random() - 0.5) * 160, { sp: 40 });
  } else if (act === "wear") wear();
  else if (act === "clear") { placedDecor().forEach((d) => (save.decorOff[d.id] = true)); save.decorEq = "decor-none"; }
  else if (act === "toggle") { if (save.decorOff[id]) delete save.decorOff[id]; else save.decorOff[id] = true; }
  if (it.kind === "hat" && G.chef) { G.chef.hop = 0.45; quackDuck(G.chef, true); }
  persist(); setCoins(true); G.bgs = {}; renderShop();
}
// v5c push5: keep "ร้านเครื่องมือเชฟ" on one line on any phone/font — shrink 1px at a time (20 → ≥14px) until it fits
function fitShopTitle() {
  const t = $(".shop-rib .rib-t"); if (!t) return;
  let fs = 20; t.style.fontSize = "";
  while (fs > 14 && t.scrollWidth > t.clientWidth + 0.5) t.style.fontSize = --fs + "px";
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (G.scene === "shop") fitShopTitle(); });
SCENES.shop = {
  enter() {
    const L = G.L;
    // v5c push4: the list needs ≥3 cards even on short screens (iPhone Safari with toolbars ≈ 664px):
    // the panel reserves ≥450px above the Back button and the chef shrinks/lifts so the hat stays in view above it.
    const pBottom = G.H - G.sb - 66, top0 = L.bgDio.toY(905), pTop = Math.round(Math.max(G.st + 150, Math.min(top0, pBottom - 520))); // fix1201 shop: smaller chef preview, more rows
    $(".shop-panel").style.top = pTop + "px";
    // v6: peek the player's layered chef over the ribbon (the duck-in-a-toque was the old player chef).
    // The cropped human sprite has the hat tip at y≈0 and the chin at ≈0.33 of its height; we size so the
    // face sits in the gap between the HUD and the ribbon, with a sliver of shoulder over the board, like the duck did.
    const chin = 0.35;
    const room = Math.max(72, pTop - 4 - (G.st + 66)); // HUD → just above the ribbon
    const peek = Math.min(room - 10, Math.max(100, room * 0.72)); // leave a little air under the coin bar
    const dh = peek / chin;
    const feet = pTop + 2 + dh * (1 - chin); // chin kisses the board, like the old duck peek
    // polish-1202 (batch 1/2): no face-cut peek over the board — the chef is shown whole as a small portrait beside the equipped items
    G.chef = null; void feet;
    G.cust = null;
    renderShop();
    fitShopTitle(); requestAnimationFrame(fitShopTitle);
  },
  update(dt) { if (G.chef) updateDuck(G.chef, dt); },
  draw(c) {
    const r = G.L.bgDio;
    drawFestival(c);
    drawDecor(c, r, "back"); drawDecor(c, r, "front");
  },
  down(p) { const ch = G.chef; if (ch) if (Math.abs(p.x - ch.x) < 60 && p.y < ch.y && p.y > ch.y - duckH(ch)) { quackDuck(ch, true); ch.hop = 0.45; burst("heart", ch.x, ch.y - duckH(ch) * 0.8, 3, 90, { max: 1.1, g: -40 }); } },
};
// ── v5c: Chef creator «แต่งตัวเชฟ» (scene "creator") — cosmetic looks only, play coins only, no perks ──
// Stage = the staged shop plate with the painted chef lifted out (creator/chef-stage.webp); the chef is drawn on top
// with the current look. Bottom sheet: skin row, category tabs (the open tab shows ONLY its category), item tiles.
let lookTab = "hair";
const LOOK_SLOT = Object.fromEntries(LOOK_TABS.map((t) => [t.kind, t.k]));
const COIN_IMG = () => UI("ui-coin");
function crLayout() {
  const H = G.H, sb = G.sb, st = G.st, panelH = Math.round(clamp(H - sb - st - 430, 352, 384)) /* polish-1202: ≥ 352 so two full tile rows always show (tablets: no half row under a fade) */, panelTop = Math.round(H - sb - panelH + 14), skinTop = panelTop - 56;
  const e = extents(), k = Math.max(390 / 1024, (e.x1 - e.x0) / 1024, (panelTop + 24 - e.y0) / 1536); // polish-1202: the stage covers the full width (tablets: no flat band at the side)
  const x = clamp(195 - 500 * k, e.x1 - 1024 * k, e.x0), y = e.y0;
  // the chef: as painted on the rug when there is room; on short screens smaller, feet just above the skin row
  const P = CHEF_ON_PLATE, full = 1000 * P.k * k, feet0 = y + (P.y + 1000 * P.k) * k, top0 = st + 104;
  const feet = Math.min(feet0, skinTop - 4), h = Math.min(full, feet - top0);
  return { panelTop, skinTop, panelH, stage: { x, y, k }, chef: { x: x + (P.x + CHEF_SPR.w * P.k / 2) * k, feet, h, painted: h >= full - 0.5 && feet === feet0 } };
}
const tileKey = (it) => it && it.tile ? "chef/" + it.tile : null;
function lookTiles() { const a = LOOKS.filter((it) => it.kind === LOOK_TABS.find((t) => t.k === lookTab).kind && (!it.tile || IMG[tileKey(it)])); return [...a.filter((it) => REWARDS[it.id]), ...a.filter((it) => !REWARDS[it.id])]; } // v6 s3: reward outfits first
function renderCreator() {
  const el = $("#creator"), Lc = G.crL || (G.crL = crLayout());
  $("#cr-skin").style.top = Lc.skinTop + "px";
  $("#cr-panel").style.top = Lc.panelTop + "px"; $("#cr-panel").style.height = Lc.panelH + "px";
  $("#cr-skin-sw").innerHTML = SKINS.map((k, i) => `<button class="sw${save.look.skin === i ? " on" : ""}" data-i="${i}" style="background:${k.sw}" aria-label="skin ${i + 1}"></button>`).join("");
  $("#cr-tabs").innerHTML = LOOK_TABS.map((t) => `<button class="crt${t.k === lookTab ? " on" : ""}" data-k="${t.k}" aria-label="${t.en}"><span class="crt-i">${IMG["chef/t-ico-" + t.k] ? `<img src="${imgURL("chef/t-ico-" + t.k)}" alt="">` : ""}</span><b>${t.th}</b></button>`).join("");
  const items = lookTiles(), cur = save.look[lookTab];
  $("#cr-grid").innerHTML = items.map((it) => {
    const own = ownsLook(it.id), on = cur === it.id;
    const rp = rewardProg(it.id), cv = on ? save.look.col?.[lookTab] | 0 : 0;
    const art = it.tile ? `<img class="ti" src="${cv && tileColored(it, cv) || imgURL(tileKey(it))}" alt="">` : `<span class="tl"><b>${it.th}</b></span>`;
    const badge = on ? `<i class="ck" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></i>`
      : !own && rp ? `<img class="lk" src="${UI("ui-lock")}" alt=""><span class="pr rwp">${rp.pill}${rp.t === "stars3" ? `<small>${rp.have}/${rp.need}</small>` : ""}</span>`
      : !own ? `<img class="lk" src="${UI("ui-lock")}" alt=""><span class="pr${save.coins < it.price ? " poor" : ""}"><img src="${COIN_IMG()}" alt="">${it.price}</span>` : "";
    const lp = LOOK_PERKS[it.id], perkBadge = lp ? `<span class="pkp">+${Math.round(lp.v * 100)}%</span>` : "";
    return `<button class="crti${on ? " on" : ""}${own ? "" : " locked"}${rp ? " rw" : ""}${lp ? " pk" : ""}" data-id="${it.id}" aria-label="${it.en}${lp ? " · " + lookLine(it.id) : ""}${own ? "" : rp ? " · " + rp.en : " · " + it.price}">${art}${rp ? `<i class="rwb" aria-hidden="true">★</i>` : ""}${perkBadge}${badge}</button>`;
  }).join("");
  const sel = lookItem(cur);
  const vs = sel && sel.layer ? variantsFor(sel, IMG["chef/l-" + sel.layer]) : [], cc = save.look.col?.[lookTab] | 0, base = sel && sel.layer && IMG["chef/l-" + sel.layer] ? analyze(IMG["chef/l-" + sel.layer]).avg.map(Math.round) : [200, 170, 130];
  const lp = sel && LOOK_PERKS[sel.id];
  $("#cr-name").innerHTML = (sel ? `<span class="cn-t"><b>${sel.th}</b>${lp ? `<em class="cn-pk">${lookLine(sel.id)}</em>` : ""}</span>` : "") + (vs.length ? `<span class="cn-c" aria-label="สี · Colour">${[`rgb(${base})`, ...vs.map((v) => v.sw)].map((c, i) => `<button class="cc${cc === i ? " on" : ""}" data-v="${i}" aria-label="สี ${i + 1}"><i style="background:${c}"></i></button>`).join("")}</span>` : "");
  $("#cr-name").querySelectorAll(".cc").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); tapRipple(e); audio.tap(); buzz(5); setLook({ col: { ...save.look.col, [lookTab]: +b.dataset.v } }); }));
  $("#btn-cr-fav").classList.toggle("on", !!save.look.fav);
  { // polish-1202: the grid only fades when it really scrolls (the fade leaves once you reach the bottom); a grid that fits has no fade
    const gr = $("#cr-grid"), fit = () => { const more = gr.scrollHeight > gr.clientHeight + 4 && gr.scrollTop + gr.clientHeight < gr.scrollHeight - 6; gr.classList.toggle("more", more); };
    requestAnimationFrame(fit); if (!gr.dataset.w) { gr.dataset.w = 1; gr.addEventListener("scroll", fit, { passive: true }); } }
  $("#cr-names").innerHTML = `<button class="nmb" data-k="chef"><small>ชื่อเชฟ</small><b>${esc(save.names.chef)}</b><i aria-hidden="true">✎</i></button><button class="nmb" data-k="shop"><small>ชื่อร้าน</small><b>${esc(save.names.shop)}</b><i aria-hidden="true">✎</i></button>`;
  el.querySelectorAll(".nmb").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); tapRipple(e); audio.tap(); openNameCard(false); }));
  el.querySelectorAll(".sw").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); tapRipple(e); audio.tap(); buzz(6); setLook({ skin: +b.dataset.i }); }));
  el.querySelectorAll(".crt").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); tapRipple(e); audio.tap(); lookTab = b.dataset.k; renderCreator(); $("#cr-grid").scrollTop = 0; }));
  el.querySelectorAll(".crti").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); tapRipple(e); lookTap(b.dataset.id, b); }));
}
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// ── v6 names: gentle first-play card + edit from the dress-the-chef screen ──
let nameFirst = false;
function applyNames() {
  const n = save.names;
  const t = $("#t-shopname"); if (t) t.textContent = n.shop;
  document.querySelectorAll(".cn").forEach((e) => { e.textContent = n.chef; });
  if (G.scene === "creator") renderCreator();
}
function openNameCard(first) {
  nameFirst = !!first;
  $("#nm-chef").value = save.names.chef; $("#nm-shop").value = save.names.shop; $("#nm-err").textContent = "";
  $("#nm-rib").firstChild.textContent = first ? "ตั้งชื่อกันไหม?" : "เปลี่ยนชื่อ";
  show("#namecard"); animIn($("#namecard .nm-card"));
  if (first) { save.names.asked = true; persist(); }
}
function closeNameCard() { show("#namecard", false); }
function nameCardOk() {
  const a = checkName("chef", $("#nm-chef").value), b = checkName("shop", $("#nm-shop").value);
  if (!a.ok || !b.ok) { $("#nm-err").textContent = !a.ok ? "ชื่อเชฟ: " + a.err : "ชื่อร้าน: " + b.err; audio.error(); animIn($("#namecard .nm-card"), "shake"); return; }
  save.names.chef = a.name; save.names.shop = b.name; save.names.asked = true; persist(); closeNameCard(); applyNames(); audio.fanfare(false); toast("จำชื่อแล้วนะ", "Saved");
}
function nameCardDefault() { save.names = { chef: NAME_DEF.chef, shop: NAME_DEF.shop, asked: true }; persist(); closeNameCard(); applyNames(); }
const tileCol = {};
function tileColored(it, v) { const img = IMG[tileKey(it)], lay = it.layer && IMG["chef/l-" + it.layer]; if (!img || !lay) return null; const k = tileKey(it) + "~" + v; if (tileCol[k] === undefined) { const c = recolored(it, v, img, k); tileCol[k] = c && c !== img ? c.toDataURL() : null; } return tileCol[k]; }
// reward outfits: announce each one once when its condition is first met (also catches players who already qualify)
function checkRewards() {
  const seen = save.rewardSeen || (save.rewardSeen = {}), fresh = LOOKS.filter((i) => REWARDS[i.id] && !seen[i.id] && rewardProg(i.id).met);
  if (!fresh.length) return; fresh.forEach((i) => { seen[i.id] = 1; }); persist();
  toast("ปลดล็อกชุดรางวัลใหม่! " + fresh.map((i) => i.th).slice(0, 2).join(" · "), "New reward outfit · see Dress the chef");
}
function setLook(o, quiet) {
  const prevHat = save.look.hat;
  Object.assign(save.look, o); persist();
  if (G.scene === "creator") {
    renderCreator();
    const ch = G.chef; if (ch && !quiet) { ch.hop = reduced() ? 0 : 0.4; ch.sqv -= 2; if (o.hat && o.hat !== prevHat && !reduced()) burst("sparkle", ch.x, ch.y - duckH(ch) * 0.9, 6, 90, { max: 0.9 }); }
  }
}
function lookTap(id, btn) {
  const it = lookItem(id); if (!it) return;
  const slot = LOOK_SLOT[it.kind];
  if (ownsLook(id)) { audio.tap(); buzz(6); if (save.look[slot] !== id) setLook({ [slot]: id, col: { ...save.look.col, [slot]: 0 } }); return; }
  const rp = rewardProg(id);
  if (rp) { toast("ปลดล็อกได้เมื่อ " + rp.th + (rp.t === "stars3" ? ` (ตอนนี้ ${rp.have}/${rp.need})` : rp.t === "all" ? ` (ตอนนี้ ${rp.have}/${rp.need})` : ""), "Reward · " + rp.en, "warn"); audio.error(); if (btn) animIn(btn, "shake"); return; }
  track("purchase_tap", { id, price: it.price, kind: "look" });
  if (save.coins < it.price) { askShort({ th: it.th, en: it.en, price: it.price, img: IMG[tileKey(it)] ? imgURL(tileKey(it)) : "" }); if (btn) animIn(btn, "shake"); return; }
  askBuy({ th: it.th, en: it.en, price: it.price, img: IMG[tileKey(it)] ? imgURL(tileKey(it)) : "" }, () => lookBuy(id, it, slot)); // polish-1203: confirm first
}
function lookBuy(id, it, slot) {
  if (save.coins < it.price || ownsLook(id)) return;
  save.coins -= it.price; save.owned[id] = true;
  track("coins_spent", { item: id, n: it.price, act: "look" });
  setCoins(true); audio.fanfare(true); buzz(12);
  setLook({ [slot]: id, col: { ...save.look.col, [slot]: 0 } });
  toast("ได้ของใหม่แล้ว!", "Bought!");
}
SCENES.creator = {
  enter() {
    G.cust = null; G.mini = null; G.crL = crLayout(); lookTab = "hair";
    const C = G.crL.chef;
    G.chef = makeDuck(HUMAN, C.x, C.feet, C.h / DUCK_H);
    track("unlock_view", { what: "creator" });
    renderCreator(); checkRewards();
    // stage + tiles load on demand; the stage canvas is rebuilt once they arrive (tiles that fail are simply left out)
    loadLazy(["creator/chef-stage", ...LOOK_TABS.map((t) => "chef/t-ico-" + t.k), ...LOOKS.filter((i) => i.tile).map((i) => tileKey(i)), ...LOOKS.filter((i) => i.layer).map((i) => "chef/l-" + i.layer)])
      .then(() => { delete G.bgs.creator; if (G.scene === "creator") renderCreator(); });
  },
  update(dt) { updateDuck(G.chef, dt); },
  draw(c) { const C = G.crL.chef; drawDuckS(c, G.chef, !C.painted); },
  down(p) {
    const ch = G.chef; if (!ch) return;
    if (Math.abs(p.x - ch.x) < 60 && p.y < ch.y && p.y > ch.y - duckH(ch)) { ch.hop = reduced() ? 0 : 0.45; audio.plink(1.1); burst("heart", ch.x, ch.y - duckH(ch) * 0.8, 3, 90, { max: 1.1, g: -40 }); }
  },
};
function creatorBack() { goto(G.creatorBack || "title"); }

// ── v5c: Duck customer book «สมุดลูกค้าเป็ด» (scene "album") — regulars by play count, specials by clearing levels.
// Nothing here is sold, nothing is random.
function renderAlbum() {
  const reg = Object.entries(CUSTOMERS).map(([id, c]) => {
    const n = save.met[id] || 0, src = imgURL(c.sprite + "-happy");
    return `<div class="al-card${n ? "" : " off"}" data-id="${id}"><span class="al-art"><img src="${src}" alt=""></span>
      <b>${n ? c.th : "ยังไม่เคยเจอ"}</b><small>${n ? c.en : "Not met yet"}</small>
      <span class="al-n">${n ? `เจอแล้ว ${n} ครั้ง<small>Seen ${n} time${n > 1 ? "s" : ""}</small>` : `เล่นต่อเพื่อพบ<small>Keep playing</small>`}</span></div>`;
  }).join("");
  const sp = SPECIALS.filter((d) => IMG["album/" + d.id]).map((d) => {
    const open = save.days[d.level] >= 1, hide = !open && d.mystery;
    return `<div class="al-card sp${open ? "" : " off"}" data-id="${d.id}"><span class="al-art"><img src="${imgURL("album/" + d.id)}" alt=""></span>
      <b>${hide ? "ยังไม่รู้" : d.th}</b><small>${hide ? "???" : d.en}</small>
      <span class="al-n">${open ? `ปลดล็อกแล้ว<small>Unlocked</small>` : `<img class="al-lk" src="${UI("ui-lock")}" alt="">ผ่านด่าน ${d.level}<small>Clear level ${d.level}</small>`}</span></div>`;
  }).join("");
  $("#al-list").innerHTML = `<div class="al-sec"><b>ประจำร้าน</b><small>${Object.keys(CUSTOMERS).filter((id) => save.met[id]).length}/${Object.keys(CUSTOMERS).length}</small></div><div class="al-grid">${reg}</div>
    <div class="al-sec"><b>ลูกค้าพิเศษ</b><small>${SPECIALS.filter((d) => save.days[d.level] >= 1).length}/${SPECIALS.length} · ผ่านด่านเพื่อพบ</small></div><div class="al-grid">${sp}</div>
    <div class="al-foot">ลูกค้าพิเศษมาเองเมื่อผ่านด่าน · ไม่มีขาย ไม่มีสุ่ม<small>Specials come by clearing levels · never sold, never random</small></div>`;
}
SCENES.album = {
  enter() {
    G.cust = null; G.mini = null; G.chef = null;
    $("#al-list").innerHTML = ""; renderAlbum();
    loadLazy(SPECIALS.map((d) => "album/" + d.id)).then(() => { if (G.scene === "album") renderAlbum(); });
    $("#al-list").scrollTop = 0;
  },
  update() {},
  draw(c) { veil(c, 0.5); },
};

// ── tip jar "เลี้ยงพิซซ่าเชฟเป็ด" (UI only: gives nothing, charges nothing; Settings + shop page only) ──
function tipJarHTML() {
  return `<div class="tipjar"><div class="tj-h"><b>เลี้ยงพิซซ่าทีมทำเกม</b><small>สนับสนุนทีมทำเกม · ไม่ได้ของหรือเหรียญเพิ่ม</small></div><div class="tj-row">${TIPS.map((t, i) => `<button class="tj" data-tip="${t.id}"><span class="tj-pz pz${i}"></span><b>${t.th}</b><em>${getStorePrice(t.id)}</em></button>`).join("")}</div></div>`;
}
function wireTips(root) { root.querySelectorAll(".tj").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); tapRipple(e); audio.tap(); tipTap(b.dataset.tip); })); }
async function tipTap(id) {
  // TODO(parental gate): await parentalGate() before any real purchase; demo shows a note + thank-you preview only.
  const t = TIPS.find((x) => x.id === id); track("tip_tap", { id });
  $("#thanks-tier").textContent = `${t.th} · ${getStorePrice(id)}`;
  show("#thanks"); animIn($("#thanks .th-card"));
  audio.quack(1.2, true); setTimeout(() => audio.fanfare(true), 250);
}
// ── unlock card (P0-1): after the first L20 clear (once), or from a locked book / the shop button ──
function openUnlock(from) {
  $("#ul-buy").innerHTML = `เปิดตำราเล่ม 2–5 · ${getStorePrice("full_unlock")}<small>ซื้อครั้งเดียว</small>`;
  show("#unlock"); animIn($("#unlock .ul-card")); audio.fanfare(true); track("unlock_view", { from });
  if (from === "royal") { save.unlockSeen = true; persist(); }
}
function demoNote(th, en) { $("#demo-th").textContent = th; $("#demo-en").textContent = en; show("#demo"); animIn($("#demo .dm-card")); audio.plink(); }
// King duck praises after the page-4 fill (drawn seal art; no King sprite yet)
function kingPraise(then) {
  show("#king"); animIn($("#king .kg-card")); audio.quack(0.7, true); setTimeout(() => audio.fanfare(true), 300);
  G.kingThen = then;
}
// ── book shelf: book 1 open, book 2 peek ("แอบดูเล่ม 2"), 3–5 locked, 6–15 coming later ──
function openShelf() {
  const lock = `<img class="sh-lock" src="${UI("ui-lock")}" alt="">`;
  $("#shelf-list").innerHTML = SHELF.map((b) => {
    if (b.id === 1) return `<button class="bk open" data-b="1"><span class="bk-n">เล่ม 1</span><b>${b.th}</b><small>${levelStars()}/60 ดาว · เล่นได้เลย</small></button>`;
    if (b.id === 2) return `<button class="bk peek" data-b="2"><img class="bk-art" src="${imgURL("decor-2")}" alt="">${lock}<span class="bk-n">เล่ม 2</span><b>${b.th}</b><small>แอบดูเล่ม 2 · ${b.teaser}</small></button>`;
    if (b.id <= 5) return `<button class="bk locked" data-b="${b.id}">${lock}<span class="bk-n">เล่ม ${b.id}</span><b>${b.th}</b><small>ปลดล็อกพร้อมเล่ม 2–5</small></button>`;
    return `<div class="bk soon"><span class="bk-n">เล่ม ${b.id}</span><b>${b.th}</b><small>เร็ว ๆ นี้</small></div>`;
  }).join("");
  $("#shelf-list").querySelectorAll("button.bk").forEach((el) => el.addEventListener("click", (e) => { e.stopPropagation(); audio.tap(); const n = +el.dataset.b; if (n === 1) { show("#shelf", false); return; } show("#shelf", false); openUnlock("book"); }));
  show("#shelf"); animIn($("#shelf .sh-card"));
}
// ── duck friends book (who you've met) ──
function openDucks() {
  const met = questCtx().ducks;
  const LOCK_ART = ["lock-envelope", "lock-frame", "lock-parchment"];
  $("#ducks-list").innerHTML = Object.entries(CUSTOMERS).map(([id, c], i) => met.has(id) ? `<div class="dk"><img src="${faceURL(id)}" alt=""><b>${c.th}</b><small><span class="nw">${c.roleTh} ·</span> <span class="nw">${c.en}</span></small></div>`
    : `<div class="dk off"><img src="${UI(LOCK_ART[i % 3])}" alt=""><b>ยังไม่เจอ</b><small>ด่าน ${BOOK.levels.find((L) => L.cust.includes(id))?.index || "?"}</small></div>`).join("");
  show("#ducks"); animIn($("#ducks .dk-card"));
}
// ── daily decree board "ราชโองการประจำวัน" ──
function questIcon(q) {
  if (q.type === "memory") return STAT_ICON.eye;
  if (q.type === "use_topping") return `<img src="${G.toppingIcons[q.params.t]}" alt="">`;
  if (q.type === "serve_duck") return `<img src="${faceURL(q.params.d)}" alt="">`;
  if (q.type.startsWith("req_") || q.type === "serve_slices") return reqIcon(q.type === "serve_slices" ? { type: "slices", n: q.params.n } : q.type === "req_nox" ? { type: "nox", top: "onion" } : q.type === "req_nospicy" ? { type: "nospicy", top: "chili" } : { type: q.type.slice(4) });
  return `<img src="${UI("ui-star")}" alt="">`;
}
function openQuests() { renderQuests(); show("#quests"); animIn($("#quests .q-card")); }
function renderQuests() {
  const Q = quests();
  $("#q-day").textContent = `วันที่ ${Q.day} จาก 30`;
  $("#q-list").innerHTML = Q.list.map((q) => {
    const pr = progressOf(Q, q), done = pr >= q.target, cl = Q.claimed[q.id], [th, en] = questText(q);
    const rw = `<span class="q-rw"><img src="${UI("ui-coin")}" alt="">${q.reward.coins}${q.reward.stars ? ` <img src="${UI("ui-star")}" alt="">+${q.reward.stars}` : ""}</span>`;
    let btn;
    if (cl) btn = `<button class="qb got" disabled>รับแล้ว<small>Claimed</small></button>`;
    else if (done) btn = `<button class="qb claim" data-q="${q.id}">รับรางวัล<small>Claim</small></button>`;
    else if (q.type === "memory") btn = `<button class="qb play" data-play="${q.id}">เล่นภารกิจนี้<small>Play</small></button>`;
    else btn = `<span class="qb prog">${pr}/${q.target}</span>`;
    return `<div class="q-item${done ? " done" : ""}${cl ? " claimed" : ""}"><span class="q-ico">${questIcon(q)}</span><span class="q-txt"><b>${th}</b><small>${en}</small><span class="q-bar"><i style="width:${Math.round((pr / q.target) * 100)}%"></i></span></span><span class="q-side">${rw}${btn}</span></div>`;
  }).join("");
  const all = allDone(Q);
  $("#q-chest").innerHTML = `<img src="${UI("seal-gold")}" alt=""><span class="qc-t"><b>หีบของพระราชา</b><small>ทำครบ 3 ข้อ · <img src="${UI("ui-coin")}" alt="">${REWARD.chest.coins} <img src="${UI("ui-star")}" alt="">+${REWARD.chest.stars}</small></span>` +
    (Q.chest ? `<button class="qb got" disabled>รับแล้ว</button>` : all ? `<button class="qb claim" id="q-chest-btn">เปิดหีบ</button>` : `<span class="qb prog">${Q.list.filter((q) => Q.claimed[q.id]).length}/3</span>`);
  $("#q-list").querySelectorAll(".qb.claim").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); tapRipple(e); claimQuest(b.dataset.q); }));
  $("#q-list").querySelectorAll(".qb.play").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); tapRipple(e); playMemoryQuest(b.dataset.play); }));
  const cb = $("#q-chest-btn"); if (cb) cb.addEventListener("click", (e) => { e.stopPropagation(); tapRipple(e); claimChest(); });
}
function claimQuest(id) {
  const Q = quests(), q = Q.list.find((x) => x.id === id); if (!q || Q.claimed[id] || progressOf(Q, q) < q.target) return;
  Q.claimed[id] = true; save.coins += q.reward.coins; track("coins_earned", { n: q.reward.coins, src: "decree" }); save.bonusStars = (save.bonusStars || 0) + (q.reward.stars || 0);
  persist(); setCoins(true); audio.fanfare(true); buzz([10, 30, 10]); toast("รับรางวัลแล้ว!", `+${q.reward.coins} coins${q.reward.stars ? " · +1 bonus star" : ""}`);
  const cbc = $("#cb-coins"); if (cbc) cbc.textContent = save.coins;
  renderQuests();
}
function claimChest() {
  const Q = quests(); if (Q.chest || !allDone(Q)) return;
  Q.chest = true; save.coins += REWARD.chest.coins; track("coins_earned", { n: REWARD.chest.coins, src: "chest" }); save.bonusStars = (save.bonusStars || 0) + REWARD.chest.stars;
  persist(); setCoins(true); audio.fanfare(true); toast("เปิดหีบของพระราชาแล้ว!", `+${REWARD.chest.coins} coins · +1 bonus star`);
  const cbc = $("#cb-coins"); if (cbc) cbc.textContent = save.coins;
  renderQuests();
}
function playMemoryQuest(id) {
  const Q = quests(), q = Q.list.find((x) => x.id === id); if (!q) return;
  G.memArm = { qid: id, previewS: q.params.previewS || null, recipe: q.params.recipe || null };
  show("#quests", false);
  const n = curLevel();
  if (G.scene !== "cookbook") { G.cbThen = () => openIntro(n); goto("cookbook"); } else openIntro(n);
}
// stage-space helpers for FX anchored to DOM elements
function domXY(el) { const r = el.getBoundingClientRect(); return { x: (r.x + r.width / 2 - G.ox) / G.s, y: (r.y + r.height / 2 - G.oy) / G.s }; }
function plaqueXY() { const el = $("#coins"); if (el && el.offsetParent) return domXY(el); return { x: 330, y: G.st + 26 }; }
// ink tap ripple (hand-drawn brush ring) at the finger; DOM so it shows over buttons and modals; ≤ 3 at once
let ripples = 0;
function tapRipple(e) {
  if (reduced() || ripples >= 3 || !e || e.clientX == null) return;
  const r = document.createElement("img"); r.src = imgURL("fx/tap-ripple"); r.className = "ripple"; r.alt = "";
  r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px"; document.body.appendChild(r); ripples++;
  setTimeout(() => { r.remove(); ripples--; }, 420);
}
// owned decor drawn into the painted shop. back = wall / ceiling items, front = floor items (in front of the counter)
function drawDecor(c, r, layer) {
  for (const id in DECOR_POS) {
    const it0 = shopItem(id); if (!it0 || (it0.cosmetic ? !save.owned[id] || save.decorOff[id] : save.decorEq !== id)) continue;
    const it = it0, im = it && IMG[it.img], P = DECOR_POS[id]; if (!im) continue;
    const front = !!P.front;
    if ((layer === "front") !== front) continue;
    const h = P.h * r.k, w = h * im.width / im.height, x = r.toX(P.x), y = r.toY(P.y);
    c.save();
    if (front) { c.fillStyle = "rgba(80,36,18,.22)"; ell(c, x, y - 2, w * 0.4, h * 0.05); c.fill(); }
    c.drawImage(im, x - w / 2, y - h, w, h);
    if (id === "decor-lantern") { c.globalCompositeOperation = "lighter"; drawGlow(c, x, y - h * 0.12, h * 0.5, 0.22 + Math.sin(G.t * 1.7) * 0.04); }
    c.restore();
  }
}

// shared shop drawing: living light over the painted shop (oven fire, lamps, fairy bulbs) + decor + customer
function shopDynamic(c) {
  const L = G.L, O = L.oven, B = L.bgShop;
  c.save(); c.globalCompositeOperation = "lighter";
  const rm = reduced(), t = rm ? 0.5 : G.t; // r2b: soft slow flicker (no strobe); reduced motion → steady light, still fire
  drawGlow(c, O.x, O.y, O.r * 1.5, rm ? 0.31 : 0.31 + Math.sin(t * 2.3) * 0.035 + Math.sin(t * 3.9 + 1.1) * 0.025 + Math.sin(t * 6.1 + 2.4) * 0.012, "236,150,90");
  BG.shop.lamps.forEach(([x, y], i) => drawGlow(c, B.toX(x), B.toY(y), 70 * B.k * 1.6, 0.2 + Math.sin(t * 1.3 + i) * 0.04));
  BG.shop.bulbs.forEach(([x, y], i) => drawGlow(c, B.toX(x), B.toY(y), 15, 0.35 + Math.sin(t * 2 + i * 1.7) * 0.22));
  c.restore();
  drawFire(c, O.x, O.y + O.r * 0.35, O.r * 0.35, O.r * 0.55, t, 0.55);
  drawFestival(c);
  drawDecor(c, B, "back");
  if (G.scene !== "title") drawDecor(c, B, "front");
  if (G.cust && G.scene !== "title") drawDuckS(c, G.cust);
}

// ── v5b: first-play tutorial (each step once; finger hint + Thai line + small English; skippable; replayable) ──
const TUT = {
  dough:    ["ลากนิ้วจากกลางแป้งออกไป จนแป้งถึงเส้นวงกลม", "Drag outward until the dough reaches the circle"],
  sauce:    ["วนนิ้วเป็นวงกลมไปเรื่อย ๆ ทาซอสให้ทั่วแป้ง", "Swirl your finger round and round"],
  cheese:   ["กดนิ้วค้างไว้ ชีสจะโรยลงมา แล้วลากไปให้ทั่ว", "Press and HOLD, then drag: cheese falls while you hold"],
  toppings: ["ลากของจากชามมาวางบนพิซซ่า ให้ครบตามการ์ด", "Drag from a bowl onto the pizza, as on the card"],
  oven:     ["ลากไม้พายขึ้นไป ดันพิซซ่าเข้าเตา", "Drag the peel up into the oven"],
  oven2:    ["รอเข็มเข้าช่องสีเขียว แล้วกด “เอาออก!”", "When the needle is in the green, tap Take out!"],
  slice:    ["ปาดนิ้วเป็นเส้นตรงผ่านกลางพิซซ่า", "Swipe straight through the middle"],
};
// loop r3: one-time chalk tip before the oven step of the first extra-crispy order ever (flag in the save; no art)
TUT.crisptip = ["อบกรอบพิเศษ = เอาออกตอนเข็มอยู่ช่วงเขียวเข้มท้ายช่อง", "Extra crispy = take it out while the needle is in the dark green at the end of the zone"];
function tutShow(key) {
  const tip = key === "oven" && !save.crispTip && hasReq("crisp");
  if (tip) { save.crispTip = true; persist(); key = "crisptip"; }
  else if (save.tut.off || save.tut.seen[key]) return;
  else { save.tut.seen[key] = true; persist(); }
  G.tut = { key, touched: false, t: 0 };
  $("#tut-th").textContent = TUT[key][0]; $("#tut-en").textContent = TUT[key][1];
  const el = $("#tut"), ins = $("#instr");
  $(".tut-rib").innerHTML = tip ? "เคล็ดลับ<small>Tip</small>" : "บทสอน<small>How to play</small>";
  show("#btn-tut-skip", !tip);
  show("#tut"); document.body.classList.add("tut-on"); // the tutorial card says it once — the HUD instruction line waits
  // sit in free table space: below the pizza (above the progress bar) — except toppings (bowls there) and oven
  const L = G.L, h = el.offsetHeight, below = L.py + L.R * 1.12, barTop = G.H - G.sb - 64;
  if (["toppings", "oven", "oven2", "crisptip"].includes(key) || barTop - below < h) el.style.top = Math.round(ins.offsetTop + ins.offsetHeight + 30) + "px";
  else el.style.top = Math.round(Math.max(below, barTop - h - 6)) + "px";
  animIn(el);
}
function tutHide() { G.tut = null; show("#tut", false); document.body.classList.remove("tut-on"); }
function drawHand(c, x, y, a = 1, press = 0) {
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-0.35);
  if (press > 0) { c.strokeStyle = `rgba(42,140,122,${0.85 * (1 - press * 0.6)})`; c.lineWidth = 4; circ(c, 0, 0, 10 + press * 16); c.stroke(); }
  c.fillStyle = "#FFF3DC"; c.strokeStyle = PAL.outline; c.lineWidth = 3;
  rr(c, -8, 0, 16, 44, 8); c.fill(); c.stroke();                 // index finger (tip at 0,0)
  rr(c, -20, 30, 42, 40, 15); c.fill(); c.stroke();               // palm
  c.fillStyle = "#FFF3DC"; ell(c, -20, 44, 7, 12, -0.5); c.fill(); c.stroke(); // thumb
  rr(c, -8, 0, 16, 44, 8); c.fill();                              // finger over the palm seam
  c.beginPath(); c.moveTo(-8, 40); c.lineTo(-8, 8); c.arc(0, 8, 8, Math.PI, 0); c.lineTo(8, 40); c.stroke();
  c.fillStyle = "rgba(247,176,177,.8)"; ell(c, 0, 6, 4.5, 3); c.fill(); // nail blush
  c.restore();
}
function drawTut(c) {
  const T = G.tut; if (!T || T.touched || G.ptr) return;
  const L = G.L, t = T.t;
  const loop = (p) => (t % p) / p;
  const lerpP = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });
  let p = null, press = 0, a = 1, label = null;
  if (T.key === "dough") { const k = loop(1.5), an = Math.floor(t / 1.5) * 1.9 + 0.6, r = L.R * (0.2 + 0.75 * easeInOutCubic(Math.min(1, k * 1.25)));
    p = { x: L.px + Math.cos(an) * r, y: L.py + Math.sin(an) * r }; press = k < 0.15 ? k / 0.15 : 0; a = Math.sin(Math.min(1, k * 1.1) * Math.PI) * 0.6 + 0.4; }
  else if (T.key === "sauce") { const an = t * 3.2; p = { x: L.px + Math.cos(an) * L.R * 0.45, y: L.py + Math.sin(an) * L.R * 0.45 }; }
  else if (T.key === "cheese") {
    const k = loop(2.8), s0 = { x: L.px - L.R * 0.45, y: L.py - L.R * 0.25 };
    if (k < 0.3) { p = s0; press = k / 0.3; label = "กดค้างไว้…"; }
    else if (k < 0.92) { const q = (k - 0.3) / 0.62; p = { x: s0.x + L.R * 0.9 * (0.5 - 0.5 * Math.cos(q * Math.PI * 3)), y: s0.y + L.R * 0.55 * q }; press = 1; label = "แล้วลาก!";
      if (Math.random() < 0.5) emit("crumb", p.x + (Math.random() - 0.5) * 18, p.y + 4, { vy: 30, max: 0.35, col: "#F6DC93", size: 0.8, rot: Math.random() * 3 }); }
    else { p = { x: s0.x + L.R * 0.9, y: s0.y + L.R * 0.55 - (k - 0.92) * 300 }; a = 1 - (k - 0.92) / 0.08; }
  } else if (T.key === "toppings") {
    const tray = L.trays.find((tr) => tr.type in G.order.need) || L.trays[0]; if (!tray) return;
    const k = loop(1.8); p = lerpP({ x: tray.x, y: tray.y }, { x: L.px, y: L.py }, easeInOutCubic(Math.min(1, k * 1.3))); press = k < 0.12 ? 1 : 0; a = k > 0.85 ? (1 - k) / 0.15 : 1;
    if (k > 0.05 && k < 0.8) drawToppingSprite(c, tray.type, p.x, p.y - 22, G.pizza.topR * L.R * 1.2, 0.4);
  } else if (T.key === "oven") { if (!G.ov || G.ov.phase !== "load") return; const k = loop(1.4); p = { x: L.px + 40, y: G.ov.y - k * 150 }; press = k < 0.15 ? 1 : 0; a = k > 0.8 ? (1 - k) / 0.2 : 1; }
  else if (T.key === "oven2") { const b = $("#btn-pull"); if (b.classList.contains("hide")) return; const r = b.getBoundingClientRect(); const k = loop(1.1);
    p = { x: (r.x + r.width * 0.62 - G.ox) / G.s, y: (r.y + r.height * 0.55 - G.oy) / G.s + (k < 0.3 ? 0 : 8) }; press = k > 0.3 && k < 0.6 ? (k - 0.3) / 0.3 : 0; }
  else if (T.key === "slice") { const k = loop(1.6), an = sliceHintAng(), d = L.R * (-1.15 + 2.3 * easeInOutCubic(k)); p = { x: L.px + Math.cos(an) * d, y: L.py + Math.sin(an) * d }; a = Math.sin(k * Math.PI) * 0.7 + 0.3;
    c.save(); c.globalAlpha = 0.6 * a; c.strokeStyle = "#fff"; c.lineWidth = 4; c.setLineDash([8, 7]); c.beginPath(); c.moveTo(L.px - Math.cos(an) * L.R * 1.15, L.py - Math.sin(an) * L.R * 1.15); c.lineTo(p.x, p.y); c.stroke(); c.restore(); }
  if (!p) return;
  drawHand(c, p.x, p.y, a, press);
  if (label) { c.save(); c.font = '400 17px "KabKab Rounded", system-ui'; c.textAlign = "center"; c.lineWidth = 5; c.strokeStyle = "#FFF3DC"; c.fillStyle = PAL.mint; c.strokeText(label, p.x, p.y - 22); c.fillText(label, p.x, p.y - 22); c.restore(); }
}

// ── v5b: Chef Pang's opening line on the title (speech bubble + gentle quack, Thai first) ──
const CHEF_LINES = [
  ["สวัสดีจ้า! ฉันเชฟปัง วันนี้มาอบพิซซ่าให้เพื่อน ๆ ริมบึงกันนะ", "Hi! I'm Chef Pang. Let's bake for our pond friends!"],
  ["เตาอุ่นแล้ว! พร้อมทำพิซซ่ากันหรือยัง", "The oven is warm! Ready to cook?"],
  ["วันนี้เป็ด ๆ มารอกินพิซซ่าเต็มร้านเลย", "The ducks are lining up today!"],
];
function chefSay(i) {
  const [th0, en0] = CHEF_LINES[i % CHEF_LINES.length], ch = G.chef; if (!ch) return;
  const nm = save.names.chef, th = th0.replace("เชฟปัง", nm), en = en0.replace("Chef Pang", /[\u0E00-\u0E7F]/.test(nm) ? "your chef" : nm);
  $("#chef-say b").textContent = nm;
  $("#chef-th").textContent = th; $("#chef-en").textContent = en;
  const el = $("#chef-say");
  show("#chef-say");
  // polish-1202: the bubble sits BESIDE the chef's head (left of it), never over the face or hat; tail points right at her
  const lgo = $(".logo"), lgB = lgo && lgo.offsetHeight ? lgo.offsetTop + lgo.offsetHeight + 6 : G.st + 196;
  const im = duckImg(ch), hh = duckH(ch), cw = (im.width / im.height) * hh, headTop = ch.y - hh * 0.98;
  const right = Math.round(ch.x - cw * 0.27), wB = Math.max(150, Math.min(228, right - 10));
  el.style.width = wB + "px"; el.style.left = Math.max(8, right - wB) + "px"; el.classList.add("side");
  el.style.top = Math.round(Math.max(lgB, headTop + hh * 0.06)) + "px";
  animIn(el);
  quackDuck(ch, true); ch.hop = 0.35;
}

// ── v5b: star-unlocked corners / festivals ──
function cornerCards() {
  const ts = totalStars();
  return CORNERS.map((c) => {
    const open = ts >= c.stars, on = save.corner === c.id && open;
    const ico = c.id === "lantern" && IMG["decor-1"] ? `<img src="${imgURL("decor-1")}" alt="">` : `<img src="${imgURL("fx/sparkle")}" alt="">`;
    const btn = !open ? `<span class="need"><img src="${UI("ui-lock")}" alt=""><img src="${UI("ui-star")}" alt="">${ts}/${c.stars}</span>` : `<button class="buy corner${on ? " on" : " use"}" data-c="${c.id}">${on ? "เปิดอยู่" : "เปิดมุมนี้"}</button>`;
    return `<div class="it wide${open ? " owned" : " locked"}${on ? " on" : ""}">${ico}<span class="cw"><b>${c.th}</b><small>ปลดล็อกที่ ${c.stars} ดาว</small><span class="csub">${c.sub}</span></span>${btn}</div>`;
  }).join("");
}
function cornerAction(id) {
  audio.tap(); buzz(6);
  save.corner = save.corner === id ? null : id; persist();
  if (save.corner) { toast("เปิดมุมพิเศษแล้ว!", "Corner on!"); audio.fanfare(true); for (let i = 0; i < 8; i++) fx("sparkle", 195 + (Math.random() - 0.5) * 240, G.st + 80 + Math.random() * 120, { sp: 30 }); }
  renderShop();
}
// festival decor over the painted shop: tint + lantern garland (Loy Krathong) or snow + cool bulbs (winter)
function drawFestival(c) {
  const f = activeCorner(); if (!f) return;
  const e = extents(), lp = G.scene === "title" && $(".logo-panel"), top = lp ? lp.offsetTop + lp.offsetHeight + $(".logo").offsetTop - 18 : G.scene === "shop" ? G.st + 64 : G.st + 64;
  c.save();
  c.fillStyle = f.tint; c.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0);
  // garland string
  c.strokeStyle = "rgba(107,62,42,.75)"; c.lineWidth = 2;
  c.beginPath(); for (let x = -10; x <= 400; x += 10) { const y = top + 26 + Math.sin((x / 400) * Math.PI * 3) * 10; x === -10 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
  for (let i = 0; i < 9; i++) {
    const x = 18 + i * 44, y = top + 26 + Math.sin((x / 400) * Math.PI * 3) * 10, sw = Math.sin(G.t * 1.6 + i) * 0.08;
    c.save(); c.translate(x, y); c.rotate(sw);
    if (f.id === "lantern") {
      const col = ["#E8735A", "#F2C45A", "#F49286"][i % 3];
      c.globalCompositeOperation = "lighter"; drawGlow(c, 0, 16, 26, 0.18 + Math.sin(G.t * 2 + i) * 0.05); c.globalCompositeOperation = "source-over";
      c.strokeStyle = PAL.outline; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 5); c.stroke();
      c.fillStyle = col; ell(c, 0, 16, 10, 12); c.fill(); c.stroke();
      c.strokeStyle = "rgba(107,62,42,.45)"; c.beginPath(); c.moveTo(0, 4); c.lineTo(0, 28); c.moveTo(-6, 6); c.quadraticCurveTo(-10, 16, -6, 26); c.moveTo(6, 6); c.quadraticCurveTo(10, 16, 6, 26); c.stroke();
      c.fillStyle = "#F2C45A"; c.strokeStyle = PAL.outline; rr(c, -5, 26, 10, 4, 2); c.fill(); c.stroke();
    } else {
      c.globalCompositeOperation = "lighter"; drawGlow(c, 0, 6, 14, 0.3 + Math.sin(G.t * 2 + i * 1.7) * 0.2, "170,210,255"); c.globalCompositeOperation = "source-over";
      c.fillStyle = i % 2 ? "#DCEBFF" : "#FFFFFF"; c.strokeStyle = PAL.outline; c.lineWidth = 1.5; ell(c, 0, 7, 4.5, 6); c.fill(); c.stroke();
    }
    c.restore();
  }
  if (f.id === "winter") { // gentle snow
    c.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < 46; i++) { const sp = 18 + (i % 5) * 6, x = ((i * 97.3 + Math.sin(G.t * 0.7 + i) * 14) % 400 + 400) % 400 - 5, y = ((G.t * sp + i * 71) % (e.y1 - e.y0 + 20)) + e.y0 - 10; circ(c, x, y, 1.4 + (i % 3) * 0.8); c.fill(); }
  }
  c.restore();
}

// ── main loop ──────────────────────────────────────────────
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.paused) { render(); requestAnimationFrame(frame); return; } // settings open: the kitchen waits
  G.t += dt; G.sceneT += dt;
  const S = SCENES[G.scene];
  if (S && S.update) S.update(dt);
  if (STEP_SCENES.includes(G.scene)) {
    G.cookT = (G.cookT || 0) + dt;
    if (G.tut) G.tut.t += dt;
    if (G.mini) { updateDuck(G.mini, dt); G.mini.popT = (G.mini.popT ?? 9) + dt; if (G.mini.moodT > 0 && (G.mini.moodT -= dt) <= 0) G.mini.mood = "neutral"; }
    if (G.day && G.day.def.time) { const lim = Math.round(G.day.def.time * (1 + getPerk("patience"))), n = Math.floor(G.cookT); if (n !== G.timerN) { G.timerN = n; $("#timer-n").textContent = n + "/" + lim; $("#timer").classList.toggle("late", n > lim); } }
  }
  // fps sample (QA + auto quality: below 45 fps the FX counts halve)
  G.fpsN = (G.fpsN || 0) + 1; G.fpsT = (G.fpsT || 0) + (now - (G.fpsLast || now)) / 1000; G.fpsLast = now;
  if (G.fpsT >= 1) { G.fps = G.fpsN / G.fpsT; G.fpsN = 0; G.fpsT = 0; fxQuality(G.fps); }
  updateParts(dt); fxUpdate(dt);
  updateTrans(dt);
  G.shake = Math.max(0, G.shake - dt * 30);
  render();
  requestAnimationFrame(frame);
}
function render() {
  const sc = G.scene;
  const shx = G.shake ? (Math.random() - 0.5) * G.shake : 0, shy = G.shake ? (Math.random() - 0.5) * G.shake : 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  if (sc === "cookbook" && !G.trans && !parts.length && !fxCount() && G.cbDrawn) return; // static page behind the DOM book
  G.cbDrawn = sc === "cookbook";
  const bgName = { title: "shop", order: "shop", serve: "shop", result: "shop", cookbook: "book", dayend: "shop", shop: "dio", oven: "oven", creator: "creator", album: "shop" }[sc] || "table";
  if (sc !== "result") ctx.drawImage(bg(bgName), shx * G.dpr * G.s, shy * G.dpr * G.s, cv.width, cv.height);
  const k = G.s * G.dpr;
  ctx.setTransform(k, 0, 0, k, (G.ox + shx * G.s) * G.dpr, (G.oy + shy * G.s) * G.dpr);
  const S = SCENES[sc];
  if (sc === "title") {
    shopDynamic(ctx);
    drawCounterLayer();
    drawDecor(ctx, G.L.bgShop, "front");
    drawDuckS(ctx, G.chef);
  } else if (sc === "order" || sc === "serve") {
    // Fix v3: no bg-shop-front occlusion here — the customer stands in front of the counter, fully visible.
    if (sc === "serve") {
      const L = G.L, k = 0.62, x = SERVE_PLATE_X, y = L.counterY - 6;
      pizzaRender();
      // v4: painted plate under the served pizza (pizza ≈ 80% of the plate radius so the floral rim shows)
      drawPlate(ctx, x, y + 3, L.R * k * Math.max(1, G.pizza.dough) * 1.16, 0.42, true, plateKey());
      drawSliced(ctx, x, y, k, 0.42);
    }
    S.draw(ctx);
    drawDuckS(ctx, G.chef);
  } else if (S && S.draw) S.draw(ctx);
  if (G.mini && STEP_SCENES.includes(sc)) drawMini(ctx);
  if (G.tut && STEP_SCENES.includes(sc)) drawTut(ctx);
  drawParts(ctx);
  fxDraw(ctx);
  drawTrans(ctx);
}
// fix1201 r2: the customer keeps watching while you cook — a small hand-drawn portrait card in the empty top-right
// corner of the play area (below the instruction card, clear of the pizza, trays, buttons and gauge). The face swaps
// with the mood: neutral by default, a short happy pop when a step goes well / a topping matches the card, a short
// meh wobble when something is off (off-recipe topping, near-burn, a weak step). Reduced motion: swap only.
const CARD = 58;
// true only while a tutorial card actually covers the card's corner (a tutorial at the bottom leaves it visible)
const tutOn = () => {
  const t = $("#tut"); if (!G.tut || t.classList.contains("hide")) return false;
  const b = t.getBoundingClientRect(), top = (b.top - G.oy) / G.s, bot = (b.bottom - G.oy) / G.s, R = miniCard();
  return top < R.y + R.s + 8 && bot > R.y - 8;
};
function miniCard() {
  const el = $("#instr"), ib = el && el.offsetHeight ? el.offsetTop + el.offsetHeight : G.st + 154;
  return { x: 390 - CARD - 8, y: Math.round(ib + 8), s: CARD };
}
function react(mood) {
  const m = G.mini; if (!m) return;
  m.mood = mood; m.moodT = mood === "neutral" ? 0 : 1.6; m.popT = 0; m.popK = mood;
}
function drawMini(c) {
  const m = G.mini, def = G.cust && G.cust.def; if (!m || !def) return;
  if (tutOn()) return; // the tutorial card sits over this corner: hide instead of overlapping
  const im = IMG[`${def.sprite}-${m.mood}`] || IMG[`${def.sprite}-neutral`]; if (!im) return;
  const R = miniCard(), [fx0, fy0, fs] = def.face, rm = reduced();
  const t = m.popT ?? 9, k = clamp(t / 0.42);
  let sc = 1, dx = 0, rot = -0.035;
  if (!rm && k < 1) {
    if (m.popK === "happy") sc = 1 + 0.14 * Math.sin(Math.PI * k) * (1 - k * 0.4);
    else if (m.popK === "meh") { dx = Math.sin(k * Math.PI * 5) * 3 * (1 - k); rot += Math.sin(k * Math.PI * 4) * 0.03 * (1 - k); }
  }
  const cx = R.x + R.s / 2 + dx, cy = R.y + R.s / 2;
  c.save(); c.translate(cx, cy); c.rotate(rot); c.scale(sc, sc);
  const h = R.s / 2;
  c.fillStyle = "rgba(107,62,42,.28)"; rr(c, -h + 1, -h + 3, R.s, R.s, 14); c.fill(); // soft drop shadow
  c.fillStyle = "#FFF6E6"; rr(c, -h, -h, R.s, R.s, 14); c.fill();
  c.save(); rr(c, -h + 3, -h + 3, R.s - 6, R.s - 6, 11); c.clip();
  c.fillStyle = m.mood === "happy" ? "#E5F4EC" : m.mood === "meh" ? "#FBE3DA" : "#F6E7CB"; c.fillRect(-h, -h, R.s, R.s);
  c.imageSmoothingQuality = "high";
  c.drawImage(im, fx0 - fs / 2, fy0 - fs / 2, fs, fs, -h + 3, -h + 3, R.s - 6, R.s - 6);
  c.restore();
  c.strokeStyle = "#6B3E2A"; c.lineWidth = 2; c.lineJoin = "round"; rr(c, -h, -h, R.s, R.s, 14); c.stroke();
  c.restore();
  // the speech bubble sits to the left of the card, its tail corner pointing at it
  const pos = Math.round(390 - R.x + 4) + "," + Math.round(G.H - (R.y + R.s - 2));
  if (pos !== G.sayPos) { G.sayPos = pos; const el = $("#say"); el.style.right = Math.round(390 - R.x + 4) + "px"; el.style.bottom = Math.round(G.H - (R.y + R.s - 2)) + "px"; }
}
function drawCounterLayer() {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg("counter"), 0, 0, cv.width, cv.height);
  ctx.restore();
}

// ── input ──────────────────────────────────────────────────
let activeId = null;
cv.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (activeId !== null || G.trans) return;
  activeId = e.pointerId;
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  if (G.tut) G.tut.touched = true;
  const S = SCENES[G.scene];
  if (S && S.down) S.down(toStage(e));
});
cv.addEventListener("pointermove", (e) => {
  if (e.pointerId !== activeId) return;
  e.preventDefault();
  const S = SCENES[G.scene];
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  if (S && S.move) for (const ev of evs.length ? evs : [e]) S.move(toStage(ev));
});
const endPtr = (e) => {
  if (e.pointerId !== activeId) return;
  activeId = null;
  const S = SCENES[G.scene];
  if (S && S.up) S.up(toStage(e));
};
cv.addEventListener("pointerup", endPtr);
cv.addEventListener("pointercancel", endPtr);

// ── settings & buttons ─────────────────────────────────────
function syncSoundIcon() {
  $("#snd-waves").style.display = save.muted ? "none" : "";
  $("#snd-x").style.display = save.muted ? "" : "none";
}
function applySettings() {
  audio.setVolume(save.vol); audio.setMuted(save.muted); audio.setMusic(save.music && !save.muted);
  $("#set-sound").checked = !save.muted; $("#set-music").checked = save.music;
  $("#set-vol").value = Math.round(save.vol * 100);
  $("#set-vib").checked = save.haptics;
  syncSoundIcon();
}
function openSettings() {
  show("#settings"); applySettings(); G.paused = true;
  document.body.classList.add("set-open"); $(".set-panel").scrollTop = 0; // loop r1: full scrim, HUD hidden behind it
  show("#btn-tomap", G.scene !== "cookbook");
  $("#set-rm").checked = !!save.reduceMotion;
  if (!$("#set-tips").dataset.on) { $("#set-tips").innerHTML = tipJarHTML(); wireTips($("#set-tips")); $("#set-tips").dataset.on = 1; }
  audio.fireStop();
}
function closeSettings() {
  show("#settings", false); G.paused = false; document.body.classList.remove("set-open");
  if (G.scene === "oven" && G.ov && G.ov.phase === "bake") audio.fireStart();
}
function leaveTo(scene) { if (STEP_SCENES.includes(G.scene) || G.scene === "order") track("quit_step", { step: G.scene, level: G.day && G.day.n }); closeSettings(); audio.fireStop(); show("#sharebox", false); G.mini = null; goto(scene); }
function afterLevel(n) {
  // back to the cookbook: a first clear fills its zone with colour, then the next level card (or the L20 unlock moment)
  const next = n + 1 <= DAY_COUNT ? () => openIntro(n + 1) : null;
  const unlockFlow = G.pendingUnlock ? () => { G.pendingUnlock = false; kingPraise(() => openUnlock("royal")); } : null;
  if (G.cbAnim) G.cbAnim.then = unlockFlow || next; else G.cbThen = unlockFlow || next;
  goto("cookbook");
}
function wireUI() {
  wireBtn("#btn-start", () => { audio.unlock(); goto("cookbook"); });
  wireBtn("#btn-sound", () => { save.muted = !save.muted; persist(); applySettings(); if (!save.muted) audio.plink(); });
  wireBtn("#btn-take", () => { show("#bubble", false); show("#btn-take", false); G.step = 0; goto("dough"); });
  wireBtn("#btn-done", () => { const S = SCENES[G.scene]; if (S && S.finish) S.finish(); });
  wireBtn("#btn-pull", () => SCENES.oven.pull());
  wireBtn("#btn-peek", () => peekMemory());
  wireBtn("#btn-next", () => { if (G.day.i + 1 < G.day.orders.length) { G.day.i++; goto("order"); } else goto("dayend"); });
  wireBtn("#btn-share", () => { track("share_tap", { step: "open" }); openShare(); });
  wireBtn("#btn-share-close", () => show("#sharebox", false));
  wireBtn("#btn-share-go", () => { track("share_tap", { step: "send" }); doShare(); });
  wireBtn("#btn-gear", () => openSettings());
  wireBtn("#coins", () => {
    if (["title", "cookbook", "dayend"].includes(G.scene)) { G.shopBack = G.scene; goto("shop"); return; }
    // mid-level: a small tip under the pill (never over the card), the shop opens after the level
    let t = $("#coin-tip"); if (!t) { t = document.createElement("div"); t.id = "coin-tip"; $("#hud").appendChild(t); }
    t.textContent = `มี ${save.coins} เหรียญ · ไปร้านเครื่องมือได้หลังจบด่าน`; t.classList.remove("hide"); animIn(t);
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.add("hide"), 1800);
  });
  wireBtn("#btn-shop-t", () => { G.shopBack = "title"; goto("shop"); });
  // v5c creator + customer book
  wireBtn("#btn-creator-t", () => { G.creatorBack = "title"; goto("creator"); });
  wireBtn("#btn-album-t", () => { G.albumBack = "title"; goto("album"); });
  wireBtn("#t-th", () => openNameCard(false)); wireBtn("#btn-names-t", () => openNameCard(false));
  // polish-1202: dress-up from the shop = the chef portrait in the loadout (#lo-chef)
  wireBtn("#cr-back", () => creatorBack());
  wireBtn("#btn-nm-ok", nameCardOk); wireBtn("#btn-nm-def", nameCardDefault);
  wireBuyConfirm();
  $("#namecard").addEventListener("pointerdown", (e) => { if (e.target === $("#namecard")) closeNameCard(); });
  ["#nm-chef", "#nm-shop"].forEach((id) => $(id).addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") nameCardOk(); }));
  wireBtn("#al-back", () => goto(G.albumBack || "title"));
  wireBtn("#btn-cr-fav", () => { setLook({ fav: !save.look.fav }, true); save.look.fav ? toast("เก็บเป็นชุดโปรดแล้ว", "Saved as a favourite") : toast("เอาออกจากชุดโปรดแล้ว", "Removed from favourites"); });
  wireBtn("#btn-cr-save", () => { persist(); audio.fanfare(true); toast("บันทึกแล้ว", "Saved"); setTimeout(() => { if (G.scene === "creator") creatorBack(); }, 650); });
  wireBtn("#btn-support", () => openSupport());
  $("#sup-x").addEventListener("click", () => { audio.tap(); show("#support", false); });
  $("#support").addEventListener("click", (e) => { if (e.target.id === "support") show("#support", false); });
  wireBtn("#btn-sup-books", () => openUnlock("shop"));
  $("#shop-grid").addEventListener("scroll", moreCue, { passive: true });
  wireBtn("#btn-shop-back", () => goto(G.shopBack === "title" ? "title" : "cookbook"));
  wireBtn("#btn-in-back", () => { show("#intro", false); G.memArm = null; });
  wireBtn("#btn-in-go", () => startDay(G.introDay));
  wireBtn("#btn-de-map", () => afterLevel(DAY_COUNT + 1));
  wireBtn("#btn-de-retry", () => startDay(G.day.n));
  wireBtn("#btn-de-next", () => afterLevel(G.day.n));
  document.querySelectorAll("#shop-tabs .tab").forEach((t) => t.addEventListener("click", (e) => { shopTab = t.dataset.k; audio.tap(); tapRipple(e); renderShop(); }));
  wireBtn("#btn-close", () => closeSettings());
  wireBtn("#btn-retry", () => { G.day.results.pop(); if (G.memory) G.memArm = G.memLast; goto("order"); });
  wireBtn("#btn-tut-ok", () => { tutHide(); });
  wireBtn("#btn-tut-skip", () => { save.tut.off = true; persist(); tutHide(); toast("ข้ามบทสอนแล้ว", "Tutorial skipped"); });
  wireBtn("#btn-tut-replay", () => { save.tut = { seen: {}, off: false }; persist(); toast("บทสอนจะแสดงอีกครั้งตอนทำพิซซ่า", "Tutorial will play again"); closeSettings(); });
  wireBtn("#btn-home", () => leaveTo("title"));
  wireBtn("#btn-tomap", () => leaveTo("cookbook"));
  // v5c modals
  wireBtn("#btn-q-close", () => { show("#quests", false); if (G.scene === "cookbook") renderCookbook(); });
  wireBtn("#btn-sh-close", () => show("#shelf", false));
  wireBtn("#btn-dk-close", () => show("#ducks", false));
  wireBtn("#btn-th-ok", () => show("#thanks", false));
  wireBtn("#btn-dm-ok", () => show("#demo", false));
  wireBtn("#btn-kg-ok", () => { show("#king", false); const t = G.kingThen; G.kingThen = null; if (t) t(); });
  wireBtn("#ul-buy", async () => { track("purchase_tap", { id: "full_unlock" }); await parentalGate(); demoNote("เดโม · ยังไม่เปิดขาย", "Demo · not on sale yet"); }); // TODO(StoreKit): purchase('full_unlock')
  wireBtn("#ul-later", () => show("#unlock", false));
  wireBtn("#ul-restore", async () => { track("purchase_tap", { id: "restore" }); await restorePurchases(); demoNote("เดโม · ยังไม่มีการซื้อให้กู้คืน", "Demo · nothing to restore yet"); });
  wireBtn("#set-restore", async () => { track("purchase_tap", { id: "restore" }); await restorePurchases(); demoNote("เดโม · ยังไม่มีการซื้อให้กู้คืน", "Demo · nothing to restore yet"); });
  wireBtn("#set-books", () => { closeSettings(); openUnlock("settings"); });
  // fix1201 r2: local play log — copy (or download) the JSON; «ลบ» needs a second tap within 3 s
  wireBtn("#set-log", async () => {
    const json = playLogJSON(), n = playLog().length;
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(json); ok = true; } } catch (e) { ok = false; }
    if (!ok) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([json], { type: "application/json" })); a.download = "pond-oven-play-log.json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    toast(ok ? `คัดลอกข้อมูลการเล่นแล้ว (${n})` : `บันทึกไฟล์ข้อมูลการเล่นแล้ว (${n})`, ok ? "Play log copied" : "Play log downloaded");
  });
  let logClearT = 0;
  wireBtn("#set-log-clear", () => {
    const b = $("#set-log-clear");
    if (Date.now() - logClearT > 3000) { logClearT = Date.now(); b.textContent = "แตะอีกครั้งเพื่อลบ"; setTimeout(() => { b.textContent = "ลบ"; }, 3000); return; }
    logClearT = 0; clearPlayLog(); b.textContent = "ลบ"; toast("ลบข้อมูลการเล่นแล้ว", "Play log cleared");
  });
  ["#quests", "#shelf", "#ducks", "#thanks", "#demo", "#unlock"].forEach((id) => $(id).addEventListener("pointerdown", (e) => { if (e.target === $(id)) show(id, false); }));
  $("#set-sound").addEventListener("change", (e) => { save.muted = !e.target.checked; persist(); applySettings(); });
  $("#set-music").addEventListener("change", (e) => { save.music = e.target.checked; persist(); applySettings(); });
  $("#set-vol").addEventListener("input", (e) => { save.vol = e.target.value / 100; persist(); audio.setVolume(save.vol); audio.plink(); });
  $("#set-vib").addEventListener("change", (e) => { save.haptics = e.target.checked; persist(); buzz(20); });
  $("#set-rm").addEventListener("change", (e) => { save.reduceMotion = e.target.checked; persist(); applyMotion(); });
  if (!canVibrate) { $("#row-vib").classList.add("hide"); }
  $("#set-note").textContent = `${GAME_TITLE} ${VERSION} · ${TAGLINE_TH}`;
  $("#settings").addEventListener("pointerdown", (e) => { if (e.target.id === "settings") closeSettings(); });
  $("#set-x").addEventListener("click", () => { audio.tap(); closeSettings(); });
  $("#sharebox").addEventListener("pointerdown", (e) => { if (e.target.id === "sharebox") show("#sharebox", false); });
}
function applyMotion() { const r = reduced(); document.body.classList.toggle("rm", r); fxReduced(r); }

// ── v5: shareable recipe card (canvas → PNG; Web Share with files when supported, else download) ──
function roundRect(g, x, y, w, h, r) { rr(g, x, y, w, h, r); }
function renderShareCard() {
  const W = 1080, H = 1350, c = makeCanvas(W, H), g = c.getContext("2d");
  const S0 = G.shareSnap || { score: G.score, def: G.cust.def, recipe: G.order.recipe };
  const s = S0.score, def = S0.def, rec = RECIPES[S0.recipe], F = '"KabKab Rounded", system-ui, sans-serif';
  // paper background + soft border
  const bgG = g.createLinearGradient(0, 0, 0, H); bgG.addColorStop(0, "#FFF6E4"); bgG.addColorStop(1, "#F6DFC0");
  g.fillStyle = bgG; g.fillRect(0, 0, W, H);
  if (IMG["bg-shop"]) { g.save(); g.globalAlpha = 0.16; g.drawImage(IMG["bg-shop"], 0, 0, W, W * 1.5); g.restore(); }
  g.save(); g.globalAlpha = 0.5; g.fillStyle = grain(g); g.fillRect(0, 0, W, H); g.restore();
  g.strokeStyle = "rgba(107,62,42,.8)"; g.lineWidth = 10; roundRect(g, 26, 26, W - 52, H - 52, 54); g.stroke();
  // ribbon
  g.save(); g.translate(W / 2, 150); g.rotate(-0.035);
  g.fillStyle = "#F49286"; g.strokeStyle = "#6B3E2A"; g.lineWidth = 8; roundRect(g, -300, -64, 600, 128, 34); g.fill(); g.stroke();
  g.fillStyle = "#5A3A2E"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `400 76px ${F}`; g.fillText(s.isNew && !s.burnt && !s.scorched && s.stars >= 1 ? "สูตรใหม่!" : "เสิร์ฟแล้ว!", 0, -6);
  g.restore();
  // recipe name: Thai first and big, English small
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillStyle = "#2F8F80"; g.font = `400 88px ${F}`; g.fillText("พิซซ่า" + rec.th, W / 2, 330, W - 120);
  g.fillStyle = "#5A3A2E"; g.globalAlpha = 0.75; g.font = `400 40px ${F}`; g.fillText(rec.en, W / 2, 388); g.globalAlpha = 1;
  // pizza on the equipped plate, with soft light rays
  const cx = W / 2, cy = 730, pr = 300;
  drawRays(g, cx, cy, pr * 1.02, pr * 1.3, 0.4, 18, "rgba(244,209,118,.5)");
  if (S0.img) g.drawImage(S0.img, cx - SNAP_N / 2, cy - SNAP_N / 2);
  else { drawPlate(g, cx, cy + 8, pr, 1, true, plateKey()); drawSliced(g, cx, cy, (pr * 0.8 / Math.max(1, G.pizza.dough)) / G.L.R, 1); }
  // customer (by reaction) bottom-left, stars bottom-right
  const im = IMG[`${def.sprite}-${s.tier}`] || IMG[`${def.sprite}-happy`];
  if (im) { const h = 330, w = h * im.width / im.height; g.drawImage(im, 70, H - 120 - h, w, h); }
  g.textAlign = "left"; g.fillStyle = "#5A3A2E"; g.font = `400 46px ${F}`; g.fillText(def.th, 80 + 250, H - 300);
  g.globalAlpha = 0.75; g.font = `400 32px ${F}`; g.fillText(`ทำให้${def.th} · for ${def.en}`, 80 + 250, H - 256); g.globalAlpha = 1;
  for (let i = 0; i < 3; i++) drawStar(g, 360 + i * 92, H - 185, 40, i < s.stars);
  // logo text
  g.textAlign = "center"; g.fillStyle = "#6B3E2A"; g.font = `400 54px ${F}`; g.fillText("Pond Oven", W / 2 + 270, H - 110);
  g.globalAlpha = 0.8; g.font = `400 28px ${F}`; g.fillText(TAGLINE_TH, W / 2 + 270, H - 68); g.globalAlpha = 1;
  // review (SMD): small watermark so a shared card leads back to the game (no reward for sharing)
  g.textAlign = "center"; g.globalAlpha = 0.55; g.fillStyle = "#6B3E2A"; g.font = `400 22px ${F}`; g.fillText("natlada-haus.github.io/pond-oven", W / 2 + 270, H - 38); g.globalAlpha = 1;
  return c;
}
let _grainPat = null;
function grain(g) {
  if (!_grainPat) { const t = makeCanvas(120, 120), x = t.getContext("2d"), R = rng(5); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(110,70,40,${R() * 0.12})`; x.fillRect(R() * 120, R() * 120, 1.5, 1.5); } _grainPat = t; }
  return g.createPattern(_grainPat, "repeat");
}
function drawStar(g, x, y, r, on) {
  // review: share card uses the hand-drawn fx/star sprite too (no vector stars); empty slot = faded copy
  const im = IMG["fx/star"];
  if (im) { const k = (r * 2.3) / Math.max(im.width, im.height); g.save(); g.globalAlpha = on ? 1 : 0.28; g.drawImage(im, x - im.width * k / 2, y - im.height * k / 2, im.width * k, im.height * k); g.restore(); return; }
  g.save(); g.translate(x, y); g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  g.closePath(); g.fillStyle = on ? "#F2C45A" : "#E9D9BF"; g.fill(); g.strokeStyle = "#6B3E2A"; g.lineWidth = 6; g.lineJoin = "round"; g.stroke(); g.restore();
}
function openShare() {
  const c = renderShareCard();
  G.shareCanvas = c; G.shareFile = null;
  const url = c.toDataURL("image/png");
  $("#share-img").src = url;
  const canFiles = !!(navigator.canShare && navigator.share);
  $("#share-go-th").textContent = canFiles ? "แชร์รูป" : "บันทึกรูป"; $("#share-go-en").textContent = canFiles ? "Share" : "Save image";
  show("#sharebox");
  // build the file synchronously from the same PNG data URL (toBlob's callback can stall), so it is ready
  // before the tap and navigator.share runs inside the user gesture
  const bin = atob(url.slice(url.indexOf(",") + 1)), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  G.shareFile = new File([bytes], `pond-oven-${G.order.recipe}.png`, { type: "image/png" });
}
function doShare() {
  const f = G.shareFile; if (!f) return;
  const rec = RECIPES[G.order.recipe];
  const data = { files: [f], title: "Pond Oven", text: `พิซซ่า${rec.th} · Pond Oven` };
  if (navigator.canShare && navigator.share && navigator.canShare(data)) {
    navigator.share(data).then(() => { G.shared = (G.shared || 0) + 1; }, () => { /* cancelled */ });
  } else {
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    G.shared = (G.shared || 0) + 1;
  }
}

// ── iOS: no scroll / zoom / double-tap / rubber band ───────
function lockGestures() {
  // polish-1203: a touch that starts inside anything that really scrolls vertically (marked .scroll, or overflow-y auto/scroll with more content than
  // room) is never cancelled — the dress-the-chef item grid was missing the .scroll mark, so every touchmove on it was swallowed here.
  const ok = (t) => {
    if (!t || !t.closest) return false;
    if (t.closest("input[type=range], .scroll")) return true;
    for (let n = t; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
      const oy = getComputedStyle(n).overflowY;
      if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight + 1) return true;
    }
    return false;
  };
  document.addEventListener("touchmove", (e) => { if (!ok(e.target)) e.preventDefault(); }, { passive: false });
  document.addEventListener("gesturestart", (e) => e.preventDefault());
  document.addEventListener("dblclick", (e) => e.preventDefault());
  let lastTouch = 0;
  document.addEventListener("touchend", (e) => { const n = Date.now(); if (n - lastTouch < 300 && !ok(e.target) && !(e.target.closest && e.target.closest("button"))) e.preventDefault(); lastTouch = n; }, { passive: false }); // v5c: quick taps on buttons are never eaten (buttons use touch-action: manipulation)
  document.addEventListener("contextmenu", (e) => e.preventDefault());
}

// ── test hook ──────────────────────────────────────────────
function exposeHook() {
  const toClient = (x, y) => ({ x: G.ox + x * G.s, y: G.oy + y * G.s });
  window.__game = {
    get audio() { return audio; },
    get scene() { return G.scene; },
    get busy() { return !!G.trans; },
    get hereFit() { return G.hereFit ?? null; },
    // Fix v3 QA: order-scene geometry in client px (bubble incl. tail, customer head/feet, chef box)
    layout() {
      const d = G.cust, ch = G.chef, b = $("#bubble").getBoundingClientRect();
      const w = (im, h) => (im.width / im.height) * h;
      const bs = parseFloat($("#bubble").style.scale) || 1;
      return {
        bubbleTailBottom: Math.round(b.bottom + 15 * bs * G.s), headTop: Math.round(toClient(0, d.y - duckH(d)).y),
        feet: Math.round(toClient(0, d.y).y), custLeft: Math.round(toClient(d.x - w(duckImg(d), duckH(d)) / 2, 0).x),
        chefRight: Math.round(toClient(ch.x + w(duckImg(ch), duckH(ch)) / 2, 0).x), chefTop: Math.round(toClient(0, ch.y - duckH(ch)).y),
        bubbleScale: bs, custScale: +d.scale.toFixed(2),
      };
    },
    state() {
      const P = G.pizza;
      return {
        scene: G.scene, step: G.step, stepId: STEPS[G.step]?.id ?? null, transitioning: !!G.trans, paused: !!G.paused,
        customer: G.order?.cust ?? null, customerName: G.cust?.def.en ?? null, recipe: G.order?.recipe ?? null,
        need: G.order ? G.order.need : null, reqs: G.order ? G.order.reqs : [], trays: G.order ? G.order.trays : [],
        day: G.day ? { n: G.day.n, i: G.day.i, orders: G.day.orders.length, results: G.day.results } : null, dayResult: G.dayResult || null,
        coins: save.coins, served: save.served, days: save.days, unlocked: unlockedDay(),
        hat: save.hat, plate: save.plate, owned: save.owned,
        dough: P?.dough, sauce: P ? coverage(P.sauceGrid, covRad()) : 0, cheese: P ? coverage(P.cheeseGrid, covRad()) : 0, cheese2: P?.cheese2 ?? 0,
        toppings: toppingCounts(), bake: P?.bake, ovenPhase: G.ov?.phase ?? null, cuts: P?.cuts.length ?? 0, sliceCuts: G.order ? sliceCuts() : 4,
        scores: P?.scores, result: G.score, audioReady: audio.ready, muted: save.muted, miniVisible: !!G.mini, shared: G.shared || 0,
        bakeZone: bakeZone(), corner: save.corner, totalStars: totalStars(), levelStars: levelStars(), bonusStars: save.bonusStars, paid: save.paid,
        memory: G.memory ? { previewS: G.memory.previewS, peeks: G.memory.peeks, targets: G.memory.targets } : null, memResult: G.memResult, fps: G.fps || 0, fx: fxCount(), particles: parts.length,
        cbPage: G.cbPage || null, equipped: { hat: save.hat, plate: save.plate, decor: save.decorEq }, reduced: reduced(), ver: save.ver,
      };
    },
    toClient,
    // v5c push5 QA: Chef Pang's sprite box (client px, without bob/hop) + the worn hat's rise above it
    chefPNG(look) { const a = chefArt({ ...save.look, ...look, col: { ...(look && look.col) } }); return a ? a.toDataURL("image/png") : null; },
    lookItems: () => LOOKS.map((i) => ({ id: i.id, kind: i.kind, layer: i.layer || null, slot: LOOK_SLOT[i.kind], nv: i.layer && IMG["chef/l-" + i.layer] ? variantsFor(i, IMG["chef/l-" + i.layer]).length : 0 })),
    loadAllLayers() { return loadLazy(LOOKS.filter((i) => i.layer).map((i) => "chef/l-" + i.layer)).then(() => { chefArtCache = {}; return true; }); },
    chefHash() { const a = chefArt(save.look); if (!a) return null; const u = a.toDataURL(); let h = 0; for (let i = 0; i < u.length; i += 7) h = (h * 31 + u.charCodeAt(i)) | 0; return h + ":" + u.length; },
    chefBox() {
      const ch = G.chef; if (!ch) return null;
      const im = duckImg(ch), h = duckH(ch), w = (im.width / im.height) * h, a = toClient(ch.x - w / 2, ch.y - h), b = toClient(ch.x + w / 2, ch.y);
      return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y, rise: ch.look === HUMAN ? 0 : hatRise(hatImg(), h) * G.s, human: ch.look === HUMAN, barBottom: toClient(0, G.st + 66).y, hat: save.hat };
    },
    geom() {
      const L = G.L;
      return {
        scale: G.s,
        pizza: { ...toClient(L.px, L.py), R: L.R * G.s },
        trays: L.trays.map((t) => ({ type: t.type, ...toClient(t.x, t.y) })),
        peel: toClient(L.px, G.ov ? G.ov.y : L.peelY),
        oven: toClient(L.px, L.ovenBase - L.ovenC.mh * 0.5),
        customer: G.cust ? toClient(G.cust.x, G.cust.y - duckH(G.cust) * 0.7) : null,
        mini: G.mini ? (() => { const R = miniCard(), p = toClient(R.x, R.y); return { ...p, w: R.s * G.s, h: R.s * G.s, mood: G.mini.mood, hidden: tutOn() }; })() : null,
      };
    },
    // QA helpers (the gesture test still plays through the UI; these only seed state)
    playLog: () => playLog(),
    autoStep() { const S = SCENES[G.scene]; if (S && S.finish) S.finish(); },
    resetSave() { save = structuredClone(DEFAULT_SAVE); persist(); setCoins(); },
    seedCoins(n) { save.coins = n; persist(); setCoins(); },
    setLang: setUiLang, uiLang,
    // v5c creator / album QA hooks
    giveCoins(n) { save.coins += n; persist(); setCoins(); return save.coins; },
    setLook(o) { setLook(o || {}, true); return { ...save.look }; },
    getLook() { return { ...save.look }; },
    ownsLook,
    decorTotal: () => decorTotal(save), bonusTotal: () => bonusTotal(save), lookPerks: () => LOOK_PERKS,
    clearLevel(n) { save.days[n] = Math.max(save.days[n] || 0, 1); persist(); if (G.scene === "album") renderAlbum(); },
    setMet(id, n) { save.met[id] = n; persist(); if (G.scene === "album") renderAlbum(); },
    looks: () => LOOKS.map((i) => ({ id: i.id, kind: i.kind, price: i.price, tile: i.tile, shown: !i.tile || !!IMG[tileKey(i)] })),
    get lookTab() { return lookTab; },
    goto: (sc) => goto(sc),
    openIntro: (n) => openIntro(n), startDay: (n) => startDay(n), // batch 13 QA
    toOrder(i) { if (G.day) { G.day.i = i; goto("order"); } return G.day && G.day.orders.map((o) => o.cust + (o.guest ? "*" : "")); },
    unlockDays(n) { for (let k = 1; k < n; k++) save.days[k] = Math.max(save.days[k] || 0, 1); persist(); },
    reactionTier,
    // v5b hooks
    get tut() { return { visible: !$("#tut").classList.contains("hide"), key: G.tut?.key ?? null, off: save.tut.off, seen: save.tut.seen }; },
    getPerk, perks: () => ({ doughTol: getPerk("doughTol"), bakeWindow: getPerk("bakeWindow"), coinMult: getPerk("coinMult"), scoreBonusPct: getPerk("scoreBonusPct"), sauceSpeed: getPerk("sauceSpeed") }),
    quests() { const Q = quests(); return { day: Q.day, list: Q.list.map((q) => ({ id: q.id, type: q.type, params: q.params, target: q.target, prog: progressOf(Q, q), claimed: !!Q.claimed[q.id], text: questText(q)[0] })), chest: Q.chest }; },
    armMemory(qid) { G.memArm = { qid: qid || "test", previewS: null, recipe: null }; },
    migrate, levels: () => BOOK.levels.map((L) => ({ id: L.id, index: L.index, page: L.page, tier: L.tier, th: L.th, stars: L.stars, bake: L.bake, orders: dayDef(L.index).orders })),
    setToday(d) { todayOverride = d; },
    seedStars(n) { for (let k = 1; k <= DAY_COUNT && n > 0; k++) { const v = Math.min(3, n); save.days[k] = v; n -= v; } persist(); },
    totalStars,
    ordersFor(n) { const f = activeCorner(); return dayOrders(n, f ? f.id : null).map((o) => o.recipe); },
    zoneFor(n) { const D = withPerks(difficulty(dayDef(n))); return { bake: D.bake, width: +(D.bake[1] - D.bake[0]).toFixed(3), tol: +D.tol.toFixed(3) }; },
    // balance check: a "good player" (small, realistic errors) per step → order total, using the game's own scoring functions
    // no-perk "average player" check: every level must reach ≥1 star without shop items
    // loop r1: honest model of the level's pressure. One order of the real day (seed picks which), so topping
    // counts, special requests and the crisp window are the ones a player actually meets. "avg" ≈ 2.3× the errors of "good".
    scoreSim(n, m, seed = 1) {
      const d = dayDef(n), D = difficulty(d), Rn = rng(seed * 101 + n), j = (a) => (Rn() * 2 - 1) * a, avg = m === "avg", e = avg ? 2.3 : 1;
      const os = dayOrders(n), o = os[(seed - 1) % os.length], k = clamp(((d.difficulty ?? 10) - 10) / 55);
      const has = (t) => o.reqs.some((r) => r.type === t);
      const Z = { lo: D.bake[0], hi: D.bake[1] }; Z.clo = Z.lo + (Z.hi - Z.lo) * 0.6; Z.chi = Z.hi + 0.03;
      // bake: human timing error in SECONDS (late bias + spread; avg ≈ 0.1 s late ± up to 0.5 s, good ≈ 0.05 s ± 0.25 s),
      // so a faster needle = a bigger miss in bake units
      const target = has("crisp") ? (Z.clo + Z.hi) / 2 : (Z.lo + Z.hi) / 2, b = target + (0.05 * e + (j(0.25 * e) + j(0.25 * e)) / 2 * 1.4) * D.rate;
      // toppings: the exact count of every recipe topping; slips (one piece short / one extra) grow with the piece count
      const pieces = Object.values(o.need).reduce((a, v) => a + v, 0);
      let short = 0, extra = 0; const slipP = (avg ? 0.08 + 0.02 * k : 0.015 + 0.01 * k) * pieces;
      for (let q = 0; q < 3; q++) if (Rn() < slipP / 3) { if (Rn() < 0.5) short++; else extra++; }
      const top = clamp((pieces - short) / pieces - D.extraPen * extra);
      // special requests: crisp is judged from the simulated pull; others missed at a realistic rate (−12 each)
      const missP = avg ? 0.25 + 0.25 * k : 0.05 + 0.05 * k;
      let pen = 0; for (const r of o.reqs) { const ok = r.type === "crisp" ? b >= Z.clo && b <= Z.chi : Rn() >= missP; if (!ok) pen += REQ_PENALTY; }
      const p = { dough: doughScoreF(Math.abs(j(0.04 * e)), D.tol), sauce: sauceScoreF(0.95 - 0.03 * (e - 1) + j(0.03), (0.4 + Rn() * 0.6) * e, D), cheese: clamp((0.92 - 0.03 * (e - 1) + j(0.05)) / D.cheeseNeed),
        toppings: top, bake: bakeScoreF(b, Z, D), slice: sliceScoreF(4, 4, (0.25 + Rn() * 0.35) * e, (0.05 + Rn() * 0.08) * e, D) };
      let t = 0; for (const key in WEIGHTS) t += WEIGHTS[key] * p[key];
      return { total: Math.max(0, Math.round(t - pen)), parts: p, pen, reqs: o.reqs.map((r) => r.type), rate: D.rate };
    },
    shareBlob() { const u = renderShareCard().toDataURL("image/png"), b = new Blob([Uint8Array.from(atob(u.split(",")[1]), (ch) => ch.charCodeAt(0))], { type: "image/png" }); return { type: b.type, size: b.size }; },
  };
  window.__pond = window.__game; // v5c: same hooks under the studio's name
}

// polish-1202 (batch 9): the browser / phone Back button walks back through the game (sheet → screen → map → title) instead of leaving it
function wireHistory() {
  try { history.replaceState({ po: 1 }, ""); history.pushState({ po: 2 }, ""); } catch (e) { return; }
  const guard = () => { try { history.pushState({ po: 2 }, ""); } catch (e) { /* ignore */ } };
  window.addEventListener("popstate", () => {
    const ov = [...document.querySelectorAll(".modal:not(.hide), #intro:not(.hide)")].pop();
    if (ov) { guard(); if (ov.id === "namecard" && nameFirst) return; const x = ov.querySelector("#btn-in-back,#sup-x,#btn-sh-close,#btn-q-close,#btn-close,[id$='-close'],[id$='-x']"); if (x) x.click(); else show("#" + ov.id, false); return; }
    if (G.trans) { guard(); return; }
    const S = G.scene;
    if (S === "title") { history.back(); return; }
    guard();
    if (S === "creator") creatorBack(); else if (S === "shop") $("#btn-shop-back").click(); else if (S === "album") $("#al-back").click();
    else if (S === "cookbook") goto("title"); else if (S === "dayend" || S === "result") { /* use the buttons */ } else openSettings();
  });
}

// ── boot ───────────────────────────────────────────────────
export async function boot() {
  document.title = `${GAME_TITLE} — ${TAGLINE_TH}`;
  lockGestures();
  exposeHook();
  // preload every image behind a small loading card (no layout jank: nothing draws until all are decoded)
  const fill = $("#load-fill");
  await preload((p) => { fill.style.width = Math.round(p * 100) + "%"; });
  TOP_ORDER.forEach((t) => { G.toppingIcons[t] = imgURL("top-" + t); });
  wireUI(); wireHistory();
  applyNames();
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => setTimeout(resize, 200));
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
  // first touch anywhere unlocks WebAudio (iOS requires a user gesture)
  const unlock = () => { audio.unlock(); applySettings(); };
  ["pointerdown", "touchend", "click"].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));
  applySettings();
  applyMotion();
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", applyMotion);
  fxInit(IMG, () => parts.length);
  setCoins();
  // QA / demo debug params: ?debug=l20 (jump to level 20), ?debug=unlock (the L20 unlock moment), ?debug=all (open every level)
  const dbg = new URLSearchParams(location.search).get("debug");
  if (dbg === "l20" || dbg === "unlock" || dbg === "all") { for (let k = 1; k < DAY_COUNT; k++) save.days[k] = Math.max(save.days[k] || 0, dbg === "all" ? 1 : 2); }
  if (dbg === "unlock") { save.days[DAY_COUNT] = 0; delete save.days[DAY_COUNT]; G.cbAnim = { n: DAY_COUNT, then: () => kingPraise(() => openUnlock("royal")) }; save.days[DAY_COUNT] = 2; enterScene("cookbook"); }
  else if (dbg === "l20") { enterScene("cookbook"); setTimeout(() => openIntro(DAY_COUNT), 300); }
  else if (dbg === "all") enterScene("cookbook");
  else enterScene("title");
  const ld = $("#loading"); ld.classList.add("out"); setTimeout(() => ld.remove(), 400);
  requestAnimationFrame(frame);
}
