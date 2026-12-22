"use client";

import { CandleIllustration, ScentVisualization } from "@/components/visualization";
import type { ScentComponentVisual } from "@/components/visualization";

// Candle geometry inside the stage. The SVG is 240x300 with the flame at (120, 70), so with the
// candle 62% of the stage tall and 8% off the floor the flame sits at y = 0.92 - 0.62 * (230/300).
const CANDLE_HEIGHT = 0.62;
const CANDLE_BOTTOM = 0.08;
const FLAME_ORIGIN = { x: 0.5, y: 1 - CANDLE_BOTTOM - CANDLE_HEIGHT * (230 / 300) };

export function LabStage({ components, name }: { components: ScentComponentVisual[]; name: string }) {
  const lit = components.length > 0;
  return (
    <figure className="relative overflow-hidden rounded-2xl bg-lilac">
      <div className="relative aspect-[16/11] w-full sm:aspect-[16/9]">
        <div className="absolute inset-x-0 bottom-0 h-[30%] bg-linear-to-t from-mauve/25 to-transparent" aria-hidden />
        <div className="absolute inset-x-[12%] bottom-[7%] h-[3%] rounded-[50%] bg-plum/15 blur-md" aria-hidden />
        <ScentVisualization components={components} animationState={lit ? "active" : "paused"} origin={FLAME_ORIGIN} candleLabel={name} />
        <div className="absolute left-1/2 -translate-x-1/2" style={{ bottom: `${CANDLE_BOTTOM * 100}%`, height: `${CANDLE_HEIGHT * 100}%`, aspectRatio: "240 / 300" }}>
          <CandleIllustration presetKey="signature" name={name} lit={lit} className="size-full" title={`${name} candle`} />
        </div>
      </div>
      <figcaption className="flex bg-lilac sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-transparent pt-1 sm:pt-0 flex-wrap items-center gap-x-4 gap-y-1 px-5 pb-4 text-xs font-medium text-plum">
        {components.length === 0 ? (
          <span className="text-plum/70">Add an ingredient to light the candle.</span>
        ) : (
          components.map((c) => (
            <span key={c.id} className="flex items-center gap-1.5 rounded-full bg-ivory/70 px-2.5 py-1">
              <span className="size-2 rounded-full" style={{ background: c.color }} aria-hidden />
              {c.name} <span className="tabular text-plum/70">{c.pct}%</span>
            </span>
          ))
        )}
      </figcaption>
    </figure>
  );
}
