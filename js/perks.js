// ── v5c Perk equip system "ร้านเครื่องมือเชฟ" (coins only, no real money, 4+) ──
// One equipped item per category (hat / plate / decor). Each perk item has 3 tiers bought with coins.
// Every perk goes through getPerk(stat); totals are clamped so perks help a little but never win for you:
// score bonus ≤ +5 points, tolerances ≤ +16 %. Normal star thresholds never change (the gold plate only affects L20).
export const PERKS = {
  "hat-sage":      { cat: "hat",   stat: "memoryPreviewS", tiers: [1, 1.5, 2],          cost: [120, 200, 320], ico: "eye",   fx: (v) => `ดูหน้าพิซซ่า (ภารกิจจำ) +${v} วิ` },
  "hat-bolt":      { cat: "hat",   stat: ["sauceSpeed", "sauceRing"], tiers: [[0.15, 0.04], [0.25, 0.06], [0.35, 0.08]], cost: [100, 180, 300], ico: "bolt", fx: (v) => `ทาซอสเร็ว +${pc(v[0])} · วงซอส +${pc(v[1])}` },
  "hat-knead":     { cat: "hat",   stat: "doughTol",       tiers: [0.05, 0.08, 0.12],   cost: [100, 180, 300], ico: "dough", fx: (v) => `แผ่แป้งง่ายขึ้น +${pc(v)}` },
  "hat-baker":     { cat: "hat",   stat: "bakeWindow",     tiers: [0.08, 0.12, 0.16],   cost: [150, 250, 400], ico: "flame", fx: (v) => `ช่วงอบพอดีกว้างขึ้น +${pc(v)}` },
  "hat-crown":     { cat: "hat",   stat: "coinMult",       tiers: [0.04, 0.07, 0.10],   cost: [300, 500, 800], ico: "coin",  fx: (v) => `เหรียญจากออเดอร์ +${pc(v)}` },
  "plate-cream":   { cat: "plate", stat: "scoreBonusPct",  tiers: [0.02, 0.04, 0.05],   cost: [90, 160, 260],  ico: "smile", fx: (v) => `ลูกค้าพอใจขึ้น คะแนน +${pc(v)}` },
  "plate-daisy":   { cat: "plate", stat: "forgiveSliceDeg", tiers: [6, 9, 12],          cost: [120, 200, 320], ico: "leaf",  fx: (v) => `เส้นช่วยหั่นดูดไกลขึ้น +${v}° · ยกโทษหั่นเบี้ยว` },
  "plate-board":   { cat: "plate", stat: "newRecipeTip",   tiers: [10, 15, 20],         cost: [150, 250, 400], ico: "tip",   fx: (v) => `ทิป +${v} เหรียญ เมื่อเสิร์ฟสูตรของหน้านั้น` },
  "plate-gold":    { cat: "plate", stat: "royalStarRelief", tiers: [3, 5, 7],           cost: [400, 650, 1000], ico: "crown", fx: (v) => `ออเดอร์ราชา เกณฑ์ดาว −${v} คะแนน` },
  "decor-lantern": { cat: "decor", stat: "patience",       tiers: [0.10, 0.15, 0.20],   cost: [120, 200, 320], ico: "glass", fx: (v) => `เวลาโบนัสด่านยากนานขึ้น +${pc(v)}` },
  "decor-herb":    { cat: "decor", stat: "bonusToppingChance", tiers: [0.10, 0.15, 0.20], cost: [150, 250, 400], ico: "herb", fx: (v, t) => `โอกาส ${pc(v)} ได้สมุนไพรโบนัส (+${t + 2} คะแนน)` },
};
function pc(v) { return Math.round(v * 100) + "%"; }
const CLAMP = { scoreBonusPct: 0.05, doughTol: 0.16, bakeWindow: 0.16, sauceRing: 0.16, sauceSpeed: 0.35, coinMult: 0.1, patience: 0.2, bonusToppingChance: 0.2, memoryPreviewS: 2, forgiveSliceDeg: 12, newRecipeTip: 20, royalStarRelief: 7 };

// ── v6 stage 3: PLACED DECOR perks. Every decor item that is owned and placed in the shop adds a tiny bonus (coins or play only, never real money).
// Each is +2 %; the sum over everything placed is hard-capped at +15 % (DECOR_TOTAL_CAP, scaled down if ever exceeded) and sits on top of the
// gear clamps. None of them touches star thresholds, the score bonus or the 3★ rules — every level stays 3★-able with no perks at all.
export const DECOR_PERKS = {
  "decor-lemon":    { stat: "coinMult",   v: 0.02, ico: "coin",  th: "เหรียญจากออเดอร์" },
  "decor-cat":      { stat: "coinMult",   v: 0.02, ico: "coin",  th: "เหรียญจากออเดอร์" },
  "decor-painting": { stat: "patience",   v: 0.02, ico: "glass", th: "เวลาโบนัสด่านยากนานขึ้น" },
  "decor-stool":    { stat: "doughTol",   v: 0.02, ico: "dough", th: "แผ่แป้งง่ายขึ้น" },
  "decor-bunting":  { stat: "bakeWindow", v: 0.02, ico: "flame", th: "ช่วงอบพอดีกว้างขึ้น" },
  "decor-lotus":    { stat: "sauceRing",  v: 0.02, ico: "leaf",  th: "วงซอสกว้างขึ้น" },
  "decor-board":    { stat: "sauceSpeed", v: 0.02, ico: "bolt",  th: "ทาซอสเร็วขึ้น" },
};
export const DECOR_TOTAL_CAP = 0.15;
export const decorPlaced = (save) => Object.keys(DECOR_PERKS).filter((id) => save.owned && save.owned[id] && !(save.decorOff && save.decorOff[id]));
function decorScale(ids) { const t = ids.reduce((a, id) => a + DECOR_PERKS[id].v, 0); return t > DECOR_TOTAL_CAP ? DECOR_TOTAL_CAP / t : 1; }
/** one decor bonus (fraction) for a stat, after the total cap */
export function decorBonus(save, stat) { const ids = decorPlaced(save), k = decorScale(ids); return ids.reduce((a, id) => a + (DECOR_PERKS[id].stat === stat ? DECOR_PERKS[id].v * k : 0), 0); }
/** total of all placed decor bonuses (fraction, ≤ 0.15) */
export function decorTotal(save) { const ids = decorPlaced(save); return ids.reduce((a, id) => a + DECOR_PERKS[id].v, 0) * decorScale(ids); }
export const decorLine = (id) => { const D = DECOR_PERKS[id]; return D ? `${D.th} +${Math.round(D.v * 100)}%` : ""; };

/** save shape: save.owned[id] = tier (1..3); save.hat / save.plate / save.decorEq = equipped ids */
export function tierOf(save, id) { const v = save.owned[id]; return v === true ? 1 : v | 0; }
export function equippedIds(save) { return [save.hat, save.plate, save.decorEq].filter(Boolean); }
/** total value of one stat from the 3 equipped items (0 when nothing relevant is equipped) */
export function getPerkFrom(save, stat) {
  let sum = 0;
  for (const id of equippedIds(save)) {
    const P = PERKS[id], t = tierOf(save, id); if (!P || !t) continue;
    const v = P.tiers[t - 1];
    if (Array.isArray(P.stat)) { const k = P.stat.indexOf(stat); if (k >= 0) sum += v[k]; }
    else if (P.stat === stat) sum += v;
  }
  return Math.min(sum, CLAMP[stat] ?? sum) + decorBonus(save, stat);
}
export function perkLine(id, tier) { const P = PERKS[id]; if (!P) return ""; const t = Math.max(1, Math.min(3, tier)); return P.fx(P.tiers[t - 1], t); }
// small hand-drawn stat icons (inline SVG, warm ink outline; no emoji)
const S = (p) => `<svg viewBox="0 0 24 24" class="pk-ico">${p}</svg>`;
const O = 'stroke="#6B3E2A" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"';
export const STAT_ICON = {
  eye: S(`<path d="M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6Z" fill="#FFF3DC" ${O}/><circle cx="12" cy="12" r="3.4" fill="#8FB86A" ${O}/>`),
  bolt: S(`<path d="M13.5 2 5 13.5h6L9.5 22 19 9.5h-6.2Z" fill="#F2C45A" ${O}/>`),
  dough: S(`<ellipse cx="12" cy="13" rx="9" ry="6.5" fill="#F3DDB0" ${O}/><path d="M8 12c2-1.6 6-1.6 8 0" fill="none" ${O} opacity=".6"/>`),
  flame: S(`<path d="M12 2.5c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 0-6 1-9Z" fill="#E8894C" ${O}/>`),
  coin: S(`<circle cx="12" cy="12" r="8.5" fill="#F2C45A" ${O}/><circle cx="12" cy="12" r="5" fill="none" ${O} opacity=".55"/>`),
  smile: S(`<circle cx="12" cy="12" r="9" fill="#F7B0B1" ${O}/><path d="M8 13.5c2 2.6 6 2.6 8 0" fill="none" ${O}/><circle cx="9" cy="9.5" r="1" fill="#6B3E2A"/><circle cx="15" cy="9.5" r="1" fill="#6B3E2A"/>`),
  leaf: S(`<path d="M4 20C4 9 10 4 20 4c0 10-5 16-16 16Z" fill="#8FB86A" ${O}/><path d="M5 19 15 9" fill="none" ${O}/>`),
  tip: S(`<path d="M6 9h12l-1.5 11h-9Z" fill="#E4C8A5" ${O}/><circle cx="12" cy="7" r="4" fill="#F2C45A" ${O}/>`),
  crown: S(`<path d="M3 18 4.5 7l4.5 5 3-7 3 7 4.5-5L21 18Z" fill="#F2C45A" ${O}/><circle cx="12" cy="15" r="1.4" fill="#D8402F"/>`),
  glass: S(`<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" fill="#FFF3DC" ${O}/><path d="M9 19c1-2 5-2 6 0Z" fill="#F2C45A"/>`),
  herb: S(`<path d="M12 21V10M12 13c-4 0-6-3-6-6 4 0 6 3 6 6Zm0 2c4 0 6-3 6-6-4 0-6 3-6 6Z" fill="#8FB86A" ${O}/>`),
  none: S(`<rect x="5" y="10.5" width="14" height="3" rx="1.5" fill="#E9D9BF" ${O}/>`),
};
