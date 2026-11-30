// v5 game content: toppings, recipes, customers (voices), special requests, days, shop.
// Everything Thai-first; English is the small second line.
import { rng } from "./util.js";

// sprite = image file under assets/img (checked by eye). spicy marks the chili.
export const TOPPINGS = {
  pepper:    { th: "พริกหยวก",   en: "Bell pepper", sprite: "toppings-0", bowl: "bowls-0" },
  corn:      { th: "ข้าวโพด",     en: "Corn",        sprite: "toppings-1", bowl: "bowls-1" },
  tomato:    { th: "มะเขือเทศ",   en: "Tomato",      sprite: "toppings-2", bowl: "bowls-2" },
  mushroom:  { th: "เห็ด",        en: "Mushroom",    sprite: "toppings-3", bowl: "bowls-3" },
  basil:     { th: "โหระพา",     en: "Basil",       sprite: "toppings-4", bowl: "bowls-4" },
  olive:     { th: "มะกอกดำ",    en: "Olive",       sprite: "toppings2-0" },
  onion:     { th: "หอมแดง",     en: "Red onion",   sprite: "toppings2-1" },
  chili:     { th: "พริกเผ็ด",    en: "Chili",       sprite: "toppings2-2", spicy: true },
  shrimp:    { th: "กุ้ง",         en: "Shrimp",      sprite: "toppings2-3" },
  pineapple: { th: "สับปะรด",    en: "Pineapple",   sprite: "toppings2-4" },
};
export const TOP_ORDER = ["pepper", "corn", "tomato", "mushroom", "basil", "olive", "onion", "chili", "shrimp", "pineapple"];
export const TOP_PITCH = { pepper: 1, corn: 1.25, tomato: 0.85, mushroom: 0.95, basil: 1.15, olive: 0.9, onion: 1.05, chili: 1.3, shrimp: 0.8, pineapple: 1.1 };

// base counts (scaled per day by day.cnt, min 2)
export const RECIPES = {
  margherita: { th: "มะเขือเทศโหระพา", en: "Margherita",       need: { tomato: 5, basil: 4 } },
  veggie:     { th: "ผักรวม",          en: "Garden Veggie",    need: { pepper: 5, corn: 7, tomato: 4 } },
  knight:     { th: "งานเลี้ยงอัศวิน",  en: "Knight's Feast",   need: { mushroom: 5, corn: 5, pepper: 3 } },
  mushroom:   { th: "เห็ดอบหอม",       en: "Mushroom Bake",    need: { mushroom: 6, olive: 4, basil: 3 } },
  sweet:      { th: "สับปะรดหวาน",     en: "Sweet Pineapple",  need: { pineapple: 5, corn: 5, tomato: 3 } },
  corn:       { th: "ข้าวโพดหวาน",     en: "Sweet Corn",       need: { corn: 8, pepper: 3, onion: 3 } },
  wizard:     { th: "เผ็ดร้อนพ่อมด",    en: "Wizard's Fire",    need: { chili: 4, olive: 4, onion: 4 } },
  olive:      { th: "มะกอกลึกลับ",     en: "Mystic Olive",     need: { olive: 6, mushroom: 4, pepper: 3 } },
  shrimppine: { th: "กุ้งสับปะรด",     en: "Shrimp & Pineapple", need: { shrimp: 4, pineapple: 4, onion: 3 } },
  seafood:    { th: "ทะเลรวม",         en: "Seafood Sail",     need: { shrimp: 5, olive: 3, onion: 3, basil: 2 } },
  shrimpbasil:{ th: "กุ้งโหระพา",      en: "Shrimp Basil",     need: { shrimp: 5, basil: 4, chili: 2 } },
  // v5b festival recipes (only appear when that star-unlocked corner is switched on; base toppings only)
  krathong:   { th: "กระทงริมบึง",     en: "Krathong Special", need: { corn: 5, basil: 4, pepper: 3 }, festival: "lantern" },
  winter:     { th: "อุ่นใจหน้าหนาว",   en: "Winter Warmer",    need: { mushroom: 5, corn: 4, tomato: 3 }, festival: "winter" },
};
export const BASE_RECIPES = Object.keys(RECIPES).filter((k) => !RECIPES[k].festival);

// Voices: na = warm farmer (…จ้า), sali = granny (หลานจ๋า), klah = knight (ข้า/เจ้า), mali = sweet princess (…ค่ะ),
// foo = mysterious wizard (ฮึ ฮึ), hoi = cheerful sea captain (ฮอย!). face = head crop [cx, cy, size] on the sprite.
export const CUSTOMERS = {
  na: {
    th: "ลุงนา", en: "Uncle Na", roleTh: "ชาวนา", roleEn: "Farmer", sprite: "na", face: [265, 165, 330], pitch: 0.85,
    fav: ["veggie", "corn"],
    hello: [["สวัสดีจ้า! ขอพิซซ่าจากผักในทุ่งสักถาดนะ", "Hello! Something from the fields, please."],
            ["วันนี้ข้าวโพดหวานเป็นพิเศษ ทำให้ลุงสักถาดนะจ้า", "The corn is extra sweet today!"]],
    good: [["เยี่ยมเลยจ้า!", "Lovely!"], ["มือดีเหมือนชาวนาเลย", "Good hands!"], ["หอมจัง!", "Smells great!"]],
    oops: [["อ้าว ไม่เป็นไรจ้า", "Oh, no worries."], ["ค่อย ๆ ทำนะ", "Take it easy."]],
    happy: [["อร่อยเหมือนผักเพิ่งเก็บเลยจ้า!", "Fresh as the morning harvest!"]],
    neutral: [["ก็อร่อยดีนะ ขอบใจจ้า", "Pretty good, thank you."]],
    meh: [["เอ… ครั้งหน้าลองใหม่นะจ้า", "Hmm… try again next time."]],
    spicy: [["โอ๊ย เผ็ดจ้า!", "Ouch, spicy!"]],
  },
  sali: {
    th: "ยายสาลี", en: "Granny Sali", roleTh: "คุณยายนักอบ", roleEn: "Baker granny", sprite: "sali", face: [322, 140, 300], pitch: 1.05,
    fav: ["margherita", "mushroom"],
    hello: [["หลานจ๋า ขอพิซซ่าแบบสมัยก่อนนะ", "A classic one, dear."],
            ["ยายอยากกินอะไรหอม ๆ อุ่น ๆ จ้ะหลาน", "Something warm and fragrant, dear."]],
    good: [["เก่งจริงหลานยาย", "Clever child!"], ["ดีมากจ้ะ", "Very good, dear."], ["เหมือนยายทำเองเลย", "Just like mine!"]],
    oops: [["ไม่เป็นไรนะหลาน", "It's alright, dear."], ["ใจเย็น ๆ จ้ะ", "Slowly now."]],
    happy: [["ขอบกำลังดี หลานเก่งขึ้นนะ", "Perfect crust, you've grown!"]],
    neutral: [["อร่อยดีจ้ะ ขอบใจนะหลาน", "Nice, thank you dear."]],
    meh: [["ยายว่าลองอีกทีนะจ๊ะ", "Let's try once more, dear."]],
    spicy: [["ว้าย เผ็ดไปสำหรับยาย!", "Too hot for granny!"]],
  },
  klah: {
    th: "เซอร์กล้า", en: "Sir Klah", roleTh: "อัศวิน", roleEn: "Knight", sprite: "klah", face: [330, 178, 330], pitch: 0.75,
    fav: ["knight", "olive"],
    hello: [["ข้าขอพิซซ่าที่สมกับอัศวิน! …แต่ไม่เผ็ดนะ", "A feast fit for a knight! (not spicy)"],
            ["เจ้าเชฟ! ทำพิซซ่าให้ข้าก่อนออกลาดตระเวนที", "Chef! A pizza before my patrol!"]],
    good: [["กล้าหาญมาก!", "Brave work!"], ["สมกับเป็นเชฟของข้า!", "Worthy of my chef!"], ["ฮึบ! ดีเยี่ยม", "Splendid!"]],
    oops: [["อย่าท้อนะเจ้า!", "Don't give up!"], ["อัศวินก็พลาดได้", "Even knights slip."]],
    happy: [["สมกับงานเลี้ยงแล้ว กล้าจัดว่าดี!", "A true feast! Well done!"]],
    neutral: [["ก็พอผ่านได้ ขอบใจเจ้า", "It will do. Thanks."]],
    meh: [["ข้าว่าเจ้าต้องฝึกอีกหน่อย", "More training needed."]],
    spicy: [["ม…มีพริก! ข้าบอกแล้วว่าไม่เผ็ด!", "Chili?! I said not spicy!"]],
  },
  mali: {
    th: "เจ้าหญิงมะลิ", en: "Princess Mali", roleTh: "เจ้าหญิง", roleEn: "Princess", sprite: "mali", face: [205, 112, 236], pitch: 1.3,
    fav: ["sweet", "shrimppine"],
    hello: [["สวัสดีค่ะ ขอพิซซ่าหวาน ๆ น่ารัก ๆ สักถาดนะคะ", "Hello! Something sweet and pretty, please."],
            ["วันนี้มีงานเลี้ยงน้ำชา ขอพิซซ่าสวย ๆ ค่ะ", "A pretty pizza for my tea party!"]],
    good: [["น่ารักจังเลยค่ะ!", "So pretty!"], ["ว้าว เก่งมากค่ะ", "Wow, so good!"], ["สวยเหมือนดอกไม้เลย", "Like a flower!"]],
    oops: [["อุ๊ย ไม่เป็นไรนะคะ", "Oops, it's okay!"], ["ลองใหม่ได้ค่ะ", "You can fix it!"]],
    happy: [["อร่อยสมกับงานเลี้ยงในวังเลยค่ะ!", "Fit for the palace!"]],
    neutral: [["อร่อยดีค่ะ ขอบคุณนะคะ", "Nice, thank you!"]],
    meh: [["หนูว่าครั้งหน้าจะอร่อยกว่านี้ค่ะ", "Next time will be tastier!"]],
    spicy: [["เผ็ดไปสำหรับเจ้าหญิงค่ะ!", "Too spicy for a princess!"]],
  },
  foo: {
    th: "พ่อมดฟู", en: "Wizard Foo", roleTh: "พ่อมด", roleEn: "Wizard", sprite: "foo", face: [228, 178, 290], pitch: 0.95,
    fav: ["wizard", "olive"],
    hello: [["ฮึ ฮึ… ขอพิซซ่าที่ร้อนแรงดั่งเวทไฟ!", "Heh heh… a pizza hot as fire magic!"],
            ["ดวงดาวบอกว่าข้าต้องกินมะกอกคืนนี้", "The stars say: olives tonight."]],
    good: [["อับรา…เยี่ยม!", "Abra… splendid!"], ["เวทมนตร์ชัด ๆ!", "Pure magic!"], ["ฮึ ฮึ ดีมาก", "Heh, very good."]],
    oops: [["คาถาพลาดนิดหน่อย", "A tiny misspell."], ["ไม่เป็นไร ร่ายใหม่ได้", "Cast it again."]],
    happy: [["ร้อนแรงสมเป็นเวทไฟ! ฮึ ฮึ", "Fiery like my spells!"]],
    neutral: [["เวทนี้พอใช้ได้", "A decent spell."]],
    meh: [["คาถายังไม่ขลังนะ", "The magic is weak today."]],
    spicy: [["ฮึ ฮึ เผ็ดดี!", "Nice and hot!"]],
  },
  hoi: {
    th: "กัปตันหอย", en: "Captain Hoi", roleTh: "กัปตันเรือ", roleEn: "Sea captain", sprite: "hoi", face: [245, 150, 300], pitch: 0.7,
    fav: ["seafood", "shrimpbasil"],
    hello: [["ฮอย! ลูกเรือหิวแล้ว ขอพิซซ่าทะเลถาดใหญ่!", "Ahoy! My crew is hungry!"],
            ["เพิ่งกลับจากทะเล ขอพิซซ่ากุ้งหน่อยลูกเรือ", "Back from sea, shrimp please!"]],
    good: [["ฮอย! เยี่ยม!", "Ahoy, great!"], ["ลมดีเลยลูกเรือ", "Fair winds!"], ["ดีกว่าเสบียงบนเรือ!", "Better than ship food!"]],
    oops: [["คลื่นแรงไปนิด", "Choppy waters."], ["ไม่เป็นไร ถือหางเสือให้มั่น", "Steady the wheel."]],
    happy: [["อร่อยจนอยากชักธงฉลอง! ฮอย!", "Raise the flags! Ahoy!"]],
    neutral: [["ใช้ได้เลยลูกเรือ", "Not bad, sailor."]],
    meh: [["เรือยังไม่ถึงฝั่งนะ ลองอีกที", "Not ashore yet, try again."]],
    spicy: [["เผ็ดเหมือนแดดกลางทะเล!", "Hot as the sea sun!"]],
  },
};

// Special requests. icon = key used by the UI.
//  slices: cuts = n/2 straight cuts. thin: dough target 1.12 (stretch to the OUTER ring → thinner, bigger base).
//  crisp: pull in the late part of the perfect bake zone. cheese: 2+ layers of cheese everywhere. nospicy: no chili.
//  nox: one recipe topping must be left out.
export const REQ_PENALTY = 12;
export function reqText(r) {
  switch (r.type) {
    case "slices": return { th: `หั่น ${r.n} ชิ้น`, en: `${r.n} slices` };
    case "nospicy": return { th: "ไม่เผ็ดนะ", en: "No chili" };
    case "thin": return { th: "แป้งบาง ขอบบาง", en: "Thin crust" };
    case "crisp": return { th: "อบกรอบพิเศษ", en: "Extra crispy" };
    case "cheese": return { th: "ชีสเยอะพิเศษ", en: "Extra cheese" };
    case "nox": return { th: `ไม่ใส่${TOPPINGS[r.top].th}`, en: `No ${TOPPINGS[r.top].en.toLowerCase()}` };
  }
  return { th: "", en: "" };
}

// ── Days ───────────────────────────────────────────────────
// stars = per-order average score needed for 1/2/3 stars (day total = average × orders).
// bake = perfect zone [lo, hi]; tol = dough tolerance factor (smaller = stricter); time = optional bonus target (s).
const D = (o) => o;
const DAY_LIST = [
  D({ th: "วันเปิดร้าน", en: "Opening day", story: ["วันแรกของร้านเรา! ลุงนากับยายสาลีจะมาเป็นลูกค้าคนแรกนะ", "Our first day! Uncle Na and Granny Sali are coming."],
      cust: ["na", "sali"], recipes: ["veggie", "margherita"], tops: ["pepper", "corn", "tomato", "mushroom", "basil"], reqs: [], cnt: 0.7, trays: 5,
      fixed: [["na", "veggie"], ["sali", "margherita"]], stars: [50, 70, 86], bake: [0.84, 1.08], tol: 1 }),
  D({ th: "อัศวินมาเยือน", en: "A knight visits", story: ["วันนี้เซอร์กล้าจะแวะมา และลูกค้าเริ่มขอให้หั่นตามจำนวนแล้วนะ", "Sir Klah drops by. Watch the slice count!"],
      cust: ["na", "sali", "klah"], recipes: ["veggie", "margherita", "knight"], tops: ["pepper", "corn", "tomato", "mushroom", "basil"], reqs: ["slices"], cnt: 0.8, trays: 5,
      fixed: [["klah", "knight", [{ type: "slices", n: 6 }]], ["sali", "margherita", [{ type: "slices", n: 4 }]], ["na", "veggie"]], stars: [52, 72, 87], bake: [0.85, 1.07], tol: 1 }),
  D({ th: "อย่าเผ็ดนะ!", en: "Not spicy!", story: ["มีมะกอกกับพริกเผ็ดมาใหม่ ระวังลูกค้าที่ไม่กินเผ็ดด้วยนะ", "New: olives and chili. Mind who hates spicy!"],
      cust: ["na", "sali", "klah"], recipes: ["veggie", "margherita", "knight", "mushroom"], tops: ["pepper", "corn", "tomato", "mushroom", "basil", "olive", "chili"], reqs: ["slices", "nospicy"], cnt: 0.85, trays: 5,
      fixed: [["sali", "mushroom", [{ type: "nospicy" }]], ["klah", "knight", [{ type: "nospicy" }]], ["na", "veggie", [{ type: "slices", n: 6 }]]], stars: [55, 73, 88], bake: [0.85, 1.07], tol: 0.95 }),
  D({ th: "เจ้าหญิงมาแล้ว", en: "The princess", story: ["เจ้าหญิงมะลิชอบของหวาน สับปะรดมาถึงร้านแล้ว!", "Princess Mali loves sweet things. Pineapple is here!"],
      cust: ["mali", "na", "sali", "klah"], recipes: ["veggie", "margherita", "knight", "mushroom", "sweet"], tops: ["pepper", "corn", "tomato", "mushroom", "basil", "olive", "chili", "pineapple"], reqs: ["slices", "nospicy", "cheese"], cnt: 0.9, trays: 5, intro: "mali",
      orders: 3, stars: [56, 74, 88], bake: [0.86, 1.06], tol: 0.9 }),
  D({ th: "แป้งบางกรอบ", en: "Thin & light", story: ["ลูกค้าบางคนชอบแป้งบาง แผ่ให้ถึงวงนอกสุดนะ หอมแดงก็มาแล้ว", "Some like it thin: stretch to the outer ring."],
      cust: ["mali", "na", "sali", "klah"], recipes: ["veggie", "margherita", "knight", "mushroom", "sweet", "corn"], tops: ["pepper", "corn", "tomato", "mushroom", "basil", "olive", "chili", "pineapple", "onion"], reqs: ["slices", "nospicy", "cheese", "thin"], cnt: 0.95, trays: 5,
      orders: 4, firstReq: "thin", stars: [57, 75, 89], bake: [0.86, 1.06], tol: 0.9 }),
  D({ th: "พ่อมดผู้ชอบเผ็ด", en: "The wizard", story: ["พ่อมดฟูชอบเผ็ดและมะกอก บางคนขออบกรอบพิเศษด้วย", "Wizard Foo loves spice. Some want it extra crispy."],
      cust: ["foo", "mali", "na", "sali", "klah"], recipes: ["veggie", "margherita", "knight", "mushroom", "sweet", "corn", "wizard", "olive"], tops: ["pepper", "corn", "tomato", "mushroom", "basil", "olive", "chili", "pineapple", "onion"], reqs: ["slices", "nospicy", "cheese", "thin", "crisp"], cnt: 1, trays: 5, intro: "foo",
      orders: 4, firstReq: "crisp", stars: [58, 76, 89], bake: [0.87, 1.05], tol: 0.85 }),
  D({ th: "ไม่ใส่นะจ๊ะ", en: "Hold the…", story: ["กุ้งมาแล้ว! ลูกค้าบางคนขอไม่ใส่บางอย่าง อ่านการ์ดดี ๆ นะ", "Shrimp arrives! Some say “no …” — read the card."],
      cust: ["foo", "mali", "na", "sali", "klah"], recipes: ["veggie", "knight", "mushroom", "sweet", "corn", "wizard", "olive", "shrimppine"], tops: ["pepper", "corn", "tomato", "mushroom", "basil", "olive", "chili", "pineapple", "onion", "shrimp"], reqs: ["slices", "nospicy", "cheese", "thin", "crisp", "nox"], cnt: 1, trays: 5,
      orders: 4, firstReq: "nox", stars: [59, 77, 90], bake: [0.87, 1.05], tol: 0.85, req2: 0.15 }),
  D({ th: "กัปตันเทียบท่า", en: "Captain ashore", story: ["กัปตันหอยกลับจากทะเล วันนี้ทำเร็ว ๆ ได้โบนัสเหรียญด้วยนะ (ไม่รีบก็ได้)", "Captain Hoi is back. Be quick for a coin bonus (optional)."],
      cust: ["hoi", "foo", "mali", "na", "sali", "klah"], recipes: ["veggie", "knight", "mushroom", "sweet", "corn", "wizard", "olive", "shrimppine", "seafood"], tops: null, reqs: ["slices", "nospicy", "cheese", "thin", "crisp", "nox"], cnt: 1.05, trays: 5, intro: "hoi",
      orders: 4, stars: [60, 78, 90], bake: [0.88, 1.05], tol: 0.8, time: 85, req2: 0.2 }),
  D({ th: "ตลาดนัดริมบึง", en: "Pond market", story: ["ตลาดนัดคึกคัก ถาดท็อปปิ้งมีให้เลือกมากขึ้นแล้ว", "Market day: more topping trays to pick from."],
      cust: ["hoi", "foo", "mali", "na", "sali", "klah"], recipes: null, tops: null, reqs: ["slices", "nospicy", "cheese", "thin", "crisp", "nox"], cnt: 1.1, trays: 6,
      orders: 5, stars: [61, 78, 90], bake: [0.88, 1.04], tol: 0.8, time: 80, req2: 0.25 }),
  D({ th: "วันฝนพรำ", en: "Rainy day", story: ["ฝนตกทั้งวัน ลูกค้าอยากได้พิซซ่าอุ่น ๆ เป๊ะ ๆ", "Rain all day: warm, precise pizzas please."],
      cust: ["hoi", "foo", "mali", "na", "sali", "klah"], recipes: null, tops: null, reqs: ["slices", "nospicy", "cheese", "thin", "crisp", "nox"], cnt: 1.15, trays: 6,
      orders: 5, stars: [62, 79, 91], bake: [0.89, 1.04], tol: 0.75, time: 78, req2: 0.3 }),
  D({ th: "เทศกาลโคมลอย", en: "Lantern festival", story: ["คืนนี้มีเทศกาล ลูกค้าขอพิเศษกันเยอะเลย", "Festival night: lots of special requests."],
      cust: ["hoi", "foo", "mali", "na", "sali", "klah"], recipes: null, tops: null, reqs: ["slices", "nospicy", "cheese", "thin", "crisp", "nox"], cnt: 1.2, trays: 6,
      orders: 5, stars: [63, 80, 91], bake: [0.89, 1.03], tol: 0.72, time: 76, req2: 0.45 }),
  D({ th: "งานเลี้ยงใหญ่", en: "Grand party", story: ["ทุกคนมาร่วมงานเลี้ยงใหญ่ของร้าน! สู้ ๆ นะเชฟ", "Everyone's at the grand party! You can do it!"],
      cust: ["hoi", "foo", "mali", "na", "sali", "klah"], recipes: null, tops: null, reqs: ["slices", "nospicy", "cheese", "thin", "crisp", "nox"], cnt: 1.25, trays: 6,
      orders: 6, stars: [64, 80, 92], bake: [0.9, 1.03], tol: 0.7, time: 75, req2: 0.5 }),
];
export const DAY_COUNT = DAY_LIST.length;

// first day each customer / recipe / topping shows up (for "new!" badges)
export function firstDayOf(kind, id) {
  for (let n = 1; n <= DAY_COUNT; n++) { const d = dayDef(n); if ((d[kind] || []).includes(id)) return n; }
  return 1;
}

/** Day definition (n ≥ 1). Days after 12 reuse day 12's rules with a fresh seed. */
export function dayDef(n) {
  const base = DAY_LIST[Math.min(n, DAY_COUNT) - 1];
  const d = { ...base, n };
  if (!d.tops) d.tops = TOP_ORDER.slice();
  if (!d.recipes) d.recipes = BASE_RECIPES.slice();
  if (n > DAY_COUNT) { d.th = `วันพิเศษ ${n}`; d.en = `Bonus day ${n}`; d.story = ["ร้านเราขายดีทุกวันเลย! มาทำพิซซ่ากันต่อ", "Business is booming. Keep cooking!"]; d.fixed = null; d.intro = null; d.firstReq = null; }
  d.orders = d.fixed ? d.fixed.length : d.orders;
  return d;
}

function scaleNeed(need, cnt) {
  const out = {};
  for (const t in need) out[t] = Math.max(2, Math.round(need[t] * cnt));
  return out;
}
function makeReq(type, recipe, R) {
  if (type === "slices") return { type, n: R() < 0.6 ? 6 : 4 }; // 8 slices is the normal cut (no request)
  if (type === "nox") {
    const tops = Object.keys(RECIPES[recipe].need);
    if (tops.length < 3) return null;
    return { type, top: tops[Math.floor(R() * tops.length)] };
  }
  if (type === "nospicy" && "chili" in RECIPES[recipe].need) return { type, top: "chili" }; // the chili comes off
  return { type };
}

/** One order: { cust, recipe, need, reqs[], trays[] } */
function buildOrder(d, cust, recipe, reqs, R) {
  let need = scaleNeed(RECIPES[recipe].need, d.cnt);
  reqs = reqs.filter(Boolean);
  for (const r of reqs) if ((r.type === "nox" || r.type === "nospicy") && r.top) delete need[r.top];
  const trays = new Set(Object.keys(RECIPES[recipe].need)); // incl. the "no X" topping: it's the trap
  if (reqs.some((r) => r.type === "nospicy")) trays.add("chili");
  const pool = d.tops.filter((t) => !trays.has(t));
  while (trays.size < d.trays && pool.length) trays.add(pool.splice(Math.floor(R() * pool.length), 1)[0]);
  return { cust, recipe, need, reqs, trays: TOP_ORDER.filter((t) => trays.has(t)) };
}

/** Orders for day n (deterministic per day → a retry replays the same customers). */
export function dayOrders(n, festival = null) {
  const d = dayDef(n), R = rng(n * 7919 + 13);
  if (d.fixed) return d.fixed.map(([c, rec, reqs]) => buildOrder(d, c, rec, (reqs || []).map((q) => ({ ...q })), R));
  const out = [];
  let last = null;
  for (let i = 0; i < d.orders; i++) {
    let cust;
    if (i === 0 && d.intro) cust = d.intro;
    else { const pool = d.cust.filter((c) => c !== last); cust = pool[Math.floor(R() * pool.length)]; }
    last = cust;
    let favs = CUSTOMERS[cust].fav.filter((r) => d.recipes.includes(r));
    if (!favs.length) favs = d.recipes.filter((r) => Object.keys(RECIPES[r].need).every((t) => d.tops.includes(t)));
    const recipe = favs[Math.floor(R() * favs.length)];
    const reqs = [];
    if (d.reqs.length && (i === 1 || (i > 1 && R() < 0.7) || (i === 0 && !d.intro))) {
      let type = i === 1 && d.firstReq ? d.firstReq : d.reqs[Math.floor(R() * d.reqs.length)];
      if (cust === "klah" && R() < 0.5) type = "nospicy";
      if (cust === "foo" && type === "nospicy") type = "crisp";
      reqs.push(makeReq(type, recipe, R));
      if (d.req2 && R() < d.req2) {
        const t2 = d.reqs.filter((t) => t !== type && !(type === "nox" && t === "nospicy"))[Math.floor(R() * (d.reqs.length - 1))];
        if (t2) reqs.push(makeReq(t2, recipe, R));
      }
    }
    out.push(buildOrder(d, cust, recipe, reqs, R));
  }
  // v5b: an active festival corner swaps the day's last order for the festival recipe
  const fr = festival && Object.keys(RECIPES).find((k) => RECIPES[k].festival === festival);
  if (fr && out.length > 1) { const o = out[out.length - 1]; out[out.length - 1] = buildOrder(d, o.cust, fr, [], R); out[out.length - 1].festival = true; }
  return out;
}

// ── Shop (coins only, cosmetic only) ───────────────────────
// hat: drawn over Chef Pang's own hat. plate: used on serve + result + share card. decor: shown in the shop scene.
export const SHOP = [
  { id: "hat-classic", kind: "hat", th: "หมวกเชฟขาว", en: "Classic hat", price: 0, img: null },
  { id: "hat-mint", kind: "hat", th: "หมวกใบมินต์", en: "Mint leaf hat", price: 80, img: "hats-0" },
  { id: "hat-polka", kind: "hat", th: "หมวกลายจุดชมพู", en: "Pink polka hat", price: 160, img: "hats-1" },
  { id: "hat-beanie", kind: "hat", th: "หมวกไหมพรม", en: "Knitted hat", price: 240, img: "hats-3" },
  { id: "hat-royal", kind: "hat", th: "หมวกมงกุฎทอง", en: "Golden royal hat", price: 480, img: "hats-2" },
  { id: "plate-classic", kind: "plate", th: "จานดอกไม้ครีม", en: "Cream floral plate", price: 0, img: "plate" },
  { id: "plate-sage", kind: "plate", th: "จานเดซี่เขียว", en: "Sage daisy plate", price: 90, img: "plates-0" },
  { id: "plate-wood", kind: "plate", th: "เขียงไม้", en: "Wooden board", price: 150, img: "plates-1" },
  { id: "plate-lily", kind: "plate", th: "จานบัวเหลือง", en: "Yellow lily plate", price: 220, img: "plates-2" },
  { id: "decor-lemon", kind: "decor", th: "ต้นมะนาว", en: "Lemon tree", price: 120, img: "decor-0" },
  { id: "decor-lantern", kind: "decor", th: "โคมไฟดอกไม้", en: "Flower lantern", price: 180, img: "decor-1" },
  { id: "decor-painting", kind: "decor", th: "ภาพบึงบัว", en: "Lily-pond painting", price: 300, img: "decor-2" },
  { id: "decor-stool", kind: "decor", th: "เก้าอี้เป็ดนุ่ม", en: "Duck cushion stool", price: 360, img: "decor-3" },
];
// decor anchors in bg-shop image px: bottom-centre (x, y) and height h
export const DECOR_POS = {
  "decor-lemon": { x: 818, y: 1012, h: 330 },
  "decor-lantern": { x: 700, y: 400, h: 260 },
  "decor-painting": { x: 472, y: 392, h: 150 },
  "decor-stool": { x: 250, y: 1080, h: 190 },
};

// ── v5b: Easy / Challenge ──────────────────────────────────
// Easy = the relaxed v5 tuning. Challenge narrows the perfect-bake zone much more as days get harder and
// tightens dough / sauce / cheese / slice tolerances, so a good player won't get 98 every time on later days.
export const MODES = {
  easy:      { th: "ง่าย", en: "Easy" },
  challenge: { th: "ท้าทาย", en: "Challenge" },
};
/** difficulty knobs for day definition d in mode m */
export function difficulty(d, m) {
  const p = Math.min(1, (Math.min(d.n, 12) - 1) / 11); // 0 on day 1 → 1 on day 12+
  const [lo, hi] = d.bake;
  if (m !== "challenge") {
    return { bake: [lo, hi], tol: d.tol, bakeUnder: 0.6, bakeOver: 0.5, sauceNeed: 0.9, spill: 0.2, cheeseNeed: 0.85, covK: 0.82, sliceEven: 1.6, sliceCentre: 1.5, sliceW: [0.55, 0.45, 0.8, 0.2], coinK: 1 };
  }
  const c = (lo + hi) / 2, w = (hi - lo) * (0.7 - 0.42 * p); // zone width ×0.70 on day 1 → ×0.28 on day 12
  return {
    bake: [+(c - w / 2).toFixed(3), +(c + w / 2).toFixed(3)], tol: d.tol * (0.75 - 0.4 * p),
    bakeUnder: 0.32 - 0.12 * p, bakeOver: 0.26 - 0.1 * p, // steeper fall-off outside the zone
    sauceNeed: 0.95, spill: 0.45, cheeseNeed: 0.93, covK: 0.86,
    sliceEven: 2.4 + 1.6 * p, sliceCentre: 2.5 + 1.5 * p, sliceW: [0.35, 0.65, 0.65, 0.35], coinK: 1.25,
  };
}

// ── v5b: daily goal (one small goal per real calendar day, rotates by date) ──
// stat = what serve() counts; minDay = only offered once that day is unlocked
export const DAILY_GOALS = [
  { id: "serve3",   n: 3, coins: 20, stat: "served",  th: "เสิร์ฟพิซซ่า 3 ถาด", en: "Serve 3 pizzas" },
  { id: "bake3",    n: 3, coins: 25, stat: "perfectBake", th: "อบสุกพอดี 3 ถาด", en: "3 perfect bakes" },
  { id: "star2",    n: 2, coins: 30, stat: "threeStar", th: "ได้ 3 ดาว 2 ถาด", en: "Get 3★ on 2 pizzas" },
  { id: "dough3",   n: 3, coins: 20, stat: "perfectDough", th: "แป้งสวยเป๊ะ 3 ถาด", en: "3 perfect doughs" },
  { id: "happy3",   n: 3, coins: 25, stat: "happy", th: "ให้ลูกค้ายิ้ม 3 ถาด", en: "Make 3 customers happy" },
  { id: "exact3",   n: 3, coins: 25, stat: "exact", th: "ท็อปปิ้งครบเป๊ะ 3 ถาด", en: "3 pizzas with exact toppings" },
  { id: "six3",     n: 3, coins: 30, stat: "six", minDay: 3, th: "เสิร์ฟพิซซ่าหั่น 6 ชิ้น 3 ถาด", en: "Serve 3 pizzas cut into 6 (as asked)" },
];
export function dailyGoalFor(dateStr, unlocked) {
  const pool = DAILY_GOALS.filter((g) => !g.minDay || unlocked >= g.minDay);
  let h = 7; for (const ch of dateStr) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}

// ── v5b: star-unlocked corners / festivals (free, unlocked by total stars) ──
export const CORNERS = [
  { id: "lantern", stars: 6, th: "มุมโคมลอย", en: "Lantern corner", sub: "เทศกาลลอยกระทง · สูตรพิเศษ “กระทงริมบึง”", subEn: "Loy Krathong lanterns + festival recipe", tint: "rgba(255,170,90,0.16)" },
  { id: "winter", stars: 15, th: "มุมหน้าหนาว", en: "Winter corner", sub: "หิมะโปรยในร้าน · สูตรพิเศษ “อุ่นใจหน้าหนาว”", subEn: "Snowy shop + festival recipe", tint: "rgba(150,190,255,0.16)" },
];
