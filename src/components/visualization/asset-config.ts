// Asset locations and the part names inside the candle model.
// See ASSET_INTEGRATION.md for how the 3D pieces fit together.

import type { CandleComponentId } from "@/lib/domain/constants";

/** Blender candle export (meshopt-compressed GLB with separable parts). */
export const CANDLE_MODEL_PATH = "/models/candle-rig.glb";

/**
 * Node name in the candle model for each part of the candle.
 * Fragrance has no geometry of its own; it is shown through the wax.
 */
export const CANDLE_NODES: Record<Exclude<CandleComponentId, "FRAGRANCE">, string> = {
  LID: "LID",
  LABEL: "LABEL",
  WICK: "WICK",
  WAX: "WAX",
  CONTAINER: "CONTAINER",
};

/** Exploded-view offsets used by the 2D fallback, in viewBox units (positive y = down). */
export const EXPLODE_OFFSETS: Record<CandleComponentId, { x: number; y: number }> = {
  LID: { x: 0, y: -150 },
  WICK: { x: 0, y: -100 },
  FRAGRANCE: { x: 0, y: -70 },
  WAX: { x: 0, y: -42 },
  LABEL: { x: 120, y: 6 },
  CONTAINER: { x: 0, y: 0 },
};
