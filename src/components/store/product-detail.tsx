"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Sparkles } from "lucide-react";
import { ProductViewer, type CandleVessel, type ProductViewerState } from "@/components/visualization";
import { Button } from "@/components/ui/button";
import { StatusTag } from "@/components/ui/status";
import { ProfileBar, ProfileLegend } from "./profile-chart";
import { addToCartAction } from "@/lib/actions/cart";
import { toast } from "@/components/ui/toast";
import { formatCents } from "@/lib/domain/money";
import { compatibility, dominantDimensions, type ScentProfile } from "@/lib/domain/fragrance";
import { DIMENSION_LABELS, familyToDimension } from "@/lib/domain/constants";
import type { StorefrontProduct } from "@/lib/server/catalog";
import { useHydrated, useScentStore } from "@/lib/stores/scent-store";
import { cn } from "@/lib/cn";

function vesselFor(label: string): CandleVessel {
  if (label.toLowerCase().includes("grand")) return "grand";
  if (label.toLowerCase().includes("tin")) return "tin";
  return "classic";
}

export function ProductDetail({ product, savedProfile, inCart }: { product: StorefrontProduct; savedProfile: ScentProfile | null; inCart: Record<string, number> }) {
  const hydrated = useHydrated();
  const localProfile = useScentStore((s) => s.profile);
  const profile = savedProfile ?? (hydrated ? localProfile : null);
  const firstAvailable = product.variants.find((v) => v.available > 0) ?? product.variants[0];
  const [variantId, setVariantId] = useState(firstAvailable.id);
  const [quantity, setQuantity] = useState(1);
  const [viewer, setViewer] = useState<ProductViewerState>({ rotation: 0, zoom: 1, lit: true });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const variant = product.variants.find((v) => v.id === variantId) ?? firstAvailable;
  const alreadyInCart = inCart[variant.id] ?? 0;
  const maxAddable = Math.max(0, variant.available - alreadyInCart);
  const match = profile ? Math.round(compatibility(profile, product.profile)) : null;
  const families = dominantDimensions(product.profile, 2);

  const add = () => {
    setError(null);
    if (!Number.isInteger(quantity) || quantity < 1) return setError("Choose a quantity of at least 1.");
    if (quantity > maxAddable) return setError(maxAddable === 0 ? "You already have all available stock in your cart." : `Only ${maxAddable} more can be added.`);
    startTransition(async () => {
      const result = await addToCartAction(variant.id, quantity);
      if (result.ok) {
        toast.success(result.message ?? "Added to cart.");
        setQuantity(1);
      } else setError(result.error);
    });
  };

  return (
    <div className="grid gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
      <div className="relative lg:sticky lg:top-24 lg:self-start">
        <div className="relative flex h-[min(78vh,680px)] flex-col rounded-[2px] bg-lilac-soft p-6" data-visualization="product-viewer">
          <ProductViewer productName={product.name} presetKey={product.imagePreset} vessel={vesselFor(variant.label)} imagePath={product.imagePath} state={viewer} onStateChange={setViewer} />
        </div>
      </div>

      <div className="flex flex-col">
        <p className="text-sm font-medium text-amethyst-dark">{families.map((f) => DIMENSION_LABELS[f.dimension]).join(" & ")}</p>
        <h1 className="display-lg mt-2 text-plum">{product.name}</h1>
        <p className="mt-3 text-lg text-ink-muted">{product.tagline}</p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <p className="tabular text-2xl font-semibold text-charcoal" data-testid="product-price">{formatCents(variant.priceCents)}</p>
          {variant.available <= 0 ? <StatusTag tone="danger">Sold out</StatusTag> : variant.available <= 6 ? <StatusTag tone="warning">Only {variant.available} left</StatusTag> : <StatusTag tone="success">In stock</StatusTag>}
          {product.promotion && <StatusTag tone="brand">{product.promotion.label}</StatusTag>}
        </div>

        {match !== null ? (
          <div className="mt-6 rounded-lg border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-semibold text-charcoal"><Sparkles className="size-4 text-amber" aria-hidden /> ScentDNA match</p>
              <p className="tabular font-display text-2xl text-amethyst" data-testid="match-score">{match}%</p>
            </div>
            <p className="mt-1 text-xs text-ink-muted">How closely this candle&apos;s fragrance profile matches yours (a guide, not a guarantee).</p>
          </div>
        ) : (
          <Link href="/scentdna" className="mt-6 flex items-center justify-between rounded-lg border border-dashed border-line-strong px-4 py-3 text-sm text-ink-muted transition-colors hover:border-amethyst">
            <span className="flex items-center gap-2"><Sparkles className="size-4 text-amber" aria-hidden /> See how well {product.name} matches you</span>
            <span className="font-semibold text-amethyst-dark">Take ScentDNA</span>
          </Link>
        )}

        <fieldset className="mt-8">
          <legend className="text-[0.8125rem] font-semibold">Size</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <label key={v.id} className={cn("relative flex min-w-32 cursor-pointer flex-col rounded-lg border px-4 py-3 transition-colors", v.id === variant.id ? "border-amethyst bg-lilac-soft" : "border-line-strong hover:border-mauve", v.available <= 0 && "opacity-60")}>
                <input type="radio" name="variant" value={v.id} checked={v.id === variant.id} onChange={() => { setVariantId(v.id); setQuantity(1); setError(null); }} className="sr-only" />
                <span className="text-sm font-semibold">{v.label}</span>
                <span className="tabular text-xs text-ink-muted">{v.sizeOz} oz · {formatCents(v.priceCents)}{v.available <= 0 ? " · sold out" : ""}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-6 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="qty" className="text-[0.8125rem] font-semibold">Quantity</label>
            <div className="mt-2 flex h-12 items-center rounded-full border border-line-strong bg-surface">
              <button type="button" className="grid size-12 place-items-center rounded-full text-ink-muted hover:text-charcoal disabled:opacity-40" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity"><Minus className="size-4" /></button>
              <input id="qty" inputMode="numeric" className="tabular w-10 bg-transparent text-center text-[0.9375rem] font-semibold focus:outline-none" value={quantity} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); setQuantity(Number.isFinite(n) ? Math.min(50, n) : 1); }} aria-describedby={error ? "add-error" : undefined} />
              <button type="button" className="grid size-12 place-items-center rounded-full text-ink-muted hover:text-charcoal disabled:opacity-40" onClick={() => setQuantity((q) => Math.min(Math.max(1, maxAddable), q + 1))} disabled={quantity >= maxAddable} aria-label="Increase quantity"><Plus className="size-4" /></button>
            </div>
          </div>
          <Button size="lg" className="h-12 flex-1 sm:flex-none sm:min-w-60" onClick={add} loading={pending} disabled={variant.available <= 0 || maxAddable === 0}>
            <ShoppingBag className="size-4" aria-hidden />
            {variant.available <= 0 ? "Sold out" : maxAddable === 0 ? "All stock in your cart" : `Add to cart · ${formatCents(variant.priceCents * Math.max(1, quantity))}`}
          </Button>
        </div>
        {error && <p id="add-error" role="alert" className="mt-3 text-sm font-medium text-danger">{error}</p>}
        {alreadyInCart > 0 && <p className="mt-3 text-xs text-ink-muted">{alreadyInCart} already in your cart. <Link href="/cart" className="font-semibold text-amethyst-dark underline underline-offset-2">View cart</Link></p>}

        <div className="mt-12 space-y-10 border-t border-line pt-10">
          <p className="max-w-[60ch] text-[0.9875rem] leading-relaxed text-ink-muted">{product.description}</p>

          <section aria-labelledby="notes-heading">
            <h2 id="notes-heading" className="font-display text-xl text-plum">Fragrance notes</h2>
            <dl className="mt-4 grid grid-cols-3 gap-4">
              {[["Top", product.topNotes], ["Heart", product.heartNotes], ["Base", product.baseNotes]].map(([label, value]) => (
                <div key={label} className="border-t border-line-strong pt-3">
                  <dt className="text-xs font-semibold text-amber-dark">{label}</dt>
                  <dd className="mt-1 font-display text-lg italic text-charcoal">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6">
              <p className="mb-2 text-xs font-semibold text-ink-muted">Fragrance family: {DIMENSION_LABELS[familyToDimension(product.family)]}</p>
              <ProfileBar profile={product.profile} />
              <ProfileLegend profile={product.profile} className="mt-3" />
            </div>
          </section>

          <section aria-labelledby="details-heading">
            <h2 id="details-heading" className="font-display text-xl text-plum">Details</h2>
            <dl className="mt-4 divide-y divide-line text-sm">
              <Row label="Blend">{product.noteIngredients.map((n) => `${n.name} ${n.sharePct}%`).join(" · ")}</Row>
              <Row label="Sizes">{product.variants.map((v) => `${v.label} (${v.sizeOz} oz)`).join(", ")}</Row>
              <Row label="Burn time">{product.burnTimeHours ? `About ${product.burnTimeHours} hours for the Classic Jar${product.burnTimeVerified ? "" : " (demonstration estimate, not yet verified)"}` : "Not yet measured"}</Row>
              <Row label="Ingredients">{product.ingredientsText}</Row>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-4 py-3">
      <dt className="font-semibold text-charcoal">{label}</dt>
      <dd className="leading-relaxed text-ink-muted">{children}</dd>
    </div>
  );
}
