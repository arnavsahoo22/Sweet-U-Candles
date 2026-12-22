"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { ProductCard } from "./product-card";
import { BudgetPanel } from "./budget-panel";
import { EmptyState } from "@/components/ui/empty-state";
import { Button, ButtonLink } from "@/components/ui/button";
import { Checkbox, Select } from "@/components/ui/field";
import { DEFAULT_FILTERS, searchCatalog, type CatalogFilters, type SortOption } from "@/lib/domain/catalog-search";
import { fitsInBudget } from "@/lib/domain/budget";
import type { PricedLine, PricingSettings, PromotionRule } from "@/lib/domain/pricing";
import type { BudgetStatus } from "@/lib/domain/budget";
import type { ScentProfile } from "@/lib/domain/fragrance";
import type { StorefrontProduct } from "@/lib/server/catalog";
import type { FulfillmentMethod } from "@/lib/domain/constants";
import { DIMENSION_LABELS, FAMILIES, familyToDimension } from "@/lib/domain/constants";
import { useHydrated, useScentStore } from "@/lib/stores/scent-store";
import { formatCents } from "@/lib/domain/money";
import { cn } from "@/lib/cn";

interface CartContext {
  lines: PricedLine[];
  promotion: PromotionRule | null;
  fulfillment: FulfillmentMethod;
  pricing: PricingSettings;
  budget: BudgetStatus;
}

const SORTS: { value: SortOption; label: string }[] = [
  { value: "relevance", label: "Recommended" },
  { value: "match", label: "Best ScentDNA match" },
  { value: "popular", label: "Most popular" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "newest", label: "Newest" },
];

const PRICE_BANDS = [
  { label: "Under $20", min: null, max: 1999 },
  { label: "$20 – $30", min: 2000, max: 3000 },
  { label: "$30 – $40", min: 3001, max: 4000 },
  { label: "Over $40", min: 4001, max: null },
];

export function ShopClient({ products, savedProfile, cart, initialQuery, initialFamily, initialSort }: { products: StorefrontProduct[]; savedProfile: ScentProfile | null; cart: CartContext; initialQuery: string; initialFamily: string | null; initialSort: string | null }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const localProfile = useScentStore((s) => s.profile);
  const profile = savedProfile ?? (hydrated ? localProfile : null);
  const [filters, setFilters] = useState<CatalogFilters>({
    ...DEFAULT_FILTERS,
    query: initialQuery,
    families: initialFamily && FAMILIES.includes(initialFamily as (typeof FAMILIES)[number]) ? [initialFamily] : [],
    sort: SORTS.some((s) => s.value === initialSort) ? (initialSort as SortOption) : "relevance",
  });
  const [priceBand, setPriceBand] = useState<number | null>(null);
  const [onlyBudget, setOnlyBudget] = useState(false);
  const [mobileFilters, setMobileFilters] = useState(false);

  // Keep the URL shareable without adding history entries.
  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.query) params.set("q", filters.query);
    if (filters.families.length === 1) params.set("family", filters.families[0]);
    if (filters.sort !== "relevance") params.set("sort", filters.sort);
    const next = params.toString() ? `/shop?${params}` : "/shop";
    if (next !== window.location.pathname + window.location.search) router.replace(next, { scroll: false });
  }, [filters.query, filters.families, filters.sort, router]);

  const sizes = useMemo(() => [...new Set(products.flatMap((p) => p.variants.map((v) => v.label)))].sort(), [products]);

  const results = useMemo(() => {
    const band = priceBand === null ? null : PRICE_BANDS[priceBand];
    const effective: CatalogFilters = {
      ...filters,
      minPriceCents: band?.min ?? null,
      maxPriceCents: band?.max ?? null,
      sort: filters.sort === "match" && !profile ? "relevance" : filters.sort,
    };
    const found = searchCatalog(products, effective, profile);
    const now = new Date();
    return found
      .map((r) => {
        const cheapest = r.product.variants.filter((v) => v.available > 0).sort((a, b) => a.priceCents - b.priceCents)[0];
        const fits = cart.budget.active && cheapest
          ? fitsInBudget(cart.budget.budgetCents, { lines: cart.lines, promotion: cart.promotion, fulfillment: cart.fulfillment, settings: cart.pricing, now }, { productId: r.product.id, unitPriceCents: cheapest.priceCents, quantity: 1 })
          : null;
        return { ...r, fits };
      })
      .filter((r) => !onlyBudget || r.fits === true);
  }, [products, filters, priceBand, profile, cart, onlyBudget]);

  const activeCount = filters.families.length + filters.sizes.length + (priceBand !== null ? 1 : 0) + (filters.availability === "in-stock" ? 1 : 0) + (filters.minMatch ? 1 : 0) + (onlyBudget ? 1 : 0);
  const clearAll = () => {
    setFilters({ ...DEFAULT_FILTERS, sort: filters.sort });
    setPriceBand(null);
    setOnlyBudget(false);
  };
  const toggle = (key: "families" | "sizes", value: string) =>
    setFilters((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));

  const filterPanel = (
    <div className="flex flex-col gap-8">
      <FilterGroup title="Fragrance family">
        {FAMILIES.map((family) => (
          <Checkbox key={family} label={DIMENSION_LABELS[familyToDimension(family)]} checked={filters.families.includes(family)} onChange={() => toggle("families", family)} />
        ))}
      </FilterGroup>
      <FilterGroup title="Price">
        {PRICE_BANDS.map((band, i) => (
          <label key={band.label} className="flex cursor-pointer items-center gap-3 text-sm font-medium">
            <input type="radio" name="price" className="size-4 accent-amethyst" checked={priceBand === i} onChange={() => setPriceBand(i)} />
            {band.label}
          </label>
        ))}
        {priceBand !== null && <button className="w-fit text-xs font-medium text-amethyst-dark underline underline-offset-2" onClick={() => setPriceBand(null)}>Any price</button>}
      </FilterGroup>
      <FilterGroup title="Size">
        {sizes.map((size) => (
          <Checkbox key={size} label={size} checked={filters.sizes.includes(size)} onChange={() => toggle("sizes", size)} />
        ))}
      </FilterGroup>
      <FilterGroup title="Availability">
        <Checkbox label="In stock only" checked={filters.availability === "in-stock"} onChange={(e) => setFilters((f) => ({ ...f, availability: e.target.checked ? "in-stock" : "all" }))} />
        {cart.budget.active && <Checkbox label="Fits my remaining budget" description={`${formatCents(cart.budget.remainingCents)} left, incl. tax`} checked={onlyBudget} onChange={(e) => setOnlyBudget(e.target.checked)} />}
      </FilterGroup>
      <FilterGroup title="ScentDNA match">
        {profile ? (
          <div>
            <label htmlFor="min-match" className="flex justify-between text-sm font-medium">
              Minimum match <span className="tabular text-amethyst-dark">{filters.minMatch ?? 0}%</span>
            </label>
            <input id="min-match" type="range" min={0} max={95} step={5} value={filters.minMatch ?? 0} onChange={(e) => setFilters((f) => ({ ...f, minMatch: Number(e.target.value) || null }))} className="range mt-1" style={{ "--range-pct": `${((filters.minMatch ?? 0) / 95) * 100}%` } as React.CSSProperties} />
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-ink-muted">
            Take the <a href="/scentdna" className="font-medium text-amethyst-dark underline underline-offset-2">ScentDNA quiz</a> to filter and sort by compatibility.
          </p>
        )}
      </FilterGroup>
    </div>
  );

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[240px_1fr]">
      <aside className="hidden lg:block" aria-label="Filters">
        <div className="sticky top-24">
          {filterPanel}
          {activeCount > 0 && <Button variant="ghost" size="sm" className="mt-6 -ml-2" onClick={clearAll}>Clear all filters</Button>}
        </div>
      </aside>

      <div className="min-w-0">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
              <label htmlFor="shop-search" className="sr-only">Search candles by name or fragrance note</label>
              <input
                id="shop-search"
                type="search"
                value={filters.query}
                onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value.slice(0, 60) }))}
                placeholder="Search by name or note: lavender, cedar, vanilla…"
                className="h-11 w-full rounded-full border border-line-strong bg-surface pl-10 pr-4 text-[0.9375rem] placeholder:text-ink-subtle focus:border-amethyst focus:outline-none focus:ring-3 focus:ring-amethyst/15"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="quiet" className="lg:hidden" onClick={() => setMobileFilters(true)} aria-expanded={mobileFilters}>
                <SlidersHorizontal className="size-4" aria-hidden /> Filters{activeCount > 0 && ` (${activeCount})`}
              </Button>
              <label htmlFor="sort" className="sr-only">Sort products</label>
              <Select id="sort" value={filters.sort} onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value as SortOption }))} className="h-11 w-auto min-w-48 rounded-full">
                {SORTS.filter((s) => s.value !== "match" || profile).map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
          </div>
          <BudgetPanel budget={cart.budget} estimateNote={`Estimate includes tax${cart.fulfillment === "DELIVERY" ? " and delivery" : ""} and any applied discount.`} />
          <p className="text-sm text-ink-muted" aria-live="polite" data-testid="result-count">
            {results.length} {results.length === 1 ? "candle" : "candles"}
            {filters.query && <> for &ldquo;{filters.query}&rdquo;</>}
          </p>
        </div>

        {results.length === 0 ? (
          <EmptyState
            title="No candles match those filters"
            icon={<Search />}
            action={
              <div className="flex gap-2">
                <Button variant="secondary" onClick={clearAll}>Clear filters</Button>
                {filters.query && <Button variant="ghost" onClick={() => setFilters((f) => ({ ...f, query: "" }))}>Clear search</Button>}
              </div>
            }
            className="mt-6 rounded-lg border border-dashed border-line-strong"
          >
            Try a different note, widen the price range, or <ButtonLink href="/scent-lab" variant="ghost" size="sm" className="inline-flex h-auto px-1 py-0 align-baseline underline">blend your own</ButtonLink>.
          </EmptyState>
        ) : (
          <ul className="mt-8 grid grid-cols-1 gap-x-7 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">
            {results.map((r) => (
              <li key={r.product.id}>
                <ProductCard
                  product={{
                    id: r.product.id, slug: r.product.slug, name: r.product.name, tagline: r.product.tagline, family: r.product.family,
                    imagePreset: (r.product as StorefrontProduct).imagePreset, imagePath: (r.product as StorefrontProduct).imagePath,
                    fromPriceCents: r.fromPriceCents, variants: r.product.variants, match: r.match,
                    promotionLabel: (r.product as StorefrontProduct).promotion?.label ?? null, fitsBudget: r.fits,
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {mobileFilters && (
        <div className="fixed inset-0 z-[var(--z-modal)] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button className="absolute inset-0 bg-plum-deep/35" aria-label="Close filters" onClick={() => setMobileFilters(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[min(88vw,360px)] flex-col bg-ivory shadow-[var(--shadow-lift)] [animation:rise-in_300ms_var(--ease-out-expo)_both]">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-base font-semibold">Filters</h2>
              <button className="grid size-9 place-items-center rounded-full hover:bg-lilac-soft" onClick={() => setMobileFilters(false)} aria-label="Close filters">
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-6">{filterPanel}</div>
            <div className="flex gap-2 border-t border-line px-5 py-4">
              <Button variant="secondary" className="flex-1" onClick={clearAll}>Clear</Button>
              <Button className="flex-1" onClick={() => setMobileFilters(false)}>Show {results.length}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 text-[0.8125rem] font-semibold text-charcoal">{title}</legend>
      <div className={cn("flex flex-col gap-2.5")}>{children}</div>
    </fieldset>
  );
}
