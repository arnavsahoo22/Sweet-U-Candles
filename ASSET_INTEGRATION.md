# 3D asset integration

The brief calls for four 3D experiences. They are not rendered in 3D yet: the model files have
not been supplied, so each one ships as a finished 2D renderer behind the same typed interface a
3D renderer will use. Nothing outside `src/components/visualization/` needs to change when the
models arrive.

| Experience | Component | Used on | Current renderer |
| --- | --- | --- | --- |
| Hero candle and craftsmanship sequence | `CandleHero`, `CraftSequence` | Home page | SVG candle, scroll-driven explode and reassemble |
| Product viewer | `ProductViewer` | Product page | SVG candle with rotate, zoom and light/unlight; photo when uploaded |
| Fragrance particles | `ScentVisualization` | Scent Lab | Canvas 2D particles in each ingredient's colour, sized by its share |
| Exploded cost view | `ExplodedCostViewer` | Admin → Products → Cost Breakdown | SVG exploded candle, clickable parts, cost and capacity per part |

The animated ones (hero, craftsmanship sequence, particles) respect `prefers-reduced-motion`; the product viewer and exploded view move only when the user drags, clicks or uses the slider.

## Where things go

| File | Purpose |
| --- | --- |
| `public/models/candle.glb` | Reserved for the Blender candle export (not present yet) |
| `public/models/fragrance/<ingredient>.glb` | Optional per-ingredient models, e.g. `vanilla.glb` |
| `public/textures/` | Textures referenced by the models |
| `src/components/visualization/types.ts` | The props contract each renderer implements |
| `src/components/visualization/asset-config.ts` | Model paths, renderer switches, mesh-name map |

## The contract

Every renderer receives plain data and reports interaction through callbacks (see `types.ts`):

- `CandleHeroProps`: `scrollProgress` (0–1), `presetKey`, `reducedMotion`.
- `CraftSequenceProps`: adds `activeComponent`, the part the copy beside it is describing.
- `ProductViewerProps`: `state` (`rotation` in radians, `zoom` 1–2.5, `lit`) and `onStateChange`.
- `ScentVisualizationProps`: `components` (name, hex colour, share; shares sum to 100),
  `animationState`, `intensity`, flame `origin`.
- `ExplodedCostViewerProps`: per-part cost, share, capacity and low-stock flag, `selectedId`,
  `onSelect`, `limitingComponentId`, `explode` (0–1).

Pages own the state; renderers only draw it. That is what makes them swappable.

## Steps to add the 3D candle

1. **Inspect the model first.** Open `candle.glb` in Blender or <https://gltf.report> and write
   down the actual mesh names. Do not guess them.
2. **Map meshes to parts.** Fill `MESH_COMPONENT_MAP` in `asset-config.ts`, for example
   `WICK: ["Wick"]`. The part ids are `LID`, `LABEL`, `WICK`, `WAX`, `FRAGRANCE`, `CONTAINER`.
   Fragrance has no mesh; it is shown through the wax.
3. **Install the renderer libraries:**
   `npm install three @react-three/fiber @react-three/drei`.
4. **Write the 3D renderer** next to the fallback, for example `product-viewer-3d.tsx`,
   implementing the same props. Load it with `next/dynamic` and `ssr: false` so the server never
   imports WebGL code.
5. **Switch it on.** In the existing component, render the 3D version when
   `RENDERERS.productViewer === "three"` and WebGL is available; otherwise keep the fallback.
   Then set that entry to `"three"` in `asset-config.ts`.
6. **Keep the fallback.** It remains the renderer for reduced motion, missing WebGL, a failed
   model load, and print.
7. **Check it.** Run `npm run test:e2e` (the flows do not depend on the renderer) and look at
   the page at phone and desktop sizes. Keep the model under about 5 MB, using Draco or Meshopt
   compression if needed.

Repeat steps 4–6 for `candleHero`, `scentVisualization` and `explodedCostViewer`. For the
exploded view, move each mapped mesh along its own axis by `explode` × a distance per part
(`EXPLODE_OFFSETS` gives the current 2D layout as a starting point), and raycast clicks to call
`onSelect` with the part id.
