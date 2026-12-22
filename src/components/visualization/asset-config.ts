// Asset locations and renderer switches for the four 3D experiences.
// See ASSET_INTEGRATION.md for the integration procedure.

import type { CandleComponentId } from "@/lib/domain/constants";

/** Expected location of the Blender candle export (GLB with separable meshes). Not present yet. */
export const CANDLE_MODEL_PATH = "/models/candle.glb";

/** Directory for Meshy-generated fragrance assets (one GLB per ingredient key, e.g. vanilla.glb). */
export const FRAGRANCE_MODEL_DIR = "/models/fragrance";

export const TEXTURE_DIR = "/textures";

/**
 * Which renderer each experience uses. Everything ships as "fallback" until the assets are
 * inspected; flip one entry to "three" once its renderer is implemented and verified.
 */
export const RENDERERS = {
  candleHero: "fallback",
  productViewer: "fallback",
  scentVisualization: "fallback",
  explodedCostViewer: "fallback",
} as const satisfies Record<string, "fallback" | "three">;

/**
 * Mesh names in candle.glb mapped to stable component ids. Intentionally EMPTY: the real mesh
 * names must be read from the supplied file (do not guess). Fill these in tomorrow.
 * Fragrance has no mesh of its own; it is visually associated with the wax.
 */
export const MESH_COMPONENT_MAP: Record<CandleComponentId, string[]> = {
  LID: [],
  LABEL: [],
  WICK: [],
  WAX: [],
  FRAGRANCE: [],
  CONTAINER: [],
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
