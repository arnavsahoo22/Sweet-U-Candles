// Small easing helpers shared by scroll timelines and 3D scenes.

/** 0 before `from`, 1 after `to`, linear in between. */
export function ramp(from: number, to: number, value: number): number {
  return Math.min(1, Math.max(0, (value - from) / (to - from)));
}

/** Like ramp, but easing in and out. */
export function smoothstep(from: number, to: number, value: number): number {
  const t = ramp(from, to, value);
  return t * t * (3 - 2 * t);
}
