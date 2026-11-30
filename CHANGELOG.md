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
