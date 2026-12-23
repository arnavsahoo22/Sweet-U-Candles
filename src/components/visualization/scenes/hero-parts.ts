// Where the lid and the jar are inside the rendered takes, measured from the frames' own pixels
// (centre of the opaque area, in frame pixels; tilt in degrees, clockwise).
//
// The opening loop sways: every value follows mean + cos + sin over one turn of the loop. Knowing it
// exactly lets each part travel to its counterpart in the second take and meet it without a jump.

import type { HERO_SEQUENCE } from "../render-manifest";

export interface PartPose {
  x: number;
  y: number;
  tilt: number;
}

interface Sway {
  mean: number;
  cos: number;
  sin: number;
}

type SwayingPart = Record<keyof PartPose, Sway>;

/** A row of pixels that is empty in every frame of the loop, between the lid and the jar. */
export const HERO_SPLIT = 290;

const LID: SwayingPart = {
  x: { mean: 530.5, cos: 18.2, sin: -5.3 },
  y: { mean: 151.4, cos: 18.7, sin: -35.4 },
  tilt: { mean: 4.1, cos: 2.3, sin: -0.2 },
};
const JAR: SwayingPart = {
  x: { mean: 465.3, cos: 0, sin: 0 },
  y: { mean: 630.6, cos: -1, sin: -22.3 },
  tilt: { mean: -16.8, cos: 1, sin: 0.4 },
};

/** The same two parts in the frame of the second take where the lid is hovering. */
export const CRAFT_PARTS: Record<"lid" | "jar", PartPose> = {
  lid: { x: 489.4, y: 327.2, tilt: 1.1 },
  jar: { x: 479.9, y: 633.6, tilt: 1 },
};
/** How much smaller the candle was filmed in the second take. */
export const CRAFT_SIZE = 0.767;

function at({ mean, cos, sin }: Sway, angle: number): number {
  return mean + cos * Math.cos(angle) + sin * Math.sin(angle);
}

export function heroParts(sequence: typeof HERO_SEQUENCE, frame: number): Record<"lid" | "jar", PartPose> {
  const angle = (frame / sequence.count) * Math.PI * 2;
  const pose = (part: SwayingPart): PartPose => ({ x: at(part.x, angle), y: at(part.y, angle), tilt: at(part.tilt, angle) });
  return { lid: pose(LID), jar: pose(JAR) };
}
