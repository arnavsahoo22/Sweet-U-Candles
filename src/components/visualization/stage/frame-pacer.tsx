"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { useStageStore } from "./stage-store";
import { useQuality } from "./use-quality";

/** How long full-rate drawing continues after the last input, long enough for easing to settle. */
const SETTLE_MS = 1800;
/** Between inputs only flames and drifting move, and those look the same at half rate. */
const AMBIENT_INTERVAL_MS = 32;
/** The home page plays a 24 fps loop, which needs every screen refresh to keep an even beat. */
const LOOP_INTERVAL_MS = 0;
const INPUT_EVENTS = ["pointermove", "pointerdown", "wheel", "scroll", "keydown", "touchmove", "resize"] as const;

/** Decides when the stage draws: every frame while something is happening, gently otherwise, never when hidden. */
export function FramePacer({ onPixelRatio }: { onPixelRatio: (ratio: number) => void }) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const reduced = useReducedMotion();
  const reportFrame = useQuality(onPixelRatio);
  const paused = useStageStore((state) => state.paused || state.scene === null);
  const scene = useStageStore((state) => state.scene);
  const readyKind = useStageStore((state) => state.readyKind);

  const interval = scene?.kind === "home" ? LOOP_INTERVAL_MS : AMBIENT_INTERVAL_MS;

  // Starts over, at full rate, whenever the scene changes or has just become ready to show.
  useEffect(() => {
    if (paused) return;
    let request = 0;
    let lastDrawn = 0;
    let lastTick = performance.now();
    let activeUntil = performance.now() + SETTLE_MS;
    const wake = () => (activeUntil = performance.now() + SETTLE_MS);
    const tick = (now: number) => {
      // Without this the browser lets finished frames pile up unprocessed: graphics memory grows past a
      // gigabyte, and the next new scene freezes for a second or two while the backlog clears.
      gl.getContext().flush();
      const active = now < activeUntil;
      if (active) reportFrame(now - lastTick);
      lastTick = now;
      if (active || (!reduced && now - lastDrawn >= interval)) {
        lastDrawn = now;
        invalidate();
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    INPUT_EVENTS.forEach((name) => window.addEventListener(name, wake, { passive: true }));
    return () => {
      cancelAnimationFrame(request);
      INPUT_EVENTS.forEach((name) => window.removeEventListener(name, wake));
    };
  }, [gl, paused, reduced, invalidate, reportFrame, interval, scene, readyKind]);

  return null;
}
