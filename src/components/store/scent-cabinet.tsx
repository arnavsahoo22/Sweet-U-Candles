"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, List, ShoppingBag } from "lucide-react";
import { useLenis } from "lenis/react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { addToCartAction } from "@/lib/actions/cart";
import { getPreset } from "@/lib/catalog/candle-presets";
import { DEFAULT_FILTERS, searchCatalog } from "@/lib/domain/catalog-search";
import { DIMENSION_LABELS, FAMILIES, familyToDimension } from "@/lib/domain/constants";
import type { ScentProfile } from "@/lib/domain/fragrance";
import { formatCents } from "@/lib/domain/money";
import { FAMILY_PHRASES } from "@/lib/domain/scentdna";
import type { StorefrontProduct } from "@/lib/server/catalog";
import { Button, ButtonLink } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { StagePoster, useStageLeavesWith, useStageScene, type StageScene } from "@/components/visualization";
import { cn } from "@/lib/cn";

/** Scroll distance from one candle to the next: about one or two notches of a mouse wheel. */
const CANDLE_SCROLL_VH = 24;
/** Shortest time between two candles, so a hard scroll still turns through each one instead of skipping. */
const CANDLE_STEP_MS = 170;
const SWIPE_DISTANCE = 40;

/**
 * The scent cabinet: a pinned 3D tower with one floor per fragrance family. Scrolling turns the table
 * through a floor's candles, then rides on to the next floor. Swipes, arrows and keys move the same way.
 */
export function ScentCabinet({ products, profile }: { products: StorefrontProduct[]; profile: ScentProfile | null }) {
  const sectionRef = useRef<HTMLElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const lenis = useLenis();
  /** The stop the page is scrolled to, and the one on show, which follows it one candle at a time. */
  const [scrolledStop, setScrolledStop] = useState(0);
  const [stopIndex, setStopIndex] = useState(0);
  const lastStep = useRef(0);

  const shelves = useMemo(
    () => FAMILIES.map((family) => searchCatalog(products, { ...DEFAULT_FILTERS, families: [family], sort: profile ? "match" : "relevance" }, profile).map((result) => result.product as StorefrontProduct)),
    [products, profile],
  );
  const floors = useMemo(
    () => FAMILIES.map((family, index) => ({ family, candles: shelves[index].map((product) => ({ id: product.id, productName: product.name, waxTint: getPreset(product.imagePreset).wax })) })),
    [shelves],
  );

  /** Every place the scroll rests, in order: each candle on each floor, or the floor itself if it is empty. */
  const stops = useMemo(() => shelves.flatMap((candles, floor) => Array.from({ length: Math.max(1, candles.length) }, (_, candle) => ({ floor, candle }))), [shelves]);

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (progress) => setScrolledStop(Math.round(progress * (stops.length - 1))));
  useEffect(() => {
    if (stopIndex === scrolledStop) return;
    const wait = Math.max(0, lastStep.current + CANDLE_STEP_MS - performance.now());
    const timer = setTimeout(() => {
      lastStep.current = performance.now();
      setStopIndex((current) => current + Math.sign(scrolledStop - current));
    }, wait);
    return () => clearTimeout(timer);
  }, [stopIndex, scrolledStop]);

  const goToStop = useCallback(
    (index: number) => {
      const section = sectionRef.current;
      if (!section || index < 0 || index >= stops.length) return;
      const top = section.getBoundingClientRect().top + window.scrollY;
      const travel = section.offsetHeight - window.innerHeight;
      const target = top + (travel * index) / (stops.length - 1);
      // The view is pinned, so the page can jump there while the cabinet itself glides.
      setScrolledStop(index);
      setStopIndex(index);
      if (lenis) lenis.scrollTo(target, { immediate: true });
      else window.scrollTo({ top: target, behavior: "instant" });
    },
    [lenis, stops],
  );
  const goToFloor = (index: number) => goToStop(stops.findIndex((stop) => stop.floor === index));

  const { floor: floorIndex, candle: candleIndex } = stops[Math.min(stopIndex, stops.length - 1)];
  const family = FAMILIES[floorIndex];
  const shelf = shelves[floorIndex];
  const product = shelf.at(candleIndex);
  // Floors already passed wait at their last candle and floors ahead at their first, so each is entered where it was left.
  const candleIndexes = useMemo(
    () => shelves.map((candles, floor) => (floor === floorIndex ? candleIndex : floor < floorIndex ? Math.max(0, candles.length - 1) : 0)),
    [shelves, floorIndex, candleIndex],
  );
  const showCandle = useCallback((index: number) => goToStop(stopIndex - candleIndex + index), [goToStop, stopIndex, candleIndex]);

  useStageLeavesWith(sectionRef);
  useStageScene(
    useMemo((): StageScene => ({ kind: "cabinet", floors, floorIndex, candleIndexes, onSelectCandle: showCandle }), [floors, floorIndex, candleIndexes, showCandle]),
  );

  const onKeyDown = (event: React.KeyboardEvent) => {
    const moves: Record<string, () => void> = {
      ArrowLeft: () => showCandle(candleIndex - 1),
      ArrowRight: () => showCandle(candleIndex + 1),
      ArrowUp: () => goToFloor(floorIndex - 1),
      ArrowDown: () => goToFloor(floorIndex + 1),
    };
    const move = moves[event.key];
    // At the first and last floor, let the arrow keys scroll on out of the cabinet.
    const leaving = (event.key === "ArrowUp" && floorIndex === 0) || (event.key === "ArrowDown" && floorIndex === FAMILIES.length - 1);
    if (!move || leaving) return;
    event.preventDefault();
    move();
  };
  const onPointerUp = (event: React.PointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const distance = event.clientX - start.x;
    if (Math.abs(distance) < SWIPE_DISTANCE || Math.abs(distance) < Math.abs(event.clientY - start.y)) return;
    showCandle(candleIndex + (distance < 0 ? 1 : -1));
  };

  const familyLabel = DIMENSION_LABELS[familyToDimension(family)];
  return (
    <section ref={sectionRef} aria-label="Scent cabinet" className="relative -mt-[4.5rem]" style={{ height: `calc(100dvh + ${(stops.length - 1) * CANDLE_SCROLL_VH}vh)` }}>
      <div className="sticky top-0 h-dvh overflow-hidden" onKeyDown={onKeyDown}>
        <div
          className="absolute inset-0 touch-pan-y"
          onPointerDown={(event) => (swipeStart.current = { x: event.clientX, y: event.clientY })}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipeStart.current = null)}
        >
          <StagePoster className="absolute inset-0">
            {/* The front candle stands at the same share of the picture as of the window. */}
            <Image src="/images/cabinet/tall.webp" alt="" width={450} height={900} className="absolute left-1/2 h-full w-auto max-w-none -translate-x-1/2 landscape:hidden" />
            <Image src="/images/cabinet/wide.webp" alt="" width={1600} height={900} className="absolute left-[65%] h-full w-auto max-w-none -translate-x-[65%] portrait:hidden" />
          </StagePoster>
        </div>

        {/* Light at the foot of the room, so the words stay readable and the room melts into the page. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] bg-linear-to-t from-[#fdeaf1] from-60% to-transparent lg:h-[14%] lg:from-0%" aria-hidden />
        <div className="pointer-events-none relative mx-auto flex h-full max-w-[1400px] flex-col justify-between px-5 pb-6 pt-20 md:px-10 lg:justify-center lg:pb-0 lg:pt-16 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
          <div key={family} className="fade-in lg:max-w-[25rem]">
            <h2 className="display-xl text-ink">{familyLabel}</h2>
            <p className="mt-5 max-w-[22ch] text-lg text-ink-muted max-lg:hidden">{capitalize(FAMILY_PHRASES[familyToDimension(family)])}.</p>
          </div>

          <div className="lg:mt-10 lg:max-w-[19rem]">
            {product ? (
              <CabinetCandle key={product.id} product={product} position={candleIndex + 1} total={shelf.length} onPrevious={() => showCandle(candleIndex - 1)} onNext={() => showCandle(candleIndex + 1)} />
            ) : (
              <div className="fade-in">
                <p className="text-ink-muted">This floor is between pours. Blend a {familyLabel.toLowerCase()} candle of your own instead.</p>
                <ButtonLink href="/scent-lab" className="mt-4">Open the Scent Lab</ButtonLink>
              </div>
            )}
          </div>
        </div>

        <nav aria-label="Cabinet floors" className="absolute left-5 top-[8.75rem] lg:bottom-4 lg:left-[65%] lg:top-auto lg:-translate-x-1/2">
          <ul className="flex">
            {FAMILIES.map((item, index) => (
              <li key={item}>
                <button
                  type="button"
                  onClick={() => goToFloor(index)}
                  aria-current={index === floorIndex ? "true" : undefined}
                  className={cn("flex min-h-11 flex-col justify-center gap-2 px-1 text-sm transition-colors lg:px-4", index === floorIndex ? "font-semibold text-ink" : "text-ink-muted hover:text-ink")}
                >
                  <span className="max-lg:sr-only">{DIMENSION_LABELS[familyToDimension(item)]}</span>
                  <span className={cn("h-0.5 rounded-full bg-current transition-[width] duration-500 ease-[var(--ease-out-expo)]", index === floorIndex ? "w-8 lg:w-full" : "w-4 opacity-50")} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <ButtonLink href="#all-candles" variant="secondary" size="sm" className="absolute right-4 top-20 !bg-surface/95 md:right-8">
          <List className="size-4" aria-hidden /> Search the list
        </ButtonLink>
      </div>
    </section>
  );
}

function CabinetCandle({ product, position, total, onPrevious, onNext }: { product: StorefrontProduct; position: number; total: number; onPrevious: () => void; onNext: () => void }) {
  const [pending, startTransition] = useTransition();
  const [variant] = product.variants;
  const inStock = variant.available > 0;
  const add = () =>
    startTransition(async () => {
      const result = await addToCartAction(variant.id, 1);
      if (result.ok) toast.success(result.message ?? "Added to cart.");
      else toast.error(result.error);
    });
  return (
    <div>
      <div className="fade-in" aria-live="polite">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="display-md text-ink">{product.name}</h3>
          <p className="tabular text-lg font-semibold">{formatCents(variant.priceCents)}</p>
        </div>
        <p className="mt-1.5 text-ink-muted">{product.tagline}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 lg:mt-6">
        <Button onClick={add} loading={pending} disabled={!inStock}>
          {!pending && <ShoppingBag className="size-4" aria-hidden />} {inStock ? "Add to cart" : "Sold out"}
        </Button>
        <Link href={`/shop/${product.slug}`} className="px-3 py-2 text-sm font-semibold text-rose-deep underline-offset-4 hover:underline">
          Details<span className="sr-only"> about {product.name}</span>
        </Link>
        {total > 1 && (
          <div className="flex items-center gap-1 max-lg:ml-auto lg:mt-2 lg:w-full">
            <TurnButton label="Previous candle" onClick={onPrevious}><ArrowLeft className="size-4" aria-hidden /></TurnButton>
            <span className="tabular w-10 text-center text-sm text-ink-muted" aria-label={`Candle ${position} of ${total}`}>{position}/{total}</span>
            <TurnButton label="Next candle" onClick={onNext}><ArrowRight className="size-4" aria-hidden /></TurnButton>
          </div>
        )}
      </div>
    </div>
  );
}

function TurnButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="grid size-11 place-items-center rounded-full border border-ink/20 bg-surface/50 text-ink transition-colors hover:border-ink hover:bg-ink hover:text-shell">
      {children}
    </button>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
