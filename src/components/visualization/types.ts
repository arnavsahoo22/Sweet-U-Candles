// Typed contracts between application state and visualization renderers.
//
// Every visualization receives plain data through these props and reports interaction through
// callbacks, so a renderer (live 3D, rendered frames, SVG) can be swapped without any change to
// pages, stores, database code or algorithms.

import type { MotionValue } from "motion/react";
import type { CandleComponentId, Family, ScentDimension } from "@/lib/domain/constants";
import type { ScentStrand } from "@/lib/domain/scent-strand";

export type CandleVessel = "classic" | "grand" | "tin";

/**
 * What a storefront page asks the shared 3D stage to show (see stage/stage-store.ts). Each kind is
 * drawn by one component in scenes/.
 */
export type StageScene = ({ kind: "home" } & HomeSceneProps) | ({ kind: "cabinet" } & CabinetSceneProps) | ({ kind: "product" } & ProductSceneProps) | ({ kind: "lab" } & LabSceneProps) | ({ kind: "scentdna" } & ScentDnaSceneProps);

/** 1. Home: one candle comes apart on scroll, closes, and is joined by the season's others. */
export interface HomeSceneProps {
  /** 0 → 1 through the whole page. */
  progress: MotionValue<number>;
  /** Wax colour of each featured candle; the first is the candle that comes apart. */
  waxTints: string[];
}

/** 2. Shop: the scent cabinet, a tower with one round table per fragrance family. */
export interface CabinetFloor {
  family: Family;
  candles: { id: string; waxTint: string }[];
}

export interface CabinetSceneProps {
  floors: CabinetFloor[];
  floorIndex: number;
  /** Candle at the front of each floor, by floor index. */
  candleIndexes: number[];
  onSelectCandle: (candleIndex: number) => void;
}

/** 3. Product page: one candle to turn, zoom and light. */
export interface ProductSceneProps {
  waxTint: string;
  view: ProductViewerState;
}

export interface ProductViewerState {
  /** Rotation around the vertical axis, in radians (0 = label facing the viewer). */
  rotation: number;
  /** 1 = default framing; renderers clamp to [1, 2.5]. */
  zoom: number;
  lit: boolean;
}

/** 4. Scent Lab: a station whose bottles are the ingredients, poured into one vessel. */
export interface LabSceneProps {
  /** Colour the melted wax should reach. */
  waxColor: string;
  /** Ingredient keys in the order they were added; each new entry is poured once. */
  pours: string[];
  /** Something has been poured, so the vessel is brewing. */
  hasBlend: boolean;
  /** The bottle being pointed at or focused, if any. */
  activeKey: string | null;
  /** The page's button for each ingredient key. The renderer keeps each one over its bottle. */
  labels: ReadonlyMap<string, HTMLElement>;
}

/** 5. Business cost breakdown exploded view. */
export interface ExplodedComponentInfo {
  id: CandleComponentId;
  label: string;
  costCents: number;
  shareOfMaterialCost: number;
  capacity: number | null;
  isLowStock: boolean;
  materialNames: string[];
}

export interface ExplodedCostViewerProps {
  components: ExplodedComponentInfo[];
  selectedId: CandleComponentId | null;
  onSelect: (id: CandleComponentId) => void;
  limitingComponentId: CandleComponentId | null;
  /** 0 = assembled, 1 = fully exploded. */
  explode: number;
  presetKey: string;
  vessel: CandleVessel;
  /** True while the admin is editing simulated costs (renderers may tint changed parts). */
  simulatedIds?: CandleComponentId[];
}

/** ScentDNA: a strand that grows with every answer. */
export interface ScentDnaSceneProps {
  strand: ScentStrand;
  /** The rung the camera looks at during the quiz. */
  focusRung: number;
  /** Climbing the strand, all of it, or close up beside the breakdown. */
  view: "quiz" | "result" | "detail";
  /** Tints the shapes drifting around the strand. */
  mood: ScentDimension | null;
}
