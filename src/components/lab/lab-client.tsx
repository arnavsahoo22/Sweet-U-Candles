"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Minus, Plus, RotateCcw, ShoppingBag, Sparkles, Wand2 } from "lucide-react";
import type { LabIngredient } from "@/lib/server/catalog";
import { addIngredient, removeIngredient, setProportion, toggleLock, validateBlend, type BlendItem, type IngredientRule } from "@/lib/domain/balancing";
import { generateRecipe } from "@/lib/domain/recipe";
import { describeBlend } from "@/lib/domain/description";
import { blendProfile, compatibility, dominantDimensions, type ScentProfile } from "@/lib/domain/fragrance";
import { computeOrderTotals, customCandlePrice, type PricedLine, type PricingSettings, type PromotionRule } from "@/lib/domain/pricing";
import { formatCents } from "@/lib/domain/money";
import type { FulfillmentMethod, ScentDimension } from "@/lib/domain/constants";
import { saveCustomBlendAction } from "@/lib/actions/cart";
import { useHydrated, useScentStore } from "@/lib/stores/scent-store";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { ProfilePetals } from "@/components/store/profile-chart";
import { LabStage } from "./lab-stage";
import { BlendRow } from "./blend-row";
import { IngredientPicker } from "./ingredient-picker";
import { cn } from "@/lib/cn";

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

const MAX_NAME = 40;
const MAX_QTY = 10;

function toItem(ingredient: LabIngredient, pct = 0, locked = false): BlendItem {
  return { ingredientId: ingredient.id, pct, locked, minPct: ingredient.minPct, maxPct: Math.max(ingredient.minPct, Math.min(ingredient.maxPct, ingredient.stockMaxPct)) };
}

export function LabClient({
  ingredients,
  savedProfile,
  maxIngredients,
  basePriceCents,
  edit,
  startFromDna,
  cart,
}: {
  ingredients: LabIngredient[];
  savedProfile: ScentProfile | null;
  maxIngredients: number;
  basePriceCents: number;
  edit: LabEditTarget | null;
  startFromDna: boolean;
  cart: LabCart;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const localProfile = useScentStore((s) => s.profile);
  const dnaProfile = savedProfile ?? (hydrated ? localProfile : null);
  const byId = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const [items, setItems] = useState<BlendItem[]>(() =>
    edit ? edit.components.flatMap((c) => (byId.get(c.ingredientId) ? [toItem(byId.get(c.ingredientId)!, c.pct)] : [])) : [],
  );
  const [name, setName] = useState(edit?.name ?? "");
  const [quantity, setQuantity] = useState(edit?.quantity ?? 1);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const generatedOnce = useRef(false);

  const say = (message: string | undefined | null) => setNotice(message ?? null);

  // ---- Recipe generation from ScentDNA ------------------------------------------------------
  const generate = useCallback(
    (profile: ScentProfile, announce = true) => {
      const recipe = generateRecipe(
        profile,
        ingredients.map((i) => ({ id: i.id, name: i.name, profile: i.profile, minPct: i.minPct, maxPct: i.maxPct, premiumCents: i.premiumCents, stockMaxPct: i.stockMaxPct, active: true })),
        { maxIngredients },
      );
      if (!recipe) {
        say("We couldn't build a recipe from current stock. Try choosing ingredients yourself.");
        return;
      }
      setItems(recipe.components.map((c) => toItem(byId.get(c.ingredientId)!, c.pct)));
      const lead = dominantDimensions(profile, 1)[0];
      setName((current) => current || `My ${lead.label} Signature`);
      if (announce) say(`Recipe generated from your ScentDNA: ${Math.round(recipe.compatibility)}% match.`);
    },
    [ingredients, maxIngredients, byId],
  );

  useEffect(() => {
    if (generatedOnce.current || edit || !startFromDna || !dnaProfile) return;
    generatedOnce.current = true;
    generate(dnaProfile);
  }, [dnaProfile, startFromDna, edit, generate]);

  // ---- Derived blend data -------------------------------------------------------------------
  const components = items.map((item) => ({ item, ingredient: byId.get(item.ingredientId)! })).filter((c) => c.ingredient);
  const profile = components.length ? blendProfile(components.map((c) => ({ profile: c.ingredient.profile, weight: c.item.pct }))) : null;
  const sorted = [...components].sort((a, b) => b.item.pct - a.item.pct);
  const description = profile
    ? describeBlend(sorted.map((c) => ({ name: c.ingredient.name, descriptor: c.ingredient.descriptor, pct: c.item.pct, dominantDimension: c.ingredient.dominant as ScentDimension })), profile)
    : null;
  const price = customCandlePrice(basePriceCents, components.map((c) => ({ pct: c.item.pct, premiumCents: c.ingredient.premiumCents })));
  const match = profile && dnaProfile ? compatibility(dnaProfile, profile) : null;

  const maxQuantityByStock = components.length
    ? Math.min(MAX_QTY, ...components.map((c) => (c.item.pct > 0 ? Math.floor(c.ingredient.stockPctUnits / c.item.pct) : MAX_QTY)))
    : MAX_QTY;

  const rules = new Map<string, IngredientRule>(
    components.map((c) => [c.ingredient.id, { id: c.ingredient.id, name: c.ingredient.name, active: true, inStock: c.ingredient.stockPctUnits >= c.item.pct * quantity, minPct: c.ingredient.minPct, maxPct: c.ingredient.maxPct }]),
  );
  const validation = validateBlend(items.map((i) => ({ ingredientId: i.ingredientId, pct: i.pct })), rules, maxIngredients);
  const nameError = name.trim().length === 0 ? "Give your blend a name." : name.trim().length > MAX_NAME ? `Keep the name under ${MAX_NAME} characters.` : null;
  const blockers = [...validation.errors, ...(components.length && nameError ? [nameError] : [])];
  const quantityLimited = quantity > maxQuantityByStock;

  const budget = useMemo(() => {
    if (!cart.budgetCents) return null;
    const addition: PricedLine = { productId: null, unitPriceCents: price.totalCents, quantity };
    const now = new Date();
    const base = { lines: cart.lines, promotion: cart.promotion, fulfillment: cart.fulfillment, settings: cart.pricing, now };
    const before = computeOrderTotals(base).totalCents;
    const after = computeOrderTotals({ ...base, lines: [...cart.lines, addition] }).totalCents;
    return { cost: after - before, after, remaining: cart.budgetCents - after, fits: after <= cart.budgetCents };
  }, [cart, price.totalCents, quantity]);

  // ---- Editing actions ----------------------------------------------------------------------
  const onAdd = (ingredient: LabIngredient) => {
    const result = addIngredient(items, { ingredientId: ingredient.id, minPct: ingredient.minPct, maxPct: toItem(ingredient).maxPct }, maxIngredients);
    if (result.ok) {
      setItems(result.items);
      setLastAdded(ingredient.id);
    }
    say(result.ok ? (result.message ?? `${ingredient.name} added.`) : result.message);
  };
  const onRemove = (index: number) => {
    const removed = byId.get(items[index].ingredientId)?.name;
    const result = removeIngredient(items, index);
    setItems(result.items);
    say(result.message ?? `${removed} removed.`);
  };
  const onChangePct = (index: number, value: number) => {
    const result = setProportion(items, index, value);
    if (result.ok) setItems(result.items);
    say(result.message ?? null);
  };
  const onToggleLock = (index: number) => {
    const next = toggleLock(items, index);
    setItems(next);
    say(`${byId.get(items[index].ingredientId)?.name} ${next[index].locked ? "locked" : "unlocked"}.`);
  };
  const reset = () => {
    setItems([]);
    setName("");
    setQuantity(1);
    say("Blend cleared.");
  };

  const submit = () => {
    if (blockers.length || quantityLimited) return;
    start(async () => {
      const result = await saveCustomBlendAction({
        name: name.trim(),
        components: items.map((i) => ({ ingredientId: i.ingredientId, pct: i.pct })),
        quantity,
        cartItemId: edit?.cartItemId ?? null,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message ?? "Added to cart.");
      if (edit) router.push("/cart");
      else router.refresh();
    });
  };

  const stageComponents = sorted.map((c) => ({ id: c.ingredient.id, name: c.ingredient.name, color: c.ingredient.color, pct: c.item.pct }));

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(340px,1fr)] lg:gap-10">
      {/* ---------------- Workspace (about two thirds) ---------------- */}
      <div className="min-w-0 space-y-8">
        <LabStage components={stageComponents} name={name.trim() || "Your blend"} />

        <section aria-labelledby="blend-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="blend-heading" className="font-display text-2xl text-plum">
              Your blend <span className="tabular align-middle font-sans text-sm font-medium text-ink-muted">{items.length} of {maxIngredients}</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {dnaProfile ? (
                <Button size="sm" variant="tertiary" onClick={() => generate(dnaProfile)}>
                  <Wand2 className="size-4" aria-hidden /> {items.length ? "Regenerate from ScentDNA" : "Generate from ScentDNA"}
                </Button>
              ) : (
                <ButtonLink size="sm" variant="tertiary" href="/scentdna">
                  <Sparkles className="size-4" aria-hidden /> Take ScentDNA for a recipe
                </ButtonLink>
              )}
              {items.length > 0 && (
                <Button size="sm" variant="ghost" onClick={reset}>
                  <RotateCcw className="size-4" aria-hidden /> Reset
                </Button>
              )}
            </div>
          </div>

          <p className="mt-2 min-h-5 text-sm text-amethyst-dark" role="status" aria-live="polite">{notice}</p>

          {items.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-line-strong px-6 py-10 text-center">
              <p className="font-semibold">Start with an ingredient below</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">Pick up to {maxIngredients} oils. The first takes the whole blend; each new one gets an equal share you can then adjust.</p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-surface">
              {items.map((item, index) => {
                const ingredient = byId.get(item.ingredientId);
                if (!ingredient) return null;
                return (
                  <BlendRow
                    key={item.ingredientId}
                    item={item}
                    ingredient={ingredient}
                    onlyOne={items.length === 1}
                    highlight={lastAdded === item.ingredientId}
                    onChange={(value) => onChangePct(index, value)}
                    onToggleLock={() => onToggleLock(index)}
                    onRemove={() => onRemove(index)}
                  />
                );
              })}
            </ul>
          )}
        </section>

        <IngredientPicker ingredients={ingredients} selectedIds={items.map((i) => i.ingredientId)} full={items.length >= maxIngredients} maxIngredients={maxIngredients} onAdd={onAdd} />
      </div>

      {/* ---------------- Summary panel (about one third) ---------------- */}
      <aside id="lab-summary" className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start" aria-label="Blend summary">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <Field label="Blend name" error={components.length && nameError && name.length > 0 ? nameError : null} hint={`${name.length}/${MAX_NAME} characters · printed on your label`}>
            {(p) => <Input {...p} value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sunday Morning" />}
          </Field>

          <div className="mt-6 grid grid-cols-[120px_1fr] items-center gap-5">
            {profile ? <ProfilePetals profile={profile} compareTo={dnaProfile} labels={false} className="w-full" /> : <div className="aspect-square rounded-full border border-dashed border-line-strong" aria-hidden />}
            <div>
              {match !== null ? (
                <>
                  <p className="text-xs font-medium text-ink-muted">ScentDNA match</p>
                  <p className="tabular font-display text-4xl text-plum" data-testid="lab-match">{Math.round(match)}%</p>
                  <p className="mt-1 text-xs text-ink-subtle">Dashed outline shows your profile.</p>
                </>
              ) : (
                <p className="text-sm text-ink-muted">{dnaProfile ? "Add an ingredient to see your match." : "Take ScentDNA to see how well this blend suits you."}</p>
              )}
            </div>
          </div>

          {description && <p className="mt-5 text-sm leading-relaxed text-ink-muted" data-testid="lab-description">{description}</p>}

          <dl className="tabular mt-6 space-y-2 border-t border-line pt-5 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">Hand-poured 8 oz candle</dt><dd>{formatCents(price.basePriceCents)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">Ingredient premium</dt><dd>{price.premiumCents ? formatCents(price.premiumCents) : "Included"}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Price per candle</dt><dd data-testid="lab-price">{formatCents(price.totalCents)}</dd></div>
          </dl>

          <div className="mt-5 flex items-center justify-between gap-4">
            <span className="text-sm font-medium" id="qty-label">Quantity</span>
            <div className="flex items-center rounded-full border border-line-strong" role="group" aria-labelledby="qty-label">
              <button type="button" className="grid size-9 place-items-center rounded-full text-ink-muted hover:text-plum disabled:opacity-40" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity"><Minus className="size-4" /></button>
              <span className="tabular w-8 text-center text-sm font-semibold" aria-live="polite">{quantity}</span>
              <button type="button" className="grid size-9 place-items-center rounded-full text-ink-muted hover:text-plum disabled:opacity-40" onClick={() => setQuantity((q) => Math.min(MAX_QTY, q + 1))} disabled={quantity >= Math.max(1, Math.min(MAX_QTY, maxQuantityByStock))} aria-label="Increase quantity"><Plus className="size-4" /></button>
            </div>
          </div>
          {components.length > 0 && maxQuantityByStock < MAX_QTY && (
            <p className="mt-2 text-xs text-warning">Current oil stock supports up to {maxQuantityByStock} of this blend.</p>
          )}

          {budget && components.length > 0 && (
            <div className={cn("mt-5 rounded-lg px-4 py-3 text-sm", budget.fits ? "bg-success-soft text-success" : "bg-warning-soft text-warning")}>
              {budget.fits
                ? <>Fits your budget. Adds about <strong className="tabular">{formatCents(budget.cost)}</strong>; <span className="tabular">{formatCents(budget.remaining)}</span> left.</>
                : <>Adds about <strong className="tabular">{formatCents(budget.cost)}</strong>, which is <span className="tabular">{formatCents(-budget.remaining)}</span> over your budget.</>}
            </div>
          )}

          {components.length > 0 && (blockers.length > 0 || quantityLimited) && (
            <ul className="mt-5 space-y-1.5 text-sm text-danger" aria-live="polite">
              {(quantityLimited ? [`Only ${maxQuantityByStock} can be made with current stock.`, ...blockers] : blockers).slice(0, 3).map((error) => (
                <li key={error} className="flex gap-2"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{error}</li>
              ))}
            </ul>
          )}

          <Button size="lg" className="mt-6 w-full" onClick={submit} loading={pending} disabled={components.length === 0 || blockers.length > 0 || quantityLimited}>
            <ShoppingBag className="size-4" aria-hidden /> {edit ? "Update in cart" : "Add to cart"} · <span className="tabular">{formatCents(price.totalCents * quantity)}</span>
          </Button>
          <Link href="/cart" className="mt-3 flex items-center justify-center gap-1 text-sm font-medium text-ink-muted hover:text-plum">
            View cart <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
        <p className="mt-4 px-2 text-xs leading-relaxed text-ink-subtle">
          Every custom candle is poured in our soy wax blend at an 8% fragrance load. Proportions and prices are checked again when you check out.
        </p>
      </aside>

      {components.length > 0 && (
        <div className="sticky bottom-0 z-[var(--z-sticky)] -mx-5 flex items-center justify-between gap-4 border-t border-line bg-ivory/95 px-5 py-3 backdrop-blur lg:hidden">
          <div className="text-sm">
            <p className="tabular font-semibold">{formatCents(price.totalCents)} <span className="font-normal text-ink-muted">per candle</span></p>
            {match !== null && <p className="tabular text-xs text-ink-muted">{Math.round(match)}% ScentDNA match</p>}
          </div>
          <ButtonLink href="#lab-summary" size="sm">Review &amp; add</ButtonLink>
        </div>
      )}
    </div>
  );
}
