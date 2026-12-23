# Front-end redesign: owner notes (2026-12-22)

Captured from the owner's walkthrough of the current site. Source of truth for the revamp.

## Overall direction
- Two words: **premium** and **cinematic**. Somewhat interactive.
- Theme: **light pink / white**, seamless 3D gradient feel on every page. Too much dark purple today; remove it.
- Cinematic, product-photography lighting throughout.
- One candle size only (simplifies models; one jar model reused everywhere).
- Heavy visuals come from Blender (pre-rendered) where possible; real-time 3D only where interaction needs it.

## Home page
- Current page reads as "AI slop": basic fonts and placement. Needs a real wow factor.
- Text overlaps/clips in places. Must be fixed.
- Hero: replace the 2D candle with a **floating candle**.
- The **exploded candle view** has a lot of potential: recreate it in Blender as a scroll-driven animation.
- Keep the "shop preview" strip, but with real images instead of 2D drawings.
- Everything below that is weak and not necessary. Cut or rethink.
- Existing 2D candles are good placeholders for where 3D goes.

## Shop: "scent cabinet" (feasibility to confirm)
- A rotating 3D cabinet with multiple **floors**; each floor = one **scent family**.
- Each floor has telltale visual signs of its family plus a clear title.
- Swipe quickly between floors/families.
- Each floor is like a circular table: one candle shown at a time; "next" rotates slightly to the next candle.
- Must feel smooth.

## ScentDNA
- Very cinematic: irregular, organic 3D shapes and beautiful 3D DNA strands moving around, evolving as the quiz is answered.
- Business purpose: **lead capture**. Collect name + email + scent personality; give the owner a list on the admin side usable as an email list. Also helps visitors find candles and scents.

## Scent Lab
- A 3D **brewing / cooking station**: pick ingredients/scents and add them to the wax.
- Effects: bubbles, sparks, smoke, colour changes. Should feel like a game.
- It's also a revenue driver (custom candles).

## Guiding philosophy (added later the same day)
- **The 3D scenes are not part of the site; they are the site.** Pages are full-screen scenes, with text, options and ingredients placed directly on the scene.
- Scent Lab: the bottles and station are the interface, not a panel beside a form. Same idea for the home page.
- Everything must be super fluid. The first look at the rebuild lagged badly and crashed, so performance comes before extra polish.
