// Public entry point for the four visualization experiences. Pages import from here only, so a
// renderer can be swapped (fallback → Three.js) behind these names without touching pages.
export { CandleHero, CraftSequence } from "./candle-hero";
export { ProductViewer } from "./product-viewer";
export { ScentVisualization } from "./scent-visualization";
export { ExplodedCostViewer } from "./exploded-cost-viewer";
export { CandleIllustration } from "./candle-illustration";
export type * from "./types";
