"use client";

import "lenis/dist/lenis.css";
import { ReactLenis } from "lenis/react";
import { useReducedMotion } from "motion/react";

/** Weighted wheel scrolling for the storefront. Touch scrolling stays native, and it is off for reduced motion. */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <>
      {!reduced && <ReactLenis root options={{ lerp: 0.11, anchors: { offset: -96 } }} />}
      {children}
    </>
  );
}
