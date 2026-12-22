"use client";

import { useRef } from "react";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { CandleHero } from "@/components/visualization";
import { useScrollProgress, usePrefersReducedMotion } from "@/components/visualization/use-scroll-progress";

export function HomeHero() {
  const ref = useRef<HTMLElement>(null);
  const progress = useScrollProgress(ref, "hero");
  const reduced = usePrefersReducedMotion();
  return (
    <section ref={ref} className="relative overflow-hidden">
      <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-5 pb-16 pt-10 md:px-8 lg:min-h-[calc(100dvh-4.5rem)] lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pb-20 lg:pt-6">
        <div className="relative z-10 max-w-[38rem] rise-in">
          <h1 className="display-xl text-plum">
            Hand-poured candles, <em className="font-normal italic text-amethyst">blended</em> around you.
          </h1>
          <p className="lede mt-6">
            Shop small-batch candles, or answer seven quick questions and let ScentDNA read your fragrance personality. Then blend a candle that is entirely your own in the Scent Lab.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <ButtonLink href="/shop" size="lg">
              Shop candles <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href="/scentdna" size="lg" variant="secondary">
              Discover your scent
            </ButtonLink>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[600px]">
          {/* Arched boutique window behind the candle; reserved stage for the 3D hero model */}
          <div className="absolute inset-x-[8%] bottom-[4%] top-[2%] rounded-t-[999px] bg-lilac" aria-hidden />
          <div className="absolute inset-x-[14%] bottom-[4%] top-[8%] rounded-t-[999px] border border-mauve/40" aria-hidden />
          <svg viewBox="0 0 40 40" className="absolute right-[10%] top-[16%] size-7 text-amber" aria-hidden>
            <path d="M20 0 C21.5 13 27 18.5 40 20 C27 21.5 21.5 27 20 40 C18.5 27 13 21.5 0 20 C13 18.5 18.5 13 20 0Z" fill="currentColor" />
          </svg>
          <div className="relative px-[10%] pt-[6%]" data-visualization="candle-hero">
            <CandleHero scrollProgress={progress} presetKey="lavender" reducedMotion={reduced} />
          </div>
          <dl className="pointer-events-none absolute inset-0 hidden text-xs sm:block" aria-label="Lavender Haze notes">
            <Note className="left-0 top-[24%]" label="Top" value="Bergamot" />
            <Note className="right-0 top-[48%] text-right" label="Heart" value="Lavender" />
            <Note className="left-[2%] top-[70%]" label="Base" value="Cedarwood" />
          </dl>
        </div>
      </div>
    </section>
  );
}

function Note({ className, label, value }: { className: string; label: string; value: string }) {
  return (
    <div className={`absolute ${className}`}>
      <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-amber-dark">{label}</dt>
      <dd className="font-display text-lg italic text-plum">{value}</dd>
    </div>
  );
}
