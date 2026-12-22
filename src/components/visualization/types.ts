// Typed contracts between application state and visualization renderers.
//
// Every visualization receives plain data through these props and reports interaction through
// callbacks. Today the renderers are SVG / Canvas 2D fallbacks; tomorrow a Three.js renderer can
// implement the same props without any change to pages, stores, database code or algorithms.

import type { CandleComponentId } from "@/lib/domain/constants";

export type CandleVessel = "classic" | "grand" | "tin";

/** 1. Homepage hero + craftsmanship sequence. */
export interface CandleHeroProps {
  /** 0 → 1 progress through the hero section (assembled, floating candle). */
  scrollProgress: number;
  presetKey: string;
  /** Optional reduced-motion flag; renderers must avoid continuous motion when true. */
  reducedMotion?: boolean;
}

export interface CraftSequenceProps {
  /** 0 → 1 progress through the craftsmanship section: assembled → exploded → reassembled. */
  scrollProgress: number;
  /** Component currently described by the copy beside the visualization. */
  activeComponent: CandleComponentId | null;
  presetKey: string;
  reducedMotion?: boolean;
}

/** 2. Product Details viewer. */
export interface ProductViewerState {
  /** Rotation around the vertical axis, in radians (0 = label facing the viewer). */
  rotation: number;
  /** 1 = default framing; renderers clamp to [1, 2.5]. */
  zoom: number;
  lit: boolean;
}

export interface ProductViewerProps {
  productName: string;
  presetKey: string;
  vessel: CandleVessel;
  imagePath: string | null;
  state: ProductViewerState;
  onStateChange: (state: ProductViewerState) => void;
}

/** 3. Scent Lab fragrance particles. */
export interface ScentComponentVisual {
  id: string;
  name: string;
  color: string; // hex
  pct: number; // 0–100; all components sum to 100
}

export type ScentAnimationState = "active" | "settling" | "paused";

export interface ScentVisualizationProps {
  components: ScentComponentVisual[];
  animationState: ScentAnimationState;
  /** Overall particle density multiplier (0.5 – 1.5). */
  intensity?: number;
  /** Where particles originate, as a fraction of the canvas (the candle flame). */
  origin?: { x: number; y: number };
  candleLabel?: string;
}

/** 4. Business cost breakdown exploded view. */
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
