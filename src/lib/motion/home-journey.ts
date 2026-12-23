// The scroll script for the home page, as fractions of its total scroll distance. The scene and
// the text laid over it both read their timing from here, so they cannot drift apart.

import type { CandleComponentId } from "@/lib/domain/constants";
import { ramp, smoothstep } from "./ease";

export const JOURNEY = {
  /** The opening headline is fully gone by here. */
  heroEnd: 0.06,
  explodeStart: 0.105,
  explodeEnd: 0.205,
  closeStart: 0.436,
  closeEnd: 0.526,
  /** The season's candles pass one by one between these two points. */
  shelfStart: 0.58,
  shelfEnd: 0.835,
  /** Every candle gathers, lit, behind the closing words. */
  finaleStart: 0.857,
  finaleEnd: 0.94,
} as const;

export interface CandlePart {
  id: CandleComponentId;
  title: string;
  body: string;
}

export const CANDLE_PARTS: CandlePart[] = [
  { id: "LID", title: "The lid", body: "Closes the jar between burns, keeping dust off the wax and the fragrance in." },
  { id: "WICK", title: "The wicks", body: "Draw melted wax up to the flame. Their size decides how evenly the candle melts across." },
  { id: "FRAGRANCE", title: "The fragrance", body: "Oils are blended into the wax itself, so the scent is released as the pool melts." },
  { id: "WAX", title: "The wax", body: "The fuel. It carries the fragrance and sets the pace of the burn." },
  { id: "LABEL", title: "The label", body: "Names the blend, so you can find your favorite again." },
  { id: "CONTAINER", title: "The jar", body: "Holds the pour, the heat and the glow from the first light to the last." },
];

/** Index of the part being described while the candle is apart. */
export function activePartAt(progress: number): number {
  const position = ramp(JOURNEY.explodeEnd, JOURNEY.closeStart, progress);
  return Math.min(CANDLE_PARTS.length - 1, Math.floor(position * CANDLE_PARTS.length));
}

/** 0 while the opening take loops, 1 once the second take has replaced it. */
export function handoverAt(progress: number): number {
  return smoothstep(0.028, JOURNEY.explodeStart, progress);
}

// Beats inside the rendered take of the candle coming apart, as frame indexes. It is entered with the
// lid already hovering, which is how the opening take leaves off.
const TAKE = { lidOff: 34, apart: 88, stillApart: 150, closed: 238 };

/** Position in that take, in frames. Fractions fall between two frames, which the player blends. */
export function craftFrameAt(progress: number): number {
  const { explodeStart, explodeEnd, closeStart, closeEnd } = JOURNEY;
  const opening = ramp(explodeStart, explodeEnd, progress) * (TAKE.apart - TAKE.lidOff);
  const hanging = ramp(explodeEnd, closeStart, progress) * (TAKE.stillApart - TAKE.apart);
  const closing = ramp(closeStart, closeEnd, progress) * (TAKE.closed - TAKE.stillApart);
  return TAKE.lidOff + opening + hanging + closing;
}

/** 0 → 1 as the live 3D candle takes the place of the closed, rendered one. */
export function liveAt(progress: number): number {
  return ramp(JOURNEY.closeEnd, JOURNEY.closeEnd + 0.012, progress);
}

/** 0 while the first candle is alone, 1 once the others have joined it. */
export function gatherAt(progress: number): number {
  return smoothstep(JOURNEY.closeEnd + 0.012, JOURNEY.shelfStart, progress);
}

/** Which candle is in front, as a fractional index that rests on each one before moving on. */
export function shelfPositionAt(progress: number, count: number): number {
  const position = ramp(JOURNEY.shelfStart, JOURNEY.shelfEnd, progress) * (count - 1);
  const resting = Math.floor(position);
  return resting + smoothstep(0.25, 0.75, position - resting);
}

/** 0 → 1 as the candles line up behind the closing words. */
export function finaleAt(progress: number): number {
  return smoothstep(JOURNEY.finaleStart, JOURNEY.finaleEnd, progress);
}
