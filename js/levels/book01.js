// ── Book 1 · หมู่บ้านเป็ด (Duck Village) ─────────────────────────────
// One file per book (books 2+ will be lazy-loaded). 20 levels = 4 pages × 5.
// Every 5th level makes the page's recipe in full and unlocks it; L20 = the King's royal order.
// Difficulty rises with the level only (one mode). Every level is passable with no shop perks
// (checked by qa/v5c.mjs with the no-perk "average player" simulation).
//
// Field notes (per level): orders = customers; ducks = customer pool; recipes = recipe pool;
// fixed = hand-made order list [duck, recipe, reqs?]; tops = toppings in the shop that day (distractor bowls);
// reqs = request types that may appear; stars = per-order average score for 1/2/3 stars;
// bake = perfect zone; tol = dough tolerance; time = optional bonus-coin time (never a fail);
// introduces = the one new thing this level teaches; from = the v5 day it was remapped from (save migration).
const T5 = ["pepper", "corn", "tomato", "mushroom", "basil"];
const T7 = [...T5, "olive", "chili"];
const T9 = [...T7, "pineapple", "onion"];
const T9b = ["pepper", "corn", "tomato", "mushroom", "basil", "olive", "onion", "chili"];
const ALL = null; // every topping

// difficulty curve (0–100): base 10 for book 1, ramps to ~60 at L19, L20 = +5 spike
export function difficulty(book, index) {
  const base = 10 + 5 * (book - 1);
  if (index >= 20) return Math.min(90, base + 55);
  return Math.min(85, Math.round(base + (50 * (index - 1)) / 18));
}
const tierOf = (i) => (i <= 5 ? "easy" : i <= 15 ? "medium" : i <= 19 ? "hard" : "royal");
// per-level knobs derived from the curve: stars, bake window, dough tolerance, topping count scale
function knobs(i) {
  const d = difficulty(1, i), k = (d - 10) / 55; // 0 → 1
  const r = (v) => Math.round(v);
  const half = 0.12 - 0.065 * k; // perfect-bake half width: 0.12 → 0.055
  const c = 0.96;
  // loop r1: real pressure ramps with the level — faster bake needle, tighter dough, stricter stars
  // (1★ stays easy for an average player at every level; 2★ needs skill from ~L12; 3★ needs a good player from ~L8)
  return {
    stars: (() => { const s3 = i >= 20 ? 88 : Math.min(89, r(86 + 8 * k)); return [r(50 + 10 * k), Math.min(s3 - 5, r(70 + 25 * k)), s3]; })(), // loop r2: 2★ slope 17 → 25 (avg loses 2★ ~L12–13); loop r3: capped 5 below 3★ so bands stay readable
    bake: [+(c - half).toFixed(3), +(c + half).toFixed(3)],
    rate: +(0.2 + 0.075 * k).toFixed(3), // bake needle speed (bake units / s): 0.20 → ~0.27 at L19
    tol: +(1 - 0.5 * k).toFixed(2),
    cnt: +(0.7 + 0.55 * k).toFixed(2),
  };
}

const RAW = [
  // ── page 1 · มะเขือเทศโหระพา (Margherita) ──
  { th: "พิซซ่าถาดแรก", en: "First pizza", introduces: "dough_sauce", from: 1,
    story: ["วันแรกของครัวหลวง! แผ่แป้ง ทาซอส โรยชีส แล้ววางมะเขือเทศไม่กี่ชิ้นนะ", "Our first day! Stretch, sauce, cheese, a little tomato."],
    cust: ["na", "sali"], tops: T5, reqs: [], trays: 3, fixed: [["na", "sauce"], ["sali", "sauce"]] },
  { th: "มะเขือเทศสด", en: "Fresh tomatoes", introduces: "tomato",
    story: ["มะเขือเทศจากสวนสุกพอดี วางให้ครบตามการ์ดนะ", "Garden tomatoes are ripe. Match the card!"],
    cust: ["na", "sali"], tops: T5, reqs: [], trays: 4, fixed: [["sali", "tomato"], ["na", "tomato"]] },
  { th: "ชีสยืด ๆ", en: "Stretchy cheese", introduces: "cheese",
    story: ["วันนี้โรงชีสส่งชีสมาใหม่ กดค้างแล้วลากโรยให้ทั่วถาดนะ", "Fresh cheese from the dairy: press, hold and sprinkle."],
    cust: ["sali", "na"], tops: T5, reqs: [], trays: 4, fixed: [["sali", "cheesy"], ["na", "cheesy"], ["sali", "tomato"]] }, // loop r2: Sali opens L3 (Na/Sali alternate tray by tray across L1–3; they are the only ducks before L6)
  { th: "โหระพาหอม", en: "Sweet basil", introduces: "basil",
    story: ["ใบโหระพาหอมฟุ้งทั้งครัว ใส่คู่กับมะเขือเทศอร่อยมาก", "Fragrant basil, perfect with tomato."],
    cust: ["sali", "na"], tops: T5, reqs: [], trays: 5, fixed: [["sali", "basil"], ["na", "basil"], ["sali", "tomato", [{ type: "slices", n: 6 }]]] }, // review: one early quirky request (Sali wants 6 slices to share); stars/bake unchanged
  { th: "มาร์เกอริต้าเต็มสูตร", en: "Full Margherita", introduces: "recipe", unlocks: "margherita",
    story: ["ได้เวลาทำสูตรเต็มครั้งแรก! ผ่านด่านนี้แล้วสูตรจะถูกบันทึกในตำรา", "Your first full recipe! Clear it to write it in the cookbook."],
    cust: ["sali", "na"], tops: T5, reqs: [], trays: 5, fixed: [["sali", "margherita"], ["na", "margherita"], ["sali", "margherita"]] },
  // ── page 2 · ผักรวม (Garden Veggie) ──
  { th: "พริกหยวกกรุบ ๆ", en: "Crunchy peppers", introduces: "pepper", from: 2,
    story: ["เซอร์กล้าแวะมาหลังลาดตระเวน วันนี้เราใช้พริกหยวกจากแปลงนะ", "Sir Klah drops by. Today: peppers from the patch."],
    cust: ["klah", "na", "sali"], intro: "klah", tops: T5, reqs: [], trays: 5, fixed: [["klah", "pepper"], ["na", "pepper"], ["sali", "margherita"]] },
  { th: "ข้าวโพดหวาน", en: "Sweet corn", introduces: "corn",
    story: ["ทุ่งข้าวโพดเก็บเกี่ยวแล้ว ข้าวโพดเม็ดเล็กวางให้ครบนะ", "The corn is in! Count those little kernels."],
    cust: ["klah", "na", "sali"], tops: T5, reqs: [], trays: 5, fixed: [["na", "cornpep"], ["klah", "cornpep"], ["sali", "pepper"]] },
  { th: "หอมแดงตากแดด", en: "Sun-dried onion", introduces: "onion",
    story: ["หอมแดงจากโรงตากมาถึงแล้ว ลองใส่ในพิซซ่าข้าวโพดนะ", "Red onions arrive from the drying shed."],
    cust: ["klah", "na", "sali"], tops: T9b, reqs: [], trays: 5, fixed: [["na", "corn"], ["sali", "corn"], ["klah", "cornpep"]] },
  { th: "หั่น 6 ชิ้น", en: "Six slices", introduces: "slices", from: 4,
    story: ["เจ้าหญิงมะลิมาถึงแล้ว! ลูกค้าเริ่มขอให้หั่นตามจำนวน ดูการ์ดดี ๆ นะ", "Princess Mali is here! Watch the slice count."],
    cust: ["mali", "klah", "na", "sali"], intro: "mali", tops: T9b, reqs: ["slices"], trays: 5,
    fixed: [["mali", "margherita", [{ type: "slices", n: 6 }]], ["klah", "corn", [{ type: "slices", n: 6 }]], ["sali", "pepper", [{ type: "slices", n: 4 }]]] },
  { th: "ผักรวมเต็มสูตร", en: "Full Garden Veggie", introduces: "recipe", unlocks: "veggie",
    story: ["ผักจากทุกแปลงพร้อมแล้ว ทำผักรวมเต็มสูตรให้ตลาดหมู่บ้านกัน", "Every patch is ready: the full Garden Veggie!"],
    cust: ["na", "mali", "klah", "sali"], tops: T9b, reqs: ["slices"], trays: 5,
    fixed: [["na", "veggie"], ["mali", "veggie", [{ type: "slices", n: 6 }]], ["klah", "veggie"], ["sali", "veggie"]] },
  // ── page 3 · เห็ดอบหอม (Mushroom Bake) ──
  { th: "เห็ดชายป่า", en: "Forest mushrooms", introduces: "mushroom",
    story: ["เห็ดจากชายป่าหอมมาก เซอร์กล้าชอบที่สุด", "Mushrooms from the forest edge: Sir Klah's favourite."],
    cust: ["klah", "na", "sali", "mali"], tops: T9b, reqs: ["slices"], trays: 5, orders: 3, recipes: ["knight", "veggie", "margherita"] },
  { th: "มะกอกดำ", en: "Black olives", introduces: "olive", from: 7,
    story: ["ต้นมะกอกออกลูกแล้ว ลูกค้าบางคนขอไม่ใส่บางอย่าง อ่านการ์ดดี ๆ นะ", "Olives are ripe. Some say “no …”: read the card."],
    cust: ["klah", "sali", "na", "mali"], tops: T9b, reqs: ["slices", "nox"], firstReq: "nox", trays: 5, orders: 3, recipes: ["olive", "knight", "veggie"] },
  { th: "อย่าเผ็ดนะ!", en: "Not spicy!", introduces: "nospicy", from: 3,
    story: ["พ่อมดฟูชอบพริกเผ็ด แต่บางคนไม่กินเผ็ด ระวังด้วยนะ", "Wizard Foo loves chili, but not everyone does!"],
    cust: ["foo", "klah", "sali", "na", "mali"], intro: "foo", tops: T9b, reqs: ["slices", "nospicy"], firstReq: "nospicy", trays: 5, orders: 3, recipes: ["wizard", "olive", "knight", "margherita"] },
  { th: "อบกรอบพิเศษ", en: "Extra crispy", introduces: "crisp", from: 6,
    story: ["เตาไฟแรงพร้อมแล้ว บางคนขออบกรอบพิเศษ เอาออกช่วงท้ายของช่องเขียวนะ", "The hot oven is ready. Some want it extra crispy."],
    cust: ["foo", "klah", "sali", "na", "mali"], tops: T9b, reqs: ["slices", "nospicy", "crisp", "cheese"], firstReq: "crisp", trays: 5, orders: 4, recipes: ["wizard", "olive", "knight", "veggie", "margherita"], req2: 0.1 },
  { th: "เห็ดอบหอมเต็มสูตร", en: "Full Mushroom Bake", introduces: "recipe", unlocks: "mushroom",
    story: ["บ้านพ่อมดฟูหอมกลิ่นเห็ด ทำเห็ดอบหอมเต็มสูตรกัน", "Wizard Foo's house smells of mushrooms: the full Mushroom Bake!"],
    cust: ["foo", "klah", "sali", "mali"], tops: T9b, reqs: ["slices", "crisp", "cheese"], trays: 5,
    fixed: [["sali", "mushroom"], ["foo", "mushroom", [{ type: "crisp" }]], ["klah", "mushroom", [{ type: "slices", n: 6 }]], ["mali", "mushroom", [{ type: "cheese" }]]] },
  // ── page 4 · กุ้งสับปะรด (Shrimp & Pineapple) ──
  { th: "กุ้งตัวโต", en: "Big shrimp", introduces: "shrimp", from: 8,
    story: ["กัปตันหอยกลับจากทะเลพร้อมกุ้ง ทำเร็ว ๆ ได้เหรียญโบนัส (ไม่รีบก็ได้)", "Captain Hoi brings shrimp. Be quick for bonus coins (optional)."],
    cust: ["hoi", "foo", "mali", "na", "sali", "klah"], intro: "hoi", tops: ALL, reqs: ["slices", "nospicy", "cheese", "crisp", "nox"], trays: 5, orders: 4, recipes: ["seafood", "shrimpbasil", "mushroom", "veggie", "olive", "wizard"], time: 90, req2: 0.25 },
  { th: "สับปะรดหวาน", en: "Sweet pineapple", introduces: "pineapple", from: 9,
    story: ["แผงสับปะรดเปิดแล้ว เจ้าหญิงมะลิชอบของหวานที่สุด", "The pineapple stall is open: Princess Mali's favourite."],
    cust: ["mali", "hoi", "foo", "na", "sali", "klah"], tops: ALL, reqs: ["slices", "nospicy", "cheese", "crisp", "nox"], trays: 6, orders: 4, recipes: ["sweet", "seafood", "corn", "knight", "margherita", "wizard"], time: 85, req2: 0.35 },
  { th: "แป้งบางกรอบ", en: "Thin & light", introduces: "thin", from: 5,
    story: ["ลานแป้งบางของหมู่บ้าน! แผ่แป้งให้ถึงวงนอกสุดนะ", "The thin-crust square: stretch to the outer ring."],
    cust: ["mali", "hoi", "foo", "na", "sali", "klah"], tops: ALL, reqs: ["slices", "nospicy", "cheese", "thin", "crisp", "nox"], firstReq: "thin", trays: 6, orders: 4, time: 82, req2: 0.45 },
  { th: "ลูกค้ามาต่อคิว", en: "The queue", introduces: "queue", from: 10,
    story: ["หน้าร้านคิวยาวเลย! ลูกค้ามาต่อกัน ทำทันได้โบนัส ไม่ทันก็ไม่เป็นไรนะ", "A long queue! Bonus coins if quick — no rush."],
    cust: ["hoi", "foo", "mali", "na", "sali", "klah"], tops: ALL, reqs: ["slices", "nospicy", "cheese", "thin", "crisp", "nox"], trays: 6, orders: 5, time: 78, req2: 0.55, backToBack: true },
  { th: "ราชโองการพิเศษ", en: "The King's royal order", introduces: "royal", from: 12, royal: true, unlocks: "shrimppine",
    story: ["เซอร์กล้านำราชโองการมา! ราชาเป็ดขอกุ้งสับปะรด และถาดหลวงสี่สูตรรวมทุกหน้าในตำรา", "A royal decree! Shrimp & Pineapple, then the Royal Four: every recipe of the book in one pizza."],
    cust: ["hoi", "mali", "klah"], tops: ALL, reqs: ["slices", "crisp", "thin"], trays: 6, time: 80,
    cnt: 1, fixed: [["hoi", "shrimppine", [{ type: "slices", n: 6 }]], ["mali", "shrimppine", [{ type: "crisp" }]], ["klah", "royal", [{ type: "thin" }]]] },
];

export const PAGES = [
  { page: 1, recipe: "margherita", teaches: ["dough_sauce", "tomato", "cheese", "basil"], art: "b01-page",
    ing: [["ui:ing-0", "แป้ง"], ["ui:ing-1", "มะเขือเทศ"], ["ui:ing-2", "ชีส"], ["ui:ing-3", "โหระพา"], ["ui:ing-4", "เต็มสูตร"]] },
  { page: 2, recipe: "veggie", teaches: ["pepper", "corn", "onion", "slices"], art: "b01-page",
    ing: [["top:pepper", "พริกหยวก"], ["top:corn", "ข้าวโพด"], ["top:onion", "หอมแดง"], ["req:slices", "หั่น 6"], ["ui:ing-4", "เต็มสูตร"]] },
  { page: 3, recipe: "mushroom", teaches: ["mushroom", "olive", "nospicy", "crisp"], art: "b01-page",
    ing: [["top:mushroom", "เห็ด"], ["top:olive", "มะกอก"], ["top:chili", "ไม่เผ็ด"], ["req:crisp", "กรอบพิเศษ"], ["ui:ing-4", "เต็มสูตร"]] },
  { page: 4, recipe: "shrimppine", teaches: ["shrimp", "pineapple", "thin", "queue"], art: "b01-page",
    ing: [["top:shrimp", "กุ้ง"], ["top:pineapple", "สับปะรด"], ["req:thin", "แป้งบาง"], ["ui:ing-5", "ต่อคิว"], ["ui:seal-gold", "ราชโองการ"]] },
];
// Node anchors on the page art (1024×1536, Codex scene; bottom → top) + extra anchors per zone for the
// nearest-anchor (Voronoi) colour masks. Pages 2–4 reuse page 1's art for now (page-specific art comes later).
export const ZONES = [
  { node: [465, 1155], extra: [[780, 1130], [300, 1210], [170, 1120], [620, 1260]] },
  { node: [591, 936], extra: [[700, 880], [860, 960], [560, 820], [900, 1040]] },
  { node: [381, 729], extra: [[190, 790], [190, 920], [380, 880], [120, 980]] },
  { node: [519, 534], extra: [[250, 450], [120, 400], [400, 500], [860, 620]] },
  { node: [561, 348], extra: [[700, 330], [820, 460], [420, 200], [180, 230], [880, 210]] },
];
export const ZONE_RECT = [60, 150, 975, 1350];

export const BOOK = {
  id: 1, slug: "village", th: "หมู่บ้านเป็ด", en: "Duck Village", free: true, newElement: "basics",
  newToppings: [], newDucks: ["na", "sali", "klah", "mali", "foo", "hoi"], baseDifficulty: 10,
  levels: RAW.map((L, k) => {
    const index = k + 1, kn = knobs(index), page = Math.ceil(index / 5);
    return {
      id: `b01-l${String(index).padStart(2, "0")}`, book: 1, page, index, tier: tierOf(index), difficulty: difficulty(1, index),
      stars: kn.stars, bake: kn.bake, rate: kn.rate, tol: kn.tol, cnt: kn.cnt, recipes: null, gen: null, festival: null, ...L,
    };
  }),
};

// Books 2–15 for the shelf (only titles; book 2 = the "peek at book 2" teaser, 6–15 = coming later)
export const SHELF = [
  { id: 1, th: "หมู่บ้านเป็ด", en: "Duck Village" },
  { id: 2, th: "บึงบัว", en: "Lotus Pond", teaser: "ป้าบัวแม่ค้าเรือ · รากบัว ผักบุ้ง · พิซซ่าครึ่ง-ครึ่ง" },
  { id: 3, th: "ทุ่งข้าวสาลี", en: "Wheat Fields" },
  { id: 4, th: "ป่าเห็ด", en: "Mushroom Forest" },
  { id: 5, th: "ปราสาทราชาเป็ด", en: "Duck King's Castle" },
  ...["ตลาดน้ำ", "ชายหาด", "ภูเขาหิมะ", "สวนผลไม้", "ทุ่งดอกไม้", "ป่าไผ่", "ตลาดกลางคืน", "เกาะเมฆ", "ท่าเรือหลวง", "งานฉลองใหญ่ของราชา"].map((th, i) => ({ id: 6 + i, th, soon: true })),
];
