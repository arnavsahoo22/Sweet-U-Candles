"use client";

import Link from "next/link";
import { CandleGlow } from "@/components/store/candle-glow";
import { CandleStill } from "@/components/visualization";
import { formatCents } from "@/lib/domain/money";
import { CANDLE_PARTS } from "@/lib/motion/home-journey";
import { HeroCopy, ScentDnaDoorway, type FeaturedCandle } from "./home-journey";

/** The home page without movement or 3D: the same words and links, in ordinary sections. */
export function FlatHome({ featured, signedIn }: { featured: FeaturedCandle[]; signedIn: boolean }) {
  return (
    <div className="mx-auto max-w-[1400px] px-5 md:px-10">
      <section className="grid items-center gap-8 py-12 lg:py-6 lg:min-h-[calc(100dvh-4.5rem)] lg:grid-cols-[1.1fr_1fr]">
        <div>
          <HeroCopy signedIn={signedIn} />
        </div>
        <CandleStill pose="lit" priority alt="Sweet U candle in a black ceramic jar, burning, with its oak lid lifted" className="mx-auto h-auto w-full max-w-[520px] lg:h-[calc(100dvh-7.5rem)] lg:max-h-[650px] lg:w-auto" />
      </section>
      <section aria-labelledby="parts-heading" className="grid items-center gap-10 py-20 lg:grid-cols-2">
        <CandleStill pose="exploded" className="mx-auto h-auto w-full max-w-[560px]" />
        <div>
          <h2 id="parts-heading" className="display-lg max-w-[11ch] text-ink">Six parts make one quiet evening.</h2>
          <dl className="mt-10 grid gap-6 sm:grid-cols-2">
            {CANDLE_PARTS.map((part) => (
              <div key={part.id}>
                <dt className="font-display text-3xl text-ink">{part.title}</dt>
                <dd className="mt-1 text-ink-muted">{part.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section aria-labelledby="season-heading" className="py-20">
        <h2 id="season-heading" className="display-lg text-ink">This season&apos;s pours</h2>
        <ul className="mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((candle) => (
            <li key={candle.id}>
              <Link href={`/shop/${candle.slug}`} className="group block rounded-3xl">
                <CandleGlow family={candle.family} />
                <span className="mt-3 flex items-baseline justify-between gap-4">
                  <span className="font-display text-3xl text-ink">{candle.name}</span>
                  <span className="tabular font-semibold">{formatCents(candle.priceCents)}</span>
                </span>
                <span className="mt-1 block text-ink-muted">{candle.tagline}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="unsure-heading" className="grid gap-10 pb-32 pt-12 lg:grid-cols-2">
        <h2 id="unsure-heading" className="display-lg max-w-[13ch] text-ink">Not sure what you like yet?</h2>
        <ScentDnaDoorway />
      </section>
    </div>
  );
}
