// Public entry point for the visualization experiences. Storefront pages ask the shared 3D stage for a
// scene (useStageScene) and lay their text over it; renderers can change behind these names without
// touching pages.
export { useStageLeavesWith, useStageScene, useStageStore } from "./stage/stage-store";
export { StagePoster } from "./stage/stage";
export { CandleStill } from "./candle-still";
export { ProductPhoto, ProductViewer } from "./product-viewer";
export { ExplodedCostViewer } from "./exploded-cost-viewer";
export type * from "./types";
