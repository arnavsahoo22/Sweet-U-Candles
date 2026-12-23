import { useCallback } from "react";
import { MathUtils } from "three";
import { useReducedMotion } from "motion/react";

type Damp = (current: number, target: number, easing: number, delta: number) => number;

/** The first frame after a pause reports a long delta; capping it stops things leaping. */
const MAX_DELTA = 0.05;

/** Frame-rate independent easing for useFrame. With reduced motion, values jump straight to their target. */
export function useDamp(): Damp {
  const reduced = useReducedMotion();
  return useCallback((current, target, easing, delta) => (reduced ? target : MathUtils.damp(current, target, easing, Math.min(delta, MAX_DELTA))), [reduced]);
}
