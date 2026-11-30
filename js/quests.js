// ── v5c ราชโองการประจำวัน: daily royal decrees (30-day rotation, 3 quests/day, chest bonus) ──
// Day index = (local days since the first play) % 30 + 1, so every player starts on day 1 and loops after 30.
// Missing a day loses nothing: no streaks, no pressure copy. Resets at local midnight.
// Retry-safe: each quest credits a given order/level at most once (the best attempt counts, never the sum).
import { DAILY_ROTATION } from "./quests-data.js";
export { DAILY_ROTATION };
import { TOPPINGS, RECIPES, CUSTOMERS } from "./content.js";

export const REWARD = { chest: { coins: 50, stars: 1 } };
const SLOT_REWARD = [{ coins: 20, stars: 0 }, { coins: 30, stars: 0 }, { coins: 40, stars: 1 }];
// same-tier fallbacks for quests that need something the player hasn't unlocked yet (unique per day slot)
const FALLBACK = [
  [{ type: "serve_any", params: {}, target: 3 }, { type: "happy", params: {}, target: 2 }, { type: "perfect_dough", params: {}, target: 1 }, { type: "use_topping", params: { t: "tomato" }, target: 10 }],
  [{ type: "stars3", params: {}, target: 1 }, { type: "perfect_bake", params: {}, target: 2 }, { type: "score", params: { min: 85 }, target: 2 }, { type: "even_sauce", params: {}, target: 2 }],
  [{ type: "memory", params: { peek: true }, target: 1 }, { type: "score", params: { min: 92 }, target: 1 }, { type: "happy", params: {}, target: 4 }, { type: "memory", params: { stars: 3 }, target: 1 }],
];
const STREAK = new Set(["no_wrong"]);
const isStreak = (q) => STREAK.has(q.type) || (q.type === "stars3" && q.params.consec) || (q.type === "memory" && q.params.streak);

export function dateStr(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function daysBetween(a, b) { const p = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 86400000); }

/** quest text (Thai first + small English) */
export function questText(q) {
  const p = q.params || {}, t = q.target, tn = (k) => TOPPINGS[k]?.th || k, dn = (k) => CUSTOMERS[k]?.th || k;
  switch (q.type) {
    case "serve_slices": return [`เสิร์ฟพิซซ่าหั่น ${p.n} ชิ้น ${t} ถาด`, `Serve ${t} pizza cut into ${p.n}`];
    case "stars3": return p.consec ? [`ได้ 3 ดาว ${t} ถาดติด`, `3 stars, ${t} in a row`] : [`ได้ 3 ดาว ${t} ครั้ง`, `Get 3 stars ×${t}`];
    case "memory": {
      if (p.previewS) return [`ดูแค่ ${p.previewS} วินาทีแล้วทำให้ถูก ${t} ถาด`, `Memory: ${p.previewS}s look, ×${t}`];
      if (p.acc) return [`จำตำแหน่งแม่น ${p.acc}% ขึ้นไป ${t} ถาด`, `Memory: ${p.acc}%+ placement ×${t}`];
      if (p.stars) return [`จำหน้าพิซซ่าแล้วได้ 3 ดาว ${t} ถาด`, `Memory with 3 stars ×${t}`];
      if (p.req) return [`จำหน้าพิซซ่าที่มีคำขอพิเศษ ${t} ถาด`, `Memory order with a request`];
      if (p.recipe) return [`จำหน้า${RECIPES[p.recipe]?.th || ""}แล้วทำให้ถูก`, `Memory: ${RECIPES[p.recipe]?.en || ""}`];
      if (p.peek === false) return [`จำหน้าพิซซ่าโดยไม่ดูซ้ำ ${t} ถาด`, `Memory, no peeking ×${t}`];
      if (p.count) return [`จำจำนวนท็อปปิ้งเป๊ะทุกชนิด ${t} ถาด`, `Memory: exact counts ×${t}`];
      if (p.toppings) return [`จำหน้าที่มีท็อปปิ้ง ${p.toppings} ชนิดให้ถูก`, `Memory with ${p.toppings} toppings`];
      if (p.streak) return [`จำถูก ${t} ถาดติดกัน`, `Memory right ×${t} in a row`];
      return [`จำหน้าพิซซ่าแล้วทำให้ถูก ${t} ถาด`, `Remember the pizza ×${t}`];
    }
    case "use_topping": return [`วาง${tn(p.t)}รวม ${t} ชิ้น`, `Place ${t} ${TOPPINGS[p.t]?.en.toLowerCase() || ""}`];
    case "combo_req": return [`ทำออเดอร์ที่มีคำขอ 2 ข้อให้ถูก ${t} ถาด`, `Nail 2-request orders ×${t}`];
    case "req_crisp": return [`อบกรอบพิเศษ ${t} ถาด`, `Extra crispy ×${t}`];
    case "req_thin": return [`ทำแป้งบาง ${t} ถาด`, `Thin crust ×${t}`];
    case "req_cheese": return [`ใส่ชีสเยอะพิเศษ ${t} ถาด`, `Extra cheese ×${t}`];
    case "req_nox": return [`ทำออเดอร์ “ไม่ใส่…” ให้ถูก ${t} ถาด`, `“No …” orders ×${t}`];
    case "req_nospicy": return [`ทำออเดอร์ “ไม่เผ็ด” ${t} ถาด`, `“Not spicy” orders ×${t}`];
    case "page3": return ["เก็บ 3 ดาวครบทุกด่านใน 1 หน้า", "3 stars on a whole page"];
    case "even_slice": return p.n ? [`หั่น ${p.n} ชิ้นเท่ากันเป๊ะ ${t} ถาด`, `${p.n} even slices ×${t}`] : [`หั่นชิ้นเท่ากันทุกชิ้น ${t} ถาด`, `Even slices ×${t}`];
    case "serve_any": return [`เสิร์ฟพิซซ่ารวม ${t} ถาด`, `Serve ${t} pizzas`];
    case "day_stars": return [`เก็บดาวรวม ${t} ดวงวันนี้`, `Collect ${t} stars today`];
    case "score": return [`ได้ ${p.min} คะแนนขึ้นไป ${t} ถาด`, `Score ${p.min}+ ×${t}`];
    case "perfect_dough": return [`แผ่แป้งได้ “แป้งสวยมาก!” ${t} ครั้ง`, `Perfect dough ×${t}`];
    case "perfect_bake": return [`อบพอดีเป๊ะ ${t} ครั้ง`, `Perfect bake ×${t}`];
    case "even_sauce": return [`ทาซอสเต็มวง ${t} ถาด`, `Full sauce ×${t}`];
    case "even_cheese": return [`โรยชีสทั่วถาด ${t} ถาด`, `Full cheese ×${t}`];
    case "fast": return [`เสิร์ฟทันเวลาโบนัส ${t} ถาด`, `Bonus-time serves ×${t}`];
    case "happy": return [`ทำให้ลูกค้ายิ้มดีใจ ${t} คน`, `Make ${t} customers happy`];
    case "no_wrong": return [`ไม่วางท็อปปิ้งผิดเลย ${t} ถาดติด`, `No wrong topping, ${t} in a row`];
    case "serve_duck": return [`เสิร์ฟ${dn(p.d)} ${t} ครั้ง`, `Serve ${CUSTOMERS[p.d]?.en || ""} ×${t}`];
    case "clear_any": return [`ผ่านด่านไหนก็ได้ ${t} ด่าน`, `Clear any ${t} levels`];
    case "clear_new": return [`ผ่านด่านใหม่ ${t} ด่าน`, `Clear a new level`];
    case "hard_level": return [`ผ่านด่านยาก (16–19) ${t} ด่าน`, `Clear a hard level`];
    case "royal_star": return ["ได้ 2 ดาวขึ้นไปในออเดอร์ราชา", "2+ stars on the royal order"];
    case "royal_try": return [`เล่นออเดอร์พิเศษจากราชา ${t} ครั้ง`, "Play the royal order"];
    case "replay_star": return [`เล่นด่านเก่าให้ได้ดาวเพิ่ม ${t} ดวง`, `Win ${t} more star(s) on old levels`];
    case "page_recipe": return [`เสิร์ฟสูตรที่เพิ่งปลดล็อกล่าสุด ${t} ถาด`, `Serve your newest recipe ×${t}`];
    case "festival": return ["เสิร์ฟสูตรเทศกาล 1 ถาด", "Serve a festival recipe"];
    case "perfect_all": return ["แป้ง ซอส อบ หั่น เป๊ะทุกขั้นใน 1 ถาด", "Perfect every step once"];
  }
  return [q.type, ""];
}

/** can this quest be done with what the player has unlocked? ctx from game.js */
function doable(q, ctx) {
  const p = q.params || {};
  switch (q.type) {
    case "serve_slices": return ctx.reqs.has("slices");
    case "use_topping": return ctx.tops.has(p.t);
    case "serve_duck": return ctx.ducks.has(p.d);
    case "combo_req": return ctx.unlocked >= 14;
    case "req_crisp": return ctx.reqs.has("crisp");
    case "req_thin": return ctx.reqs.has("thin");
    case "req_cheese": return ctx.reqs.has("cheese");
    case "req_nox": return ctx.reqs.has("nox");
    case "req_nospicy": return ctx.reqs.has("nospicy");
    case "page3": return ctx.unlocked > 5;
    case "fast": return ctx.unlocked >= 16;
    case "hard_level": return ctx.unlocked >= 16;
    case "royal_star": case "royal_try": return ctx.unlocked >= 20;
    case "replay_star": return ctx.unlocked > 2;
    case "page_recipe": return ctx.recipes.length > 0;
    case "festival": return ctx.festival;
    case "memory": if (p.pattern) return false; if (p.recipe) return ctx.recipes.includes(p.recipe); if (p.req) return ctx.reqs.size > 0; return true;
    case "even_slice": return true;
  }
  return true;
}

/** the 3 quests of a rotation day, with locked ones swapped for unused same-tier fallbacks */
export function resolveDay(day, ctx) {
  const D = DAILY_ROTATION[(day - 1) % 30], used = new Set();
  return D.quests.map((q, slot) => {
    let out = { ...q, slot, reward: q.reward || SLOT_REWARD[slot] };
    if (!doable(q, ctx)) {
      const fb = FALLBACK[slot].find((f, i) => !used.has(i) && doable(f, ctx) && !D.quests.some((o) => o.type === f.type && JSON.stringify(o.params) === JSON.stringify(f.params)));
      const i = FALLBACK[slot].indexOf(fb); used.add(i);
      out = { ...fb, id: `${q.id}-fb${i}`, slot, reward: SLOT_REWARD[slot], fallback: true };
    }
    return out;
  });
}

/** fresh / rolled-over quest state for today */
export function questState(save, ctx, today = dateStr()) {
  let Q = save.quests;
  if (!Q || !Q.cycleStart) Q = save.quests = { cycleStart: today };
  if (Q.date !== today) {
    const day = (((daysBetween(Q.cycleStart, today) % 30) + 30) % 30) + 1;
    Object.assign(Q, { date: today, day, list: resolveDay(day, ctx), credit: {}, streak: {}, claimed: {}, chest: false, dayStars: 0 });
  }
  return Q;
}
export function progressOf(Q, q) {
  if (isStreak(q)) return Math.min(q.target, Q.streak[q.id + ":best"] || 0);
  const c = Q.credit[q.id] || {}; let s = 0; for (const k in c) s += c[k];
  return Math.min(q.target, s);
}
// how much one event is worth for a quest (null = event doesn't apply)
function orderValue(q, ev) {
  const p = q.params || {}, M = ev.memory;
  const req = (t) => ev.reqs.some((r) => r.type === t && r.ok) ? 1 : 0;
  switch (q.type) {
    case "serve_slices": return ev.slices === p.n && ev.reqs.some((r) => r.type === "slices" && r.ok) ? 1 : 0;
    case "stars3": return ev.stars === 3 ? 1 : 0;
    case "memory": {
      if (!M) return null;
      let ok = M.acc >= 70 && M.typesOk;
      if (p.previewS) ok = ok && M.previewS <= p.previewS + 0.01 + (M.perkS || 0);
      if (p.acc) ok = M.acc >= p.acc && M.typesOk;
      if (p.stars) ok = ok && ev.stars === 3;
      if (p.req) ok = ok && ev.reqs.length > 0;
      if (p.recipe) ok = ok && ev.recipe === p.recipe;
      if (p.peek === false) ok = ok && M.peeks === 0;
      if (p.count) ok = ok && M.countOk;
      if (p.toppings) ok = ok && M.types >= p.toppings;
      return ok ? 1 : 0;
    }
    case "use_topping": return ev.counts[p.t] || 0;
    case "combo_req": return ev.reqs.length >= 2 && ev.reqs.every((r) => r.ok) ? 1 : 0;
    case "req_crisp": return req("crisp");
    case "req_thin": return req("thin");
    case "req_cheese": return req("cheese");
    case "req_nox": return req("nox");
    case "req_nospicy": return req("nospicy");
    case "even_slice": return ev.parts.slice >= 0.9 && (!p.n || ev.slices === p.n) ? 1 : 0;
    case "serve_any": return 1;
    case "score": return ev.total >= p.min ? 1 : 0;
    case "perfect_dough": return ev.parts.dough >= 0.95 ? 1 : 0;
    case "perfect_bake": return ev.parts.bake >= 1 ? 1 : 0;
    case "even_sauce": return ev.parts.sauce >= 0.95 ? 1 : 0;
    case "even_cheese": return ev.parts.cheese >= 0.95 ? 1 : 0;
    case "fast": return ev.fast ? 1 : 0;
    case "happy": return ev.happy ? 1 : 0;
    case "serve_duck": return ev.cust === p.d ? 1 : 0;
    case "page_recipe": return ev.newestRecipe ? 1 : 0;
    case "festival": return ev.festival ? 1 : 0;
    case "perfect_all": return ev.parts.dough >= 0.95 && ev.parts.sauce >= 0.95 && ev.parts.bake >= 1 && ev.parts.slice >= 0.9 ? 1 : 0;
    case "day_stars": return ev.stars;
    case "no_wrong": return ev.wrong ? 0 : 1;
  }
  return null;
}
function levelValue(q, ev) {
  switch (q.type) {
    case "clear_any": return ev.stars >= 1 ? 1 : 0;
    case "clear_new": return ev.firstClear ? 1 : 0;
    case "hard_level": return ev.stars >= 1 && ev.index >= 16 && ev.index <= 19 ? 1 : 0;
    case "royal_star": return ev.royal && ev.stars >= 2 ? 1 : 0;
    case "royal_try": return ev.royal ? 1 : 0;
    case "replay_star": return Math.max(0, ev.stars - ev.prevStars) * (ev.prevStars > 0 ? 1 : 0);
    case "page3": return ev.page3 ? 1 : 0;
  }
  return null;
}
/** apply an event; returns quests that just became complete (to toast). key = order/level identity (retry-safe) */
export function questEvent(Q, kind, ev) {
  const done = [];
  for (const q of Q.list) {
    const before = progressOf(Q, q);
    if (before >= q.target) continue;
    const v = kind === "order" ? orderValue(q, ev) : levelValue(q, ev);
    if (v == null) continue;
    if (isStreak(q)) {
      if (kind !== "order") continue;
      const ok = q.type === "no_wrong" ? !ev.wrong : v > 0;
      const cur = ok ? (Q.streak[q.id] || 0) + 1 : 0;
      Q.streak[q.id] = cur; Q.streak[q.id + ":best"] = Math.max(Q.streak[q.id + ":best"] || 0, cur);
    } else {
      const c = (Q.credit[q.id] = Q.credit[q.id] || {});
      c[ev.key] = Math.max(c[ev.key] || 0, v); // best attempt per order/level, never the sum of retries
    }
    if (before < q.target && progressOf(Q, q) >= q.target) done.push(q);
  }
  return done;
}
export const allDone = (Q) => Q.list.every((q) => Q.claimed[q.id]);
