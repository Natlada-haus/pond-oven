# Pond Oven: Changelog
Web prototype (static HTML/JS/canvas, no build step), live at https://natlada-haus.github.io/pond-oven/. Development stays on the web; the latest web version is the reference for a future native app port (P'Joe). All times are ICT (UTC+7).

## v1, 29 Nov 2026: first playable (commit 7e6768a)
- One-pizza vertical slice for mobile portrait. A duck customer orders, then 6 touch steps: dough stretch, sauce swirl, cheese sprinkle, topping drag, oven timing (under/perfect/burnt), slice swipes.
- Score 0–100, stars and coins (localStorage). 3 customers and recipes rotate.
- Light WebAudio SFX and quack; mute and volume control.
- Art drawn in code (SVG/canvas). Title kept in one place (`js/config.js`).
- **Why:** Nadda wanted to try the Tiny Pizza-style idea quickly on her iPhone.

## v2, 29 Nov 2026: hand-drawn reskin (commit ebe6d53)
- New art direction approved by Nadda: soft brown line art, grain texture, warm light, orange −15%.
- Backgrounds, ducks, toppings and bowls are painted sprites made with Codex CLI image_generation, then keyed and saved as WebP.
- Painterly pizza rendering. The customer stands in front of the counter, and the speech bubble is positioned so it never covers the hat on small phones.
- Name set to **Pond Oven**.
- **Why:** her style references; the code-drawn look felt too flat.

## v4, 30 Nov 2026: pizza polish (commit 687ecc1)
- Melted-mozzarella cheese stamps, plus a painted peel and plate (Codex).
- Softer code fire to match the painted oven, and painted light rays on the result screen.
- **Why:** "พัฒนาพิซซ่ามา". The cheese looked blobby, and the peel and plate looked plain.

## v5, 30 Nov 2026: real game loop (levels, shop, requests, reactions)
**Why:** Nadda played v4 on her iPhone: "เล่นเพลินแต่เรื่อยไป ไม่มี challenge ไม่มีด่าน ได้เหรียญเอาไปทำอะไร". Then 10 teammates playtested and reviewed it (team-review/*.md), and she approved the whole list.
- **Day map:** 12 ramped days, then endless "วันพิเศษ" days. Each day has a goal and 1–3 stars, any day can be retried, and the next day unlocks at 1★. There is no game over (4+).
  - **What ramps:** orders per day 2 → 6, topping counts, a narrower perfect-bake zone, tighter dough tolerance, star thresholds, and an optional time bonus from Day 8.
  - **Where:** content lives in `js/content.js`.
- **6 ducks:** Uncle Na, Granny Sali, Sir Klah, plus new Princess Mali (Day 4), Wizard Foo (Day 6) and Captain Hoi (Day 8).
  - Each has their own Thai voice lines and happy/neutral/meh sprites.
  - 11 recipes, 10 toppings; new toppings: olive, chili, pineapple, onion, shrimp.
- **Special requests** that are scored (an unmet request costs −12 and is listed on the result): 4 or 6 slices, no spicy, thin crust (a bigger outer dough ring), extra crispy (pull in the late part of the green zone), extra cheese, no X.
- **Coin shop:** chef hats (drawn on Chef Pang), plates (used on serve, result and share card), and shop decor (drawn in the shop scene).
  - Prices are fixed; you buy directly with coins and can place or put away. Saved in localStorage.
  - There is one locked "เร็ว ๆ นี้" premium teaser, with no purchase flow.
- **Customers while cooking:** the customer stays on screen and reacts in their own voice.
  - Final face by score: happy needs ≥85, not burnt and complete; 60–84 is neutral; under 60 is meh.
  - A pizza that isn't happy is capped at 2★.
- **Share card:** a 1080×1350 "สูตรใหม่!/เสิร์ฟแล้ว!" card, shared with Web Share (files) or downloaded as PNG.
- **Font:** KabKab Rounded (Mali by Cadson Demak, renamed; SIL OFL 1.1), self-hosted as WOFF2. Mitr and Fredoka were removed.
- **Art:** painted dough sprite and golden baked rim. New sprites made with Codex CLI image_generation, then keyed, given the −15% orange pass and saved as WebP.
- **Copy:**
  - One name, "Pond Oven", with the tagline "ร้านพิซซ่าริมบึงของเชฟเป็ด"; "prototype" and "AI concept-grade" removed.
  - Thai-first step labels and recipe names; the dough instruction is clearer.
- **Safe area:** buttons sit ≥ max(inset, 20px) + 12px from the bottom.
- **Fixes:**
  - The "Perfect dough!" toast only shows at ≥95.
  - Settings is a real full-screen modal and pauses the game.
  - An off-recipe topping costs −15 and is listed (dragging it off restores the score).
  - A "รีบเอาออก!" warning shows before burning.
- **Tests:** `qa/test.mjs` (Playwright, real touch gestures, iPhone 390×844).
- **Port notes for native:**
  - Game data (days, recipes, requests, prices) is in `js/content.js` and `js/config.js`.
  - Saves use the localStorage key `STORAGE_KEY` in config.
  - Art is in `assets/img/*.webp`.

## v5b, 30 Nov 2026: tutorial, Easy/Challenge, daily goal, star corners
Why: playtesters found v5 too easy (a good player scored 98 every time) and new players missed the press-and-hold cheese step.
- **First-play tutorial:** each step is shown once with an animated finger (Thai + small English). The cheese step shows press-and-hold clearly. Players can skip it, and it can be replayed from Settings. Existing v5 saves don't see it automatically.
- **Chef Pang's opening line:** a speech bubble on the title screen with a gentle quack. Tapping him cycles through his lines.
- **Easy / Challenge modes:** the toggle is on the Day map and in Settings. In Challenge the perfect-bake zone narrows across the days (Day 12 is about ¼ as wide as Easy), scoring is stricter and coins are ×1.25. In a simulated good-player check, Challenge Day 12 averaged 90 (best 93) and Easy averaged 97.
- **Daily goal:** one goal per calendar day from a rotation of 7, worth 20–30 coins.
- **Retry button:** "ลองใหม่ให้ดีขึ้น" appears after 0–2 stars and replays the same order.
- **Star corners (shop tab "มุมพิเศษ"):**
  - Lantern corner (6★): garland and tint, plus the festival recipe "กระทงริมบึง".
  - Winter corner (15★): snow, plus the recipe "อุ่นใจหน้าหนาว".
- **Fix:** the "แชร์รูป" share image is now built before the tap, so sharing no longer silently does nothing.
- **Deferred to the next round:** clean-photo mode, replay clip, in-shop photo mode.
- **Known gaps:**
  - Not yet tested on a real phone or in Safari.
  - About 42–45 fps in headless testing with the festival on.
  - Retrying keeps the coins from the failed attempt.
  - The festival art is drawn in code.
- **Next (v5c, planned):**
  - Cookbook level select: 20 levels per book, 15 books, 300 levels in total.
  - Memory-recall Challenge mode.
  - Gameplay-tool coin shop and Duck Kingdom story.
  - "เลี้ยงพิซซ่าเชฟเป็ด" tip jar (UI only).
  - Roadmap and monetization docs are in the project folder (ROADMAP-300.md, MONETIZATION-proposal.md).

## v5c, 30 Nov 2026: ตำราพิซซ่าของราชาเป็ด (branch v5c · commit แรก 7065183 + push 2)
**ทำไม:** ทำตาม brief v5c ที่น้องนัดดาอนุมัติ: ด่านแบบตำรา, โหมดเดียว, ราชโองการประจำวัน, ร้านเครื่องมือเชฟ, ช่วงปลดล็อกหลังด่าน 20
- **ตำราเล่ม 1 หมู่บ้านเป็ด:** 20 ด่าน (4 หน้า × 5) ทุก 5 ด่านได้สูตรใหม่ ด่าน 20 = ออเดอร์ราชา หน้าตำราค่อย ๆ ลงสีเมื่อผ่านด่าน
- **โหมดเดียว:** เอา Easy/Challenge ออก ความยากขึ้นตามด่าน
- **ราชโองการประจำวัน 3 ข้อ** (หมุน 30 วัน มีภารกิจจำหน้าพิซซ่า) + หีบของพระราชาเมื่อทำครบ
- **ร้านเครื่องมือเชฟ:** หมวก/จาน/ของแต่งร้านมีพลังเล็ก ๆ 3 ขั้น ซื้อด้วยเหรียญจากการเล่นเท่านั้น
- **เล่นซ้ำ:** เหรียญจ่ายตามรอบที่ดีที่สุด (ไม่บวกซ้ำ)
- **ช่วงปลดล็อก (เดโม):** ราชาชม → การ์ด "เปิดตำราเล่ม 2–5 · ฿199" (ราคาจาก getStorePrice) · บรรทัด "เล่ม 6–15 … ฿99 … ไม่ขายล่วงหน้า" · ปุ่มกู้การซื้อคืน → แค่ข้อความเดโม ไม่มีการจ่ายเงินจริง
- **ชั้นตำรา:** แอบดูเล่ม 2 บึงบัว, เล่ม 3–5 ล็อก, เล่ม 6–15 "เร็ว ๆ นี้"
- **กระปุกเลี้ยงพิซซ่าเชฟเป็ด** (฿29/฿99/฿199): แสดงข้อความเดโม + เชฟปังขอบคุณ ไม่ได้ของ
- **เอฟเฟกต์ v2 + เสียงชุด A**
- **ทดสอบ:** `?debug=l20`, `?debug=unlock`, `?debug=all`

### Push 2 (30 Nov 2026 เย็น)
- **ปุ่ม "ทำเลย!" วาดมือ:** ใช้รูปไม้หยกพร้อมใบไม้ (btn-cook.webp) แทนปุ่มเขียวแบน ตัวหนังสือขาวขอบเขียวเข้ม กดแล้วยุบลงนิดหน่อย ใช้กับปุ่มเขียวทุกปุ่ม (ตกลง/ปิด/แชร์/เล่นภารกิจนี้/ซื้อ/ใส่) ปุ่มสูงอย่างน้อย 44px
- **เชฟปังหน้าแรกไม่ลอยแล้ว:** เท้าวางบนพื้นหน้าเคาน์เตอร์ มีเงานุ่ม ๆ ใต้เท้า ตอนหายใจขยับแค่ตัว เท้าไม่ยก (เช็กแล้ว 390×844, 375×667, 430×932) ทุกเป็ดได้เงานุ่มแบบเดียวกัน
- **ป้าย "ราชโองการสำเร็จ!" หน้าผลลัพธ์:** เป็นกระดาษวาดมือ ขึ้นบรรทัดใหม่ได้ ไม่ล้นจอแล้ว (ขอบซ้ายขวาเหลือ 16px)
- **กระดานราชโองการ:** แถวหีบของพระราชาไม่บีบตัวหนังสือแล้ว
- ชีสและการวาดชีสเหมือนเดิมทุกอย่าง

### ยังค้างอยู่
- หน้า 2–4 ของตำรา: ระดับสียังใช้รูปของหน้า 1
- ยังไม่ได้เช็ก 45fps บนเครื่องจริง (ในเครื่องทดสอบ ~58–60fps)
- เพลงประกอบ (BGM) รอนัดดาเลือก
- บอททดสอบยังเล่นด่าน 20 ครบ 3 ถาดไม่ได้ (ค้างขั้นซอสถาดที่ 3; ต้องเช็กว่าเป็นที่บอทหรือที่เกม)
- หน้าตั้งค่าบนจอ 844: ป้ายหัวข้อชิดขอบบน และกระปุกเลี้ยงพิซซ่าอยู่ล่างสุดต้องเลื่อนดู
- ราชายังไม่มีรูปตัวเป็ด (ใช้ตราประทับแทน)

### v5c รายละเอียดจาก Claude Code (one-round build, ทำคู่ขนานกับ push 2)
**Why:** Nadda's decisions (30 Nov 17:38): make Pond Oven clearly its own game (skill + Royal Duck Kingdom, not a café), one mode only, the D4 cookbook level select, real (small) perks in the shop, daily royal decrees, and hand-drawn FX + the A sound set. Built on local branch `v5c` (not pushed).
- **Cookbook level select (D4 · banner B)** แทนแผนที่วันแบบเดิม
  - หน้าตำราเป็นภาพฉาก Codex 1 ภาพ (`assets/img/book/b01-page.webp`) ลงสี 3 ระดับด้วยโค้ดจากภาพเดียว (`js/cookbook.js`, port จาก `sepia.py compose3`): ยังไม่เล่น = สีจาง ~30% + ครีม + แม่กุญแจ · ด่านปัจจุบัน = ~60% + แสงเรือง + ประกายช้า ๆ · ผ่านแล้ว = สีเต็ม
  - ภาพแต่ละระดับ pre-render ครั้งเดียวแล้ว cache (ไม่มี filter ทุกเฟรม) · ผ่านด่านครั้งแรก โซนนั้นค่อย ๆ ลงสีเป็นวงกว้างออกจากปุ่มด่าน ~0.8 วิ + เสียงกล่องดนตรี
  - ริบบิ้นแดงชื่อสูตร + แถบกระดาษไอคอนวัตถุดิบวาดมือ (ตัวหนังสือขาวขอบหมึก #4a2212) + ตราครั่งทอง "ด่าน 5 / ปลดล็อก" · ปุ่มกลม/เหรียญ/ดาว/กุญแจ/แท็บมุมหน้า เป็นภาพวาดทั้งหมด (ไม่มีอีโมจิ)
  - แถบเมนูล่างใช้ไอคอนชุด C: ราชโองการ · เครื่องมือ · สมุดเป็ด · ตั้งค่า
  - ชั้นตำรา: เล่ม 1 เปิด · เล่ม 2 บึงบัว "แอบดูเล่ม 2" (ภาพจาง + teaser) · เล่ม 3–5 ล็อก · เล่ม 6–15 "เร็ว ๆ นี้" · หัวตำราไม่มีราคา
  - หน้า 2–4 ใช้ภาพฉากเดียวกับหน้า 1 ไปก่อน (ภาพเฉพาะหน้ามาทีหลัง) แต่สูตร/วัตถุดิบตาม ROADMAP
- **เล่ม 1 = 20 ด่าน** (`js/levels/book01.js`, data-driven ตามโครงสร้างใน brief): 12 วันเดิมจัดใหม่ + 8 ด่านใหม่ · ทุก 5 ด่านปลดล็อกสูตรของหน้า (มะเขือเทศโหระพา · ผักรวม · เห็ดอบหอม · กุ้งสับปะรด) · ด่าน 20 = ออเดอร์พิเศษจากราชา (กุ้งสับปะรด ×2 + "ถาดหลวงสี่สูตร" = 1 ถาด 6 ท็อปปิ้งจาก 4 สูตร; ยังไม่แบ่ง 4 ส่วน)
  - ความยากขึ้นตามด่านอย่างเดียว (curve `difficulty(book, index)`): ช่วงอบแคบลง แป้ง/ซอส/หั่นละเอียดขึ้น เกณฑ์ดาวสูงขึ้น · ผู้เล่นจำลองระดับ "ทั่วไป" ไม่มีของจากร้านผ่านครบ 20 ด่าน ≥1 ดาว
- **โหมดเดียว:** เอาสวิตช์ง่าย/ท้าทายออกทุกที่ (UI, save, เหรียญ ×1.25) · เอา "วันพิเศษ" ไม่รู้จบออก · save เดิมย้ายอัตโนมัติ (ความคืบหน้า 12 วัน → 20 ด่านตามสัดส่วน, ของที่ซื้อแล้วกลายเป็นของมีพลังขั้น 1)
- **ราชโองการประจำวัน** (`js/quests.js` + `quests-data.js` จาก `daily-quests-30.json`): วันละ 3 ข้อ หมุน 30 วัน · แถบความคืบหน้า · ปุ่มรับรางวัล · หีบของพระราชา · รีเซ็ตเที่ยงคืน · ภารกิจที่ยังทำไม่ได้สลับเป็นข้อสำรองระดับเดียวกัน · ข้อความสงบ "ภารกิจใหม่พรุ่งนี้" ไม่มีนับถอยหลัง
  - **ภารกิจจำหน้าพิซซ่า:** เป็ดโชว์หน้าพิซซ่า 4–5 วิ (นับถอยหลัง) แล้วซ่อน → ทำตามปกติ → ขั้นท็อปปิ้งวางจากความจำ (มีแค่การ์ด "?") · ให้คะแนนจากชนิด/จำนวน + ตำแหน่ง (ระยะถึงชิ้นที่ใกล้สุด) · ดูซ้ำฟรี 1 ครั้ง ครั้งต่อไป −5
- **ร้านเครื่องมือเชฟ = ระบบของมีพลัง** (`js/perks.js`, `getPerk(stat)` + เพดาน): หมวก/จาน/ของแต่งร้าน หมวดละ 1 ชิ้น · 3 ขั้น · ซื้อด้วยเหรียญเท่านั้น · ของเริ่มต้นไม่มีพลัง · ของแต่งเดิมยังเป็นของสวยไม่มีพลัง · แถบ "ใส่อยู่" 3 ช่อง (ตาม mockup F)
- **เลี้ยงพิซซ่าเชฟเป็ด** (UI อย่างเดียว): ฿29 / ฿99 / ฿199 ในร้านและตั้งค่า → โน้ต "เร็ว ๆ นี้ · ยังไม่เปิดรับเงิน (เดโม)" + เชฟปังขอบคุณ · ไม่ได้อะไร · TODO parental gate · ไม่มีโค้ดจ่ายเงินจริง
- **ช่วงปลดล็อก (P0-1):** ผ่านด่าน 20 ครั้งแรก → หน้า 4 ลงสีเต็ม → ราชาเป็ดชม (ตราหลวงวาดมือ) → การ์ดปลดล็อก (ราคาจาก `getStorePrice('full_unlock')` placeholder) · ปุ่มซื้อ/กู้การซื้อ = โน้ตเดโม · บรรทัด "เล่ม 6–15 ขายแยกเล่มละ ฿99 เมื่อทำเสร็จแล้วเท่านั้น" อยู่ในการ์ดและตั้งค่า · debug: `?debug=l20`, `?debug=unlock`, `?debug=all`
- **แก้ฟาร์มเหรียญจากการลองใหม่:** แต่ละออเดอร์ของด่านจ่ายเฉพาะรอบที่ดีที่สุด (จ่ายส่วนต่าง ขั้นต่ำ 0) · ดาวเก็บค่าสูงสุด · ราชโองการนับออเดอร์เดิมได้ครั้งเดียว · โบนัสดาวจ่ายเฉพาะดาวใหม่ · มี Playwright check
- **FX v2 วาดมือ** (`js/fx.js`, sprites Codex ≤160px WebP): ฝุ่นแป้ง · หยด/กระเซ็นซอส · ท็อปปิ้งเด้ง + วงหมึก · ไอน้ำ + ประกายตอนออกจากเตา · ดาว + ประกาย + เหรียญบินเข้าป้ายไม้มีมงกุฎ + กระดาษสี · ตราประทับผ่านด่าน · ปุ่มเด้ง + วงหมึกตอนแตะ · ไม่เกิน 40 ชิ้นบนจอ, drawImage + transform/opacity เท่านั้น, ต่ำกว่า 45fps ลดจำนวนเอง · "ลดการเคลื่อนไหว" ในตั้งค่า + ตาม iOS
- **เสียงชุด A ทุกช่อง** (port จาก `make-sfx.py` เป็น WebAudio ใน `js/audio.js`, ไม่มีไฟล์เสียง): cheese-A, topping-A, sauce-A, correct-A, wrong-A · สุ่ม pitch ±3–6% · throttle ตาม spec
- ปุ่มหลัก (ทำเลย!, เริ่ม, ต่อไป, ด่านต่อไป) เป็นป้ายไม้วาดมือแทนปุ่มเขียวแบน · ชีสยังเหมือนเดิมทุกอย่าง
- ไม่มี: พลังงาน โฆษณา กล่องสุ่ม จ่ายเพื่อชนะ การจ่ายเงินจริง · C2–C9 ยังไม่ทำ
- QA (Playwright, iPhone 14, real touch): L1 เล่นจริงครบ · เช็คเหรียญลองใหม่ · รับรางวัลราชโองการ · ภารกิจจำ · ซื้อ/ใส่/อัปของ · tip jar · ด่าน 20 ผ่าน debug · ช่วงปลดล็อก · ลดการเคลื่อนไหว · 0 console error · FX ผลลัพธ์ ~51fps (headless, DPR3) · ภาพใน `qa/v5c/`
- แก้ระหว่าง QA: แตะปุ่มติดกันเร็ว ๆ แล้วปุ่มไม่ทำงาน (ตัวกันซูมดับเบิลแทป) → ปุ่มไม่ถูกกันแล้ว
- หมายเหตุ: ทำคู่ขนานกับงาน "push2" ของทีม (ปุ่มหยก btn-cook.webp, toast กระดาษ, เงาเป็ด) บน branch เดียวกัน · ป้ายไม้ (sign-wood) ยังใช้กับปุ่มหลักอื่น ๆ (เริ่มเลย, เริ่มด่าน, ต่อไป, เสร็จแล้ว, ด่านต่อไป)
- เรื่อง "บอทเล่นด่าน 20 ไม่ครบ" ใน push 2: บอทของ Claude Code (`qa/v5c.mjs`, FROM=l20) เล่นด่าน 20 ครบ 3 ถาด ได้ 281 คะแนน 3 ดาว → ที่ค้างเป็นที่บอท (ซอส 94% ไม่ถึงเกณฑ์ผ่านเอง ต้องกด "เสร็จแล้ว") ไม่ใช่เกม

## v5c push 3, 30 พ.ย. 2026 19:45: ใส่เพลงพื้นหลังชั่วคราว
- เพลงพื้นหลังเปลี่ยนจากเสียงกล่องดนตรีที่สร้างด้วยโค้ด มาเป็น **bgm-C "royal oven stroll"** (92 bpm, B♭ major, felt piano + celesta + strings + walking bass) เป็นเพลงที่แต่งและสังเคราะห์เองทั้งหมด นัดดาบอกว่า "ใช้ไปก่อน" (19:30)
- เล่นวนแบบ AudioBuffer loop ไม่มีช่องว่างตรงรอยต่อ ใช้ไฟล์ `assets/music/bgm-C.ogg` และถ้าเปิด ogg ไม่ได้จะใช้ `.mp3` แทน เสียงค่อย ๆ ดังขึ้นตอนเริ่ม ปุ่มปิดเสียงและแถบระดับเสียงที่มีอยู่ใช้กับเพลงนี้ได้ด้วย
- ยังรอ: เพลงใหม่อีก 2 แบบ (D/E) ที่ฟีลใกล้เพลงอ้างอิงมากกว่าเดิม ให้นัดดาเลือก

## v5c push 4, 30 พ.ย. 2026 23:30: แก้ตามที่ณัฎลองบน iPhone (22:50–22:57)
- **การ์ดลูกค้าด้านบน (ตอนทำพิซซ่า):** ชื่อลูกค้ากับชื่อสูตรตัดขึ้นบรรทัดใหม่ได้ ไม่ล้นขอบการ์ดแล้ว ขอบในการ์ดกว้างอย่างน้อย 10px ป้าย "? วางจากความจำ" อยู่ในการ์ดครบ ลองกับชื่อยาวสุด "เจ้าหญิงมะลิ · มะเขือเทศโหระพา" ที่จอ 390×844 และ 375×667 แล้ว ไม่ชนป้ายเหรียญ
- **ร้านเครื่องมือเชฟ:** รายการของสูงขึ้นมาก จอเตี้ย (เช่น Safari ที่มีแถบเครื่องมือ) ก็เห็นอย่างน้อย 3 การ์ด เลื่อนดูได้ ขอบล่างจางลงนุ่ม ๆ และเว้นที่ท้ายรายการ ถ้าจอเตี้ย เชฟปังจะตัวเล็กลงและขยับขึ้นให้ยังเห็นหมวก ชื่อของที่ใส่อยู่ขึ้นได้ 2 บรรทัด ไม่มี "…" แล้ว
- **หมวก:** ปรับขนาดและตำแหน่งแยกทีละใบ (หมวกปราชญ์ใบเสจ หมวกสายฟ้า หมวกนวดแป้ง หมวกนักอบ หมวกมงกุฎทอง หมวกลายจุดชมพู) ให้ขอบหมวกแนบหน้าผากพอดี ไม่ใหญ่เกินและไม่ลอยแล้ว เวลาใส่หมวกจะลบหมวกขาวเดิมของเชฟออก จะได้ไม่มีขอบขาวโผล่ข้าง ๆ ใช้แบบเดียวกันทุกที่ที่วาดเชฟ (หน้าแรก ตอนทำพิซซ่า ร้าน)
- **หัวข้อแบบกระดานชอล์ก (HDR-3 ที่ณัฎเลือก):** ภาพ `assets/img/ui/chalk-title.webp` (กระดานใหญ่ มีมงกุฎกับรูปพิซซ่า) และ `chalk-section.webp` (แถบกระดานใส่กรอบไม้) ตัวหนังสือสีชอล์กขาว #fbf6ea เรืองนิด ๆ บรรทัดรองสีเหลืองชอล์ก #f6dd8a ใช้กับป้ายชื่อเกม "Pond Oven" ที่หน้าแรก, ป้าย "เสิร์ฟแล้ว!/สูตรใหม่!" กับป้าย "ถาด 1/3" ตอนดูผล, ร้านเครื่องมือเชฟ, ตั้งค่า, ราชโองการ, ชั้นตำรา, สมุดเป็ด, การ์ดเริ่มด่าน, สรุปด่าน, ป้ายบทสอน, หัวตำรา และหัวการ์ดปลดล็อกเล่มต่อไป ไม่เหลือริบบิ้นชมพูแบน ๆ แล้ว
- หัวข้อของหน้าตั้งค่าไม่โดนตัดตอนเลื่อนแล้ว (ย้ายเข้ามาอยู่ในกรอบ)
- ทดสอบ: ภาพหน้าจออยู่ที่ `qa/v5c/push4-*.png` ไม่มี console error และไม่มี request ที่ล้มเหลว

## v5c push 5, 30 พ.ย. 2026 ~23:59 (local, ยังไม่ push): วาดหมวกร้านใหม่ทั้ง 6 ใบ + หัวข้อร้านไม่โดนตัด
**ทำไม:** นัดดาดูภาพ push 4 (23:42–23:43): หมวกขาวเดิมสูง ฟู นั่งบนหัว เห็นคิ้ว แต่หมวกในร้านเตี้ย กว้าง กดลงมาทับหน้าผาก/คิ้ว และโดนขอบบนตัด ปรับขนาดอย่างเดียวไม่พอ ต้องวาดใหม่
- **หมวกใหม่ 6 ใบ (Codex CLI image_generation ทีละภาพ):** ทรงเดียวกับหมวกขาวเดิม คือยอดฟู 3 ก้อน (ก้อนกลางสูงสุด) ขอบหมวกแคบ มุมมอง 3/4 ลายเส้นสีไม้ระบายแบบเดียวกัน ยังคงเอกลักษณ์เดิม: ใบเสจเขียว, สายฟ้า (ขาว+แถบแดง+สายฟ้าเหลือง), นวดแป้ง (ไหมพรมถักเปีย+ปอมปอม), นักอบ (ครีม+รวงข้าว+ถุงมือจิ๋ว), มงกุฎทอง (เหลืองทอง+ขอบมงกุฎ), ลายจุดชมพู ไฟล์ `assets/img/hats/hat-*.webp` ต้นฉบับ/prompt/contact sheet อยู่ที่ `mockups/hats-v2/` ไฟล์หมวกเก่ายังอยู่ครบ (hats-0..3.webp, shop/perk-bolt/baker.webp)
- **ตำแหน่งเดียวกับหมวกขาว:** หมวกวาดไว้ "หลังหัว" เหมือนหมวกขาวต้นฉบับ แล้ววาดเชฟที่ลบเฉพาะหมวกขาวออก (`assets/img/chef-nohat.webp` ตัดตามเส้นหัว เก็บหัวกับจุกผมไว้) ทับด้านบน หัวกับจุกผมจึงบังขอบหมวก หมวกนั่งบนกระหม่อม คิ้วไม่โดนบังทุกใบ ขนาดเทียบพื้นที่/ความกว้างกับหมวกขาว (กว้าง 242–252 จาก 243 ของหมวกขาว) ไม่บีบสัดส่วน ใช้ค่าเดียวกันทุกที่ที่วาดเชฟ (หน้าแรก ตอนรับออเดอร์ ร้าน มินิเชฟ) ผ่าน `drawDuckSprite` ใน `js/art.js`
- **ร้าน: เชฟไม่โดนตัดหัว:** คำนวณที่ว่างด้านบนรวมความสูงหมวกที่ใส่ (`hatRise`) ลองจอ 390×844, 360×780 และจอเตี้ย 390×664 ยอดหมวกอยู่ใต้แถบเหรียญทุกจอ กล่องคำพูดหน้าแรกก็เผื่อความสูงหมวกด้วย
- **หัวข้อ "ร้านเครื่องมือเชฟ":** ชื่ออยู่บรรทัดเดียวเสมอ (ถ้าฟอนต์บนเครื่องกว้างกว่า จะลดขนาดลงทีละ 1px ไม่ต่ำกว่า 14px) บรรทัดรองตัดเป็น 2 บรรทัดได้สวย ๆ แถบกว้างขึ้นเล็กน้อย ยังใช้ฟอนต์ KabKab
- ไม่แตะเพลง/เสียง ไม่เปลี่ยนชีสขาวฝอย เชฟยืนบนพื้นเหมือนเดิม
- ทดสอบ: `qa/push5.mjs` → `qa/v5c/push5/` (b-composite-7hats-vs-white.png = หมวก 7 ใบเทียบหมวกขาว สเกลเดียวกัน มีเส้นคิ้ว/กระหม่อม) ไม่มี console error ไม่มี request ล้ม

## loop r1 (local, not pushed), 1 ธ.ค. 2026: ความยากไต่ระดับจริง + หน้าผล + กรอบพิเศษ + การ์ดแชร์ + ร้าน + ตั้งค่า
**ทำไม:** รีวิวทีม 1 ธ.ค. (Pond Oven 78/100) และ Creative Director (7/10) — ความยากแบน (avg 92 ที่ด่าน 1, 88 ที่ด่าน 20, 3 ดาวแทบอัตโนมัติ), ปุ่มถาดต่อไปทับแถวคะแนน, คำขอกรอบพิเศษพลาดโดยไม่บอกเหตุผล, การ์ดแชร์ไม่มีพิซซ่า, ร้านเหรียญรายการโดนบีบ/ชื่อขาด, ตั้งค่าไม่คลุม HUD
- **ความยาก (P0):** ทุกด่านมีความเร็วเข็มอบของตัวเอง 0.20 → 0.268 (ด่าน 19) → 0.275 (ด่าน 20) ช่องอบแคบลงอีกนิด (ครึ่งช่อง 0.12 → 0.055) ความคลาดเคลื่อนแป้งที่ยอมได้ 1.0 → 0.5 ต้องทาซอส 90% → 96% โรยชีส 85% → 95% (แถบความคืบหน้าใช้ค่าของด่านนั้นแล้ว) ท็อปปิ้งเกินชิ้นหักหนักขึ้น 7% → 12% ต่อชิ้น หั่นเบี้ยว/ไม่ตรงกลางหักหนักขึ้น ด่าน 16–19 มีคำขอที่ 2 บ่อยขึ้น (req2 0.25/0.35/0.45/0.55) เกณฑ์ดาว: 1★ 50 → 60, 2★ 70 → 87, 3★ 86 → 89 (ด่าน 20 = 88) ไม่มี game over ไม่มีพลังงาน ไม่มีเวลาที่ทำให้แพ้
  - **Why:** ให้ผู้เล่นทั่วไปผ่าน 1 ดาวได้ทุกด่าน (เหลือระยะอย่างน้อย +13) แต่ 2 ดาวต้องใช้ฝีมือตั้งแต่ราวด่าน 14 และ 3 ดาวต้องเล่นดีตั้งแต่ด่าน 8
  - `scoreSim` จำลองตามจริง: ใช้ออเดอร์จริงของด่าน (จำนวนท็อปปิ้ง คำขอ ช่องกรอบ) ความคลาดเคลื่อนตอนกดอบวัดเป็น "วินาที" คูณความเร็วเข็ม ท็อปปิ้งพลาดเพิ่มตามจำนวนชิ้น คำขอพลาด −12 (avg 25→50%, good 5→10%) กรอบพิเศษตัดสินจากจังหวะที่จำลองจริง ผล: avg 92 (ด่าน 1) → 76 (ด่าน 19) → 73 (ด่าน 20) ตารางเต็ม `_studio/pond-oven-loop/round-1/difficulty-after.md`
- **หน้าผล:** วางกล่องดาว/คะแนน/ชิปให้อยู่เหนือปุ่ม "ถาดต่อไป/สรุปวัน" และปุ่มแชร์เสมอ (วัดตำแหน่งจริง) แล้วย่อ/ขยับพิซซ่าให้อยู่ระหว่างกล่องคำพูดกับกล่องคะแนน
  - **Why:** ปุ่มไม้ทับแถว ท็อปปิ้ง/อบ/หั่น จนอ่านไม่ออก
- **กรอบพิเศษ:** บนเกจอบมีวงเล็บ + ป้าย "กรอบ" (ไอคอนไฟ) เหนือช่วงเขียวเข้มท้ายช่อง ถ้าพลาด หน้าผลจะบอกเหตุผลเป็นภาษาไทย เช่น "อบกรอบพิเศษ: ต้องเอาออกช่วงเขียวเข้มท้ายช่อง −12" คำขออื่นที่พลาดก็มีเหตุผลด้วย (หั่นได้กี่ชิ้น, ยังมีพริก, ชีสยังไม่หนาพอ ฯลฯ) toast เดิมยังอยู่
  - **Why:** อบได้ 100 แต่คำขอไม่ผ่านโดยไม่รู้ว่าทำผิดตรงไหน
- **การ์ดแชร์:** ถ่ายภาพพิซซ่าที่หั่นแล้วบนจาน พร้อมคะแนน/ดาว/ระดับความพอใจ/ลูกค้า ไว้ตอนเปิดหน้าผล การ์ดจึงตรงกับผลนั้นเสมอ (ภาพพิซซ่าวาดใหม่หลังจอเปลี่ยนขนาดด้วย)
  - **Why:** CD เจอการ์ดที่มีแต่แป้งเปล่าและดาวว่าง
- **ร้านเหรียญ:** การ์ดในรายการไม่หดตัวในช่องเลื่อนแล้ว (ต้นเหตุที่ชื่อขาดและกล่องทิปโผล่ใต้แท็บ) หัวข้อหมวดบอก "ของแต่งสวย ไม่มีพลัง" ครั้งเดียว แต่ละการ์ดมีประโยคบรรยากาศแทน กล่องทิปกับตำราเล่ม 2–5 ย้ายไปอยู่ส่วนแยกท้ายรายการ แท็บสูง ≥44px (ที่จอ 360 ด้วย) ราคาและข้อความเรื่องราคาไม่เปลี่ยน
  - **Why:** CD ข้อ 2 รายการของแคบ ชื่อขาด และคำว่า "ไม่มีพลัง" ทุกแถวทำให้ไม่อยากได้
- **ตั้งค่า:** พื้นหลังทึบเต็มจอ ซ่อน HUD ทั้งหมดระหว่างเปิด (เหรียญ เฟือง เสียง ปุ่มตำรา) และกดของด้านหลังไม่ได้ เลื่อนได้จนสุดถึงปุ่มตกลง มีปุ่มปิดกลม 48px ติดมุมบนขวา
  - **Why:** CD ข้อ 3 ปุ่มหลังแผงโผล่ และท้ายแผงโดนตัด
- **เล็ก ๆ:** หัวใจ/แสงฉาย/คอนเฟตติบนหน้าผลแสดงเฉพาะลูกค้าพอใจมาก (ไหม้/เฉย ๆ ไม่มี) โหนดด่านในตำรากดได้ ≥44px ที่จอ 360 ด้วย ป้าย "ครบตามสูตร!" และ toast ตอนทำพิซซ่าเป็นป้ายกระดานชอล์กทึบ วางเหนือพิซซ่า ไม่โปร่งทับอาหาร การ์ดออเดอร์: ชื่อลูกค้าบรรทัดหนึ่ง ชื่อสูตรอีกบรรทัด (ไม่มี "ลุงนา ·" ห้อย)
- ไม่มีภาพ/เสียงใหม่ ไม่เปลี่ยนราคา ไม่แตะเพลง
- ทดสอบ: `_studio/pond-oven-loop/qa/loop-play.mjs` (เล่นจริงด้วย touch) + `qa/fix1-check.mjs` + `qa/diff-table.mjs` ที่ 390×844 และ 360×780 ภาพอยู่ที่ `_studio/pond-oven-loop/round-1/fix1-shots/`

## loop r2 (local, not pushed), 1 ธ.ค. 2026: เส้น 2 ดาว + ไหม้จำกัด 1 ดาว + ป้ายไม่ทับคำพูด + ปุ่มใหญ่ขึ้น + เสียงเกจ
**ทำไม:** รายการที่ทีมอยากได้จากรีวิว round 1 และงานค้างของ loop r1 (`_studio/pond-oven-loop/round-1/STATUS-fix1.md`)
- **เส้น 2 ดาว:** ความชัน 2★ 17 → 25 (ไม่เกิน 3★ − 1) 1★ และ 3★ เท่าเดิม ผล avg: 2★ ได้ถึงราวด่าน 10 แล้วเริ่มหลุดที่ด่าน 11–13 (−1/0/−1) และหลุดชัดตั้งแต่ด่าน 14 1★ ยังเหลือระยะอย่างน้อย +13 ทุกด่าน ตาราง `_studio/pond-oven-loop/round-2/difficulty-after.md`
  - **Why:** เดิม avg ได้ 2★ ถึงด่าน 14 ช้ากว่าเป้า (ด่าน 12–13)
- **อบไหม้:** ถ้าเข็มเลยเข้าช่องไหม้ (สีน้ำตาลเข้ม) ถาดนั้นได้สูงสุด 1 ดาว หน้าผลบอก "ไหม้ — ลองเอาออกเร็วขึ้น · สูงสุด 1 ดาว"
  - **Why:** พิซซ่าไหม้แต่อย่างอื่นดีหมดเคยได้ 83 / 2 ดาว
- **ป้าย toast บนขั้นเตรียม:** วัดตำแหน่งป้าย ("ครบตามสูตร!" ฯลฯ) กับกล่องคำพูดลูกค้า ถ้าทับ ป้ายเลื่อนไปทางซ้าย (ยังอยู่เหนือพิซซ่า) ถ้ายังไม่พอค่อยลงไปใต้กล่องคำพูด
  - **Why:** งานค้าง r1: ป้ายทับคำพูดราว 1 วินาที
- **ลูกค้าด่าน 1–3:** ด่าน 3 ให้ยายสาลีเปิดถาดแรก ลุงนา/ยายสาลีสลับกันทีละถาดตลอดด่าน 1–3 (ก่อนด่าน 6 มีแค่สองตัวนี้ ไม่เปลี่ยนลำดับการแนะนำตัวละคร)
  - **Why:** ผู้เล่นรู้สึกว่าเจอลุงนาทุกถาด
- **ปุ่มลองใหม่:** ถ้าถาดนั้นได้น้อยกว่า 2 ดาว ปุ่มลองใหม่ (ปุ่มเดิม ลองถาดเดียว) จะเขียนว่า "ลองถาดนี้อีกครั้ง"
  - **Why:** บอกให้ชัดว่าลองแค่ถาดนี้ ไม่ต้องเริ่มด่านใหม่
- **จุดแตะ ≥44px (จอ 360 ด้วย):** ปุ่มเฟือง/เสียง/ปุ่มบนตำรา ขยายพื้นที่แตะแบบมองไม่เห็น ปุ่มราชโองการ ปุ่มซื้อ/ใส่อยู่ในร้าน ลิงก์เล็กในตั้งค่าและการ์ดปลดล็อก แถบเสียง ภาพไม่เปลี่ยน
  - **Why:** มาตรฐาน pro-standard (≥44px) หลายจุดยังเป็น 35–42px
- **สมุดเป็ด:** "คุณยายนักอบ ·" ไม่ห้อยท้ายบรรทัดแล้ว (ชื่อกับจุดอยู่ด้วยกัน)
  - **Why:** กฎตัดบรรทัดไทย
- **เสียงเกจอบ:** จังหวะกรอบเป็นเสียงสองโน้ตไล่ขึ้น (ต่างจากเสียงเข้าช่องเขียว) เพิ่มเสียงติ๊กสั้นเมื่อเข็มเลยช่องเขียว และติ๊กสองครั้งก่อนเข้าช่องไหม้ ใช้ซินธ์เดิม ไม่มีไฟล์เสียงใหม่ ปิดเสียงแล้วเงียบ
  - **Why:** เสียงเตือนกรอบกับเขียวเหมือนกันจนแยกไม่ออก ไม่มีเสียงเตือนก่อนไหม้
- **ร้าน:** แถว "ใส่อยู่" เตี้ยลง (50 → 41px ที่จอ 390) รายการเห็นมากขึ้น ตำแหน่งหัวร้าน/หมวกเชฟไม่เปลี่ยน ราคาไม่เปลี่ยน
  - **Why:** ทีมอยากเห็นของในร้านมากขึ้นต่อหน้าจอ
