// The choreography of one pour, in seconds, as plain numbers so it can be tested without a canvas.

import { ramp, smoothstep } from "@/lib/motion/ease";

const LIFTED = 0.15;
const OVER_VESSEL = 0.75;
const TILTED = 0.95;
const STREAM_STARTS = 1;
/** The stream touches the wax. Colour, sparks and foam all wait for this. */
export const CONTACT = 1.18;
const STREAM_STOPS = 1.6;
/** The stream has drained and the bottle heads home, so the next one may set off. */
export const RETURNING = 1.78;
const UPRIGHT = 2;
export const POUR_SECONDS = 2.5;

export interface PourPose {
  /** 0 on the shelf, 1 just clear of it. */
  lift: number;
  /** 0 above the shelf, 1 above the vessel. */
  travel: number;
  /** 0 upright, 1 fully tipped. */
  tilt: number;
  /** The stretch of the falling stream that is wet: from `tail` down to `head`, 0 at the lip and 1 at the wax. */
  head: number;
  tail: number;
}

export function pourPoseAt(seconds: number): PourPose {
  return {
    lift: smoothstep(0, LIFTED, seconds) - smoothstep(POUR_SECONDS - LIFTED, POUR_SECONDS, seconds),
    travel: smoothstep(LIFTED * 0.6, OVER_VESSEL, seconds) - smoothstep(RETURNING, POUR_SECONDS - LIFTED * 0.6, seconds),
    tilt: smoothstep(OVER_VESSEL * 0.8, TILTED, seconds) - smoothstep(STREAM_STOPS, UPRIGHT, seconds),
    head: ramp(STREAM_STARTS, CONTACT, seconds) ** 1.6,
    tail: ramp(STREAM_STOPS, RETURNING, seconds) ** 1.6,
  };
}

/** Clicking ahead never blocks: the more bottles are waiting, the quicker each one pours. */
export function pourSpeed(waiting: number): number {
  return 1 + waiting * 0.9;
}
