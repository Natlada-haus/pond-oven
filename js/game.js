import { GAME_TITLE, GAME_TITLE_TH, SUBTITLE, STORAGE_KEY, PAL, TOPPINGS, TRAY_ORDER, RECIPES, CUSTOMERS, CHEF, STEPS, INSTR, WEIGHTS, BAKE, BG } from "./config.js";
import { clamp, lerp, TAU, easeOutBack, easeInOutCubic, rng, spring, makeCanvas, rgba } from "./util.js";
import { renderPizza, drawFire, drawGlow, drawPeel, drawPlate, drawHeart, drawSparkle, drawRays, drawDuckSprite, drawToppingSprite, coverRect, ell, circ, rr } from "./art.js";
import { IMG, preload, imgURL } from "./assets.js";
import { Audio } from "./audio.js";

const $ = (s) => document.querySelector(s);
const cv = $("#cv");
const ctx = cv.getContext("2d");
const stageEl = $("#stage");
const audio = new Audio();

// ── save ───────────────────────────────────────────────────
const DEFAULT_SAVE = { coins: 0, xp: 0, cust: 0, done: {}, served: 0, vol: 0.45, muted: false, music: true, haptics: true };
let save = { ...DEFAULT_SAVE };
try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) save = { ...DEFAULT_SAVE, ...JSON.parse(raw) }; } catch (e) { /* private mode */ }
function persist() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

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
  const L = G.L;
  L.W = 390; L.H = H;
  L.px = 195; L.py = Math.round((150 + H - 182) / 2);
  L.R = Math.min(132, Math.floor((H - 332) / 2 - 6));
  L.trayY = H - 128;
  L.trays = TRAY_ORDER.map((type, i) => ({ type, x: 39 + i * 78, y: L.trayY }));
  // background art placement (cover-fit to the whole viewport) + anchors derived from the images
  const e = extents();
  L.bgShop = coverRect(BG.W, BG.H, e, BG.shop.focusX, { imgY: BG.shop.counterY, y: Math.max(455, Math.round(H * 0.583)) });
  L.bgTable = coverRect(BG.W, BG.H, e, BG.table.focusX);
  L.bgOven = coverRect(BG.W, BG.H, e, BG.oven.focusX);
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
  L.peelY = Math.min(H - 140, Math.max(L.gaugeY + 150, L.ovenBase + 160));
  // result
  L.resY = Math.round((240 + H - 236) / 2 + 6);
  L.resR = Math.min(118, Math.floor((H - 476) / 2));
  const lab = $("#tray-labels");
  lab.style.top = (L.trayY + 36) + "px";
  lab.innerHTML = L.trays.map((t) => `<span style="left:${t.x}px">${TOPPINGS[t.type].th}</span>`).join("");
  G.bgs = {};
  allocPizzaCanvas();
  if (G.cust && (G.scene === "order" || G.scene === "serve")) layoutCustomer();
  $("#rotate").classList.toggle("hide", !(vw > vh && vh < 520 && matchMedia("(pointer: coarse)").matches));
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
function coverage(grid, rad) {
  const cs = PSPAN / PN; let n = 0, m = 0;
  for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) {
    const cx = -1.3 + (i + 0.5) * cs, cy = -1.3 + (j + 0.5) * cs;
    if (cx * cx + cy * cy <= rad * rad) { n++; if (grid[j * PN + i]) m++; }
  }
  return n ? m / n : 0;
}
const covRad = () => G.pizza.dough * 0.82;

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
  return k === "chef" ? IMG.chef : IMG[`${k}-${d.mood === "meh" ? "meh" : "happy"}`];
}
const duckH = (d) => DUCK_H * d.scale;
function drawDuckS(c, d) {
  // waddle bob while walking, slow idle breathing otherwise; hop arc on happy
  const bob = d.walking ? Math.abs(Math.sin(d.walk)) * 6 : Math.sin(d.t * 2.4) * 1.2;
  const hopY = d.hop > 0 ? Math.sin((1 - d.hop / 0.45) * Math.PI) * 26 : 0;
  // fake blink = tiny vertical squash; quack = flap spring drives a quick stretch + wiggle
  const sq = d.sq + (d.walking ? 0 : Math.sin(d.t * 2.4) * 0.014) + d.blink * 0.018 - d.flap * 0.006 + (d.mood === "meh" ? 0.02 : 0);
  drawDuckSprite(c, duckImg(d), {
    x: d.x, y: d.y, h: duckH(d), lift: bob + hopY, sq,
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
  el.className = kind; animIn(el);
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
function setInstr(key) {
  const i = INSTR[key];
  $("#i-th").textContent = i.th; $("#i-en").textContent = i.en;
  const step = G.step;
  $("#dots").innerHTML = STEPS.map((s, k) => `<span class="dot ${k < step ? "done" : k === step ? "cur" : ""}">${k + 1} ${s.en}</span>`).join("");
  animIn($("#instr"));
}
function drawFace(def) {
  // order-card icon = head crop of the customer sprite
  const f = $("#face"), c = f.getContext("2d"), im = IMG[def.sprite + "-happy"];
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, f.width, f.height);
  const [cx, cy, sz] = def.face;
  c.imageSmoothingQuality = "high";
  c.drawImage(im, cx - sz / 2, cy - sz / 2, sz, sz, 0, 0, f.width, f.height);
}
function orderChips() {
  const rec = RECIPES[G.cust.def.recipe];
  const counts = toppingCounts();
  const live = G.step >= 3;
  $("#o-chips").innerHTML = Object.entries(rec.need).map(([t, n]) => {
    const have = counts[t] || 0;
    const cls = live ? (have === n ? "ok" : have > n ? "over" : "") : "";
    return `<span class="chip ${cls}" data-t="${t}"><img src="${G.toppingIcons[t]}" alt="">${live ? have + "/" + n : "×" + n}</span>`;
  }).join("");
}
function toppingCounts() {
  const c = {};
  if (G.pizza) G.pizza.toppings.forEach((p) => { c[p.type] = (c[p.type] || 0) + 1; });
  return c;
}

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
const UI_SETS = {
  title: ["#title-ui"],
  order: ["#hud"],
  dough: ["#hud", "#order", "#instr", "#bottom"], sauce: ["#hud", "#order", "#instr", "#bottom"], cheese: ["#hud", "#order", "#instr", "#bottom"],
  toppings: ["#hud", "#order", "#instr", "#bottom", "#tray-labels"], oven: ["#hud", "#order", "#instr"], slice: ["#hud", "#order", "#instr", "#bottom"],
  serve: ["#hud"], result: ["#hud"],
};
const ALL_UI = ["#title-ui", "#hud", "#order", "#instr", "#bottom", "#tray-labels", "#btn-pull", "#bubble", "#btn-take", "#result"];

function enterScene(name) {
  G.scene = name; G.sceneT = 0; G.ptr = null;
  ALL_UI.forEach((id) => show(id, false));
  (UI_SETS[name] || []).forEach((id) => show(id, true));
  $("#btn-done").classList.remove("pulse");
  const S = SCENES[name];
  if (S && S.enter) S.enter();
}

function startCustomer() {
  const def = CUSTOMERS[save.cust % CUSTOMERS.length];
  G.cust = makeDuck({ ...def.look, sprite: def.sprite }, 470, G.L.counterY + 72, 1.12);
  G.cust.def = def;
  G.cust.tx = CUST_X; G.cust.walking = true;
  fillBubble(def);
  layoutCustomer();
  G.pizza = newPizza(save.served * 7 + 3);
  G.pizza.dirty = true;
  G.step = -1;
  G.score = null;
  drawFace(def);
  $("#o-name").textContent = `${def.th} · ${RECIPES[def.recipe].th}`;
  orderChips();
}

// Fix v3: the customer stands IN FRONT of the counter (no depth occlusion), whole body visible.
// Per viewport height: feet sit above the "Let's cook" button, the speech bubble sits above the hat,
// and on short phones the bubble scales down (CSS `scale`, origin bottom-centre) before the customer shrinks.
const CUST_X = 212, SERVE_CUST_X = 128, SERVE_PLATE_X = 282;
const BUB_TOP = 66, BUB_TAIL = 18, BUB_GAP = 8;
function fillBubble(def) {
  const rec = RECIPES[def.recipe];
  $("#b-name").textContent = def.th; $("#b-role").textContent = `${def.roleTh} · ${def.en}`;
  $("#b-line").textContent = def.lineTh; $("#b-line-en").textContent = def.lineEn;
  $("#rc-th").textContent = "พิซซ่า" + rec.th; $("#rc-en").textContent = rec.en;
  $("#rc-items").innerHTML = Object.entries(rec.need).map(([t, n]) => `<div class="rc-item"><img src="${G.toppingIcons[t]}" alt=""><b>×${n}</b><span>${TOPPINGS[t].th}</span></div>`).join("");
}
function layoutCustomer() {
  const d = G.cust; if (!d) return;
  const H = G.H, b = $("#bubble");
  const hidden = b.classList.contains("hide");
  if (hidden) { b.style.visibility = "hidden"; b.classList.remove("hide"); }
  const bh = b.offsetHeight || 240; // layout px = stage px (the stage is scaled as a whole)
  if (hidden) { b.classList.add("hide"); b.style.visibility = ""; }
  const foot = H - 100; // clear of the bottom-right "Let's cook" button
  const minH = DUCK_H * 0.95, maxH = DUCK_H * 1.45;
  const room = (bs) => foot - (BUB_TOP + bh * bs + BUB_TAIL + BUB_GAP);
  let bs = 1;
  if (room(1) < minH) bs = clamp((foot - minH - BUB_TOP - BUB_TAIL - BUB_GAP) / bh, 0.74, 1);
  const ch = clamp(room(bs), DUCK_H * 0.8, maxH);
  d.scale = ch / DUCK_H; d.y = foot;
  // wide sprites (Granny Sali) shift so their box clears the chef peek (order: chef bottom-left; serve: bottom-right)
  const half = (duckImg(d).width / duckImg(d).height) * ch / 2;
  if (G.scene === "serve") d.x = clamp(SERVE_CUST_X, half - 8, 390 - half);
  else { const cx = Math.max(CUST_X, 18 + (IMG.chef.width / IMG.chef.height) * DUCK_H * 1.08 / 2 + 6 + half); if (d.walking) d.tx = cx; else d.x = cx; }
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
    $("#t-th").textContent = GAME_TITLE_TH;
    $("#t-sub").textContent = SUBTITLE + " · ร้านพิซซ่าเล็ก ๆ ของเชฟเป็ด";
    syncSoundIcon();
  },
  update(dt) { updateDuck(G.chef, dt); if (G.sceneT > 0.6 && Math.random() < dt * 0.25) quackDuckSilent(G.chef); },
  down(p) {
    const ch = G.chef;
    if (Math.abs(p.x - ch.x) < 70 * ch.scale && p.y < ch.y && p.y > ch.y - duckH(ch)) {
      quackDuck(ch, true); ch.hop = 0.45; buzz(12);
      burst("heart", ch.x, ch.y - duckH(ch) * 0.75, 3, 90, { max: 1.1, size: 1.1, g: -40 });
    }
  },
};
function quackDuckSilent(d) { d.flapV += 4; d.sqv -= 1; }

SCENES.order = {
  enter() {
    startCustomer();
    G.chef = makeDuck(CHEF, 18, G.H + 90, 1.08); // peeks bottom-left, clear of the customer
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
  enter() { setInstr("dough"); G.pizza.stage = "dough"; G.autoT = 0; this.prog(); },
  prog() { const P = G.pizza; setProgress(clamp((P.dough - 0.38) / 0.62), P.dough >= 0.85); },
  update(dt) {
    const P = G.pizza;
    P.wobble = Math.max(0, P.wobble - dt * 0.12);
    [P.squash, P.sqv] = spring(P.squash, P.sqv, 0, 300, 10, dt);
    if (!G.ptr && P.dough >= 0.95 && P.dough <= 1.07) {
      G.autoT += dt;
      if (G.autoT > 0.7) this.finish();
    } else G.autoT = 0;
  },
  finish() {
    const P = G.pizza;
    P.scores.dough = clamp(1 - Math.abs(P.dough - 1) / 0.3);
    if (P.scores.dough > 0.85) toast("แป้งสวยมาก!", "Perfect dough!");
    P.stage = "sauce"; P.dirty = true; P.wobble = 0.02;
    nextStep();
  },
  draw(c) {
    const L = G.L, P = G.pizza;
    // target ring + tolerance band
    const ok = P.dough >= 0.95 && P.dough <= 1.07;
    c.save();
    c.strokeStyle = ok ? "rgba(42,140,122,.35)" : "rgba(255,243,220,.35)"; c.lineWidth = L.R * 0.12;
    circ(c, L.px, L.py, L.R * 1.01); c.stroke();
    c.setLineDash([10, 8]); c.lineDashOffset = -G.t * 20;
    c.strokeStyle = ok ? PAL.mint : PAL.outline; c.lineWidth = 3;
    circ(c, L.px, L.py, L.R); c.stroke();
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
    P.sqv += 2.2; P.dough = Math.min(1.18, P.dough + 0.01); P.wobble = Math.min(0.05, P.wobble + 0.015);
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
      const slow = P.dough > 1.0 ? 0.15 : P.dough > 0.9 ? 0.7 : 1;
      const g = (dd / L.R) * 0.42 * slow;
      P.dough = Math.min(1.12, P.dough + g);
      P.wobble = Math.min(0.06, P.wobble + g * 0.25);
      pt.acc += g;
      if (pt.acc > 0.05) { pt.acc = 0; audio.squish(0.9 + P.dough * 0.3); buzz(5); emit("flour", p.x, p.y, { vx: (Math.random() - 0.5) * 60, vy: -30, max: 0.6, size: 0.8, drag: 2 }); }
      this.prog();
    }
  },
  up() {
    G.ptr = null; G.pizza.sqv -= 1.6; G.pizza.wobble = Math.min(0.06, G.pizza.wobble + 0.02);
    const P = G.pizza;
    if (P.dough > 1.07) toast("ใหญ่ไปนิดนะ", "A bit too big", "warn");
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
    P.scores.sauce = clamp(clamp(cov / 0.9) - Math.min(0.3, P.spill * 0.2));
    if (P.scores.sauce > 0.85) toast("ซอสเนียนกริบ!", "Saucy!");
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
  prog() { const cov = coverage(G.pizza.cheeseGrid, covRad()); G.pizza.cheeseCov = cov; setProgress(cov / 0.85, cov >= 0.5); if (cov >= 0.985 && !G.ptr && G.pizza.falling.length === 0) this.finish(); },
  finish() {
    if (G.scene !== "cheese") return;
    const P = G.pizza;
    P.scores.cheese = clamp(coverage(P.cheeseGrid, covRad()) / 0.85);
    if (P.scores.cheese > 0.85) toast("ชีสเยิ้ม ๆ!", "So cheesy!");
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
    P.cheeseAmt++; P.dirty = true;
    for (const st of P.csites) {
      if (st.on || Math.abs(st.u - f.u) > 0.2 || Math.abs(st.v - f.v) > 0.2) continue;
      let hit = 0, tot = 0;
      for (let dv = -2; dv <= 2; dv++) for (let du = -2; du <= 2; du++) {
        const i = Math.floor((st.u + 1.3) / cs) + du, j = Math.floor((st.v + 1.3) / cs) + dv;
        if (i < 0 || j < 0 || i >= PN || j >= PN || du * du + dv * dv > 5) continue;
        tot++; if (P.cheeseGrid[j * PN + i]) hit++;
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
  down(p) { G.ptr = { ...p }; G.emitT = 0.03; buzz(5); },
  move(p) { if (G.ptr) { G.ptr.x = p.x; G.ptr.y = p.y; } },
  up() { G.ptr = null; },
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
  enter() { setInstr("toppings"); G.pizza.stage = "toppings"; G.pizza.shredA = 1; G.held = null; orderChips(); this.prog(); },
  prog() {
    const rec = RECIPES[G.cust.def.recipe].need, cnt = toppingCounts();
    let m = 0, tot = 0, extra = 0, wrong = 0;
    for (const t in rec) { m += Math.min(cnt[t] || 0, rec[t]); tot += rec[t]; extra += Math.max(0, (cnt[t] || 0) - rec[t]); }
    for (const t in cnt) if (!(t in rec)) wrong += cnt[t];
    G.pizza.topStats = { m, tot, extra, wrong };
    const perfect = m === tot && extra === 0 && wrong === 0;
    setProgress(m / tot, m / tot >= 0.5);
    $("#btn-done").classList.toggle("pulse", perfect);
    if (perfect && !G.pizza.topPerfectShown) { G.pizza.topPerfectShown = true; toast("ครบตามสูตร!", "Recipe complete!"); audio.ding(); stepJuiceSmall(); }
    if (!perfect) G.pizza.topPerfectShown = false;
    orderChips();
  },
  finish() {
    const st = G.pizza.topStats;
    G.pizza.scores.toppings = clamp(st.m / st.tot - 0.07 * st.extra - 0.1 * st.wrong);
    G.held = null;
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
    const rec = RECIPES[G.cust.def.recipe].need;
    L.trays.forEach((t, i) => {
      const needed = t.type in rec;
      c.save(); c.translate(t.x, t.y);
      const bw = 72, im = IMG["bowl-" + t.type], bh = bw * im.height / im.width;
      c.fillStyle = "rgba(90,40,20,.24)"; ell(c, 2, bh * 0.42, 33, 9); c.fill();
      c.imageSmoothingQuality = "high";
      c.drawImage(im, -bw / 2, -bh / 2 - 2, bw, bh);
      if (needed) { // little mint check badge for recipe items
        c.fillStyle = PAL.mint; c.strokeStyle = "rgba(107,62,42,.8)"; c.lineWidth = 2; circ(c, 27, -30, 9); c.fill(); c.stroke();
        c.strokeStyle = "#fff"; c.lineWidth = 2.6; c.beginPath(); c.moveTo(22.5, -30); c.lineTo(26, -26.5); c.lineTo(31.5, -33); c.stroke();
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
    const tray = L.trays.find((t) => Math.hypot(p.x - t.x, p.y - t.y) < 38);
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
    const rec = RECIPES[G.cust.def.recipe].need;
    const cnt = toppingCounts();
    const px = L.px + u * L.R, py = L.py + v * L.R;
    if (!(type in rec)) {
      emit("x", px, py, { max: 0.8 }); audio.error(); buzz([20, 40, 20]);
      toast("ไม่อยู่ในสูตรนะ", "Not in the recipe!", "warn");
      setTimeout(() => { const ch = document.querySelector("#o-chips"); if (ch) animIn(ch, "shake"); }, 0);
    } else {
      const pitch = { pepper: 1, corn: 1.25, tomato: 0.85, mushroom: 0.95, basil: 1.15 }[type];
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
    G.chef = makeDuck(CHEF, 338, G.H + 40, 0.95);
    show("#btn-pull", false);
  },
  update(dt) {
    const ov = G.ov, L = G.L, P = G.pizza;
    if (G.chef) { updateDuck(G.chef, dt); G.chef.lookX = 1; }
    const mouthY = L.mouthY;
    if (ov.phase === "load") {
      if (!G.ptr) [ov.y, ov.vy] = spring(ov.y, ov.vy, L.peelY, 160, 14, dt);
    } else if (ov.phase === "slide") {
      ov.k = Math.min(1, ov.k + dt * 2.6);
      ov.y = lerp(ov.y0, mouthY, easeInOutCubic(ov.k));
      if (ov.k >= 1) {
        ov.phase = "bake"; audio.thud(); audio.fireStart(); buzz(25); G.shake = 4;
        setInstr("oven2"); show("#btn-pull"); animIn($("#btn-pull"), "pop");
        burst("sparkle", L.px, mouthY, 8, 120, { max: 0.6, col: "#F5CF84" });
      }
    } else if (ov.phase === "bake") {
      const prev = P.bake;
      P.bake += BAKE.rate * dt;
      P.dirtyT = (P.dirtyT || 0) + dt; if (P.dirtyT > 0.06) { P.dirty = true; P.dirtyT = 0; }
      if (Math.random() < dt * 9) audio.crackle();
      if (prev < BAKE.perfectLo && P.bake >= BAKE.perfectLo) { audio.plink(1.5); buzz(12); toast("ตอนนี้แหละ!", "Now!"); }
      if (prev < BAKE.perfectHi && P.bake >= BAKE.perfectHi) { audio.error(); }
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
    const ov = G.ov, P = G.pizza; if (ov.phase !== "bake") return;
    ov.phase = "out"; ov.outT = 0; audio.fireStop(); audio.whoosh(); show("#btn-pull", false);
    const b = P.bake;
    let s;
    if (b < BAKE.perfectLo) s = clamp(1 - (BAKE.perfectLo - b) / 0.6);
    else if (b <= BAKE.perfectHi) s = 1;
    else s = clamp(1 - (b - BAKE.perfectHi) / 0.5);
    P.scores.bake = s;
    P.dirty = true;
    const L = G.L;
    if (s === 1) { ov.zone = "perfect"; audio.ding(); toast("สุกกำลังดี!", "PERFECT bake!"); buzz([15, 40, 15, 40, 30]); setTimeout(() => burst("sparkle", L.px, L.peelY, 16, 200, { max: 0.9, size: 1.3 }), 300); }
    else if (b < BAKE.perfectLo) { ov.zone = "under"; toast("ยังไม่ค่อยสุกนะ", "A little underbaked", "warn"); audio.error(); }
    else { ov.zone = "burnt"; toast("ไหม้นิดหน่อย…", "Oops, a bit burnt", "warn"); audio.error(); for (let i = 0; i < 8; i++) setTimeout(() => emit("smoke", L.px + (Math.random() - 0.5) * 120, L.peelY - 20, { vy: -60, max: 1.5 }), i * 80); }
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
function drawGauge(c) {
  const L = G.L, P = G.pizza;
  const x0 = 48, x1 = 342, y = L.gaugeY, h = 22;
  const bx = (b) => x0 + (clamp(b / BAKE.max)) * (x1 - x0);
  c.save();
  c.fillStyle = "rgba(90,40,20,.3)"; rr(c, x0 - 6, y - h / 2 - 3, x1 - x0 + 12, h + 10, 16); c.fill();
  c.fillStyle = PAL.cream; c.strokeStyle = PAL.outline; c.lineWidth = 3;
  rr(c, x0 - 6, y - h / 2 - 6, x1 - x0 + 12, h + 12, 16); c.fill(); c.stroke();
  c.save(); rr(c, x0, y - h / 2, x1 - x0, h, 11); c.clip();
  const zones = [[0, BAKE.perfectLo, "#EDD7A6"], [BAKE.perfectLo, BAKE.perfectHi, "#5CC2A9"], [BAKE.perfectHi, BAKE.burnt, "#DB9B66"], [BAKE.burnt, BAKE.max, "#7A4A30"]];
  zones.forEach(([a, b, col]) => { c.fillStyle = col; c.fillRect(bx(a), y - h / 2, bx(b) - bx(a) + 0.5, h); });
  c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(x0, y - h / 2, x1 - x0, 5);
  c.restore();
  c.strokeStyle = PAL.outline; c.lineWidth = 2.5; rr(c, x0, y - h / 2, x1 - x0, h, 11); c.stroke();
  // labels drawn as tiny icons (no canvas text): under = dough dot, perfect = star, burnt = smoke
  drawSparkle(c, (bx(BAKE.perfectLo) + bx(BAKE.perfectHi)) / 2, y, 0.8, "#FFFFFF");
  c.fillStyle = "rgba(255,255,255,.75)"; circ(c, (bx(BAKE.burnt) + bx(BAKE.max)) / 2 - 3, y + 1, 3.5); c.fill(); circ(c, (bx(BAKE.burnt) + bx(BAKE.max)) / 2 + 3, y - 2, 4.5); c.fill();
  // needle
  const nx = bx(P.bake);
  c.fillStyle = PAL.outline;
  c.beginPath(); c.moveTo(nx, y - h / 2 + 2); c.lineTo(nx - 9, y - h / 2 - 14); c.lineTo(nx + 9, y - h / 2 - 14); c.closePath(); c.fill();
  c.fillStyle = PAL.cream; c.strokeStyle = PAL.outline; c.lineWidth = 2.5;
  rr(c, nx - 3, y - h / 2 - 2, 6, h + 4, 3); c.fill(); c.stroke();
  const inPerfect = P.bake >= BAKE.perfectLo && P.bake <= BAKE.perfectHi;
  if (inPerfect) { c.strokeStyle = `rgba(92,194,169,${0.5 + Math.sin(G.t * 12) * 0.4})`; c.lineWidth = 4; rr(c, x0 - 10, y - h / 2 - 10, x1 - x0 + 20, h + 20, 18); c.stroke(); }
  c.restore();
}

// SLICE ───────────
SCENES.slice = {
  enter() { setInstr("slice"); G.pizza.stage = "slice"; G.pizza.dirty = true; G.trail = null; G.sliceFinished = false; G.sliceDoneT = 0; this.prog(); },
  prog() { const n = G.pizza.cuts.length; setProgress(n / 4, n >= 2); },
  update(dt) {
    const P = G.pizza;
    [P.squash, P.sqv] = spring(P.squash, P.sqv, 0, 300, 10, dt);
    if (P.cuts.length >= 4) {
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
    const n = P.cuts.length;
    toast(n >= 4 ? "หั่นครบ 8 ชิ้น!" : `หั่นแล้ว ${n}/4`, n >= 4 ? "8 slices!" : `${n} / 4 cuts`, "good");
    if (n >= 4) { audio.ding(); burst("sparkle", L.px, L.py, 14, 200, { max: 0.9, size: 1.2 }); G.sliceDoneT = 0; }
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
  const count = n === 4 ? 1 : n < 4 ? n / 4 * 0.85 : Math.max(0.6, 1 - (n - 4) * 0.15);
  const rays = cutRays();
  const ideal = TAU / rays.length;
  let dev = 0;
  for (let i = 0; i < rays.length; i++) {
    const g = (i + 1 < rays.length ? rays[i + 1] : rays[0] + TAU) - rays[i];
    dev += Math.abs(g - ideal);
  }
  const even = clamp(1 - dev / TAU * 1.6);
  const avgOff = P.cuts.reduce((s, k) => s + k.off, 0) / n;
  const centred = clamp(1 - avgOff * 1.5);
  return clamp(count * (0.55 + 0.45 * even) * (0.8 + 0.2 * centred));
}

// SERVE ───────────
SCENES.serve = {
  enter() {
    const P = G.pizza, sc = P.scores;
    const sub = {};
    for (const k in WEIGHTS) sub[k] = clamp(sc[k] ?? 0);
    let total = 0; for (const k in WEIGHTS) total += WEIGHTS[k] * sub[k];
    total = Math.round(total);
    const stars = total >= 85 ? 3 : total >= 60 ? 2 : 1;
    const coins = 10 + Math.round(total / 4) + (stars === 3 ? 10 : 0);
    const xp = Math.round(total * 1.5);
    const recId = G.cust.def.recipe;
    const isNew = !save.done[recId];
    G.score = { parts: sub, total, stars, coins, xp, isNew, happy: total >= 60 };
    save.done[recId] = true; save.coins += coins; save.xp += xp; save.served++; save.cust = (save.cust + 1) % CUSTOMERS.length;
    persist();
    G.cust.x = SERVE_CUST_X; G.cust.walking = false; G.cust.tilt = 0; G.cust.mood = "neutral";
    layoutCustomer();
    G.serveT = 0; G.reacted = false;
    G.chef = makeDuck(CHEF, 360, G.H + 92, 1.05); // peeks bottom-right while the customer stands left
  },
  update(dt) {
    updateDuck(G.cust, dt); updateDuck(G.chef, dt);
    G.serveT += dt;
    const d = G.cust, L = G.L, s = G.score;
    if (!G.reacted && G.serveT > 0.7) {
      G.reacted = true;
      if (s.happy) {
        d.mood = "happy"; quackDuck(d, true); d.hop = 0.45; buzz([20, 40, 20]);
        setTimeout(() => { if (G.scene === "serve") { d.hop = 0.45; d.sqv -= 2.5; } }, 520);
        burst("heart", d.x, d.y - duckH(d) * 0.85, 7, 130, { max: 1.6, size: 1.3, g: -60, drag: 1.5 });
      } else {
        d.mood = "meh"; quackDuck(d, false); buzz(15);
      }
      for (let i = 0; i < Math.min(12, Math.round(s.coins / 3)); i++) {
        setTimeout(() => {
          emit("coinfly", SERVE_PLATE_X + (Math.random() - 0.5) * 60, L.counterY - 10, { tx: 330, ty: 30, max: 0.8 + Math.random() * 0.3 });
          audio.coin(i);
        }, i * 70);
      }
      setTimeout(() => setCoins(true), 900);
    }
    if (G.reacted && s.happy && Math.random() < dt * 3) emit("heart", d.x + (Math.random() - 0.5) * 80, d.y - duckH(d) * 0.9, { vy: -50, vx: (Math.random() - 0.5) * 30, max: 1.4, size: 0.9 });
    if (Math.random() < dt * 4) emit("steam", SERVE_PLATE_X + (Math.random() - 0.5) * 50, L.counterY - 8, { vy: -40, max: 1.2, size: 0.8 });
    if (G.serveT > 2.3 && G.scene === "serve") goto("result", false);
  },
  draw(c) { shopDynamic(c); },
};

// RESULT ──────────
SCENES.result = {
  enter() {
    const s = G.score, def = G.cust.def, rec = RECIPES[def.recipe];
    // blurred snapshot of the shop behind the popup
    // progressive down- then up-scaling = smooth, cheap blur (ctx.filter is not reliable on iOS)
    let src = cv; const steps = [];
    for (let i = 0; i < 4; i++) { const c2 = makeCanvas(src.width / 2, src.height / 2); const g2 = c2.getContext("2d"); g2.imageSmoothingQuality = "high"; g2.drawImage(src, 0, 0, c2.width, c2.height); steps.push(c2); src = c2; }
    for (let i = steps.length - 2; i >= 0; i--) { const c2 = makeCanvas(steps[i].width, steps[i].height); const g2 = c2.getContext("2d"); g2.imageSmoothingQuality = "high"; g2.drawImage(src, 0, 0, c2.width, c2.height); src = c2; }
    G.blur = src;
    show("#result");
    $("#r-rib").textContent = s.isNew ? "สูตรใหม่!" : "เสิร์ฟแล้ว!";
    $("#r-rib-en").textContent = s.isNew ? "New recipe!" : "Served!";
    const line = s.total >= 85 ? `${def.th}ชอบมาก ๆ เลย!` : s.total >= 60 ? `${def.th}อิ่มอร่อย` : `${def.th}ว่า “ก็พอทานได้นะ”`;
    $("#r-line").textContent = line;
    $("#r-name").innerHTML = `${rec.en}<small>พิซซ่า${rec.th}</small>`;
    $("#r-xp").textContent = `+${s.xp}XP`;
    animIn($(".r-bubble")); animIn($("#r-xp"));
    const starSVG = (on) => `<svg class="star" viewBox="0 0 48 48"><path d="M24 4l6 13 14 1.5-10.5 9.5 3 14L24 35l-12.5 7 3-14L4 18.5 18 17z" fill="${on ? "#F2C45A" : "#E9D9BF"}" stroke="#6B3E2A" stroke-width="3" stroke-linejoin="round"/><path d="M17 19l4-1" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`;
    $("#r-stars").innerHTML = [0, 1, 2].map((i) => starSVG(i < s.stars)).join("");
    [...document.querySelectorAll("#r-stars .star")].forEach((el, i) => setTimeout(() => { el.classList.add(i < s.stars ? "on" : "dim"); if (i < s.stars) { audio.star(i); buzz(10); } }, 500 + i * 260));
    $("#r-score").innerHTML = `คะแนน <b>${s.total}</b>/100`;
    const lab = { dough: "แป้ง", sauce: "ซอส", cheese: "ชีส", toppings: "ท็อปปิ้ง", bake: "อบ", slice: "หั่น" };
    $("#r-break").innerHTML = Object.keys(WEIGHTS).map((k) => `<span>${lab[k]} <b>${Math.round(s.parts[k] * 100)}</b></span>`).join("");
    $("#r-coins").innerHTML = `<i class="coin"></i>+${s.coins}`;
    G.resPop = 0;
    audio.fanfare(s.total >= 60);
    setTimeout(() => { if (G.scene === "result") quackDuck(G.cust, s.happy); }, 300);
  },
  update(dt) {
    G.resPop = Math.min(1, G.resPop + dt * 2.2);
    updateDuck(G.cust, dt);
    const L = G.L;
    if (Math.random() < dt * 2.5) { const a = Math.random() * TAU; emit("sparkle", L.px + Math.cos(a) * L.resR * 1.3, L.resY + Math.sin(a) * L.resR * 1.1, { max: 0.9, size: 1 }); }
    if (Math.random() < dt * 0.9) emit("heart", L.px + (Math.random() < 0.5 ? -1 : 1) * (L.resR + 30), L.resY + (Math.random() - 0.3) * 60, { vy: -30, max: 1.8, size: 1.1 });
  },
  draw(c) {
    const L = G.L;
    const e = extents();
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(G.blur, 0, 0, cv.width, cv.height); c.restore();
    c.fillStyle = "rgba(250,228,200,.28)"; c.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0);
    const pop = easeOutBack(G.resPop);
    const glow = c.createRadialGradient(L.px, L.resY, 10, L.px, L.resY, L.resR * 2.2);
    glow.addColorStop(0, "rgba(250,238,198,.7)"); glow.addColorStop(1, "rgba(250,238,198,0)");
    c.fillStyle = glow; circ(c, L.px, L.resY, L.resR * 2.2); c.fill();
    // v4: painted floral plate; the pizza is scaled to sit inside the rim (rim + flowers stay visible)
    const pk = 0.9, pd = Math.max(1, G.pizza.dough), pr = L.resR * pk * pd * 1.25;
    drawRays(c, L.px, L.resY, pr * 1.04, pr * 1.04 + 56 * pop, G.t, 16, "rgba(244,209,118,.55)");
    c.save(); c.translate(L.px, L.resY); c.scale(pop, pop); c.translate(-L.px, -L.resY);
    drawPlate(c, L.px, L.resY + 4, pr, 1);
    drawSliced(c, L.px, L.resY, (L.resR * pk) / L.R, 1);
    c.restore();
  },
};

// shared shop drawing: living light over the painted shop (oven fire, lamps, fairy bulbs) + customer
function shopDynamic(c) {
  const L = G.L, O = L.oven, B = L.bgShop;
  c.save(); c.globalCompositeOperation = "lighter";
  drawGlow(c, O.x, O.y, O.r * 1.5, 0.3 + Math.sin(G.t * 9) * 0.05 + Math.sin(G.t * 15.7) * 0.04, "236,150,90");
  BG.shop.lamps.forEach(([x, y], i) => drawGlow(c, B.toX(x), B.toY(y), 70 * B.k * 1.6, 0.2 + Math.sin(G.t * 1.3 + i) * 0.04));
  BG.shop.bulbs.forEach(([x, y], i) => drawGlow(c, B.toX(x), B.toY(y), 15, 0.35 + Math.sin(G.t * 2 + i * 1.7) * 0.22));
  c.restore();
  drawFire(c, O.x, O.y + O.r * 0.35, O.r * 0.35, O.r * 0.55, G.t, 0.55);
  if (G.cust && G.scene !== "title") drawDuckS(c, G.cust);
}

// ── main loop ──────────────────────────────────────────────
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  G.t += dt; G.sceneT += dt;
  const S = SCENES[G.scene];
  if (S && S.update) S.update(dt);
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
  const bgName = { title: "shop", order: "shop", serve: "shop", result: "shop", oven: "oven" }[sc] || "table";
  if (sc !== "result") ctx.drawImage(bg(bgName), shx * G.dpr * G.s, shy * G.dpr * G.s, cv.width, cv.height);
  const k = G.s * G.dpr;
  ctx.setTransform(k, 0, 0, k, (G.ox + shx * G.s) * G.dpr, (G.oy + shy * G.s) * G.dpr);
  const S = SCENES[sc];
  if (sc === "title") {
    shopDynamic(ctx);
    drawCounterLayer();
    drawDuckS(ctx, G.chef);
  } else if (sc === "order" || sc === "serve") {
    // Fix v3: no bg-shop-front occlusion here — the customer stands in front of the counter, fully visible.
    if (sc === "serve") {
      const L = G.L, k = 0.62, x = SERVE_PLATE_X, y = L.counterY - 6;
      pizzaRender();
      // v4: painted plate under the served pizza (pizza ≈ 80% of the plate radius so the floral rim shows)
      drawPlate(ctx, x, y + 3, L.R * k * Math.max(1, G.pizza.dough) * 1.16, 0.42);
      drawSliced(ctx, x, y, k, 0.42);
    }
    S.draw(ctx);
    drawDuckS(ctx, G.chef);
  } else if (S && S.draw) S.draw(ctx);
  drawParts(ctx);
  drawTrans(ctx);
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
function wireUI() {
  wireBtn("#btn-start", () => { audio.unlock(); goto("order"); });
  wireBtn("#btn-sound", () => { save.muted = !save.muted; persist(); applySettings(); if (!save.muted) audio.plink(); });
  wireBtn("#btn-take", () => { show("#bubble", false); show("#btn-take", false); G.step = 0; goto("dough"); });
  wireBtn("#btn-done", () => { const S = SCENES[G.scene]; if (S && S.finish) S.finish(); });
  wireBtn("#btn-pull", () => SCENES.oven.pull());
  wireBtn("#btn-next", () => goto("order"));
  wireBtn("#btn-gear", () => { show("#settings"); applySettings(); });
  wireBtn("#btn-close", () => show("#settings", false));
  wireBtn("#btn-home", () => { show("#settings", false); audio.fireStop(); goto("title"); });
  $("#set-sound").addEventListener("change", (e) => { save.muted = !e.target.checked; persist(); applySettings(); });
  $("#set-music").addEventListener("change", (e) => { save.music = e.target.checked; persist(); applySettings(); });
  $("#set-vol").addEventListener("input", (e) => { save.vol = e.target.value / 100; persist(); audio.setVolume(save.vol); audio.plink(); });
  $("#set-vib").addEventListener("change", (e) => { save.haptics = e.target.checked; persist(); buzz(20); });
  if (!canVibrate) { $("#row-vib").classList.add("hide"); }
  $("#set-note").textContent = `${GAME_TITLE} ${SUBTITLE} · hand-drawn style art (AI concept-grade)`;
  $("#settings").addEventListener("pointerdown", (e) => { if (e.target.id === "settings") show("#settings", false); });
}

// ── iOS: no scroll / zoom / double-tap / rubber band ───────
function lockGestures() {
  const ok = (t) => t && t.closest && t.closest("input[type=range]");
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
        scene: G.scene, step: G.step, stepId: STEPS[G.step]?.id ?? null, transitioning: !!G.trans,
        customer: G.cust?.def.id ?? null, customerName: G.cust?.def.en ?? null, recipe: G.cust?.def.recipe ?? null,
        need: G.cust ? RECIPES[G.cust.def.recipe].need : null,
        coins: save.coins, served: save.served,
        dough: P?.dough, sauce: P ? coverage(P.sauceGrid, covRad()) : 0, cheese: P ? coverage(P.cheeseGrid, covRad()) : 0,
        toppings: toppingCounts(), bake: P?.bake, ovenPhase: G.ov?.phase ?? null, cuts: P?.cuts.length ?? 0,
        scores: P?.scores, result: G.score, audioReady: audio.ready, muted: save.muted,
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
      };
    },
    // Debug helper (not used by the gesture test): finish the current step instantly.
    autoStep() { const S = SCENES[G.scene]; if (S && S.finish) S.finish(); },
    resetSave() { save = { ...DEFAULT_SAVE }; persist(); setCoins(); },
  };
}

// ── boot ───────────────────────────────────────────────────
export async function boot() {
  document.title = `${GAME_TITLE} ${SUBTITLE}`;
  lockGestures();
  exposeHook();
  // preload every image behind a small loading card (no layout jank: nothing draws until all are decoded)
  const fill = $("#load-fill");
  await preload((p) => { fill.style.width = Math.round(p * 100) + "%"; });
  TRAY_ORDER.forEach((t) => { G.toppingIcons[t] = imgURL("top-" + t); });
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
