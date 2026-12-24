# 3D scenes and assets

The storefront's 3D scenes fill the window behind the page. Text, buttons and forms are ordinary
HTML laid over them, so everything can be read, focused and tested without the 3D.

## How it fits together

One canvas lives in the store layout and stays there from page to page. A page asks it for a scene:

```tsx
useStageScene(useMemo(() => ({ kind: "product", waxTint, view }), [waxTint, view]));
```

The camera then travels from the last scene to the new one. One canvas for the whole site means one
graphics context and one copy of each model.

| Page | Scene | Drawn by |
| --- | --- | --- |
| Home | The candle floats, comes apart on scroll, closes and joins the featured candles | `scenes/home-scene.tsx`: rendered frames, then live models |
| Shop | A cabinet with one round table per fragrance family | `scenes/cabinet-scene.tsx` |
| Product | One candle to turn, zoom and light | `scenes/product-scene.tsx` |
| Scent Lab | A shelf of oils that pour into a vessel when picked | `scenes/lab/` |
| ScentDNA | A strand that grows with every answer | `scenes/scentdna-scene.tsx` |
| Admin, cost breakdown | An exploded candle tied to live material costs | `three/cost-model.tsx` reuses the candle rig in Demo Mode. `exploded-candle.tsx` is the standard view and WebGL fallback. |

Paths below are inside `src/components/visualization/` unless they start with `public/` or `scripts/`.

| Path | Purpose |
| --- | --- |
| `types.ts` | The typed props each renderer receives. Pages own the state; renderers only draw it |
| `stage/` | The shared canvas, camera travel, pixel-ratio limit and frame pacing |
| `three/` | Shared parts: model loading, the candle, glass, flame, studio light, frame playback |
| `asset-config.ts` | Candle model path and the names of its parts |
| `render-manifest.ts` | Typed view of `public/renders/manifest.json`, which lists frames and models |
| `public/models/`, `public/renders/` | Files exported from Blender |
| `public/images/candle/` | Transparent stills made by `npm run render:stills` |
| `public/images/cabinet/` | Shop pictures for browsers without 3D, made by `npm run render:cabinet` |

## Without 3D

- **No WebGL, or a scene fails:** the stage marks itself unavailable and each page shows a flat
  version built from stills or film. Shopping, blending and checkout work the same.
- **Reduced motion:** scenes hold still, films show their poster and scroll sequences become plain
  sections.
- **While loading:** the words show first and the scene fades in when ready. Home shows the first
  picture of its loop from the start.

## Replacing files

**A model.** Export over the file in `public/models/` and keep the node names. The candle needs
`CONTAINER`, `LABEL`, `LID`, `WAX` and `WICK`; if they change, update `CANDLE_NODES` in
`asset-config.ts`. `docs/redesign/asset-contract.md` lists the names for every other model.

**The label.** The current label is a placeholder. It is the picture on the `web_label` material:

1. Replace that picture in Blender and export the candle again, or call `setLabel(texture)` from
   `three/candle-rig.ts` to change it in the live scenes only.
2. Run `npm run render:stills`, then `npm run render:cabinet -- http://localhost:3000` with the site
   running, to update the stills.
3. Render the hero and take-apart frames again, because the label is part of those pictures.

**A renderer.** Write a component that takes the same props from `types.ts` and use it in
`stage/stage-canvas.tsx`. Pages, data and algorithms stay as they are.
