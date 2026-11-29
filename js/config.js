// ─────────────────────────────────────────────────────────────
//  The ONE place for the game's name. Everything (incl. <title>)
//  reads from here. Name is a working title, not final.
// ─────────────────────────────────────────────────────────────
export const GAME_TITLE = "Pond Oven";
export const GAME_TITLE_TH = "พิซซ่าอาณาจักรเป็ด";
export const SUBTITLE = "(prototype)";

export const STORAGE_KEY = "dkp.save.v1";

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

export const TOPPINGS = {
  pepper:   { th: "พริกหยวก",  en: "Bell pepper" },
  corn:     { th: "ข้าวโพด",    en: "Corn" },
  tomato:   { th: "มะเขือเทศ",  en: "Tomato" },
  mushroom: { th: "เห็ด",       en: "Mushroom" },
  basil:    { th: "ใบโหระพา",   en: "Basil" },
};
export const TRAY_ORDER = ["pepper", "corn", "tomato", "mushroom", "basil"];

export const RECIPES = {
  veggie:     { th: "เวจจี้ ดีไลท์",   en: "Veggie Delight", need: { pepper: 6, corn: 8, tomato: 5 } },
  margherita: { th: "มาร์เกริต้า",      en: "Margherita",     need: { tomato: 6, basil: 5 } },
  knight:     { th: "งานเลี้ยงอัศวิน",  en: "Knight's Feast", need: { mushroom: 6, corn: 6, pepper: 3 } },
};

// Customers rotate in this order. Art = hand-drawn sprites assets/img/cust-<sprite>-happy|meh.webp.
// face = [cx, cy, size] head crop (sprite px) for the order-card icon. look.pitch = quack pitch.
export const CUSTOMERS = [
  {
    id: "na", th: "ลุงนา", en: "Uncle Na", roleTh: "ชาวนา", recipe: "veggie",
    lineTh: "สวัสดีจ้า! ขอพิซซ่าผักสด ๆ จากทุ่งสักถาดนะ",
    lineEn: "Hello! One fresh veggie pizza, please.",
    sprite: "na", face: [265, 165, 330],
    look: { pitch: 0.85 },
  },
  {
    id: "sali", th: "ยายสาลี", en: "Granny Sali", roleTh: "คุณยายนักอบ", recipe: "margherita",
    lineTh: "หลานจ๋า ขอมาร์เกริต้าแบบสมัยก่อนนะ",
    lineEn: "A classic Margherita, dear.",
    sprite: "sali", face: [322, 140, 300],
    look: { pitch: 1.05 },
  },
  {
    id: "klah", th: "เซอร์กล้า", en: "Sir Klah", roleTh: "อัศวิน", recipe: "knight",
    lineTh: "ข้าขอพิซซ่าที่สมกับอัศวิน! …แต่ไม่เผ็ดนะ",
    lineEn: "A feast fit for a knight! (not spicy)",
    sprite: "klah", face: [330, 178, 330],
    look: { pitch: 0.75 },
  },
];

export const CHEF = { sprite: "chef", pitch: 1.2 };

export const STEPS = [
  { id: "dough",    th: "แผ่แป้ง",   en: "Dough" },
  { id: "sauce",    th: "ทาซอส",    en: "Sauce" },
  { id: "cheese",   th: "โรยชีส",    en: "Cheese" },
  { id: "toppings", th: "ท็อปปิ้ง",   en: "Toppings" },
  { id: "oven",     th: "อบ",       en: "Bake" },
  { id: "slice",    th: "หั่น",      en: "Slice" },
];

export const INSTR = {
  dough:    { th: "ลากจากกลางออกไป แผ่แป้งให้ถึงวงประ", en: "Drag outward to stretch the dough to the ring" },
  sauce:    { th: "วนนิ้วเป็นวงกลม ทาซอสให้ทั่วแป้ง", en: "Swirl your finger to spread the sauce" },
  cheese:   { th: "ลากหรือแตะค้าง เพื่อโรยชีสให้ทั่ว", en: "Drag or hold to sprinkle cheese" },
  toppings: { th: "ลากท็อปปิ้งจากถาดมาวางตามสูตร", en: "Drag toppings from the trays (drag off to remove)" },
  oven:     { th: "ดันพายขึ้นไปในเตา", en: "Swipe the peel up into the oven" },
  oven2:    { th: "แตะ “เอาออก!” ตอนเข็มอยู่โซนเขียว", en: "Tap “Take out!” in the green zone" },
  slice:    { th: "ปาดนิ้วเป็นเส้นตรงผ่านกลางพิซซ่า 4 ครั้ง", en: "Swipe 4 straight cuts through the middle" },
};

// Scoring weights (sum 100)
export const WEIGHTS = { dough: 15, sauce: 15, cheese: 15, toppings: 25, bake: 20, slice: 10 };

// Bake gauge (bake value grows ~0.2 / s)
export const BAKE = { rate: 0.2, perfectLo: 0.85, perfectHi: 1.07, burnt: 1.2, max: 1.55 };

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
