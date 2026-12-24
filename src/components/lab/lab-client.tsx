"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { RotateCcw, Sparkles, Wand2 } from "lucide-react";
import { saveCustomBlendAction } from "@/lib/actions/cart";
import { cn } from "@/lib/cn";
import { validateBlend, type IngredientRule } from "@/lib/domain/balancing";
import { blendColor } from "@/lib/domain/blend-color";
import type { FulfillmentMethod, ScentDimension } from "@/lib/domain/constants";
import { describeBlend } from "@/lib/domain/description";
import { blendProfile, compatibility, type ScentProfile } from "@/lib/domain/fragrance";
import { computeOrderTotals, customCandlePrice, type PricedLine, type PricingSettings, type PromotionRule } from "@/lib/domain/pricing";
import { SHELF_WINDOW, useMediaQuery } from "@/lib/motion/use-media-query";
import type { LabIngredient } from "@/lib/server/catalog";
import { useHydrated, useScentStore } from "@/lib/stores/scent-store";
import { Button, ButtonLink } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { StagePoster, useStageLeavesWith, useStageScene, useStageStore, type StageScene } from "@/components/visualization";
import { BlendRow } from "./blend-row";
import { BottleShelf } from "./bottle-shelf";
import { MAX_QUANTITY, OrderPanel, type BudgetEffect } from "./order-panel";
import { useBlend } from "./use-blend";

export interface LabEditTarget {
  cartItemId: string;
  name: string;
  quantity: number;
  components: { ingredientId: string; pct: number }[];
}

interface LabCart {
  lines: PricedLine[];
  promotion: PromotionRule | null;
  fulfillment: FulfillmentMethod;
  pricing: PricingSettings;
  budgetCents: number | null;
}

interface Props {
  ingredients: LabIngredient[];
  savedProfile: ScentProfile | null;
  maxIngredients: number;
  basePriceCents: number;
  edit: LabEditTarget | null;
  startFromDna: boolean;
  cart: LabCart;
}

/** The Scent Lab: one 3D station filling the page, with the blend and its order written beside it. */
export function LabClient({ ingredients, savedProfile, maxIngredients, basePriceCents, edit, startFromDna, cart }: Props) {
  const router = useRouter();
  const sectionRef = useRef<HTMLElement>(null);
  const hydrated = useHydrated();
  const localProfile = useScentStore((state) => state.profile);
  const dnaProfile = savedProfile ?? (hydrated ? localProfile : null);

  const [name, setName] = useState(edit?.name ?? "");
  const [quantity, setQuantity] = useState(edit?.quantity ?? 1);
  const [pending, start] = useTransition();
  const suggestName = useCallback((suggestion: string) => setName((current) => current || suggestion), []);
  const blend = useBlend({ ingredients, maxIngredients, initial: edit?.components ?? [], onSuggestName: suggestName });
  const { items, components, generate } = blend;

  const generatedOnce = useRef(false);
  useEffect(() => {
    if (generatedOnce.current || edit || !startFromDna || !dnaProfile) return;
    generatedOnce.current = true;
    generate(dnaProfile);
  }, [dnaProfile, startFromDna, edit, generate]);

  // ---- What the blend smells like and costs
  const isEmpty = components.length === 0;
  const profile = isEmpty ? null : blendProfile(components.map(({ item, ingredient }) => ({ profile: ingredient.profile, weight: item.pct })));
  const strongestFirst = [...components].sort((a, b) => b.item.pct - a.item.pct);
  const description =
    profile &&
    describeBlend(
      strongestFirst.map(({ item, ingredient }) => ({ name: ingredient.name, descriptor: ingredient.descriptor, pct: item.pct, dominantDimension: ingredient.dominant as ScentDimension })),
      profile,
    );
  const match = profile && dnaProfile ? compatibility(dnaProfile, profile) : null;
  const price = customCandlePrice(basePriceCents, components.map(({ item, ingredient }) => ({ pct: item.pct, premiumCents: ingredient.premiumCents })));

  // ---- Whether it can be bought
  const maxQuantity = Math.min(MAX_QUANTITY, ...components.filter(({ item }) => item.pct > 0).map(({ item, ingredient }) => Math.floor(ingredient.stockPctUnits / item.pct)));
  const rules = new Map<string, IngredientRule>(
    components.map(({ item, ingredient }) => [
      ingredient.id,
      { id: ingredient.id, name: ingredient.name, active: true, inStock: ingredient.stockPctUnits >= item.pct * quantity, minPct: ingredient.minPct, maxPct: ingredient.maxPct },
    ]),
  );
  const validation = validateBlend(items.map(({ ingredientId, pct }) => ({ ingredientId, pct })), rules, maxIngredients);
  const problems = [
    ...(quantity > maxQuantity ? [`Only ${maxQuantity} can be made with current stock.`] : []),
    ...validation.errors,
    ...(name.trim() ? [] : ["Give your blend a name."]),
  ];
  const budget = useMemo((): BudgetEffect | null => {
    if (!cart.budgetCents) return null;
    const base = { lines: cart.lines, promotion: cart.promotion, fulfillment: cart.fulfillment, settings: cart.pricing, now: new Date() };
    const before = computeOrderTotals(base).totalCents;
    const after = computeOrderTotals({ ...base, lines: [...cart.lines, { productId: null, unitPriceCents: price.totalCents, quantity }] }).totalCents;
    return { costCents: after - before, remainingCents: cart.budgetCents - after };
  }, [cart, price.totalCents, quantity]);

  const reset = () => {
    blend.clear();
    setName("");
    setQuantity(1);
  };
  const submit = () =>
    start(async () => {
      const result = await saveCustomBlendAction({ name: name.trim(), components: items.map(({ ingredientId, pct }) => ({ ingredientId, pct })), quantity, cartItemId: edit?.cartItemId ?? null });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message ?? "Added to cart.");
      if (edit) router.push("/cart");
      else router.refresh();
    });

  // ---- The scene
  const wide = useMediaQuery(SHELF_WINDOW);
  const { arrivedKind, unavailable } = useStageStore();
  // Pinned buttons are placed from the corner of the whole stage, so nothing around them may be positioned.
  const pinned = wide && !unavailable;
  const labels = useMemo(() => new Map<string, HTMLElement>(), []);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const waxColor = blendColor(components.map(({ item, ingredient }) => ({ color: ingredient.color, pct: item.pct })));
  const hasBlend = !isEmpty;
  useStageLeavesWith(sectionRef, { sceneMovesItself: !wide });
  useStageScene(useMemo((): StageScene => ({ kind: "lab", waxColor, pours: blend.pours, activeKey, labels }), [waxColor, blend.pours, activeKey, labels]));

  return (
    <section ref={sectionRef} aria-label="Scent Lab station" className="relative -mt-[4.5rem] overflow-x-clip shelf:grid shelf:min-h-dvh">
      {/* What sits on the scene itself. On wide windows it stays put while a long order column scrolls. */}
      <div className="flex h-[68dvh] flex-col pt-[4.5rem] md:h-[88dvh] shelf:sticky shelf:top-0 shelf:col-start-1 shelf:row-start-1 shelf:h-dvh">
        <StagePoster className="absolute inset-x-0 top-[4.5rem] shelf:bottom-0 shelf:right-[26%]">
          <Image src="/renders/lab/pour-poster.webp" alt="" width={1280} height={960} unoptimized className="film-edges h-auto w-full shelf:h-full shelf:object-cover" />
        </StagePoster>
        <div className="relative mx-auto w-full max-w-[1400px] px-5 pt-5 md:px-10 shelf:pt-7">
          <h1 className="display-lg text-ink">{edit ? "Edit your blend" : "Scent Lab"}</h1>
          <p className="mt-2 max-w-[22rem] text-ink-muted shelf:max-w-[17rem]">Choose up to {maxIngredients} fragrance oils, then adjust the proportions to make the blend yours.</p>
        </div>
        {pinned && arrivedKind !== "lab" && (
          <p className="fade-in absolute inset-x-0 top-[58%] text-center text-ink-muted" style={{ animationDelay: "2s", animationFillMode: "both" }}>
            Setting the table
          </p>
        )}
        <div className={cn("mt-auto shelf:mb-10", pinned && (arrivedKind === "lab" ? "opacity-100 transition-opacity delay-150 duration-500" : "opacity-0"), !pinned && "relative mx-auto w-full max-w-[1400px] shelf:pl-10 shelf:pr-[23rem]")}>
          <BottleShelf
            ingredients={ingredients}
            selectedIds={items.map((item) => item.ingredientId)}
            full={items.length >= maxIngredients}
            pinned={pinned}
            labels={labels}
            onPick={blend.add}
            onPoint={setActiveKey}
          />
        </div>
      </div>

      <div className="pointer-events-none relative mx-auto w-full max-w-[1400px] px-5 pb-16 shelf:col-start-1 shelf:row-start-1 md:px-10 shelf:h-dvh shelf:min-h-[34rem] shelf:max-w-none shelf:px-4 shelf:pb-4 shelf:pt-[4.75rem]">
        <div className="pointer-events-auto rounded-2xl border border-line bg-surface p-4 sm:p-5 shelf:ml-auto shelf:flex shelf:max-h-full shelf:w-[19rem] shelf:flex-col">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="display-md whitespace-nowrap text-ink shelf:text-[2rem]">
              Your blend <span className="tabular align-middle font-sans text-sm font-medium tracking-normal text-ink-muted">{items.length} of {maxIngredients}</span>
            </h2>
            {hasBlend && (
              <Button size="sm" variant="ghost" onClick={reset}>
                <RotateCcw className="size-4" aria-hidden /> Reset
              </Button>
            )}
          </div>
          <p className="mt-2 min-h-5 text-sm text-ink-muted" role="status" aria-live="polite">{blend.notice}</p>

          {/* The oils scroll if a window is very short; naming and buying always stay in view below them. */}
          <div className="min-h-0 shelf:-mx-2 shelf:overflow-y-auto shelf:px-2" data-lenis-prevent>
            <ul className="divide-y divide-line">
              {components.map((component) => (
                <BlendRow
                  key={component.ingredient.id}
                  component={component}
                  onlyOne={items.length === 1}
                  onChange={(value) => blend.setShare(component.index, value)}
                  onToggleLock={() => blend.lock(component.index)}
                  onRemove={() => blend.remove(component.index)}
                />
              ))}
            </ul>
            {description && <p className="mt-2 text-sm leading-relaxed text-ink-muted" data-testid="lab-description">{description}</p>}

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              {match !== null && <p className="tabular rounded-full bg-blush-soft px-2.5 py-1 text-sm font-semibold text-rose-deep" data-testid="lab-match">{Math.round(match)}% ScentDNA match</p>}
              {dnaProfile ? (
                <Button size="sm" variant={isEmpty ? "secondary" : "ghost"} onClick={() => generate(dnaProfile)}>
                  <Wand2 className="size-4" aria-hidden /> {isEmpty ? "Pour my ScentDNA recipe" : "Use my recipe"}
                </Button>
              ) : (
                isEmpty && (
                  <ButtonLink size="sm" variant="secondary" href="/scentdna">
                    <Sparkles className="size-4" aria-hidden /> Take ScentDNA for a recipe
                  </ButtonLink>
                )
              )}
            </div>
          </div>

          {hasBlend && (
            <OrderPanel
              name={name}
              onName={setName}
              price={price}
              quantity={quantity}
              onQuantity={setQuantity}
              maxQuantity={maxQuantity}
              budget={budget}
              problems={problems}
              editing={edit !== null}
              pending={pending}
              onSubmit={submit}
            />
          )}
        </div>
      </div>
    </section>
  );
}
