// The choreography of one pour, in seconds, as plain numbers so it can be tested without a canvas.

import { ramp, smoothstep } from "@/lib/motion/ease";

const LIFTED = 0.23;
const OVER_VESSEL = 0.88;
const TILTED = 1.08;
const STREAM_STARTS = 1.12;
/** The wax begins to take on the oil's colour when the stream reaches it. */
export const CONTACT = 1.34;
const STREAM_STOPS = 1.78;
const RETURNING = 2;
const UPRIGHT = 2.19;
export const POUR_SECONDS = 2.8;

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
