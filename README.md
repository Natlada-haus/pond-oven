# Pond Oven

ร้านพิซซ่าริมบึงของเชฟเป็ด · A cozy duck pizza shop (mobile web, portrait)

Art made with AI image tools (Codex CLI image_generation), hand-drawn style, adjusted −15% orange.

## ไทย
เกมทำพิซซ่าน่ารักบนมือถือแนวตั้ง กด “เริ่มเลย!” → เลือกวันบนแผนที่ → ลูกค้าเป็ดเดินเข้ามาสั่ง → ทำตาม 6 ขั้น
1. แป้ง: ลากนิ้วแผ่แป้งให้ใหญ่ถึงเส้นวงกลม (คำขอ “แป้งบาง” = แผ่ให้ถึงวงนอก)
2. ซอส: วนนิ้วเป็นวงกลมทาซอสให้ทั่ว
3. ชีส: แตะค้างแล้วลากโรยชีส (คำขอ “ชีสเยอะพิเศษ” = โรยซ้ำให้หนา)
4. ท็อปปิ้ง: ลากจากชามมาวางตามสูตร ของนอกสูตรหักคะแนน ลากออกได้
5. อบ: ดันพายเข้าเตา แล้วกด “เอาออก!” ตอนเข็มอยู่ช่องเขียว (คำขอ “อบกรอบพิเศษ” = ช่วงท้ายของช่องเขียว)
6. หั่น: ปาดนิ้วผ่านกลาง ตามจำนวนชิ้นที่ลูกค้าขอ (ปกติ 8 ชิ้น)

12 วัน (และวันพิเศษต่อจากนั้น) แต่ละวันได้ 0–3 ดาวจากคะแนนรวม ได้ 1 ดาวเปิดวันถัดไป เล่นซ้ำได้ทุกวัน ลูกค้า 6 ตัว สูตร 11 แบบ ท็อปปิ้ง 10 ชนิด
เหรียญจากการเล่นใช้ซื้อหมวกเชฟ จาน และของแต่งร้านในร้านของแต่ง (ไม่มีเงินจริง ไม่มีกล่องสุ่ม ไม่มีโฆษณา) บันทึกในเครื่อง

## English
- Static site, no build step, relative URLs only (works under `/pond-oven/` on GitHub Pages).
- Name lives in one place: `js/config.js` (`GAME_TITLE`, `TAGLINE_TH`, `TAGLINE_EN`).
- Content (toppings, recipes, customers + voice lines, requests, days, shop): `js/content.js`.
- Sound is synthesized with WebAudio (no audio files). Haptics use `navigator.vibrate` when available (not on iOS Safari).
- Font: KabKab Rounded Regular + Bold (= Mali by Cadson Demak, renamed; SIL Open Font License 1.1), self-hosted as WOFF2 in `assets/fonts/` with `OFL-KabKabRounded.txt`.
- Images: `assets/img/*.webp`. Pizza sauce, fire and FX are painted in code; dough, cheese, toppings, bowls, plates, hats, decor and characters are painted sprites. Missing images are skipped gracefully.
- Save: `localStorage` key `dkp.save.v1` (coins carry over from v4).
- Test hooks: `window.__game.state()`, `.geom()`, `.layout()`, `.seedCoins(n)`, `.unlockDays(n)`, `.reactionTier()`, `.shareBlob()`. QA: `qa/test.mjs <url>`.
