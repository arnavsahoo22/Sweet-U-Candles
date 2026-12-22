"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useTransition } from "react";
import { Plus, Check } from "lucide-react";
import { CandleIllustration } from "@/components/visualization";
import { addToCartAction } from "@/lib/actions/cart";
import { toast } from "@/components/ui/toast";
import { formatCents } from "@/lib/domain/money";
import { DIMENSION_LABELS, familyToDimension } from "@/lib/domain/constants";
import { cn } from "@/lib/cn";

export interface ProductCardData {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  family: string;
  imagePreset: string;
  imagePath: string | null;
  fromPriceCents: number;
  variants: { id: string; label: string; sizeOz: number; priceCents: number; available: number }[];
  match: number | null;
  promotionLabel: string | null;
  fitsBudget?: boolean | null;
}

export function ProductCard({ product, size = "default", priority = false }: { product: ProductCardData; size?: "default" | "feature"; priority?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [added, setAdded] = useState(false);
  const inStock = product.variants.some((v) => v.available > 0);
  const quickVariant = product.variants.find((v) => v.label === "Classic Jar" && v.available > 0) ?? product.variants.find((v) => v.available > 0);
  const totalAvailable = product.variants.reduce((s, v) => s + v.available, 0);
  const sizes = product.variants.map((v) => `${v.sizeOz} oz`).join(" · ");

  const quickAdd = () => {
    if (!quickVariant) return;
    startTransition(async () => {
      const result = await addToCartAction(quickVariant.id, 1);
      if (result.ok) {
        toast.success(result.message ?? "Added to cart.");
        setAdded(true);
        setTimeout(() => setAdded(false), 1800);
      } else toast.error(result.error);
    });
  };

  return (
    <article className="group relative flex flex-col" data-testid="product-card">
      <Link href={`/shop/${product.slug}`} className="relative block overflow-hidden rounded-[2px] bg-lilac-soft" aria-label={`${product.name}, from ${formatCents(product.fromPriceCents)}`}>
        <div className={cn("relative flex items-end justify-center px-6 pt-10 transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.03]", size === "feature" ? "aspect-[4/5] md:aspect-auto md:h-full md:min-h-[560px]" : "aspect-[4/5]")}>
          {product.imagePath ? (
            <Image src={product.imagePath} alt="" fill sizes="(min-width: 1024px) 33vw, 90vw" className="object-cover" priority={priority} unoptimized />
          ) : (
            <CandleIllustration presetKey={product.imagePreset} name={product.name} className={cn("h-auto", size === "feature" ? "w-[78%] max-w-[420px]" : "w-[86%]")} title="" />
          )}
        </div>
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {!inStock && <span className="rounded-sm bg-charcoal/85 px-2 py-1 text-[0.6875rem] font-semibold text-white">Sold out</span>}
          {inStock && totalAvailable <= 6 && <span className="rounded-sm bg-surface/90 px-2 py-1 text-[0.6875rem] font-semibold text-warning">Only {totalAvailable} left</span>}
          {product.promotionLabel && <span className="rounded-sm bg-amber/95 px-2 py-1 text-[0.6875rem] font-semibold text-plum-deep">{product.promotionLabel}</span>}
        </div>
        {product.match !== null && (
          <span className="tabular absolute right-3 top-3 rounded-sm bg-surface/90 px-2 py-1 text-[0.6875rem] font-semibold text-amethyst-dark" title="ScentDNA compatibility">
            {Math.round(product.match)}% match
          </span>
        )}
      </Link>
      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className={cn("font-display leading-tight text-charcoal", size === "feature" ? "text-2xl" : "text-[1.3rem]")}>
            <Link href={`/shop/${product.slug}`} className="after:absolute after:inset-0 after:content-['']">{product.name}</Link>
          </h3>
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-muted">{product.tagline}</p>
          <p className="mt-2 text-xs text-ink-subtle">
            {DIMENSION_LABELS[familyToDimension(product.family)]} · {sizes}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <p className="tabular text-[0.9375rem] font-semibold text-charcoal">
            {product.variants.length > 1 && <span className="mr-1 text-xs font-normal text-ink-subtle">from</span>}
            {formatCents(product.fromPriceCents)}
          </p>
          {product.fitsBudget === false && <p className="text-[0.6875rem] font-medium text-warning">Over budget</p>}
        </div>
      </div>
      {quickVariant && (
        <button
          type="button"
          onClick={quickAdd}
          disabled={pending}
          className="relative z-10 mt-3 inline-flex h-9 w-fit items-center gap-1.5 rounded-full border border-line-strong px-3.5 text-[0.8125rem] font-medium text-charcoal transition-colors hover:border-amethyst hover:text-amethyst disabled:opacity-60"
          aria-label={`Quick add ${product.name}, ${quickVariant.label}, to cart`}
        >
          {added ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
          {added ? "Added" : `Quick add · ${quickVariant.label}`}
        </button>
      )}
    </article>
  );
}
