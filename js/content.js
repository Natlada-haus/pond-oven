// v5 game content: toppings, recipes, customers (voices), special requests, days, shop.
// Everything Thai-first; English is the small second line.
import { rng } from "./util.js";
import { BOOK } from "./levels/book01.js";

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
  // v5c Book 1 teaching recipes (one new thing at a time) + page recipes + the Royal Four (L20)
  sauce:      { th: "ซอสมะเขือเทศ",     en: "Tomato & Sauce",   need: { tomato: 3 } },
  tomato:     { th: "มะเขือเทศสด",      en: "Fresh Tomato",     need: { tomato: 5 } },
  cheesy:     { th: "มะเขือเทศชีสยืด",   en: "Cheesy Tomato",    need: { tomato: 4 } },
  basil:      { th: "โหระพาหอม",        en: "Sweet Basil",      need: { basil: 4, tomato: 2 } },
  pepper:     { th: "พริกหยวกกรุบ",      en: "Pepper Crunch",    need: { pepper: 5, tomato: 3 } },
  cornpep:    { th: "ข้าวโพดพริกหยวก",   en: "Corn & Pepper",    need: { corn: 6, pepper: 3 } },
  royal:      { th: "ถาดหลวงสี่สูตร",     en: "The Royal Four",   need: { tomato: 3, basil: 2, pepper: 2, mushroom: 2, shrimp: 2, pineapple: 2 }, royal: true },
  veggie:     { th: "ผักรวม",          en: "Garden Veggie",    need: { pepper: 5, corn: 6, onion: 3 } },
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
    // review fix: hello lines never name an ingredient the order doesn't have. 3rd item = condition:
    // top = topping in the order, req = request types all present, back = this duck has been served before. {r}/{R} = recipe name.
    hello: [["สวัสดีจ้า! ขอ{r}สักถาดนะ", "Hello! One {R}, please."],
            ["ลุงหิวแล้วจ้า ขอ{r}ร้อน ๆ ถาดนึงนะ", "Hungry! A hot {R}, please."],
            ["วันนี้ข้าวโพดหวานเป็นพิเศษ ใส่ให้ลุงเต็มที่เลยจ้า", "The corn is extra sweet today!", { top: "corn" }],
            ["มะเขือเทศในสวนลุงสุกแดงเลย ขอ{r}นะจ้า", "My tomatoes are ripe! One {R}.", { top: "tomato" }],
            ["มาอีกแล้วจ้า! ถาดที่แล้วอร่อยจนลุงคิดถึง", "Back again! I missed your pizza.", { back: true }],
            ["ขอ{r}นะจ้า หั่น {n} ชิ้นพอ ลุงกินทีละชิ้นใหญ่ ๆ", "{R}, {n} big slices please!", { req: ["slices"] }]],
    good: [["เยี่ยมเลยจ้า!", "Lovely!"], ["มือดีเหมือนชาวนาเลย", "Good hands!"], ["หอมจัง!", "Smells great!"]],
    oops: [["อ้าว ไม่เป็นไรจ้า", "Oh, no worries."], ["ค่อย ๆ ทำนะ", "Take it easy."]],
    top: [["อร่อยเหมือนผักเพิ่งเก็บเลยจ้า!", "Fresh as the morning harvest!"], ["สุดยอดจ้า! ลุงจะเล่าให้ทั้งทุ่งฟัง", "The best! I'll tell the whole field."]],
    happy: [["อร่อยมากจ้า ขอบใจนะ", "Very tasty, thank you!"], ["ถูกปากลุงเลยจ้า", "Just how I like it!"]],
    neutral: [["ก็อร่อยดีนะ ขอบใจจ้า", "Pretty good, thank you."], ["ใช้ได้จ้า ครั้งหน้าเอาอีกนิดนะ", "Not bad, a bit more next time."]],
    meh: [["เอ… ครั้งหน้าลองใหม่นะจ้า", "Hmm… try again next time."], ["ยังไม่ค่อยใช่นะจ้า แต่ลุงเป็นกำลังใจให้", "Not quite, but I'm rooting for you."]],
    burnt: [["แค่ก แค่ก! ขอบไหม้ไปหน่อยนะจ้า", "Cough! The crust is a bit burnt."], ["ไหม้เหมือนตอซังเลยจ้า ลองใหม่นะ", "Burnt like stubble, try again."]],
    spicy: [["โอ๊ย เผ็ดจ้า!", "Ouch, spicy!"]],
  },
  sali: {
    th: "ยายสาลี", en: "Granny Sali", roleTh: "คุณยายนักอบ", roleEn: "Baker granny", sprite: "sali", face: [322, 140, 300], pitch: 1.05,
    fav: ["margherita", "mushroom"],
    hello: [["หลานจ๋า ขอ{r}แบบสมัยก่อนนะ", "A classic {R}, dear."],
            ["ยายอยากกิน{r}หอม ๆ อุ่น ๆ จ้ะหลาน", "A warm {R}, dear."],
            ["หลานจ๋า หั่น {n} ชิ้นนะ จะได้แบ่งให้หลานที่บ้าน", "{n} slices, dear, to share at home.", { req: ["slices"] }],
            ["ใบโหระพาหอม ๆ ใส่ให้ยายหน่อยนะจ๊ะ", "Some fragrant basil for granny.", { top: "basil" }],
            ["ยายมาอีกแล้วจ้ะ ถาดที่แล้วหลานทำอร่อยนะ", "Granny's back! Last one was lovely.", { back: true }]],
    good: [["เก่งจริงหลานยาย", "Clever child!"], ["ดีมากจ้ะ", "Very good, dear."], ["เหมือนยายทำเองเลย", "Just like mine!"]],
    oops: [["ไม่เป็นไรนะหลาน", "It's alright, dear."], ["ใจเย็น ๆ จ้ะ", "Slowly now."]],
    top: [["ขอบบางกำลังดี หลานเก่งขึ้นนะ", "Lovely crust, you've grown!"], ["อร่อยกว่าที่ยายทำอีกจ้ะ!", "Better than granny's own!"]],
    happy: [["อร่อยจ้ะหลาน ยายชอบนะ", "Tasty, dear. I like it."], ["ดีจ้ะ หลานยายเก่ง", "Good, my clever child."]],
    neutral: [["อร่อยดีจ้ะ ขอบใจนะหลาน", "Nice, thank you dear."], ["พอใช้ได้จ้ะ ฝึกอีกหน่อยนะ", "Not bad, keep practising."]],
    meh: [["ยายว่าลองอีกทีนะจ๊ะ", "Let's try once more, dear."], ["ไม่เป็นไรจ้ะ ทำใหม่กับยายนะ", "It's alright, let's try again."]],
    burnt: [["ไหม้นิดนึงนะหลาน คราวหน้าเอาออกเร็วขึ้นจ้ะ", "A bit burnt, take it out sooner."], ["ขอบดำไปหน่อยจ้ะ ไม่เป็นไรนะ", "Dark edges, never mind, dear."]],
    spicy: [["ว้าย เผ็ดไปสำหรับยาย!", "Too hot for granny!"]],
  },
  klah: {
    th: "เซอร์กล้า", en: "Sir Klah", roleTh: "อัศวิน", roleEn: "Knight", sprite: "klah", face: [330, 178, 330], pitch: 0.75,
    fav: ["knight", "olive"],
    hello: [["เจ้าเชฟ! ทำ{r}ให้ข้าก่อนออกลาดตระเวนที", "Chef! A {R} before my patrol!"],
            ["ข้าขอพิซซ่าที่สมกับอัศวิน!", "A pizza fit for a knight!"],
            ["ข้าขอพิซซ่าที่สมกับอัศวิน! …แต่ไม่เผ็ดนะ", "A feast fit for a knight! (not spicy)", { req: ["nospicy"] }],
            ["ขอขอบกรอบ ๆ นะ แต่อย่าเผ็ดล่ะ!", "Extra crispy, but not spicy!", { req: ["crisp", "nospicy"] }],
            ["ขอขอบกรอบ ๆ ดังกรุบเหมือนเกราะข้า!", "Crispy as my armour!", { req: ["crisp"] }],
            ["ข้ากลับมาแล้ว! ฝีมือเจ้ายังคมอยู่ไหม", "I return! Are your skills still sharp?", { back: true }]],
    good: [["กล้าหาญมาก!", "Brave work!"], ["สมกับเป็นเชฟของข้า!", "Worthy of my chef!"], ["ฮึบ! ดีเยี่ยม", "Splendid!"]],
    oops: [["อย่าท้อนะเจ้า!", "Don't give up!"], ["อัศวินก็พลาดได้", "Even knights slip."]],
    top: [["สมกับงานเลี้ยงแล้ว กล้าจัดว่าดี!", "A true feast! Well done!"], ["ไร้ที่ติ! ข้าขอมอบเหรียญกล้าหาญ", "Flawless! A medal for you."]],
    happy: [["ดีมาก! ข้าอิ่มพร้อมรบ", "Good! I'm ready for battle."], ["อร่อย! สมกับเชฟของข้า", "Tasty, worthy of my chef!"]],
    neutral: [["ก็พอผ่านได้ ขอบใจเจ้า", "It will do. Thanks."], ["พอกินได้ แต่ยังไม่ใช่งานเลี้ยง", "Fine, but not a feast yet."]],
    meh: [["ข้าว่าเจ้าต้องฝึกอีกหน่อย", "More training needed."], ["ศึกนี้ยังไม่ชนะนะเจ้า", "This battle isn't won yet."]],
    burnt: [["ไหม้เหมือนโล่ผ่านไฟศึก!", "Burnt like a shield in battle!"], ["แค่ก! ควันเต็มหมวกเกราะข้า", "Cough! Smoke in my helmet."]],
    spicy: [["ม…มีพริก! ข้าบอกแล้วว่าไม่เผ็ด!", "Chili?! I said not spicy!"]],
  },
  mali: {
    th: "เจ้าหญิงมะลิ", en: "Princess Mali", roleTh: "เจ้าหญิง", roleEn: "Princess", sprite: "mali", face: [205, 112, 236], pitch: 1.3,
    fav: ["sweet", "shrimppine"],
    hello: [["สวัสดีค่ะ ขอ{r}น่ารัก ๆ สักถาดนะคะ", "Hello! A pretty {R}, please."],
            ["วันนี้มีงานเลี้ยงน้ำชา ขอ{r}สวย ๆ ค่ะ", "A pretty {R} for my tea party!"],
            ["สับปะรดหวาน ๆ เยอะ ๆ นะคะ", "Lots of sweet pineapple, please!", { top: "pineapple" }],
            ["หั่น {n} ชิ้นนะคะ จะแบ่งให้เพื่อนในวัง", "{n} slices to share at the palace!", { req: ["slices"] }],
            ["หนูมาอีกแล้วค่ะ! ถาดที่แล้วทุกคนชอบมาก", "I'm back! Everyone loved the last one.", { back: true }]],
    good: [["น่ารักจังเลยค่ะ!", "So pretty!"], ["ว้าว เก่งมากค่ะ", "Wow, so good!"], ["สวยเหมือนดอกไม้เลย", "Like a flower!"]],
    oops: [["อุ๊ย ไม่เป็นไรนะคะ", "Oops, it's okay!"], ["ลองใหม่ได้ค่ะ", "You can fix it!"]],
    top: [["อร่อยสมกับงานเลี้ยงในวังเลยค่ะ!", "Fit for the palace!"], ["สวยที่สุดที่เคยเห็นเลยค่ะ!", "The prettiest pizza ever!"]],
    happy: [["อร่อยค่ะ ขอบคุณนะคะ", "Yummy, thank you!"], ["น่ารักดีค่ะ หนูชอบ", "So cute, I like it!"]],
    neutral: [["อร่อยดีค่ะ ขอบคุณนะคะ", "Nice, thank you!"], ["ก็ดีค่ะ แต่ยังไม่สวยเท่าดอกไม้", "Nice, but not flower-pretty yet."]],
    meh: [["หนูว่าครั้งหน้าจะอร่อยกว่านี้ค่ะ", "Next time will be tastier!"], ["ไม่เป็นไรค่ะ ลองใหม่นะคะ", "It's okay, try again!"]],
    burnt: [["อุ๊ย ไหม้นิดนึงค่ะ", "Oops, a little burnt."], ["ขอบดำปี๋เลยค่ะ ครั้งหน้าเอาออกเร็วนะคะ", "So dark! Take it out sooner."]],
    spicy: [["เผ็ดไปสำหรับเจ้าหญิงค่ะ!", "Too spicy for a princess!"]],
  },
  foo: {
    th: "พ่อมดฟู", en: "Wizard Foo", roleTh: "พ่อมด", roleEn: "Wizard", sprite: "foo", face: [228, 178, 290], pitch: 0.95,
    fav: ["wizard", "olive"],
    hello: [["ฮึ ฮึ… ขอ{r}ที่ร้อนแรงดั่งเวทไฟ!", "Heh heh… a {R} hot as fire magic!"],
            ["ลูกแก้วบอกว่าคืนนี้ข้าต้องกิน{r}", "My crystal ball says: {R} tonight."],
            ["ดวงดาวบอกว่าข้าต้องกินมะกอกคืนนี้", "The stars say: olives tonight.", { top: "olive" }],
            ["พริกเผ็ด ๆ ให้ข้าเยอะ ๆ ฮึ ฮึ", "Lots of chili, heh heh!", { top: "chili" }],
            ["ขอกรอบ ๆ ดังเสียงฟ้าผ่า!", "Crispy as thunder!", { req: ["crisp"] }],
            ["ข้าทำนายไว้แล้วว่าจะได้กลับมา ฮึ ฮึ", "I foresaw my return, heh heh.", { back: true }]],
    good: [["อับรา…เยี่ยม!", "Abra… splendid!"], ["เวทมนตร์ชัด ๆ!", "Pure magic!"], ["ฮึ ฮึ ดีมาก", "Heh, very good."]],
    oops: [["คาถาพลาดนิดหน่อย", "A tiny misspell."], ["ไม่เป็นไร ร่ายใหม่ได้", "Cast it again."]],
    top: [["ร้อนแรงสมเป็นเวทไฟ! ฮึ ฮึ", "Fiery like my spells!"], ["คาถาสมบูรณ์! ข้ายอมรับเจ้า", "A flawless spell!"]],
    happy: [["เวทดีมาก ฮึ ฮึ", "Good magic, heh heh."], ["อร่อยดั่งยาวิเศษ", "Tasty as a potion."]],
    neutral: [["เวทนี้พอใช้ได้", "A decent spell."], ["ฮึ… ยังขาดผงวิเศษอีกนิด", "Missing a pinch of magic."]],
    meh: [["คาถายังไม่ขลังนะ", "The magic is weak today."], ["ลองร่ายใหม่อีกทีเถอะ", "Cast it once more."]],
    burnt: [["เวทไฟแรงเกิน! ไหม้หมดแล้ว", "Too much fire magic: burnt!"], ["ควันลอยเหมือนหม้อยาข้าเลย", "Smoky like my cauldron."]],
    spicy: [["ฮึ ฮึ เผ็ดดี!", "Nice and hot!"]],
  },
  hoi: {
    th: "กัปตันหอย", en: "Captain Hoi", roleTh: "กัปตันเรือ", roleEn: "Sea captain", sprite: "hoi", face: [245, 150, 300], pitch: 0.7,
    fav: ["seafood", "shrimpbasil"],
    hello: [["ฮอย! ลูกเรือหิวแล้ว ขอ{r}ถาดใหญ่!", "Ahoy! A big {R} for my crew!"],
            ["ทอดสมอแล้ว! ขอ{r}สักถาดลูกเรือ", "Anchors down! One {R}, sailor."],
            ["เพิ่งกลับจากทะเล ขอกุ้งเยอะ ๆ นะลูกเรือ", "Back from sea, lots of shrimp!", { top: "shrimp" }],
            ["หั่นให้พอแบ่งลูกเรือทั้งลำนะ", "Slice it for the whole crew!", { req: ["slices"] }],
            ["ฮอย! เรือข้าแวะมาอีกแล้ว", "Ahoy! My ship is back in port.", { back: true }]],
    good: [["ฮอย! เยี่ยม!", "Ahoy, great!"], ["ลมดีเลยลูกเรือ", "Fair winds!"], ["ดีกว่าเสบียงบนเรือ!", "Better than ship food!"]],
    oops: [["คลื่นแรงไปนิด", "Choppy waters."], ["ไม่เป็นไร ถือหางเสือให้มั่น", "Steady the wheel."]],
    top: [["อร่อยจนอยากชักธงฉลอง! ฮอย!", "Raise the flags! Ahoy!"], ["ขุมทรัพย์ชัด ๆ ลูกเรือ!", "A real treasure, sailor!"]],
    happy: [["อร่อย! ลูกเรือชอบแน่", "Tasty! The crew will love it."], ["ลมส่งดีเลย ฮอย!", "Good winds, ahoy!"]],
    neutral: [["ใช้ได้เลยลูกเรือ", "Not bad, sailor."], ["พอได้ แต่ยังไม่ถึงขุมทรัพย์", "Fine, not treasure yet."]],
    meh: [["เรือยังไม่ถึงฝั่งนะ ลองอีกที", "Not ashore yet, try again."], ["คลื่นแรงวันนี้ ลองใหม่นะ", "Rough seas today, try again."]],
    burnt: [["ไหม้เหมือนเรือโดนฟ้าผ่า!", "Burnt like a ship in a storm!"], ["ควันโขมงเหมือนปล่องเรือเลย", "Smoky as a ship's funnel!"]],
    spicy: [["เผ็ดเหมือนแดดกลางทะเล!", "Hot as the sea sun!"]],
  },
};

/** review fix: the order line always matches the order (only lines whose condition holds; a specific line wins). */
export function helloLine(def, order, back, seed = 0) {
  const ok = (c) => !c || ((!c.top || c.top in order.need) && (!c.req || c.req.every((t) => order.reqs.some((r) => r.type === t))) && (!c.back || back));
  const fits = def.hello.filter((h) => ok(h[2]));
  const spec = (c) => (c ? (c.top ? 1 : 0) + (c.req ? c.req.length : 0) + (c.back ? 1 : 0) : 0);
  const best = Math.max(...fits.map((h) => spec(h[2])));
  const special = best > 0 ? fits.filter((h) => spec(h[2]) === best) : [];
  const list = special.length && seed % 3 !== 2 ? special : fits;
  const [th, en] = list[seed % list.length];
  const R = RECIPES[order.recipe];
  const n = String(order.reqs.find((r) => r.type === "slices")?.n ?? 8);
  return [th.replace("{r}", "พิซซ่า" + R.th).replace("{n}", n), en.replace("{R}", R.en).replace("{n}", n)];
}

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

// ── Levels (v5c): Book 1 = 20 levels from js/levels/book01.js (one mode; difficulty by level only) ──
const DAY_LIST = BOOK.levels;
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
export function buildOrder(d, cust, recipe, reqs, R) {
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

// ── Shop "เครื่องมือเชฟ" (v5c): coins only. perk = id in js/perks.js (real, small effects, 3 tiers);
// items without a perk are cosmetics (the v5 decorations). Starter hat / plate have NO perk.
// hat: drawn behind Chef Pang's head, replacing the white hat (push5). plate: used on serve + result + share card. decor: shown in the shop scene.
export const SHOP = [
  { id: "hat-classic", kind: "hat", th: "หมวกเชฟขาว", en: "Classic hat", price: 0, img: null },
  { id: "hat-sage", kind: "hat", th: "หมวกปราชญ์ใบเสจ", en: "Sage leaf hat", perk: true, img: "hats/hat-sage" },
  { id: "hat-bolt", kind: "hat", th: "หมวกสายฟ้า", en: "Lightning hat", perk: true, img: "hats/hat-bolt" },
  { id: "hat-knead", kind: "hat", th: "หมวกนวดแป้ง", en: "Kneading hat", perk: true, img: "hats/hat-knead" },
  { id: "hat-baker", kind: "hat", th: "หมวกนักอบ", en: "Baker's hat", perk: true, img: "hats/hat-baker" },
  { id: "hat-crown", kind: "hat", th: "หมวกมงกุฎทอง", en: "Golden crown hat", perk: true, img: "hats/hat-crown" },
  { id: "hat-polka", kind: "hat", th: "หมวกลายจุดชมพู", en: "Pink polka hat", price: 160, img: "hats/hat-polka" },
  { id: "plate-classic", kind: "plate", th: "จานเรียบ", en: "Plain plate", price: 0, img: "plate" },
  { id: "plate-cream", kind: "plate", th: "จานดอกไม้ครีม", en: "Cream flower plate", perk: true, img: "plates-2" },
  { id: "plate-daisy", kind: "plate", th: "จานเดซี่เขียว", en: "Green daisy plate", perk: true, img: "plates-0" },
  { id: "plate-board", kind: "plate", th: "เขียงไม้", en: "Wooden board", perk: true, img: "plates-1" },
  { id: "plate-gold", kind: "plate", th: "จานทองของราชา", en: "King's gold plate", perk: true, img: "shop/perk-goldplate" },
  { id: "decor-none", kind: "decor", th: "ร้านโล่ง", en: "Plain shop", price: 0, img: null },
  { id: "decor-lantern", kind: "decor", th: "โคมไฟดอกไม้", en: "Flower lantern", perk: true, img: "decor-1" },
  { id: "decor-herb", kind: "decor", th: "กระถางสมุนไพร", en: "Herb pot", perk: true, img: "shop/perk-herb" },
  { id: "decor-lemon", kind: "decor", th: "ต้นมะนาว", en: "Lemon tree", price: 120, img: "decor-0", cosmetic: true },
  { id: "decor-painting", kind: "decor", th: "ภาพบึงบัว", en: "Lily-pond painting", price: 300, img: "decor-2", cosmetic: true },
  { id: "decor-stool", kind: "decor", th: "เก้าอี้เป็ดนุ่ม", en: "Duck cushion stool", price: 360, img: "decor-3", cosmetic: true },
];
// v5 item ids → v5c ids (silent save migration; owners get tier 1 of the new perk item)
export const SHOP_RENAME = { "hat-mint": "hat-sage", "hat-beanie": "hat-knead", "hat-royal": "hat-crown", "plate-sage": "plate-daisy", "plate-wood": "plate-board", "plate-lily": "plate-cream" };
// decor anchors in bg-shop image px: bottom-centre (x, y) and height h
export const DECOR_POS = {
  "decor-lemon": { x: 818, y: 1012, h: 330 },
  "decor-lantern": { x: 700, y: 400, h: 260 },
  "decor-painting": { x: 472, y: 392, h: 150 },
  "decor-stool": { x: 250, y: 1080, h: 190 },
  "decor-herb": { x: 610, y: 792, h: 120 },
};

// ── v5c: ONE mode. Difficulty knobs come from the level only (perks are applied in game.js via getPerk). ──
export function difficulty(d) {
  const p = Math.max(0, Math.min(1, ((d.difficulty ?? 10) - 10) / 55)); // 0 at L1 → 1 at L20
  const L = (a, b) => +(a + (b - a) * p).toFixed(3);
  return { bake: d.bake.slice(), rate: d.rate || 0.2, tol: d.tol, bakeUnder: L(0.6, 0.3), bakeOver: L(0.5, 0.25), sauceNeed: L(0.9, 0.96), spill: L(0.2, 0.4), cheeseNeed: L(0.85, 0.95), covK: L(0.82, 0.85),
    extraPen: L(0.07, 0.12), // each extra piece of a recipe topping (exact count matters more later)
    sliceEven: L(1.6, 3.2), sliceCentre: L(1.5, 3.0), sliceW: [L(0.55, 0.42), L(0.45, 0.58), L(0.8, 0.7), L(0.2, 0.3)], coinK: 1 };
}

// ── v5b: star-unlocked corners / festivals (free, unlocked by total stars) ──
export const CORNERS = [
  { id: "lantern", stars: 6, th: "มุมโคมลอย", en: "Lantern corner", sub: "เทศกาลลอยกระทง · สูตรพิเศษ “กระทงริมบึง”", subEn: "Loy Krathong lanterns + festival recipe", tint: "rgba(255,170,90,0.16)" },
  { id: "winter", stars: 15, th: "มุมหน้าหนาว", en: "Winter corner", sub: "หิมะโปรยในร้าน · สูตรพิเศษ “อุ่นใจหน้าหนาว”", subEn: "Snowy shop + festival recipe", tint: "rgba(150,190,255,0.16)" },
];

// ── v5c creator: chef looks (Dress the chef). ALL cosmetic — no perk field, never read by perks.js or scoring.
// Coins buy looks only. Kept OUT of SHOP so the tools-shop perk hats stay untouched; ownership lives in save.owned["c-…"].
// tile = assets/img/creator/<tile>.webp (5×4 item sheet order). tile null = a plain label tile (no art: "none" / default).
// on = hat art keyed from the same tile, drawn on the chef cutout's head (fit in cutout px: width, centre x, bottom y).
export const LOOK_TABS = [
  { k: "hat", kind: "c-hat", th: "หมวก", en: "Hats", ico: "item-00" },
  { k: "top", kind: "c-top", th: "เสื้อ", en: "Tops", ico: "item-05" },
  { k: "bottom", kind: "c-bottom", th: "กางเกง", en: "Bottoms", ico: "item-12" },
  { k: "shoes", kind: "c-shoes", th: "รองเท้า", en: "Shoes", ico: "item-15" },
  { k: "acc", kind: "c-acc", th: "เครื่องประดับ", en: "Extras", ico: "item-18" },
];
export const LOOKS = [
  { id: "c-hat-white", kind: "c-hat", th: "หมวกเชฟขาว", en: "Classic hat", price: 0, tile: "item-00", cosmetic: true },
  { id: "c-hat-baker", kind: "c-hat", th: "หมวกนักอบ", en: "Baker's hat", price: 100, tile: "item-01", on: { img: "hat-on-01", w: 250, cx: 292, by: 272 }, cosmetic: true },
  { id: "c-hat-polka", kind: "c-hat", th: "หมวกลายจุดชมพู", en: "Pink polka hat", price: 160, tile: "item-02", on: { img: "hat-on-02", w: 250, cx: 292, by: 262 }, cosmetic: true },
  { id: "c-hat-sage", kind: "c-hat", th: "ใบเสจ", en: "Sage leaves", price: 100, tile: "item-03", on: { img: "hat-on-03", w: 240, cx: 292, by: 246 }, cosmetic: true },
  { id: "c-hat-crown", kind: "c-hat", th: "มงกุฎทอง", en: "Gold crown", price: 150, tile: "item-04", on: { img: "hat-on-04", w: 200, cx: 292, by: 238 }, cosmetic: true },
  { id: "c-apron-terra", kind: "c-top", th: "ผ้ากันเปื้อนดินเผา", en: "Terracotta apron", price: 0, tile: "item-05", cosmetic: true },
  { id: "c-apron-mint", kind: "c-top", th: "ผ้ากันเปื้อนมินต์", en: "Mint apron", price: 120, tile: "item-06", cosmetic: true },
  { id: "c-coat-white", kind: "c-top", th: "เสื้อเชฟขาว", en: "White chef jacket", price: 0, tile: "item-07", cosmetic: true },
  { id: "c-apron-rose", kind: "c-top", th: "ผ้ากันเปื้อนชมพู", en: "Rose apron", price: 120, tile: "item-08", cosmetic: true },
  { id: "c-shirt-stripe", kind: "c-top", th: "เสื้อลายทาง", en: "Striped shirt", price: 100, tile: "item-09", cosmetic: true },
  // c-pants-roll has no tile on the item sheet (row 3 = houndstooth, shorts, black, skirt, check): shown as a label tile
  { id: "c-pants-roll", kind: "c-bottom", th: "ขาพับเดิม", en: "Rolled (default)", price: 0, tile: null, cosmetic: true },
  { id: "c-shorts-brown", kind: "c-bottom", th: "กางเกงขาสั้น", en: "Brown shorts", price: 100, tile: "item-11", cosmetic: true },
  { id: "c-pants-black", kind: "c-bottom", th: "กางเกงดำ", en: "Black trousers", price: 120, tile: "item-12", cosmetic: true },
  { id: "c-skirt-cream", kind: "c-bottom", th: "กระโปรงครีม", en: "Cream skirt", price: 120, tile: "item-13", cosmetic: true },
  { id: "c-pants-hound", kind: "c-bottom", th: "กางเกงลายชิ้น", en: "Houndstooth", price: 100, tile: "item-10", cosmetic: true },
  { id: "c-pants-check", kind: "c-bottom", th: "กางเกงลายสก๊อต", en: "Check trousers", price: 100, tile: "item-14", cosmetic: true },
  { id: "c-clogs", kind: "c-shoes", th: "รองเท้าไม้", en: "Wooden clogs", price: 0, tile: "item-15", cosmetic: true },
  { id: "c-sneakers", kind: "c-shoes", th: "รองเท้าผ้าใบ", en: "Sneakers", price: 100, tile: "item-16", cosmetic: true },
  { id: "c-boots", kind: "c-shoes", th: "รองเท้าบูท", en: "Boots", price: 150, tile: "item-17", cosmetic: true },
  { id: "c-acc-none", kind: "c-acc", th: "ไม่สวม", en: "None", price: 0, tile: null, cosmetic: true },
  { id: "c-acc-basil", kind: "c-acc", th: "โบโหระพา", en: "Basil sprig", price: 80, tile: "item-18", cosmetic: true },
  { id: "c-acc-tomato", kind: "c-acc", th: "เข็มกลัดมะเขือเทศ", en: "Tomato pin", price: 80, tile: "item-19", cosmetic: true },
];
export const LOOK_DEFAULT = { skin: 2, hat: "c-hat-white", top: "c-apron-terra", bottom: "c-pants-roll", shoes: "c-clogs", acc: "c-acc-none", fav: false };
// 6 inclusive skin tones (swatch colour) + the multiply target used on the cutout's skin mask (index 2 = the art as painted)
export const SKINS = [
  { sw: "#EFD3BF", to: [252, 224, 204] }, { sw: "#DDB08C", to: [246, 198, 156] }, { sw: "#C98A55", to: null },
  { sw: "#9A6440", to: [186, 124, 84] }, { sw: "#6B4128", to: [142, 94, 64] }, { sw: "#3B261C", to: [106, 70, 52] },
];
// chef cutout (463×1000) placement inside the staged plate (1024×1536): the cutout was cut from it
export const CHEF_ON_PLATE = { x: 184, y: 182, k: 1.136 };

// ── v5c album: special ducks — unlocked by CLEARING a level (save.days[n] ≥ 1), never sold, never random.
// mystery: name stays «ยังไม่รู้» until its level is cleared.
export const SPECIALS = [
  { id: "explorer", th: "เป็ดนักสำรวจ", en: "Explorer duck", level: 3 },
  { id: "pajama", th: "เป็ดชุดนอน", en: "Pajama duck", level: 5 },
  { id: "party", th: "เป็ดปาร์ตี้", en: "Party duck", level: 7 },
  { id: "clover", th: "เป็ดใบโคลเวอร์", en: "Clover duck", level: 10 },
  { id: "rain", th: "เป็ดก้อนเมฆฝน", en: "Rain-cloud duck", level: 13 },
  { id: "bubble", th: "เป็ดฟองสบู่", en: "Bubble duck", level: 16, mystery: true },
];
