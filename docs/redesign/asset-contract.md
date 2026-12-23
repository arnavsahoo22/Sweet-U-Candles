# 3D asset contract

The Blender track writes these files; the site track only reads them. The site must work, and look finished, while any entry is still `placeholder`.

## `public/renders/manifest.json`
Imported at build time. A sequence entry has the form:

    "wide": { "dir": "/renders/take-apart", "pattern": "frame_{0000}.webp", "start": 1, "count": 239, "width": 960, "height": 1120 }

`null` means it has not been rendered yet: show `poster`, or the live candle model.

| Entry | What it is | How the page uses it |
|---|---|---|
| `hero` | Floating candle, seamless loop. Candle on the right third (wide), lower half (tall) | Behind the headline |
| `craft` | One continuous take: assembled (frame 1), fully exploded (about 45-65%), reassembled (last frame) | Scrubbed by scroll in a pinned section |
| `shop.families.<FAMILY>` | GLB prop set plus backdrop still for one cabinet floor. Keys: FLORAL, WOODY, SWEET, FRESH, CITRUS, EARTHY | Dressing for that floor |
| `lab` | GLB of the brewing station: `{ "model": "/models/lab-station.glb" }` | Live 3D |
| `scentdna` | GLB of organic shapes and helix, if generated shapes are not enough | Live 3D |

Sequences have a **transparent background** (WebP with alpha), so the page's own pink-white gradient, glow and even type can sit behind the candle. One set serves every screen size, so `wide` and `tall` hold the same entry; position it with CSS.

| Sequence | Frame size | Frames | Notes |
|---|---|---|---|
| `hero` | 960 x 1028 | 96, seamless loop at 24 fps | Lit candle, lid hovering. Autoplays; not scrubbed |
| `craft` | 960 x 1120 | 120, scrubbed | 1 closed, 45-76 fully apart, 120 closed. Lid lifts first, then wax and wicks, label peels right, amber fragrance ribbon appears from about 30 to 90 |

Rough height of each part when fully apart (fraction from the top of the frame), for aligning callouts: lid 0.10, fragrance and wicks 0.33, wax 0.50, jar 0.80, label 0.84 (right of the jar).

## `public/models/candle-rig.glb` (ready now, use this one)
Clean, closed, upright candle centred on the origin, label facing +Z, about 3.0 wide and 3.95 tall. Needs the meshopt decoder. Each node has its own rest position (compression shifts them slightly), so explode by adding an offset to the loaded position rather than overwriting it.

Nodes: `CONTAINER`, `LABEL`, `LID` (with `LID_SEAL`), `WAX`, `WICK`. Swap the label by replacing the map on the `web_label` material; the owner will supply new artwork later.

`candle.glb` is the older export with an arbitrary pose. Do not build on it.

## Live 3D models (ready)
All are Y-up with the front facing +Z, share the candle's scale, and need the meshopt decoder. Metals (`cab_gold`, `cab_copper`) look black without an environment map. `cab_glass` and `cab_organic_gel` export as real transmission, which is slow; swap them for a cheap transparent physical material. Look references are in `Documents/BLENDER RENDERS/site/previews`.

**`/models/cabinet/cabinet.glb`**: one floor, reused for all six families.
- `FLOOR_SHELL` stays still. Floors stack every 9.0 units.
- `TURNTABLE` spins about Y, one step = 72 degrees. Five candle spots at radius 4.75; put the candle centre at y = 1.87 and turn each label outward. Spot 0 is at the front.
- Leave a spot empty, or skip it, when a family has fewer than five candles.

**`/models/cabinet/props-<family>.glb`**: `PROPS_<FAMILY>`, parented to the turntable so it spins with it. Load only the current floor and its neighbours.
Reference camera: position (0, 9.5, 29), looking at (0, 3.3, 0), vertical field of view about 27 degrees.

**`/models/lab-station.glb`**: `STATION`, `BURNER`, `BURNER_FLAMES` (scale or flicker), `VESSEL_GLASS`, `WAX_LIQUID` (tint its `cab_wax_liquid` material; surface is about 2.9 above the counter, radius 1.6), `STIRRER`, `STILL`, `SCALES`, `MORTAR`, `HERBS`, and one `BOTTLE_<ingredient key>` for each of the 15 seeded ingredients, origin at its base, so it can lift, tilt and pour. Vessel centre is x 0, z 1.6; the rim is about 5.0 high. Bubbles, smoke and sparks are the site's.
Reference camera: (0, 9, 29) looking at (0, 2, 0), vertical field of view about 26 degrees.

**`/models/scentdna.glb`**: `HELIX` > `SPIN` (rotate about Y) > `STRAND_A`, `STRAND_B`, `RUNG_01` to `RUNG_30`; plus `ORGANIC_1` to `ORGANIC_6`. Bead colours cycle FLORAL, WOODY, SWEET, FRESH, CITRUS, EARTHY, so rung n belongs to family (n - 1) mod 6: grow or light rungs as answers come in. The helix is 15 tall; tilt it about 16 degrees.

## Ownership
- Blender track: `public/renders/**`, `public/models/**`, this file.
- Site track: everything else.

## Scent Lab film (ready)
`/renders/lab/pour.mp4` (1280 x 960, 7 seconds, silent, pink glow background) with `/renders/lab/pour-poster.webp`. Two ingredients are poured into the vessel with colour changes, sparks, bubbles and steam. Use it to invite people into the lab, and as the lab's fallback on devices without WebGL. The live lab should match its effects.
