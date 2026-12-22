"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Progress (0 → 1) of an element scrolling through the viewport.
 * mode "through": 0 when the element's top reaches the viewport top, 1 when its bottom does
 * (ideal for tall sections with a sticky child).
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, mode: "through" | "hero" = "through"): number {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const value = mode === "hero" ? -rect.top / Math.max(1, rect.height) : -rect.top / Math.max(1, rect.height - vh);
      setProgress(Math.min(1, Math.max(0, value)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref, mode]);
  return progress;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const listener = () => setReduced(query.matches);
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }, []);
  return reduced;
}
