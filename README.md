# Pond Oven — prototype

> ⚠️ Prototype · ชื่อเกม Pond Oven

Art: hand-drawn style images generated with Codex CLI image_generation (AI concept-grade), adjusted −15% orange

## ไทย
เกมทำพิซซ่าน่ารักในอาณาจักรเป็ด (เวอร์ชันทดลอง 1 ถาด) เล่นบนมือถือแนวตั้ง
**วิธีเล่น:** กด “เริ่มเลย!” → ลูกค้าเป็ดเดินเข้ามาสั่ง → ทำตาม 6 ขั้น
1. แป้ง: ลากนิ้วจากกลางออกไปให้แป้งถึงวงเส้นประ
2. ซอส: วนนิ้วเป็นวงกลมทาซอสให้ทั่ว
3. ชีส: ลากหรือแตะค้างเพื่อโรยชีส
4. ท็อปปิ้ง: ลากจากถาดมาวางตามสูตร (ลากออกจากพิซซ่าเพื่อเอาออก)
5. อบ: ดันพายขึ้นเข้าเตา แล้วกด “เอาออก!” ตอนเข็มอยู่โซนเขียว
6. หั่น: ปาดนิ้วเป็นเส้นตรงผ่านกลาง 4 ครั้ง (8 ชิ้น)

ได้คะแนน 0–100, ดาว 1–3 และเหรียญ (บันทึกในเครื่อง) ลูกค้า 3 คนวนกันไปเรื่อย ๆ · ปุ่มฟันเฟืองมุมขวาบน = ตั้งค่าเสียง/เพลง/ความดัง

## English
A cozy one-pizza vertical slice: a duck customer orders, you make the pizza with touch gestures (stretch dough, swirl sauce, sprinkle cheese, drag toppings, bake with a timing gauge, swipe to slice), they react, you get a score, stars and coins (saved in localStorage). Three customers rotate forever.

- Static site, no build step, relative URLs only (works under `/pond-oven/` on GitHub Pages).
- Title lives in one place: `js/config.js` (`GAME_TITLE`, `GAME_TITLE_TH`, `SUBTITLE`).
- Sound is synthesized with WebAudio (no audio files). Haptics use `navigator.vibrate` when available (not on iOS Safari).
- Fonts: Mitr and Fredoka (SIL Open Font License 1.1), embedded in `assets/fonts/` with their `OFL-*.txt`.
- Images: `assets/img/*.webp` (backgrounds, ducks, toppings, bowls; `bg-shop-front.webp` = counter layer cut from bg-shop by `qa/tools/make_shop_front.py`). Pizza, fire and FX are still painted in code. All images are preloaded behind a small loading card.
- Test hook for automation: `window.__game.state()`, `.geom()`.
