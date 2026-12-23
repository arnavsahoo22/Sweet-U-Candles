"use client";

import { motion, useScroll, useTransform } from "motion/react";

/**
 * The seamless pink studio behind every storefront page. Two very soft lights drift as the page
 * scrolls, so sections share one continuous gradient instead of each having its own background.
 */
export function StudioBackdrop() {
  const { scrollYProgress } = useScroll();
  const keyY = useTransform(scrollYProgress, [0, 1], ["-12%", "38%"]);
  const keyX = useTransform(scrollYProgress, [0, 0.5, 1], ["8%", "-16%", "12%"]);
  const fillY = useTransform(scrollYProgress, [0, 1], ["26%", "-24%"]);
  return (
    <div className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-linear-to-b from-[#fbe7ee] to-shell" aria-hidden>
      <motion.div style={{ x: keyX, y: keyY }} className="absolute -right-[20%] top-0 aspect-square w-[90vmax] bg-[radial-gradient(closest-side,#ffffff,transparent)]" />
      <motion.div style={{ y: fillY }} className="absolute -left-[30%] bottom-0 aspect-square w-[85vmax] bg-[radial-gradient(closest-side,rgb(240_170_196/0.5),transparent)]" />
    </div>
  );
}
