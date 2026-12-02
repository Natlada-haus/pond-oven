# Pond Oven

ร้านพิซซ่าริมบึง ของเพื่อน ๆ เป็ด · Dress your chef and bake pizzas for the ducks by the pond (mobile web, portrait)

Art made with AI image tools (Codex CLI image_generation), hand-drawn style, adjusted −15% orange.

## ไทย
เกมทำพิซซ่าน่ารักบนมือถือแนวตั้ง กด “เริ่มเลย!” → เลือกด่านในตำราพิซซ่าของราชาเป็ด → ลูกค้าเป็ดเดินเข้ามาสั่ง → ทำตาม 6 ขั้น
1. แป้ง: ลากนิ้วแผ่แป้งให้ใหญ่ถึงเส้นวงกลม (คำขอ “แป้งบาง” = แผ่ให้ถึงวงนอก)
2. ซอส: วนนิ้วเป็นวงกลมทาซอสให้ทั่ว
3. ชีส: แตะค้างแล้วลากโรยชีส (คำขอ “ชีสเยอะพิเศษ” = โรยซ้ำให้หนา)
4. ท็อปปิ้ง: ลากจากชามมาวางตามสูตร ของนอกสูตรหักคะแนน ลากออกได้
5. อบ: ดันพายเข้าเตา แล้วกด “เอาออก!” ตอนเข็มอยู่ช่องเขียว (คำขอ “อบกรอบพิเศษ” = ช่วงท้ายของช่องเขียว)
6. หั่น: ปาดนิ้วผ่านกลาง ตามจำนวนชิ้นที่ลูกค้าขอ (ปกติ 8 ชิ้น)

เล่ม 1 หมู่บ้านเป็ด = 20 ด่าน (4 หน้า × 5) · ทุก 5 ด่านได้สูตรใหม่ · ด่าน 20 = ออเดอร์พิเศษจากราชา · ด่านละ 0–3 ดาว ได้ 1 ดาวเปิดด่านถัดไป เล่นซ้ำได้ (เหรียญจ่ายตามรอบที่ดีที่สุด) · โหมดเดียว ความยากขึ้นตามด่าน
ราชโองการประจำวัน 3 ข้อ (หมุน 30 วัน มีภารกิจจำหน้าพิซซ่า) · ร้านเครื่องมือเชฟ: ของมีพลังเล็ก ๆ ซื้อด้วยเหรียญจากการเล่นเท่านั้น (ไม่มีเงินจริง ไม่มีกล่องสุ่ม ไม่มีโฆษณา) · บันทึกในเครื่อง
ทดสอบ: `?debug=l20` (ไปด่าน 20) · `?debug=unlock` (ช่วงปลดล็อกหลังด่าน 20) · `?debug=all` (เปิดทุกด่าน) — โหมด debug เปลี่ยน save ในเครื่องนั้นด้วย

## English
- Static site, no build step, relative URLs only (works under `/pond-oven/` on GitHub Pages).
- Name lives in one place: `js/config.js` (`GAME_TITLE`, `TAGLINE_TH`, `TAGLINE_EN`).
- Content (toppings, recipes, customers + voice lines, requests, shop): `js/content.js`. Levels: `js/levels/book01.js` (one file per book). Decrees: `js/quests.js` (+ `quests-data.js`). Perks: `js/perks.js` (`getPerk(stat)`). Cookbook colour tiers: `js/cookbook.js`. Sprite FX: `js/fx.js`. Store placeholders (no real payments): `js/store.js`.
- Sound is synthesized with WebAudio (no audio files; v5c SFX set A ported from `mockups/effects/sfx/make-sfx.py`). Haptics use `navigator.vibrate` when available (not on iOS Safari).
- Font: KabKab Rounded Regular + Bold (= Mali by Cadson Demak, renamed; SIL Open Font License 1.1), self-hosted as WOFF2 in `assets/fonts/` with `OFL-KabKabRounded.txt`.
- Images: `assets/img/*.webp`. Pizza sauce, fire and FX are painted in code; dough, cheese, toppings, bowls, plates, hats, decor and characters are painted sprites. Missing images are skipped gracefully.
- Save: `localStorage` key `dkp.save.v1` (coins carry over from v4).
- Test hooks: `window.__game.state()`, `.geom()`, `.layout()`, `.seedCoins(n)`, `.unlockDays(n)`, `.reactionTier()`, `.shareBlob()`. v5c: `.quests()`, `.perks()`, `.levels()`, `.scoreSim(n, "avg")`, `.armMemory()`. QA: `qa/v5c.mjs <url>` (+ `qa/v5c-clips.mjs`).
