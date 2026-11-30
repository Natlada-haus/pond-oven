import { GAME_TITLE, TAGLINE_TH, TAGLINE_EN, VERSION, STORAGE_KEY, PAL, CHEF, STEPS, INSTR, WEIGHTS, BAKE, BG } from "./config.js";
import { TOPPINGS, TOP_ORDER, TOP_PITCH, RECIPES, CUSTOMERS, REQ_PENALTY, reqText, dayDef, dayOrders, DAY_COUNT, SHOP, DECOR_POS, firstDayOf, MODES, difficulty, dailyGoalFor, CORNERS } from "./content.js";
import { clamp, lerp, TAU, easeOutBack, easeInOutCubic, rng, spring, makeCanvas, rgba } from "./util.js";
import { renderPizza, drawFire, drawGlow, drawPeel, drawPlate, drawHeart, drawSparkle, drawRays, drawDuckSprite, drawToppingSprite, coverRect, ell, circ, rr } from "./art.js";
import { IMG, BOWL, preload, imgURL } from "./assets.js";
import { DAILY_GOALS } from "./content.js";
const DAILY_GOALS_BY_ID = Object.fromEntries(DAILY_GOALS.map((g) => [g.id, g]));
import { Audio } from "./audio.js";

const $ = (s) => document.querySelector(s);
const cv = $("#cv");
const ctx = cv.getContext("2d");
const stageEl = $("#stage");
const audio = new Audio();

// ── save ───────────────────────────────────────────────────
// v5 adds: days {n: bestStars}, best {n: bestTotal}, owned {itemId}, hat / plate (equipped), decorOff {itemId}
const DEFAULT_SAVE = { coins: 0, xp: 0, done: {}, served: 0, vol: 0.45, muted: false, music: true, haptics: true,
  days: {}, best: {}, owned: {}, hat: "hat-classic", plate: "plate-classic", decorOff: {},
  // v5b: mode easy|challenge, first-play tutorial {seen, off}, daily goal {date, id, prog, done}, corner = active festival id
  mode: "easy", tut: { seen: {}, off: false }, daily: null, corner: null, chefHi: false };
let save = structuredClone(DEFAULT_SAVE);
try {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) { const o = JSON.parse(raw); save = { ...structuredClone(DEFAULT_SAVE), ...o }; if (!o.tut) save.tut = { seen: {}, off: (o.served || 0) > 0 }; } // v5 players already know the steps
} catch (e) { /* private mode */ }
function persist() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
const unlockedDay = () => { let n = 1; while (save.days[n] >= 1) n++; return n; }; // next day opens with ≥1 star
const shopItem = (id) => SHOP.find((i) => i.id === id);
const owns = (id) => !!save.owned[id] || shopItem(id)?.price === 0;
const hatImg = () => { const it = shopItem(save.hat); return it && it.img ? IMG[it.img] : null; };
const plateKey = () => shopItem(save.plate)?.img || "plate";
const totalStars = () => Object.values(save.days).reduce((a, v) => a + (v || 0), 0);
const cornerOpen = (c) => totalStars() >= c.stars;
const activeCorner = () => { const c = CORNERS.find((k) => k.id === save.corner); return c && cornerOpen(c) ? c : null; };
// difficulty knobs of the day being played (mode is fixed when the day starts)
const DF = () => (G.day && G.day.diff) || difficulty(dayDef(1), "easy");
// ── v5b daily goal: one small goal per real calendar day (local date) ──
let todayOverride = null;
const todayStr = () => { if (todayOverride) return todayOverride; const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function daily() {
  const t = todayStr();
  if (!save.daily || save.daily.date !== t) { const g = dailyGoalFor(t, unlockedDay()); save.daily = { date: t, id: g.id, prog: 0, done: false }; persist(); }
  const g = DAILY_GOALS_BY_ID[save.daily.id] || dailyGoalFor(t, 1);
  return { ...save.daily, goal: g };
}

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
function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const ins = insets();
  const aw = vw - ins.l - ins.r, ah = vh - ins.t - ins.b;
  let s = aw / 390, H = ah / s;
  if (H < 640) { H = 640; s = ah / 640; }
  G.vw = vw; G.vh = vh; G.s = s; G.H = H;
  G.ox = ins.l + (aw - 390 * s) / 2; G.oy = ins.t + (ah - H * s) / 2;
  G.dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.width = Math.round(vw * G.dpr); cv.height = Math.round(vh * G.dpr);
  stageEl.style.height = H + "px";
  stageEl.style.transform = `translate(${G.ox}px, ${G.oy}px) scale(${s})`;
  // v5 safe area (stage px): buttons sit ≥ max(inset-bottom, 20px) + 12px above the screen bottom,
  // the HUD ≥ 10px below the safe-area top. The stage already starts below the top inset / ends above the bottom one.
  const sb = Math.max(14, (Math.max(ins.b, 20) + 12 - ins.b - Math.max(0, G.vh - G.oy - H * s - ins.b)) / s);
  const st = Math.max(8, (10 - Math.max(0, G.oy - ins.t)) / s);
  G.sb = sb; G.st = st;
  document.documentElement.style.setProperty("--sb", sb.toFixed(1) + "px");
  document.documentElement.style.setProperty("--st", st.toFixed(1) + "px");
  document.documentElement.style.setProperty("--s", s.toFixed(4));
  const L = G.L;
  L.W = 390; L.H = H;
  // play area between the instruction card (top) and the bowls / bottom bar
  const topY = st + 162, botY = sb + 168;
  L.px = 188; L.py = Math.round((topY + H - botY) / 2);
  L.R = Math.max(96, Math.min(122, Math.floor((H - botY - topY) / 2 - 4)));
  L.trayY = H - sb - 112;
  layoutTrays();
  // mini customer portrait (right edge, beside the pizza's upper half)
  L.miniFoot = L.py - L.R * 0.28; L.miniH = 92;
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
function bg(name) {
  if (G.bgs[name]) return G.bgs[name];
  const k = Math.min(G.dpr, 2);
  const c = makeCanvas(G.vw * k, G.vh * k), g = c.getContext("2d");
  g.setTransform(k * G.s, 0, 0, k * G.s, k * G.ox, k * G.oy);
  g.imageSmoothingQuality = "high";
  const L = G.L;
  if (name === "table") { const r = L.bgTable; g.drawImage(IMG["bg-table"], r.x, r.y, r.w, r.h); }
  else if (name === "shop") { const r = L.bgShop; g.drawImage(IMG["bg-shop"], r.x, r.y, r.w, r.h); }
  else if (name === "counter") { // counter + items layer, drawn over the customer
    const r = L.bgShop, im = IMG["bg-shop-front"];
    g.drawImage(im, r.x, r.toY(BG.shop.frontTop), im.width * r.k, im.height * r.k);
  } else if (name === "oven") { const r = L.bgOven; g.drawImage(IMG["bg-oven"], r.x, r.y, r.w, r.h); }
  else if (name === "dio") { // shop scene: whole shop as a diorama at the top + decor placed in it
    const r = L.bgShop; g.drawImage(IMG["bg-shop"], r.x, r.y, r.w, r.h);
    const d = L.bgDio; g.drawImage(IMG["bg-shop"], d.x, d.y, d.w, d.h);
  }
  if (name !== "counter") vignette(g, extents());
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
  if (parts.length > 400) parts.shift();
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
  return IMG[`${k}-${d.mood}`] || IMG[`${k}-neutral`] || IMG[`${k}-happy`];
}
const duckH = (d) => DUCK_H * d.scale;
function drawDuckS(c, d) {
  // waddle bob while walking, slow idle breathing otherwise; hop arc on happy
  const bob = d.walking ? Math.abs(Math.sin(d.walk)) * 6 : Math.sin(d.t * 2.4) * 1.2;
  const hopY = d.hop > 0 ? Math.sin((1 - d.hop / 0.45) * Math.PI) * 26 : 0;
  // fake blink = tiny vertical squash; quack = flap spring drives a quick stretch + wiggle
  const sq = d.sq + (d.walking ? 0 : Math.sin(d.t * 2.4) * 0.014) + d.blink * 0.018 - d.flap * 0.006 + (d.mood === "meh" ? 0.02 : 0);
  drawDuckSprite(c, duckImg(d), {
    x: d.x, y: d.y, h: duckH(d), lift: bob + hopY, sq, hat: d.look.sprite === "chef" ? hatImg() : null,
    tilt: d.tilt + Math.sin(d.t * 18) * d.mouth * 0.035 + (d.mood === "meh" ? -0.03 : 0),
  });
}
function quackDuck(d, happy = true) {
  d.mouth = 1; d.sqv += happy ? -3.5 : -1.5; d.flapV += happy ? 9 : 3;
  audio.quack(d.look.pitch || 1, happy);
}

// ── DOM helpers ────────────────────────────────────────────
const show = (id, on = true) => $(id).classList.toggle("hide", !on);
function animIn(el, cls = "in") { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
let toastTimer = 0;
function toast(th, en = "", kind = "good") {
  const el = $("#toast");
  $("#toast-th").textContent = th; $("#toast-en").textContent = en;
  el.className = kind; el.style.top = STEP_SCENES.includes(G.scene) ? "" : (G.st + 70) + "px"; animIn(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hide"), 950);
}
function setCoins(bump) {
  $("#coin-n").textContent = save.coins;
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
  $("#dots").innerHTML = STEPS.map((s, k) => `<span class="dot ${k < step ? "done" : k === step ? "cur" : ""}"><b>${s.th}</b><i>${s.en}</i></span>`).join("");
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
  const [th, en] = pick(def[kind] || def.good);
  $("#say-th").textContent = th; $("#say-en").textContent = en;
  const el = $("#say"); el.classList.remove("hide"); animIn(el);
  clearTimeout(sayTimer); sayTimer = setTimeout(() => el.classList.add("hide"), 2300);
  const m = G.mini;
  if (m) { m.mood = kind === "good" ? "happy" : kind === "oops" || kind === "spicy" ? "meh" : "neutral"; m.moodT = 1.8; quackDuck(m, kind === "good"); if (kind === "good") m.hop = 0.45; }
}

const starSVG = (on, cls = "star") => `<svg class="${cls}" viewBox="0 0 48 48"><path d="M24 4l6 13 14 1.5-10.5 9.5 3 14L24 35l-12.5 7 3-14L4 18.5 18 17z" fill="${on ? "#F2C45A" : "#E9D9BF"}" stroke="#6B3E2A" stroke-width="3" stroke-linejoin="round"/><path d="M17 19l4-1" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`;

// ── buttons: squash/overshoot + click sound ─────────────────
function wireBtn(id, fn) {
  const el = $(id);
  el.addEventListener("pointerdown", (e) => { e.stopPropagation(); el.classList.remove("pop"); el.classList.add("press"); audio.tap(); buzz(6); });
  const release = () => { if (el.classList.contains("press")) { el.classList.remove("press"); animIn(el, "pop"); } };
  el.addEventListener("pointerup", release);
  el.addEventListener("pointerleave", () => el.classList.remove("press"));
  el.addEventListener("pointercancel", () => el.classList.remove("press"));
  el.addEventListener("click", (e) => { e.stopPropagation(); fn(e); });
}

// ── transitions (storybook circle wipe) ─────────────────────
function goto(scene, wipe = true) {
  if (G.trans) return;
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
  title: ["#title-ui", "#hud"], map: ["#hud", "#map"], shop: ["#hud", "#shop"], dayend: ["#hud", "#dayend"],
  order: ["#hud"],
  dough: [...COOK, "#bottom"], sauce: [...COOK, "#bottom"], cheese: [...COOK, "#bottom"],
  toppings: [...COOK, "#bottom", "#tray-labels"], oven: COOK, slice: [...COOK, "#bottom"],
  serve: ["#hud"], result: ["#hud"],
};
const ALL_UI = ["#title-ui", "#hud", "#order", "#instr", "#bottom", "#tray-labels", "#btn-pull", "#bubble", "#btn-take", "#result", "#map", "#intro", "#dayend", "#shop", "#say"];
const STEP_SCENES = ["dough", "sauce", "cheese", "toppings", "oven", "slice"];

function enterScene(name) {
  G.scene = name; G.sceneT = 0; G.ptr = null;
  ALL_UI.forEach((id) => show(id, false));
  (UI_SETS[name] || []).forEach((id) => show(id, true));
  $("#btn-done").classList.remove("pulse");
  // coin pill opens the shop only from calm screens (never mid-pizza)
  $("#coins").classList.toggle("tappable", ["title", "map", "dayend"].includes(name));
  show("#timer", STEP_SCENES.includes(name) && !!(G.day && G.day.def.time));
  if (G.tut) tutHide();
  show("#chef-say", false);
  const S = SCENES[name];
  if (S && S.enter) S.enter();
  if (STEP_SCENES.includes(name)) tutShow(name);
}

function startCustomer() {
  const order = G.day.orders[G.day.i];
  const def = CUSTOMERS[order.cust];
  G.order = order;
  G.cust = makeDuck({ sprite: def.sprite, pitch: def.pitch }, 470, G.L.counterY + 72, 1.12);
  G.cust.def = def;
  G.cust.tx = CUST_X; G.cust.walking = true;
  fillBubble(def, order);
  layoutCustomer();
  layoutTrays();
  G.pizza = newPizza(save.served * 7 + 3);
  G.pizza.dirty = true;
  G.step = -1;
  G.score = null;
  G.lastSay = 0;
  drawFace(def);
  $("#o-name").textContent = `${def.th} · ${RECIPES[order.recipe].th}`;
  orderChips();
}

// Fix v3: the customer stands IN FRONT of the counter (no depth occlusion), whole body visible.
// Per viewport height: feet sit above the "Let's cook" button, the speech bubble sits above the hat,
// and on short phones the bubble scales down (CSS `scale`, origin bottom-centre) before the customer shrinks.
const CUST_X = 212, SERVE_CUST_X = 128, SERVE_PLATE_X = 282;
const BUB_TAIL = 18, BUB_GAP = 8;
function fillBubble(def, order) {
  const rec = RECIPES[order.recipe];
  $("#b-name").textContent = def.th; $("#b-role").textContent = `${def.roleTh} · ${def.en}`;
  $("#b-day").textContent = `ถาด ${G.day.i + 1}/${G.day.orders.length}`;
  const [th, en] = def.hello[(G.day.n + G.day.i) % def.hello.length];
  $("#b-line").textContent = th; $("#b-line-en").textContent = en;
  $("#rc-th").textContent = "พิซซ่า" + rec.th; $("#rc-en").textContent = rec.en;
  const items = Object.entries(order.need).map(([t, n]) => `<div class="rc-item"><img src="${G.toppingIcons[t]}" alt=""><b>×${n}</b><span>${TOPPINGS[t].th}</span></div>`);
  $("#rc-items").innerHTML = items.join("");
  $("#rc-reqs").innerHTML = order.reqs.map((r) => { const t = reqText(r); return `<div class="rq">${reqIcon(r)}<span>${t.th}<small>${t.en}</small></span></div>`; }).join("");
  $("#rc-reqs").classList.toggle("hide", !order.reqs.length);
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
  else { const cx = Math.min(390 - half + 10, Math.max(CUST_X, 18 + (IMG.chef.width / IMG.chef.height) * DUCK_H * 1.08 / 2 + 6 + half)); if (d.walking) d.tx = cx; else d.x = cx; }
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
    G.chef = makeDuck(CHEF, 195, G.H - 160, clamp((G.H - 170 - 300) / 190, 0.9, 1.45));
    $("#t-title").textContent = GAME_TITLE;
    $("#t-th").textContent = TAGLINE_TH;
    $("#t-sub").textContent = TAGLINE_EN;
    G.day = null; G.cust = null; G.order = null;
    syncSoundIcon();
    G.chefLine = save.chefHi ? 1 + Math.floor(Math.random() * 2) : 0; save.chefHi = true; persist();
    setTimeout(() => { if (G.scene === "title" && !G.trans) chefSay(G.chefLine); }, 900);
  },
  update(dt) { updateDuck(G.chef, dt); if (G.sceneT > 0.6 && Math.random() < dt * 0.25) quackDuckSilent(G.chef); },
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
    G.chef = makeDuck(CHEF, 18, G.H - G.sb + 104, 1.08); // peeks bottom-left, clear of the customer
    G.orderShown = false;
  },
  update(dt) {
    updateDuck(G.cust, dt); updateDuck(G.chef, dt);
    if (!G.orderShown && !G.cust.walking) {
      G.orderShown = true;
      quackDuck(G.cust, true);
      const b = $("#bubble");
      show("#bubble"); layoutCustomer(); animIn(b);
      setTimeout(() => { if (G.scene === "order") { show("#btn-take"); animIn($("#btn-take"), "pop"); } }, 450);
      burst("sparkle", G.cust.x, G.cust.y - duckH(G.cust) * 0.8, 6, 90, { max: 0.6 });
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
    burst("flour", p.x, p.y, 5, 70, { max: 0.6, size: 1 });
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
      if (pt.acc > 0.05) { pt.acc = 0; audio.squish(0.9 + P.dough * 0.3); buzz(5); emit("flour", p.x, p.y, { vx: (Math.random() - 0.5) * 60, vy: -30, max: 0.6, size: 0.8, drag: 2 }); }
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
  prog() { const cov = coverage(G.pizza.sauceGrid, covRad()); G.pizza.sauceCov = cov; setProgress(cov / 0.9, cov >= 0.5); if (cov >= 0.985 && !G.ptr) this.finish(); },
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
    if (r > d * 0.95) { P.spill += 0.04; if (Math.random() < 0.3) emit("drop", G.L.px + u * G.L.R, G.L.py + v * G.L.R, { vx: u * 60, vy: v * 60, max: 0.5, col: PAL.tomato, drag: 4 }); return; }
    const g = P.sauceCv.getContext("2d");
    const br = 0.15;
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
    if (len > 0.02) { audio.swish(); }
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
  down(p) { G.ptr = { ...p }; this.dab(toU(p).u, toU(p).v); audio.swish(); buzz(5); G.pizza.sqv += 0.8; this.prog(); },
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
    setProgress(x ? Math.min(cov / 0.85, 0.5 + P.cheese2 / 0.85 * 0.5) : cov / 0.85, cov >= 0.5);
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
        audio.sprinkle();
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
    if (at) drawCheeseBlock(c, at.x, at.y - 40, at.hint ? 0.6 : 1);
  },
  down(p) { G.ptr = { ...p, t0: G.t }; G.emitT = 0.03; buzz(5); },
  move(p) { if (G.ptr) { G.ptr.x = p.x; G.ptr.y = p.y; } },
  up() {
    // quick taps barely drop any cheese: remind the player it's press-and-hold
    if (G.ptr && G.t - G.ptr.t0 < 0.22 && (!G.holdHintT || G.t - G.holdHintT > 4)) { G.holdHintT = G.t; toast("กดค้างไว้นะ แล้วค่อยลาก", "Press and hold, then drag", "warn"); }
    G.ptr = null;
  },
};
function drawCheeseBlock(c, x, y, a) {
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-0.15 + Math.sin(G.t * 20) * (G.ptr ? 0.05 : 0));
  c.strokeStyle = PAL.outline; c.lineWidth = 3;
  c.fillStyle = "#F4D176";
  c.beginPath(); c.moveTo(-26, 12); c.lineTo(26, 12); c.lineTo(26, -6); c.lineTo(-10, -22); c.lineTo(-26, -6); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = "#F8E5AA"; c.beginPath(); c.moveTo(-26, -6); c.lineTo(-10, -22); c.lineTo(26, -6); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = "#E5B44D"; [[-14, 2, 4], [6, 4, 3], [16, -1, 2.5]].forEach(([hx, hy, hr]) => { circ(c, hx, hy, hr); c.fill(); });
  c.restore();
}

// TOPPINGS ────────
SCENES.toppings = {
  enter() { setInstr("toppings"); G.pizza.stage = "toppings"; G.pizza.shredA = 1; G.held = null; layoutTrays(); orderChips(); this.prog(); },
  prog() {
    const rec = G.order.need, cnt = toppingCounts();
    let m = 0, tot = 0, extra = 0, wrong = 0;
    for (const t in rec) { m += Math.min(cnt[t] || 0, rec[t]); tot += rec[t]; extra += Math.max(0, (cnt[t] || 0) - rec[t]); }
    for (const t in cnt) if (!(t in rec)) wrong += cnt[t];
    G.pizza.topStats = { m, tot, extra, wrong };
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
    // v5: off-recipe pieces left on the pizza clearly cost points (−15 each on the toppings part) and are listed on the result
    G.pizza.scores.toppings = clamp(st.m / st.tot - 0.07 * st.extra - 0.15 * st.wrong);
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
    L.trays.forEach((t, i) => {
      const needed = t.type in rec;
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
      } else if (G.order.reqs.some((r) => r.top === t.type || (r.type === "nospicy" && TOPPINGS[t.type].spicy))) {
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
    if (!(type in rec)) {
      emit("x", px, py, { max: 0.8 }); audio.error(); buzz([20, 40, 20]);
      const asked = G.order.reqs.find((r) => r.top === type || (r.type === "nospicy" && TOPPINGS[type].spicy));
      if (asked) toast(reqText(asked).th + "!", "The customer said no!", "warn");
      else toast("ไม่อยู่ในสูตร ลากออกนะ", "Not in the recipe · drag it off", "warn");
      say(TOPPINGS[type].spicy && hasReq("nospicy") ? "spicy" : "oops", true);
      setTimeout(() => { const ch = document.querySelector("#o-chips"); if (ch) animIn(ch, "shake"); }, 0);
    } else {
      const pitch = TOP_PITCH[type] || 1;
      audio.pop(pitch); audio.plink(pitch * (1 + Math.min(cnt[type], rec[type]) * 0.04)); buzz(10);
      burst("sparkle", px, py, 3, 60, { max: 0.45, size: 0.7 });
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
    G.chef = makeDuck(CHEF, 338, G.H - G.sb + 54, 0.95);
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
        ov.phase = "bake"; audio.thud(); audio.fireStart(); buzz(25); G.shake = 4;
        if (G.tut) tutHide();
        setTimeout(() => { if (G.scene === "oven" && G.ov.phase === "bake") tutShow("oven2"); }, 600);
        setInstr("oven2"); show("#btn-pull"); animIn($("#btn-pull"), "pop");
        burst("sparkle", L.px, mouthY, 8, 120, { max: 0.6, col: "#F5CF84" });
      }
    } else if (ov.phase === "bake") {
      const prev = P.bake;
      P.bake += BAKE.rate * dt;
      P.dirtyT = (P.dirtyT || 0) + dt; if (P.dirtyT > 0.06) { P.dirty = true; P.dirtyT = 0; }
      if (Math.random() < dt * 9) audio.crackle();
      if (prev < Z.lo && P.bake >= Z.lo) { audio.plink(1.5); buzz(12); toast(hasReq("crisp") ? "อีกนิดให้กรอบ…" : "ตอนนี้แหละ!", hasReq("crisp") ? "A bit more for crispy…" : "Now!"); }
      if (hasReq("crisp") && prev < Z.clo && P.bake >= Z.clo) { audio.plink(1.8); buzz(12); toast("กรอบแล้ว เอาออก!", "Crispy now!"); }
      if (prev < Z.hi && P.bake >= Z.hi) { audio.error(); toast("รีบเอาออก!", "Take it out!", "warn"); }
      if (P.bake > 0.55 && Math.random() < dt * 5) emit("steam", L.px + (Math.random() - 0.5) * 120, mouthY - 30, { vy: -40, vx: (Math.random() - 0.5) * 20, max: 1.4, size: 1 });
      if (P.bake > BAKE.burnt && Math.random() < dt * 8) emit("smoke", L.px + (Math.random() - 0.5) * 100, mouthY - 40, { vy: -50, vx: (Math.random() - 0.5) * 30, max: 1.6, size: 1 });
      if (P.bake >= BAKE.max) this.pull();
    } else if (ov.phase === "out") {
      ov.outT += dt;
      ov.y = lerp(mouthY, L.peelY, easeOutBack(clamp(ov.outT / 0.55)));
      // v4 quick win: hot pizza keeps steaming on the peel
      if (ov.outT > 0.35 && Math.random() < dt * 16) emit("steam", L.px + (Math.random() - 0.5) * L.R * 1.1, ov.y - 6 + (Math.random() - 0.5) * L.R * 0.4, { vy: -34 - Math.random() * 20, vx: (Math.random() - 0.5) * 12, max: 1.1 + Math.random() * 0.6, size: 0.8 + Math.random() * 0.5 });
      if (ov.outT > 1.5 && !ov.done) { ov.done = true; nextStep(); }
    }
  },
  pull() {
    const ov = G.ov, P = G.pizza, Z = bakeZone(); if (ov.phase !== "bake") return;
    ov.phase = "out"; ov.outT = 0; audio.fireStop(); audio.whoosh(); show("#btn-pull", false);
    const b = P.bake;
    const s = bakeScoreF(b, Z, DF());
    P.scores.bake = s;
    P.crispOk = b >= Z.clo && b <= Z.chi;
    P.dirty = true;
    const L = G.L, crisp = hasReq("crisp");
    if (s === 1) {
      ov.zone = "perfect"; audio.ding(); buzz([15, 40, 15, 40, 30]); setTimeout(() => burst("sparkle", L.px, L.peelY, 16, 200, { max: 0.9, size: 1.3 }), 300);
      if (crisp && !P.crispOk) toast("สุกดี แต่ยังไม่กรอบพิเศษ", "Good, but not extra crispy", "warn"); else toast(crisp ? "กรอบกำลังดี!" : "สุกกำลังดี!", crisp ? "Perfectly crispy!" : "PERFECT bake!");
    }
    else if (b < Z.lo) { ov.zone = "under"; toast("ยังไม่ค่อยสุกนะ", "A little underbaked", "warn"); audio.error(); }
    else if (b <= BAKE.burnt) { ov.zone = "over"; toast("เกรียมไปนิด…", "A bit overdone", "warn"); audio.error(); }
    else { ov.zone = "burnt"; toast("ไหม้แล้ว…", "Oops, burnt", "warn"); audio.error(); for (let i = 0; i < 8; i++) setTimeout(() => emit("smoke", L.px + (Math.random() - 0.5) * 120, L.peelY - 20, { vy: -60, max: 1.5 }), i * 80); }
    setTimeout(() => { if (G.scene === "oven") say(s === 1 && (!crisp || P.crispOk) ? "good" : "oops", true); }, 650);
    setTimeout(() => { for (let i = 0; i < 8; i++) emit("steam", L.px + (Math.random() - 0.5) * 140, L.peelY - 10, { vy: -50, vx: (Math.random() - 0.5) * 20, max: 1.5, size: 1.2 }); }, 450);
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
  // needle
  const nx = bx(P.bake);
  c.fillStyle = PAL.outline;
  c.beginPath(); c.moveTo(nx, y - h / 2 + 2); c.lineTo(nx - 9, y - h / 2 - 14); c.lineTo(nx + 9, y - h / 2 - 14); c.closePath(); c.fill();
  c.fillStyle = PAL.cream; c.strokeStyle = PAL.outline; c.lineWidth = 2.5;
  rr(c, nx - 3, y - h / 2 - 2, 6, h + 4, 3); c.fill(); c.stroke();
  const inPerfect = P.bake >= Z.lo && P.bake <= Z.hi;
  if (inPerfect) { c.strokeStyle = `rgba(92,194,169,${0.5 + Math.sin(G.t * 12) * 0.4})`; c.lineWidth = 4; rr(c, x0 - 10, y - h / 2 - 10, x1 - x0 + 20, h + 20, 18); c.stroke(); }
  c.restore();
}

// SLICE ───────────
SCENES.slice = {
  enter() { setInstr("slice"); G.pizza.stage = "slice"; G.pizza.dirty = true; G.trail = null; G.sliceFinished = false; G.sliceDoneT = 0; this.prog(); },
  prog() { const n = G.pizza.cuts.length, need = sliceCuts(); setProgress(n / need, n >= Math.min(2, need)); },
  update(dt) {
    const P = G.pizza;
    [P.squash, P.sqv] = spring(P.squash, P.sqv, 0, 300, 10, dt);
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
    if (G.trail) {
      const t = G.trail;
      c.save(); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 4; c.setLineDash([8, 7]); c.lineCap = "round";
      c.beginPath(); c.moveTo(t.x0, t.y0); c.lineTo(t.x1, t.y1); c.stroke(); c.restore();
      drawCutter(c, t.x1, t.y1, Math.atan2(t.y1 - t.y0, t.x1 - t.x0));
    } else if (P.cuts.length === 0) {
      const k = (G.t % 1.6) / 1.6;
      const a = -0.3;
      const x = L.px + Math.cos(a) * L.R * (-1.2 + k * 2.4), y = L.py + Math.sin(a) * L.R * (-1.2 + k * 2.4);
      c.save(); c.globalAlpha = Math.sin(k * Math.PI) * 0.8; drawCutter(c, x, y, a); c.restore();
    }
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
    P.cuts.push({ ang, off: off / L.R });
    audio.chop(); buzz(18); G.shake = 5; P.sqv += 1.2;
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
  return sliceScoreF(n, sliceCuts(), dev, avgOff, DF());
}
// ── v5b pure scoring helpers (shared by the game and the balance check hook) ──
function doughScoreF(dev, tol) { return clamp(1 - Math.max(0, dev - 0.03 * tol) / (0.27 * tol)); }
function sauceScoreF(cov, spill, D) { return clamp(clamp(cov / D.sauceNeed) - Math.min(0.3, spill * D.spill)); }
function bakeScoreF(b, Z, D) { return b < Z.lo ? clamp(1 - (Z.lo - b) / D.bakeUnder) : b <= Z.hi ? 1 : clamp(1 - (b - Z.hi) / D.bakeOver); }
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
    const total = Math.max(0, Math.round(base) - pen);
    const st = P.topStats || { m: 0, tot: 1 };
    const burnt = P.bake > bakeZone().hi + 0.06, raw = P.bake < bakeZone().lo - 0.25;
    const complete = st.m >= st.tot && !raw && P.cuts.length > 0;
    const tier = reactionTier(total, burnt, complete);
    let stars = total >= D.stars[2] ? 3 : total >= D.stars[1] ? 2 : total >= D.stars[0] ? 1 : 0;
    if (tier !== "happy") stars = Math.min(stars, 2);
    const fast = !!(D.time && G.cookT <= D.time);
    const coins = Math.round((5 + Math.round(total / 5) + (stars === 3 ? 5 : 0) + (fast ? 8 : 0)) * DF().coinK);
    const recId = G.order.recipe;
    const isNew = !save.done[recId];
    G.score = { parts: sub, total, stars, coins, isNew, tier, happy: tier === "happy", burnt, complete, reqs, pen, fast, time: Math.round(G.cookT || 0), off: P.offRecipe || {} };
    G.day.results.push({ cust: G.order.cust, recipe: recId, total, stars, coins, tier });
    save.done[recId] = true; save.coins += coins; save.served++;
    G.dailyDone = dailyTick({ served: 1, perfectBake: sc.bake === 1 ? 1 : 0, threeStar: stars === 3 ? 1 : 0, perfectDough: (sc.dough || 0) >= 0.95 ? 1 : 0,
      happy: tier === "happy" ? 1 : 0, exact: st.m >= st.tot && !st.extra && !st.wrong ? 1 : 0, six: reqs.some((q) => q.r.type === "slices" && q.r.n === 6 && q.ok) ? 1 : 0 });
    persist();
    G.cust.x = SERVE_CUST_X; G.cust.walking = false; G.cust.tilt = 0; G.cust.mood = "neutral";
    G.mini = null; show("#say", false);
    layoutCustomer();
    G.serveT = 0; G.reacted = false;
    G.chef = makeDuck(CHEF, 360, G.H - G.sb + 106, 1.05); // peeks bottom-right while the customer stands left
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
      for (let i = 0; i < Math.min(12, Math.round(s.coins / 3)); i++) {
        setTimeout(() => {
          emit("coinfly", SERVE_PLATE_X + (Math.random() - 0.5) * 60, L.counterY - 10, { tx: 330, ty: G.st + 26, max: 0.8 + Math.random() * 0.3 });
          audio.coin(i);
        }, i * 70);
      }
      setTimeout(() => setCoins(true), 900);
    }
    if (G.reacted && s.tier === "happy" && Math.random() < dt * 3) emit("heart", d.x + (Math.random() - 0.5) * 80, d.y - duckH(d) * 0.9, { vy: -50, vx: (Math.random() - 0.5) * 30, max: 1.4, size: 0.9 });
    if (Math.random() < dt * 4) emit("steam", SERVE_PLATE_X + (Math.random() - 0.5) * 50, L.counterY - 8, { vy: -40, max: 1.2, size: 0.8 });
    if (G.serveT > 2.3 && G.scene === "serve") goto("result", false);
  },
  draw(c) { shopDynamic(c); },
};

// RESULT ──────────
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
    $("#r-rib").textContent = s.isNew ? "สูตรใหม่!" : "เสิร์ฟแล้ว!";
    $("#r-rib-en").textContent = s.isNew ? "New recipe!" : "Served!";
    const [lth, len] = pick(def[s.tier]);
    $("#r-line").innerHTML = `<b>${def.th}:</b> “${lth}”<small>${len}</small>`;
    $("#r-name").innerHTML = `พิซซ่า${rec.th}<small>${rec.en}</small>`;
    $("#r-xp").textContent = `ถาด ${G.day.i + 1}/${G.day.orders.length}`;
    animIn($(".r-bubble")); animIn($("#r-xp"));
    $("#r-stars").innerHTML = [0, 1, 2].map((i) => starSVG(i < s.stars)).join("");
    [...document.querySelectorAll("#r-stars .star")].forEach((el, i) => setTimeout(() => { el.classList.add(i < s.stars ? "on" : "dim"); if (i < s.stars) { audio.star(i); buzz(10); } }, 500 + i * 260));
    $("#r-score").innerHTML = `คะแนน <b>${s.total}</b>/100 <span class="r-c"><i class="coin"></i>+${s.coins}</span>`;
    const lab = { dough: "แป้ง", sauce: "ซอส", cheese: "ชีส", toppings: "ท็อปปิ้ง", bake: "อบ", slice: "หั่น" };
    let html = Object.keys(WEIGHTS).map((k) => `<span>${lab[k]} <b>${Math.round(s.parts[k] * 100)}</b></span>`).join("");
    const extra = [];
    for (const t in s.off) extra.push(`<span class="bad"><img src="${G.toppingIcons[t]}" alt="">นอกสูตร ${TOPPINGS[t].th} ×${s.off[t]}</span>`);
    s.reqs.forEach((q) => extra.push(`<span class="${q.ok ? "ok" : "bad"}">${reqIcon(q.r)}${reqText(q.r).th} ${q.ok ? "✓" : `✗ −${REQ_PENALTY}`}</span>`));
    if (s.burnt) extra.push(`<span class="bad">ไหม้ · Burnt</span>`);
    if (G.day.def.time) extra.push(`<span class="${s.fast ? "ok" : ""}">⏱ ${s.time} วิ${s.fast ? " · โบนัส +8" : ` (เป้า ${G.day.def.time})`}</span>`);
    if (extra.length) html += `<div class="r-extra">${extra.join("")}</div>`;
    $("#r-break").innerHTML = html;
    show("#btn-retry", s.stars <= 2);
    if (G.dailyDone) { const g = G.dailyDone; G.dailyDone = null; setTimeout(() => { if (G.scene === "result") { toast("ภารกิจวันนี้สำเร็จ!", `Daily goal done · +${g.coins} coins`); audio.fanfare(true); setCoins(true); } }, 1600); }
    const last = G.day.i + 1 >= G.day.orders.length;
    $("#btn-next").innerHTML = last ? "สรุปวัน<small>Day summary</small>" : "ถาดต่อไป<small>Next order</small>";
    G.resPop = 0;
    audio.fanfare(s.total >= 60);
    setTimeout(() => { if (G.scene === "result") quackDuck(G.cust, s.tier === "happy"); }, 300);
  },
  update(dt) {
    G.resPop = Math.min(1, G.resPop + dt * 2.2);
    updateDuck(G.cust, dt);
    const L = G.L;
    if (Math.random() < dt * 2.5) { const a = Math.random() * TAU; emit("sparkle", 195 + Math.cos(a) * L.resR * 1.3, L.resY + Math.sin(a) * L.resR * 1.1, { max: 0.9, size: 1 }); }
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
    drawRays(c, 195, L.resY, pr * 1.04, pr * 1.04 + 56 * pop, G.t, 16, "rgba(244,209,118,.55)");
    c.save(); c.translate(195, L.resY); c.scale(pop, pop); c.translate(-195, -L.resY);
    drawPlate(c, 195, L.resY + 4, pr, 1, true, plateKey());
    drawSliced(c, 195, L.resY, (L.resR * pk) / L.R, 1);
    c.restore();
  },
};

// ── v5: Day map ───────────────────────────────────────────
const faceCache = {};
function faceURL(id) { // head crop of a customer as a small data URL (map / intro / day end)
  if (faceCache[id]) return faceCache[id];
  const def = CUSTOMERS[id], im = IMG[def.sprite + "-happy"]; if (!im) return "";
  const c = makeCanvas(96, 96), g = c.getContext("2d"), [cx, cy, sz] = def.face;
  g.imageSmoothingQuality = "high"; g.drawImage(im, cx - sz / 2, cy - sz / 2, sz, sz, 0, 0, 96, 96);
  return (faceCache[id] = c.toDataURL());
}
const dayStarsTotal = (d) => d.stars.map((v) => v * d.orders); // day-total thresholds for 1/2/3 stars
const LOCK_SVG = '<svg viewBox="0 0 24 24" width="22" height="22"><rect x="5" y="10" width="14" height="10" rx="3" fill="#E9D9BF" stroke="#6B3E2A" stroke-width="2"/><path d="M8 10V8a4 4 0 0 1 8 0v2" fill="none" stroke="#6B3E2A" stroke-width="2"/></svg>';
SCENES.map = {
  enter() {
    const open = unlockedDay(), last = Math.max(DAY_COUNT, open);
    const cards = [];
    for (let n = 1; n <= last; n++) {
      const d = dayDef(n), locked = n > open, st = save.days[n] || 0, tot = dayStarsTotal(d);
      const face = d.intro ? `<img class="dc-face" src="${faceURL(d.intro)}" alt="">` : "";
      cards.push(`<button class="day-card${locked ? " locked" : ""}${n === open ? " cur" : ""}" data-n="${n}">
        <span class="dc-num">${n}</span>
        <span class="dc-txt"><b>${d.th}</b><small>Day ${n} · ${d.en}</small><span class="dc-goal">เสิร์ฟ ${d.orders} ถาด · เป้า ${tot[0]} คะแนน</span></span>
        ${face}<span class="dc-stars">${locked ? LOCK_SVG : [0, 1, 2].map((i) => starSVG(i < st, "mstar")).join("")}</span></button>`);
    }
    const list = $("#map-list");
    list.innerHTML = cards.join("");
    syncModeUI();
    $("#map-daily").innerHTML = dailyHTML(false);
    list.querySelectorAll(".day-card").forEach((el) => el.addEventListener("click", () => {
      const n = +el.dataset.n;
      audio.tap(); buzz(6);
      if (n > unlockedDay()) { toast("ได้ 1 ดาวในวันก่อนหน้าก่อนนะ", "Get 1 star on the day before", "warn"); return; }
      openIntro(n);
    }));
    requestAnimationFrame(() => { const cur = list.querySelector(".cur"); if (cur) list.scrollTop = Math.max(0, cur.offsetTop - list.clientHeight / 2 + cur.offsetHeight / 2); });
    G.chef = makeDuck(CHEF, 330, G.H + 80, 1); G.cust = null;
  },
  update(dt) { updateDuck(G.chef, dt); },
  draw(c) { shopDynamic(c); veil(c, 0.3); },
};
function veil(c, a) { const e = extents(); c.fillStyle = `rgba(250,232,205,${a})`; c.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0); }
function openIntro(n) {
  const d = dayDef(n), tot = dayStarsTotal(d), prev = n > 1 ? dayDef(n - 1) : null;
  $("#in-rib").innerHTML = `วันที่ ${n}<small>Day ${n} · ${MODES[save.mode].en}</small>`;
  $("#in-title").innerHTML = `${d.th}<small>${d.en}</small>`;
  $("#in-story").innerHTML = `<b>เชฟปัง:</b> “${d.story[0]}”<small>${d.story[1]}</small>`;
  $("#in-goal").innerHTML = `เป้าหมาย: เสิร์ฟ ${d.orders} ถาด<small>Goal: serve ${d.orders} pizzas${d.time ? ` · bonus coins under ${d.time}s` : ""}</small>`;
  $("#in-stars").innerHTML = tot.map((v, i) => `<span>${[0, 1, 2].map((k) => starSVG(k <= i, "mstar")).join("")}<b>${v}</b></span>`).join("");
  const nw = [];
  if (d.intro) nw.push(`<span><img class="dc-face" src="${faceURL(d.intro)}" alt="">ลูกค้าใหม่ ${CUSTOMERS[d.intro].th}</span>`);
  const newTops = prev ? d.tops.filter((t) => !prev.tops.includes(t)) : [];
  if (newTops.length) nw.push(`<span>${newTops.map((t) => `<img src="${G.toppingIcons[t]}" alt="">`).join("")}ของใหม่ ${newTops.map((t) => TOPPINGS[t].th).join(" ")}</span>`);
  const newReqs = prev ? d.reqs.filter((t) => !prev.reqs.includes(t)) : d.reqs;
  newReqs.forEach((t) => { const r = t === "slices" ? { type: t, n: 6 } : t === "nox" ? { type: t, top: "onion" } : { type: t }; nw.push(`<span>${reqIcon(r)}คำขอใหม่ ${t === "nox" ? "ไม่ใส่บางอย่าง" : reqText(r).th}</span>`); });
  if (d.time && !(prev && prev.time)) nw.push(`<span>⏱ โบนัสเวลา (ไม่บังคับ)</span>`);
  $("#in-new").innerHTML = nw.join("");
  $("#in-new").classList.toggle("hide", !nw.length);
  G.introDay = n;
  show("#intro"); animIn($(".intro-card"));
}
function startDay(n) {
  const def = dayDef(n), fest = activeCorner();
  G.day = { n, def, orders: dayOrders(n, fest ? fest.id : null), i: 0, results: [], mode: save.mode, diff: difficulty(def, save.mode) };
  show("#intro", false);
  goto("order");
}

// ── v5: Day complete ───────────────────────────────────────
SCENES.dayend = {
  enter() {
    const D = G.day, d = D.def, tot = dayStarsTotal(d);
    const total = D.results.reduce((a, r) => a + r.total, 0), earned = D.results.reduce((a, r) => a + r.coins, 0);
    const stars = tot.filter((v) => total >= v).length;
    const prev = save.days[D.n] || 0, wasOpen = unlockedDay();
    const bonus = Math.max(0, stars - prev) * 10;
    save.days[D.n] = Math.max(prev, stars); save.best[D.n] = Math.max(save.best[D.n] || 0, total); save.coins += bonus;
    persist(); setCoins(bonus > 0);
    G.dayResult = { n: D.n, total, stars, bonus, earned };
    $("#de-rib").innerHTML = `จบวันที่ ${D.n}!<small>Day ${D.n} done</small>`;
    $("#de-stars").innerHTML = [0, 1, 2].map((i) => starSVG(i < stars)).join("");
    [...document.querySelectorAll("#de-stars .star")].forEach((el, i) => setTimeout(() => { el.classList.add(i < stars ? "on" : "dim"); if (i < stars) audio.star(i); }, 400 + i * 260));
    $("#de-total").innerHTML = `คะแนนรวม <b>${total}</b><small>${tot.map((v, i) => `${"★".repeat(i + 1)} ${v}`).join(" · ")}</small>`;
    const lines = [["ไม่เป็นไรนะ ลองอีกครั้งกัน เชฟเชื่อว่าทำได้!", "That's okay, let's try again!"], ["ผ่านแล้ว! วันต่อไปเปิดแล้วนะ", "Day cleared! The next day is open."],
      ["เก่งมาก! ลองเก็บ 3 ดาวไหม", "Great! Try for 3 stars?"], ["สุดยอดเลยเชฟ! ลูกค้าติดใจทุกคน", "Amazing! Every customer loved it."]];
    $("#de-line").innerHTML = `<b>เชฟปัง:</b> “${lines[stars][0]}”<small>${lines[stars][1]}</small>`;
    $("#de-list").innerHTML = D.results.map((r) => `<div class="de-row"><img class="dc-face" src="${faceURL(r.cust)}" alt=""><span>พิซซ่า${RECIPES[r.recipe].th}</span><b>${r.total}</b><span class="dc-stars">${[0, 1, 2].map((i) => starSVG(i < r.stars, "mstar")).join("")}</span></div>`).join("");
    $("#de-coins").innerHTML = `<i class="coin"></i>+${earned}${bonus ? ` <span>โบนัสดาว +${bonus}</span>` : ""}`;
    const opened = unlockedDay() > wasOpen ? unlockedDay() : 0;
    const nd = opened ? dayDef(opened) : null;
    $("#de-new").innerHTML = opened ? `<span>เปิดวันที่ ${opened} แล้ว!</span>${nd.intro ? `<img class="dc-face" src="${faceURL(nd.intro)}" alt=""><span>${CUSTOMERS[nd.intro].th}กำลังมา</span>` : ""}` : "";
    $("#de-new").classList.toggle("hide", !opened);
    show("#btn-de-next", stars >= 1 || (save.days[D.n] || 0) >= 1);
    $("#btn-de-retry").classList.toggle("mint", stars === 0); $("#btn-de-retry").classList.toggle("cream", stars > 0);
    $("#btn-de-retry").innerHTML = stars <= 2 ? "ลองใหม่ให้ดีขึ้น<small>Try for more ★</small>" : "เล่นอีกครั้ง<small>Retry</small>";
    $("#de-daily").innerHTML = dailyHTML(true);
    audio.fanfare(stars >= 1);
    G.chef = makeDuck(CHEF, 330, G.H + 80, 1); G.cust = null; G.mini = null;
  },
  update(dt) { updateDuck(G.chef, dt); if (Math.random() < dt * 2) emit("sparkle", Math.random() * 390, G.st + 40 + Math.random() * 200, { max: 0.9, size: 1 }); },
  draw(c) { shopDynamic(c); veil(c, 0.3); },
};

// ── v5: Coin shop (cosmetics only, coins only) ─────────────
let shopTab = "hat";
const classicHatURL = () => {
  if (faceCache.hat) return faceCache.hat;
  const c = makeCanvas(130, 95), g = c.getContext("2d"); g.drawImage(IMG.chef, 90, 0, 260, 190, 0, 0, 130, 95);
  return (faceCache.hat = c.toDataURL());
};
function renderShop() {
  document.querySelectorAll("#shop-tabs .tab").forEach((t) => t.classList.toggle("on", t.dataset.k === shopTab));
  if (shopTab === "corner") {
    $("#shop-grid").innerHTML = `<div class="corner-head">ดาวทั้งหมด ★ ${totalStars()} · เก็บดาวเพื่อเปิดมุมใหม่<small>Total stars unlock free corners & festivals</small></div>` + cornerCards();
    $("#shop-grid").querySelectorAll(".buy.corner").forEach((b) => b.addEventListener("click", () => cornerAction(b.dataset.c)));
    return;
  }
  const items = SHOP.filter((it) => it.kind === shopTab && (it.price === 0 || !it.img || IMG[it.img]));
  const card = (it) => {
    const own = owns(it.id);
    const on = it.kind === "decor" ? own && !save.decorOff[it.id] : save[it.kind] === it.id;
    const src = it.img ? imgURL(it.img) : classicHatURL();
    let btn;
    if (!own) btn = `<button class="buy${save.coins < it.price ? " poor" : ""}" data-id="${it.id}"><i class="coin"></i>${it.price}</button>`;
    else if (on) btn = `<button class="buy on" data-id="${it.id}">${it.kind === "decor" ? "วางอยู่" : "ใช้อยู่"} ✓</button>`;
    else btn = `<button class="buy use" data-id="${it.id}">${it.kind === "decor" ? "วางในร้าน" : "ใช้"}</button>`;
    return `<div class="it${own ? " owned" : ""}${on ? " on" : ""}"><img src="${src}" alt=""><b>${it.th}</b><small>${it.en}</small>${btn}</div>`;
  };
  // one non-functional teaser (no purchase flow)
  const teaser = `<div class="it teaser"><span class="tz-lock">${LOCK_SVG}</span><b>ชุดตกแต่งพิเศษ</b><small>Special sets</small><span class="soon">เร็ว ๆ นี้</span></div>`;
  $("#shop-grid").innerHTML = items.map(card).join("") + teaser;
  $("#shop-grid").querySelectorAll(".buy").forEach((b) => b.addEventListener("click", () => shopAction(b.dataset.id)));
}
function shopAction(id) {
  const it = shopItem(id); if (!it) return;
  audio.tap(); buzz(6);
  if (!owns(id)) {
    if (save.coins < it.price) { toast("เหรียญยังไม่พอนะ", "Not enough coins", "warn"); audio.error(); return; }
    save.coins = Math.max(0, save.coins - it.price); save.owned[id] = true;
    if (it.kind === "decor") delete save.decorOff[id]; else save[it.kind] = id;
    persist(); setCoins(true); audio.fanfare(true); toast("ได้ของใหม่แล้ว!", "Bought!");
    for (let i = 0; i < 14; i++) emit("sparkle", 195 + (Math.random() - 0.5) * 200, G.L.bgDio.toY(700) + (Math.random() - 0.5) * 160, { max: 0.9, size: 1.2 });
    if (it.kind === "hat" && G.chef) { G.chef.hop = 0.45; quackDuck(G.chef, true); }
  } else if (it.kind === "decor") { if (save.decorOff[id]) delete save.decorOff[id]; else save.decorOff[id] = true; persist(); }
  else { save[it.kind] = id; persist(); if (it.kind === "hat" && G.chef) { G.chef.hop = 0.45; quackDuck(G.chef, true); } }
  G.bgs = {};
  renderShop();
}
SCENES.shop = {
  enter() {
    const L = G.L;
    $(".shop-panel").style.top = Math.round(L.bgDio.toY(905)) + "px";
    G.chef = makeDuck(CHEF, 195, L.bgDio.toY(1010), (L.bgDio.toY(1010) - L.bgDio.toY(560)) / DUCK_H);
    G.cust = null;
    renderShop();
  },
  update(dt) { updateDuck(G.chef, dt); if (G.sceneT > 0.6 && Math.random() < dt * 0.25) quackDuckSilent(G.chef); },
  draw(c) {
    const r = G.L.bgDio;
    drawFestival(c);
    drawDecor(c, r, "back"); drawDecor(c, r, "front");
    drawDuckS(c, G.chef);
  },
  down(p) { const ch = G.chef; if (Math.abs(p.x - ch.x) < 60 && p.y < ch.y && p.y > ch.y - duckH(ch)) { quackDuck(ch, true); ch.hop = 0.45; burst("heart", ch.x, ch.y - duckH(ch) * 0.8, 3, 90, { max: 1.1, g: -40 }); } },
};
// owned decor drawn into the painted shop. back = wall / ceiling items, front = floor items (in front of the counter)
function drawDecor(c, r, layer) {
  for (const id in DECOR_POS) {
    if (!save.owned[id] || save.decorOff[id]) continue;
    const it = shopItem(id), im = it && IMG[it.img], P = DECOR_POS[id]; if (!im) continue;
    const front = id === "decor-lemon" || id === "decor-stool";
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
  drawGlow(c, O.x, O.y, O.r * 1.5, 0.3 + Math.sin(G.t * 9) * 0.05 + Math.sin(G.t * 15.7) * 0.04, "236,150,90");
  BG.shop.lamps.forEach(([x, y], i) => drawGlow(c, B.toX(x), B.toY(y), 70 * B.k * 1.6, 0.2 + Math.sin(G.t * 1.3 + i) * 0.04));
  BG.shop.bulbs.forEach(([x, y], i) => drawGlow(c, B.toX(x), B.toY(y), 15, 0.35 + Math.sin(G.t * 2 + i * 1.7) * 0.22));
  c.restore();
  drawFire(c, O.x, O.y + O.r * 0.35, O.r * 0.35, O.r * 0.55, G.t, 0.55);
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
function tutShow(key) {
  if (save.tut.off || save.tut.seen[key]) return;
  save.tut.seen[key] = true; persist();
  G.tut = { key, touched: false, t: 0 };
  $("#tut-th").textContent = TUT[key][0]; $("#tut-en").textContent = TUT[key][1];
  const el = $("#tut"), ins = $("#instr");
  show("#tut");
  // sit in free table space: below the pizza (above the progress bar) — except toppings (bowls there) and oven
  const L = G.L, h = el.offsetHeight, below = L.py + L.R * 1.12, barTop = G.H - G.sb - 64;
  if (["toppings", "oven", "oven2"].includes(key) || barTop - below < h) el.style.top = Math.round(ins.offsetTop + ins.offsetHeight + 8) + "px";
  else el.style.top = Math.round(Math.max(below, barTop - h - 6)) + "px";
  animIn(el);
}
function tutHide() { G.tut = null; show("#tut", false); }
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
  else if (T.key === "slice") { const k = loop(1.6), an = -0.3, d = L.R * (-1.15 + 2.3 * easeInOutCubic(k)); p = { x: L.px + Math.cos(an) * d, y: L.py + Math.sin(an) * d }; a = Math.sin(k * Math.PI) * 0.7 + 0.3;
    c.save(); c.globalAlpha = 0.6 * a; c.strokeStyle = "#fff"; c.lineWidth = 4; c.setLineDash([8, 7]); c.beginPath(); c.moveTo(L.px - Math.cos(an) * L.R * 1.15, L.py - Math.sin(an) * L.R * 1.15); c.lineTo(p.x, p.y); c.stroke(); c.restore(); }
  if (!p) return;
  drawHand(c, p.x, p.y, a, press);
  if (label) { c.save(); c.font = '700 17px "KabKab Rounded", system-ui'; c.textAlign = "center"; c.lineWidth = 5; c.strokeStyle = "#FFF3DC"; c.fillStyle = PAL.mint; c.strokeText(label, p.x, p.y - 22); c.fillText(label, p.x, p.y - 22); c.restore(); }
}

// ── v5b: Chef Pang's opening line on the title (speech bubble + gentle quack, Thai first) ──
const CHEF_LINES = [
  ["สวัสดีจ้า! ฉันเชฟปัง วันนี้มาอบพิซซ่าให้เพื่อน ๆ ริมบึงกันนะ", "Hi! I'm Chef Pang. Let's bake for our pond friends!"],
  ["เตาอุ่นแล้ว! พร้อมทำพิซซ่ากันหรือยัง", "The oven is warm! Ready to cook?"],
  ["ก๊าบ ๆ วันนี้ลูกค้ารออยู่เต็มเลย", "Quack! Lots of customers today."],
];
function chefSay(i) {
  const [th, en] = CHEF_LINES[i % CHEF_LINES.length], ch = G.chef; if (!ch) return;
  $("#chef-th").textContent = th; $("#chef-en").textContent = en;
  const el = $("#chef-say");
  show("#chef-say");
  el.style.top = Math.round(Math.max(G.st + 196, ch.y - duckH(ch) * 0.98 - el.offsetHeight - 4)) + "px"; // above the hat, beside it
  animIn(el);
  quackDuck(ch, true); ch.hop = 0.35;
}

// ── v5b: modes ──
function syncModeUI() {
  document.querySelectorAll(".mt").forEach((b) => b.classList.toggle("on", b.dataset.m === save.mode));
  document.querySelectorAll(".mode-note").forEach((n) => { n.textContent = save.mode === "challenge" ? "ช่องอบพอดีแคบลง วัดแป้ง/ซอส/หั่นละเอียดขึ้น · เหรียญ ×1.25" : "สบาย ๆ ช่องอบกว้าง · เหมาะกับเด็ก ๆ"; });
}
function setMode(m) {
  if (!MODES[m] || m === save.mode) { syncModeUI(); return; }
  save.mode = m; persist(); syncModeUI(); audio.plink(); buzz(8);
  toast(m === "challenge" ? "โหมดท้าทาย!" : "โหมดง่าย", m === "challenge" ? "Challenge mode" : "Easy mode");
}

// ── v5b: daily goal ──
function dailyTick(stats) {
  const d = daily(); if (d.done) return null;
  save.daily.prog = Math.min(d.goal.n, d.prog + (stats[d.goal.stat] || 0));
  if (save.daily.prog >= d.goal.n) { save.daily.done = true; save.coins += d.goal.coins; return d.goal; }
  return null;
}
function dailyHTML(compact) {
  const d = daily(), g = d.goal, pct = Math.round((d.prog / g.n) * 100);
  return `<div class="dg${d.done ? " done" : ""}${compact ? " compact" : ""}"><span class="dg-ico">${d.done ? "✓" : "☀"}</span>
    <span class="dg-txt"><b>ภารกิจวันนี้: ${g.th}</b><small>Today's goal · ${g.en}</small><span class="dg-bar"><i style="width:${pct}%"></i></span></span>
    <span class="dg-rw">${d.done ? "สำเร็จ!" : `${d.prog}/${g.n}`}<em><i class="coin"></i>+${g.coins}</em></span></div>`;
}

// ── v5b: star-unlocked corners / festivals ──
function cornerCards() {
  const ts = totalStars();
  return CORNERS.map((c) => {
    const open = ts >= c.stars, on = save.corner === c.id && open;
    const ico = c.id === "lantern" && IMG["decor-1"] ? `<img src="${imgURL("decor-1")}" alt="">` : `<span class="snow-ico">❄</span>`;
    const btn = !open ? `<span class="need">${LOCK_SVG}★ ${ts}/${c.stars}</span>` : `<button class="buy corner${on ? " on" : " use"}" data-c="${c.id}">${on ? "เปิดอยู่ ✓" : "เปิดมุมนี้"}</button>`;
    return `<div class="it wide${open ? " owned" : " locked"}${on ? " on" : ""}">${ico}<span class="cw"><b>${c.th}</b><small>${c.en} · ปลดล็อกที่ ★${c.stars}</small><span class="csub">${c.sub}</span></span>${btn}</div>`;
  }).join("");
}
function cornerAction(id) {
  audio.tap(); buzz(6);
  save.corner = save.corner === id ? null : id; persist();
  if (save.corner) { toast("เปิดมุมพิเศษแล้ว!", "Corner on!"); audio.fanfare(true); for (let i = 0; i < 14; i++) emit("sparkle", 195 + (Math.random() - 0.5) * 240, G.st + 80 + Math.random() * 120, { max: 0.9, size: 1.2 }); }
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
    if (G.mini) { updateDuck(G.mini, dt); if (G.mini.moodT > 0 && (G.mini.moodT -= dt) <= 0) G.mini.mood = "neutral"; }
    if (G.day && G.day.def.time) { const n = Math.floor(G.cookT); if (n !== G.timerN) { G.timerN = n; $("#timer-n").textContent = n + "/" + G.day.def.time; $("#timer").classList.toggle("late", n > G.day.def.time); } }
  }
  updateParts(dt);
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
  const bgName = { title: "shop", order: "shop", serve: "shop", result: "shop", map: "shop", dayend: "shop", shop: "dio", oven: "oven" }[sc] || "table";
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
  drawTrans(ctx);
}
// v5: the customer keeps watching while you cook — small sprite at the right edge, beside the pizza's upper half
function drawMini(c) {
  const L = G.L, m = G.mini, im = duckImg(m); if (!im) return;
  const h = L.miniH, w = h * im.width / im.height;
  m.scale = h / DUCK_H; m.x = 390 - w / 2 - 2; m.y = L.miniFoot;
  c.save(); c.fillStyle = "rgba(255,243,220,.35)"; ell(c, m.x, m.y - 2, w * 0.5, 7); c.fill(); c.restore();
  drawDuckS(c, m);
  const pos = Math.round(w) + "," + Math.round(G.H - (m.y - h + 6));
  if (pos !== G.sayPos) { G.sayPos = pos; const el = $("#say"); el.style.right = Math.round(w + 2) + "px"; el.style.bottom = Math.round(G.H - (m.y - h + 6)) + "px"; }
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
  show("#btn-tomap", !!G.day || ["shop", "dayend"].includes(G.scene));
  syncModeUI();
  $("#mode-set-note").textContent = STEP_SCENES.includes(G.scene) || ["order", "serve", "result"].includes(G.scene) ? "เปลี่ยนโหมดแล้วจะใช้กับวันถัดไป · applies from the next day" : "";
  audio.fireStop();
}
function closeSettings() {
  show("#settings", false); G.paused = false;
  if (G.scene === "oven" && G.ov && G.ov.phase === "bake") audio.fireStart();
}
function leaveTo(scene) { closeSettings(); audio.fireStop(); show("#sharebox", false); G.mini = null; goto(scene); }
function wireUI() {
  wireBtn("#btn-start", () => { audio.unlock(); goto("map"); });
  wireBtn("#btn-sound", () => { save.muted = !save.muted; persist(); applySettings(); if (!save.muted) audio.plink(); });
  wireBtn("#btn-take", () => { show("#bubble", false); show("#btn-take", false); G.step = 0; goto("dough"); });
  wireBtn("#btn-done", () => { const S = SCENES[G.scene]; if (S && S.finish) S.finish(); });
  wireBtn("#btn-pull", () => SCENES.oven.pull());
  wireBtn("#btn-next", () => { if (G.day.i + 1 < G.day.orders.length) { G.day.i++; goto("order"); } else goto("dayend"); });
  wireBtn("#btn-share", () => openShare());
  wireBtn("#btn-share-close", () => show("#sharebox", false));
  wireBtn("#btn-share-go", () => doShare());
  wireBtn("#btn-gear", () => openSettings());
  wireBtn("#coins", () => { if ($("#coins").classList.contains("tappable")) { G.shopBack = G.scene; goto("shop"); } });
  wireBtn("#btn-shop-t", () => { G.shopBack = "title"; goto("shop"); });
  wireBtn("#btn-shop-m", () => { G.shopBack = "map"; goto("shop"); });
  wireBtn("#btn-shop-back", () => goto(G.shopBack === "title" ? "title" : "map"));
  wireBtn("#btn-map-home", () => goto("title"));
  wireBtn("#btn-in-back", () => show("#intro", false));
  wireBtn("#btn-in-go", () => startDay(G.introDay));
  wireBtn("#btn-de-map", () => goto("map"));
  wireBtn("#btn-de-retry", () => startDay(G.day.n));
  wireBtn("#btn-de-next", () => { const n = G.day.n + 1; goto("map"); setTimeout(() => openIntro(n), 450); });
  document.querySelectorAll("#shop-tabs .tab").forEach((t) => t.addEventListener("click", () => { shopTab = t.dataset.k; audio.tap(); renderShop(); }));
  wireBtn("#btn-close", () => closeSettings());
  wireBtn("#btn-retry", () => { G.day.results.pop(); goto("order"); });
  wireBtn("#btn-tut-ok", () => { tutHide(); });
  wireBtn("#btn-tut-skip", () => { save.tut.off = true; persist(); tutHide(); toast("ข้ามบทสอนแล้ว", "Tutorial skipped"); });
  wireBtn("#btn-tut-replay", () => { save.tut = { seen: {}, off: false }; persist(); toast("บทสอนจะแสดงอีกครั้งตอนทำพิซซ่า", "Tutorial will play again"); closeSettings(); });
  document.querySelectorAll(".mt").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); setMode(b.dataset.m); }));
  wireBtn("#btn-home", () => leaveTo("title"));
  wireBtn("#btn-tomap", () => leaveTo("map"));
  $("#set-sound").addEventListener("change", (e) => { save.muted = !e.target.checked; persist(); applySettings(); });
  $("#set-music").addEventListener("change", (e) => { save.music = e.target.checked; persist(); applySettings(); });
  $("#set-vol").addEventListener("input", (e) => { save.vol = e.target.value / 100; persist(); audio.setVolume(save.vol); audio.plink(); });
  $("#set-vib").addEventListener("change", (e) => { save.haptics = e.target.checked; persist(); buzz(20); });
  if (!canVibrate) { $("#row-vib").classList.add("hide"); }
  $("#set-note").textContent = `${GAME_TITLE} ${VERSION} · ${TAGLINE_TH}`;
  $("#settings").addEventListener("pointerdown", (e) => { if (e.target.id === "settings") closeSettings(); });
  $("#sharebox").addEventListener("pointerdown", (e) => { if (e.target.id === "sharebox") show("#sharebox", false); });
}

// ── v5: shareable recipe card (canvas → PNG; Web Share with files when supported, else download) ──
function roundRect(g, x, y, w, h, r) { rr(g, x, y, w, h, r); }
function renderShareCard() {
  const W = 1080, H = 1350, c = makeCanvas(W, H), g = c.getContext("2d");
  const s = G.score, def = G.cust.def, rec = RECIPES[G.order.recipe], F = '"KabKab Rounded", system-ui, sans-serif';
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
  g.font = `700 76px ${F}`; g.fillText(s.isNew ? "สูตรใหม่!" : "เสิร์ฟแล้ว!", 0, -6);
  g.restore();
  // recipe name: Thai first and big, English small
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillStyle = "#2F8F80"; g.font = `700 88px ${F}`; g.fillText("พิซซ่า" + rec.th, W / 2, 330, W - 120);
  g.fillStyle = "#5A3A2E"; g.globalAlpha = 0.75; g.font = `400 40px ${F}`; g.fillText(rec.en, W / 2, 388); g.globalAlpha = 1;
  // pizza on the equipped plate, with soft light rays
  const cx = W / 2, cy = 730, pr = 300;
  drawRays(g, cx, cy, pr * 1.02, pr * 1.3, 0.4, 18, "rgba(244,209,118,.5)");
  drawPlate(g, cx, cy + 8, pr, 1, true, plateKey());
  drawSliced(g, cx, cy, (pr * 0.8 / Math.max(1, G.pizza.dough)) / G.L.R, 1);
  // customer (by reaction) bottom-left, stars bottom-right
  const im = IMG[`${def.sprite}-${s.tier}`] || IMG[`${def.sprite}-happy`];
  if (im) { const h = 330, w = h * im.width / im.height; g.drawImage(im, 70, H - 120 - h, w, h); }
  g.textAlign = "left"; g.fillStyle = "#5A3A2E"; g.font = `700 46px ${F}`; g.fillText(def.th, 80 + 250, H - 300);
  g.globalAlpha = 0.75; g.font = `400 32px ${F}`; g.fillText(`ทำให้${def.th} · for ${def.en}`, 80 + 250, H - 256); g.globalAlpha = 1;
  for (let i = 0; i < 3; i++) drawStar(g, 360 + i * 92, H - 185, 40, i < s.stars);
  // logo text
  g.textAlign = "center"; g.fillStyle = "#6B3E2A"; g.font = `700 54px ${F}`; g.fillText("Pond Oven", W / 2 + 270, H - 110);
  g.globalAlpha = 0.8; g.font = `400 28px ${F}`; g.fillText(TAGLINE_TH, W / 2 + 270, H - 68); g.globalAlpha = 1;
  return c;
}
let _grainPat = null;
function grain(g) {
  if (!_grainPat) { const t = makeCanvas(120, 120), x = t.getContext("2d"), R = rng(5); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(110,70,40,${R() * 0.12})`; x.fillRect(R() * 120, R() * 120, 1.5, 1.5); } _grainPat = t; }
  return g.createPattern(_grainPat, "repeat");
}
function drawStar(g, x, y, r, on) {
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
  const ok = (t) => t && t.closest && t.closest("input[type=range], .scroll");
  document.addEventListener("touchmove", (e) => { if (!ok(e.target)) e.preventDefault(); }, { passive: false });
  document.addEventListener("gesturestart", (e) => e.preventDefault());
  document.addEventListener("dblclick", (e) => e.preventDefault());
  let lastTouch = 0;
  document.addEventListener("touchend", (e) => { const n = Date.now(); if (n - lastTouch < 300 && !ok(e.target)) e.preventDefault(); lastTouch = n; }, { passive: false });
  document.addEventListener("contextmenu", (e) => e.preventDefault());
}

// ── test hook ──────────────────────────────────────────────
function exposeHook() {
  const toClient = (x, y) => ({ x: G.ox + x * G.s, y: G.oy + y * G.s });
  window.__game = {
    get scene() { return G.scene; },
    get busy() { return !!G.trans; },
    // Fix v3 QA: order-scene geometry in client px (bubble incl. tail, customer head/feet, chef box)
    layout() {
      const d = G.cust, ch = G.chef, b = $("#bubble").getBoundingClientRect();
      const w = (im, h) => (im.width / im.height) * h;
      const bs = parseFloat($("#bubble").style.scale) || 1;
      return {
        bubbleTailBottom: Math.round(b.bottom + 15 * bs * G.s), headTop: Math.round(toClient(0, d.y - duckH(d)).y),
        feet: Math.round(toClient(0, d.y).y), custLeft: Math.round(toClient(d.x - w(duckImg(d), duckH(d)) / 2, 0).x),
        chefRight: Math.round(toClient(ch.x + w(IMG.chef, duckH(ch)) / 2, 0).x), chefTop: Math.round(toClient(0, ch.y - duckH(ch)).y),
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
        bakeZone: bakeZone(), mode: save.mode, dayMode: G.day?.mode ?? null, corner: save.corner, totalStars: totalStars(),
      };
    },
    toClient,
    geom() {
      const L = G.L;
      return {
        scale: G.s,
        pizza: { ...toClient(L.px, L.py), R: L.R * G.s },
        trays: L.trays.map((t) => ({ type: t.type, ...toClient(t.x, t.y) })),
        peel: toClient(L.px, G.ov ? G.ov.y : L.peelY),
        oven: toClient(L.px, L.ovenBase - L.ovenC.mh * 0.5),
        customer: G.cust ? toClient(G.cust.x, G.cust.y - duckH(G.cust) * 0.7) : null,
        mini: G.mini ? { ...toClient(G.mini.x, G.mini.y - L.miniH), h: L.miniH * G.s } : null,
      };
    },
    // QA helpers (the gesture test still plays through the UI; these only seed state)
    autoStep() { const S = SCENES[G.scene]; if (S && S.finish) S.finish(); },
    resetSave() { save = structuredClone(DEFAULT_SAVE); persist(); setCoins(); },
    seedCoins(n) { save.coins = n; persist(); setCoins(); },
    unlockDays(n) { for (let k = 1; k < n; k++) save.days[k] = Math.max(save.days[k] || 0, 1); persist(); },
    reactionTier,
    // v5b hooks
    get tut() { return { visible: !$("#tut").classList.contains("hide"), key: G.tut?.key ?? null, off: save.tut.off, seen: save.tut.seen }; },
    get mode() { return save.mode; },
    setToday(d) { todayOverride = d; },
    daily() { const d = daily(); return { date: d.date, id: d.id, prog: d.prog, done: d.done, n: d.goal.n, coins: d.goal.coins, stat: d.goal.stat }; },
    seedStars(n) { for (let k = 1; k <= 12 && n > 0; k++) { const v = Math.min(3, n); save.days[k] = v; n -= v; } persist(); },
    totalStars,
    ordersFor(n) { const f = activeCorner(); return dayOrders(n, f ? f.id : null).map((o) => o.recipe); },
    zoneFor(n, m) { const D = difficulty(dayDef(n), m); return { bake: D.bake, width: +(D.bake[1] - D.bake[0]).toFixed(3), tol: +D.tol.toFixed(3) }; },
    // balance check: a "good player" (small, realistic errors) per step → order total, using the game's own scoring functions
    scoreSim(n, m, seed = 1) {
      const D = difficulty(dayDef(n), m), Rn = rng(seed * 101 + n), j = (a) => (Rn() * 2 - 1) * a;
      const Z = { lo: D.bake[0], hi: D.bake[1] }, aim = (Z.lo + Z.hi) / 2 + j(0.035); // human reaction error ≈ ±0.035 (≈0.18 s)
      const p = { dough: doughScoreF(Math.abs(j(0.03)), D.tol), sauce: sauceScoreF(0.95 + j(0.03), 0.4 + Rn() * 0.6, D), cheese: clamp((0.9 + j(0.06)) / D.cheeseNeed),
        toppings: 1, bake: bakeScoreF(aim, Z, D), slice: sliceScoreF(4, 4, 0.25 + Rn() * 0.35, 0.05 + Rn() * 0.08, D) };
      let t = 0; for (const k in WEIGHTS) t += WEIGHTS[k] * p[k];
      return { total: Math.round(t), parts: p };
    },
    shareBlob() { const u = renderShareCard().toDataURL("image/png"), b = new Blob([Uint8Array.from(atob(u.split(",")[1]), (ch) => ch.charCodeAt(0))], { type: "image/png" }); return { type: b.type, size: b.size }; },
  };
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
  wireUI();
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => setTimeout(resize, 200));
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
  // first touch anywhere unlocks WebAudio (iOS requires a user gesture)
  const unlock = () => { audio.unlock(); applySettings(); };
  ["pointerdown", "touchend", "click"].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));
  applySettings();
  setCoins();
  enterScene("title");
  const ld = $("#loading"); ld.classList.add("out"); setTimeout(() => ld.remove(), 400);
  requestAnimationFrame(frame);
}
