"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useTransition } from "react";
import { Plus, Check } from "lucide-react";
import { CandleGlow } from "./candle-glow";
import { addToCartAction } from "@/lib/actions/cart";
import { toast } from "@/components/ui/toast";
import { formatCents } from "@/lib/domain/money";
import { DIMENSION_LABELS, familyToDimension } from "@/lib/domain/constants";

/** At or below this many candles, the card says how many are left. */
const LOW_STOCK = 6;

export interface ProductCardData {
  slug: string;
  id: string;
  name: string;
  tagline: string;
  family: string;
  imagePath: string | null;
  variantId: string;
  priceCents: number;
  available: number;
  match: number | null;
  promotionLabel: string | null;
  fitsBudget?: boolean | null;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const [pending, startTransition] = useTransition();
  const [added, setAdded] = useState(false);
  const inStock = product.available > 0;

  const quickAdd = () =>
    startTransition(async () => {
      const result = await addToCartAction(product.variantId, 1);
      if (result.ok) {
        toast.success(result.message ?? "Added to cart.");
        setAdded(true);
        setTimeout(() => setAdded(false), 1800);
      } else toast.error(result.error);
    });

  return (
    <article className="group relative flex h-full flex-col" data-testid="product-card">
      <div className="relative">
        {product.imagePath ? (
          <Image src={product.imagePath} alt="" width={720} height={900} sizes="(min-width: 1024px) 33vw, 90vw" className="aspect-[4/5] w-full rounded-2xl object-cover" unoptimized />
        ) : (
          <CandleGlow family={product.family} />
        )}
        <div className="absolute left-0 top-3 flex flex-col items-start gap-1.5 text-xs font-semibold">
          {!inStock && <span className="rounded-full bg-ink px-2.5 py-1 text-white">Sold out</span>}
          {inStock && product.available <= LOW_STOCK && <span className="rounded-full bg-surface px-2.5 py-1 text-warning">Only {product.available} left</span>}
          {product.promotionLabel && <span className="rounded-full bg-rose px-2.5 py-1 text-white">{product.promotionLabel}</span>}
        </div>
        {product.match !== null && (
          <span className="tabular absolute right-0 top-3 rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-rose-deep" title="ScentDNA compatibility">
            {Math.round(product.match)}% match
          </span>
        )}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-4">
        <h3 className="font-display text-[1.9rem] leading-none text-ink">
          <Link href={`/shop/${product.slug}`} className="after:absolute after:inset-0 after:content-['']">{product.name}</Link>
        </h3>
        <p className="tabular font-semibold text-ink">{formatCents(product.priceCents)}</p>
      </div>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{product.tagline}</p>
      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        <p className="text-sm text-ink-muted">
          {DIMENSION_LABELS[familyToDimension(product.family)]}
          {product.fitsBudget === false && <span className="ml-2 font-medium text-warning">Over budget</span>}
        </p>
        {inStock && (
          <button
            type="button"
            onClick={quickAdd}
            disabled={pending}
            className="relative z-10 inline-flex h-10 items-center gap-1.5 rounded-full border border-ink/20 px-4 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-ink hover:text-shell disabled:opacity-60"
            aria-label={`Quick add ${product.name} to cart`}
          >
            {added ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
            {added ? "Added" : "Quick add"}
          </button>
        )}
      </div>
    </article>
  );
}
