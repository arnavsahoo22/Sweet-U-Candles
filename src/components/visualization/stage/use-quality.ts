import { useCallback, useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { useStageStore } from "./stage-store";

const MAX_PIXEL_RATIO = 1.5;
/** Upper limit on pixels drawn, whatever the window size: this is what keeps graphics memory small. */
const PIXEL_BUDGET = 2_200_000;
const MIN_PIXEL_RATIO = 0.7;
const STEP_DOWN = 0.82;

const SLOW_FRAME_MS = 22;
/** A longer gap counts as this much, so one pause for loading cannot pass for slow drawing but many can. */
const LONGEST_GAP_MS = 120;
/** A sample ends at whichever comes first, so very slow graphics are noticed after a few frames. */
const SAMPLE_FRAMES = 40;
const SAMPLE_MS = 1200;

export function startingPixelRatio(width: number, height: number, deviceRatio: number): number {
  return Math.min(deviceRatio, MAX_PIXEL_RATIO, Math.sqrt(PIXEL_BUDGET / (width * height)));
}

/**
 * Keeps the stage fluid on slow graphics. Feed it the time between frames; when the average is too
 * long it lowers the resolution, and finally the scene detail. It never raises them again.
 */
export function useQuality(setPixelRatio: (ratio: number) => void): (gapMs: number) => void {
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const reduction = useRef(1);
  const sample = useRef({ total: 0, frames: 0 });

  useEffect(() => setPixelRatio(startingPixelRatio(width, height, window.devicePixelRatio) * reduction.current), [setPixelRatio, width, height]);

  return useCallback(
    (gapMs) => {
      sample.current.total += Math.min(gapMs, LONGEST_GAP_MS);
      sample.current.frames += 1;
      if (sample.current.frames < SAMPLE_FRAMES && sample.current.total < SAMPLE_MS) return;
      const average = sample.current.total / sample.current.frames;
      sample.current = { total: 0, frames: 0 };
      if (average < SLOW_FRAME_MS) return;

      const lower = startingPixelRatio(width, height, window.devicePixelRatio) * reduction.current * STEP_DOWN;
      if (lower >= MIN_PIXEL_RATIO) {
        reduction.current *= STEP_DOWN;
        setPixelRatio(lower);
      } else useStageStore.setState({ lite: true });
    },
    [setPixelRatio, width, height],
  );
}
