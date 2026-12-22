"use client";

import { CandleIllustration } from "./candle-illustration";
import { ExplodedCandle } from "./exploded-candle";
import type { CandleHeroProps, CraftSequenceProps } from "./types";

/**
 * Homepage hero visualization (fallback renderer). The candle floats gently and turns a little
 * as the visitor scrolls. A future Three.js renderer receives the same scrollProgress.
 */
export function CandleHero({ scrollProgress, presetKey, reducedMotion }: CandleHeroProps) {
  const rotation = reducedMotion ? 0 : scrollProgress * 0.9;
  const lift = reducedMotion ? 0 : scrollProgress * -40;
  return (
    <div className="relative size-full" style={{ transform: `translate3d(0, ${lift}px, 0)` }}>
      <div className={reducedMotion ? "" : "[animation:float_7s_ease-in-out_infinite]"}>
        <CandleIllustration presetKey={presetKey} vessel="classic" name="Lavender Haze" rotation={rotation} className="mx-auto h-auto w-full max-w-[520px] drop-shadow-[0_30px_40px_rgba(63,38,57,0.18)]" title="Sweet U Candles Lavender Haze candle, lit" />
      </div>
    </div>
  );
}

/**
 * Craftsmanship sequence (fallback renderer): assembled → exploded → reassembled across the
 * section's scroll range. Mirrors the planned cinematic 3D sequence.
 */
export function CraftSequence({ scrollProgress, activeComponent, presetKey, reducedMotion }: CraftSequenceProps) {
  // 0–0.15 assembled, 0.15–0.35 opening, 0.35–0.8 open, 0.8–1 reassembling
  const t = scrollProgress;
  const explode = reducedMotion ? 1 : t < 0.15 ? 0 : t < 0.35 ? (t - 0.15) / 0.2 : t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
  return (
    <ExplodedCandle
      presetKey={presetKey}
      explode={explode}
      selectedId={explode > 0.5 ? activeComponent : null}
      className="h-auto w-full max-w-[560px]"
      labelFor={() => undefined}
    />
  );
}
