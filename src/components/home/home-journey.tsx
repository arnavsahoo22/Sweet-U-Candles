"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import type { ProductCardData } from "@/components/store/product-card";
import { ButtonLink } from "@/components/ui/button";
import { useStageLeavesWith, useStageScene, useStageStore } from "@/components/visualization";
import { HERO_SEQUENCE, frameUrl } from "@/components/visualization/render-manifest";
import { getPreset } from "@/lib/catalog/candle-presets";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/domain/money";
import { ramp } from "@/lib/motion/ease";
import { CANDLE_PARTS, JOURNEY, activePartAt, shelfPositionAt } from "@/lib/motion/home-journey";
import { usePrefersReducedMotion } from "@/lib/motion/use-media-query";
import { FlatHome } from "./flat-home";
import { LabInvitation } from "./lab-invitation";

export interface FeaturedCandle extends ProductCardData {
  imagePreset: string;
}

interface HomeProps {
  featured: FeaturedCandle[];
  maxIngredients: number;
  signedIn: boolean;
  liveLead: boolean;
}

/**
 * The home page is one 3D scene and one long scroll through it. Everything written here floats over
 * the shared stage; with reduced motion, or without 3D, the same content is laid out flat.
 */
export function HomeJourney(props: HomeProps) {
  const reduced = usePrefersReducedMotion();
  const unavailable = useStageStore((state) => state.unavailable);
  const journey = { featured: props.featured, signedIn: props.signedIn };
  return (
    <>
      {reduced || unavailable ? <FlatHome {...journey} /> : <ScrollJourney {...journey} liveLead={props.liveLead} />}
      <LabInvitation maxIngredients={props.maxIngredients} />
    </>
  );
}

function ScrollJourney({ featured, signedIn, liveLead }: Pick<HomeProps, "featured" | "signedIn" | "liveLead">) {
  const ref = useRef<HTMLDivElement>(null);
  const started = useStageStore((state) => state.arrivedKind === "home");
  const { scrollYProgress: progress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  useStageLeavesWith(ref);
  useStageScene(useMemo(() => ({
    kind: "home",
    progress,
    liveLead,
    candles: featured.map((candle) => ({ id: candle.id, productName: candle.name, waxTint: getPreset(candle.imagePreset).wax })),
  }), [progress, featured, liveLead]));

  return (
    <div ref={ref} className="relative -mt-[4.5rem] h-[765vh]">
      <div className="sticky top-0 h-dvh overflow-hidden">
        {/* The loop's first frame, exactly where the stage will draw it, so the candle is there from the start. */}
        {!started && !liveLead && (
          <div className="pointer-events-none absolute left-[52%] top-[71%] h-[60dvh] -translate-x-1/2 -translate-y-1/2 landscape:left-[71%] landscape:top-[calc(50%+2.25rem)] landscape:h-[min(90dvh,98dvh-4.5rem)]" aria-hidden>
            <Image src={frameUrl(HERO_SEQUENCE, 0)} alt="" width={HERO_SEQUENCE.width} height={HERO_SEQUENCE.height} priority unoptimized className="h-full w-auto max-w-none" />
          </div>
        )}
        <div className="relative mx-auto h-full max-w-[1400px] px-5 md:px-10">
          <Beat progress={progress} from={-1} to={JOURNEY.heroEnd} rise={18} className="top-[12dvh] lg:top-[calc(50%+2.25rem)] lg:max-w-[46vw] lg:-translate-y-1/2">
            <HeroCopy signedIn={signedIn} />
          </Beat>
          <Beat progress={progress} from={JOURNEY.heroEnd} to={JOURNEY.explodeEnd - 0.01} className="bottom-[12dvh] lg:bottom-auto lg:top-[36%]">
            <h2 className="display-lg max-w-[11ch] text-ink">Six parts make one quiet evening.</h2>
          </Beat>
          <Beat progress={progress} from={JOURNEY.explodeEnd - 0.01} to={JOURNEY.closeEnd - 0.015} className="bottom-[7dvh] lg:bottom-auto lg:top-[calc(50%+2.25rem)] lg:w-[24rem] lg:-translate-y-1/2">
            <PartList progress={progress} />
          </Beat>
          <Beat progress={progress} from={JOURNEY.closeEnd - 0.015} to={JOURNEY.finaleStart} className="bottom-[8dvh] lg:bottom-auto lg:top-1/2 lg:w-[26rem] lg:-translate-y-1/2">
            <Shelf progress={progress} featured={featured} />
          </Beat>
          <Beat progress={progress} from={JOURNEY.finaleStart} to={2} className="top-[13dvh]">
            <Finale />
          </Beat>
        </div>
      </div>
    </div>
  );
}

/** Scroll distance over which a beat's text arrives or leaves. */
const BEAT_FADE = 0.025;

/** Text that belongs to one stretch of the journey. Outside it, the text is hidden from everyone, including the keyboard. */
function Beat({ progress, from, to, rise = 6, className, children }: { progress: MotionValue<number>; from: number; to: number; rise?: number; className?: string; children: React.ReactNode }) {
  const entered = (at: number) => ramp(from, from + BEAT_FADE, at);
  const left = (at: number) => ramp(to - BEAT_FADE, to, at);
  const opacity = useTransform(progress, (at) => entered(at) - left(at));
  const y = useTransform(progress, (at) => `${(1 - entered(at) - left(at)) * rise}vh`);
  const visibility = useTransform(opacity, (value) => (value > 0.01 ? "visible" : "hidden"));
  return (
    <div className={cn("pointer-events-none absolute inset-x-5 md:inset-x-10 [&_a]:pointer-events-auto", className)}>
      <motion.div style={{ opacity, y, visibility }}>{children}</motion.div>
    </div>
  );
}

export function HeroCopy({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <h1 className="display-xl text-ink">
        Poured by hand.
        <br />
        Felt by heart.
      </h1>
      <p className="lede mt-5 max-w-[30rem] lg:mt-8">Small-batch candles for slow evenings. Choose one from the scent cabinet, or blend your own.</p>
      <div className="mt-6 flex flex-wrap gap-3 lg:mt-9">
        {signedIn ? (
          <>
            <ButtonLink href="/shop" size="lg">
              Shop candles <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href="/scentdna" size="lg" variant="secondary">Find your scent</ButtonLink>
          </>
        ) : (
          <>
            <ButtonLink href="/login" size="lg">
              Sign in <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href="/register" size="lg" variant="secondary">Create an account</ButtonLink>
          </>
        )}
      </div>
    </>
  );
}

/** The six parts as a running list; the one being described opens to show its line of copy. */
function PartList({ progress }: { progress: MotionValue<number> }) {
  const [active, setActive] = useState(0);
  useMotionValueEvent(progress, "change", (value) => setActive(activePartAt(value)));
  return (
    <ol aria-label="The six parts of a candle">
      {CANDLE_PARTS.map((part, index) => (
        <li key={part.id} className={cn(index !== active && "max-lg:sr-only")}>
          <h3 className={cn("display-md origin-left py-1 lg:text-[length:min(3.25rem,5.4dvh)] transition-[color,transform] duration-500 ease-[var(--ease-out-expo)]", index === active ? "text-ink lg:scale-125" : "text-rose/75")}>{part.title}</h3>
          <div className={cn("grid transition-[grid-template-rows,opacity] duration-500 ease-[var(--ease-out-expo)]", index === active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
            <p className="lede overflow-hidden pb-1 lg:pt-3">{part.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Name and price of whichever candle has come to the front. */
function Shelf({ progress, featured }: { progress: MotionValue<number>; featured: FeaturedCandle[] }) {
  const [active, setActive] = useState(0);
  useMotionValueEvent(progress, "change", (value) => setActive(Math.round(shelfPositionAt(value, featured.length))));
  const candle = featured[active];
  if (!candle) {
    return <ButtonLink href="/shop" size="lg">Open the scent cabinet</ButtonLink>;
  }
  return (
    <>
      <div key={candle.id} className="fade-in">
        <h2 className="display-lg text-ink">{candle.name}</h2>
        <p className="lede mt-3 max-w-[30ch] lg:mt-5">{candle.tagline}</p>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 lg:mt-8">
        <ButtonLink href={`/shop/${candle.slug}`} size="lg">
          <span className="tabular">{formatCents(candle.priceCents)}</span> · See this candle
        </ButtonLink>
        <Link href="/shop" className="py-2 font-semibold text-rose-deep underline-offset-4 hover:underline">
          Open the scent cabinet
        </Link>
      </div>
    </>
  );
}

function Finale() {
  return (
    <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1.3fr_1fr]">
      <h2 className="display-lg max-w-[13ch] text-ink">Not sure what you like yet?</h2>
      <ScentDnaDoorway />
    </div>
  );
}

export function ScentDnaDoorway() {
  return (
    <Link href="/scentdna" className="group block lg:pt-2">
      <span className="display-md flex items-center gap-3 text-ink">
        ScentDNA
        <ArrowUpRight className="size-7 stroke-[1.25] text-rose transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1 group-hover:translate-x-1" aria-hidden />
      </span>
      <span className="mt-1 block max-w-[44ch] text-ink-muted">Seven short questions become your fragrance profile, and every candle is ranked against it.</span>
    </Link>
  );
}
