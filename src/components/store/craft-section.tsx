"use client";

import { useRef } from "react";
import { CraftSequence } from "@/components/visualization";
import { useScrollProgress, usePrefersReducedMotion } from "@/components/visualization/use-scroll-progress";
import type { CandleComponentId } from "@/lib/domain/constants";
import { cn } from "@/lib/cn";

const STEPS: { id: CandleComponentId; title: string; body: string }[] = [
  { id: "LID", title: "Lid", body: "Closes the jar between burns, keeping dust off the wax and the fragrance in." },
  { id: "WICK", title: "Wick", body: "Draws melted wax up to the flame. Its size decides how evenly the candle melts across." },
  { id: "FRAGRANCE", title: "Fragrance", body: "Fragrance oils are blended into the wax itself, so the scent is released as the pool melts." },
  { id: "WAX", title: "Wax", body: "The fuel. It carries the fragrance and sets the pace of the burn." },
  { id: "LABEL", title: "Label", body: "Names the blend and its notes, so you can find your favorite again." },
  { id: "CONTAINER", title: "Container", body: "Holds the pour, the heat and the glow from the first light to the last." },
];

/** Scroll-driven craftsmanship story: the candle opens into its parts and closes again. */
export function CraftSection() {
  const ref = useRef<HTMLElement>(null);
  const progress = useScrollProgress(ref, "through");
  const reduced = usePrefersReducedMotion();
  // Steps are spread across the "open" part of the scroll range (0.3 → 0.8).
  const stepIndex = Math.min(STEPS.length - 1, Math.max(0, Math.floor(((progress - 0.3) / 0.5) * STEPS.length)));
  const active = progress >= 0.28 && progress <= 0.85 ? STEPS[stepIndex].id : null;

  return (
    <section ref={ref} aria-labelledby="craft-heading" className="relative bg-ivory-deep lg:h-[260vh]">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-5 py-20 md:px-8 lg:sticky lg:top-[4.5rem] lg:h-[calc(100dvh-4.5rem)] lg:grid-cols-[1fr_1.1fr] lg:items-center lg:py-0">
        <div>
          <h2 id="craft-heading" className="display-lg max-w-[16ch] text-plum">Six parts make one quiet evening.</h2>
          <p className="lede mt-5">Scroll to open the candle. Every part shown here is a real line in our bill of materials, from the jar to the label.</p>
          <ol className="mt-10 grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
            {STEPS.map((step) => {
              const isActive = active === step.id || reduced;
              return (
                <li key={step.id} className={cn("rounded-md px-4 py-3 transition-[background-color,opacity] duration-300", isActive && !reduced ? "bg-surface shadow-[var(--shadow-soft)]" : "", !isActive && !reduced && active ? "opacity-55" : "")}>
                  <h3 className="flex items-baseline gap-3 text-[0.9375rem] font-semibold text-charcoal">
                    <span className={cn("size-1.5 shrink-0 translate-y-[-2px] rounded-full", isActive ? "bg-amber" : "bg-line-strong")} aria-hidden />
                    {step.title}
                  </h3>
                  <p className="ml-[1.125rem] mt-1 text-sm leading-relaxed text-ink-muted">{step.body}</p>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="flex justify-center" data-visualization="craft-sequence">
          <CraftSequence scrollProgress={progress} activeComponent={active} presetKey="lavender" reducedMotion={reduced} />
        </div>
      </div>
    </section>
  );
}
