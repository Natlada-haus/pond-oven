// ─────────────────────────────────────────────────────────────
//  The ONE place for the game's name: "Pond Oven" everywhere.
//  The Thai line under it is a tagline, not a second name.
// ─────────────────────────────────────────────────────────────
export const GAME_TITLE = "Pond Oven";
export const TAGLINE_TH = "ร้านพิซซ่าริมบึง ของเพื่อน ๆ เป็ด";
export const TAGLINE_EN = "Pizza for the pond ducks";
export const VERSION = "v5c";

export const STORAGE_KEY = "dkp.save.v1"; // same key as v4: coins carry over

// Creative-director palette (team-input/creative-director.md §2).
// Reskin v2: every orange/amber/coral is −15% saturation (Nadda 29 Nov "ลดส้มลง 15%"); greens/reds/cream untouched.
export const PAL = {
  terracotta: "#B25038",
  rose: "#D19178",
  sand: "#E4C8A5",
  teal: "#5FB5A6",
  lavender: "#B79BD6",
  crust: "#DEB068",
  tomato: "#D8402F",
  pepper: "#7FB84A",
  corn: "#F4D176",
  cream: "#FFF3DC",
  coral: "#F49286",
  deepCoral: "#C8432F",
  mint: "#2A8C7A",
  cocoa: "#5A3A2E",
  outline: "#6B3E2A",
  heart: "#F7B0B1",
  gold: "#F2C45A",
};

export const CHEF = { sprite: "chef", pitch: 1.2 };

export const STEPS = [
  { id: "dough",    th: "แป้ง",     en: "Dough" },
  { id: "sauce",    th: "ซอส",     en: "Sauce" },
  { id: "cheese",   th: "ชีส",      en: "Cheese" },
  { id: "toppings", th: "ท็อปปิ้ง",  en: "Toppings" },
  { id: "oven",     th: "อบ",      en: "Bake" },
  { id: "slice",    th: "หั่น",     en: "Slice" },
];

export const INSTR = {
  dough:    { th: "ลากนิ้วแผ่แป้งให้ใหญ่ถึงเส้นวงกลม", en: "Drag outward until the dough reaches the circle" },
  doughThin:{ th: "แป้งบาง: แผ่ให้ถึงวงกลมวงนอกนะ", en: "Thin crust: stretch to the outer circle" },
  sauce:    { th: "วนนิ้วเป็นวงกลม ทาซอสให้ทั่วแป้ง", en: "Swirl your finger to spread the sauce" },
  cheese:   { th: "แตะค้างแล้วลาก โรยชีสให้ทั่ว", en: "Hold and drag to sprinkle cheese" },
  cheeseX:  { th: "ชีสเยอะพิเศษ: โรยซ้ำให้หนาทั้งถาด", en: "Extra cheese: go over it twice" },
  toppings: { th: "ลากท็อปปิ้งจากชามมาวางตามสูตร", en: "Drag toppings from the bowls · drag off to remove" },
  oven:     { th: "ดันพายขึ้นไปในเตา", en: "Swipe the peel up into the oven" },
  oven2:    { th: "แตะ “เอาออก!” ตอนเข็มอยู่ในช่องเขียว", en: "Tap “Take out!” in the green zone" },
  oven2c:   { th: "อบกรอบพิเศษ: เอาออกช่วงท้ายของช่องเขียว", en: "Extra crispy: take out late in the green zone" },
  slice:    { th: "ปาดนิ้วผ่านกลางพิซซ่า {c} ครั้ง ได้ {n} ชิ้น", en: "Swipe {c} straight cuts through the middle → {n} slices" },
};

// Scoring weights (sum 100)
export const WEIGHTS = { dough: 15, sauce: 15, cheese: 15, toppings: 25, bake: 20, slice: 10 };

// Bake gauge (bake value grows ~0.2 / s)
export const BAKE = { rate: 0.2, perfectLo: 0.85, perfectHi: 1.07, burnt: 1.2, max: 1.55 }; // lo/hi are overridden per day

// ── Reskin v2 image backgrounds (900x1350, cover-fit). Anchors are in image px. ──
export const BG = {
  W: 900, H: 1350,
  shop: { focusX: 470, counterY: 788, frontTop: 630, oven: { x: 762, y: 700, r: 70 },
    lamps: [[85, 388], [560, 420]],
    bulbs: [[390, 336], [434, 354], [470, 356], [506, 354], [541, 334], [577, 336], [626, 345], [670, 331], [738, 289], [884, 330]] },
  table: { focusX: 450 },
  // oven mouth: semicircle centre (x, archY) radius r, vertical sides down to floorY; fire base at fireY; hearth ledge ledgeY
  oven: { focusX: 440, x: 440, archY: 642, r: 238, floorY: 792, fireY: 622, ledgeY: 846 },
};
